# CCP ERP — Interface for CCP applications

| | |
|---|---|
| Interface version | **0.3.0** (read-only integration API v1 with a customer display label and credential usage audit; deployment authorised by the owner 2026-12-14) |
| Supersedes | 0.2.0 and 0.1.0 (both kept beside this file) |
| Date | 2026-12-14 |
| ERP build described | live: commit `68ce859` (confirmed by `GET /api/health` on 2026-12-14). Sections 10 and 12 describe the Phase 1 integration build; it is live once `GET /api/health` reports a newer commit and the endpoints answer `401` without a credential. |
| Audience | CCP Vector Design (port 4317), CCP Prepress (port 4318), future CCP AI Arsenal applications |
| Status | Read-only lookup and file name check: built, tested, deployment authorised. Every write capability stays inactive (section 16). |

In the code and its documents the ERP is called **GSO ERP**; this document calls it "the ERP".
Every statement in sections 1–12 was read from the code or the live service. Where the older
design documents and the code disagree, the code is given and the difference is noted.

**Versioning of this document.** `MAJOR.MINOR.PATCH`. PATCH = corrections. MINOR = additions that do not
break a consumer (new optional field, new endpoint). MAJOR = a change a consumer must react to (ticket
grammar, filename grammar, a removed field). A new version is a new file
(`CCP_ERP_INTERFACE_v<version>.md`); old files stay. Consumers record the interface version they were
built against.

---

## 1. The rules every CCP application follows

1. **The ERP is the only source of job identity.** A job is `GSO-YYYYMMDD-NNNN`; an item is that plus
   `-NN`. No other application creates, guesses, reformats or reserves a value of this shape.
2. An application's own records (design id, prepress package id) are **its own keys**. They refer to an
   ERP item by storing the ERP item ticket beside them. They never replace it.
3. **The ERP owns** orders, quotes, jobs, items, production filenames issued to the RIP, production
   status, proof approval and actual cost. Other applications read these; they do not write them.
4. Employees' original files are never renamed or deleted by any application. The ERP's watcher is the
   only thing that copies a file to a RIP hot folder.
5. Nothing in this document authorises a write to the live ERP. All listed write endpoints belong to
   existing ERP agents (the RIP PC watcher, result sync, sales agents). The integration API (section 12)
   is read-only.
6. A file with no exact match to an existing job is never turned into a job. It waits for staff review.
7. In the first release, an employee explicitly approves and performs every submission of a file to
   production. No application drops files into *Prints For Today* by itself.

---

## 2. Location and address

| | |
|---|---|
| Source workspace | `C:\Users\golde\GSO-ERP-WORKSPACE\wholesale-lite-mvp-release-20261017` (the only clone used for development; other clones on the PC are historical) |
| Read-only copy of this document | `C:\Users\golde\GSO-ERP-WORKSPACE\CCP-SHARED\erp-interface\` |
| Stack | React Router 7 (server-rendered) embedded Shopify admin app, Prisma, PostgreSQL |
| Live address | `https://gso-wholesale-app-live.onrender.com` (Render; deploys on push to `main`) |
| Local port | **None.** The ERP is a hosted service, not a localhost application. It has no fixed port beside 4317 / 4318. |
| Development server | `shopify app dev` through a Shopify tunnel (address changes per run); Vite listens on `PORT` or 3000. Not a stable integration target. |
| Health check | `GET /api/health` → `{"ok":true,"commit":"<7 chars>"}`, no authentication, no database access |
| Staff UI | Inside Shopify admin only (`/app/erp/...`); needs a Shopify staff session |
| RIP PC agent | `C:\GSO-Print-Intake-Agent` on `DESKTOP-KD7NQTS` (scheduled task "GSO Print Intake Agent") |

Consequence for the local applications: they can call **out** to the ERP over HTTPS. The ERP cannot call
**in** to `localhost:4317` or `localhost:4318`. Any exchange is pull or file based.

---

## 3. Identifiers

| Identifier | Format | Example | Issued by | Unique |
|---|---|---|---|---|
| Job ticket | `GSO-YYYYMMDD-NNNN` (UTC date, per-day sequence, 4 digits) | `GSO-20261118-0003` | `allocateJobTicket` — the single allocator, inside a locked transaction | per shop (database constraint) |
| Item ticket | job ticket + `-NN` (line number from 01) | `GSO-20261118-0003-01` | `itemTicketFor` | per shop (database constraint) |
| Run mark | `__[R<n>-][P<n>-]A<n>` at the end of a routed name | `__A1`, `__R2-A1`, `__P1-A1` | ERP only | — |
| Quote-time RIP name | `GSOQ-<digits>` | — | cost calculator | never a production ticket |
| Internal ids | cuid strings (`ProductionJob.id`, `ProductionJobItem.id`, `Quote.id`) | — | database | global |
| Shopify order | order GID (`gid://shopify/Order/…`) in `ProductionJob.orderGid`; order name (`#1234`) in `quoteNumber` | — | Shopify | — |
| File content | full SHA-256, lower-case hex, 64 characters | — | watcher | `PrintIntake` is unique on shop + hash |
| Purchase order | `GSO-PO-…` | — | purchasing | **not** a job ticket |

Patterns to recognise a ticket (case-insensitive; `_` is read as `-`):

```
item ticket   GSO-\d{8}-\d{4}-\d{2}(?!\d)
job ticket    GSO-\d{8}-\d{4}(?!-?\d)
```

Run marks: **A** = the same artwork delivered again after a failed delivery. **R** = corrected artwork
(new file content) for a ticket that was already routed; assigned automatically. **P** = an intentional
reprint; owner or manager action only. A name with no mark means `R1 / P0 / A1`.

