# CCP ERP — Phase 1 design notes

| | |
|---|---|
| Date | 2026-12-14 |
| Goes with | `CCP_ERP_INTERFACE_v0.3.0.md` |
| Branch | `ccp-integration-phase1`; deployment authorised by the owner on 2026-12-14 |

Part A is implemented. Parts B, C and D are designs only — nothing in them exists in code.
Part E is the deployment and rollback plan. Part F is how each application gets its credential.

---

## A. What was built

| Piece | File |
|---|---|
| Scope names and the two credential profiles | `app/lib/ccp-integration-scopes.ts` |
| Authentication, limits, read-only job / item views | `app/lib/ccp-integration.server.ts` |
| File name check | `app/lib/ccp-filename-validation.server.ts` |
| Three routes | `app/routes/api.integration.v1.jobs.$ticket.tsx`, `…items.$ticket.tsx`, `…filenames.validate.tsx` |
| Route registration (3 lines) | `app/routes.ts` |
| "Credential for" choice on the owner-only Agent Security page | `app/routes/app.erp.agent-security.tsx` |
| Credential usage audit (the only write) | `app/lib/ccp-integration-audit.server.ts` |
| Read-only live check tool | `tools/ccp-integration-live-check.mjs` |
| Tests (43, synthetic records) | `tests/ccp-integration-v1-2026-12-14.test.ts` |

How "business data is never written" is guaranteed:

- Every database call made by the integration code goes through the existing read-only facade
  (`readOnlyIntakeDb`), which passes reads through and turns every write into a no-op. The integration
  code holds no other database handle.
- The file name check does not contain a planner. It calls the existing print-intake plan endpoint
  in-process with `dryRun: true` and refuses to answer unless the reply confirms `dryRun: true` and
  `wrote: false`.
- Rate limits are counted in memory.
- The single write is the usage audit (owner approved 2026-12-14): one row in the existing agent
  security log (`AgentSubmissionLog`) per request made with a known credential, and the credential's
  "last used" time. It lives in one file, records no token, body, file name or customer data, uses its
  own status values (`ccp_ok` / `ccp_refused`) so it cannot affect the sales-agent endpoints' limits,
  and never fails a request.
- Customer display (owner approved 2026-12-14): the job's `company`, or `customerName` when the job has
  no company. No other customer field is read.

Not changed: ticket allocation, routing rules, the plan / report / status endpoints, RIP result import,
the watcher, the result sync, the RIP upload token, the database schema (no migration).

---

## B. Reference registration (designed, not active)

Purpose: let Vector Design and Prepress attach **their own ids** to an ERP item, so a person looking at
the ERP item can find the matching project, revision or package — and the reverse.

### Where the reference is stored

Existing table `ProductionJobFile` — the same place the Zakeke design id is stored today. No schema change.

| Column | Value for a CCP reference |
|---|---|
| `jobId`, `productionJobItemId`, `jobTicket` | the ERP job / item the reference belongs to |
| `assetSource` | which application: `ccp_vector_design` or `ccp_prepress` |
| `sourceRef` | `<kind>:<id>` — the id, prefixed by its kind (below) |
| `assetRole` | `reference` |
| `fileType` | `other` |
| `fileName` | a readable label, e.g. `Vector Design revision 3` |
| `fileUrl` | a link to the application's own page for it, or `ccp:<kind>:<id>` when there is none |
| `matchedBy` | `ccp_integration` |
| `createdBy` | `agent:<credential agent id>` |
| `notes` | small JSON: revision number, what it supersedes, a content hash if supplied |

Kinds:

| Application | `kind` | Meaning |
|---|---|---|
| Vector Design | `project` | Vector Design project id |
| Vector Design | `artwork_revision` | one artwork revision of that project |
| Prepress | `job` | Prepress job id |
| Prepress | `approved_package` | reference to an approved artwork package |

`assetSource` is free text in the schema, so the two new values need no migration.

### Proposed endpoint

`POST /api/integration/v1/items/<itemTicket>/references` — scope `references:register`.

```json
{ "kind": "artwork_revision", "id": "rev_0042", "revision": 3, "supersedes": "rev_0041",
  "label": "Front label, revision 3", "url": "https://…", "contentSha256": "<64 hex>" }
```

Rules:

1. **Own rows only.** A credential can add rows only under its own `assetSource` and only for the kinds
   of its application. It cannot see-to-edit, change or remove a row with any other `assetSource` —
   Zakeke, customer upload, NAS, manual and the other application's rows are never touched.
