# CCP ERP — Interface for CCP applications

| | |
|---|---|
| Interface version | **0.1.0** (discovery draft — describes what exists; nothing new is implemented) |
| Superseded by | `CCP_ERP_INTERFACE_v0.2.0.md` (2026-12-14). Kept unchanged as the accepted discovery report. |
| Date | 2026-12-14 |
| ERP build described | commit `68ce859` (live, confirmed by `GET /api/health` on 2026-12-14) |
| Audience | CCP Vector Design (port 4317), CCP Prepress (port 4318), future CCP AI Arsenal applications |
| Status | For owner review. Section 12 lists what would have to be built; none of it is built. |

In the code and its documents the ERP is called **GSO ERP**; this document calls it "the ERP".
Every statement in sections 1–11 was read from the code or the live service. Where the older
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
   existing ERP agents (the RIP PC watcher, result sync, sales agents).

---

## 2. Location and address

| | |
|---|---|
| Source workspace | `C:\Users\golde\GSO-ERP-WORKSPACE\wholesale-lite-mvp-release-20261017` (the only clone used for development; other clones on the PC are historical) |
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
| `customerName`, `company`, `email`, `phone` | customer (personal data — see section 10) |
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

**There is no machine-readable job ticket.** No endpoint returns a job or item as JSON to a caller
outside Shopify admin. This is the main gap for integration (section 12, item 1).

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

### Three credential types

| | Credential | How it is sent | Scope |
|---|---|---|---|
| **A** | Agent credential, one per agent, created by staff in *Agent Security*; only a hash is stored; shown once | `Authorization: Bearer <tokenId>.<secret>` + `x-gso-agent-timestamp` + `x-gso-agent-signature` (hex HMAC-SHA256 of `<timestamp>.<raw body>` with the secret; ±5 minutes) | scopes `intake:create`, `proposal:create` only; product-family allow-list; 10 per minute and 60 per hour; replay guard |
| **B** | Print-log upload token, **one per shop**, shared by every RIP-side endpoint; rotated by the owner in *Print Log Settings* | `token` in the body, or header `x-gso-rip-token` / `x-gso-print-log-token` | everything in the table below marked B; no rate limit, no signature |
| **C** | Shopify | webhook signature, app-proxy signature, or staff session | Shopify only |

The tenant always comes from the credential, never from the request body.

### Endpoints

| Endpoint | Auth | Purpose | Writes |
|---|---|---|---|
| `GET /api/health` | none | liveness + commit | nothing |
| `POST /api/print-intake/route-plan` | B | plan one dropped file. Body: `token`, `fileName`, optional `subfolder`, `folderFiles[]`, `fileHash`, `fileSize`, `dryRun`. Returns `plan { decision: route / review, rule, jobId, itemId, jobTicket, itemTicket, ripName, machine, reasons[], candidates[] }` | `PrintIntake` rows — **nothing when `dryRun` is true** |
| `POST /api/print-intake/report` | B | watcher reports the outcome (`routed` / `needs_review` / `duplicate` / `failed`) | `PrintIntake`, job event, job file |
| `POST /api/print-intake/status` | B | heartbeat + pending retries, or disposition of up to 50 hashes (`status`, `disposition`, `productionJobId`, `authoritativeTicket`) | heartbeat; a review row for an unknown hash sent with a file name |
| `POST /api/rip-imports/upload` | B | RIP result file (multipart) | print-log import + entries |
| `POST /api/print-logs/upload` | B | print-log CSV (JSON, multipart or raw text) | print-log import + entries, job events |
| `POST /api/quote-rip-results/sync` | B | quote-time RIP ink results for `GSOQ-` names | print-log import + entries |
| `POST /api/agent/intake` | A (`intake:create`) | a sales lead for staff review; never creates a quote or job | review-queue item |
| `POST /api/agent/proposals` | A (`proposal:create`) | an agent proposal that waits for staff approval; may reference `production_job_item` by internal id | approval record |
| `GET / POST /api/ops/worker/run` | server environment token | internal background worker | internal |
| `POST /api/slack/interactions` | Slack signature | Slack buttons | internal |
| `POST /webhooks/orders_paid` | C | paid order → production job | job |
| `/apps/wholesale-lite/*` | C (app proxy) | storefront pricing, configurator checkout, customer uploads | storefront only |
| `/proof/<token>` | secret link | customer proof page | proof status |
| `/app/erp/*` | C (staff session) | staff UI | — |

### What this means for Vector Design and Prepress today

- **No endpoint reads a job, an item, a status or a file list** for an outside application.
- The staff UI cannot be called with a service credential.
- Credential B must not be given to another application: it is one token for the whole shop, it can
  write RIP results and intake records, and replacing it stops the live watcher until its configuration
  is updated. It is also still due for rotation.
- Credential A is the right model for a new application (per application, hashed, scoped, revocable,
  rate limited), but no scope exists yet for artwork, prepress or job reads.
- Customer name, e-mail and phone are on the job. Any future read access should return only what an
  application needs.

---

## 11. External references the ERP already supports