A job has one source: ERP quote, paid Shopify order, manual job, or released staged transaction. Each is
idempotent on its own key (quote id, order GID, form request id, transaction id), so one source can never
produce two jobs.

---

## 4. Job and item schema (fields useful to other applications)

There is no "ticket" table. Tickets are columns on the job and the item.

### ProductionJob

| Field | Meaning |
|---|---|
| `id`, `shop` | internal id, tenant |
| `jobTicket` | section 3 |
| `quoteId` | source key: quote id, `shopify_order_<gid>`, `manual_<requestId>`, `released_<id>` |
| `quoteNumber` | readable source reference (order name for Shopify orders) |
| `orderGid` | Shopify order GID when the job came from an order |
| `customerName`, `company`, `email`, `phone` | customer (personal data — never returned by the integration API, section 12.7) |
| `status`, `priority`, `dueDate`, `promisedDate`, `assignedTo`, `rushRequested` | workflow |
| `artworkUrl`, `proofUrl`, `printFileUrl`, `productImageUrl` | job-level file references |
| `proofStatus` + `proofSentAt` / `ViewedAt` / `ApprovedAt` / `RejectedAt`, `proofCustomerComment` | customer proof (section 6) |
| `assetInboxKey` (= job ticket), `assetFolderUrl`, `sourceFolderUrl` | asset folder references |
| `printedAt`, `completedAt`, `shippedAt`, `pickedUpAt`, `active` | lifecycle stamps |
| `actual*` fields, `actualCostFinalized` | actual cost — ERP only |

### ProductionJobItem

| Field | Meaning |
|---|---|
| `id`, `jobId`, `sortOrder` | internal id, parent, order on the job |
| `itemTicket` | section 3 |
| `ripJobName` | the name the RIP job carries; set to the item ticket on creation |
| `suggestedFileName` | the production filename the ERP proposes to staff (section 7) |
| `productTitle`, `variantTitle`, `sku`, `quantity` | what is made |
| `selectedFinish`, `selectedAddOns`, `materialSummary`, `machineSummary` | finish, add-ons (white / gloss / holo), material, press — these decide routing |
| `costSnapshot`, `priceSnapshot` | JSON snapshots; `priceSnapshot` can hold `zakeke.designId` and `personalization.assets[]` |
| `qcResult` (`pass` / `reprint_required` / `hold`), `goodQty`, `spoiledQty` | quality check |
| `reorderSourceItemId`, `reorderArtworkMode` (`same_artwork` / `revision`) | reorder lineage |

An item has **no status column**. Item state is the job status plus `qcResult` plus its runs.

### Related records

| Record | Purpose | Key fields |
|---|---|---|
| `ProductionJobFile` | every file reference on a job | `fileName`, `fileUrl`, `originalFileName`, `jobTicket`, `productionJobItemId`, `fileType` (artwork, proof, dieline, customer_pdf, print_file, image, other), `assetRole` (productImage, artwork, proof, printFile, reference), `assetSource` (manual, google_drive, shopify, zakeke, email, nas, versaworks, rasterlink, generated, customer_upload), `sourceRef`, `matchedBy`, `reusedFromFileId` |
| `ProductionJobEvent` | append-only history | `eventType`, `message`, `oldValue`, `newValue`, `createdBy` |
| `ProductionChecklistItem` | checklist per job | `section` (prepress, production, qc, packing), `label`, `completed` |
| `ProductionRun` | original / reprint / remake runs per item | `runNumber`, `kind`, `status`, `runLabel` (e.g. `P1-A1`) |
| `PrintIntake` | one row per dropped file | section 8 |
| `PrintLogImport` / `PrintLogEntry` | RIP results | section 9 |
| `Quote` / `QuoteItem` | quotes | `QuoteItem.artworkUrl`, `proofUrl`, snapshots |

---

## 5. Job ticket (work order)

| Form | Where | Access |
|---|---|---|
| Printable work order | `/app/erp/production/<jobId>/print` | Shopify staff session |
| Job workspace ("Tickets and files" panel) | `/app/erp/production-job/<jobId>` | Shopify staff session |
| Proof sheet | `/app/erp/production/<jobId>/proof` | Shopify staff session |
| Customer proof page | `/proof/<token>` | secret link per job |

The work order shows: job ticket, source reference, customer, status, priority, due date, assignee, asset
folders; per item — item ticket, RIP name, product, suggested filename, variant / SKU, quantity,
material, finish, production finish, colour / label set, recipe, notes; files; print-log actuals;
checklist; notes; the 15 latest events. Recommended folder name: `<jobTicket> - <company or customer>`.

**Machine-readable form:** the integration API returns a job or an item as JSON to an authorised CCP
application (section 12). It carries production fields and one customer display label — no customer contact or financial data.

---

## 6. Status definitions

### Job status (`ProductionJob.status`) — the authoritative list

`new`, `prepress`, `proof_needed`, `proof_sent`, `proof_approved`, `ready_to_print`, `printing`,
`cutting`, `laminating`, `qc`, `packing`, `ready_for_pickup`, `shipped`, `picked_up`, `completed`,
`on_hold`, `reprint_needed`, `cancelled`.

Enforced rules: `shipped` and `picked_up` are set only by recording the shipment or pickup. `completed`
is allowed only from `shipped` or `picked_up` and only when every item has passed quality check.
`cancelled` releases reserved stock. Otherwise staff may move between statuses freely.

Groupings used by the ERP: print stage = `proof_approved`, `ready_to_print`, `printing`,
`reprint_needed`. Closed for new files = `completed`, `cancelled`, `archived`.

