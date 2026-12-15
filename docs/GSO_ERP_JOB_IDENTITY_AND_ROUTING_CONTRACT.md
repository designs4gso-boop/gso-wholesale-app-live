# GSO ERP — Job Identity + Routing Contract (15F.0J, 2026-07-25)

> **CORRECTION 2026-12-14 - unmatched files do NOT create production jobs.**
> The sections "Permanent ticket behavior", "15F.0J.5 IMPLEMENTED" and the auto-create remarks in 15H.3 / 15H.4A describe behaviour that was REMOVED on 2026-11-18 (Patch C). Ticket format, run marks, matching order and RIP identity matching in this document are still current.
> Current rule (code: `app/routes/api.print-intake.route-plan.tsx`, test: `tests/print-intake-no-auto-create-2026-11-18.test.ts`):
> a file dropped into Prints For Today is routed only when it matches an EXISTING job exactly. A file with no
> match gets a review row ("NEEDS REVIEW - LINK TO JOB"), no ticket, no job, no press and no route; it waits
> until staff assign it to a job in Incoming Print Files. Nothing below changes that rule.
> Current interface description: the newest `docs/integration/CCP_ERP_INTERFACE_v*.md`.

## C. Ticket audit (current truth)
ONE authoritative generator exists: createProductionJobFromSource
(app/lib/production-job-source.server.ts, 15D.1) issues GSO-YYYYMMDD-NNNN
(date-based, per-day sequence) inside a Prisma transaction protected by a
PostgreSQL advisory lock — duplicates are not possible through it; ALL
production jobs (quote, Shopify order, manual admin) get tickets. Item
tickets append -NN. Quote-time RIP rows use GSOQ- names (separate, never
production tickets). The ticket IS embedded in routed RIP filenames
(ripFileBaseName: ripJobName > itemTicket > suggestedFileName) and survives:
quote -> job -> routed file -> RasterLink job name -> imported PrintLogEntry
(ticket regexes) -> actual-cost writeback -> (15F.0G.3) calibration rows.
No script invents its own IDs (legacy watcher did fuzzy extraction — retire).
GAP: a file with no production-job match gets NO ticket (review only).

## Permanent ticket behavior (design — reuse, never a second system)
- Matched file -> reuse the production job/item ticket (unchanged).
- Unmatched file -> create a controlled PrintIntake record and atomically
  assign the next ticket from the SAME generator (advisory-lock path),
  flagged origin=print_intake, connectable later to quote/order/customer.
- Standard job: A1. Retry (same content, failed copy): same ticket+attempt
  (ledger allows re-copy after failure only). Corrected artwork (same job,
  new hash): revision R2 -> attempt resets A1 (GSO-...__...__R2-A1).
  Intentional reprint: same ticket, P2 attempt series + reason. Replacement
  print: reprint with reason=replacement. Split across printers: item-level
  suffixes -01/-02 already exist — one per routed file/printer. Multi-file
  job: item tickets per file; job ticket never re-issued.

## F. Routed filename contract (system-generated ONLY)
<TICKET-OR-ITEMTICKET>__<PRINTER>__<MODE>__<Customer>__<Product>__<A#>.pdf
- PRINTER: MIMAKI | ROLAND. MODE: CMYK | WHITE-1X..4X | GLOSS-1X..4X |
  WHITE-GLOSS-mXnX. Customer/Product: Title-Case hyphen slugs from ERP data
  (safeNameToken family), each <=24 chars. Attempt: A1..; revision R2+ and
  reprint P2+ prefix the attempt. Charset [A-Za-z0-9._-]; total <=120 chars
  (RIP-safe; current agent cap); collisions get -<sha8> (existing rule).
  Ticket parse pattern: /GSO-\d{8}-\d{4}(-\d{2})?/ anchored at start.
- Back-compat: current names (bare ticket) keep matching; the new name only
  ADDS readable context. Employee originals are never renamed (archive copy
  keeps the original name exactly — existing behavior).