2. **Append only.** Nothing is updated or deleted. A new revision is a new row.
3. **Replay-safe.** The same item + application + kind + id sent again answers `200` with
   `"created": false` and writes nothing.
4. **Conflicts are refused, not resolved.** If the same application + kind + id is already attached to a
   **different** item, the answer is `409 reference_conflict` naming the other item ticket. Moving a
   reference is done by ERP staff.
5. **Revision tracking.** For `artwork_revision` and `approved_package`, `revision` must be higher than
   the highest one already recorded for that item and application, otherwise `409 stale_revision`.
   The current reference is the highest revision; older rows stay as history.
6. **Closed jobs.** A completed, cancelled or inactive job answers `409 job_closed`.
7. **No status effect.** Registering a reference changes no job status, proof status or intake state,
   and does not make any file routable.
8. **Limits.** Body 8 KB; id and label length caps; at most 200 CCP reference rows per item.

Because the table has no uniqueness rule for these columns, rule 3 and 4 need a guard against two
identical requests arriving together. Planned: a database advisory lock on (shop, application, kind, id)
for the duration of the check-and-insert — no schema change. To be confirmed in the write review.

Reading: the rows already appear in the item lookup under `files[]` (`source`, `sourceRef`).

### What activation would need

A separate review, then: the endpoint, a third profile choice or an extra scope on the existing
profiles (owner decides per application), tests for every rule above, and an audit entry per write.

---

## C. Storing preflight results (proposal for later)

Not designed in detail; three options, least change first.

| Option | How | For | Against |
|---|---|---|---|
| 1. Summary on a reference row | the `approved_package` row's `notes` carries `{ result, checkedAt, profile, errorCount, warningCount, reportUrl }` | no schema change; rides on part B | no querying; history only by reading rows |
| 2. Job event | one `ProductionJobEvent` per preflight (`prepress_preflight`), details JSON | shows in the job history staff already read | events are a log, not a current state |
| 3. New table | `PrepressPreflightResult` keyed by item ticket + package + content hash | queryable; could gate release later | migration; more to maintain |

Recommendation: option 1 together with option 2 when write access is reviewed; option 3 only if the ERP
is later asked to **block** a file whose content hash has no passing preflight. In every option a
preflight result is information for staff. It does not change a status.

---

## D. Final drop and "Release to Production"

Owner decision (2026-12-14): in the first release an employee explicitly approves every submission.

- Prepress shows the `dropFileName` returned by the file name check. An employee saves the file under
  that name into *Prints For Today*. The watcher does the rest, exactly as today.
- No application writes to *Prints For Today*, to the watcher's folders or to a RIP hot folder.
- A "Release to Production" action in Prepress stays disabled. Conditions before it is considered:
  read-only endpoints validated on live; reference registration reviewed and active; a release record
  in the ERP naming the employee; a tested path on a non-production folder; owner sign-off.
- No test file is sent to a live intake folder at any stage of this phase.

---

## E. Deployment and rollback plan

### What a deployment contains

- Three new GET / POST routes, the usage audit, and one extra choice on an owner-only page.
- No database migration. No environment variable. No change to Shopify configuration or scopes.
- No change to the RIP PC: the watcher stays on v1.11, tasks and token untouched.

### Before

1. Owner approves deployment.
2. Choose a time when no first-real-job validation is in progress and intake is quiet.
3. On the branch: `npm test` (expected: only the known date-dependent Production Board test fails —
   see "Test results"), `npm run build`. Review `git diff 68ce859..HEAD --stat`: only integration files.
4. Note the live commit from `GET /api/health` (today: `68ce859`) — this is the rollback target.

### Deploy

5. Merge `ccp-integration-phase1` into `main` (fast-forward) and push. Render deploys `main`
   automatically; `prisma migrate deploy` runs and finds nothing to apply.
6. Wait for `GET /api/health` to report the new commit.

### Verify on live (no credential needed for the first three)

7. `GET /api/integration/v1/jobs/GSO-20000101-0001` with no headers → `401 invalid_authentication`.
8. `POST /api/integration/v1/filenames/validate` with no headers → `401`.
9. Watcher heartbeat still current on the Print Intake Health page; one normal staff drop routes as before.
10. Only then: owner creates the **CCP Prepress** and **CCP Vector Design** credentials in Agent
    Security, and hands each token directly to its application's secret store.
11. With each credential: unknown ticket → `404`; Vector Design on the file name check → `403`;
    one owner-chosen ticket → `200`.

### Rollback