### Proof status (`ProductionJob.proofStatus`)

`draft` → `sent` → `viewed` → `approved` or `changes_requested`. Set by staff and by the customer proof
page. This is the **only** stored artwork approval in the ERP. A reorder with revised artwork is held at
intake until `proofStatus` is `approved`.

The three-state art approval in the design documents (technical preflight passed / customer approved /
final art approved, each bound to a file version and hash) exists as logic only. It is **not stored** and
no endpoint accepts it.

### Other vocabularies

| Record | Values |
|---|---|
| Print intake (`PrintIntake.status`) | `routed`, `review`, `failed`, `retry_allowed`, `assigned`, `rejected` |
| Item quality check | `pass`, `reprint_required`, `hold` |
| Production run | `open`, `qc_passed`, `qc_failed`, `cancelled` |
| Quote | `draft`, `sent`, `approved`, `deposit_paid`, `paid`, `production`, `completed`, `won`, `lost`, `canceled`, `expired` |
| RIP result match (derived) | `attached`, `ambiguous`, `unmatched` |

---

## 7. Canonical RIP filename rules

Three names exist for one item. Only the third reaches the RIP.

**1. Suggested production filename** (`ProductionJobItem.suggestedFileName`) — what staff are told to use.

```
quote / manual item   <ITEMTICKET>_<PRODUCT>_<VARIANT>_QTY<n>
Shopify order item    <ITEMTICKET>_<PRODUCT>_<FINISH>_<COLOR>_QTY<n>
jar with jar colour   <ITEMTICKET>_<PRODUCT>_<FINISH>_<JARCOLOR>_<LABELSET>_QTY<n>
```

Tokens are upper case, `A–Z 0–9 .` with `-` for everything else, at most 40 characters each.
Example: `GSO-20261118-0003-01_STICKER-BAG_MATTE_QTY500`.

**2. Dropped filename** — whatever the person or application saved. How it is matched is in section 8.

**3. Routed (RIP) name** — generated by the ERP when it routes a file.

```
<ITEMTICKET>__<cleaned original name>[-x<6 hex>][_cmyk|_g|_w][__run mark]
```