## G. Sidecar manifest (design)
<routedName>.gso.json written next to the routed copy + stored in ERP
(PrintIntake JSON). Fields exactly as the 15F.0J spec list; schemaVersion 1;
regenerated on every retry/revision (attempt-stamped); RIP hot folders
ignore non-artwork extensions (verify .json is inert in RasterLink/
VersaWorks before enabling — validation step in the patch). ERP remains the
source of truth; the sidecar is a convenience mirror.

## H. Routing rules
CURRENT (implemented, deterministic): ERP metadata first (white/gloss ->
Roland; explicit ERP machine; contradictions -> review), standalone ROLAND
filename token (word-boundary — "Rolando" safe), default CMYK -> Mimaki,
everything else review. Roland hot-folder automation EXISTS and is enabled.
Routed machine reaches the ERP outcomes echo (not a job column). TARGET
adds: safe print-mode tokens from employee names (GLOSS-3X etc.) parsed
ONLY with finish-context anchors (see EMPLOYEE_FILENAME_COMPATIBILITY);
bare "3x" NEVER routes. Precedence: ERP metadata > explicit printer token >
explicit mode token > compat convention > default CMYK Mimaki > quarantine.
Reroute: controlled action (actor+reason), new attempt, old routed copy
tombstoned in the intake record, actuals import keyed to ticket+attempt so
a wrong-printer import cannot double-count.

## I. Idempotency (current vs target)
Current: content-hash ledger (never route same bytes twice), claim files,
cutoff, collision-safe names, upload dedupe (duplicateFile), CSV row dedupe
(skippedDuplicates), writeback behind an owner phrase. Target identity adds
ticket+attempt+revision+hash as DB uniqueness on PrintIntake (same file
twice -> show existing result; new hash same job -> revision; reprint ->
new attempt) — ledger becomes a cache of DB truth instead of the truth.

## J. Review/quarantine (design)
Replace the 50-entry notes blob with PrintIntake records (status
needs_review) surfaced on app.erp.print-intake: original name, hash, size,
detected hints, proposed printer/mode/ticket, confidence, reasons (spec
list), candidate jobs; actions route-to/assign-job/create-print-only-
ticket/reject, each recording actor+reason+timestamp (resolveActorFromSession).
Workers never type tickets.

## AB. Security controls (recommend)
Imported actuals immutable (rawText/rawRow already kept; add: entries never
UPDATE — corrections append); manual matches + reroutes + duplicate
overrides audited with actor/reason; reprints attach to the original
ticket; calibration factor approvals owner-gated (15F.1 ownerConfig);
pricing versioned (already: engine/version strings in snapshots); quote
snapshots immutable (already enforced); upload tokens rotate + mask (known
15A finding).

## 15F.0J.5 IMPLEMENTED (2026-07-26)
The unmatched-file gap is closed: PrintIntake records + auto-created
print-intake ProductionJobs through the SAME advisory-locked generator
(design above now live; see GSO_ERP_PRINT_INTAKE_JOB_CREATION.md). Routed
names follow the contract (<TICKET>__<PRINTER>__<MODE>__<SAFE>__A1, <=120
chars, ticket-led so result watchers match automatically). The
"needs_review because no quote exists" behavior is retired — commercial
linkage is a warning on a routed job, never a routing blocker.

## 15H.1 IMPLEMENTED (2026-08-11) — DB-backed ticket identity
Ticket uniqueness is now DATABASE-AUTHORITATIVE, not merely procedural:
schema declares @@unique([shop, jobTicket]) on ProductionJob and
@@unique([shop, itemTicket]) on ProductionJobItem (nullable preserved;
Postgres treats NULLs as distinct). The migration is STAGED in
prisma/migrations-pending/20260811120000_add_ticket_uniqueness (Render runs
`prisma migrate deploy` on every push, so the folder is deliberately outside
prisma/migrations until the OWNER activates it — see that folder's README
for the exact steps + rollback). Pre-verified by the read-only
tools/audit-ticket-uniqueness.mjs: 11 jobs / 14 items, ZERO duplicate
tickets, ZERO malformed, zero null tickets.