| Situation | Action | Effect |
|---|---|---|
| An application misbehaves | Owner revokes its credential in Agent Security | immediate; that application only |
| The endpoints misbehave | Revoke both credentials | endpoints answer `401/403` to everyone |
| The deployment itself is suspect | `git revert` the merge on `main` and push, or redeploy commit `68ce859` in Render | previous build restored; no data to undo |

There is nothing to roll back in the database: there is no migration, and the only rows written are
security log rows, which the previous build simply lists. Credentials created in step 10 are ordinary
rows; revoking them is enough.

---

## F. Credential setup (owner, after deployment)

The token is shown **once**, on screen, to the owner. It is never sent by chat, e-mail, report or
source control, and the ERP cannot show it again.

1. ERP admin → *Agent Security* → "Create credential".
   - **CCP Vector Design**: agent name `CCP Vector Design`, agent id `ccp-vector-design`,
     "Credential for" = **CCP Vector Design** (job lookup, item lookup).
   - **CCP Prepress**: agent name `CCP Prepress`, agent id `ccp-prepress`,
     "Credential for" = **CCP Prepress** (job lookup, item lookup, file name check).
   Leave "allow proposals" off; it does not apply. Create them one at a time.
2. Copy the token straight from the screen into that application's secret file — one file per
   application, containing only the token:
   - Windows side (also used by the ERP live-check tool):
     `C:\Users\<you>\.ccp-secrets\ccp-vector-design-erp.token` and `...\ccp-prepress-erp.token`.
   - Each application reads its own file (or an environment variable loaded from it) at start-up.
     The file stays outside every repository and is readable only by the owner's account.
   - Vector Design must not hold the Prepress token and the reverse.
3. Each application also needs: the ERP address (interface section 2) and the signing rule
   (interface section 12.1). Nothing else.
4. Verify: `node tools/ccp-integration-live-check.mjs --vector-token-file <file> --prepress-token-file <file> --item-ticket <ticket the owner names>`.
   The tool prints check names and status codes only.
5. To withdraw access: *Agent Security* → revoke. Effective on the next request. A lost or exposed
   token is handled the same way: revoke, create a new one.

Neither application receives the shop-wide RIP upload token, and neither credential has a write scope.

---

## Test results (2026-12-14, branch `ccp-integration-phase1`)

| Check | Result |
|---|---|
| `tests/ccp-integration-v1-2026-12-14.test.ts` | 43 of 43 pass |
| Full suite (`npm test`, 224 files, 4,762 tests) | 4,755 pass, 6 skipped, 1 known failure (below) |
| `npm run build` | passes |
| `npm run typecheck` | 263 errors, all in files that existed before this work (same count as before); none in the new or changed files |

Known, documented, not caused by this work:

- `tests/james-production-closeout-2026-11-20.test.ts` — one Production Board test uses a fixed due date
  of 2026-12-05 and expects "not overdue"; that date has passed. Not changed.
- 263 pre-existing type errors (for example in `app/routes/app.quotes.tsx`). Not changed.
- Under full parallel load a slow source-scanning test can occasionally pass its 5-second limit; it
  passes on its own.

What the 43 tests cover: valid and invalid authentication; signature bound to method and path; old
signature form refused; revoked, sales-agent and legacy credentials refused; Vector Design refused on
the file name check; RIP upload token refused in every position; CCP credential refused on the
sales-agent endpoint; rate limit and failed-attempt throttle; job and item lookup; customer display
label (company, fallback, none); ticket of the wrong kind, malformed and unknown tickets; another
shop's credential; no contact, financial or internal fields in output; file name check for layer
suffixes, ticket mismatch, revision (R2), reprint (P1), 120-character limit, closed job, unsupported
type, typed run mark, bad input, oversize body, planner disabled; the answer equals the production plan
endpoint's answer; the routed name is still matched by the RIP result matcher; business tables identical
before and after; the only writes are the audit row and "last used"; audit rows hold no token, body,
file name or customer data; strangers cannot grow the log; routing, watcher and RIP files do not
reference the integration code.

---

## Owner decisions

| Decision | State |
|---|---|
| Deploy the read-only endpoints | authorised 2026-12-14 |
| Usage audit | approved 2026-12-14; implemented |
| Customer display label | approved 2026-12-14; company name, else customer name |
| Create the two credentials | owner action after deployment (part F) |
| File links: only `https://` links are returned; internal ERP file paths are withheld | open |
| Vector Design and Prepress status lists for the mapping table | requested from the other session |
| Write access (part B), preflight storage (part C), status writes, automatic release (part D) | not active; separate review |