- Leads with the exact item ticket (or the item's custom `ripJobName` when staff set one).
- `__` separates segments and is reserved.
- Characters: `A–Z a–z 0–9 . _ -`. Maximum 120 characters before the extension. When a name is cut, the
  ticket, the collision mark, the layer suffix and the run mark always survive.
- `-x<6 hex>` is added only when two different files of one item would get the same cleaned name.
- The default run has no mark; later runs follow section 3.
- Example: `crud_HEATH_F_CMYK.pdf` on item `GSO-20261119-0042-01` → `GSO-20261119-0042-01__crud_HEATH_F_CMYK.pdf`.

**Layer suffixes** (owner-confirmed 2026-11-18), read as a whole token after the first segment:
`_cmyk` = CMYK layer, `_g` or `_gloss` = gloss layer, `_w` = white layer. `_F`, `_B` and all other
suffixes carry no meaning. Layer files of one design are planned together so one job is never split
across presses.

**Accepted file types:** `.pdf .eps .ai .tif .tiff .png .jpg .jpeg`.

**Press decision** (ERP only): explicit press on the item → explicit `ROLAND` / `MIMAKI` word in the
filename → gloss anywhere on the job means Roland → otherwise CMYK or white on the stated press, default
Mimaki. Gloss with the Mimaki selected, or instructions that contradict each other, go to review. There
is no load balancing at intake.

Note: the older contract documents describe a longer name
(`<TICKET>__<PRINTER>__<MODE>__<Customer>__<Product>__<A#>`) and jobs created automatically for unmatched
files. Since 2026-11-18 the live server does not create jobs at intake, so that form is no longer issued
for new files.

---

## 8. "Prints For Today" intake

### Folders (NAS)

| Folder | Role |
|---|---|
| `\\SynologyNAS\GSOP\GSOP\Prints For Today` | inbox — files directly in this folder are scanned |
| `…\Prints For Today\GSO-YYYYMMDD-NNNN[ anything]` | job folder — the leading ticket identifies the job; other subfolders are ignored |
| `…\Prints For Today\_routed-archive` | originals, moved here after a verified copy |
| `\\SynologyNAS\GSOP\GSOP\print-intake\agent-logs` | watcher log and ledger |
| `\\SynologyNAS\GSOP\GSOP\print-intake\error` | error area |
| `C:\MijCtrl\Hot\UCJV-300` (RIP PC) | Mimaki RasterLink hot folder |
| `C:\ProgramData\Roland DG VersaWorks7\Printers\LG-640\Input-A` (RIP PC) | Roland VersaWorks hot folder |

### Watcher

`gso-print-intake-agent.ps1`, **v1.11 installed** as of the last check on 2026-11-23 (v1.12 is in the repository, not installed). Runs as
the scheduled task "GSO Print Intake Agent" at sign-in of the RIP PC user, loops every 30 seconds.
It reads its configuration and token from `C:\GSO-Print-Intake-Agent\gso-print-intake-agent-config.json`.

### Sequence for one file

1. File appears in the inbox and is unchanged for 20 seconds. Files older than the configured cutoff are
   ignored. At most 60 eligible files per scan; more stops the watcher.
2. Watcher claims the file (`.gsoclaim`), computes the SHA-256, checks its ledger (same content is never
   routed twice).
3. Watcher asks `POST /api/print-intake/route-plan`.
4. The server matches the file to an **existing** job, in this order, exact matches only:
   a. item ticket in the filename;
   b. job ticket in the filename, when the job has one item;
   c. job ticket at the start of the folder name (single item, or the exact stored name of one item);
   d. filename equal to an item's `suggestedFileName` / `ripJobName`, or the job's print / artwork file;
   e. filename equal to a stored job file name, when the job has one item.
   Two or more candidates never route.
5. **Match** → the plan says `route`, with job, item, tickets, routed name and press. The watcher copies
   the file to that press's hot folder under the routed name, verifies the copy, writes its ledger,
   reports `routed`, then moves the original to `_routed-archive`.
6. **No match** → the plan says `review` ("needs review — link to job"). The file stays where it is. No
   job is created. Staff assign it to a job in *Incoming Print Files* (`/app/erp/print-intake`); the next
   pass routes it.
7. Held: a ticket on a closed job, conflicting tickets, a multi-item job without an item, a press
   conflict, an unsupported type, a revised reorder without proof approval.

### Health

Each pass the watcher checks in through `POST /api/print-intake/status`. *Incoming Print Files* shows
green when the last check-in is under 15 minutes old, red after that.

---

## 9. RIP result reconciliation

| Source | Path | State at the last RIP PC audit (2026-11-20; not re-checked for this document) |
|---|---|---|
| Mimaki RasterLink | job results → `gso-rasterlink-sync.ps1` → `POST /api/rip-imports/upload` | **not enabled** (no task registered) |
| Roland VersaWorks | job-log CSV exported by hand into `rip-logs\roland\incoming` → same script → same endpoint | **disabled** |
| Manual | CSV upload in the ERP (RIP Imports page) or `POST /api/print-logs/upload` | available |

Each result row becomes a `PrintLogEntry` (raw row kept unchanged). One shared matcher links it to a job,
in this order, exact only: item ticket → `ripJobName` → job ticket → stored `suggestedFileName`. The
ticket is lifted from the start of the RIP job name, so the routed name of section 7 is what makes a
result match. Two or more candidates are stored as *ambiguous* and never attached automatically; rows
with no ticket are *unmatched*; both are resolved by staff in RIP Import Review.

Duplicates are refused at file level (hash) and row level (natural key). Cancelled and error events are
kept and never counted as actuals. Only exact or owner-assigned matches may feed actual cost, and the
write-back re-checks each row against the job. Runs are grouped by the run mark, so a reprint is never
merged into the original run.

Recorded per row: press, job name, media / profile, status, square feet, CMYK / white / gloss ink (mL),
print minutes, RIP and print start / end.

---

## 10. API endpoints and authentication

All paths are relative to the live address. JSON unless stated.

### Credential types

| | Credential | Used by | How it is sent |
|---|---|---|---|
| **A1** | Sales-agent credential (scopes `intake:create`, `proposal:create`) | outside sales agents | `Authorization: Bearer <tokenId>.<secret>` + timestamp + signature of `<timestamp>.<body>` |
| **A2** | **CCP application credential** (scopes `jobs:read`, `filenames:validate`) — new in 0.2.0 | CCP Vector Design, CCP Prepress | same headers; signature also covers method and path (section 12) |
| **B** | Print-log upload token, one per shop | RIP PC watcher and result sync only | `token` in the body or `x-gso-rip-token` / `x-gso-print-log-token` |
| **C** | Shopify | webhooks, storefront, staff UI | Shopify signature or staff session |

A1 and A2 are the same kind of record (one per application, created by the owner in *Agent Security*,
secret stored only as a hash, shown once, revocable at any time). What a credential may do is decided
only by its scopes; a scope is never implied. The tenant always comes from the credential.

Credential B is **not** accepted by any integration endpoint and is not given to any CCP application.
Watcher and result-sync authentication are unchanged.

### Endpoints

| Endpoint | Auth | Purpose | Writes |
|---|---|---|---|
| `GET /api/health` | none | liveness + commit | nothing |
| **`GET /api/integration/v1/jobs/<jobTicket>`** | A2 `jobs:read` | one job with its items (section 12) | **nothing** |
| **`GET /api/integration/v1/items/<itemTicket>`** | A2 `jobs:read` | one item with its job summary (section 12) | **nothing** |
| **`POST /api/integration/v1/filenames/validate`** | A2 `filenames:validate` | what the ERP would do with a print file name (section 12) | **nothing** |
| `POST /api/print-intake/route-plan` | B | watcher: plan one dropped file | intake rows (nothing when `dryRun`) |
| `POST /api/print-intake/report` | B | watcher: outcome of a routed file | intake row, job event, job file |
| `POST /api/print-intake/status` | B | watcher: heartbeat, pending retries, dispositions | heartbeat; review row |
| `POST /api/rip-imports/upload` | B | RIP result file | print-log import + entries |
| `POST /api/print-logs/upload` | B | print-log CSV | print-log import + entries, job events |
| `POST /api/quote-rip-results/sync` | B | quote-time RIP ink results | print-log import + entries |
| `POST /api/agent/intake` | A1 `intake:create` | sales lead for staff review | review-queue item |
| `POST /api/agent/proposals` | A1 `proposal:create` | proposal awaiting staff approval | approval record |
| `GET / POST /api/ops/worker/run` | server environment token | internal worker | internal |
| `POST /api/slack/interactions` | Slack signature | Slack buttons | internal |
| `POST /webhooks/orders_paid` | C | paid order → production job | job |
| `/apps/wholesale-lite/*` | C | storefront | storefront only |
| `/proof/<token>` | secret link | customer proof page | proof status |
| `/app/erp/*` | C (staff session) | staff UI | — |

The three endpoints in bold are the only ones a CCP application calls.

---

## 11. External references the ERP already supports

| Mechanism | Used for | Reusable for CCP applications |
|---|---|---|
| `ProductionJobFile.assetSource` + `sourceRef` (+ `productionJobItemId`) | Zakeke: `assetSource = zakeke`, `sourceRef = <design id>`; customer uploads: `customer_upload`, `sourceRef = <asset id>` | **Yes — the place chosen** for a Vector Design project / revision id and a Prepress job / package id (section 15; designed, not active). No schema change: `assetSource` is free text. |
| `ProductionJobItem.priceSnapshot` JSON | `zakeke.designId`, `personalization.assets[]` | order-time data only; not for later writes |
| `AgentApiCredential` (`sourceType`, `scopes`) | sales agents; **CCP applications since 0.2.0** | in use |
| `StagedTransaction` (`source` + `externalId`, unique) | QuickBooks documents, proposals awaiting release | pattern only |
| `OpsExternalEventReceipt` (`source` + `externalId`, unique) | Slack event de-duplication | pattern only |

There is no `externalRef` or `sourceApp` column on jobs or items, and none is needed.

---

## 12. Integration API v1 (read-only)

Base path: `/api/integration/v1`. Every response carries `interfaceVersion` and `Cache-Control: no-store`.

### 12.1 Authentication

Three headers on every request:

| Header | Value |
|---|---|
| `Authorization` | `Bearer <tokenId>.<secret>` — the one-time token shown when the credential was created |
| `x-gso-agent-timestamp` | Unix time, seconds or milliseconds, digits only; must be within 5 minutes of ERP time |
| `x-gso-agent-signature` | lower-case hex of `HMAC-SHA256(secret, signingString)` |

```
signingString = <timestamp> + "." + <METHOD> + "." + <path and query> + "." + <raw body>
```

- `<METHOD>` is upper case (`GET`, `POST`). `<path and query>` is exactly what is requested, starting at
  `/api/...`, including `?…` if any. `<raw body>` is the exact bytes sent; empty for `GET`.
- Example for a lookup: `1765730000000.GET./api/integration/v1/items/GSO-20261214-0001-01.`
  (note the trailing dot — the body is empty).
- A signature made for one ticket or one method is refused on another.

### 12.2 Credentials and scopes

| Application | Profile in *Agent Security* | Scopes | May call |
|---|---|---|---|
| CCP Vector Design | "CCP Vector Design" | `jobs:read` | job lookup, item lookup |
| CCP Prepress | "CCP Prepress" | `jobs:read`, `filenames:validate` | job lookup, item lookup, file name check |
| (later) Studio, Animation, Social Studio | to be defined per application | none yet | nothing |

- One credential per application. Never shared between applications, never the RIP upload token.
- Created and revoked only by the owner, in the ERP (*Agent Security* → "Credential for"). The token is
  shown once; the ERP stores only a hash and cannot show it again. Revoking takes effect on the next request.
- A CCP credential cannot submit sales leads or proposals, and a sales-agent or legacy credential cannot
  call the integration endpoints.
- `references:register` is a reserved scope name. No profile grants it and no endpoint accepts it (section 15).
- Keep the token in the application's own secret store. Never in source control, logs, reports or chat.

### 12.3 Limits

| Limit | Value | Answer when exceeded |
|---|---|---|
| Requests per credential | 60 per minute, 1,000 per hour | `429 rate_limited`, `Retry-After` 60 or 600 |
| Refused requests per token id | 20 in 5 minutes | `429 too_many_failed_attempts`, `Retry-After` 300 |
| Request body (file name check) | 8 KB | `413 body_too_large` |
| `originalFileName` | 200 characters | `400 file_name_too_long` |
| Rows per list (items, files, intake files) | 100 each | list is cut at 100 |
| Timestamp tolerance | ±5 minutes | `401 invalid_authentication` |

Limits are counted in memory by the ERP server and reset when it restarts. Every correctly signed
request uses allowance, including one refused for its scope.

### 12.4 Errors

Every error has the same shape:

```json
{ "interfaceVersion": "0.3.0", "ok": false, "error": { "code": "not_found", "message": "No job with this ticket." } }
```

| Status | `code` | Meaning |
|---|---|---|
| 400 | `invalid_ticket`, `invalid_item_ticket` | not an ERP ticket of the right kind |
| 400 | `missing_file_name`, `file_name_too_long`, `invalid_layer`, `invalid_file_hash`, `invalid_json` | bad input to the file name check |
| 401 | `invalid_authentication` | missing or wrong credential, secret, timestamp or signature (one answer for all) |
| 403 | `credential_revoked` | the credential was disabled |
| 403 | `missing_scope` | the credential lacks the scope for this endpoint |
| 404 | `not_found`, `item_not_found` | no such ticket in this shop |
| 405 | `method_not_allowed` | wrong HTTP method |
| 413 | `body_too_large` | body over 8 KB |
| 415 | `json_required` | `Content-Type` is not `application/json` |
| 429 | `rate_limited`, `too_many_failed_attempts` | wait for `Retry-After` seconds |
| 500 | `internal_error` | the ERP failed; retry later |
| 502 / 503 | `planner_unavailable` | the ERP could not produce a read-only plan (file name check only) |

### 12.5 `GET /api/integration/v1/jobs/<jobTicket>`

Scope `jobs:read`. `<jobTicket>` is `GSO-YYYYMMDD-NNNN` (letter case and `_` for `-` are tolerated).

Response `200`:

```json
{
  "interfaceVersion": "0.3.0",
  "ok": true,
  "job": {
    "jobTicket": "GSO-20261214-0001",
    "source": "manual",
    "customer": { "displayName": "Synthetic Cafe Co", "basis": "company" },
    "status": "prepress",
    "statusLabel": "Prepress",
    "closedForNewFiles": false,
    "active": true,
    "priority": "normal",
    "rush": false,
    "dueDate": "2026-12-20T00:00:00.000Z",
    "promisedDate": null,
    "proof": { "status": "approved", "sentAt": null, "approvedAt": "2026-12-13T00:00:00.000Z", "changesRequestedAt": null },
    "createdAt": "2026-12-12T00:00:00.000Z",
    "updatedAt": "2026-12-13T00:00:00.000Z",
    "items": [ { "…": "item object, section 12.7" } ],
    "jobFiles": [ { "…": "file object, section 12.7 — files not tied to one item" } ]
  }
}
```

| Field | Values |
|---|---|
| `source` | `shopify`, `quote`, `manual`, `intake`, `other` |
| `customer` | one display label so staff can recognise the job: `displayName` is the job's company name (`basis: "company"`), or the customer name when the job has no company (`basis: "customer_name"`); `null` when the job has neither. Nothing else about the customer is returned. |
| `status` | section 6 |
| `closedForNewFiles` | `true` when the job is completed, cancelled, archived or inactive — a new file would be held |
| `proof.status` | `draft`, `sent`, `viewed`, `approved`, `changes_requested` |

### 12.6 `GET /api/integration/v1/items/<itemTicket>`

Scope `jobs:read`. `<itemTicket>` is `GSO-YYYYMMDD-NNNN-NN`.

Response `200`: `{ "ok": true, "item": { item object }, "job": { job fields as in 12.5 without "items" and "jobFiles", plus "itemCount" } }`.

### 12.7 Item, file and intake-file objects

```json
{
  "itemTicket": "GSO-20261214-0001-01",
  "jobTicket": "GSO-20261214-0001",
  "line": 1,
  "product": { "title": "Sticker Bag", "variant": "4x5", "sku": "SB-45" },
  "quantity": 500,
  "specifications": {
    "finish": "Matte + Spot Gloss",
    "material": "Matte BOPP",
    "press": "roland",
    "layers": ["cmyk", "gloss"],
    "layerSuffixes": ["_cmyk", "_g"]
  },
  "productionFile": {
    "suggestedFileName": "GSO-20261214-0001-01_STICKER-BAG_MATTE_QTY500",
    "ripJobName": "GSO-20261214-0001-01"
  },
  "qcResult": null,
  "reorderArtworkMode": null,
  "files": [
    { "fileName": "zakeke-design-D123", "originalFileName": null, "fileType": "artwork", "role": "artwork",
      "source": "zakeke", "sourceRef": "D123", "itemTicket": "GSO-20261214-0001-01", "url": null,
      "createdAt": "2026-12-12T01:00:00.000Z" }
  ],
  "intakeFiles": [
    { "originalFileName": "art_cmyk.pdf", "routedName": "GSO-20261214-0001-01__art_cmyk__R2-A1", "press": "roland",
      "status": "routed", "reviewReason": null, "ticket": "GSO-20261214-0001-01",
      "run": { "revision": 2, "reprint": 0, "attempt": 1 }, "runMark": "R2-A1",
      "contentSha256": "<64 hex>", "receivedAt": "2026-12-13T05:00:00.000Z" }
  ]
}
```

| Field | Meaning |
|---|---|
| `specifications.press` | `mimaki`, `roland`, or `null` when the item does not state one (the ERP decides at routing) |
| `specifications.layers` | layers the item's finish calls for: always `cmyk`; `white` and `gloss` when required |
| `specifications.layerSuffixes` | the file name suffix for each of those layers |
| `productionFile` | the ERP's suggested production file name and RIP job name for the item |
| `files[]` | file references on the item. `url` is given only for `https://` links; internal ERP paths are `null`. `source` + `sourceRef` carry an outside system's own id (for example a Zakeke design id) |
| `intakeFiles[]` | **canonical production file information**: every print file the ERP has received for the item, with the routed (RIP) name it issued, press, intake status (section 6) and run |
| `qcResult` | `pass`, `reprint_required`, `hold`, or `null` |
| `reorderArtworkMode` | `same_artwork`, `revision`, or `null` |

**Never returned** by any integration endpoint: customer e-mail, phone, addresses, notes, prices, costs,
payment or invoice data, the proof link token, shipping tracking, internal database ids. These fields
are not read from the database for these endpoints. The only customer information is the `customer`
display label in the job object (section 12.5).

### 12.8 `POST /api/integration/v1/filenames/validate`

Scope `filenames:validate`. Asks: *for this item, what would the ERP do with this print file?*

The answer comes from the ERP's existing print-intake planner, run in its read-only dry-run mode — the
same code the RIP PC watcher's plan uses. Nothing is allocated, routed or recorded, and no file is
involved: only the name (and, when supplied, the content hash) is examined.

Request (`Content-Type: application/json`):

| Field | Required | Meaning |
|---|---|---|
| `itemTicket` | yes | an existing ERP item ticket |
| `originalFileName` | yes | the file's own name with extension, at most 200 characters |
| `layer` | no | `cmyk`, `gloss` or `white` — the layer this file is meant to be |
| `fileSha256` | no (recommended) | full SHA-256 of the file, 64 hex characters. Needed for the ERP to tell a retry from a revision |
| `fileSize` | no | bytes |
| `subfolder` | no | name of the job folder the file would sit in, if any |

Response `200`:

```json
{
  "interfaceVersion": "0.3.0",
  "ok": true,
  "valid": true,
  "readOnly": true,
  "wrote": false,
  "itemTicket": "GSO-20261214-0001-01",
  "jobTicket": "GSO-20261214-0001",
  "originalFileName": "Flavaz Camp_cmyk.pdf",
  "dropFileName": "GSO-20261214-0001-01_Flavaz Camp_cmyk.pdf",
  "layer": { "requested": "cmyk", "detected": ["cmyk"], "expectedForItem": ["cmyk", "gloss"] },
  "plan": {
    "decision": "route",
    "rule": "item_ticket",
    "press": "roland",
    "routedName": "GSO-20261214-0001-01__Flavaz_Camp_cmyk",
    "routedFileName": "GSO-20261214-0001-01__Flavaz_Camp_cmyk.pdf",
    "routedNameLength": 38,
    "routedNameMax": 120,
    "run": { "revision": 1, "reprint": 0, "attempt": 1, "evaluated": true },
    "reasons": ["…"]
  },
  "issues": [ { "severity": "warning", "code": "…", "message": "…" } ]
}
```

| Field | Meaning |
|---|---|
| `valid` | `true` only when the ERP would route the file to the requested item and there is no `error` issue |
| `dropFileName` | the name to save the file under for the drop: the item ticket in front of the file's own name (unchanged when the name already carries that ticket). **Use this value; do not build it.** |
| `plan.decision` | `route` or `review` (held for staff) |
| `plan.press` | `mimaki` or `roland` — the ERP's routing decision |
| `plan.routedName` / `routedFileName` | the name the ERP would issue to the RIP (section 7), without / with extension. Information only — the watcher applies it |
| `plan.run` | revision / reprint / attempt the ERP would assign. `evaluated` is `false` when no `fileSha256` was sent |
| `plan.reasons` | the planner's own reason codes |
| `wrote` | always `false` |

Issue codes:

| Severity | `code` | Meaning |
|---|---|---|
| error | `unsupported_file_type` | not `.pdf .eps .ai .tif .tiff .png .jpg .jpeg` |
| error | `file_name_ticket_mismatch` | the name carries a different ERP ticket |
| error | `layer_suffix_missing`, `layer_suffix_mismatch` | the name does not end with the suffix of the requested layer |
| error | `would_not_route` | the ERP would hold the file; the message gives the reason |
| error | `planned_item_differs` | the ERP would attach the file to another item |
| error | `routed_name_too_long` | the routed name would pass 120 characters (the ERP normally shortens it itself) |
| warning | `layer_not_expected_for_item` | the item's finish does not call for that layer |
| warning | `multiple_layer_suffixes` | more than one layer suffix in the name |
| warning | `run_mark_in_file_name` | a run mark was typed into the name; run marks are issued by the ERP |
| warning | `job_closed_for_new_files` | the job is completed, cancelled or inactive |
| warning | `file_hash_not_supplied` | collision and run marks were not evaluated |

The result is a prediction for the moment of the call. The plan made when the file is really dropped is
the authority; it can differ if the job, its files or its runs changed in between.

### 12.9 Example (synthetic values)

Node 18+; the token comes from the application's secret store, never from source.

```js
import crypto from "node:crypto";

const BASE = "https://<erp-host>";
const [tokenId, secret] = process.env.CCP_ERP_TOKEN.split(/\.(.*)/s);   // "<tokenId>.<secret>"

async function erp(method, path, body = "") {
  const timestamp = String(Date.now());
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${method}.${path}.${body}`).digest("hex");
  const response = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: `Bearer ${tokenId}.${secret}`,
      "x-gso-agent-timestamp": timestamp,
      "x-gso-agent-signature": signature,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body || undefined,
  });
  return { status: response.status, data: await response.json() };
}