Allocator: allocateJobTicket (exported; buildNextJobTicket delegates) keeps
the advisory-lock + count + probe design and now FAILS CLOSED on exhaustion
— the old non-canonical 6-digit epoch fallback (which no ticket parser
matched) is removed. Ticket-constraint P2002s rerun the ENTIRE creation
transaction (runWithTicketRetry, bounded x3) because Postgres aborts a
transaction on unique violation — each rerun re-locks, re-checks source
idempotency, and allocates a fresh candidate. The PrintIntake (shop, hash)
P2002 backstop is untouched and now explicitly excludes ticket violations.

Stray generators RETIRED: app.erp.production.tsx (backfillTickets now uses
the central allocator inside the standard retry; local copy deleted) and
tools/simulate-paid-configurator-order.mjs (cannot mint tickets at all —
creates unticketed test jobs, assigned later via Backfill Tickets; refuses
to run against any non-SQLite DATABASE_URL without
ALLOW_PRODUCTION_SIMULATION=YES_I_UNDERSTAND_THIS_WRITES_PRODUCTION).

Order-source idempotency: the `|| Date.now()` fallback is GONE in both the
source key and buildShopifyOrderJobPayload — a paid-order payload without
admin_graphql_api_id/id FAILS CLOSED (no unidempotent job can ever mint).

NEXT: 15H.2 — RIP Identity Repair (RasterLink item-ticket stage-2 matching,
matcher unification, loose-path quarantine, unmatched flagging).

## 15H.2 IMPLEMENTED (2026-08-11) — strict RIP identity matching
ONE shared matcher (app/lib/rip-identity-match.server.ts) now serves every
result-ingestion path: RasterLink, VersaWorks, the legacy CSV fallback,
print-log uploads, and the manual RIP Imports UI. Deterministic order:
exact ProductionJobItem.itemTicket -> exact ripJobName (raw, then
normalized equality over a bounded newest-300 index) -> exact
ProductionJob.jobTicket (explicit or derived from an unknown item ticket)
-> exact stored suggestedFileName. Every lookup is take:2/ambiguity-aware;
two-plus candidates NEVER auto-attach (status ambiguous + shared
matchFlag). Canonical tickets are lifted exactly from decorated names
(bare, .pdf, TICKET_Customer, TICKET__MACHINE__MODE__X__A1). THE MIMAKI
FIX: item-ticket routed names (GSO-YYYYMMDD-NNNN-01) previously searched
only ProductionJob.jobTicket and imported silently unmatched — they now
resolve the ITEM first and populate productionJobItemId on all paths.
Roland kept its normalized-name strength (applied everywhere now) and
gained item resolution. Loose matching is GONE from automatic linking:
print-logs' contains/substring/first-match tiers (which mislabeled
themselves as exact) are deleted; suggestions live only in the review
page's candidate ranking behind an explicit operator click.

Structured reasons ride the immutable rawRow (top-level matchReasons /
matchMeta.matchReasons / _gso.matchReasons): unknown_item_ticket:<T>,
unknown_job_ticket:<T>, ambiguous_*:<T>, no_ticket_identity,
noncanonical_ticket_identity:<token> — surfaced in RIP Import Review via
entryWarnings. ACTUALS POLICY: only exact_item_ticket / exact_rip_job_name
/ exact_job_ticket / exact_stored_filename / manual_owner_assignment (and
the legitimate legacy EXACT_* capture methods) may authorize actual-cost
writeback; writeback additionally RE-VERIFIES every attached row's
identity against the job itself (assessEntryIdentityTrust) instead of
believing stored labels, and blocks untrusted rows with a rematch
instruction. NO-LAUNDERING: single_item_fallback attributions are no
longer persisted by backfill (exact only), and a historically persisted
fallback id keeps reporting fallback (provenance block read back) — saving
a weak match can never upgrade it. Historical audit (read-only): 9
PrintLogEntry rows, 8 unmatched, 0 recoverable (7 no-ticket, 1 unknown
ticket), 0 ambiguous, 0 laundered — nothing to relink; the repair protects
FUTURE imports. Watcher fixes: the sync script accepts both
-config.json/.config.json filenames and both ClaimStaleMinutes spellings.
NEXT: 15H.3 — Intake Review + Retry.