| Mechanism | Used for | Reusable for CCP applications |
|---|---|---|
| `ProductionJobFile.assetSource` + `sourceRef` (+ `productionJobItemId`) | Zakeke: `assetSource = zakeke`, `sourceRef = <design id>`; customer uploads: `customer_upload`, `sourceRef = <asset id>` | **Yes — the natural place** for a Vector Design design id or a Prepress package id. No schema change: `assetSource` is free text. |
| `ProductionJobItem.priceSnapshot` JSON | `zakeke.designId`, `personalization.assets[]` | order-time data only; not for later writes |
| `AgentApiCredential` (`sourceType`, `sourceChannel`, `scopes`) | sales agents | **Yes** — identity and scopes for each application |
| `StagedTransaction` (`source` + `externalId`, unique) | QuickBooks documents, agent proposals awaiting release into jobs | pattern for anything that should become a job only after staff release |
| `OpsExternalEventReceipt` (`source` + `externalId`, unique) | Slack event de-duplication | pattern for idempotent inbound events |
| `PrintIntake.rawParsedHints` JSON | intake audit trail | ERP internal |

There is no `externalRef` or `sourceApp` column on jobs or items, and none is needed for the points above.

---

## 12. Recommended integration points

Ordered by how little they change. Items 1–2 need no ERP change. Items 3–6 are ERP work to be approved
and scheduled; they are not built.

### Works today, no ERP change

**1. Filename and folder handoff (Prepress → ERP).** Prepress writes its finished print file with the
ERP item ticket in front and the confirmed layer suffix at the end, for example
`GSO-20261118-0003-01_Flavaz-Camp_cmyk.pdf`, either into the root of *Prints For Today* or into a folder
whose name starts with the job ticket. The existing watcher then matches, names, routes and archives it,
and RIP results match back by the ticket. Conditions:

- the ticket is typed or pasted from the ERP by a person, or passed through from Vector Design, which
  received it the same way — never generated;
- write the file under a temporary name or extension and rename it when complete (the watcher takes a
  file after 20 seconds without change);
- one file per layer; only `_cmyk`, `_g` / `_gloss`, `_w` are layer marks;
- accepted types only; same content is never routed twice (to send it again use the ERP's reprint or
  retry action);
- a corrected file for the same item is a new revision — the ERP assigns `R2`; do not put run marks in
  the name;
- whether a person or Prepress performs the final drop into *Prints For Today* is an owner decision.

**2. Carry the ERP ticket through the Vector Design → Prepress transfer.** Add two optional fields to the
transfer the two applications already exchange: `erpJobTicket` and `erpItemTicket`, validated with the
patterns in section 3, plus `erpInterfaceVersion`. Both applications keep their own ids as they are.

### Needs ERP work (after owner approval and the current software freeze)

**3. Read-only job lookup.** New endpoints under `/api/integration/v1/`, for example
`GET /jobs/<jobTicket>` and `GET /items/<itemTicket>`, returning the fields of section 4 that an
application needs: tickets, product, quantity, finish, add-ons, material, press, suggested filename, due
date, job status, proof status, and file references. Authenticated with a **type A credential per
application** and a new scope such as `jobs:read`. No customer contact fields unless a scope allows it.
This is the machine-readable job ticket that section 5 says is missing, and it removes hand-typed tickets.

**4. Filename check without side effects.** Expose the existing dry-run plan (`dryRun: true`) through the
same per-application credential, so Prepress can ask "would this name match, and which item and press?"
before it writes a file. The planning logic exists; only the credential path is new.

**5. Register design and prepress references on an item.** A scoped write (for example `files:register`)
that adds a `ProductionJobFile` row: `assetSource = ccp_vector_design` or `ccp_prepress`,
`sourceRef = <the application's own id>`, `productionJobItemId`, `fileType`, file name and SHA-256 in
notes. Idempotent on shop + source + `sourceRef`. This mirrors the Zakeke pattern and shows the reference
on the job's *Tickets and files* panel. It must not change status, proof approval or routing.

**6. Preflight result (later).** Prepress's technical preflight maps to the ERP's "technical preflight
passed" state, bound to file hash and version. That state is not stored today, so this needs a small
schema addition and an owner decision on who may set it. Customer approval and final art approval stay
with the ERP proof page and staff.

### Not recommended

- Giving the shared upload token (type B) to Vector Design or Prepress.
- Any application writing job status, proof status, quantities or costs.
- Any application copying files to a RIP hot folder or to `_routed-archive`.
- Calling `/app/erp/*` pages or scraping the staff UI.
- A second ticket sequence, a ticket "reservation", or reformatting tickets (for example dropping the
  dashes) in filenames.
- The ERP calling the local applications on 4317 / 4318.

---

## 13. Open points for the owner

1. Who performs the final drop into *Prints For Today*: a person, or Prepress?
2. Approve or decline items 3–6, and in what order. Item 3 is the one the others depend on.
3. Which job fields may leave the ERP (in particular customer name and contact details).
4. The Vector Design ↔ Prepress transfer format was not reviewed for this document. Item 2 assumes it can
   carry two optional fields.
5. The shared upload token is still due for rotation; that is independent of this work.
6. Result sync from both presses was switched off at the last audit (2026-11-20), so reconciliation (section 9) currently depends
   on manual imports.