await erp("GET", "/api/integration/v1/items/GSO-20261214-0001-01");
await erp("POST", "/api/integration/v1/filenames/validate", JSON.stringify({
  itemTicket: "GSO-20261214-0001-01",
  originalFileName: "Flavaz Camp_cmyk.pdf",
  layer: "cmyk",
  fileSha256: "b".repeat(64),
}));
```

The tickets above are synthetic. They do not exist in the live ERP.

### 12.10 Usage audit

Each request made with a known credential is recorded in the ERP's agent security log (visible to the
owner on *Agent Security*):

| Recorded | Not recorded |
|---|---|
| credential, application name | the token, the secret, the signature |
| capability asked for (`jobs:read`, `filenames:validate`), endpoint, method | request and response bodies |
| the ERP ticket asked about | file names, customer data |
| HTTP status and result code, time | |
| a hash of the caller address and user agent | |

The credential's "last used" time is updated whenever it authenticates and carries the scope.
Requests with no credential or an unknown token id, and rate-limit refusals, are not recorded (they are
throttled in memory). The audit is the only database write these endpoints make; lookups and the file
name check themselves remain read-only.

---

## 13. Status mapping

Rules:

- The ERP's status lists (section 6) do not change to fit another application.
- A creative or prepress approval **never** changes an ERP status. No integration endpoint writes one.
- The other applications **read** ERP status and show it; they keep their own statuses for their own work.

The Vector Design and Prepress status lists were not available to this document. The middle columns
below are therefore **stages, not their real status names**; each application fills in its own names
against these rows.

| Stage of the work | Vector Design (its own status) | Prepress (its own status) | ERP job status while this is true | ERP proof status |
|---|---|---|---|---|
| Job exists, no artwork work yet | not started | — | `new` | `draft` |
| Artwork being created or revised | in design / revision | — | `new` or `prepress` | `draft` |
| Artwork handed to Prepress | sent to prepress | received | `prepress` | `draft` |
| Technical check running or failed | — | preflight / needs correction | `prepress` | `draft` |
| Technical check passed | — | preflight passed | `prepress` or `proof_needed` | `draft` |
| Proof with the customer | — | waiting for approval | `proof_sent` | `sent` / `viewed` |
| Customer asked for changes | revision requested | returned | `proof_needed` | `changes_requested` |
| Customer approved | approved | approved for production | `proof_approved` | `approved` |
| Employee released the file to production | — | released (first release: an employee does this by hand) | `ready_to_print` → `printing` | `approved` |
| Printed and finishing | — | closed | `cutting`, `laminating`, `qc`, `packing` | `approved` |
| Reprint needed | (new revision only if artwork changes) | re-released by an employee | `reprint_needed` | `approved` |
| Finished | — | — | `ready_for_pickup`, `shipped`, `picked_up`, `completed` | `approved` |
| Stopped | — | — | `on_hold`, `cancelled` | any |

Who sets what:

| ERP field | Set by | Never set by |
|---|---|---|
| Job status | ERP staff (and the ERP's own shipment / pickup / quality-check rules) | Vector Design, Prepress |
| Proof status | ERP staff and the customer on the ERP proof page | Vector Design, Prepress |
| Intake status of a file | ERP watcher and ERP staff | Vector Design, Prepress |

What an application should do with ERP status it reads:

- `closedForNewFiles: true` → do not offer release; the file would be held.
- `proof.status` not `approved` on an item whose `reorderArtworkMode` is `revision` → the ERP will hold the file.
- `on_hold` or `cancelled` → stop and show it.

---

## 14. Integration testing instructions

1. **Do not test against live jobs or live folders.** No test file goes into *Prints For Today* or a RIP
   hot folder. The integration endpoints only read, but a real ticket in a test could lead a person to
   act on it.
2. **Contract tests in the ERP repository** (synthetic records, in-memory database):
   `npx vitest run tests/ccp-integration-v1-2026-12-14.test.ts` — 43 tests. Each application's client
   can be checked against the same request and response shapes used there.
3. **Client self-check before any network call.** With secret `s`, timestamp `1765730000000`, method
   `GET`, path `/api/integration/v1/items/GSO-20261214-0001-01` and an empty body, the signing string is
   `1765730000000.GET./api/integration/v1/items/GSO-20261214-0001-01.` — compare your HMAC of that string
   with any independent HMAC-SHA256 tool.
4. **After deployment**, with a credential issued for the application, in this order (the ERP tool
   `tools/ccp-integration-live-check.mjs` runs exactly these checks, reading tokens from files and
   printing only status codes):
   - no headers → `401 invalid_authentication`;
   - correct headers, a ticket that cannot exist (`GSO-20000101-0001`) → `404 not_found`;
   - a malformed ticket → `400 invalid_ticket`;
   - Vector Design credential on the file name check → `403 missing_scope`;
   - then one ticket the owner names for the purpose → `200`.
5. Record the `interfaceVersion` returned. If it differs from the version the client was built against,
   read the newer document before continuing.

---

## 15. Designed, not active

Full designs are in `docs/integration/CCP_ERP_PHASE1_DESIGN_NOTES.md`. None of this is implemented.

| Capability | State |
|---|---|
| Reference registration (Vector Design project / artwork revision, Prepress job / approved package → ERP item) | designed; scope name reserved; no endpoint |
| Storing Prepress preflight results | proposal only |
| "Release to Production" from Prepress | not offered; first release is by an employee, by hand |
| Any status write from another application | not planned; not active |
| Credentials for Studio, Animation, Social Studio | not defined |

---

## 16. State of this version

| Item | State |
|---|---|
| Job lookup, item lookup, file name check | implemented, tested, deployment authorised by the owner on 2026-12-14 |
| Customer display label, usage audit | implemented and tested (owner approved 2026-12-14) |
| CCP credentials | created by the owner in *Agent Security* after deployment; one per application; read-only scopes only |
| Reference registration, preflight storage, status writes, automatic release | **not active**; separate review |
| Existing ticket allocation, routing, watcher, result sync, RIP upload token | unchanged |

### Changes from 0.2.0

- Job object: added `customer` (one display label). Section 12.5, 12.7.
- Added usage audit (section 12.10). The endpoints now write to the agent security log and the
  credential's "last used"; nothing else.
- A correctly signed request refused for its scope now uses rate-limit allowance (section 12.3).
- `interfaceVersion` in responses is `0.3.0`.

### Changes from 0.1.0 (made in 0.2.0)

- Added: integration API v1 (sections 10, 12), CCP credential scopes, limits, errors, examples, status
  mapping (section 13), testing instructions (section 14).
- Section 5: a machine-readable job / item view now exists (section 12).
- Removed: the "recommended integration points" list of 0.1.0 — items 3 and 4 are now section 12, items 5
  and 6 are in the design notes, items 1 and 2 are restated below.

### Still true from 0.1.0

- **Filename and folder handoff.** A finished print file saved under `dropFileName` (item ticket first,
  layer suffix last) in *Prints For Today*, or in a folder whose name starts with the job ticket, is
  matched, named, routed and archived by the existing watcher. In the first release an employee performs
  this drop.
- **Carry the ticket.** The Vector Design ↔ Prepress transfer carries `erpJobTicket`, `erpItemTicket` and
  `erpInterfaceVersion` beside each application's own ids.
- Write files under a temporary name and rename when complete; one file per layer; never put run marks
  in a name; never copy to a RIP hot folder.