## 15H.3 IMPLEMENTED (2026-08-11) — intake review + retry
The PrintIntake row is now the AUTHORITATIVE disposition for every intake
hash; the agent's JSONL ledger is a cache. Status vocabulary (existing
column, no schema change): routed | review | failed | retry_allowed |
assigned | rejected. Agent-facing dispositions via POST
/api/print-intake/status (same upload token, batch<=50, minimal payload):
keep_blocked / retry_allowed / already_routed / rejected / assigned — and a
ledgered hash the server never saw gets a durable review row
(legacy_ledger_blocked) automatically, which is how pre-15F.0J.5 ledger
debt surfaces in the ERP without hand-editing JSONL. Agent 1.6: routed/
duplicate ledger entries stay pure local skips (no per-pass server calls);
needs_review/rejected entries reconcile against the ERP each pass and FAIL
CLOSED offline; dry-run never reconciles (no server writes).

ERP review queue (/app/erp/print-intake): filename, sha8, printer/mode,
status, human reason, ticket/linkage, timestamps; actions RELEASE/RETRY
(idempotent, audit-logged, no job creation, no file moves), ASSIGN (exact
owner selection; shop-scoped; active+non-finalized jobs only; multi-item
requires the item; completed/finalized jobs refuse with a reprint/reopen
instruction), REJECT (confirmation-gated; agent stops retrying; the file
is NEVER deleted — it stays in Prints For Today until the owner moves it).
Audit entries append inside rawParsedHints JSON (cap 30) plus
ProductionJobEvent when a job is involved. Reason codes:
conflicting_tickets, unknown_ticket, ticket_folder_mismatch,
ticket_on_closed_job, ambiguous_candidates, unsupported_file_type,
printer_token_conflict, premium_mode_mimaki_contradiction,
unknown_production_requirements, ticket_allocation_failed,
hot_folder_unreachable, copy_verify_failed, legacy_ledger_blocked,
manual_review, rejected_by_owner.

Route-plan: rejected hashes short-circuit (never re-plan); assigned/
released hashes with an owner-assigned job route deterministically to that
exact job/item — machine rules stay authoritative (decideMachine on the
assigned item; contradictions still review); every review outcome upserts
the durable review row; auto-create failures record ticket_allocation_
failed. Report endpoint mirrors agent outcomes into the row (routed /
review / failed) without ever downgrading routed/rejected. REUSE FIX
(15H.0-K): createOrReusePrintIntakeJob honors BOTH generatedProductionJobId
AND matchedProductionJobId — a hash with any existing identity can never
mint a second ProductionJob. Transport failures (hot folder unreachable,
copy verify, stale claims, API timeouts) keep their existing
retry-in-place behavior and now also carry visible review rows.
NEXT: 15H.4 — Order/Manual Convergence.

## 15H.4A IMPLEMENTED (2026-08-12) — order convergence foundation
Paid Shopify orders are first-class production sources. ONE order -> ONE
ProductionJob -> one ProductionJobItem per production line (-01/-02 item
tickets), idempotent on the stable order GID (no unstable fallbacks; absent
GID fails closed — 15H.1 rule unchanged). `_GSO Canonical` (the
server-created checkout snapshot: v/profile/qty/faces/material/bagColor/
holo/whiteRequired/glossX/finishLabel/unitPrice/engine) is now CONSUMED as
the authoritative production configuration: material/finish/production
finish/bag color/sides map from the snapshot; holo/required-white/glossX
land in selectedAddOns + materialSummary (explicit White/Holo tokens so
intake machine decisions route holo work to Roland deterministically); the
engine-stamped unit price is the order-time commercial truth with the paid
line price preserved alongside (mismatches = human-visible WARNINGs, never
recalculation); the verbatim snapshot rides in priceSnapshot.canonical.
Lines WITHOUT a snapshot keep the byte-identical legacy mapping.
Unsupported/unrecognized lines are OMITTED from automated production and
logged on the job (never fabricated specs). ProductionJob.orderGid ships as
a STAGED additive migration (prisma/migrations-pending/20260812090000_add_
order_gid + scripted schema patch — schema.prisma must not declare the
column before the DB has it, so the webhook probes the column at runtime
and only writes orderGid post-activation; quoteId="shopify_order_<gid>"
remains the idempotency key either way). Live audit: 14 jobs, 3
Shopify-paid, 0 duplicate / 0 malformed order identities -> the
tools/backfill-order-gid.mjs plan (dry-run default, --execute gate,
refuses pre-activation) covers exactly 3 deterministic candidates.
Intake reuse confirmed: item ticket, job ticket, subfolder, and
suggestedFileName all resolve order jobs; free-named artwork still
auto-creates an unlinked job — the merge/link action is 15H.4C.
NEXT: 15H.4B manual/walk-in jobs; 15H.4C merge/link.

## 15H.4B IMPLEMENTED (2026-08-12) — manual / walk-in / internal jobs
The dormant manual_admin branch is live behind "New Manual Job" on the
Production Board: a real permanent GSO ticket (same authoritative
allocator, GSO-YYYYMMDD-NNNN / -01 item) with NO Shopify order, quote,
payment, or CRM record required. IDEMPOTENCY FIXED: the unstable
Date.now source key is gone — the form embeds a loader-minted
crypto.randomUUID requestId and the server keys on shop + requestId
(quoteId = "manual_<requestId>"); double-clicks, retries, and timeout
replays resolve to the SAME job, and the old manual exemption from the
idempotency check is removed (every source checks now). VALIDATION
fails closed (name/title/qty>0/family/finish/printer/requestId; shop
only from the session). MACHINE AUTHORITY unchanged: the requested
printer becomes a machineSummary and the ONE canonical decideMachine
resolves it — (corrected 2026-11-11) gloss->Roland; CMYK/White run on
either press: explicit Mimaki or Roland wins, Auto picks the less busy
press only from complete load data, otherwise the operator must choose;
gloss on the Mimaki REJECTS; explicit Roland allows CMYK or specialty. Items store family (canonical FAMILY_CHECKLISTS
vocabulary; family checklist applied), finish, resolved machine, and a
manual_admin selectedAddOns block; prices/costs default 0 (never
fabricated). Status "new". After creation the UI shows job ticket, item
ticket, machine, and the suggested production filename with Copy Print
File Name — intake resolves the job by item ticket, job ticket,
subfolder, and suggested filename with zero new intake logic (pinned).
Audit: created_manual_admin event with actor, requestId, requested vs
resolved printer. NEXT: 15H.4C merge/link convergence.

## 15H.4C IMPLEMENTED (2026-08-12) — merge/link convergence
The last identity gap closes: an UNLINKED intake-created shell job can be
linked onto the real commercial job. SOURCE eligibility (fail-closed):
provably intake-created (PrintIntake.generatedProductionJobId provenance),
sourceType "intake" (no orderGid, no quoteId — Shopify/quote/manual jobs
are NEVER source shells), active, not completed/closed, no finalized
actual cost, no proof activity (any live proof state blocks — M). TARGET:
exact owner selection through the same validateIntakeAssignment rules
(shop-scoped, active, non-finalized, non-closed, explicit item on
multi-item jobs); target ordering Shopify -> quote -> manual. THE TARGET
TICKET IS AUTHORITATIVE FOREVER — the shell ticket is never reused,
deleted, or mutated; it stays historical. Link operation (one advisory-
locked transaction, no half-linked state): PrintIntake rows repoint
(matchedProductionJobId=target, generatedProductionJobId -> null with the
shell provenance preserved in rawParsedHints.linkedFrom, authoritative
ticket = target item/job ticket, routed stays routed) so agent/status/
route-plan reconciliation returns the TARGET; file records COPY onto the
target (matchedBy linked_from_intake, sourceRef = shell ticket) with shell
originals untouched; physical NAS/RIP files never touched; raw print-log
history stays on the shell (historically tied, never double-counted —
target writeback reads only target-attached rows; counts recorded in the
audit event); events production_job_linked_away / _linked_from_intake on
both sides; shell tombstones active=false with "Linked to <ticket> on
<date> by <actor>" prepended to notes. IDEMPOTENT: same source+target
again = no-op; a different target after linking REJECTS (unlink/relink is
a future explicit workflow). Stray future RIP results carrying the shell
ticket still match the shell exactly (15H.2 strictness untouched) and can
be manually rematched to the target in review — the linkedFrom breadcrumb
makes that reconciliation obvious. Assign dropdown (15H.3) now orders
Shopify -> quote -> manual with ticket+number+name labels; Shopify/quote
job cards carry the staff wording "Use this filename before placing
artwork into Prints For Today so it attaches automatically." Live
eligibility audit (read-only): GSO-20260811-0001/0002/0003 all qualify as
source shells; manual GSO-20260812-0001 correctly does not.
NEXT: 15H.5 — Reprints / Runs / QC.

## 15H.5 IMPLEMENTED (2026-08-12) — runs / reprints / QC
Run identity is live on the dormant PrintIntake counters. DEFINITIONS:
ATTEMPT (A#) = operational re-delivery of the same artwork (transport/copy
failure — bumped ONCE per failed routed delivery by the report endpoint,
never by polling); REVISION (R#) = corrected artwork = NEW hash routed to
an already-routed ticket (route-plan auto-detects and stamps R+1);
REPRINT (P#) = intentional physical re-production (owner action only).
GRAMMAR (backward compatible — every historical name is the default form):
trailing segment __[R#-][P#-]A#: __A1 (default), __A2 (retry), __R2-A1
(revision), __P1-A1 (reprint), __R2-P2-A3 (combined). parseRunIdentity
defaults absent tokens to R1/P0/A1; matched-path names stay BARE for
default runs. ONE builder (buildIntakeRipName/applyRunSuffix in
print-intake-routing; the old local copy now delegates). 15H.2 strictness
untouched: canonical tickets lift exactly from any decorated name (pinned).

WORKFLOWS (Production Board, admin session, all audited via
ProductionJobEvent): REPRINT (reason required) bumps P, resets A,
rebuilds routedFilename, sets the row retry_allowed, and instructs staff
to place the artwork back into Prints For Today; the agent (1.7) makes
ONE bounded pending-retries call per pass (status endpoint pending mode,
take 50, fail-closed offline) that overrides the ledger cache for exactly
those hashes — per-file routed skips stay pure-local. NEW REVISION
records the event + guidance; the R-number binds automatically when the
corrected file (new hash) arrives. QC records PASS / REPRINT REQUIRED /
HOLD as production_run_qc_* events with item ticket + run identity +
actor + note — never erases history. REOPEN FOR REPRINT (completed/
finalized jobs; reason + confirm) moves status to the existing
reprint_needed; completedAt and the finalized cost snapshot are NEVER
touched — reprint machine costs surface as run previews and additional
cost is entered via the existing manual reprint-cost field (automatic
integration into finalized totals deliberately NOT done — the finalize
snapshot stays immutable). Mark Printed audited: it only stamps
printedAt (work-order paper event) — lifecycle is Routed -> Printed ->
QC (events) -> Completed (status). ACTUALS: runBreakdownOf groups RIP
rows by run tokens (legacy bare names land in the base run) — grouping
sums to the identical job totals, so double-counting is impossible;
detectRuns remains the timestamp cross-check. Events:
production_reprint_requested / production_revision_created /
production_run_qc_passed|failed|hold / production_job_reopened_for_
reprint. Live audit at implementation: 15 jobs, 4 routed rows all __A1
defaults, 1 finalized job, 0 reprint costs — full historical
compatibility. THE 15H PRODUCTION IDENTITY PROGRAM IS COMPLETE.
