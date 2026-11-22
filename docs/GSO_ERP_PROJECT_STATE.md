# GSO ERP Project State

## CURRENT TASK — 2026-11-18 (overnight): LAUNCH-READINESS AUDIT COMPLETE. The single authoritative status is `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md` (overall 60%). Print Intake Patches A–E COMPLETE and live. Patch F code READY (JobInfo clear ink, sync v1.3 with cutoff, runtime prepared) — first ERP-linked Mimaki result still to be verified; Roland MANUAL CSV. Shared press routing now follows restored Mimaki gloss. Security gaps from the audit fixed and deployed. Patch G (retire test jobs) = owner action. Biggest open item is ADOPTION: real work is not being entered as jobs.

### FINAL SOFTWARE PUSH 2026-11-22 — software 86%, live 40%. Status: first section of `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md`. Freezes unchanged (application timings, customer pricing, QuickBooks rules, Shopify scopes, Mimaki white, both result syncs, agent external actions).
- **Working clone:** `C:\Users\golde\GSO-ERP-WORKSPACE\wholesale-lite-mvp-release-20261017` is the only clone to develop in. `...\wholesale-lite-mvp` (HEAD `22d91f2`, 195 behind, 34 local files), `Desktop\GSO-ERP-BACKUP-2026-10-03` and `C:\bad\wholesale-lite-mvp` are historical — read-only.
- **Reprint layers:** `staffFileKey` moved to `app/lib/staff-file-key.ts` (pure; re-exported by `print-intake-routing.server.ts`); `layersToReroute` (`production-run.ts`) keys on it.
- **Replay guards:** `adjustInventory` (`app.erp.production.tsx`, `materialInventoryMovement` look-back, `MATERIAL_USAGE_REPLAY_WINDOW_MS`); `createLead` / `isRecentReplay` / `CRM_REPLAY_WINDOW_MS` (`crm.server.ts`); `createAccount` no-e-mail branch (`crm-accounts.server.ts`); `convertLeadToAccount` claims the lead with `updateMany … accountId: null`.
- **Staging:** `stageTransaction` turns a P2002 on create into a refresh.
- **Sales rule:** `productFamilySalesRuleFor` returns `custom-other` when `resolveCostOnlyJarProfile` matches.
- **Watcher v1.12** (`tools/gso-print-intake-agent.ps1`): `Write-IntakeConsole`, `Add-IntakeLocalLine` / `Get-IntakeLocalLogDirs`, `Write-IntakeHeartbeat` (`gso-print-intake-heartbeat.txt`), `Get-IntakeSha8`, `inbox_unavailable` before the status call. **Repository only — the RIP PC runs v1.11.**
- **Tests:** `tests/final-software-push-2026-11-22.test.ts`; added cases in `shared-production-backbone-2026-11-19` and `print-intake-watcher-recovery-2026-11-20`.
- **Not built:** product readiness matrix; identical-file reorder through the watcher (re-export is the only workaround — Release does not do it).

### JAMES SOFTWARE GAP CLOSURE 2026-11-20 (evening) — software 84%, live 40%. Status: first section of `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md`.
- **Routing / lineage** (`print-intake-routing.server.ts`, `api.print-intake.route-plan.tsx`, `api.print-intake.report.tsx`): `nameRoutedFile` + `disambiguatedRoutedName` (`-x<6hex>` only on a real collision; `staffFileKey` decides "same file saved again" = R+1); `applyRunSuffix` cuts only the middle; a file routed while a reprint run is open takes that run's P number; reuse rows keyed `<sha256>#<itemId>` (no migration; the first job's row is never re-pointed); `revisionReorderProofHold` (`revision_needs_proof_approval`) until `proofStatus === "approved"`; closed-job hold centrally in `routeItem`.
- **Mimaki white (owner rule 2026-11-20, supersedes the 2026-11-11 note):** `decideMachine` holds white + Mimaki (`white_job_but_mimaki_selected_contradiction`), white with no press → Roland; `machine-routing.server.ts` blocker `MIMAKI_WHITE_NOT_APPROVED`, AUTO + white = Roland only. Capabilities, calibrations and rates untouched. Stale wording remains in `cost-health-rules.server.ts`, `canonical-calculator.server.ts:1253`, `product-driven-costing.server.ts:493`, `app.erp.machines.tsx:116`.
- **Stock Bags:** `FAMILY_CHECKLISTS["stock-bags"]`; `lineFamilyOf` stock-bag branch; manual "Stock Bags" uses it. Proof-on-logo is JAMES DECISION REQUIRED.
- **Reprint idempotency:** `requestId` stored in the reprint event's `oldValue` JSON; replay = 200 `alreadyRecorded`.
- **Run cost:** `run-cost-dollars.server.ts` components `{ink, pressTime, material, finishing}` with basis actual / estimate / not_recorded.
- **Job page / board:** `toIntakeFileView`, `itemStageTrail`, `boardCardDisplay`, `jobAssistLine` (real statuses).
- **Scripts:** `gso-rasterlink-sync.ps1` v1.4 (ActivationUtc mandatory, pre-filter, exit 4), `register-mimaki-result-sync-task.ps1`, `print-intake-watchdog.ps1`, reworked `register-print-intake-startup-task-ELEVATED.ps1` (no `-RunWhetherLoggedOn`), `rotate-print-intake-token.ps1`. v1.4 + register script copied to `C:\GSO-RIP-Result-Sync\` (v1.3 kept as backup); no task registered.
- **Open:** watcher diffs in `docs/GSO_PRINT_INTAKE_RUNTIME.md` §8 (console-write guard, extra fallback log paths, inbox-unreadable heartbeat, heartbeat file for the watchdog); watcher ledger skip of an identical reused file; `layersToReroute` keying.

### JAMES PRODUCTION CLOSEOUT 2026-11-20 (afternoon). Live facts: `GSO Roland Result Sync` DISABLED (Roland = manual CSV, never re-enable); `GSO Print Intake Agent` RUNNING watcher v1.11 from `C:\GSO-Print-Intake-Agent\` (v1.10 kept as `gso-print-intake-agent.v1.10-backup-20261120.ps1`); no Mimaki sync task (ready to enable after live Patch F validation).
- **Watcher v1.11:** ledger written before the archive move (no second copy to the press), fail-closed ledger read, single `-Loop` instance per PC (exit 6), retried routed report, dead-process claims reclaimed.
- **Reprint:** `chargeType` is required (no default); an unknown `runKind` is refused; a form that sends no kind is a reprint.
- **Routed names:** digest in truncated long names (`routedNameDigest`); a run-mark-like staff name gets a `file_` prefix; an item ticket on a closed job is held (`item_ticket_<t>_on_closed_job`).
- **Open (expected-fail tests in `tests/james-production-closeout-2026-11-20.test.ts`):** B2 punctuation-only name collisions, B4 long custom RIP name, D3 corrected artwork during an open reprint, E1 revision proof is a label only, E2 same-file reorder re-points the old intake row.
- **Mimaki white:** NOT changed. `decideMachine` (`print-intake-routing.server.ts`) still accepts explicit Mimaki + white and can balance a white-only job onto the Mimaki (a 2026-11-11 note); the owner's current position is "not re-approved" — decision in `docs/GSO_JAMES_DECISIONS.md` section 4.
- **Token:** the Print Intake UploadToken was exposed and is NOT rotated; owner action (Print Log Settings → rotate), helper `tools/rotate-print-intake-token.ps1`, runbook in `docs/GSO_PRINT_INTAKE_RUNTIME.md`.
- **New docs:** `GSO_JAMES_TO_RAQUEL_HANDOFF.md`, `GSO_STAFF_ROLE_SETUP.md`, `GSO_JAMES_DECISIONS.md`, `GSO_APPLICATION_TIMING_WORKSHEET.md`, `GSO_PRINT_INTAKE_RUNTIME.md`, `GSO_MIMAKI_RESULT_SYNC_ENABLEMENT.md`; `GSO_FIRST_REAL_JOB_CHECKLIST.md` rewritten for the production half.

### SOFTWARE PUSH 2026-11-20 — software 81%, live 40%. Authoritative status: first section of `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md`. Freezes unchanged (application timings, QuickBooks rules, agent external actions).
- **Customers:** `app/lib/crm-accounts.server.ts`; routes `/app/erp/customers`, `/app/erp/customers/:id`; `CrmAccount.source`, `CrmAccountEvent` (migration `20261120090000_add_crm_account_history`, additive). Quotes / jobs are matched to a customer at read time by exact e-mail or exact company (`accountMatchConditions`) — nothing is stored on them.
- **Agent proposals:** `POST /api/agent/proposals` (`app/routes/api.agent.proposals.tsx`). Scope `proposal:create` is explicit (`credentialAllowsProposals`); Agent Security has a checkbox when creating a credential. `agentMayPropose` / `agentProposalProfiles` in `ops/agent-registry.ts` are the rule for who may propose what.
- **Idempotency fixes:** reorder quote keyed on `requestId` (`reorderRequestKey`, marker in quote notes, advisory lock); `claimForExecution` makes APPROVED → EXECUTING a compare-and-set.
- **New Job** (`app.erp.production-new.tsx`) now posts `moreItems`.
- **Storefront:** `zakekeDesignForProductType` (Stock Bags never carry a design); non-launch jars return `active: false`; configurator sync writes `STOCK_BAG_MOQ`.
- **Cost snapshot:** stickers captured via `stickerCostOf` (cost kept off the price result object); `NOT_CAPTURED_REASON` for jars / DTP.
- **Run cost dollars:** `app/lib/run-cost-dollars.server.ts` — ink + press time only, attached to items only when `financials.show`.
- **Release:** missing quantity is refused, never defaulted to 1.
- **Assist:** `jobAssistLine` in `simple-production.ts`.
- **Docs:** `docs/GSO_FIRST_REAL_JOB_CHECKLIST.md`, `docs/GSO_PRICING_ENGINE_DECISION.md`.
- **Tests added:** `customers-agent-proposals`, `retry-idempotency`, `ui-and-permission-smoke`, `storefront-reviewed-fixes`, `pricing-engine-comparison` (all `-2026-11-20`).

### READINESS JUMP 2026-11-19 (late night) — software 76%, live 40%. Authoritative status: first section of `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md`. Freezes still in force: application timings (owner), QuickBooks business rules (Raquel), agent external actions (approval-only).
- **Access:** `app/lib/route-access.ts` is the one table of who may open each admin route; `route-access.server.ts` enforces it. Quotes needs owner / manager / sales (loader and every action). A route added to `app/routes.ts` with no table entry fails `tests/readiness-jump-access-crm-approvals-2026-11-19.test.ts`.
- **CRM:** `CrmAccount`, `CrmLead`, `CrmLeadEvent`; `app/lib/crm.ts` (vocabulary), `crm.server.ts` (service), routes `/app/erp/crm` and `/app/erp/crm/:id`. Sends nothing. Conversions are idempotent.
- **Approvals:** `app/lib/agent-approvals.server.ts` on the existing action-intent engine (`OpsActionIntent`, now shop-scoped); route `/app/erp/agent-approvals`. Five approval-only action types in `ops/autonomy.ts`. No signed agent endpoint for proposals yet — proposals come from staff (CRM "Ask for approval").
- **Release:** reorder picker per production item (`reorder_<line>_<item>` fields); `linkStagedCustomer`; provider facts on `StagedTransaction`.
- **QuickBooks:** `app/lib/quickbooks-adapter.server.ts` — read-only interface, `QUICKBOOKS_NOT_CONNECTED`, `toStageInput`, `syncQuickBooksToStaging`. No credentials, no Intuit call, no write method.
- **Storefront cost snapshot:** `app/lib/storefront-cost-snapshot.server.ts`, applied once in `createProductionJobFromSource` for `shopify_order`. Bags only; others `not_captured`. Stored under `storefrontCost`-style JSON in `ProductionJobItem.costSnapshot` (source `storefront_cost_snapshot`), not the canonical block.
- **Fulfilment:** `app/lib/fulfillment-sync.ts`; `ProductionJob.fulfillmentState` and sync fields; intent `markFulfillmentReady`. Shopify sync is disabled by three gates (scope, `GSO_SHOPIFY_FULFILLMENT_SYNC`, adapter) and no adapter is installed.
- **Runs:** `runCostAccounting` in `production-run.ts`; board card fields `activeRunLabel`, `fulfillmentLabel`.
- **Privacy:** lifecycle + `ComplianceRequestEvent` history; CRM rows included in an erasure.
- **Watcher:** v1.10 (crash-safe logging, pass guard, hash cache, heartbeat fields). Installed copy `C:\GSO-Print-Intake-Agent\` matches the repo; v1.9 kept beside it as `gso-print-intake-agent.v1.9-backup-20261119.ps1`. Heartbeat on `PrintLogAutoImportSetting.intakeAgent*`; `app/lib/print-intake-heartbeat.ts`.
- **Migration:** `20261119230000_add_crm_fulfilment_privacy_history` (additive).
- **Deploy check:** `GET /api/health` returns the commit Render built.
- **UI:** new screens are render-tested in `tests/ui-render-smoke-2026-11-19.test.ts` (server render with representative data). Not looked at in a browser.

### READINESS PUSH 2026-11-19 (night) — authoritative status: `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md` (overall 64%). Freezes in force: application timings (owner), QuickBooks business rules (Raquel), agent external actions (approval-only).
- **Privacy webhooks:** recorded in `ComplianceRequest` (migration `20261119200000_add_compliance_requests`, one new table) with a 30-day due date; owner page Admin → Privacy Requests. Nothing is erased by the webhook; the owner applies a customer erasure (blanks contact fields, keeps records); `shop/redact` is recorded only.
- **Press actuals per run:** derived from the run token in the RIP job name (`actualsByRun` in `production-run.ts`) — no stored link, no column on `PrintLogEntry`. Shown on the job page per run.
- **Hand-added files** take an item only when certain (chosen item of that job, or a single-item job).
- **Board cards** add finish and a reorder marker.
- **The five long-standing personalization test failures** read `shopify-theme/templates/product.configurator-pilot.json`, a local export never committed; they now skip when it is absent. Suite: 0 failures.
- **Verified on the RIP PC (read-only):** Print Intake watcher Running, log clean after today's deploys, logon trigger only; `GSO Roland Result Sync` still Ready with a BOOT trigger on the old clone (elevated disable script prepared, not run); no Mimaki sync task; 0 press results carry a ticket, so Patch F live verification is still pending.
- **Not built tonight (documented in the audit):** QuickBooks ingestion, Shopify fulfilment sync (the app has no fulfilment scope), lead lifecycle / CRM, agent scheduler, stored print-log → run link.

### APPLICATION TIMINGS 2026-11-19 — OWNER INSTRUCTION: LEAVE EVERY JAR AND BAG APPLICATION TIMING UNCHANGED. Audit only; no code, formula, timing or price was changed.
- **Status of every timing below: IN FORCE, PENDING REAL SHOP TIMING VALIDATION.** The owner will supply measured application times by product / size / application type after employees time themselves. Until then do not replace, recalibrate or standardize any of them (a proposed jar baseline of body 45 s / lid 22 s / band 45 s was discussed the same day and NOT applied).
- **Formula in use everywhere canonical:** physical applications x seconds per application / 3600 x $20/hr. Jars charge it on FINISHED jars only (never on the 1% overage) — `resolveJarApplication`. Bags and custom items go through `computeLabelApplication` (events = items x labels per item).
- **Jars (`JAR_APPLICATION_SECONDS_BY_SIZE`, keyed by size, not brand — Miron, Chiron and generic share them):** 50ml / 100ml tall / 100ml wide 12 s body, 10 s lid, 12 s band; 150ml 13 / 10 / 12; 250ml 15 / 10 / 12; 3oz and 4oz 10 s body, 8 s lid, NO band timing (a band on these still blocks the quote); Ceres 50 / 100 mL 12 / 10 / 12, already flagged provisional. Body + lid on a 50 / 100ml jar = 22 s = $0.1222 per jar ($61.11 per 500). Provenance: values first appear in `tools/seed-jar-label-zone-dimensions.mjs` (2026-06-26) and were adopted as the per-size table in 2D-4D2; no timing study is on record.
- **Bags:** 4x5 sticker bag 10 s per applied side (owner 2026-08-22); split bags count each label position separately at the same 10 s; 14x16 pound bag is bag-throughput based — 50 bags/hr single-sided ($0.40), 30 bags/hr double-sided ($0.6667) (owner final 2026-11-15).
- **Legacy / diagnostic only (not canonical, unchanged):** `OWNER_STANDARDS.jarApplicationPerLabel` $0.20 per label and `bagApplicationPerLabel4x5` in the legacy / emergency calculator paths; Margin Review report defaults.
- **Customer prices:** storefront jar prices are the owner's fixed ladder (`canonical-jar-pricing.ts`) and do not move with application cost. When measured times arrive, the change is internal cost and margin; cost-based quote suggestions would move, the ladder would not.

### SHARED ADMIN + PRODUCTION BACKBONE 2026-11-19 — one job system for the owner / admin lane and the production lane. SOPs: `docs/GSO_PRODUCTION_WORKFLOW.md` (production) and `docs/GSO_RAQUEL_ADMIN_QUICKBOOKS_WORKFLOW.md` (admin + open QuickBooks decisions).
- **Roles (no new role, no person named in auth):** owner = both lanes; `print_operator` = production lead; `manager` = admin workflow + production without financials unless authorized. Named capability groups `CAPABILITY_GROUPS` (ADMIN_WORKFLOW / PRODUCTION_EXECUTION / PRODUCTION_SHARED / COMMERCIAL) describe the existing per-action tables in `production-role-access.ts`. There is NO accounting role.
- **MIGRATION `20261119120000_add_production_lineage` (additive only; applied by Render Pre-Deploy `prisma migrate deploy`):** nullable `ProductionJobFile.productionJobItemId` + `reusedFromFileId`, `PrintIntake.productionJobItemId`, `ProductionJobItem.reorderSourceItemId` + `reorderArtworkMode`, `QuoteItem.reorderSourceItemId` + `reorderArtworkMode`; new tables `ProductionRun`, `StagedTransaction`. No FK, no backfill. Rollback = redeploy the previous commit.
- **File → item link:** routed print files and intake rows now carry the exact item id (`resolveRoutedFileItemId`: id, else exact item ticket, else single-item job, else null — never a guess). Rows written before the column keep null and are matched by routed ticket name for display.
- **Production runs / reprints:** the reprint form REQUIRES a quantity (kept apart from the ordered quantity), a type (reprint / remake) and who pays (internal / warranty / customer-paid). Each reprint is a `ProductionRun` row on the same item (run 1 = original, written on first reprint). EVERY layer file of the item is re-routed under one reprint number (`layersToReroute`); the run token stays at the end of the routed name. QC closes the open run. Nothing changes item quantity or price; customer-paid posts no money.
- **Reorder:** Sales → Reorder a Past Item (`/app/erp/reorder`; owner / manager / sales) creates a DRAFT quote via the Quotes action `createReorderQuote`. Recipe lines are priced by the current engine for the new quantity; any other line is PROVISIONAL (owner approval) — the earlier price is never copied. Lineage travels quote line → job item; same artwork lists the earlier file as a reuse reference, revision lists it as reference only and requires a new proof.
- **Staged transactions / Release to Production (`/app/erp/release-queue`; owner / manager):** framework only. `StagedTransaction` rows never create a job; a person classifies each line and releases, which calls the canonical service with the new source `released_transaction` (idempotent per transaction). NO QuickBooks connection exists and NO release rule is encoded — the page is empty until an ingest is built.
- **Board / job page:** board cards add item count, files awaiting / received, QC, reprint and hold-note labels; the job page shows job folder name, item tickets with copy buttons, finish / printer per item, files expected / received, every run, and reorder lineage.
- **Tests / build:** 4,078 passed / the 5 known theme-export failures / 2 skipped (31 new in `tests/shared-production-backbone-2026-11-19.test.ts`); typecheck 263 (baseline); build passed.

### ORDER → JOB → ITEM → FILE → REORDER → REPRINT ARCHITECTURE 2026-11-19 — full document: `docs/GSO_ORDER_TO_PRODUCTION_ARCHITECTURE.md` (33 sections: current/desired flow, job paths, QuickBooks boundary, reorder, reprint/ProductionRun, schema proposals, phases, owner decisions).
- **Finding:** the canonical job service already exists (`createProductionJobFromSource`; Shopify paid order, paid quote, New Job form). The real orders are in QuickBooks (33 invoices 2026-10-15 → 2026-11-19, 0 estimates; read-only lookup through the Claude QuickBooks connector) and the repo has NO QuickBooks code. CRUD files very probably belong to QuickBooks customer "krud Cafe" (invoices 1268, 1270 — owner to confirm). One QuickBooks line can hold many designs ("20 designs, 128 each"), so ingestion needs a human release step that splits lines into items.
- **ROUTED PRINT-FILE NAME CHANGED (commit `18d7628`; takes effect once main is pushed and Render deploys — verify the push before relying on it):** `<ITEM TICKET>__<staff file name>[__<run>]<.ext>`, e.g. `GSO-20261119-0042-01__crud_HEATH_F_CMYK.pdf`. Server-side only (`ripFileBaseName(item, staffFileName)`); the watcher is unchanged. Applies when the item's RIP name is its item ticket (every job the central service creates); a custom RIP name keeps the old behaviour. A different file name on the same item ticket is another file of the item (run 1); only the SAME staff name with new content is revision R2. Matching rules, review rules and no-job-from-a-file are unchanged.
- **NEW JOB FORM takes several items** (`moreItems`, one per line `name | quantity`, 50-item cap; `parseAdditionalManualItems`) — each line is its own item ticket on one master job. Job card shows the job folder name + copy button and tells staff to start files with the item ticket on multi-item jobs.
- **Known gaps recorded in the document (not built):** QuickBooks ingestion (needs Intuit app credentials + owner release rule), `ProductionJobFile` has no item column, reprint re-routes only the latest file of an item (two-layer jobs), no ProductionRun record, no reorder action or lineage, no cancellation webhook.
- **Tests / build:** 4,048 passed / the 5 known theme-export failures / 2 skipped; typecheck 263 (baseline); build passed. No migration.

### OVERNIGHT LAUNCH-READINESS AUDIT 2026-11-18 — see `docs/GSO_ERP_LAUNCH_READINESS_AUDIT.md` for the full report (scorecard, blockers, owner actions, agent matrix, end-to-end flow).
- **Why print files arrive with no job (verified in production + Shopify, read-only):** the business is not running through the ERP yet. Production holds 18 jobs, all tests; the Shopify store has 16 orders ever, the latest four are test web orders. The 31 `CRUD_MASHUPS` files held since watcher go-live belong to work nobody entered. A job is created only by a paid storefront configurator order (automatic), a fully paid quote (manual click) or the New Job form — never by a dropped file (Patch C). Nothing is broken; the work must be entered.
- **Working process today for work that did not come from the storefront or a quote:** Production → New Job (one item, printer Auto) → put print files in a folder named with the ticket inside PRINTS FOR TODAY (`GSO-YYYYMMDD-NNNN <name>`) → they route with no review. Files already held: Incoming Print Files → search the ticket → Assign (≤50 at a time).
- **SHARED PRESS ROUTING UPDATED (commit `49fedaa`) — this SUPERSEDES the "NOT changed … `decideMachine` was deliberately left alone" sentence in the Mimaki-gloss section below.** `decideMachine` (production dispatch, manual job entry, the agent transition check): explicit ERP press or filename tag wins (gloss on an explicit Mimaki is no longer a contradiction); nothing explicit + CMYK or CMYK + gloss → Mimaki (`default_cmyk`); a white layer is unchanged (AUTO by complete load data, else choose a press; untagged white + gloss still → Roland). `needsGloss` / `needsWhiteOrGloss` ignore negated wording ("No Spot Gloss", "No Gloss", "No UV", "No Varnish", "No Specialty") — every storefront order without gloss carries that wording and was being read as gloss. Manual job entry with printer Auto no longer fails on a load tie. **Still unchanged:** quote / Cost Calculator ESTIMATING (`machine-routing.server.ts`) costs gloss on the Roland calibration — no Mimaki gloss calibration exists (three real observations recorded in the audit doc; no rate set).
- **SECURITY FIXES (commit `48c5046`, deployed):** role gates added to pages that had none — Print Log Settings (view: owner / authorized manager; save + token rotation: owner), Agent Security (owner), Wholesale settings and rules (owner / authorized manager), Wholesale applications (assigned selling role), Configurator Sync (owner / authorized manager), Ops Hub (owner). Quotes: delete / Shopify draft order / invoice email need the `sendQuote` permission; a save for another shop's quote id writes nothing; locked quotes (deposit_paid, paid, production, completed) cannot be deleted, or moved out of the locked state by a non-owner. Vendor Cost Book and Production writes verify the record belongs to the shop. Quote notes copied to a production job drop the low-margin approval line and `[GSO]` audit lines (`productionSafeQuoteNotes`). orders/paid: a replayed full payment keeps `production` / `completed`; an order naming an unknown quote leaves a review item.
- **OPEN — owner decisions (not changed):** Quotes can still be opened and drafts saved by any signed-in account including one with no ERP role (pinned by the 2026-11-14 tests as intended); who sees the lead queue; whether paid quotes auto-create jobs; storefront price authority (older engine vs canonical); jar MOQ 128 vs 50; Mimaki white; historical RIP rows.
- **UNVERIFIED (cannot be seen from the repo):** Render environment — `GSO_OWNER_ENFORCEMENT` (must not be `temporary_all_staff`), `GSO_OWNER_SHOPIFY_USER_IDS`, `GSO_STAFF_ROLES`, `GSO_OPS_REPOSITORY`, Pre-Deploy migrate.
- **AGENTS (verified in code):** the only live agent integration is the signed lead-intake API + staff review queue. The 21 registry agents are deterministic library functions that only the simulator and tests call; no production route calls an LLM; nothing schedules the outbox worker; no email / SMS / social code exists. Lead finders exist only as external ChatGPT agents.
- **Patch F:** result sync script v1.3 (`NotBeforeUtc` cutoff, commit `4c37645`). Runtime prepared, NOT registered: `C:\GSO-RIP-Result-Sync\` (script, config with cutoff 2026-11-19T02:45:20Z, `register-mimaki-result-sync-task.ps1`). Three pre-watcher results are in `incoming\UCJV-300` (`crud_shortcakes` F / b, `crud_mixed berries` F) — none imported.
- **Patch G (audited, not executed):** the six shells are `GSO-20260726-0001`, `GSO-20260811-0001/-0002/-0003`, `GSO-20260825-0001`, `GSO-20261107-0001` — status new, no files, no print logs, no usage, no order. Retire by setting status Cancelled on the Production page (normal path, history kept). All 18 jobs in production are tests.
- **Scheduled tasks:** `GSO Print Intake Agent` Running (logon trigger only — it does not start until `golde` logs on). `GSO Roland Result Sync` still points at the old clone (disable script prepared). No Mimaki result-sync task.
- **Tests / build:** 4,028 passed / the 5 known failures (they read a theme export that is not in the repository; the live theme no longer has the block they guard) / 2 skipped; typecheck 263 (baseline); build passed. No migration, no schema change.

### PATCH F 2026-11-18 (evening) — MIMAKI CLEAR / GLOSS ACTUALS FROM JobInfo.ini. Both clear slots summed. Code READY; live ERP-linked verification still PENDING.
- **RasterLink result log is ON and working** (owner enabled it; `Environment.xml` confirms). RasterLink writes into a per-printer subfolder it creates itself: `\\SynologyNAS\GSOP\GSOP\rip-logs\rasterlink\incoming\UCJV-300`. The future Mimaki sync must watch THAT folder. `incoming\GSOP` is the 892-file historical backlog and is never read (the sync lists only files directly in its folder, and now refuses to start if pointed at `incoming\GSOP`).
- **Composite jobs carry no ink in the result CSV.** A CMYK + gloss composition is written as one result with two rows (`..._cmyk.pdf`, `..._g.pdf`), blank `KEY_INKUSE`, blank print times and arranged count `0`; the arranged count (e.g. 65) is on the paired `..._cut.csv`. This is RasterLink's normal behaviour: all 161 multi-row records in the 892 historical files are blank too, and print times are blank in all but 13 of 672 print files.
- **Ink source for those rows = the job's own `JobInfo.ini`** (`C:\MijCtrl\Jobs\1\S01_<id>\JobInfo.ini`, `[Rip] inkUsed=`), read-only. Result CSV stays the identity / status / timestamp source; JobInfo.ini only fills the ink.
- **Channel mapping (owner-verified in RasterLink Properties):** codes 1/2/3/4 = C/M/Y/K (unchanged); **136 and 137 = the two Clear / Gloss slots, BOTH real, SUMMED**; 131 / 133 (and every other code) stay UNKNOWN — kept verbatim, never totalled (white is not validated and is never guessed; clear is not primer). Verification: the two real gloss job folders carry identical values on 136 and 137 (152 / 152 and 200 / 200 per item); x 65 copies = 9.88 and 13.00 cc per slot against RasterLink's displayed 9.991 and 13.063 per Clear row; RasterLink's own Total equals CMYK + Clear + Clear (32.261 and 36.025).
- **JobInfo is a rounded per-item figure, not RasterLink's exact metered total.** Per-item x arranged count runs slightly UNDER the Properties display: clear -0.5% to -1.1%, CMYK -4.7% (F: 11.70 vs 12.279) and -6.8% (b: 9.23 vs 9.900). RasterLink does not store its exact displayed totals in the job folder. The imported basis is therefore labelled `jobinfo_job_folder_arranged_estimate` with `estimate: true`, never "measured".
- **Exact linkage (no fuzzy matching):** a JobInfo.ini attaches to a print-log row only when ALL hold: the uploaded folder name is the `JobID` written in the file; its `jobName` equals the row's `KEY_FILENAME` character for character; the job's own result-log `KEY_RIP_S_TIME` and `KEY_RIP_E_TIME` equal the row's RIP window; the row is a blank-ink print row not already enriched. One match writes; zero or two write nothing. A job-folder file never falls back to the older name pairing. The composite's primary folder (same file name, no RIP window, blank `inkUsed`) cannot attach.
- **What is written:** exactly `inkMl`, `cmykInkMl`, `whiteInkMl` (0), `glossInkMl` (= slot 136 + slot 137, x arranged count) and `rawRow` provenance (both slots, the sum, arranged count and its source, the raw `inkUsed` line) on that ONE print-log row. No job, cost, quote or price is touched. Without a positive arranged count (own row or the paired cut result) nothing is written. Clear cost = clear mL x **$0.09/mL landed** (existing RIP-actual costing; no freight).
- **Idempotency:** a composite print row's dedupe key is its RIP window (ink is not in it), so a replayed result CSV still finds the enriched row; a replayed JobInfo.ini is refused `already_enriched`.
- **Availability:** the job-folder path is always on (owner-approved). The older, never-validated "folder named like the file" pairing stays behind `GSO_ENABLE_JOBINFO_FALLBACK` (off). No environment variable was changed.
- **Sync script `tools/gso-rasterlink-sync.ps1` v1.2:** optional `JobsFolder` (`C:\MijCtrl\Jobs\1`); after a print result uploads it finds the exact job folder for each blank-ink row and uploads its JobInfo.ini as a companion (read-only; a failure never blocks the result); cut results upload before print results; `-OnlyFile <name>` processes only the named result(s) for a controlled first verification. **No sync task exists yet and none was created.**
- **NOT imported:** the two observed `crud_shortcakes` results (they predate the live watcher; no ERP job, no routed file). Production untouched.
- **Gloss calibration OBSERVATIONS (recorded only — NOT a Cost Calculator rate; several more real jobs are wanted first).** Item 3.989 x 5.000 in = 0.1385 sq ft; 65 copies = 9.00 sq ft of page area (not inked area). RasterLink Properties (owner): `crud_shortcakes_F` CMYK 12.279 cc, clear 9.991 + 9.991 = 19.982 cc (2.22 mL/sq ft of page area); `crud_shortcakes_b` CMYK 9.900 cc, clear 13.063 + 13.063 = 26.126 cc (2.90 mL/sq ft). Also seen: `crud_mixed berries_F` clear 13.459 + 13.459; `crud_apple pie_b` clear 13.063 + 13.063 (areas not yet derived). Gloss layer set to 32 passes vs 16 for CMYK. Job run time (print + cut together, start to result written): 85.5 and 86.9 min; print-only time is not recorded by RasterLink.
- **Pairing note for Print Intake:** the back was composed with `crud_all_b_g.pdf` (a shared gloss file), not `crud_shortcakes_b_g` — exact base-name pairing would not pair those two at intake.
- **Still NOT done (owner rules):** the 155 historical ink corrections and 128 phantom-row retirements (dry run only); the 892 backlog; Roland automation (manual CSV); Patch G.
- **Next:** the first Mimaki result whose file went through the live watcher against a real ERP job → upload that one result (`-OnlyFile`), verify match + CMYK + both clear slots + cost, replay to prove idempotency. Only then create the sync task (elevated step).
- **Tests:** new `tests/jobinfo-clear-actuals-2026-11-18.test.ts` (12 tests, real job-folder lines); full suite 3,975 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); build passed; sync self-test 0 failures (PowerShell 5.1).

### PRODUCTION RULE UPDATE 2026-11-18 — MIMAKI GLOSS RESTORED. The old "all gloss → Roland" rule is RETIRED for Print Intake. This supersedes every gloss statement in the Patch B sections below.
- **Capability change (owner):** the Mimaki UCJV300 gloss / clear channel is repaired and in production again. Gloss is no longer Roland-only. This is clear / gloss ink — **not primer** (primer is still not configured on either press and is still never routed or priced).
- **Mimaki workflow:** on the Mimaki, CMYK and gloss are saved as SEPARATE files and combined in RasterLink's **Composition** workflow, e.g. `crud_HEATH_F_CMYK.pdf` + `crud_HEATH_F_g.pdf` = ONE physical Mimaki job. (On the Roland / VersaWorks, CMYK, white and gloss can sit in one file.)
- **Print Intake routing now (`decideIntakeMachine`):**
  1. Explicit ROLAND (press assigned on the job in the ERP, or a standalone `ROLAND` filename tag on the file or a sibling layer) → Roland, whole job.
  2. Explicit MIMAKI (ERP or `MIMAKI` tag) → Mimaki, whole job — including a CMYK + gloss pair.
  3. Nothing explicit, CMYK only → Mimaki.
  4. Nothing explicit, CMYK + gloss layer pair → **Mimaki, both layers together**. Never CMYK → Mimaki and gloss → Roland.
  5. Gloss on the item's ERP record ("Matte + 4X Spot Gloss", "GLOSS-3X", …) no longer forces a press either.
  6. Contradictory explicit instructions (both printer tags, a tag against the ERP press) → **NEEDS REVIEW — PRINTER CONFLICT**. A layer whose sibling was already delivered to the other press is still held (a job is never split).
  7. **White is UNCHANGED:** white on any layer (including the holographic white underbase) still requires the Roland, and white + an explicit Mimaki is still a printer conflict. Evidence noted for the owner, no rule changed: production RIP logs show `_w` white-layer jobs were run on the Mimaki through 2026-11-09, so if Mimaki white is approved again this rule should be revisited.
- **Exact layer naming:** standalone suffix tokens, case-insensitive, never the first (customer) segment: CMYK = `_cmyk` / `_CMYK`; gloss = `_g` / `_G` / `_gloss` / `_GLOSS`; white = `_w` / `_W`. Sibling layers are files whose base name is EXACTLY the same once the layer token (and any printer tag) is removed — `crud_HEATH_F`. No fuzzy pairing; letters inside other words (`1g`, `og`, `glossy`, `_gl`) are not layer tokens; `_F` / `_B` remain uninterpreted.
- **Mimaki gloss / clear ink cost:** **$90 per 1,000 mL LANDED = $0.09/mL** (`CANONICAL_INK_RATES.mimakiGlossPerMl`). Landed — no freight is added. It is its own channel: never the Mimaki CMYK rate ($0.176/mL) and never the Roland rate ($0.1987/mL). CMYK, Mimaki white and Roland rates are unchanged.
- **Where the rate applies now:**
  - **RIP actuals:** a Mimaki result's gloss / clear consumption is priced on its own channel and ADDED to the CMYK cost (CMYK mL x $0.176 + gloss mL x $0.09). The old "gloss ink on Mimaki" routing warning is retired. RasterLink already reports clear (`Cl`) separately and the print log already stores CMYK, white and gloss in separate columns — no schema change.
  - **Legacy / product-driven estimate lines:** a Mimaki gloss line is now priced at $0.09/mL on the SAME owner-approved provisional usage basis as before (CMYK mL/sqft x gloss layers x approved gloss factor); only the $/mL changed (it used the CMYK rate). The auto-cost estimate no longer reports Mimaki gloss as missing.
- **NOT changed, and why (calibration still needed):** the canonical quote / Cost Calculator machine routing (`machine-routing.server.ts`) still treats gloss as Roland-only for ESTIMATING — an estimate with gloss layers is still costed on the Roland's measured gloss calibration, and Mimaki + gloss is still refused there. Estimating gloss ON the Mimaki needs a **Mimaki gloss usage calibration** that does not exist: mL of clear per sq ft per gloss pass (at a stated coverage) and the print time per sq ft for a CMYK + gloss composition. No factor was invented. The first RasterLink gloss actuals (Patch F result ingestion) are the source for it. The shared production router `decideMachine` (production dispatch, order → job creation, manual job validation) also still sends gloss to the Roland and refuses gloss on an explicit Mimaki — it was deliberately left alone in this change and needs an owner decision.
- **Tests:** new `tests/mimaki-gloss-restored-2026-11-18.test.ts` (21 tests); the Patch B / C / D / E / A tests were updated to the new rule (the Roland-requirement, conflict and split cases are now proven with white). Full suite 3,962 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); build passed.
- **Live watcher:** not touched — no change to the agent script, config, cutoff, watch folder or scheduled task. The routing decision is made on the server.

### Print Intake Patch F — round 2 (2026-11-18): parser fix deployed; Mimaki live verification pending; Roland manual. Supersedes "Blocker 3" and the "Owner decisions needed" list in the section below.
- **Owner decisions (2026-11-18):** (1) fix the RasterLink continuation-row parser — approved; already-imported rows get a targeted, dry-run-first correction path, no bulk wipe; (2) RasterLink result log to be turned ON by the owner after the fix is deployed, target `\\SynologyNAS\GSOP\GSOP\rip-logs\rasterlink\incoming`; first legitimate Mimaki result is then verified before any sync task is enabled; (3) **ROLAND RIP ACTUALS — MANUAL CSV EXPORT FOR NOW**; no reader is built on `JobHistory.db` until a later task validates its ink unit against known jobs.
- **Parser root cause:** RasterLink writes a job's result across TWO physical rows — the job row (file name, result, per-item ink, RIP / print times) and, directly under it, a continuation row carrying the arranged count (and sometimes the cut result / detail) — with records separated by blank lines, and files may contain empty records. The old parser read every physical line as its own job, so the continuation became an empty "print:unknown" row and the job's ink stayed at the per-item figure (under-reported by the arranged count).
- **Exact correction (`app/lib/rasterlink-parse.server.ts`, `readRasterlinkStructure`):** a row WITH a file name is a job row. A row WITHOUT a file name that sits DIRECTLY under a job row (no blank line, no all-empty row between) and carries nothing but an arranged count / result / detail is that job's continuation: it fills only the job row's EMPTY cells. Any other such nameless row (an empty record's count, a count separated from the job by a blank or empty row, a second count row) belongs to no identifiable job: it is dropped and counted, never attached by guesswork — the job then keeps its per-item ink with the existing `arrangeAssumed` flag. Nameless rows that carry ink or timestamps keep the legacy handling. Ink stays labelled an estimate (per-item figure x arranged count — the conversion the owner confirmed on 2026-07-18). Each row records `arrangeSource` (`job_row` / `continuation_row`).
- **Validated on every real file (read-only, old parser vs new):** already-processed folder, 936 files: 0 job rows lost, 0 identity changes, 0 RIP / print time changes, 244 phantom rows gone, 163 ink values corrected — each exactly per-item x the adjacent continuation count; 19 jobs keep the flagged per-item figure because their count is not provably theirs. Unprocessed backlog, 892 files: 371 corrections, 570 phantom rows gone, same zero-loss result (the backlog was only read, not imported).
- **Already-imported rows — DRY RUN ONLY, nothing changed.** Each stored import was re-parsed from ITS OWN stored source text with the corrected parser and compared row by row on exact event identity (job name + status + print window + RIP window). 935 RasterLink imports, 1,397 stored rows: **155 rows with provably under-reported ink** (stored value = per-item figure; corrected = per-item x count from the continuation row; counts seen 23, 25, 40, 65, 105, 125, 130; stored total 47.5 ml → corrected 3,494.5 ml), **128 phantom rows** (no job name, zero ink, none linked to a job), 1,110 rows unchanged, 4 rows not reproducible from their source (no change proposed), 0 non-ink changes, **0 of the affected rows are linked to a production job**, 169 imports affected. Report: `rasterlink-historical-correction-DRYRUN-20261118.csv` in the session scratchpad (287 rows: category, import id, source file, entry id, job name, old / corrected ink per channel, difference, arranged count, RIP and print minutes). **No historical row was updated or removed** — applying the correction is a separate owner decision; there is no existing approved workflow that rewrites imported print-log rows.
- **Tests:** new `tests/rasterlink-continuation-rows-2026-11-18.test.ts` (28 tests on real layouts: one-row, continuation, count 1 / many, all ink channels, cut-result continuation, empty and orphan records, malformed rows, cut files, idempotency, matching, no job / file / cost writes). Full suite 3,943 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); build passed.
- **Backlog:** still 892 files in `rip-logs\rasterlink\incoming\GSOP`, untouched (read-only analysis only).
- **Live result folder:** `\\SynologyNAS\GSOP\GSOP\rip-logs\rasterlink\incoming` exists and has 0 files directly inside. NOTE: the 892-file backlog sits in its subfolder `GSOP`. The sync never reads subfolders, so the backlog cannot be swept up — but RasterLink previously wrote INTO that `GSOP` subfolder, so the first new result must be checked to land directly in `incoming`, not in `incoming\GSOP`.
- **RasterLink result log:** still OFF (owner step). In RasterLink: **Environments → Option → enable the execution result (result log) output and set its folder to `\\SynologyNAS\GSOP\GSOP\rip-logs\rasterlink\incoming`**, then OK; do not edit `Environment.xml` by hand. The agent could not operate the RasterLink window, so the exact menu wording should be confirmed on screen.
- **Then (not yet done):** when the next legitimate Mimaki job produces a result file directly in that folder → parse it → confirm the exact match to the routed print file / ticket → import ONE → verify ink and times → re-send the same file and prove no duplicate → only then create the result sync task from a stable runtime folder (elevated step, as in Patch A). No sync task exists or was started.
- **Roland:** source = manual VersaWorks job-log CSV export (unchanged). The old task "GSO Roland Result Sync" is Ready with a start-at-BOOT trigger and points at the OLD clone, so it would start from stale code at the next reboot (it would only watch the empty `rip-logs\roland\incoming`). Changing it needs elevation. Prepared, not run: `C:\GSO-RIP-Result-Sync\disable-old-roland-task-ELEVATED.ps1` (disables the task only; nothing deleted; prior definition saved beside it as `previous-roland-task-definition-20261118.xml`).
- **Job costs:** untouched. The parser and the dry run write no cost; the print-log writeback into job cost remains the separate owner-gated action. Note for later: once RasterLink ink is corrected, any future writeback will use the corrected (larger) figures.

### Print Intake Patch F — RIP result automation (2026-11-18): AUDITED, NOT LIVE — stopped for owner review
- **Status:** no result source was switched on, no result was imported, no scheduled task was created or changed, the historical backlog was not touched. One small matching improvement was deployed. Mimaki and Roland result ingestion are both still OFF.
- **What already exists and was verified by reading the code:** the result pipeline is built — `tools/gso-rasterlink-sync.ps1` (watches one incoming folder, files directly inside only, uploads each result file, moves it to processed / error) → `/api/rip-imports/upload` (token-authenticated; the same file is refused by name + content hash; rows de-duplicate on a natural key; RasterLink and VersaWorks parsers) → print-log rows with CMYK / white / gloss ink, RIP start / end and print start / end. The endpoint writes ONLY the import record and print-log rows. It creates no job and no job file, and writes no job cost: applying actuals to job cost is the separate owner-phrase-gated print-log writeback, unchanged.
- **Matching hierarchy (all exact; nothing fuzzy; unknown stays unmatched and reviewable):** 1) item ticket in the RIP job name; 2) exact stored RIP job name; 3) job ticket; 4) exact stored item file name; 5) NEW in Patch F — the exact routed print-file name Print Intake recorded on the job (`ProductionJobFile` print_file / nas), job-level, ambiguous if two jobs hold the same name. Stage 5 links the print log only; it is deliberately NOT in the set trusted for actual-cost linkage.
- **MIMAKI / RasterLink — findings:**
  - RasterLink (4.1.3) supports the built-in result log; the file format is unchanged (`YYYYMMDD_HHMMSS_<name>_1_OK_print.csv`, columns KEY_FILENAME, KEY_RESULT, KEY_INKUSE, KEY_RIP_S_TIME, KEY_RIP_E_TIME, KEY_PRINT_S_TIME, KEY_PRINT_E_TIME, KEY_ARRANGE_CNT, KEY_RESULT_DETAIL).
  - **It is OFF:** `C:\MijCtrl\Env\Environment.xml` has `<ResultLog>false</ResultLog>` and an empty `<ResultLogDirectory/>` since the 2026-11-09 reinstall. No new result file has been written since 2026-11-09 10:17.
  - **Blocker 1:** switching it on is a RasterLink UI setting (Environments → Option → execution result log + folder). It was not changed by editing the XML: RasterLink is running and rewrites that file, and the agent has no control of the RasterLink window.
  - **Blocker 2:** a result file is only written when a job is executed. The QA job `GSO-20260812-0001-01` is sitting in the RasterLink job list unexecuted; producing a result needs someone to run it in RasterLink, and printing it was not approved.
  - **Blocker 3 — parser gap found on real files (pre-existing, NOT fixed here):** in most real result files the arranged-copies count is NOT on the job's own row but on a separate continuation row (464 of 672 files in the unprocessed backlog, 169 of 549 already-processed files). The current parser then (a) keeps the ink at the per-item figure and flags it `arrangeAssumed` instead of multiplying by the count — ink is under-reported by the arranged count — and (b) creates an extra empty "print:unknown" row for the continuation line. RIP and print TIMES are read correctly. This must be designed and fixed with real fixtures (including multi-job files) before RasterLink actuals are trusted, and it likely affects rows already imported up to 2026-08-20.
  - **Folders:** the old sync config pointed at `rip-logs\rasterlink\staging-2c1` (empty). RasterLink had been writing to `rip-logs\rasterlink\incoming\GSOP`, which the sync never read — that is the backlog: **892 files, 2026-06-01 → 2026-11-09, untouched.** `rip-logs\rasterlink\processed` holds 936 files (last 2026-08-20). When the result log is turned on it should point at a NEW empty folder (suggested `\\SynologyNAS\GSOP\GSOP\rip-logs\rasterlink\live-incoming`), never at the backlog folder; the sync does not read subfolders.
  - **Scheduled task:** none exists for RasterLink results.
- **ROLAND / VersaWorks — findings:**
  - No native automatic result export was found; the existing design is the manual job-log CSV export. `rip-logs\versaworks\incoming` is empty.
  - `C:\ProgramData\Roland DG VersaWorks7\Log\JobHistory\JobHistory.db` was inspected through a snapshot COPY only (the live file was not opened or modified). It is a SQLite database with a clear structure: `job_info` (file name, size), `job_setting` (job name, copies, media), `job_history`, `operation_rip_print` (rip_start, rip_end, print_start, print_end, result), `ink_consumption` (per colour, per job setting), `ink_info` (colour names incl. Gloss / White), `printer` (LG-640). 12,880 history rows. It contains everything needed.
  - **Blocker:** the schema is undocumented by Roland and the ink unit is not established (values such as 13,232,800 per colour). It must be validated against VersaWorks' own figures for a few known jobs before anything is built on it. No reader was built.
  - **Scheduled task "GSO Roland Result Sync":** state Ready, boot trigger, last ran 2026-08-11, and it still points at the OLD clone (`...\wholesale-lite-mvp\tools\gso-rasterlink-sync.ps1` with `gso-roland-sync.config.json`, incoming `rip-logs\roland\incoming`). It was not changed (changing it needs elevation, and there is nothing for it to run yet). It is idle but will start from the old clone at the next boot.
- **Owner decisions needed to continue Patch F:**
  1. Approve fixing the RasterLink parser for the continuation-row layout (and decide what to do about rows already imported with under-reported ink).
  2. In RasterLink, turn the execution result log ON and point it at the new empty folder; then run ONE legitimate job (or approve a RIP-only run of the QA job) so one fresh result file exists to verify against.
  3. For the Roland: either keep the manual CSV export, or approve validating the JobHistory.db ink unit against VersaWorks for a few known jobs and then building a read-only reader on a snapshot copy.
  4. An elevated step will be needed again to create / repoint the result sync tasks to a stable runtime folder (same pattern as Patch A).
- **Job costs:** not changed by anything in this patch. Supplier costs, selling prices, quotes, calculator calibrations and margins untouched.
- **Tests:** new `tests/rip-results-routed-file-match-2026-11-18.test.ts` (17 tests). Full suite 3,915 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); build passed.
- **Patch G (retire the six old Unlinked test cards) is independent of Patch F** and can be done whenever the owner chooses.

### Print Intake Patch A — FINAL STATE (2026-11-18): COMPLETE, live watcher ON. This supersedes the "STOPPED" status, "Why it stopped", "RISK" and "To finish" items in the section below.
- **The owner ran the elevated switch** (`C:\GSO-Print-Intake-Agent\switch-task-to-runtime-ELEVATED.ps1`) on 2026-11-18; the health check passed and the task was started at 21:22:35Z.
- **Scheduled task "GSO Print Intake Agent":** state Running; action `powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\GSO-Print-Intake-Agent\gso-print-intake-agent.ps1" -ConfigPath "C:\GSO-Print-Intake-Agent\gso-print-intake-agent-config.json" -Loop`; working directory `C:\GSO-Print-Intake-Agent`; trigger = at logon (enabled), user golde, highest privileges, restart count 10, a second instance is ignored. Because only the action was changed, every future logon starts the runtime copy. No task references the old clone any more and no old-clone watcher process exists.
- **Running watcher:** agent v1.9 (the runtime script is byte-identical to the repo at `52986b9`), mode loop, 30-second poll, watching `\\SynologyNAS\GSOP\GSOP\Prints For Today\PRINTS FOR TODAY` (root + one level of ticket-named job folders).
- **Scan-cycle check (read-only, six samples over about three minutes after start):** process alive throughout and doing work each cycle; log shows `eligible=0 historical_files_ignored=10263 cutoffUtc=2026-11-18T21:01:09Z` and no further lines (the agent logs a scan summary only when the counts change); ledger unchanged; nothing arrived in either hot folder; no flood-cap stop, no review rows, no duplicate processing, no retry loop.
- **Historical files:** all 10,263 remain excluded by the cutoff `2026-11-18T21:01:09Z`. No backlog was ingested. Do not move the cutoff backward.
- **Production counts after activation (read-only):** jobs 18, intake rows 7, job files 5, job events 91 — exactly the expected baseline after the one approved Mimaki QA file. No other file has been routed.
- **Kept on disk:** `C:\GSO-Print-Intake-Agent\previous-task-definition-20261118.xml` (the task as it was before any change).
- **Observations, no action taken:** two `.gsoclaim` files dated 2026-07-26 sit in the live folder beside historical artwork (left by an earlier agent version; those artwork files are before the cutoff and are never processed). The QA test job `GSO-20260812-0001-01` is in RasterLink's job list and should be removed there by an operator, not printed. The Roland path and ticket-folder routing have not yet carried a real file. The old clone's script and config are still on disk, unused.
- **How staff use it now:** save a print file into the staff folder named with the job or item ticket, or into a folder whose name starts with the job ticket. Anything else appears in Incoming Print Files as needs review and is linked by a person.
- **To change the agent later:** copy the approved script into `C:\GSO-Print-Intake-Agent\` and restart the task (elevated). Never point the task at a git working tree.
- **Next: Patch F** (RIP result automation), not started. Patch G (retire the six old Unlinked test cards) pending.

### Print Intake Patch A — controlled watcher configuration (2026-11-18)
- **Status in one line:** safety code is live, the live folder was verified read-only, ONE controlled test file was routed end to end successfully, but the scheduled task could not be changed from this (non-elevated) session, so **no watcher is running** and the task still points at the old clone.
- **Correction to earlier notes:** the watcher was not actually off before this patch. The task "GSO Print Intake Agent" had been RUNNING since 2026-11-14 from the old clone (`C:\Users\golde\GSO-ERP-WORKSPACE\wholesale-lite-mvp\tools\`, agent v1.7), watching the PARENT folder `\\SynologyNAS\GSOP\GSOP\Prints For Today` (not the staff subfolder) with both routing switches on, an old cutoff (2026-07-19) and a Mimaki path that no longer exists (`\\DESKTOP-KD7NQTS\GSO_MIMAKI_CMYK_STANDARD`). It was idle (0 eligible files). That instance was stopped on 2026-11-18 during this patch and nothing was started in its place.
- **Safety code (commit `52986b9`, deployed):**
  - **True read-only `-DryRun`.** The route-plan endpoint accepts `dryRun: true` and then plans against a read-only database facade (`app/lib/print-intake-dry-run.server.ts`): the same decision comes back, every write is suppressed on the SERVER and listed in the response (`dryRun: true, wrote: false`). The agent (v1.9) sends the flag, stops unless the server confirms it, prints WOULD MATCH / WOULD ROUTE / WOULD REVIEW, and makes no claim, copy, move, report, ledger write or status call. `-DryRun` is now safe on the live folder (it still appends lines to the agent's own log file).
  - **Flood cap:** more than 60 eligible files in one scan = process NONE and exit (code 3) for a person to look. Config `MaxEligibleFilesPerScan` can lower it, never raise it.
  - **Mandatory cutoff:** with no `ProcessFilesModifiedAfterUtc` the agent refuses to process anything (exit 4).
- **Stable runtime location:** `C:\GSO-Print-Intake-Agent\` — `gso-print-intake-agent.ps1` (v1.9, byte-identical to the repo at `52986b9`), `gso-print-intake-agent-config.json` (production config; token copied from the old config, never displayed), `previous-task-definition-20261118.xml` (the task as it was before any change), `switch-task-to-runtime-ELEVATED.ps1` (the one step left). Not a git working tree.
- **Production config (in the runtime folder):** watch folder `\\SynologyNAS\GSOP\GSOP\Prints For Today\PRINTS FOR TODAY`; archive `\\SynologyNAS\GSOP\GSOP\Prints For Today\_routed-archive` (outside the watch folder); logs + ledger `\\SynologyNAS\GSOP\GSOP\print-intake\agent-logs`; Mimaki `C:\MijCtrl\Hot\UCJV-300`; Roland `C:\ProgramData\Roland DG VersaWorks7\Printers\LG-640\Input-A`; both routing switches on; poll 30 s; stable 20 s; ticket job folders on; flood cap 60; **go-live cutoff `2026-11-18T21:01:09Z`**. Do not move the cutoff backward.
- **Destinations verified (read-only):** the Roland input folder exists and is writable by the watcher user. The Mimaki folder exists, is writable, and RasterLink's own preset (`C:\MijCtrl\Device\1\Preset\UCJV-300\FavoriteInfo.xml`) names it as the hot folder; RasterLink was reinstalled 2026-11-09 and no newer hot folder exists.
- **Temp-fixture test (not the NAS):** root file matched, ticket-folder file matched, unmatched file = would review, file before the cutoff ignored, deeper and customer-named folders ignored, dry run copied / claimed / wrote nothing; with 64 eligible files both the dry run and a real pass processed none.
- **Live folder, read-only:** Health and the dry run reported 10,263 historical files ignored by the cutoff and 0 eligible.
- **Controlled first live file:** QA job `GSO-20260812-0001` (existing manual job, customer "GSO MANUAL TEST", one CMYK item assigned to the Mimaki, no order, no files). One harmless 629-byte PDF, `GSO-20260812-0001 PRINT INTAKE TEST DO NOT PRINT.pdf`, was dropped after the cutoff. Result: matched by the job ticket in the filename → Mimaki → copied to the hot folder as `GSO-20260812-0001-01.pdf` → RasterLink imported it into its job list within seconds → original moved to the routed archive → one PrintIntake row (routed, linked to the job and item) → exactly one ProductionJobFile (print_file / printFile / nas, right names and hash) → one `print_file_routed` event. Job status, artwork link and print-file link untouched. Production counts: jobs 18 → 18, intake rows 6 → 7, job files 4 → 5, job events 90 → 91. Nothing went to the Roland. **The Roland path has not carried a real file yet.** The test job is sitting in RasterLink's job list and should be removed there by an operator, not printed.
- **Why it stopped:** the task runs with highest privileges, and changing or disabling it returned "Access is denied" from a non-elevated session. Stop condition: the scheduled task cannot be made to run from the stable runtime.
- **RISK until the owner acts:** the task is in state Ready and still points at the OLD clone. At the next Windows logon it will start the OLD v1.7 watcher again on the parent folder with the old config, exactly as it had been running before. It will not touch the staff subfolder (v1.7 does not scan subfolders), but it is not the approved runtime.
- **To finish (owner, about two minutes):** open PowerShell as administrator and run `powershell -ExecutionPolicy Bypass -File "C:\GSO-Print-Intake-Agent\switch-task-to-runtime-ELEVATED.ps1"`. It runs the health check, asks for YES, changes only the task's action to the runtime copy, and starts it. Then watch a few scan cycles in the log folder.
- **Not touched:** RIP result pipeline (Patch F), the six old Unlinked test cards (Patch G), the 10,263 historical files, the old clone's files.
- **Tests:** `tests/print-intake-dry-run-and-safety-2026-11-18.test.ts` (14 tests) plus 14 new agent self-test assertions. Full suite 3,898 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); build passed.

### Print Intake Patch D — ticket-named job folders + better manual linking (2026-11-18)
- **One folder per EXISTING job.** Staff may put a job's print files in a folder whose name BEGINS with the job ticket, e.g. `GSO-20261118-0003`, `GSO-20261118-0003 FLAVAZ` or `GSO-20261118-0003 - FLAVAZ CAMP`. Every artwork file directly inside inherits that job — no per-file renaming. Only the exact ticket is identity: the text after it is ignored, a ticket later in the name is not accepted, an item ticket is not a job folder, and a customer / design / "PRINT TODAY" folder name is never a signal.
- **Matching order (all exact, nothing fuzzy):** 1) item ticket in the filename; 2) job ticket in the filename; 3) job ticket at the start of the parent folder name; 4) exact stored RIP / item file name; 5) exact stored job file name; 6) a person's Assign; otherwise review. A filename ticket that contradicts the folder ticket is held (never guessed). A folder ticket that matches no eligible job is review-only and does not fall through to another rule.
- **Job validation for a folder ticket:** the job must exist in this shop, be active, and not be completed / cancelled / archived (closed → review "ticket on closed job").
- **Multi-item jobs never guess the item.** In a multi-item job's folder a file routes only if it carries the item ticket or its name is exactly one item's stored name; otherwise it is held as **NEEDS REVIEW — LINK TO ITEM** and a person picks the item with Assign.
- **Multi-layer files in a ticket folder** (`_cmyk`, `_g`, `_w`) all inherit the folder's job; Patch B then decides the press for the job. The agent also sends the names of the other artwork files in the same ticket folder, so the CMYK layer goes to the Roland on the first poll when its gloss / white sibling sits beside it. Those names only inform the press for the SAME design — they are never a matching signal.
- **Agent capability (`tools/gso-print-intake-agent.ps1`, now v1.8):** scans the inbox root plus ONE level of ticket-named folders — files directly inside only, never deeper, never a non-ticket subfolder. The go-live cutoff, reserved folders and artwork-extension filter apply unchanged to those files. Config key `TicketJobFoldersEnabled` (missing = on; false = root-only). **Capability only — the watcher is still OFF**, the live folder is not configured, no scheduled task exists, and the cutoff value was not changed. Self-test: all assertions pass, including 11 new ticket-folder ones.
- **Incoming Print Files — human linking:**
  - **Job search:** a search box narrows the "Assign to…" lists by job ticket, customer, company or order number, among eligible jobs only (this shop, active, not finalized, not closed). It is a selection aid; it links nothing and the route-plan endpoint never uses it.
  - **Bulk assign:** tick several rows and assign them to ONE existing job in a single action. Same permission as the single Assign (owner / manager / print operator), same validation, all-or-nothing, at most 50 files; a multi-item job requires the exact item; already-routed files are refused. One audit event per file. It never creates a job.
  - The review queue now shows up to 200 rows (was 50); without a search the job list still shows the 30 most recently updated open jobs, with a search up to 60 matches.
- **Patches C / B / E still hold** inside ticket folders (unmatched and ambiguous = review only; printer conflicts and the confirm-print-mode hold = no route; a delivered file records one ProductionJobFile on the right job; repeat reports idempotent). No schema change. No job is created on any path.
- **`-DryRun` (as of Patch D; fixed in Patch A above).** It called the route-plan endpoint, which can record or update PrintIntake review rows (it can no longer create a job). Do not use it on the live folder. Making it truly non-writing would need a `dryRun` flag honoured by every write in the route-plan endpoint (review rows, linkage upserts, the assigned-file updates) — small but spread across the endpoint, so it was left for Patch A or a dedicated safety patch rather than folded in here.
- **Tests:** new `tests/print-intake-ticket-folders-2026-11-18.test.ts` (29 tests through the real plan, report, loader and action). Full suite 3,884 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); production build passed.
- **Print Intake is NOT complete. Next: Patch A** (watcher configuration — live path, cutoff, hot folders, scheduled task). Then F (RIP result automation) → G (retire the six test cards).

### Print Intake Patch E — routed production print file attaches to the existing job (2026-11-18)
- **What it does:** when the intake agent reports a SUCCESSFUL delivery (`decision: routed`) for a file the server itself matched and routed to a job, the report endpoint records that production-ready file once on the EXISTING job as a `ProductionJobFile` (`recordRoutedPrintFile` in `app/lib/production-job-source.server.ts`, called from `app/routes/api.print-intake.report.tsx`).
- **Exact record:** `fileType` = `print_file`, `assetRole` = `printFile`, `assetSource` = `nas`, `fileName` = the routed ERP / RIP name (with the original extension), `originalFileName` = the staff file name, `sourceRef` = the full SHA-256 of the staff file, `jobTicket` = the job ticket, `matchedBy` = `print_intake`, `createdBy` = `print-intake-agent`, `notes` = "Sent to Roland|Mimaki as <routed name>" + original file + item ticket. `fileUrl` (a required column) holds the non-fetchable marker `gso:nas-print-file/<hash>` — the same state-marker convention already used for personalization assets — so it is never a link and never a NAS path.
- **Only after a real delivery.** A route plan alone records nothing. A failed, needs-review or duplicate report records nothing. The record also requires the PrintIntake row for that exact file hash to be linked to the SAME job with a press, so an unmatched, ambiguous, printer-conflict, confirm-print-mode or rejected file can never get one, even if a `routed` report were sent for it.
- **Idempotent.** Identity is (shop, job, print_file, nas, file hash), serialized by the existing advisory lock. Repeating the same report writes nothing and adds no second `print_file_routed` event (including when the report is no longer the newest outcome in the log). A re-delivery under a new routed name (retry / revision suffix) updates the one row.
- **Multi-layer jobs may have several production print files.** Each distinct layer file (`_cmyk`, `_g`, `_w` …) has its own hash and its own row on the same job.
- **Source artwork remains separate.** Recording a print file does not touch `job.artworkUrl`, the job status or the "Artwork received / linked" checklist, and the Production Board's artwork check ignores `print_file` rows. **`job.printFileUrl` is NOT used for NAS files** — it stays for fetchable URLs only, and the page's existing guard refuses to promote a marker into it.
- **Production UI:** no redesign. The job's existing Files list already shows these rows (routed name, type, role, source "nas", date, hash, and the "Sent to … as …" note); the only display change is that the NAS marker reads "Production print file on the shop NAS (no download link)" in neutral rather than error colour. No download link is offered.
- **The existing `print_file_routed` production event is kept** — the event says what happened, the file row says what belongs to the job. The PrintIntake row is kept and stays linked to the job.
- **Side effect to know:** because the staff file name is now stored on the job, a later re-drop of the same file name (changed content) matches that job through the existing stored-file-name rule when the job has one item. That is the existing rule working as designed, not new matching.
- **No schema change, no migration.** Manual "Add file" on the Production page is unchanged. No job is created on any path.
- **Tests:** new `tests/print-intake-print-file-record-2026-11-18.test.ts` (21 tests through the real plan, report and Assign actions). Full suite 3,855 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); production build passed.
- **Unchanged:** watcher OFF; live Prints For Today folder NOT activated; no hot-folder / RIP / scheduled-task change; agent `-DryRun` still NOT read-only. Until the watcher is turned on (Patch A) no report arrives, so this patch writes no production data yet.
- **Known unrelated issue, deliberately not fixed here:** the older shared production dispatch / order-to-job logic (`needsGloss` via `decideMachine`) still reads a finish that literally says "No Spot Gloss" as a gloss requirement. Print Intake has its own corrected check.
- **Print Intake is NOT complete. Next: Patch D** (ticket-folder matching + bulk linking). Then A (watcher configuration) → F (RIP result automation) → G (retire the six test cards).

### Print Intake Patch B safety follow-up (2026-11-18) — FINAL routing hierarchy. This supersedes the hierarchy list and "Owner should know" items (a), (b) and (d) in the Patch B section below.
- **SPECIAL PRODUCTION REQUIREMENTS decide the physical press first:**
  - White → **Roland**.
  - Gloss / spot gloss → **Roland**.
  - Holographic requiring white → **Roland**. Verified: "White Layers: 1" on a holographic order is a real printed white underbase (the order builder calls it the bundled required white), not a storage flag.
- **CONFLICT:** an explicit Mimaki — the press assigned on the job in the ERP, or a `MIMAKI` filename tag — on a job that needs white or gloss goes to human review as **NEEDS REVIEW — PRINTER CONFLICT**. It is never sent to the Mimaki and never silently switched to the Roland. (White is now protected exactly like gloss.)
- **CMYK only:** explicit Roland → Roland; explicit Mimaki → Mimaki; no hint → Mimaki. No load balancing.
- **How the late-layer split hazard was resolved:**
  1. **The ERP job is read first.** The job item's finish / material metadata states white, gloss or holographic before any file arrives, so a `_cmyk` layer of a gloss or white job routes to the Roland immediately, without waiting for the `_g` / `_w` file. Read-only production check: 20 of 22 job items state their finish (every Shopify-order and manual item, most quote items).
  2. **A stated CMYK-only finish routes at once.** If the job states a finish with no white or gloss ("CMYK", "No Specialty — 0X", "No Spot Gloss", …), a `_cmyk` file goes to the Mimaki immediately. Nothing normal is held.
  3. **Only the genuinely unknown case is held.** A file that names itself a `_cmyk` layer, on a job whose ERP record states NO finish at all (2 of 22 items — quote conversions with an empty finish), with no sibling layer known and no explicit press, is held as **NEEDS REVIEW — CONFIRM PRINT MODE** instead of being sent to the Mimaki. It resolves by itself on the next plan once the job states a finish or a press, the filename carries a `ROLAND` / `MIMAKI` tag, or its `_g` / `_w` sibling is dropped (then both go to the Roland). No timer, no guessing. Repeat polls of a held file write nothing.
  4. **Backstop unchanged:** if a layer was nevertheless already delivered to one press and a sibling would land on the other, the later file is held as a printer conflict; an already-routed file keeps its press.
- **Also fixed for Print Intake:** a finish that literally reads "No Spot Gloss" / "No Gloss" / "No Specialty" is no longer read as a gloss requirement (two production jar items carry "No Spot Gloss"). This is an intake-only check (`needsGlossLayer`); the shared `needsGloss` used by production dispatch still treats that text as gloss and was deliberately not changed here — flagged for a later owner decision.
- **Still requires a person:** printer conflicts (above); the confirm-print-mode hold; a sibling arriving after an explicitly-pressed CMYK layer was already delivered; unmatched and ambiguous files (Patch C — review row only, no job, no route).
- **Scope:** Print Intake only. The shared `decideMachine`, production dispatch, quote and Cost Calculator routing are unchanged. No schema change. No job is created on any path.
- **Tests:** `tests/print-intake-job-level-routing-2026-11-18.test.ts` now has 43 tests (the 20 owner-listed safety cases added). Full suite 3,834 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); production build passed.
- **Watcher remains OFF.** (Patch E followed — see above.)

### Print Intake Patch B — job-level press routing (2026-11-18)
- **Owner routing hierarchy for files arriving through Print Intake** (`decideIntakeMachine` in `app/lib/print-intake-routing.server.ts`):
  1. Explicit press assigned on the job item in the ERP (Roland / Mimaki) → that press.
  2. Explicit standalone `ROLAND` / `MIMAKI` tag in the filename (or on a sibling layer file of the same job) → that press.
  3. The job needs **gloss / spot gloss** on any layer → **Roland**.
  4. The job needs **white** on any layer → **Roland**.
  5. CMYK only, nothing explicit → **Mimaki**.
- **No load balancing and no "less busy" AUTO for Print Intake.** The endpoint no longer reads machine load at all; a plain CMYK file routes to the Mimaki instead of going to review.
- **Multi-layer jobs resolve at the job level.** Requirements come from the item's ERP metadata first, then from every layer file known for the same item / design, so `crud_TOAD KILLA_F_cmyk.pdf` + `crud_TOAD KILLA_F_g.pdf` both go to the Roland. Sibling files are found by exact equality only: same item ticket, same single-item job, the matched job's stored file names, or the exact same design stem with a layer suffix on both files. Nothing fuzzy.
- **Layer suffixes interpreted (standalone tokens, never the leading segment):** `_cmyk` = CMYK layer, `_g` = gloss layer, `_w` = white layer. Evidence (read-only, 1,401 production RIP log rows): `_cmyk` and `_w` files of one design appear as same-day pairs (five Blue Chip designs); the only `_g` file ran on the Roland RIP; the owner confirmed `_cmyk` / `_g`. **`_F` / `_B` are NOT interpreted** (they pair up, which suggests front / back, but nothing confirms it), nor are `_p`, `_R`, `_sl` or anything else. Words inside a product name ("WHITE CHERRY", "1g") are not layer tokens.
- **Conflicts never route — they show as NEEDS REVIEW — PRINTER CONFLICT:** both printer tags on a job's files; a filename tag against the ERP-assigned press; gloss work explicitly sent to the Mimaki; or a sibling layer already delivered to the other press (layer split).
- **A file never alternates presses between polls.** Once a file was routed against a job it keeps the press it was sent to, even if the job's requirements are edited later; a NEW file for that item that would land on the other press goes to review instead of splitting the job.
- **Scope kept narrow.** The shared `decideMachine` (production dispatch, order → job creation) and quote / Cost Calculator routing (`machine-routing.server.ts`) were NOT changed and still behave as on 2026-11-11, including AUTO load balancing there. Print Intake has its own resolver. No schema change. No job is created on any path (Patch C still holds; ambiguous and unmatched files stay review-only with no press).
- **Owner should know:** (a) white now forces the Roland for Print Intake when nothing is explicit, although production RIP logs show the past `_w` jobs ran on the Mimaki — this follows the owner's 2026-11-18 rule; (b) an explicit ERP press or filename tag still wins over a white requirement (owner's stated priority order), so a white job assigned to the Mimaki in the ERP routes to the Mimaki; gloss + Mimaki is always a conflict; (c) canonical holographic orders carry "White Layers: 1" and therefore route Roland; (d) if a CMYK layer is routed alone before its gloss / white sibling is known, it goes to the Mimaki and the later sibling is held as a printer conflict.
- **Tests:** new `tests/print-intake-job-level-routing-2026-11-18.test.ts` (29 tests, real endpoint + real Assign action on an in-memory database). Full suite 3,820 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); production build passed.
- **Unchanged:** watcher OFF; live Prints For Today folder NOT activated; no hot-folder / RasterLink / VersaWorks / scheduled-task change; agent `-DryRun` still NOT read-only; the six old test cards untouched.
- **Print Intake is NOT complete. Next: Patch E** (production print-file record). Then D (ticket-folder matching + bulk linking) → A (watcher configuration) → F (RIP result automation) → G (retire the six test cards).

### Print Intake Patch C — what changed
- **A dropped print file can no longer create a ProductionJob.** The only auto-create path was `createOrReusePrintIntakeJob` in `app/lib/production-job-source.server.ts`, called only by `app/routes/api.print-intake.route-plan.tsx`. The helper was REMOVED (not just bypassed) and the endpoint no longer imports any job creator. Legitimate job creation (Shopify order, quote, manual job) is untouched — three `productionJob.create` call sites remain in that module, down from four.
- **Unmatched file behaviour (server-side):** the endpoint keeps/creates one PrintIntake row (unique on shop + file hash), sets status `review` with reason `needs_link_to_job`, and returns a review plan with no job, no item, no printer, no RIP name and no route. Incoming Print Files shows the row as **NEEDS REVIEW — LINK TO JOB**. The file stays where staff put it. Two existing jobs that both match (ambiguous) also stay in review as a PrintIntake review row only — no ProductionJob of any kind (no placeholder, no shell) is created or required.
- **Idempotent:** repeat polls of the same unmatched file write nothing after the first (one row, one audit entry, no job, no event). A rejected file stays rejected; an already-routed row is never downgraded.
- **Matching to existing jobs is unchanged:** item ticket in filename, job ticket in filename, exact stored RIP name, exact stored job file name, and the job-subfolder rule. No fuzzy / customer-name / product-name / AI matching was added.
- **Manual linking is unchanged and is now the only way an unmatched file gets a job:** Incoming Print Files → Assign to… (owner / manager / print operator) sets the row to `assigned` against an EXISTING job; the next plan request routes it against that job (`assigned_by_owner`). Verified by test end to end. Assign did not depend on the old fake jobs. No bulk linking or search was added (Patch D).
- Routing rules were not changed by Patch C itself; Patch B (above) changed them afterwards.
- **No schema change, no migration.** Uses the existing `PrintIntake.status` / `reviewReason` columns.
- **Tests:** new `tests/print-intake-no-auto-create-2026-11-18.test.ts` (21 tests driving the real route-plan and Incoming Print Files actions against an in-memory database); old expectations that required an "Unlinked (print intake)" job were rewritten in `print-intake-auto-create`, `print-intake-review`, `ticket-identity` and `production-runs` to pin that the creator is gone. Full suite 3,791 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); production build passed.
- **Still true / still OFF:**
  - Watcher activation is OFF. The live folder `\\SynologyNAS\GSOP\GSOP\Prints For Today\PRINTS FOR TODAY\` is NOT activated. No scheduled task was created, started or changed.
  - **The agent's `-DryRun` is still NOT read-only.** It calls the route-plan endpoint. After Patch C that can no longer create a job, but it still writes a PrintIntake review row for an unmatched file. Do not use `-DryRun` as a safe validation until the agent/endpoint get a true read-only mode. The setup text on the Print Intake page now says so.
  - The six old "Unlinked (print intake)" jobs still exist in production and are untouched (Patch G). The Production Board's link-the-shell control for them is untouched.
  - RasterLink / VersaWorks configuration and RIP result automation untouched.
- **Print Intake is NOT complete.** B is done (above). Remaining order: **E** (production print-file record) → **D** (ticket-folder matching + bulk linking) → **A** (watcher configuration) → **F** (RIP result automation) → **G** (retire the six test cards).

### MIRON Ceres — packing metadata wording corrected 2026-11-18 (no costing change)
- MIRON Ceres 50 mL + Yuha 48 and Ceres 100 mL + Yuha 58 remain live and complete for costing (see the sections below). No supplier price, tier, overage, geometry, labor value, freight status, Vendor Cost Book row or selling price changed.
- The supplier price sheet has two separate fields. **"Pcs/Pack/Bag":** 50 mL jar 39, 100 mL jar 28, not listed for either Yuha lid. **"Pallet/Box Size":** 50 mL jar (HF10685-204) 5,616 · Yuha 48 lid (EGA01A1A021-200) 396 · 100 mL jar (HF10657-204) 3,584 · Yuha 58 lid (EGA01A1A022-200) 207.
- The SOURCE of 5,616 / 396 / 3,584 / 207 is known — they are the supplier's "Pallet/Box Size" values. What is unconfirmed is how MIRON defines that field per component (pieces per pallet, per master carton, per box, or varying by product). The supplier's field name is kept; it is not converted into a freight unit. Earlier wording that called the quantities' source or unit unknown was corrected here and in the code comments of `app/lib/jar-cost-inputs.server.ts` (comments only).
- Preliminary jar pack counts: ceiling(quantity ÷ 39) for the 50 mL jar (128 → 4, 250 → 7, 500 → 13) and ceiling(quantity ÷ 28) for the 100 mL jar (128 → 5, 250 → 9, 500 → 18). No lid pack counts are estimated.
- **Freight remains PENDING and final landed cost remains PENDING.** Still missing: carton dimensions (L × W × H); packed carton weights; Yuha 48 and Yuha 58 pieces per pack/carton if a separate value exists; MIRON's confirmation of what "Pallet/Box Size" means for the four SKUs; physical sample confirmation where relevant to packout. Freight is not calculated from "Pallet/Box Size" and the $315-per-pallet method is not used for Ceres.

## PREVIOUS TASK — 2026-11-17: MIRON Ceres 50 mL + 100 mL costing setup — MERGED, DEPLOYED AND ACTIVATED 2026-11-18 (both Ceres sets in the production Vendor Cost Book; owner on-screen calculator check still to do)

### FINAL ACTIVATION STATE (2026-11-18) — supersedes the "NOT APPLIED" statements in the two sections below
- **Applied by the owner in Shopify admin, one at a time, with the per-item control:** `miron-ceres-50ml` (row created 2026-11-18 18:03:59 UTC) and `miron-ceres-100ml` (row created 2026-11-18 18:04:04 UTC). The bulk form was not used.
- **Production Vendor Cost Book, read-only check after the apply:** 27 vendor products / 90 tier rows (was 25 / 80: exactly +2 products and +10 tiers).
  - Exactly one "MIRON Ceres 50 mL + Yuha 48 (jar + lid set)", SKU `HF10685-204+EGA01A1A021-200`, tiers $2.74 / $2.52 / $2.31 / $2.12 / $1.98.
  - Exactly one "MIRON Ceres 100 mL + Yuha 58 (jar + lid set)", SKU `HF10657-204+EGA01A1A022-200`, tiers $3.51 / $3.24 / $2.97 / $2.77 / $2.60.
  - No duplicate Ceres rows. Both now preview as "already correct" (pressing apply again would write nothing).
  - Generic Miron rows (50ml, 100ml tall, 100ml wide, 150ml, 250ml) unchanged — values identical and last updated 2026-07-17.
  - `miron-50ml` is still PENDING and untouched (generic 50ml row still $2.46 / $2.24 / $2.03 / $1.89 / $1.74). `bag-4x6` is still PENDING and untouched. Do not use the BULK form unless both are wanted.
- **Calculator, verified without a browser:** the two production record names resolve to `miron/ceres_50ml` and `miron/ceres_100ml`, and the generic names still resolve to their own profiles. The deployed code, run read-only against the production calibrations at 128 / 250 / 500 / 1,000 / 2,500, gives output identical to the pre-merge validation: correct supplier tier, 1% overage once (130 / 253 / 505 / 1,010 / 2,525), three labels, 34 s application ($0.1889 per jar, provisional), freight PENDING, final landed cost PENDING, known production cost shown (50 mL $3.3033 → $2.3530 per unit; 100 mL $4.1212 → $3.0134 per unit), no selling price.
- **NOT done: on-screen check of the live Cost Calculator.** The agent had no authenticated browser. Owner to open the Cost Calculator, select each Ceres set and confirm the supplier-components table and the freight-pending panel display as described.
- **Still open for these sets:** freight PENDING (supplier carton data); final landed cost PENDING; physical label test-fit of all six labels; application timing provisional; outbound box density provisional; MIRON's definition of its "Pallet/Box Size" field unconfirmed (the values themselves are known supplier data); no selling-price ladder.
- **Print Intake remains PARKED, NOT complete.** Next when it resumes: Patch C.

### Per-item apply on Cost Verification (2026-11-18) — LIVE; the two Ceres updates STILL NOT APPLIED (owner must press the two buttons)
- **Patch:** commit `3267273` "fix(cost-verification): allow applying approved updates individually" — pushed to `main`, deployed by Render, live (the live site serves the new Cost Verification chunk containing "Apply only this update"; login page 200). Three files: `app/components/ApprovedUpdateApplyOne.tsx` (new), `app/routes/app.erp.cost-verification.tsx`, `tests/cost-verification-apply-one-2026-11-18.test.ts` (new, 16 tests). No cost value, registry entry, schema or migration changed.
- **What it does:** every pending row in Approved Cost Updates has its own phrase box and an "Apply only this update" button. It posts that row's key as `onlyKey` to the same owner-only action, so exactly one item is applied. A single-item post with no key is refused ("Nothing was applied") and cannot fall through to a bulk apply. The old form still applies everything and is now labelled "BULK — applies ALL pending rows" / "Apply ALL N pending updates".
- **Verified by test:** applying `miron-ceres-50ml` or `miron-ceres-100ml` alone creates exactly that one record; the generic 50ml Miron row and the 4x6 bag row stay byte-identical; `miron-50ml` and `bag-4x6` stay pending; re-applying an applied key writes nothing (no duplicate); unknown key, missing key, wrong phrase and non-owner are all refused with no write. Full suite 3,771 passed / the 5 known personalization failures / 2 skipped; typecheck 263 (baseline); build passed.
- **Ceres 50 / Ceres 100 approved updates: NOT APPLIED.** The agent had no browser, and the action requires the owner's Shopify admin session. Production read-only check after the deploy (2026-11-18): 25 vendor products, 80 tier rows, zero Ceres rows; generic Miron rows unchanged (last updated 2026-07-17); `miron-50ml` and `bag-4x6` still pending and untouched.
- **Owner steps to finish (about two minutes):** open Cost Verification → Approved Cost Updates. In the row "MIRON Ceres 50 mL + Yuha 48" type `APPLY VERIFIED COSTS` in that row's box and press "Apply only this update"; confirm the green message lists only that item. Repeat in the "MIRON Ceres 100 mL + Yuha 58" row. Do NOT use the dashed BULK form at the bottom. Then open the Cost Calculator and check both sets at 128 / 250 / 500 / 1,000 / 2,500.
- **Still outstanding:** live calculator check of the Ceres sets (not done by the agent); freight PENDING; final landed cost PENDING; physical label test-fit of all six labels; application timing provisional; outbound box density provisional. Print Intake remains PARKED, NOT complete.

### Release status (overnight 2026-11-17)
- **Merged to `main`:** merge commit `10b9274` (parents `04467d2` + `03db7da`; both branch commits `ebb7804` and `03db7da` preserved; non-fast-forward, no conflicts — `main` had not advanced). Diff against prior `main`: 20 files, +836 / −20, MIRON scope only. No schema change, no migration.
- **Pushed to origin:** `04467d2..10b9274`, normal push.
- **Render:** auto-deploy of `10b9274` went live 2026-11-17 (the live site serves the same asset manifest `manifest-076411fe.js` as the local build of that commit, and the live calculator chunk contains the new Ceres panels). The app started; the public login page returns 200. Authenticated ERP pages could NOT be opened by the agent (no browser / owner Shopify session was available), so there is no agent live visual check.
- **Post-merge checks:** focused MIRON / jar / cost-verification tests 226 / 226 passed; fresh production build passed. (Pre-merge full suite: 3,755 passed, the 5 known personalization baseline failures, 2 skipped; typecheck at the 263 baseline.)
- **Approved cost updates `miron-ceres-50ml` and `miron-ceres-100ml`: NOT APPLIED.** Two reasons the agent stopped instead of improvising:
  1. Applying requires an owner-authenticated session in the embedded Shopify admin; the agent had no browser access.
  2. **The Apply button on Cost Verification applies EVERY pending approved update, not only the Ceres pair.** A read-only preview against production (2026-11-17) shows four pending items: `miron-ceres-50ml` (will create), `miron-ceres-100ml` (will create), **`miron-50ml` (will UPDATE the generic "50ml Miron jar + lid" row: $2.46 / $2.24 / $2.03 / $1.89 / $1.74 → $2.47 / $2.26 / $2.06 / $1.93 / $1.77)** and **`bag-4x6` (will set the 4x6 Sticker Bag flat cost to $0.10)**. The server action accepts an `onlyKey` field to apply a single item, but the page has no control that sends it. Pressing the button as it stands would change a generic Miron row and a bag row, which the owner did not authorize.
- **Production Vendor Cost Book (read-only check 2026-11-17):** 25 vendor products, 80 tier rows; five generic Miron rows present and unchanged (last updated 2026-07-17); zero Ceres / Yuha rows; no row matches the Ceres SKUs. The Ceres previews match NO existing row (both are "will create"), so they cannot overwrite a generic Miron record. No production data was written tonight.
- **Consequence:** the Ceres costing code is live, but the two sets are not selectable in the live Cost Calculator until the two approved updates are applied. Live calculator verification of the Ceres sets is therefore still outstanding.
- **Owner decision needed to finish activation (pick one):** (a) approve a small patch adding a per-item "apply only this" control to Cost Verification (sends the existing `onlyKey`), then apply the two Ceres items one at a time; (b) press the existing Apply button and accept that `miron-50ml` and `bag-4x6` are applied too; or (c) authorize the agent to run the app's own `applyApprovedCostUpdates` with `onlyKeys` for the two Ceres keys from a script against production.
- **Unchanged tonight:** freight PENDING, final landed cost PENDING, geometry "PHYSICAL SAMPLE TEST-FIT REQUIRED BEFORE PRODUCTION" for all six labels, application timing provisional, outbound box density provisional, supplier "Pallet/Box Size" values reference-only (MIRON's definition of the field unconfirmed), no selling-price ladder. Print Intake remains PARKED, NOT complete.

### Print Intake — handoff for when it resumes (nothing implemented)
Sequence: C (unmatched files → review, never auto-create a job) → B (routing-rule correction) → E (production print-file record) → D (ticket-folder matching + bulk linking) → A (watcher configuration) → F (RIP result automation) → G (retire the six test cards). Findings to keep: real ProductionJobs must exist before intake can auto-link; the ticket-named subfolder is the approved primary deterministic matching workflow; unmatched files wait for human assignment; the Print Intake agent `-DryRun` is NOT safe / read-only today; watcher activation remains OFF; RasterLink result automation remains OFF.

**PARKED, NOT COMPLETE — Print Intake.** The Print Intake follow-up audit is finished; NO Print Intake patch has been implemented. Outstanding order when it resumes: C (unmatched files go to review, no auto-created job) → B (routing rules) → E (print-file record) → D (ticket-folder matching + bulk linking) → A (watcher configuration) → F (RIP result automation) → G (retire the six test cards). Nothing in this MIRON task touched Print Intake.

### What was added (costing only — no selling price, no Shopify price, no margin, no schema change, no migration)
Two NEW jar products in the one canonical jar cost authority (`app/lib/jar-cost-inputs.server.ts` + `jar-label-geometry.ts` + `jar-active-scope.ts`), which the Cost Calculator and ERP quotes both read through `canonical-calculator.server.ts`:

| | MIRON Ceres 50 mL + Yuha 48 | MIRON Ceres 100 mL + Yuha 58 |
|---|---|---|
| Profile key | `miron/ceres_50ml` | `miron/ceres_100ml` |
| Jar SKU | HF10685-204 | HF10657-204 |
| Lid | Yuha 48 Special, SKU EGA01A1A021-200 | Yuha 58 Special, SKU EGA01A1A022-200 |
| Lid description | Black UREA, violet Phan inlay | Black UREA, violet Phan inlay |
| Jar cost (1–249 / 250–499 / 500–999 / 1,000–2,499 / 2,500+) | $1.90 / $1.72 / $1.55 / $1.44 / $1.34 | $2.46 / $2.23 / $2.02 / $1.90 / $1.79 |
| Lid cost (same tiers) | $0.84 / $0.80 / $0.76 / $0.68 / $0.64 | $1.05 / $1.01 / $0.95 / $0.87 / $0.81 |
| Jar + lid (validation totals) | $2.74 / $2.52 / $2.31 / $2.12 / $1.98 | $3.51 / $3.24 / $2.97 / $2.77 / $2.60 |
| Jar "Pcs/Pack/Bag" (supplier sheet) | 39 | 28 |
| Lid "Pcs/Pack/Bag" (supplier sheet) | not listed / UNKNOWN (stored as null) | not listed / UNKNOWN (stored as null) |
| Supplier sheet "Pallet/Box Size" (as given; MIRON's definition of the field not yet confirmed) | jar 5,616 · lid 396 | jar 3,584 · lid 207 |
| Body wrap — CUT size | 166.5 × 25.3 mm | 198 × 31 mm |
| Lid top circle — CUT diameter | 45 mm | 50.8 mm |
| Lid side band — CUT size | 165 × 11 mm | 198 × 10 mm |

- Supplier prices are BEFORE labels, inbound freight and tax. Jar and lid are stored as separate components (`MIRON_SET_COMPONENTS`); the set cost is their sum.
- **These are distinct products from the existing generic "Miron 50ml / 100ml / 100ml tall" profiles** (jar + normal SAN lid; different cost, lid and label geometry; no supplier SKU on record). Nothing on those profiles changed. A record is a Ceres set only when its name says "Ceres".
- **Label geometry is PRELIMINARY — PHYSICAL SAMPLE TEST-FIT REQUIRED BEFORE PRODUCTION.** Millimetres are the source of truth (`MIRON_CERES_LABEL_CUT_MM`). The engine stores label / art size and derives the cutline as art − 0.125 in, so the art size is cut + 0.125 in (the one GSO bleed, added once) and the derived cutline equals the owner's cut size. Not in `JAR_OWNER_CONFIRMED_GEOMETRY`; every quote shows "owner confirmation pending" and the test-fit note.
- **1% planned jar overage applies** (existing owner rule, once): jar + lid, label media, ink and freight price at the planned quantity (500 → 505); application labor and packout stay on the finished quantity.
- **Supplier tier follows the quantity actually purchased** (finished + 1%), which is the existing behaviour for every Miron jar: 246 finished → 249 → under-250 price; 247 finished → 250 → 250 price.
- **Application labor:** existing per-label model at $20/hr on finished jars — body wrap 12 s + lid top 10 s + lid side band 12 s = 34 s = $0.1889 per jar. **PROVISIONAL — NOT PHYSICALLY TIMED ON CERES SAMPLE** (owner-approved for preliminary costing 2026-11-17; these are the existing 50ml / 100ml timings and do not block the calculator).
- **Outbound box density:** 100 finished jars per GSO outbound box. **PROVISIONAL — NOT VERIFIED ON CERES PACKOUT** (owner-approved for preliminary costing 2026-11-17). This is not supplier carton data.
- **Supplier "Pallet/Box Size" values (5,616 / 396 / 3,584 / 207) are REFERENCE ONLY.** Their source is known: they are the values in the supplier price sheet's "Pallet/Box Size" field (a separate field from "Pcs/Pack/Bag"). What is unconfirmed is how MIRON defines that field for each component — pieces per pallet, per master carton, per box, or something that varies by product — so the supplier's field name is kept as-is, it is not converted into a freight unit, and nothing reads the values for cost or freight. The $315-per-pallet method is NOT used for these sets.
- **Status:** code merged and deployed (`10b9274`); Vendor Cost Book activation pending (see Release status above). Not production-verified: geometry, application timing, box density and freight are all preliminary or pending as stated here.
- **Inbound freight is PENDING, never $0.** The freight line is unknown (null); the calculator shows "Known production cost (excludes inbound freight)", "Inbound freight: FREIGHT PENDING SUPPLIER PACK DATA" and "Final landed cost: PENDING", publishes no landed unit cost and generates no selling price. Freight / landed cost is not final until the supplier freight data below is confirmed.
- **Tax:** supplier purchase tax is not modelled anywhere in ERP product costing; none was added.
- **Approved cost updates NOT YET APPLIED (owner decision 2026-11-17):** `miron-ceres-50ml` / `miron-ceres-100ml` are to be applied to the production Vendor Cost Book only after branch verification, merge, deploy and live calculator verification. Until then the sets are not selectable in the live calculator.
- **Vendor Cost Book record:** the two sets appear in the Cost Calculator once the owner applies `miron-ceres-50ml` / `miron-ceres-100ml` on Cost Verification → approved cost updates (creates one record per set; never matches a generic Miron row). No production data was written by this task.
- Tests: `tests/miron-ceres-costing-2026-11-17.test.ts` (+ a rendered calculator test in `tests/miron-50ml-quoting-readiness-2026-10-29.test.ts`, Q3).

### Still needed from the owner / supplier for these two sets
1. Carton dimensions (jar and lid).
2. Packed carton weights.
3. Lid pieces per pack / carton (Yuha 48 and Yuha 58), if a separate pack value exists — "Pcs/Pack/Bag" is not listed for the lids.
4. MIRON's confirmation of what its "Pallet/Box Size" field (5,616 / 396 / 3,584 / 207) specifically means for each of the four SKUs.
5. Physical label test-fit of all six label sizes, then owner approval as production dielines.
6. Application timing on a Ceres jar — the 12 / 10 / 12 s used are the owner's existing 50ml / 100ml per-size timings, not timed on a Ceres jar.
7. Outbound box density — 100 finished jars per box is the existing 50ml / 100ml figure, not measured on a Ceres jar.
8. Customer selling price ladder — none exists for the Ceres sets (costing only).

## CURRENT STATE — 2026-11-15 overnight stabilization (READ THIS FIRST; supersedes older blocks below where they disagree)

**Repo / release.** `C:\Users\golde\GSO-ERP-WORKSPACE\wholesale-lite-mvp-release-20261017`, branch `main`, Render auto-deploys `main`. Live `main` before this work: `bc418f1`. This work: branch `overnight/erp-stabilization-2026-11-15`, merged to `main` as "release(erp): overnight stabilization 2026-11-15" (current SHA: `git log -1 --first-parent main`). No schema change, no migration, no env change. Never run `npm run dev` or `shopify app deploy` against the live app; `shopify.app.preview.toml` is local / untracked and must never be staged.

**Test baselines.** Full suite: exactly 5 known failures, all personalization (missing `shopify-theme/templates/product.configurator-pilot.json`). Typecheck: 263 errors (pre-existing; a new error in a changed file must be fixed even if the total is unchanged). Tests regenerate `docs/generated/*` — restore with `git checkout -- docs/generated` before committing. On this Windows machine a branch switch rewrites files with CRLF and breaks multi-line source-pin tests; restore LF first.

### Simple Mode (deployed `b69139a`, 2026-11-14) — owner has NOT yet visually reviewed it
- Role-aware navigation (`app/lib/simple-nav.ts`), Home, six-stage Production Board (NEW / PREPRESS / PRODUCTION / FINISH / QC / READY / DONE) with an attention strip (ON HOLD / REPRINT NEEDED / OVERDUE), a Job Workspace (ARTWORK / PRINT / FINISH / QC / PACK / FULFILL), New Job, and the owner's Advanced Production view.
- **Server authorization (hardened `d167d9b`, tightened 2026-11-15):** every production page and action needs a production role. Sales keeps exactly one production action (create a job from a paid quote) and is never sent into Production. Unassigned accounts hold nothing. The role table is `PRODUCTION_INTENT_ROLES` in `app/lib/production-role-access.ts`; **an action that is not listed there is refused for every role (default DENY)** — add a new action to the table when it is reviewed. Print Logs, RIP Imports and Incoming Print Files now also require a production role on the server.
- **LATE / OVERDUE:** a due date is a calendar date; a job is late only when that date is before today in the business timezone `America/Los_Angeles` (`app/lib/business-date.ts`). Same answer on the board, job page, Home, Advanced view and calendar. New Job stores a picked date at noon UTC.
- Live PASS (owner, 2026-11-12..14): QC PASS, reprint reset, fresh QC after reprint, shipment persistence, pickup persistence, Completed gate positive and negative. Do not repeat those live tests.

### Cost Calculator — live-verified benchmarks (pinned in `tests/live-benchmark-lock-2026-11-15.test.ts`; never change the expected numbers without owner approval)
| Job | True cost | Price | Unit | Margin |
|---|---|---|---|---|
| Split Bag, 3,800, 30 designs, front + back, Poseidon Matte, Roland, white 0, gloss 1, coverage **85%** | $4,164.21 | $8,165.12 | $2.15 | 49% |
| Same job, gloss coverage **blank (= 90%)** | $4,233.32 | $8,300.62 | $2.18 | 49% (profit $4,067.31) |
| QP / P Bag (14x16), 100 **front only** | $303.71 ($3.0371 each) | $573.03 | $5.73 | 47% (profit $269.32) |
| QP / P Bag (14x16), 100 **front + back** | $482.24 ($4.8224 each) | $909.88 | $9.10 | 47% (profit $427.64) |

- **Gloss coverage:** in the Cost Calculator a blank coverage with gloss layers > 0 means **90%** (`app/lib/gloss-coverage.ts`, deployed `cddbf5d`). The deeper ink engine still has a 50% fallback for other internal callers; it is not reached from the calculator. Do not restore the hidden 50%.
- **QP / P Bag (14x16) is ONE product** (aliases: QP, QP Bag, Quarter Pound Bag, P Bag, Pound Bag, 14x16, 14x16 / Pound Bag, large sticker bag). Canonical family `pound-bags` (UI: `pfamily=sticker-bags&ppoundbag=1`).
  - Geometry: bag 14.39 x 16.39 in; sticker / art 14.05 x 16.00 in, same front and back.
  - Blank: the "14x16 Blank Bag" Vendor Cost Book record (`preset:pound-bag`), currently **$1.00**; no record = the job blocks, never a guessed cost.
  - MOQ **4**.
  - Application labor at $20/hr by completed-bag throughput: front only / back only **50 bags/hr = $0.40 per bag**; front + back **30 bags/hr = $0.6666667 per bag as ONE operation** (never two $0.40 operations, never per label).
  - Price: its **own dedicated ladder** (`app/lib/pound-bag-pricing.ts`) — margin anchors 4 = 55%, 16 = 53%, 50 = 50%, 100 = 47%, 256 = 44%, 500 = 42%, 1000+ = 40%; **linear between anchors (specific to this product)**; $75 minimum gross profit per job; 40% global floor; one curve for every side option. Never the Standard 4x5 ladder or its market targets.
  - **Spoilage / planned overage: 0% — OPEN OWNER DECISION. Do not invent an allowance.**
- Standard 4x5 (500 front + back = $264.22 cost / $750.00) and Split Bag pricing are unchanged and pinned.

### Operational QA (code level, 2026-11-15)
- **Actual cost / variance — PASS.** The quote cost snapshot on the job items is never written after job creation; `quotedTrueCost` is written once; actual cost lives in separate `actual*` fields; variance = actual − quoted (percent is null with no estimate, never 0%); only the owner or a financially authorized manager can save, finalize or reopen; finalization records who / when (now the verified Shopify staff user, not "offline session"); reopen needs the phrase `OWNER COST REOPEN` + a reason and keeps the prior figures in history. Tests: `tests/operational-qa-actual-cost-redaction-2026-11-15.test.ts`.
- **Purchase requests — PASS after fixes.** Staff create requests (requester captured); only the owner / authorized manager approves. Any status change other than draft ↔ requested now needs approval (a forged "partially received" used to skip it); the first approver is captured on every path and never overwritten; received / cancelled requests are not re-opened by the order buttons; nothing orders from a vendor. Tests: `tests/purchase-request-approval-2026-11-15.test.ts`.
- **Financial redaction — PASS after fixes** for production payloads (board, job page, work order, proof, calendar) and purchasing. Fixed: margin % in Quotes error messages to non-owners; ink / machine rates in imported print-log usage notes.
- **Inventory: automatic reservation and automatic consumption are OFF** (the reservation helpers have no caller). The only per-job stock change is the manual "Deduct from material stock" option; a double-submitted entry is now recorded and deducted once.

### Open owner decisions (do not decide these in code)
1. QP / P Bag spoilage / planned overage allowance (currently 0%).
2. Automatic inventory reservation: the scheduling event that reserves, the source of the expected quantity, and how it reconciles with the manual deduction (must never double-deduct).
3. **Stock units:** the Materials page treats "Stock on hand" as purchase units (e.g. rolls) while a job's manual deduction subtracts the usage quantity in base units (e.g. sqft) from the same number. Decide the one unit stock is kept in before relying on deductions for roll media.
4. **Quotes page access:** the Quotes loader has no role check, so a Print Operator, Bagger or unassigned account that opens `/app/quotes` directly receives quotes with selling prices and customer contacts (cost and margin are redacted; the menu does not link it). Decide whether Quotes should be limited to owner / manager / sales.
5. **Leads to Review for Sales:** the lead queue is financial-access only on the server, so the link and tiles were hidden from Sales and unauthorized managers. Decide whether Sales should get a (redacted) lead queue.
6. Purchase receiving: any assigned role (including Sales and Bagger) can receive an ordered request into stock. Confirm or narrow.
7. Material use on a cost-finalized or completed job is still allowed (stored totals do not change, but the usage rows do). Confirm or block.
8. Sales proof authority: unchanged — proof actions need owner / manager / print operator.
9. Carried over: 3oz / 4oz tamper-band seconds, 50ml geometry samples, banner finishing inputs, Mimaki white calibration, Split Bag packout / freight.

## Overnight finalization (2026-11-12, branch `overnight/final-operational-readiness-2026-11-11`)

See docs/GSO_ERP_OVERNIGHT_READINESS_2026-11-12.md. Server-side financial redaction for Purchase Requests / Reorder Report; PO export, Vendors, Machines, Shopify Links, Configurator Jar Mapping and Admin Settings gated to owner / authorized manager; manual printer selection = owner + authorized print operator only (managers not by default); Print Intake review needs manageIntake; owner-only Staff Access & Launch Readiness page; calibration review needs an owner-set minimum job count (GSO_CALIBRATION_REVIEW_MIN_SAMPLES) and never auto-changes; customer-notification foundation never sends; STAGED (not applied) additive migration 20261112090000_add_operational_records (reservations, structured QC / reprint / shipment / waste, purchasing approver, rush, promised date, variance, notification preferences).

## Final operational readiness closeout (2026-11-11, branch `hotfix/mimaki-white-owner-rules-2026-11-11`, from live `387f8d8`)

Commits: `ac6a4fa` jar production geometry · `bef793d` staff roles + financial gates · `3af002f` production fulfillment / accountability · `f50c4fd` atomic inventory + purchasing approval · `fb62d85` storefront hold / deposits / quote snapshots. No schema change in any of them; nothing deployed.

**Built (no migration):**
- **Roles** (`staff-roles.server.ts`): identity = verified Shopify staff user ID; `GSO_STAFF_ROLES="<id>:manager|sales|print_operator|bagger,..."`; `GSO_MANAGER_AUTHORIZED_USER_IDS` = managers the owner authorizes for financials / purchasing approval / exception pricing. Owner (77055393857 via `GSO_OWNER_SHOPIFY_USER_IDS`) keeps everything; unassigned staff get nothing.
- **Financial gates**: 19 cost/pricing pages (loader + action) and production financials are owner / authorized-manager only, fail closed. Wholesale-discount creation and cart-transform activation are owner only.
- **Production**: Completed only after Shipped / Picked Up; Shipped / Picked Up only via a shipment record (carrier, tracking, packages, ship date, entered actual cost) or pickup record (time, who), both QC-PASS gated; owner reprint categories validated server-side; QC / reprint / shipment need the role permission; manual printer choice needs selectPrinter.
- **Inventory / purchasing**: atomic, never-negative, replay-safe stock movements (deduction, reversal, adjustment, receipt); staff create PRs, owner / authorized manager orders, re-prices or cancels; nothing auto-orders.
- **Storefront / quotes**: raw-variant hold fails closed (503 + Shopify retry, never a job); deposit 50% standard, other % owner only (1-99%); quote snapshots locked from deposit_paid onward; DTP quoting never uses $85.

**Employee rollout — exact setup steps (owner):**
1. Create a separate Shopify staff account for each employee (Settings → Users), with access to the GSO app.
2. Have each employee open the ERP once; any owner-only page they hit shows "Your Shopify staff user ID is …". Collect the IDs.
3. On Render set `GSO_STAFF_ROLES` (e.g. `123:print_operator,456:bagger,789:sales,321:manager`) and, only for managers who should see financials / approve purchasing, `GSO_MANAGER_AUTHORIZED_USER_IDS`.
4. Keep `GSO_OWNER_SHOPIFY_USER_IDS` = owner IDs; make sure `GSO_OWNER_ENFORCEMENT` is NOT `temporary_all_staff` before employees log in (that switch makes everyone owner).
5. Remaining redaction before Sales uses Quotes/Purchase Requests broadly: the Purchase Requests page still shows material unit costs to any assigned role; Quotes already redact cost for non-owners.

**Owner decisions recorded / not built (TBD or needs a migration):**
- 3oz / 4oz tamper band: band size recorded, but the owner jar standard ($20/hr, min 100 jars/hr) is a per-jar figure and the canonical engine uses per-size per-label seconds from the owner's label list, which has no 3oz/4oz lid-side zone → the BAND stays blocked (`MISSING_APPLICATION_STANDARD`); Side / Lid on 3oz / 4oz quote normally. Needed: owner-measured seconds per band application on 3oz and 4oz.
- 50ml geometry: pending owner samples (warning stays).
- Banner finishing quote-only: needs hem seconds/ft + hem tape $/ft; seconds per grommet + grommet $ each; pole pocket seconds/ft + material; tube cost + banners per tube; confirmation double-sided is supported + its second-pass cost.
- Mimaki White calibration pending (no additional safe history: C:\MijCtrl logs ~1 day, no job/coverage data; Profile.db encrypted). Mimaki CMYK profile identity: Option C unchanged.
- Needs a schema migration (stage via prisma/migrations-pending): inventory reservations (reserve at scheduling / consume at completion), piece-level good / waste quantities, structured QC / reprint tables, shipment columns, purchasing approver fields, quote rush flag / requested due date, stored cost variance, notification preferences, promised-date / machine assignment.
- Rush pricing rate/rules not approved (job priority "rush" exists; no fee). Calibration variance: calibration page recommendations use the 10% tolerance; no automatic owner alert or sample-size rule yet. Dashboard: now owner-gated, not configurable. Notifications / email / SMS: no provider; outbox forbids customer sends. QuickBooks: not connected; CSV exports only (purchase, actual-cost, cost-verification, shopify-cost-audit).
- Manual Shopify: deactivate the automatic "Wholesale Pricing" discount (Discounts → Wholesale Pricing → Deactivate); remove / hide raw Stock Bag variants and native Add to Cart / Quick Add on configurator-only templates; never activate the cart transform.

## Owner-rule correction (2026-11-11, branch `hotfix/mimaki-white-owner-rules-2026-11-11` — supersedes every older Mimaki/routing statement below)

- **Capabilities:** Mimaki UCJV300 = CMYK + White (gloss NOT operational). Roland LG-640 = CMYK + White + Gloss. GLOSS is the only thing that forces the Roland. Mimaki + gloss = `MIMAKI_GLOSS_UNSUPPORTED`.
- **AUTO (no gloss):** less busy press among the compatible AND cost-calibrated presses (`machine-load-balancing.ts`). Load = open Production items in proof_approved / ready_to_print / printing / reprint_needed, attributed to a press only by an explicit machineSummary; metric 1 = summed saved canonical machine minutes, metric 2 = open item count. Any unattributed item, missing snapshot or tie = `AUTO_MACHINE_LOAD_UNAVAILABLE` → the operator chooses. Never cheapest-first, never first-in-list, never random. Quote, Print Intake, dispatch and manual jobs share the selector; a converted quote's costed press becomes the item's machineSummary.
- **Costing vs routing:** Mimaki White has its own pending identity (`PENDING_CALIBRATION_IDENTITIES["mimaki-white"]`); no row is seeded, so a Mimaki White job blocks `MIMAKI_WHITE_CALIBRATION_REQUIRED` and Roland white mL/sqft or minutes are never substituted. True cost is machine-specific; snapshots keep the press actually costed.
- **Fixed machine overhead** is per PHYSICAL PRINT RUN: `computeOccupancyMinutes({ includeFixedMinutes })` — specialty channels printed in the same run never add a second fixed overhead. All four active calibrations are still `variable_only`, so no cost changed.
- **Mimaki White — calibration EVIDENCE only (owner signoff 2026-11-11: do NOT activate or seed any rate from it):** read-only RasterLink log audit (C:\ProgramData\Mimaki\unitLogServer RL_Log_DB, 30-day retention, 2026-10-12 → 11-10; NAS rasterlink CSVs; MDC job XML). 14 completed CMYK+White composite runs; 4 usable for ink (31.83 layout sqft, one label family, Generic PVC Matte v3.5 600x1200 32-pass). Raw White = 1.356 mL/layout sqft weighted (median 1.317, P25 0.874, P75 1.856, min 0.739, max 2.276). This is White mL / TOTAL layout sqft with no coverage or layer data, so it is NOT a normalized 100%-coverage calibration. Timing ≈ 3.24 min/layout sqft (5 runs, narrow band) vs ≈ 1.26 CMYK-only. Mimaki + White stays operationally supported; costing blocks `MIMAKI_WHITE_CALIBRATION_REQUIRED` until an owner-approved calibration exists; Roland White is never a fallback; explicit Roland quotes White on Roland's own calibration.
- **Future Mimaki White evidence (no schema change):** `mimaki-white-evidence.server.ts` joins a PrintLogEntry (sqft, whiteInkMl, printMinutes, mediaName, job identity, rawRow._gso resolution/pass/quality/output W×L/white1+2 mL when the RasterLink converter supplies them) with the linked ERP item's quote snapshot (operator White coverage % and layers) and lists every missing field; only complete records are calibration-usable. Still missing from RasterLink today: layout dimensions, resolution, pass config (converter columns), and any measured coverage — coverage/layers exist only as the quote's operator estimate.
- **Mimaki CMYK identity/provenance:** the seeded row stays exactly as measured (PVC Gloss / Mimaki Vision Vinyl, 2026-08-18). Production now runs Generic PVC Matte v3.5; recent usage is at/below the 1.89 / 1.444 reference, so numbers are unchanged. `CALIBRATION_PROVENANCE` discloses the unmeasured-profile application on every Mimaki CMYK quote (status APPLIED_TO_UNMEASURED_PROFILE_PENDING_OWNER_CONFIRMATION). `OWNER_CONFIRMED_PROFILE_ALIASES` is empty; `calibrationKeyForObservedProfile` fails closed on any other profile. OWNER DECISION 2026-11-11 = OPTION C: NO alias yet — the row is not renamed, its numbers are not changed, and the provenance warning / pending status stays on every Mimaki CMYK quote. The owner expects substantial real Mimaki production data to exist; reviewing it (and recalibrating if warranted) is a future evidence task. No alias until the owner approves one.
- **Owner job-level material $/sqft override:** `material-override.server.ts` — owner-only (verified session identity), explicit value (0 < x ≤ 50) and ≥ 8-char reason, one canonical material per job (labels, bags, jar label media; banners refused), roll width from the approved roll or the Material Center record (never invented). Applied server-side after material verification in BOTH loader and save; the result and UI say OVERRIDE; the saved snapshot stores value, reason, owner user ID, time and scope. Nothing is written to Material Center, VendorProduct or standards; it never becomes a default.
- **Primer (OWNER DECISION 2026-11-11, supersedes the earlier "primer forces Roland" rule):** GSO does not run Primer on the Mimaki OR the Roland. A requested Primer is never routed to either press, never priced and never silently dropped — Print Intake reviews it with `PRIMER_NOT_CONFIGURED` (`print-intake-routing.server.ts`, checked before every other routing rule, so an explicit press, filename tag or load data cannot route it). Primer is no longer a gloss token; Gloss alone forces the Roland. Historical RIP/VersaWorks log parsing that buckets primer mL with gloss/clear and the Machines ink-slot "Primer" label are left as historical/config data.
- **Roland ink calibration unchanged.** Calibration monitoring target (future): flag owner review at ~10% sustained variance; never auto-overwrite.
- **Split Bag (OWNER CORRECTION 2026-11-11 — supersedes every "2 labels per side / 4 double-sided" statement below):** a Split Bag is a Sticker Bag BLANK / bag type, not a multi-label product. ONE physical bag, $0.25 blank, MOQ 64 (`SPLIT_BAG_BELOW_MOQ`). Labels follow the normal Sticker Bag rule: front only or back only = 1 label, front + back = 2 labels (never 4); cutting, weeding, media and application scale with those labels; owner 4x5 artboard and 3.79 x 4.81 in cutline. Costing runs on the same bag adapter as the 4x5 Sticker Bag (`bagLabelPositionsPerSide` = 1 for every bag product), so a Split Bag job costs exactly a Sticker Bag job of the same sides except the blank line ($0.25 vs $0.11). UI: Cost Calculator -> Sticker Bags -> "Blank / bag type" -> Split Bag (no longer a separate top-level category); it still posts `psplitbag=1` and keeps the internal canonical family key `split-bags` purely as the quote/product identity ("Split Bag", spec `split-bag`). Selling price stays PROVISIONAL (owner job-level price): the 4x5 Sticker Bag curve is not inherited, because it was approved for the $0.11 blank and no owner rule says it carries the $0.25 blank. Packout (carton count) and inbound freight remain owner-TBD. Historical saved quotes keep their saved snapshots.
- **Storefront raw-variant bypass:** a paid order with a RAW variant of an active ConfiguratorProduct (matched by Shopify product/variant ID) is held for owner review (`shopify_order_configurator_bypass`) and never becomes a production job. Full prevention still needs Shopify-side action (see closeout).
- **Target permission contract (not built):** Owners = everything. Sales = customer selling price and quote/order customer totals only (no true cost, profit, margin, internal floors) unless promoted. Production = no revenue / cost / profit / margin / floors / owner pricing controls (server-redacted today). Requires separate Shopify staff logins per person before employees use the ERP.

## Jar label geometry (OWNER CONFIRMATION 2026-11-11)

- OWNER_CONFIRMED LABEL / ART sizes for Miron AND Chiron (Chiron = same geometry as the equivalent Miron size): 100ml Tall side 6.3 x 3.15 / lid 1.75 / tamper 6.3 x 0.5; 100ml Wide side 6.6 x 2.6 / lid 1.9 / tamper 6.6 x 0.5; 150ml side 7.125 x 3.125 / lid 2.0 / tamper 7.125 x 0.6 (`JAR_OWNER_CONFIRMED_GEOMETRY`, `jarGeometryAuthorityFor`). The calculator and Product Setup show STANDARD PRODUCTION SPEC (green) with no "PHYSICAL DIMENSIONS NEED OWNER CONFIRMATION" warning for these sizes.
- The confirmed values already were the JAR_LABEL_GEOMETRY cost table, so label media, ink, cutting, weeding and application costs are unchanged. The RecipeLabelZone reference values for these sizes (6.125 / 6.43 side, 1.875 lid, 0.5 tamper on 150ml) are superseded and no longer reported as conflicts; they never priced anything.
- ALSO OWNER-CONFIRMED (2026-11-11) — LABEL / ART sizes: 4oz side 7.125 x 2.125 / lid 2.16 / band 7.125 x 0.5; 3oz side 7.06 x 1.7 / lid 2.0 / band 7.06 x 0.5; 250ml side 9.375 x 2.875 / lid 2.02 / band 9.375 x 0.5 (these replace the Patch 2A presets 4oz 7.125 x 1.4 / 2.1, 3oz 6.9 x 1.4 / 2.1, 250ml 9.4 x 2.9 / 2.1 / 0.6 band). Small geometry-only true-cost change (200 jars, side only: 4oz +$0.034/jar, 3oz +$0.012/jar, 250ml -$0.001/jar); blank, setup and application unchanged. The 3oz / 4oz band geometry is recorded, but the band still blocks on those sizes because no owner application timing exists for it.
- LABEL / ART SIZE vs CUTLINE (owner clarification 2026-11-11): every confirmed dimension is the LABEL / ART size. CUTLINE = label - 0.125 in per dimension (lid: diameter - 0.125), derived by the GSO rule (`gso-cutline.ts`, `jarCutlineFor`); the art size is never overwritten. Art size drives artwork setup, nesting / media, ink area and the application spec; the cutline drives cut-path length. Example 4oz: art side 7.125 x 2.125 -> cut 7.000 x 2.000; lid 2.16 -> 2.035; band 7.125 x 0.5 -> 7.000 x 0.375. The calculator shows both lines; quote snapshots store `productSpec.standard` (art) and `productSpec.cutline` separately; spec pieces carry `cutWidthIn / cutHeightIn / cutDiameterIn`. Audit: the jar engine already derived every cutline from the art size (side, band and lid) — no place confused the two.
- Still pending owner confirmation: Miron 50ml only. Historical quote snapshots keep their stored authority text and cost.

## Chiron selling-price authority (OWNER DECISION 2026-11-11)

- Chiron jars use the SAME customer selling-price ladder as the equivalent Miron jar: Chiron 100ml Tall -> Miron 100ml Tall, Chiron 100ml Wide -> Miron 100ml Wide, Chiron 150ml -> Miron 150ml (the 16D table shares one 100ml ladder for both body styles). Holographic +20% and 0X-8X specialty adders carry over identically. Implemented in `resolveJarOwnerLadder` (`CHIRON_EQUIVALENT_MIRON_SIZE`, jar-commercial-pricing.ts); the calculator loader and save path both use it, and the pricing authority reports `owner_jar_ladder` with "Chiron selling price inherited from the equivalent Miron ladder".
- SELLING PRICE ONLY: Chiron TRUE cost stays on its own flat blank authority (`CHIRON_SET_COST` $1.80 / $1.80 / $1.90); margin = Chiron true cost vs the inherited price. Unknown Chiron sizes (50ml, 250ml, ...) still block. The approved ladder is per size — label configuration (Side / Side + Lid) changes true cost, not the ladder price, exactly as for Miron.
- JAR LADDER AUTHORITY (owner decision, previously approved; implemented 2026-11-11): for an approved fixed jar ladder (Miron, standard 3oz/4oz, and Chiron via the inherited Miron ladder) the OWNER-APPROVED LADDER PRICE IS THE CUSTOMER PRICE. The generic family margin floor (Miron 45% / Chiron 40%) and the provisional job minimums never raise it (`computeCommercialPrice` ladder mode has the ladder as its only contender; the quantity-break envelope never floor-holds a ladder row — it can only cap a total at the next break). Precedence: (1) owner per-tier margin edit (owner-only Advanced Pricing Controls) -> (2) approved jar ladder -> (3) no ladder (below 50, 5,000+, unapproved size/product): quantity-band curve + floors, PROVISIONAL / pricing authority required. True cost, profit and realized margin are each brand's own; a realized margin below the generic target shows an owner-only informational warning ("Realized margin is below the generic target, but the owner-approved fixed jar ladder controls the customer price.") and never blocks or raises. Result: Chiron and Miron of the same size/tier now have the EXACT same customer price (e.g. 100ml tall x1000 = $3.50 for both; realized margin Miron 26.1% vs Chiron 34.6%). NOTE for the owner: at the ladder, Miron realizes ~21-28% on 100ml and ~37-41% on 150ml (below the 45% generic target) — informational only, per this decision.
- Historical quote snapshots are never re-priced.

## Predeploy owner decisions (2026-11-11, follow-up to `b8a3711`)

- **Auto routing (accepted as built):** non-Gloss work may Auto-select a compatible, calibrated press only when reliable load evidence clearly shows one less busy (preferred metric: estimated machine minutes remaining). Missing / incomplete / tied load = `AUTO_MACHINE_LOAD_UNAVAILABLE`, operator chooses. No Mimaki default. Gloss = Roland. Primer = `PRIMER_NOT_CONFIGURED`.
- **Who may select a machine (requirement, NOT built):** manual compatible machine selection should eventually be limited to Owners and Authorized Print Operators, not every employee. The app has no staff-role table (Shopify sessions are offline; the only verified identity is the session-token staff user ID used by `owner-authorization.server.ts`), so no Print Operator role was invented in the hotfix. Current behavior preserved: the owner-gated cost calculator, and the Production / Print Intake printer choices available to Shopify-authenticated admins of the shop. Build in the employee-role phase.
- **White / Gloss coverage (workflow, NOT automated):** until automated coverage is reliable, White coverage % and Gloss coverage % are entered/confirmed by Art/Prepress. No speculative automated coverage. Without a role system this is a documented workflow, not a permission.
- **Mimaki White:** operationally supported; no approved calibration = `MIMAKI_WHITE_CALIBRATION_REQUIRED`. Do not seed one; 1.36 / 1.86 are raw layout-basis evidence, never normalized 100%-coverage values; Roland values never substitute. The owner expects more historical evidence; controlled calibration printing is approved LATER only if that evidence remains insufficient. No destructive or production-changing inspection.
- **Material override:** owner-only job-level material $/sqft override stays as built; both owners may use it through the authenticated owner account; reason is free text only (no standardized dropdown).

### Confirmed future requirements (recorded, NOT built in this hotfix)

- A. Banner finishing — eventually auto-price hemming, grommets, pole pockets, double-sided from verified material/labor standards.
- B. Reprint reasons — machine error; operator error; artwork/prepress error; customer change/error; material defect; color/quality issue; shipping damage; other.
- C. Waste — record actual waste/spoilage on EVERY job.
- D. QC — authorized: print operators and baggers.
- E. Completion — a production job becomes Completed only AFTER shipment or customer pickup.
- F. Shipping data — carrier, actual shipping cost, tracking number, package count, ship date.
- G. Inventory priority — 1 blank bags, 2 printing media rolls, 3 jars/lids, 4 inks, 5 Split Bags, 6 shipping boxes, 7 banner material.
- H. Inventory accounting — reserve expected inventory at production scheduling; consume actual inventory at production completion.
- I. Low stock — initially manual minimum safety levels; later usage + vendor lead time reorder points.
- J. Purchasing — staff may create purchase requests; owner/authorized management approves purchasing.
- K. Sales permissions — may see customer price and quote/order totals; may NOT see true cost, profit, margin or internal floor.
- L. Production permissions — operational job information only; no internal financials.
- M. Manager role — approved for the future.
- N. Quote authority — Sales may send ordinary quotes fully within approved rules; below-floor / override / exception pricing needs authorized approval.
- O. Sales discounts — no discretionary Sales discount authority for now.
- P. Credit terms — no Net terms currently.
- Q. Deposits — standard allowed deposit 50%.
- R. Scheduling — future ERP calculates promised completion dates from workload/capacity.
- S. Rush jobs — rush pricing/workflow required, but RATE/RULES NOT APPROVED; no surcharge may be invented.
- T. Actual vs estimated — completed jobs eventually show quoted true cost, actual true cost, dollar variance and percentage variance.
- U. Calibration monitoring — 10% sustained variance creates an owner review alert; calibration is never modified automatically.
- V. Dashboard — all major operating metrics, with user-configurable selection/layout.
- W. Notifications — configurable alert preferences, not hardcoded mandatory alerts.
- X. Accounting — future QuickBooks integration.
- Y. Customer communication — future status notifications by BOTH email and SMS (proof ready, payment required, in production, ready for pickup, shipped).
- Z. AI Sales Agents — ERP/Shopify-connected Sales/Marketing agents remain an approved major priority after operational core stabilization.

### Intentionally TBD (do NOT invent)

- Split Bag carton packout and inbound freight (owner will provide real shipment information).
- Rush surcharge, lead-time rules and qualification criteria.
- Banner finishing labor/material rates.
- Mimaki White active calibration.
- Mimaki CMYK profile alias.

## Recovery & Completion Audit (UPDATED 2026-11-11 — supersedes the blocks below where they disagree)

- Repo: `C:\Users\golde\GSO-ERP-WORKSPACE\wholesale-lite-mvp-release-20261017`, branch `release/50ml-miron-quoting-2026-10-29`, HEAD `bc4f2ca` (= origin; 1 ahead / 0 behind `origin/main` `2dfa5f8`). Working tree was CLEAN at session start — no shutdown leftovers; no Split Bag work existed anywhere. 2026-11-11 changes are UNCOMMITTED in the working tree (not pushed, not merged, not deployed).
- PRODUCTION (`main`) still lacks `bc4f2ca`: the Clear Material error ("does not map to a verified canonical roll") and the old 50ml Miron ladder ($2.46/$2.24/$2.03/$1.89/$1.74) are live until this branch deploys.
- CLEAR MATERIAL: fixed by the existing structured resolver `material-calculator-readiness.server.ts` (Material Center rate by id; matte/gloss/holographic keep approved roll rates). Record must be active + useInRecipes + Labels family + $/sqft (or sq in) cost not under review + vendor + roll width. 1x1 / 0.875 cutline / 5,000 / 90% white: Mimaki = BLOCKED (MIMAKI_SPECIALTY_UNSUPPORTED, white never removed); Auto/Roland = READY TO QUOTE (test-pinned: `tests/clear-material-white-roland-2026-11-11.test.ts`). White coverage is a real input (ink only; press time is full layout per layer). Current white/gloss calibration = owner plate test 2026-08-18 (white 6.00 mL / inkable sqft / layer, 1.71 min/sqft; gloss 4.18 mL, 0.91 min/sqft) — the July 1.90/2.83 log medians and 75/110 sqft/hr are superseded.
- SPLIT BAG (owner decision 2026-11-11): canonical family `split-bags` (UI: pfamily=sticker-bags + psplitbag=1; selector "Split Bag"). ONE $0.25 blank (`SPLIT_BAG_BLANK_UNIT_COST`); [SUPERSEDED by the owner correction at the top: ONE label per printed side, never 2/4] 2 standard 4x5 labels per printed side (single = 2 labels / 2 cuts+weeds / 2 application events, double = 4); each position uses the owner 4x5 artboard + owner 3.79 x 4.81 cutline; selected label media; 10 s/label at $20/hr; canonical routing/white/gloss/waste/setup. Selling price PROVISIONAL (owner job-level price; 4x5 curve never applied). NOT decided (none invented): MOQ, box count (PACKOUT_NOT_MODELED), freight, selling ladder.
- SAFETY FIXES 2026-11-11: Polaris TextField forms posted blanks (Production "Save job details" wiped job fields; Wholesale settings save zeroed fallback discount / minimum subtotal; reorder report; print-log settings) -> `app/components/FormTextField.tsx`. Quotes: only known statuses; deposit_paid/paid/production owner-only by hand; save obeys the low-margin gate; $0 price cannot be low-margin approved; legacy approval marker must start a line. QC guard: reprint/reopen invalidates earlier PASS. Public proof page returns a customer-safe projection. App Proxy email lookups are exact/quoted. Custom Item no longer offers canonical-family blanks. `pblankcost` URL override removed.
- OWNER ACCESS: `GSO_OWNER_SHOPIFY_USER_IDS` (comma list of staff user ids, from the verified session token `sub`). Missing/empty = NOBODY is owner (fails closed) UNLESS the explicit temporary switch `GSO_OWNER_ENFORCEMENT=temporary_all_staff` is set (every Shopify-authenticated admin = owner; reasons say TEMPORARY). Every owner reason shows the viewer's own staff user ID (use it to collect James's/Raquel's IDs). Shopify auth always runs first.
- 2026-11-11 PASS 2 (also uncommitted): bag label media now from the SELECTED material (pmat re-read by id; matte/gloss/holographic approved rates; no material / unready = DRAFT_ONLY — no silent Poseidon Matte) for 4x5, Stock and Split bags; Material Center unit safety (purchase price per each/case/pack/box is never a $/sqft; roll price must equal price ÷ roll area; UNIT_BASIS_REQUIRED); quote-payment webhook verifies the quote's OWN stored draft order produced the paid order with a matching subtotal (note text is only a hint; else no change + review queue); Margin Review approvals/pushes owner-only, rows recomputed server-side, canonical families refused, pushes re-verified; Production board hides revenue/cost/profit/margin from non-owners (only when owner IDs are configured) and owner-gates cost finalize/reopen/print-log writeback/inventory adjust; saved canonical snapshots record routing + per-channel coverage.
- 4x5 CUTLINE (OWNER DECISION 2026-11-11): 3.79 x 4.81 in — `BAG_4X5_CUTLINE_IN` in `bag-artboard-geometry.ts` (single authority; 4x5 Sticker, Stock and Split Bag labels; art preflight expects it). The 3.875 x 4.875 value from cf04eaf (generic -0.0625 in rule) had no owner decision for the 4x5 and is superseded for the 4x5 only; other labels keep the generic rule. Saved snapshots are never rewritten.
- ROLAND REAL-PRODUCTION AUDIT 2026-11-11 (read-only, VersaWorks7 JobHistory.db copy): CMYK 1.387 mL/layout sqft last 30 (ERP 1.4133, -1.9%); gloss 2.05 mL/layout sqft (~49% of 4.18); white-only 2.24 (~37% of 6.00; Sept data); occupancy incl. changeover CMYK 1.41-1.47 min/sqft vs ERP 0.91, gloss ~2.2 vs 0.91, white 3.6 vs 1.71. Quality/resolution/pass/layers not in the DB. Calibration NOT changed — owner review.
- 2026-11-11 FINAL PASS (uncommitted): JAR label media now from the SELECTED material too (same resolver/helper as bags: approved matte/gloss/holographic rates, holographic nests on 50in, any calculator-ready Material Center media by id; no/unready media = DRAFT_ONLY; no Poseidon Matte constant remains). Production financial redaction (`app/lib/production-financial-redaction.ts`) applied server-side on board, printable work order, calendar and proof admin; Actual Costs page owner-gated (403); print intake / RIP / print logs carry no $ fields. Storefront checkout fails closed (NO_PRICING_AUTHORITY) for non-launch jars (was a legacy ConfiguratorPricingRule price) and non-4x5 bag types. Approved Cost Updates can apply ONE key (`onlyKey`, e.g. miron-50ml) and apply is owner-only. Owner-access diagnostic banner in the app shell.
- OWNER ACCESS DEPLOY PROCEDURE: (1) first deploy with Render env `GSO_OWNER_ENFORCEMENT=temporary_all_staff` (banner reads TEMPORARY OWNER ACCESS). (2) James and Raquel each open the embedded app; the banner shows "Your Shopify staff user ID: <id>" (the verified session-token `sub` the middleware checks — not an organization/account number). (3) set `GSO_OWNER_SHOPIFY_USER_IDS=<jamesId>,<raquelId>`. (4) REMOVE `GSO_OWNER_ENFORCEMENT`. (5) verify: owners open the Cost Calculator; a staff login gets 403 there and sees no $ on Production. Unset switch = enforced; only the exact value `temporary_all_staff` relaxes it; Shopify authentication always runs first.
- MACHINE TIME (Roland, read-only VersaWorks evidence, 3,806 jobs 2026-05-26..11-11): JobHistory has no physical start/duration (print_start = queue release); clean = idle-start jobs (end - submit) and back-to-back occupancy (end - prev end, includes changeover). CMYK fits ~5.5 min fixed + ~1.03-1.07 min/sqft (~57 sqft/hr; MAPE 12.5% vs ERP 0.91 variable-only 35-47%); white-only ~5 min + ~2.4-2.8 min/sqft (low-medium confidence, small Sept jobs); gloss bimodal (0.66 vs 2.1-3.6 min/sqft, layer/mode not recorded) — keep 0.91. Schema already supports `timeModel=fixed_plus_variable` + `fixedMinutes`, but fixedMinutes is applied once per channel per call (per-run vs per-quote and CMYK+white double count must be decided). RECOMMENDATION ONLY — calibration NOT changed. Ink mL/sqft kept (owner decision 2026-11-11).
- STOREFRONT PRICING: every configurator checkout recomputes server-side (posted prices never charged). Bags/stickers = legacy product-driven engine (inkMlPerSqft 0.6) feeding commercial price (market targets usually control; cost floor understated ~$0.07/bag) — canonical true cost is NOT used on any storefront path. HIGH (owner decisions): storefront jar ladder below the 45% Miron floor (no floor on storefront); wholesale discount Function hardcodes $0.65/$0.60/$0.55 at qty>=64 for any wholesale-tagged customer (deactivate in Shopify admin or decide ladder); native /cart/add bypass caught only after payment. Cart transform extension must never be activated.
- OPEN (owner decision / larger change): Split Bag MOQ/packout/freight/sell ladder; storefront jar floor; wholesale discount ladder; storefront move to canonical cost (raises some floors); Roland time model adoption; gloss mode explanation; owner-gating of vendor-cost-book/pricing-settings/cost-health; Instagram field, proof approval versioning, portal token (schema).
- PRODUCTION DATA / ENV (not touched): set owner env (procedure above); in Material Center confirm Clear Material = active, useInRecipes, productFamilies contains `labels`, baseUnit sqft, purchaseUnit roll with roll width (+ length if a purchase price is entered, so price ÷ area matches) or a direct $/sqft with no purchase price, vendor set, costReviewNeeded off -> badge "Calculator ready"; apply Approved Cost Updates with onlyKey=miron-50ml (VendorProduct preset:miron-50ml tiers -> 2.47/2.26/2.06/1.93/1.77, defaultUnitCost -> 2.47); bag/jar label media records used by staff must be calculator-ready; consider deactivating the wholesale automatic discount.
- RELEASE GATE 2026-11-11: DTP $85 freight (product-driven-costing SPEKTRA_FREIGHT_PER_PO) was entering authoritative DTP landed cost / margins / floor checks and an optional pass-through charge, labelled "verified" — REMOVED: freight is FREIGHT_NOT_VERIFIED ($0, excluded, disclosed) unless entered for the job (actual = verified, allowance = estimated); storefront DTP (owner ladder) never used it. Storefront margins on canonical true cost: Stock/Sticker bags 62-79%, stickers 59-72% (above floors); launch Miron jars 27-43% = owner 16D ladder approved 2026-08-12 for the storefront "bypassing margins entirely" (kept, not failed closed); 4oz jar 40-56%. LIVE PRE-EXISTING (Shopify config, not this branch): "Wholesale Pricing" automatic discount ACTIVE since 2024-01-01 (gso-wholesale-discount, $0.65/$0.60/$0.55 at qty>=64 for wholesale-tagged customers, any product) — never applied to an order so far; ERP draft orders use acceptAutomaticDiscounts=false so quotes/configurator checkouts are unaffected; native carts are. All active Stock Bag products carry a $1.00 variant price and native add-to-cart works (paid web orders #1013-#1016 bought 1 bag at $1.00, held as unrecognized); no cart validation is active. Manual actions: owner decides on deactivating the Wholesale Pricing discount and on blocking/raising the $1.00 Stock Bag variants.
- Validation 2026-11-11 (final pass + release gate): Vitest 2,893 pass / 5 fail (all 5 = missing untracked `shopify-theme/` — ENVIRONMENT; baseline 6 fail, 0 NEW). Typecheck 263 errors, none new (baseline 293). Build OK. `git diff --check` clean. Nothing committed/pushed/deployed; no production data, Render env, Shopify or VersaWorks changes.

## Current Repo And Branch (UPDATED 2026-10-07 — Wednesday morning release candidate)

- Repo path: `C:\Users\Desig\GSO-ERP-WORKSPACE\wholesale-lite-mvp`
- PRODUCTION = `main` = `origin/main` — October 2026 release MERGED and LIVE 2026-10-08 (PR #1 `a17efc3`; hotfixes PR #2 Machines edit `a5f6798`, PR #3 Cost Health `29755df`, PR #4 4x5 blank authority). Previous production `a3c79c8` stays selectable for rollback. (Earlier wording "nothing after a3c79c8 is deployed" is SUPERSEDED 2026-10-08.)
- 4X5 BLANK BAG AUTHORITY (OWNER DECISION 2026-10-08): **$0.11 each, any colour** — `BAG_4X5_BLANK_UNIT_COST`, Material, VendorProduct `preset:blank-4x5-bag`, calculator preset, Approved Cost Updates `bag-4x5` all $0.11; the "$0.09 before inbound freight" rule (2026-08-24) is SUPERSEDED and never charged. No generic freight uplift.
- RELEASE-CANDIDATE branch: `gso-erp-overnight-finishline-2026-10-05` — LOCAL ONLY, never pushed. Contents on top of `a3c79c8`: overnight finish-line UX/pricing pass (2026-10-05/06), Spektra live cost book (1,084 observed rows), OWNER-APPROVED 4x5x2 DTP ladder (2026-10-06), remaining-size DTP proposals + 25k recommendation (not active), release-candidate UX/production/admin cleanup and paid-order trail (2026-10-07). Control docs: `docs/GSO_FINAL_RELEASE_READINESS_2026-10-07.md`, `docs/GSO_OWNER_DECISIONS_BEFORE_RELEASE_2026-10-07.md`, `docs/GSO_DTP_FINAL_PRICING_REVIEW_2026-10-07.md`.
- CUSTOMER PRICING AUTHORITY: jars = owner 16D ladder + margin floor + envelope (`canonical-jar-pricing.ts`; jar MOQ 128); 4x5 sticker bags = owner research curves / market targets (Pricing Settings); DTP = OWNER-APPROVED ladders for all five current sizes (4x5x2 2026-10-06; 3.5x4.5x2 / 5x5x2 / 6x5x2 / 8x5x2 + every 25,000 tier 2026-10-07) in `dtp-owner-pricing.server.ts` — steps 1,000–2,499 / 2,500–4,999 / 5,000–9,999 / 10,000–24,999 / 25,000, above 25,000 = REQUEST CURRENT VENDOR QUOTE, $350 GP acquisition exception on every 1,000 tier; DTP 5x4x2 = LEGACY, MANUAL / VENDOR REVIEW; shaped DTP = standard price x 1.10 + $700 per new die, MOQ 2,500.
- COST AUTHORITY: canonical true manufacturing cost for the four canonical families (`canonical-quote-authority.server.ts`); every current DTP size = live Spektra cost book by exact configuration (`dtp-quote-cost-authority.server.ts`; 25,000 row never extended); freight $85/PO = UNVERIFIED OWNER ASSUMPTION kept separate from product cost; machine recovery = OWNER APPROVED $5/hr for both printers (2026-10-07, retail-replacement basis; was $8 provisional; `OWNER_STANDARDS.machineRecoveryPerHour` → `machineRatePerHour()`, env override preserved) — 3x3 control now 79.617252, Miron 128 control 428.5026; true-cost controls unchanged (3x3 sticker 84.143290; Miron 128 = 430.0861 / 3.3600; Miron 127 = 427.0185 / 3.3624).
- MARKET BENCHMARK OF RECORD (DTP): Design & Customize 4x5 (`dtp-market-benchmark.ts`) — PRIMARY / CONTROLLING; others research only.
- HELD WORK (not activated): storefront FULL branch (`costing-october-full-review-2026-10-03`); durable Die ID registry (post-launch schema); owner e-mail allow-list (post-launch); remaining production transition wiring beyond the Completed/QC guard.
- AGENT PLATFORM: reasoning OFF, execution OFF, worker not scheduled (manual API trigger only), Slack decision-only; `GSO_OPS_REPOSITORY` must be set to `prisma` in the Render environment before the ops platform is relied on.
- OPEN BLOCKERS / DECISIONS: none for release — all 13 owner decisions applied 2026-10-07; deployment steps only (push, merge, Render env `GSO_OPS_REPOSITORY=prisma`, deploy, `shopify app deploy`, run `tools/seed-spektra-dtp-current-sizes-2026-10-07.mjs`, Save settings & sync functions). Production QC guard live: QC PASS REQUIRED BEFORE COMPLETION.
- RELEASE PLAN: Thursday = push, PR review, merge, Render env var, Render deploy, `shopify app deploy`, seed the two new DTP vendor rows, "Save settings & sync functions", production smoke; Friday = live smoke test, staff use, rollback readiness (`a3c79c8` stays deployable; no migration to reverse). Runbook: the final report / `GSO_FINAL_RELEASE_READINESS_2026-10-07.md`.
- Intentionally untracked, never stage: `shopify-theme/`, `theme-patches/`, `tools/attach-media-16g3.mjs`. Existing stash (configurator pilot print tools) untouched.
- Historical pointers (pre-2026-10-05) remain in the sections below; where they disagree with this block, this block wins.

## Golden Rule For All Agents

- Do not restart the project.
- Read this file before planning or patching.
- Do not change files outside the allowed list.
- Do not commit or push unless explicitly told.
- Always report changed files, build result, git status, and risks.
- For any route/schema/security change, plan first, patch second, audit third.
- Use small reversible phases.

## Completed Milestone: Agent Review Queue

Stable routes:

- `/app/erp/agent-review-queue`
- `/app/erp/agent-review-queue/new`

Working features:

- Staff can manually create internal queue items.
- Queue creation writes `AgentReviewQueueItem` and `AgentReviewQueueEvent`.
- Queue list is shop-scoped and admin-authenticated.
- Staff can update safe statuses inline.
- Status actions write `AgentReviewQueueEvent`.
- Reject and Missing info require notes.
- Notes are stored in audit event metadata.
- Audit summary column shows latest event/count.
- Status filters work:
  - All
  - Staff review
  - Missing info
  - Cost review
  - Ready
  - Rejected
  - Archived

Important caution:

- Dynamic detail route `/app/erp/agent-review-queue/:id` caused Shopify embedded login loop and was reverted.
- Query-param item detail panel also caused Shopify embedded login loop and was reverted.
- Do not re-add detail routes.
- Do not add `itemId` query detail behavior.
- Do not add selected queue item detail lookup.

## Completed Milestone: Secure Sales-Agent Intake

Stable endpoint:

- `POST /api/agent/intake`

Read-only rule endpoints:

- `/app/erp/agent-product-rules`
- `/app/erp/agent-intake-rules`
- `/app/erp/agent-quote-prep-rules`
- `/app/erp/agent-quote-prep-draft-shape`
- `/app/erp/agent-review-queue-rules`

Schema models:

- `AgentApiCredential`
- `AgentSubmissionLog`
- `AgentReviewQueueItem`
- `AgentReviewQueueEvent`

`/api/agent/intake` behavior:

- POST-only
- JSON-only
- raw-body HMAC verified before JSON parsing
- 32KB body limit
- no CORS headers
- no Shopify admin auth dependency
- not an embedded app route

Auth requires:

- `Authorization: Bearer <tokenId>.<tokenSecret>`
- `X-GSO-Agent-Timestamp`
- `X-GSO-Agent-Signature`

Confirmed security behavior:

- token hash comparison uses timing-safe comparison
- HMAC signature comparison uses timing-safe comparison
- timestamp tolerance is enforced
- ambiguous active `tokenId` matches are rejected
- revoked credentials are rejected
- shop comes only from `credential.shop`

Live tests passed:

- `GET /api/agent/intake` returned 405
- JSON POST without auth returned 401
- `text/plain` returned 415
- valid signed request returned 201
- one `AgentReviewQueueItem` was created
- duplicate idempotency request returned 200 duplicate true
- test credential was revoked
- no quote/order/message/production behavior was created

## Safety Boundaries

Agent endpoint may create only:

- `AgentReviewQueueItem`
- `AgentReviewQueueEvent`
- `AgentSubmissionLog`
- optional `AgentApiCredential.lastUsedAt` / `lastUsedIpHash`

Agent endpoint must not create:

- real quotes
- quote approvals
- final pricing
- Shopify draft orders
- invoices
- customer messages
- production jobs
- Shopify edits
- ERP product edits

## Existing Quote Recipe Safety Gates

Quote recipe gates remain:

- `active: true`
- `useInQuotes: true`
- `costReviewNeeded: false`

## Completed Milestone: Quote Payment Status Flow (Patch 1)

- `webhooks.orders_paid.tsx` classifies quote payments as deposit / balance / full via order tags, note text, and line-item properties.
- Deposit payment sets `Quote.status = "deposit_paid"` and never marks the quote fully paid.
- Balance payment marks the quote `paid` only after the deposit is confirmed paid.
- Full payment marks the quote `paid`.
- Unclassifiable quote payments change nothing (fail closed) and are flagged in the webhook response text.
- Payments append `[GSO] ... invoice paid (Shopify order ...)` audit lines to `Quote.notes`.
- Quote status list: draft, sent, approved, deposit_paid, paid, production, completed.

## Completed Milestone: Shared Recipe Pricing Engine (Patch 2)

- Engine lives in `app/lib/recipe-pricing.server.ts`; finish presets in `app/lib/finish-presets.ts`.
- Exports: `QUOTE_READY_RECIPE_WHERE`, `QUOTE_RECIPE_PRICING_INCLUDE`, `priceRecipeAtQuantity`, `blockingConversionIssues`.
- Quotes / CRM `priceRecipeLine` and Agent Review Queue conversion both price through this engine.
- Queue conversion is fail-closed: no unambiguous recipe, non-positive unit cost or price, missing in-house inputs (width/height, materials, preferred machine), or quantity below recipe minimum = no draft quote.
- `defaultSellPrice` and `SourcedCostTier` no longer drive queue conversion pricing.

## Completed Milestone: Production After Full Payment (Patch 3)

- Owner rule: production starts only after full payment, never after deposit alone.
- Quotes / CRM offers Create Production Job only for `paid` or `production` quotes.
- Server gates in `app.quotes.tsx` and `app.erp.production.tsx` reject job creation for draft/sent/approved/deposit_paid quotes.
- `deposit_paid` rejection message: "Balance must be paid before production can start."
- Opening an already-existing production job remains allowed.
- The paid-order webhook (configurator auto-jobs from paid Shopify orders) is unchanged.

## Completed Milestone: Draft Order / Invoice Safety (Patch 4)

- Full payment and deposit draft orders require quote status `approved`.
- Remaining balance draft order requires quote status `deposit_paid` plus an existing deposit order.
- Duplicate full/deposit/balance draft orders are blocked server-side via the stored created flags.
- Full payment and deposit/balance tracks are mutually exclusive per quote.
- Balance order amounts come from stored `depositAmount` / `balanceDue`, never recomputed from current items.
- Draft order creation no longer sends invoice emails automatically.
- New `sendInvoiceEmail` intent sends Shopify invoices only on explicit staff click, is repeatable, and appends `[GSO] ... invoice email sent.` audit lines to quote notes.
- Legacy `/app/create-order` route is gated identically and now writes the full-order flags and `Full Payment` tag (kept registered in `app/routes.ts`; delete later in a patch allowed to touch route registration).
- Webhook classification strings (tags and note prefixes) are unchanged.

## Completed Milestone: Public Quote Portal Customer-Safe Projection (Patch 5)

- `quote.$id.tsx` loader uses an explicit Prisma select allowlist; full Quote/QuoteItem rows are never loaded or returned.
- Quote fields returned: id, customerName, company, status, created flags, invoice URLs.
- Item fields returned: id, productName, variant, sku, quantity, unitPrice, computed lineTotal.
- Excluded: unitCost, cost/price snapshots, margins, profit, recipe fields, pricingSource, add-on ids, quote/item notes, email, phone, depositAmount, balanceDue, draft order GIDs, artwork/proof URLs.
- Customer-safe status labels added (deposit_paid -> "Deposit received", production -> "In production").
- Portal pages send `X-Robots-Tag: noindex, nofollow` and a robots meta tag.
- Tokenized links and shop scoping deferred to a later schema-approved hardening patch.

## Completed Milestone: Queue Row Expansion + Staff Recipe Picker (Patch 6)

- Agent Review Queue rows expand inline (component state only) to show contact, request details, missing fields, escalation reasons, customer-safe summary, and internal notes.
- Ready-to-quote rows show a required quote-ready recipe dropdown inside the existing convert form.
- `create_quote_draft` requires `selectedRecipeId` in the POST body; silent auto-match no longer creates quotes.
- Auto-match (`resolveQuoteReadyRecipe`) now only preselects the dropdown when exactly one match exists.
- Selected recipe is validated server-side by id + shop + quote-ready gates before pricing.
- Conversion events record `selectedRecipeId` and `selectionSource` (staff_selected / staff_accepted_suggestion / none).
- All Phase 8B fail-closed gates and the shared pricing engine remain unchanged.
- No new routes, no itemId query params, no detail-route patterns (embedded login-loop bans respected).

## Completed Milestone: Exact Conversion Blocking Reasons (Patch 6B)

- Queue loader aggregation captures the latest `quote_draft_conversion_failed` event per item from already-fetched audit events (no new queries).
- Metadata is extracted defensively: reason, blockingIssues, selectedRecipeId, recipeName, selectionSource, actor, timestamp.
- Audit column shows a concise `Last failure: ...` line; the Details expansion shows a full "Last conversion failure" block with blocking issues as a list.
- Failure blocks are hidden once an item is converted.
- Conversion failure banners stay short and point staff to the row's Details.
- Conversion gates, pricing engine, and event writes are unchanged; reasons never travel through URL params.

## Completed Milestone: Product Setup Recipe Readiness + Test Pricing (Patch 7A)

- Product Setup shows a Recipe readiness box for the open recipe: gate flags, pricing test (unit cost / unit price / margin / tier), exact blocking issues, non-blocking cautions, and a final verdict.
- Readiness uses the shared engine (`priceRecipeAtQuantity` + `blockingConversionIssues`), so wording matches Agent Review Queue conversion failures exactly.
- Default test quantity is `minQuantity || 1`; staff can test any quantity via the side-effect-free `testRecipePrice` intent (zero writes, no Shopify calls).
- Selected-recipe loading spreads `QUOTE_RECIPE_PRICING_INCLUDE` (adds ink channels, add-ons, vendor product) while keeping existing UI relations; selected recipe only.
- Enabling Use in Quotes / CRM is now server-gated: other fields save, then post-save readiness must pass or the flag stays off with exact reasons ("Saved, but Use in Quotes stayed off: ...").
- Already-enabled recipes with blockers are never auto-disabled; they show a loud conversion-will-fail warning instead.
- Fixed pre-existing bug: saving Recipe Details silently wiped the recipe's preferred machine rule (the form posts no `machineId`, but the intent deleted rules unconditionally). Machine rules are now rewritten only when a form actually posts `machineId`.
- defaultSellPrice save gap fixed in Patch 7A.1: `createRecipe` and `updateRecipe` now persist positive values via `positiveOrNull` and store blank/invalid/zero/negative input as null. The shared pricing engine still does not read `defaultSellPrice`, so readiness verdicts are unchanged by this field.

## Completed Milestone: Product Setup Recipe Fix Tools (Patch 7B)

- Fixed critical pre-existing bug: `updateRecipe` overwrote every non-posted field with defaults on each save, silently wiping minQuantity (to 64), defaultQuantity (to 250), labor/prepress/application fields (to 0), template link, Shopify product/variant GIDs, pricingTemplateMode, and clearing the `costReviewNeeded` safety flag. `updateRecipe` is now a partial update: only fields the submitting form posts are written.
- `useInQuotes` is managed only by forms that post the `manageQuoteFlag` sentinel (Recipe Details form); the 7A enable-gate still runs post-save.
- New "Fix readiness blockers" card: width/height (positiveOrNull), minimum quantity (clamped >= 1), preferred machine dropdown (shop-validated, uses the guarded RecipeMachineRule rewrite).
- Revived material tools: attach existing material (recipe + material ownership checked) and remove material rows, using the previously orphaned intents.
- New minimal tier tools: `addBasicTier` (min/max qty, fixed price or margin clamped 0-95, rejects when both blank) and `deleteTier` (scoped by shop + recipe). No delete-all/bulk-parse behavior.
- Loader adds light lists only: active machines (id+name, take 100) and active materials (display fields, take 200); memory-safe mode preserved.
- Readiness box recomputes automatically after every fix (React Router revalidates loaders after actions).
- Known follow-up (7C candidates): data-repair audit for recipes already damaged by the old wipe behavior; label zones / media options / vendor-product linking UI.

## Completed Milestone: Print Materials vs Blank Items Split (Patch 7B.1)

- Product Setup material attach is now two separate forms: "Attach printed material" (print substrates only; defaults media / qty 1 / sqft / 10% waste) and "Apply to blank item (optional)" (jars/bags/boxes/pouches; fixed usageType blank + unit each, defaults qty 1 / 0% waste).
- Route-local classifier keyword-matches free-string `materialType` (real data includes seeded "blank_jars") with baseUnit fallback: sqft/sqin or label/dtp/laminate/banner/media/vinyl/roll hints = print; blank/jar/bag/box/pouch hints or each-based = blank item; ink/labor/machine excluded from both dropdowns.
- Recipe materials table shows a Print media / Blank item / Other chip per row.
- `addMaterial` positive-guards quantity: blank/zero/negative input saves 1, closing the `numberValue("") === 0` trap that silently zeroed a row's cost contribution. Global `numberValue` unchanged.
- No schema, engine, or pricing-math changes; usageType remains cosmetic to engine math (unit drives the formula).

## Completed Milestone: Below-40% Margin Approval Gate (Patch 7C)

- New `app/lib/quote-margin.server.ts`: `LOW_MARGIN_THRESHOLD_PCT = 40`, `itemMarginPct`, `quoteMarginState` (actual margin from unitPrice/unitCost; stored marginPct is never trusted).
- A quote is low-margin when any item has actual margin below 40%, non-positive unit price, or unknown cost (`unitCost <= 0` counts as low-margin by owner decision).
- Server gates block low-margin unapproved quotes from: status moves to sent/approved, full payment order, deposit order, balance order, invoice email, and the legacy `/app/create-order` route.
- New `approveLowMarginQuote` intent: staff-only, requires a reason (capped 300 chars), recomputes margin server-side, rejects non-low-margin quotes, appends an audit marker to quote notes, and has zero Shopify/order/invoice/message/production side effects.
- Approval marker format: `[GSO] Low-margin approved by <actor> at <ISO> (threshold 40%, blended X%, lowest item Y%): <reason>` (namespaced; no collision with payment/email markers).
- Quotes board cards show blended/lowest margins, critical "approval required" badge, warning "approved" badge, reason input + approve button; gated buttons (payment, invoice emails, portal copy/email) hide while blocked. Server gates are the real protection.
- Every quote returned by `getQuotes` carries a server-computed `marginState`; the client never imports the margin lib.
- Portal privacy: Patch 5 projection already excludes notes/costs/margins, verified again this patch.
- Known upgrade deferred to the migrations baseline: replace notes-marker approval with schema-backed approval columns (approvedAt/By/Reason/Threshold) including staleness invalidation when items change after approval.
- Patch 7C.1: `quoteMarginState` now returns per-item `kind` (below_threshold / unknown_cost / invalid_price) plus `hasBelowThreshold` / `hasUnknownCost` / `hasInvalidPrice` / `approvalLabel`; badges and block messages say "Unknown cost - approval required", "Low margin - approval required", "Low margin / unknown cost - approval required", or "Invalid price - approval required" as appropriate. Gates and approval logic unchanged.

## Completed Milestone: Engineering Baseline Files (Patch 8A)

- Owner-run read-only drift check against production returned "This is an empty migration." (production matches `prisma/schema.prisma`).
- Baseline migration files added: `prisma/migrations/0_init/migration.sql` (generated from the schema only, 55 tables, no database contact) and `migration_lock.toml` (postgresql).
- Vitest added (`npm test`): 20 passing pure unit tests over `quote-margin.server.ts` (labels, thresholds, marker detection, blended/lowest math) and `recipe-pricing.server.ts` (margin math, fixed tiers, tier selection, MOQ warning, vendor tiers, blocking issues). No database, no Shopify.
- `docs/MIGRATIONS.md` runbook added: never-do list, owner-executed baseline activation (`migrate resolve --applied 0_init`), Render Pre-Deploy `npx prisma migrate deploy`, rollback (`--rolled-back`), and the 8B authoring workflow.
- CRITICAL standing hazard documented: local `.env` `DATABASE_URL` currently points at production Postgres — every local prisma command must be treated as production until a local dev database is set up.
- Zero runtime behavior changes: no app/ files touched, schema untouched, no prisma command contacted any database.
- Patch 8B (next): schema-backed low-margin approval fields as the first real migration through the proven pipeline.

## Completed Milestone: Schema-Backed Low-Margin Approval (Patch 8B)

- First real migration after the 8A baseline: `20260707130000_add_low_margin_approval_fields` — five nullable Quote columns (`lowMarginApprovedAt/By/Reason/ThresholdPct/Snapshot`). Generated fully offline via the two-schema diff; applied only by Render Pre-Deploy `migrate deploy`.
- `approveLowMarginQuote` now writes the schema fields (actor, reason, threshold, item snapshot) and still appends the `[GSO] Low-margin approved ...` notes marker as human-readable history.
- Approval resolution order in `quoteMarginState`: schema fields with value-matched snapshot (source "schema") > stale schema approval (re-blocks, `approvalStale`) > legacy notes marker when fields are empty (source "legacy_marker", transition support) > unapproved.
- Snapshot comparison is value-based over deterministically sorted items (quote saves recreate QuoteItem rows, so ids are unstable); editing any item price/cost/quantity/line after approval re-blocks with "Items changed since approval - re-approve."
- Board card shows "Low margin approved by <actor> on <date>" from the fields and the stale re-approve message; all Patch 7C gates consume approvalRequired/blockMessage unchanged.
- Tests: 26 passing (6 new: schema approval, staleness, reorder-stability, legacy marker, fields-win-over-marker, snapshot shape).
- Portal privacy: explicit select in `quote.$id.tsx` excludes the new fields automatically; verified.

## Completed Milestone: Customer Tier Foundation (Patch 9A)

- Migration `20260707150000_add_quote_customer_tier`: `Quote.customerTier String @default("standard")` + `Quote.customerTierLabel String?`. Authored offline via the two-schema diff; applied only by Render Pre-Deploy.
- Tier registry in client-safe `app/lib/customer-tiers.ts`: standard, wholesale, vip, distributor, house_account, custom (string + validated registry by owner decision — no Prisma enum). Future per-tier config (margin floors) belongs here.
- Quotes / CRM: editor has a Customer tier select (Custom reveals a label field, capped 80 chars); board card shows the tier badge; `save` validates server-side (unknown values become standard; label persisted only for custom).
- Agent Review Queue untouched: the DB default stamps standard on conversion-created drafts.
- Deliberate non-behavior (owner-locked): tier does not affect pricing, does not bypass low-margin approval, does not stale approvals (tier is not in the approval snapshot), and is not exposed on the public quote portal.
- Tests: 34 passing (8 new: registry contents, validation, display labels, and a guard proving tier changes never alter margin state or stale schema approvals).

## Completed Milestone: Tier Rules Registry, Behavior Frozen (Patch 9B)

- `CUSTOMER_TIERS` registry now carries policy: `marginFloorPct` (40 for every tier by owner decision) and `manualTermsOnly` (true for house_account and custom). `tierRule(tier)` accessor falls back to standard. Hardcoded registry on purpose: floor changes must be reviewed code diffs, never runtime data.
- `quoteMarginState` uses the quote's tier floor as the low-margin threshold; since all floors are 40, behavior is identical to before (proven by behavior-freeze tests across all six tiers). `LOW_MARGIN_THRESHOLD_PCT` remains exported as the standard floor.
- Approval line and approval snapshot record the threshold actually used (`thresholdPct` parameterized end to end).
- Quotes board: "Manual terms" badge for house_account/custom (display only — no payment/deposit/order/production bypass) and the margin line shows the tier floor.
- No migration, no engine changes, no discount fields (deliberately absent until explicitly approved).
- Tests: 42 passing (8 new: per-tier freeze proofs, unknown-tier fallback, registry policy assertions, threshold plumbing proof at a hypothetical 35).
- Future (explicit owner approval required per change): lowering any tier floor (e.g. distributor 35) is a one-line registry diff + test flip; tier-based target margins / discounts remain unimplemented.

## Completed Milestone: Agent Platform Hardening (Patch 10A)

- New staff-only Agent Security page at `/app/erp/agent-security` (registered route + nav link): list credentials, create credentials, revoke with required reason, and view the last 50 intake submission logs.
- Credential creation is server-side only: `crypto.randomBytes` tokenId + 32-byte secret; only the sha256 `tokenHash` is stored; the raw `tokenId.tokenSecret` is shown exactly once in the creation response and never logged.
- Revocation is one-way (`isActive false` + `revokedAt` + reason + actor). Re-enabling means issuing a new credential.
- New credentials carry `scopes: ["intake:create"]` and optional `allowedProductFamilies` (jars / banners / labels-stickers / custom-other; none = all).
- `/api/agent/intake` hardening (all fail-closed, contract unchanged for legitimate agents):
  - Global auth-failure brake: 100 `rejected_auth` logs in 5 minutes -> 429, deliberately unlogged to prevent log-write amplification.
  - Per-credential rate limits: 60/hour and 10/minute burst -> 429 with a `rejected_rate_limit` log.
  - Scope enforcement: null scopes grandfathered (legacy); non-null scopes must include `intake:create` (`missing_scope`).
  - Product-family enforcement per credential (`family_not_allowed`).
  - Replay guard: same credential + same payload hash accepted within 10 minutes returns the original queue item as duplicate, closing the no-idempotency-key replay window.
- Rate limiting is powered by existing AgentSubmissionLog counts (indexed) - zero schema changes in 10A. Per-IP throttling deferred to a 10B index-only migration.
- External agents remain strictly intake-only: no quotes, orders, invoices, messages, production jobs, or gate bypasses.
- Tests: 51 passing (9 new pure-helper tests: scope grandfather/deny, malformed-shape safety, family allow/deny, approved rate-limit constants). Intake integration tests deferred (require DB + signed-request harness).

## Completed Milestone: Intake Auth Fix + Canonical Signer (Patch 10A.1)

- Root cause of the live 401s: the local test script sent unix SECONDS in `X-GSO-Agent-Timestamp` while the server compares millisecond time (~56-year skew -> `invalid_timestamp`); six auth failure classes share the same generic 401 body. The colon-format attempt failed at parse (dot was always the canonical separator).
- Server fix: `parseAgentTimestamp` now normalizes unix seconds to milliseconds (values < 1e11); the +/-5 minute tolerance window is unchanged. Bearer parsing tolerates `:` as a legacy separator when no valid dot split exists; the canonical displayed format remains `tokenId.tokenSecret`.
- Auth crypto (`sha256Hex`, `timingSafeEqualString`, `parseAgentBearer`, `parseAgentTimestamp`, `verifyAgentSignature`, `AGENT_TIMESTAMP_TOLERANCE_MS`) moved verbatim from the intake route into `app/lib/agent-security.server.ts` and covered by known-vector unit tests (61 passing total).
- `tools/test-agent-intake.ps1` replaced with a canonical signer: one-paste token, millisecond timestamps, byte-exact UTF-8 body send, replay test, never echoes the secret.
- Agent Security one-time-token banner now documents the exact wire format and points at the test script.
- Diagnostics reminder: every rejected intake attempt's exact `errorCode` is visible in the Agent Security submissions table.
- No weakening of HMAC/signature checks, rate limits, scope/family enforcement, or intake-only boundaries.

## Completed Milestone: Agent Security Polish + Launch Readiness (Patch 10B)

- LIVE SMOKE TEST PASSED after 10A.1: signed intake returned 201 accepted, exact replay returned 200 duplicate, replay guard and credential auth verified end to end against production.
- `AGENT_ERROR_CODE_EXPLANATIONS` documents all 14 intake errorCodes; a completeness test pins the map to the endpoint's emitted codes (adding a code without documenting it fails the suite).
- Agent Security submissions table shows a plain-language explanation under each errorCode (explanations delivered via loader data so the component never imports from a .server module).
- Client-side submission filters (All / Accepted / Duplicates / Failures, with counts) using component state only - no URL changes.
- Badge tones: accepted=success, duplicate=info, rejected_rate_limit=warning, other failures=critical.
- New "How to test & integrate" card: staff testing steps (create -> one-time token -> tools/test-agent-intake.ps1 -> 201 -> 200 duplicate -> verify logs and queue) plus the full wire contract for agent vendors (endpoint, Bearer tokenId.tokenSecret, timestamp rules, HMAC formula, rate limits, replay window, family restrictions). No secrets displayed beyond the placeholder format.
- tools/test-agent-intake.ps1 remains the official internal signer, unchanged.
- External agents remain strictly intake-only; no behavior changes to the intake endpoint in this patch.
- 10C candidates recorded: per-IP throttling (needs ipHash index migration), submission-log retention/pruning, per-credential rate-limit overrides, signed-request integration test harness.

## Completed Milestone: Setup Wizard Launch Readiness (Patch 11A)

- Extended the existing read-only Setup Wizard (which predated Phases 7-10) with three new step cards, all DB-count-only:
  - Quote Pipeline: quote-ready recipe count (shared QUOTE_READY_RECIPE_WHERE), total / deposit-paid / paid quote counts. Status ladder: no quote-ready recipes = Needs setup; no quotes = Partial; no paid quote = Needs review; paid quote exists = Ready. Notes that flag-ready is not full conversion readiness (Product Setup readiness box is the per-recipe truth).
  - Quote Safety Gates: always-Ready evidence card enumerating the armed gates (margin/unknown-cost approval, paid-only production, payment classification, split invoice send, portal privacy, intake-only agents) with usage counts (low-margin approvals recorded, deposit-paid quotes).
  - Agent Platform: active credentials, latest accepted signed intake timestamp, queue ready/converted counts. Status: no credentials = Needs setup; no accepted intake = Partial; proven = Ready.
- Launch Readiness card now carries the practical 9-step end-to-end checklist (recipes -> quote flow -> payment flow -> production gate -> signed intake -> margin gate -> portal privacy -> production/reporting review).
- Loader grew from 20 to 29 parallel lightweight queries (counts + one findFirst createdAt), all shop-scoped and indexed; memory-safe mode preserved; zero write actions; zero Shopify API calls.
- Known pre-existing issue confirmed via stash round-trip: the wizard's useLoaderData typing produced 14 tsc errors before this patch (documented loader-typing category); build is unaffected.
- Deferred to 11B/11C: deep per-recipe conversion-readiness scan (button-triggered, batched), Shopify API health checks, persisted checklist sign-offs (schema).

## Completed Milestone: Setup Wizard Blockers vs Warnings + Deep Readiness (Patch 11B)

- Every wizard step now carries a severity overlay (ready / warning / launch blocker) beside its status. Blockers: Cost Foundation missing materials or machines; Product Setup missing profiles/recipes; Quote Pipeline with zero quote-ready recipes or a deep sample passing 0/N. Everything else is at most a warning (Shopify Links / Storefront Configurator are labeled full-launch requirements, not internal-beta blockers; Agent Platform and Reporting are never blockers).
- Header shows a Launch Blockers list (with action links) or "No launch blockers - warnings only", plus Blockers and Warnings stat tiles; the suggested next action prefers blockers.
- Agent Platform status ladder fixed: signed-intake-tested with zero active credentials now shows Partial / Warning with "Signed intake was tested successfully; no active credential is currently issued" (the current live state) instead of Needs setup.
- Reporting copy states explicitly that missing actual-cost jobs is a warning that matures after completed jobs, not a blocker.
- Bounded deep readiness sample: the 10 most recently updated quote-ready recipes load with the shared pricing include and run through priceRecipeAtQuantity + blockingConversionIssues (per-recipe try/catch so the wizard cannot crash). The Quote Pipeline card shows "Deep check: X/N sampled recipe(s) fully conversion-ready" plus up to 3 failing names with their first blocking issue.
- Launch Readiness checklist split into "Internal beta launch" (7 staff-pipeline items) and "Full customer launch adds" (Shopify mappings, storefront configurator, portal with a real customer, agent vendor onboarding, actual-cost reporting loop).
- Cleanup: the wizard's 14 pre-existing loader-typing tsc errors are now 0 (loader data consumed per codebase convention; Step/StepCard keep real types). Still read-only: no actions, no writes, no Shopify calls.

## Completed Milestone: ERP Walkthrough / Staff SOP (Patch 11C)

- New read-only staff SOP at `/app/erp/walkthrough` (registered route + sidebar link "ERP Walkthrough" + "Open Walkthrough" secondary action on the Setup Wizard).
- The safest page in the app by construction: loader authenticates only - no database access, no action export, no Shopify calls, no writes.
- 13 sections covering the full internal-beta pipeline (daily flow, wizard, recipe readiness, quoting, margin/unknown-cost approval, payment requests, paid-to-production, agent security, queue-to-draft, portal privacy, reporting), a "What NOT to do" list (one-time tokens, Move-to-Paid discipline, no hand-typed approval markers, no seed/clear tools on production, developer Prisma guardrails pointer to docs/MIGRATIONS.md), and "Full customer launch additions".
- Every section: what it is, why it matters, click path, links to existing sections (all 13 link targets verified against routes.ts), and safety callouts for the sharp edges (Save sends nothing; order creation does not email; invoice email is explicit; deposit_paid is not paid; stale approvals re-block; agents are intake-only; portal stays customer-safe).
- Maintenance rule: when a patch changes a described flow, update the Walkthrough in the same patch.
- Deferred to the final audit phase: printable/export version, screenshots, live-status fusion with the wizard, customer-facing help.

## Completed Milestone: Cost Calculator Correctness + Cost Health Audit Warnings (Patch 12B.1a)

- Cost Calculator (`/app/erp/cost-calculator`, v2.0) print-media dropdown now uses real DB Materials (active + useInRecipes + shared classifier kind "print"); the four hardcoded roll-media presets and the name-based price overrides (e.g. "holographic" -> $0.72) are deleted. Costs resolve calculatedUnitCost -> costPerUnit -> 0 + warning; **never purchaseCost** (the $205-roll-as-$205/sqft trap). Custom one-time material price still works; materials without a usable unit cost mark the line incomplete with an exact warning.
- Blank/vendor items: DB blank materials + DB VendorProducts now load with their VendorProductTier rows and price via the engine's `getBestRange` at the entered quantity (below-lowest-tier quantities warn and charge the lowest tier, same rule as quotes). Hardcoded presets (SAFE CARE jars/bags, soda can, Miron jars) remain but are labeled "[Preset — code price, may be stale]", and a preset auto-hides when a VendorProduct exists with vendorSku equal to the preset id (the jar ERP seed created exactly those rows, so seeded jars show as DB items, not presets). Remaining presets must eventually be entered as Vendor Products with tiers, invoice-verified, then deleted from code.
- Waste math now matches the shared engine everywhere on the page: required input = base / (1 - waste%), via new shared `applyWasteDivisor` (100 sqft at 10% waste = 111.11 sqft; the old x(1+waste%) multiplier gave 110). Blank-item costed units round up (1,000 jars at 2% = 1,021).
- Hidden write removed: the loader's `printLogAutoImportSetting.upsert` is now a read-only `findUnique`; if the row is missing the sync panel points staff to RIP Imports / Print Log Settings. The route now performs **zero writes** and has no action export.
- Form safety: all `onChange -> requestSubmit()` auto-reloads removed; conditional fields reveal instantly via client state; Add/Remove line are `type="button"` with client-managed rows; exactly one submit button ("Calculate cost"), so pressing Enter in any input calculates and can never add/remove lines. Results recompute only on Calculate (the form remounts keyed on the query string after each calculation).
- Estimate-only banner added: "Estimate only — not saved to quote, recipe, or Shopify."
- New libs: `app/lib/cost-calculator.server.ts` (pure math: material cost resolution, tier selection, waste, line costs, suggested price) and `app/lib/material-classify.ts` (print/blank classifier moved verbatim from Product Setup; Product Setup imports it, zero behavior change). `recipe-pricing.server.ts` changes are additive only: `safeNumber`/`percentToDivisor` exported, `applyWasteDivisor` extracted verbatim — engine behavior unchanged, proven by the untouched existing tests.
- Cost Source Health Check (`/app/erp/cost-health`, v14) gained read-only pricing-audit checks: purchaseCost fallback traps (critical), roll materials missing roll dimensions, machine rate $5-preset vs calculator $8 conflict, stale `costPerMl` vs cartridge math, seeded Mimaki $190/1000ml estimate and 0.0075 ml/sqft default usage rates, vendor products with no cost at all, vendor tiers existing while the live engine still flat-costs in-house blank materials, recipes storing application/packing/prepress labor the engine does not price, SourcedCostTier dead rows, ProductCost/PricingRule legacy rows, and the standing hardcoded-preset notice. Plus a "Cost verification facts" section for the owner.
- Cost verification facts (from the 12B pricing audit, recorded for all agents):
  - **DB-backed does not automatically mean invoice-verified.** Jar/Miron costs, machine ink costs, and jar sell tiers were seeded from code constants.
  - Jar/Miron cost data currently exists in multiple places: calculator presets (code), VendorProductTier rows, flat Material.costPerUnit, and unused SourcedCostTier rows.
  - The owner must verify DB costs against invoices/vendor sheets (Miron tiers, SAFE CARE items, roll media $/sqft + roll dimensions, Roland $156.99/750ml and Mimaki $190/1000ml ink, 0.0075 ml/sqft/1% usage, machine $/hr, labor $25/hr, jar sell-price tiers). Use `costReviewNeeded` to track unverified materials.
  - The external NAS sync script (`gso-sync-quote-rip-results-to-app.ps1`) computes `estimatedInkCost` for RIP results outside this repo — its ink $/ml constant should be located and recorded.
- Deferred on purpose (each moves live quote pricing; separate owner approval required): engine purchaseCost-fallback removal; vendor-tier-aware blank costing for in-house recipes (2,500-jar quotes currently cost jars at the <250 price); pricing the stored application/packing/prepress labor fields (these two engine gaps partially offset each other in jar quotes today). Also deferred: 12B.1b multi-design/file groups, tier sell-price grid (12B.2), artwork attachments (12B.3), Shopify product publisher (12B.4), Mimaki/Roland actual-cost import (13A).
- Tests: 63 -> 82 passing (19 new in `tests/cost-calculator.test.ts`: waste parity/clamps, purchaseCost trap, sqin conversion, Miron tier selection + range labels, below-lowest-tier warning, flat fallback, margin divisor clamp, estimated/actual-per-piece/actual-full-job ink modes, classifier cases). Also fixed cost-health's one pre-existing implicit-any tsc error; the patch introduces zero new typecheck errors (remaining errors are the documented pre-existing baseline in untouched routes).

## Completed Milestone: Shopify Cost Audit, Read-Only (Patch 12B.2b)

- New read-only page `/app/erp/shopify-cost-audit` (route registered + nav link): pulls every Shopify product/variant on an explicit "Pull from Shopify" click (`?pull=1` — never on plain page load), matches them to ERP records, and compares Shopify's merchant-entered variant cost (InventoryItem.unitCost) to the most authoritative ERP cost.
- Pull mechanics: paginated read-only `admin.graphql` query, 50 products/page up to a 1,000-product cap, 100 variants/product; partial-result banners for throttling, the page cap, and >100-variant products. No Bulk Operation (that API is a mutation), no caching, zero database writes, no action export.
- Scope-resilient: the first page probes `inventoryItem { unitCost }`; on an access denial it automatically retries without the inventory block and shows the banner "Shopify cost/COGS access is unavailable — add/approve read_inventory ... then redeploy/reauthorize". Products, variants, prices, SKUs, and ERP matching all still work in degraded mode.
- `read_inventory` was ADDED to `shopify.app.toml` but is **not live until the owner runs `shopify app deploy` and re-approves permissions in the admin** (deliberately not run by the agent). Until then the page runs in degraded mode.
- Matching cascade (most specific wins, one shared lib `app/lib/shopify-cost-audit.server.ts`): variant GID (ProductRecipe.variantGid/shopifyVariantId/shopifyVariantIds, RecipeVariantRule.shopifyVariantGid, PricingRule.variantGid) > product GID/handle (ProductRecipe.productGid/shopifyProductId, ConfiguratorProduct.shopifyProductGid/shopifyHandle) > normalized SKU (VendorProduct.vendorSku, Material.sku, ProductRecipe.sku, RecipeVariantRule.sku, PricingRule.sku). Multiple distinct records = "Ambiguous — needs manual review".
- ERP cost authority order: engine-computed unit cost for matched quote-ready recipes (capped 50, per-recipe try/catch, priced at defaultQuantity) > VendorProductTier band (min-max) / defaultUnitCost > Material via the 12B.1a resolver (never purchaseCost) > ConfiguratorPricingRule costEach band by productType > PricingRule.unitCost (legacy display).
- Statuses with tolerance param (default ±5%, `?tolerancePct=`): Shopify cost missing / unavailable (scope) / ERP match missing / higher than ERP / lower than ERP / within tolerance / ambiguous / needs manual review. Summary cards, client-state filters, worst-delta-first sorting, on-screen cap 600 rows.
- Export: `?pull=1&format=csv` downloads one CSV row per variant (all rows, not just the on-screen cap) plus a Copy TSV clipboard fallback for embedded-iframe download quirks.
- Page banner states the governing caveat: Shopify cost is merchant-entered and may itself be wrong — a mismatch says where to pull the invoice first; invoice verification (12B.2a workbook work) decides truth.
- Rider fixes: registered the previously **unregistered** `/app/erp/cost-health` route (the page existed but was unreachable — 12B.1a's links to it 404'd) and added Cost Health + Shopify Cost Audit nav links; resolved the committed merge-conflict markers in `.gitignore` (union of both sides) and added `.shopify` + `.react-router/`; new `app/types/custom-elements.d.ts` declares the App Bridge `<s-app-nav>/<s-link>` elements, eliminating that whole pre-existing tsc error category (repo typecheck errors: 454 -> 398, zero new).
- Tests: 82 -> 97 passing (15 new in `tests/shopify-cost-audit.test.ts`: SKU/GID normalization, matcher precedence + handle + dedupe, ambiguity, cost-authority order, band delta math, exact tolerance boundaries, non-numeric statuses, CSV escaping). Pure logic lives in client-safe `app/lib/shopify-cost-audit-shared.ts` (the route component and tests import only this; the `.server` lib layers the Shopify pull + Prisma-parameterized index on top, so tests never construct Prisma against the production DATABASE_URL).
- Still not allowed / not built: any Shopify mutation, any ERP-database write from this page, any "sync cost" button (requires separate owner approval + write scope), Bulk Operations.

## Completed Milestone: Shopify Cost Audit Auth-Loop Fix (Patch 12B.2b.1)

- CORRECTION to 12B.2b: requiring `read_inventory` caused an embedded login loop in production — after `shopify app deploy`, the deployed config demanded the new scope while the installed token lacked it, so the graphql client's 401/403 handling threw a re-auth redirect on every Pull click that could never complete inside the iframe.
- `read_inventory` REMOVED from `shopify.app.toml` required scopes (no new required scope; `read_products` kept). Shopify research: InventoryItem is queryable with `read_products`; `InventoryItem.unitCost` may additionally require the staff "view product costs" granular permission — which a required scope cannot fix anyway. **Owner must run `shopify app deploy` again to publish the reverted scope list; the loop persists until that deploy.**
- Pull hardening (the mechanical anti-loop guarantee): `runProductsPage` now catches thrown redirect `Response`s from the graphql client and converts them into in-page access errors, so no redirect can ever escape the loader; field-level access denials that arrive alongside partial data now also trigger the degraded retry; if even the plain product query is denied, the page shows an error banner instead of redirecting.
- Degraded banner copy updated per owner wording: "Shopify cost/COGS access is unavailable. Inventory item cost may require product cost permission / granular Shopify permissions. Products, variants, prices, SKUs, and ERP matching still work."
- Everything else unchanged: read-only pull, no action export, no writes, no mutations, CSV/TSV export intact.

## Completed Milestone: Shopify Cost Audit Pull No Longer Escapes To Login (Patch 12B.2b.2)

- TRUE ROOT CAUSE of the persistent loop (scope revert in 12B.2b.1 was necessary but not sufficient): the Pull forms were plain lowercase `<form method="get">` elements and the CSV link was a raw `<a href>`. Those perform full document navigations inside the embedded iframe carrying only `pull=1&tolerancePct=...` — no shop/host/session-token context — so `authenticate.admin` at the top of the loader could not identify the session and rendered the login screen before any pull code (or its 12B.2b.1 hardening) ever ran.
- Fix: both pull forms are now React Router `<Form method="get">` (client-side navigation; App Bridge attaches the session token to the loader fetch — the exact pattern the Cost Calculator has used loop-free since 12B.1a). The server-side `?format=csv` path and raw CSV anchor are deleted; CSV now downloads client-side via Blob from the already-loaded rows (no navigation, no extra pull), Copy TSV unchanged. Loader returns up to 3,000 rows for export (`EXPORT_ROW_CAP`); the table renders the worst 600.
- Defense in depth: the loader's entire pull branch is wrapped in a try/catch — any escaped `Response` (301/302/303/307/308/401/403 or otherwise) or `Error` becomes the in-page banner "Shopify pull could not complete. The app stayed loaded instead of redirecting. Details: ..." (status/message only; never tokens). Combined with the 12B.2b.1 graphql-level Response catch, no redirect can leave this route from the pull path.
- Degraded cost mode unchanged: full query with `inventoryItem.unitCost` first, automatic retry without cost fields on denial, banner if even the plain product query fails.
- No scope changes this patch; still read-only end to end (no action export, no writes, no mutations).

## Completed Milestone: Shopify Cost Audit Cost-Factors Mode (Patch 12B.2b.3)

- Problem: the pull returned ~2,028 variants, mostly stock-bag configurator option combinations and other customer-facing sales variants — unauditable by a human. The page now defaults to **Cost factors only** and keeps the full audit behind explicit view modes.
- Six view modes (client-state buttons with counts): Cost factors only (default) / ERP matched / Missing Shopify cost / Ambiguous / Stock-configurator variants / All Shopify variants. The all-variant audit is preserved, not removed.
- Classification (`classifyAuditRow` in the shared lib, precedence order): (1) any SKU-level match into a cost table (VendorProduct/Material/ProductRecipe/variant rule/pricing rule) or variant-GID match to recipe/variant-rule/pricing-rule = cost factor — strongest evidence wins, so "Blank 4x5 bag" with a vendor SKU can never be buried as configurator noise; (2) configurator-only matches or stock-bag/configurator/4x5-named rows = stock/configurator noise; (3) any row with a Shopify cost = cost factor (either corroborates ERP or is a cost factor not yet entered in ERP); (4) cost-flavored text (blank/jar/bag/box/can/media/material/roll/ink/label/sticker/vendor/outsourced/pouch/tube) counts only when the row has a SKU; (5) everything else is hidden with an explicit reason: "No SKU and no Shopify cost", "Matched only by broad product mapping", or "No cost signals (customer-facing sales variant)".
- Seven summary cards: total variants pulled, cost-factor candidates, Shopify cost present, missing Shopify cost, ERP matched, ambiguous, hidden as stock/configurator noise. Page copy states the two jobs: Cost Factors mode verifies real cost inputs; All Variants mode is for storefront/configurator audits.
- CSV/TSV exports now respect the current view mode and carry three new columns (auditView / costFactorCandidate / hiddenReason); hidden rows show their reason inline in the table too.
- Tests: 97 -> 107 passing (10 new: classifier precedence incl. the Blank-4x5 protection, configurator-only and title-based noise, no-SKU hide/cost exception, Shopify-cost-without-ERP-match inclusion, broad-mapping hide, text-signal inclusion, view-mode filtering counts, summary counts).
- Still read-only end to end: no action export, no writes, no mutations, no scope changes.

## Completed Milestone: Master Audit + Nav & Safety Reorganization (Patch 13.0)

- MASTER AUDIT COMPLETED (read-only, before this patch): full inventory of every registered route, nav section, duplicate/legacy area, write surface, and cost source. Key findings now acted on or scheduled: five unregistered legacy ERP route files (recipes/setup/product-types/vendor-products/product-type-routes) plus three superseded compliance-webhook files are dead code; two routes ran Shopify mutations from their loaders on page visit; three generations of cost/pricing editors overlap (legacy ProductCost/PricingRule pages vs current Materials/Vendor Cost Book/Product Setup); the old wholesale calculator and legacy create-order duplicate current tools; dead schema (CostCalculator model, SourcedCostTier, mlPerSqft100, RecipeInkRequirement, RecipeMaterial.wastePct) awaits a migration batch.
- Nav reorganized into four groups expressed by ordering + label prefixes (the embedded flat nav has no section headers): unprefixed Daily Operations (Dashboard, Setup Wizard, Walkthrough, Quotes, Agent Review Queue, Production, Reports, Print Logs, RIP Imports, Print Intake, Cost Calculator); "Setup ·" (Product Setup, Add Product, Materials, Machines, Vendors, Vendor Cost Book); "Audit ·" (Cost Health, Shopify Cost Audit, Pricing Health, Configurator Audit); "Owner ·" (Admin Settings, Agent Security, Pricing Rules, Configurator, Configurator Sync, Manual Mapping, Jar Mapping, Shopify Links, Margin Review — Margin Review is newly linked but clearly owner-labeled; Agent Security moved from the staff area to Owner).
- Loader-mutation routes guarded: `/app/create-wholesale-discount` and `/app/create-configurator-cart-transform` (never nav-linked; URL-only) now require `?confirm=1` — without it they return a JSON warning ("Nothing was changed... re-open with ?confirm=1") and perform zero Shopify calls beyond auth; with it, behavior is exactly as before. Mutation code untouched.
- Owner-tool warning banner ("Owner / advanced tool — changes here can affect live pricing, mappings, or Shopify behavior.") added to the four highest-risk pages: Margin Review, Shopify Links, Configurator Sync, Pricing Rules. Remaining owner pages carry the nav label only; more banners can ride along with 13.1.
- STANDING RULE (owner decision): do NOT build multi-design/file groups (12B.1b), the Shopify product publisher, or any pricing-engine behavior change until cost verification is complete.
- Planned sequence: 13.1 retire/delete orphan legacy files + routes (wholesale calculator, ProductCost pages, create-order, migration report, dead compliance files) -> 13.2 Cost Verification Workbook (= 12B.2a plan) -> owner verification pass (invoices + T1-T7 known-job replays, results recorded here) -> 13.3 engine completeness (purchaseCost fallback, vendor-tier blank costing, stored-labor pricing; owner-approved, shipped together with before/after deltas) -> then preset deletion, 12B.1b, publisher track.
- Not touched in 13.0 (verified): quote/payment/production behavior, Cost Calculator math, pricing engine, Product Setup writes, api.agent.intake, schema/migrations, storefront/proxy routes; purchase/reorder reports remain unlinked as before (they were not in the nav).

## Completed Milestone: Retired Legacy Routes And Orphan Files (Patch 13.1)

- DELETED (verified unregistered and imported by nothing): the five pre-Product-Setup orphan pages `app.erp.recipes.tsx`, `app.erp.setup.tsx`, `app.erp.product-types.tsx`, `app.erp.vendor-products.tsx`, `app.erp.product-type-routes.tsx`; the three superseded compliance-webhook files `webhooks.compliance.customers-data-request.ts` / `customers-redact.ts` / `shop-redact.ts` (live compliance remains the registered `webhooks.compliance.ts` handling all three topics per the toml); and the one-time `app.erp.stock-bag-migration-report.tsx` (registration removed too — recreatable from git history if ever needed).
- REDIRECTED (registrations kept so bookmarks land on successors; loader AND action redirect so stray POSTs can never write): `/app/wholesale/calculator` -> `/app/erp/cost-calculator` (the old calculator could save duplicate quote drafts — that path is now closed); `/app/product-costs` -> `/app/erp/materials` (the `/app/erp/product-costs` shim re-exports default/loader/action from it, so the redirect module keeps all three exports and the shim inherits the redirect); `/app/create-order` -> `/app/quotes` (retirement pre-authorized by the Patch 4 milestone note; order creation is exclusively the gated Quotes / CRM flow).
- Cost Health nav links fixed: the dead "Product Type Routes" link (404 since that page was never registered) now points to Product Setup; the old wholesale "Product Cost Calculator" link removed (the ERP "Open Cost Calculator" link already exists).
- Core paths untouched (verified by scan): Quotes / CRM, Production, Product Setup, Cost Calculator, recipe pricing engine, api.agent.intake, schema/migrations, Shopify — zero edits, zero calls. The `ProductCost`/`PricingRule` tables and all other schema remain frozen until the planned migration batch.
- Side effect: deleting the orphan pages and rewriting the legacy calculator/product-costs pages removed 90 of the documented pre-existing typecheck errors (repo total 398 -> 308; zero new; net -6,502 lines of dead code).
- Next planned: 13.2 Cost Verification Workbook (the 12B.2a plan) -> owner verification pass (invoices + T1-T7 replays) -> 13.3 engine completeness (owner-approved) -> preset deletion -> 12B.1b design groups -> Shopify publisher track.

## Completed Milestone: Unconditional Legacy Redirects (Patch 13.1.1)

- Problem after 13.1 deploy: `/app/wholesale/calculator`, `/app/product-costs`, and `/app/create-order` showed the Shopify login screen instead of redirecting.
- TRUE ROOT CAUSE (not the redirect files — they contained zero auth calls): all four legacy paths were registered as CHILDREN of the `/app` layout route, and the layout's own loader calls `authenticate.admin`. On a direct visit React Router runs the parent layout loader too, so the layout's auth bounce fired before the child's redirect could matter.
- Fix: the four registrations (`app/wholesale/calculator`, `app/product-costs`, `app/erp/product-costs`, `app/create-order`) moved OUT of the `/app` layout to top-level routes — the same proven pattern as the confirm-gated create-discount/cart-transform routes. No auth runs on the legacy URLs; they redirect unconditionally, forwarding any query params (shop/host/embedded context) so the successor page authenticates in one hop. Successors then enforce auth normally.
- Redirect modules remain pure: no authenticate, no db, no Shopify, loader+action both redirect, default export kept for the product-costs shim.
- Next planned: 13.2 Cost Verification Workbook.

## Completed Milestone: Cost Verification Workbook (Patch 13.2)

- New read-only page `/app/erp/cost-verification` (nav: "Audit · Cost Verification"): the instrument for the owner's invoice verification pass. Purpose copy: "This page verifies the cost data feeding quotes, calculator, and production. It does not update prices, products, Shopify, or recipes." Zero writes, zero Shopify calls, no action export.
- Eleven sections: header warning (Shopify = helper only; seeded != proof), nine readiness cards (blank/material/ink/machine+labor/vendor tiers/RIP/known-job tests/criticals/warnings), master cost-source table (category, source, value/range, confidence, problem, verify-against, fix link), blank-item detail (per-vendor-product tier bands + MOQ), print-media detail ($/sqft + unit pair), ink detail (per-channel cost/ml + usage + fingerprint flags), finishing/prepress/packout + Shopify explanation, known-job replay checklist, and ordered next actions ending with the frozen sequence (engine completeness -> 12B.1b -> publisher).
- Provenance/confidence (no schema): `[VERIFIED yyyy-mm-dd inv#]` notes marker = Verified (outranks everything, interim convention documented on-page); value + cost history / plain notes = Manual; seed/preset notes text or fingerprint constants ($156.99/750ml Roland, $190/1000ml Mimaki, 0.0075 usage, $5/hr, 40% coverage, 15% allowance, $0.08/$0.05 overheads) = Seeded/estimated; no usable value = Missing. Machines/ink channels have no notes field, so their Verified stamps wait for the schema patch (documented on-page).
- Criticals: no-cost vendor products, purchaseCost traps, missing $/sqft, roll media without dims, enabled channels without cost/ml, machines without hourly cost. Warnings: every seeded fingerprint, non-monotonic vendor tiers (cost rising with quantity), flat-Material copies drifting outside vendor tier bands, stored-but-unpriced recipe labor, default estimating assumptions, costReviewNeeded flags, legacy PricingRule/ProductCost/SourcedCostTier rows, no RIP actuals yet.
- Known-job replay tests T1-T7 render as prefilled Cost Calculator links built in the loader from real record ids (3oz/4oz vendor items, holographic material, 4x5 bag, a tiered item for blank-only); real label dimensions are deliberately left for the owner to enter. T4 (multi-design) is a pending placeholder until 12B.1b; T7 (outsourced) routes to Product Setup's readiness price test because outsourced recipes price through the engine. Results are not stored yet - record them in this doc.
- Client-side CSV export (categories + issues + replay rows) and a print-friendly checklist button; deep links to Materials, Machines, Vendors, Vendor Cost Book, Product Setup, Cost Calculator, Cost Health, Shopify Cost Audit, Print Logs, RIP Imports. Cross-links added from Cost Health and Shopify Cost Audit (one line each).
- New client-safe lib `app/lib/cost-verification-shared.ts` (fingerprints, confidence classifier, tier sanity check, replay builder — pure and unit-tested); DB queries are bounded loader reads. Tests: 107 -> 119 passing (12 new).
- Deferred as planned: schema-backed verifiedAt/By/Source columns (migration batch), storing replay results, any engine/preset changes.

## Completed Milestone: Owner Cost Checklist Export (Patch 13.2.1)

- New "Download Owner Cost Checklist CSV" button on `/app/erp/cost-verification` (same route, no new registration; the 13.2 audit CSV remains as "Download audit CSV"). Client-side Blob download — no navigation, no writes, no Shopify.
- One row per cost fact, 15 columns: category, item name, vendor, current app cost, unit, tier min qty, tier max qty, MOQ, cost source table/model, confidence, issue/warning, verify against, fix page, OWNER STATUS (blank), OWNER NOTES (blank).
- Row groups: VendorProduct flat costs (one row each); VendorProductTier (one row PER TIER with min/max/MOQ); print media $/sqft; ink/coating materials per ml; blank-material flat copies (flagged "duplicate of vendor tiers" when a tiered vendor product shares the SKU); machine hourly rates; MachineInkChannel per-channel cost/ml with seeded-fingerprint flags; the Cost Calculator's hardcoded assumptions ($25/hr labor, $8/hr machine input, the seven ink profiles, application/cutting/prepress/packout heuristics, 10% default waste) as explicit seeded rows; plus context-only rows for recipes and legacy PricingRule/ProductCost/SourcedCostTier counts.
- Owner tier rule encoded (`tierPolicy`): Miron items (vendor MIRON or name match) are expected tiered — their tier rows carry no flag; non-Miron items WITH tiers get "Unexpected tiers — owner says only Miron should be tiered unless confirmed."; non-Miron items with no usable flat cost get "No usable flat cost — enter one via Vendor Cost Book."; a Miron item with neither tiers nor cost gets its own flag.
- Placeholder rule (`looksLikePlaceholder`): template/placeholder/sample/test (word-boundary) in name/SKU/notes, plus the 5oz jar special case (cost-only placeholder per CLAUDE.md) — issue "Possible placeholder — owner decide: delete, disable, or fill real cost." Advisory only; OWNER STATUS records the decision.
- Loader change is read-only: materials select adds `vendor`; checklist rows are assembled server-side from data already fetched.
- Tests: 119 -> 126 passing (7 new: tier policy, placeholder detection incl. word-boundary and 5oz cases, exact issue wording, exact 15-column header order, row serialization with blank owner cells, null-cell handling, assumption rows).
- Next: owner runs the checklist against invoices (Miron spreadsheet compare is planned as 13.2.2 — client-side paste-and-diff against VendorProductTier rows).

## Completed Milestone: Approved Cost Data Update Tool (Patch 13.2.2)

- FIRST WRITE FEATURE on the Cost Verification page, owner-gated: new "Approved Cost Updates (owner-only)" card at `/app/erp/cost-verification` applies the owner-approved cost truth list (2026-07-17). Nothing updates on deploy or page load — the card is a read-only preview (status per item: already correct / will update / missing record / ambiguous / manual review / do not update, with current vs approved values and exact per-tier changes) until the owner types `APPLY VERIFIED COSTS` and presses Apply.
- Apply safety: the action re-evaluates matching server-side (never trusts the client), requires the exact phrase, and updates ONLY unambiguously matched `VendorProduct` + `VendorProductTier` rows in one transaction. Matching is exact vendorSku first, then a unique anchored name match with template records (`Template|Outsourced|Stock Bag` names) excluded so e.g. "Template - 4x5 Outsourced Stock Bag" can never be mistaken for the real 4x5 blank bag. Zero Shopify, quote, production, recipe, engine, or schema writes.
- Approved truth encoded in `app/lib/approved-cost-updates.server.ts`: five Miron jars tiered (jar + normal SAN lid; **only 100ml tall differs from seeded data**: 2.86/2.63/2.41/2.22/2.07 -> 2.78/2.54/2.31/2.14/1.99); SAFECARE jars flat (0.50/0.62/0.60/0.65; 5oz 0.60 as cost-only placeholder, quote status untouched); blank bags flat (4x5 0.09 — SUPERSEDED 2026-10-08, now $0.11; 4x6 0.10, 14x16/pound 1.00); DTP 4x5x2 pouch tiered (0.7138/0.4744/0.4029/0.3458/0.3117). Do-not-update: DTP 4x6x2 pouch (no pricing yet), Miron black metal lids (future optional add-on, never default). Manual review: both Template placeholder items.
- Verified markers appended to VendorProduct notes on apply (`[VERIFIED 2026-07-17 owner-approved ...]` per group); tier rows get "Owner-approved 2026-07-17" notes. Flat items with a single all-range tier row have that row updated in place; a flat-approved item with MULTIPLE tiers is demoted to manual review instead of silently flattened. Missing records (likely the bags and DTP pouch) are NOT auto-created in this patch — they show "missing record — manual create/review" and should be entered via the Vendor Cost Book, after which the preview will pick them up for marker/cost alignment.
- Tests: 126 -> 132 passing (6 new: exact confirmation phrase, pinned truth numbers incl. the 100ml-tall correction and DTP table, sku-then-name matching, template exclusion, ambiguous/missing behavior, 100ml-tall drift detection with change summaries and 50ml no-op proof).
- After the owner applies: re-download the Owner Cost Checklist to confirm Miron rows show Verified; then the T1-T7 replays become meaningful against verified data.

## Completed Milestone: Blank Bag + DTP Cost Records (Patch 13.2.3)

- Extends the 13.2.2 Approved Cost Updates tool with a "Will create" path: when an approved blank item has NO clean matching record, apply now CREATES the VendorProduct (same phrase gate `APPLY VERIFIED COSTS`, same server-side re-evaluation, same single transaction; nothing runs on deploy or page load).
- Creation is limited to the four owner-approved blanks with explicit creation specs: "4x5 Blank Bag" ($0.09 flat — SUPERSEDED 2026-10-08, now $0.11), "4x6 Blank Bag" ($0.10 flat), "14x16 Blank Bag" ($1.00 flat), "DTP 4x5x2 Blank Pouch" (tiered 1000-2499 $0.7138 / 2500-4999 $0.4744 / 5000-7499 $0.4029 / 7500-9999 $0.3458 / 10000+ $0.3117). Field shape proven safe by the Vendor Cost Book push + jar seed: shop/name/productType/vendor/vendorSku/moq(1)/defaultUnitCost/active/notes (+ nested tier rows for the pouch). Vendor is "Vendor TBD" per owner instruction (no real vendor guessed); productTypes use existing conventions ("bag", "dtp_bag").
- FLAT-VS-TIER DOCUMENTATION (rule I): the app does NOT require one-row tiers for flat items — calculator, Shopify Cost Audit, and the outsourced engine path all fall back to `defaultUnitCost` when no tiers exist, so the bags are created genuinely flat with zero tier rows. (Existing records that already have a single all-range tier row keep it, updated in place — 13.2.2 behavior.)
- Created vendorSkus reuse the calculator preset ids (`preset:blank-4x5-bag`, `preset:blank-4x6-bag`, `preset:pound-bag`, `preset:dtp-4x5x2-pouch`), so the stale hardcoded calculator presets for the 4x5 and pound bags auto-hide the moment the records exist (12B.1a supersede rule) — two more code presets retire themselves.
- Rules preserved: match by exact vendorSku then unique anchored name; one clean record with a blank cost is UPDATED not duplicated; ambiguous = no action; template/placeholder names are excluded from matching and stay manual review; DTP 4x6x2 stays do_not_update (no pricing, not activated, not verified); Miron/SAFECARE items have no creation specs (if somehow missing they stay missing_record). Verified markers appended on create/update.
- Tests: 132 -> 139 passing (7 new via the exported `evaluateApprovedItem`: pinned creation specs incl. Vendor TBD + preset SKUs, will_create for flat bag and tiered pouch, missing_record without a spec, blank-cost record updated not duplicated, template stays manual review, 4x6x2 stays do_not_update).
- After the owner applies: bags + pouch exist verified; the Owner Cost Checklist shows them; T3 (sticker bags) and blank-item replay tests become meaningful; remaining cost blockers shift to ink/machine/labor verification.

## Completed Milestone: Roll Material + Ink Cost Verification (Patch 13.2.4)

- Extends the Approved Cost Updates tool to two new record families with the same gate (preview-only on load, exact `APPLY VERIFIED COSTS` phrase, server-side re-evaluation, one transaction): Material rows and MachineInkChannel rows. Raw material costs only — waste, labor, machine speed, gloss layers, setup, and ink-usage profiles remain separate factors and are untouched.
- Roll materials (unique name match, template-excluded, full-precision values stored, never pre-rounded): Poseidon matte 213/675 = $0.3156/sqft (54in x 150ft), Poseidon gloss same, Holographic 488/683.33 = $0.7141/sqft (50in x 164ft), Banner Vinyl 140/472.5 = $0.2963/sqft (54in x 105ft). Updates set purchaseCost + roll dims + calculatedUnitCost + costPerUnit (Materials-page convention), clear costReviewNeeded, append the `[VERIFIED 2026-07-17 owner-approved roll/ink cost]` marker, and write a MaterialCostHistory row (old -> new, reason "Owner-approved roll cost (13.2.4)").
- Banner Vinyl is the only material creation (field shape proven by the Materials page create path): name "Banner Vinyl", type "banner", sqft base, roll purchase, vendor "Vendor TBD".
- Ink materials use BRAND-GROUP matching (`material_group`): every non-template ink material row matching /mimaki/ or /roland|lg-540|eco-uv/ updates to the approved per-ml cost (Mimaki 176/1000 = $0.1760/ml; Roland 149/750 = $0.19867/ml) — works whether the DB has per-type rows or one combined row per brand. Zero rows = missing_record; ink materials are never created (machine channels are the engine's source).
- Machine ink channels (`ink_channels` group per brand): all ENABLED CMYK/White/Gloss(Clear-named) channels of the single matching machine update costPerMl + cartridgeCost/Ml (Mimaki $176/1000ml, Roland $149/750ml); disabled and 'other' slots are skipped; two machines matching one brand = ambiguous, nothing updates. Channels have no notes field — the verified marker for them waits for the schema patch (shown as a note).
- `evaluateApprovedItem` now takes an EvalContext {vendorProducts, materials, machines}; vendor-product behavior (13.2.2/13.2.3) is unchanged.
- Tests: 139 -> 147 passing (8 new: full-precision cost pins incl. 213/675 exactness, Poseidon 0.2889 -> will_update with purchase details, already-correct roll with marker, Banner-Vinyl-only creation, ink group handling both row layouts, zero-row group = missing, Mimaki channel drift with disabled-slot exclusion, two-Roland ambiguity).
- After the owner applies: rolls + ink verified; remaining seeded-cost warnings shrink to machine hourly rate, labor/application heuristics, usage-rate calibration (13A), and sell-tier re-derivation via the T1-T7 replays.

## Completed Milestone: Warning Cleanup + Known Job Replay Prep (Patch 13.2.5)

- Reporting-only patch: no cost data changed, no new apply/write behavior, no schema. Cleans the Cost Verification workbook's false-positive warnings and rebuilds the replay section as the owner's seven-slot prep sheet.
- Warning cleanup (checklist builder + shared `tierPolicy`): (1) DTP 4x5x2 is now in the expected-tiered policy alongside Miron — its approved tier rows no longer flag "Unexpected tiers" (DTP 4x6x2 stays expected-flat); (2) a `[VERIFIED ...]` marker suppresses the unexpected-tiers warning entirely — verification IS the owner confirmation the warning asks for; (3) one-row tiers (the app's flat-storage convention, e.g. seeded SAFECARE jars) downgrade to the informational `SINGLE_TIER_FLAT_NOTE`, and even that disappears once the record is verified.
- Warnings intentionally KEPT: truly unexpected multi-tier non-approved items, DTP 4x6x2 unverified/do-not-update, both Template placeholders (manual review), seeded ink-usage-per-sqft assumptions (raw $/ml is verified; usage is NOT), the $5-vs-$8 machine hourly conflict (no value picked yet), estimated labor/application timing heuristics, non-monotonic tier sanity check, flat-Material-copy drift vs vendor tiers (true positive after the Miron 100ml-tall correction), and known-job replay 0/7.
- New "Remaining calibration work" section near the top: verified list (jars, blank bags, DTP 4x5x2 tiers, roll media at 0.3156/0.3156/0.7141/0.2963 per sqft, ink at 0.1760/0.1987 per ml) vs still-needs list (ink usage per sqft -> 13A, machine hourly rate, print speed/setup, labor/application timing, replay 0/7).
- "Known Job Replay Prep" rebuilt to the owner's seven slots: T1 600x3oz jar labels, T2 600x4oz, T3 1000x4x5 sticker bags, T4 DTP 4x5x2 pouch tier test (prefilled at 2,500 -> must price $0.4744; re-run at boundaries), T5 banner vinyl (real-size math check vs $0.2963/sqft), T6 heavy-white ink job (usage calibration vs verified $0.176/ml), T7 spot-gloss multi-layer (usage + speed). Each slot shows the 12 record fields (job name, quantity, product/material, label/art sqft, finish, estimated app cost, actual material, actual ink/RIP, actual labor min, actual machine min, variance, owner notes) as read-only fill-in boxes — results are recorded on a printout or in this doc until a schema-backed replay log is approved. Prefill links resolve live record ids; T6/T7 always link (profile-only).
- Tests: 147 -> 151 passing (rewritten replay suite for the new slots incl. prefill/degrade/12-field template cases + tier-policy DTP case + single-tier note wording + verified-DTP already-correct proof).

## Completed Milestone: Labor Standards Foundation (Patch 13A.1)

- Reporting/foundation only: owner-approved labor standards added to the Cost Verification workbook and Owner Cost Checklist CSV. NO data writes, no new apply workflow, no calculator math, engine, quote, production, or schema changes — the calculator still uses its old code heuristics until a separate approved wiring patch.
- Standards recorded FULL PRECISION in `LABOR_STANDARDS` (`app/lib/cost-verification-shared.ts`), owner-approved 2026-07-17:
  - Art setup $25/hr ÷ 3 designs/hr = $8.3333/design; Print setup $25/hr ÷ 25 = $1.00/design; Cut setup included in art setup ($0 extra).
  - Cutting = MACHINE-based (printer/cutter, not hand labor): 25 cm/s setting, conservative 12.5 cm/s effective estimate; cost basis will be cutter time later, not wired yet.
  - Weeding $20/hr ÷ 15 sheets/hr = $1.3333 per 54x54 sheet; Jar application $20/hr ÷ 100 = $0.20/jar; 4x5 bag application $20/hr ÷ 180 = $0.1111/side (front+back $0.2222/bag); 14x16 bag application $20/hr ÷ 20 = $1.00/side (front+back $2.00/bag); Packout $20/hr ÷ 10 = $2.00 per packout unit/order box.
  - Gloss/white setup $25/hr ÷ 3 = $8.3333/setup — setup LABOR only; white/gloss ink usage profiles unchanged.
- New "Labor Standards" section on `/app/erp/cost-verification`: hand-labor table (task, hourly, min speed, basis, calculated unit cost, "Verified / Owner-approved standard" badge, notes), a separate machine-based cutting block, and the framing line "Labor is owner-standard based. Ink, media, print time, and cut time will come from RIP/machine actuals later."
- Remaining Calibration Work now leads with "Labor standards entered / owner-approved — but NOT wired into the calculator yet, and still need actual job replay validation"; Known Job Replay Prep references the standards for hand-checking labor lines (differences vs the calculator's old heuristics are expected and worth recording).
- Owner Cost Checklist CSV: ten new "Labor standard (owner-approved)" rows (cost, unit basis, source shows the hourly÷speed derivation and the not-wired caveat; hand tasks show the new "Verified / Owner-approved standard" confidence, machine cutting shows n/a; notes carry the cut-setup-included, machine-based-cutting, and labor-only-gloss caveats). No existing rows removed.
- Tests: 151 -> 156 passing (5 new: ten-task inventory, full-precision unit-cost pins, cut-setup/cutting machine rules, gloss-labor-only wording, owner_standard CSV label).
- Next wiring decision (owner-approved patch later): replace the calculator's hardcoded application/cutting/prepress/packout heuristics with these standards, then validate via T1-T7 replays.

## Completed Milestone: Calculator Labor Wiring Preview (Patch 13A.2)

- Read-only preview comparing the calculator's CURRENT hardcoded labor rules against the 13A.1 owner standards — the calculator's live output is deliberately unchanged (verified: only a static note added to its estimate panel). No writes, no apply workflow, no engine/quote/production/schema changes.
- Current rules are MIRRORED exactly, never guessed (`CURRENT_CALC_LABOR` in the shared lib documents the source functions in app.erp.cost-calculator.tsx): $25/hr, jar 10s + 10 min setup, bag 10s/side + 5 min setup, prepress basic 15 min, gloss/white setup $0. The future wiring patch replaces the calculator's rules and deletes this mirror; a test pins the mirror so drift is caught.
- Rule-by-rule table: five comparable rules (jar app ~2.9x higher under the standard, 4x5 bag/side, 14x16 bag ~9.6x higher, design setup $6.25/job -> $9.3333/DESIGN, gloss/white setup $0 -> $8.3333) and three "needs calculator wiring review" rows where the bases differ and are never silently converted: Cutting (hand labor vs cutter time at 12.5 cm/s effective), Weeding (per unit vs per 54x54 sheet), Packout (per product unit vs per order box).
- Sample scenarios (labor portion only; media/ink/machine untouched): T1/T2 600 jar labels current $52.08 -> owner $129.33 (+$77.25, +148.3%; application alone 600 x $0.20 = $120.00); T3 1,000 4x5 bags front-only -> application $111.11; T3b front+back -> $222.22; T5 banner (setup-only change $6.25 -> $9.33); T7 gloss test adds the $8.33 gloss/white setup labor the live calculator charges nothing for (ink usage unchanged). Scary jumps shown deliberately.
- Staff readiness summary added: raw costs verified; labor standards verified; labor NOT live in calculator (estimates generally under-charge labor vs standards); RIP actual automation not built; normal jobs staff-estimable with owner review; complex white/gloss/heavy-coverage jobs still owner-review-only.
- Cost Calculator got a single static read-only note under the estimate: "Owner labor standards preview is available in Cost Verification. Current estimate still uses existing calculator labor rules." No output, math, submit, or field changes.
- Owner Cost Checklist CSV: new context row "Labor Wiring Preview (13A.2) — preview exists but is NOT live"; the 13A.1 labor-standard rows and the hardcoded-heuristics assumption rows remain.
- Tests: 156 -> 162 passing (6 new: mirror pins, T1 exact math incl. +148.3%, T3/T3b $111.11/$222.22, T7 gloss-setup-only, needs-wiring-review task list, scenario set coverage).
- Next: owner reviews the preview numbers, then approves the actual wiring patch (calculator labor rules replaced by the standards, mirror deleted, T1-T7 replays re-run as validation).

## Completed Milestone: Owner Labor Standards Wired Into Cost Calculator (Patch 13A.3)

- FIRST ESTIMATE-CHANGING labor patch, scoped strictly to the Cost Calculator path. Owner-approved standards are LIVE for comparable lines; quote/pricing-engine impact = ZERO, proven by the import graph: the new helpers live in `cost-calculator.server.ts` as NEW exports only, and that lib is imported solely by the calculator route, the Cost Verification workbook, and the read-only Shopify Cost Audit — quotes price through `recipe-pricing.server.ts`, untouched.
- WIRED (all-in per-unit dollar rates replace seconds x $25/hr; no separate application setup minutes): jar application $0.20/app (all apply-jar items incl. Miron/SAFECARE/soda can); 4x5 bag $0.1111/side; 14x16/pound bag $1.00/side (sides = label lines, so front+back = 2 lines doubles it); design setup — every preset prepress mode now charges art $8.3333 + print $1.00 = $9.3333 per design (1 design default; cut setup included per the standard; "custom" remains a user override; "none" remains $0; old prepressRule deleted); gloss/white setup $8.3333 once per job whenever any line prints white/gloss (estimated profile or actual RIP white/clear ink) — LABOR ONLY, ink usage profiles untouched, shown as its own estimate line.
- NOT wired (kept on previous calculator rules with review-needed notes, per owner instruction — no safe basis exists): cutting (no cut-length/machine-time model; 12.5 cm/s effective estimate recorded for later), weeding (per-unit seconds vs per-54x54-sheet basis), packout (per-product-unit vs per-order-box basis). Also legacy by design: oz/generic bags without a size signal, boxes, tubes, label sets (no owner standard given — never guessed).
- Calculator UI: v2.1 header; green "owner labor standards are now live for comparable labor lines" note (replacing the 13A.2 preview note) that also names cutting/weeding/packout as under review; estimate table shows "Application labor (owner standard): N apps x $rate/app" and a dedicated "Gloss/white setup (labor only)" row; line breakdown and shared-costs sections show the per-app rates so the owner can see labor changed.
- Cost Verification updates: the 13A.2 preview section is now the green "comparable standards are LIVE (13A.3)" historical before/after record (previous-vs-live columns, LIVE badges; review rows unchanged); Remaining Calibration says labor is partially live; staff readiness updated (comparable labor ✅ live, cutting/weeding/packout ⚠️ review); Labor Standards section notes which rows are live; Owner Cost Checklist context row updated to the live wording and the assumption rows note what was replaced. Labor standard rows remain Verified.
- Estimate impact (as previewed in 13A.2, now real): 600 jar labels labor $52.08 -> $129.33; 1,000 4x5 bags front-only application $111.11, front+back $222.22; white/gloss jobs gain the $8.33 setup line. Raw material/ink/vendor data, ink usage profiles, RIP logic, and Shopify untouched.
- Tests: 162 -> 167 passing (5 new in the calculator suite: WIRED_LABOR pins, mode/item rate mapping incl. oz-bag/box/label-set legacy nulls, the 120/111.11/222.22 scenario math, design-setup preset/none/custom behavior, gloss/white apply logic; verification suite updated in place: five rules assert LIVE-since-13A.3, review trio unchanged).
- Next: run the T1-T7 replays against the live standards, record results here, then decide cutting/weeding/packout wiring and the engine-completeness patch.

## Completed Milestone: RIP Actual Cost Automation Audit + Plan (Patch 13A.4)

- Docs-only audit patch: full plan in `docs/GSO_RIP_ACTUAL_COST_AUTOMATION_PLAN.md`. Zero app-code changes, zero writes, zero Shopify.
- HEADLINE FINDING: the automation substrate largely EXISTS. `PrintLogEntry` already stores machine, media, sqft, per-channel ink ml (cmyk/white/gloss), print minutes, timestamps, and nullable `productionJobId`/`productionJobItemId` links; `api/rip-imports/upload` ALREADY matches RIP rows to `ProductionJob.jobTicket` and tracks matched/unmatched counts; `ProductionJobItem` carries `ripJobName` + `costSnapshot`/`priceSnapshot` (the stored estimate for variance); `ProductionJob` has a full manual actual-cost block; `ProductionMaterialUsage` already allows `source: "print_log"`; the intake watcher already embeds ticket + ROUTE (machine) into RIP filenames via a config-driven hot-folder map. In-app actual ink DOLLARS are computed nowhere yet but are now exactly computable (verified 13.2.4 $/ml x channel ml) with no schema.
- Phased plan (no schema until 13A.8): 13A.5 read-only Actual Cost Dashboard (ink/media/machine-time $ per matched row + per-ticket rollups); 13A.6 matching hardening (re-match + ripJobName secondary key + unmatched review, gated writes to existing link columns); 13A.7 estimated-vs-actual variance report (gated "pull actuals" writing ProductionMaterialUsage print_log rows + ProductionJob actual fields; $ and % variance, margin vs margin); 13A.8 calibration recommendations with owner APPLY-phrase approval (observed ml/sqft vs seeded 0.0075 and the $/sqft profiles; small schema for snapshots); 13A.9 Roland/Mimaki routing warnings.
- MACHINE ROUTING RULE recorded (documentation only, no behavior change): ROLAND tag -> Roland LG-540; no tag -> Mimaki UCJV300-130; Mimaki treated as CMYK-only for routing/pricing; white/gloss without the ROLAND tag warns (later blocks). The watcher config's routes[].match already supports this; finish-presets already encode preferredMachine per finish.
- Shop-computer collection list recorded in the plan doc: VersaWorks job-log CSV sample + hot folder, RasterLink job result files + per-channel confirmation, the off-repo NAS sync script `gso-sync-quote-rip-results-to-app.ps1` (its ink $/ml constant must be recorded and the script committed to tools/), intake watcher config, cutter log existence check.
- Owner principles pinned: initial quotes stay conservative; actuals flow automatically post-print; the app recommends calibrations but NEVER changes pricing assumptions without owner approval.

## Completed Milestone: Read-Only Actual Cost Dashboard (Patch 13A.5)

- New read-only page `/app/erp/actual-costs` (registered + nav "Audit · Actual Costs"): turns existing PrintLogEntry rows into actual dollars. No action export, zero writes, no Shopify, no calculator/engine/production changes.
- Ink cost is computed from the VERIFIED database channel costs (13.2.4), never hardcoded: per-brand CMYK/white/gloss $/ml built from Machine ink channels; machine attribution by log machine name -> RIP software (VersaWorks=Roland, RasterLink=Mimaki) -> the ROUTE token the intake watcher embeds in job names. Unattributable rows get a loud warning and a null ink cost — nothing is guessed. Channel-split-unknown rows price total ml at the CMYK rate with an explicit note.
- Machine time cost shown at BOTH $5/hr and $8/hr (owner has not picked; formula minutes/60 x rate). Summary cards: production row count, matched/unmatched, date range, total ink ml, calculated ink cost (marked partial when any row was uncostable), print minutes, both machine costs, GSOQ count, and the channel rates in use.
- Per-row table (latest 200 of up to 500): date, machine, RIP job/ticket, media (+ display-only Material name-match with $/sqft and possible media cost — unique match only; ambiguous/none warn; NOTHING persisted), sqft, minutes, CMYK/white/gloss/total ml, ink cost, both machine costs, match status badge (matched / potentially matchable / quote-rip / missing ticket), warnings.
- Per-ticket rollup for matched + potentially-matchable rows: totals, partial-ink flag, machines/media seen with multiple-machine and multiple-media warnings, production job info (customer/status/quoteId) with a Production link.
- Warnings implemented per spec: no channel cost, media unmatched/ambiguous, no ticket match, missing minutes, missing ink ml, multi-machine/media per ticket, and the ROUTING warning for white/gloss ink on Mimaki (business rule: Mimaki is CMYK-only; warn-only in 13A.5, documented in a banner with the ROLAND-tag rule).
- GSOQ quote-time results shown in their own section (file, date, cc, RIP seconds, NAS-computed ink $) with the explanation that they are quote-time pricing inputs, priced by the off-repo NAS constant, distinct from production actuals.
- New pure lib `app/lib/rip-actual-costs.server.ts` (data passed as params) with client-safe constants split into `rip-actual-costs-shared.ts` (the component imports rates/status labels there — same server-bundle pattern as the other dashboards). Tests: 167 -> 177 passing (10 new: brand rates from channels, attribution chain, ink/machine cost math at both rates, no-attribution null + warning, missing-channel exclusion warning, Mimaki white/gloss routing flag, missing ml/minutes warnings, match statuses, media unique/ambiguous/none, ticket rollup with multi-machine/media flags).
- Next per the 13A.4 plan: 13A.6 matching hardening (gated), 13A.7 estimated-vs-actual variance, 13A.8 owner-approved calibration, 13A.9 routing enforcement — plus the shop-computer collection list (VersaWorks/RasterLink samples, NAS sync script).

## Completed Milestone: RasterLink Parser + Safe Upload Integration (Patch 13A.6A)

- `api/rip-imports/upload` now imports RasterLink result CSVs: KEY_* header sniffing routes them to a dedicated branch; the VersaWorks parser path is byte-identical (its code was not modified, only wrapped). New pure module `app/lib/rasterlink-parse.server.ts` (no Prisma/network).
- Validated ink conversion pinned by tests (owner-confirmed): JobInfo codes 1/2/3/4 = C/M/Y/K, raw value / 1000 = cc per arranged item; the confirmed example (C 0.067, M 0.070, Y 0.014, K 0.017; per-item 0.168 cc x 40 arranged = 6.72 cc) imports with `inkBasis: "rasterlink_rounded_per_item_estimate"` — a rounded per-item estimate, NEVER represented as exact measured ink (RasterLink's internal UI total is higher precision, e.g. 7.005 vs 6.72). Individual channels, per-item values, arrange count (and an arrangeAssumed flag when missing) are preserved in rawRow. Repeated W/Cl channels are summed.
- Semantics guarded: blank KEY_INKUSE imports with `inkBasis: "missing_inkuse"` (never zero-faked — the dashboard's missing-ink warning fires); RIP duration NEVER populates printMinutes (print timestamps only; RIP times/minutes recorded in rawRow with `timingBasis`); print and cut rows are distinct entries (`status` = `print:<result>` / `cut:<result>`; cut/vec timestamps + minutes live in rawRow until the schema batch adds cut fields).
- Conservative matching: `decideMatch` attaches ONLY on exactly one `ProductionJob.jobTicket` hit; zero = unmatched; two+ = unmatched with `matchFlag: "ambiguous_ticket_needs_review"` in rawRow — never the silent first match. Ticket extraction understands watcher-renamed files (first underscore segment) with the legacy greedy pattern as fallback.
- Duplicate protection, no schema: file-level (sha256 content marker stored in `PrintLogImport.notes`, exact fileName + marker startsWith match, PROCESSED imports only so crashed partial imports can be retried) + row-level (natural-key findFirst on plain queryable columns: shop + printerSoftware "rasterlink" + sourceJobName + status + startedAt/completedAt, with inkMl joining the key when both timestamps are blank). A forensic resultKey hash is stored inside rawRow but never queried (per the no-rawRow-query rule).
- Imported rows surface automatically through the existing 13A.5 Actual Cost Dashboard (printerSoftware "rasterlink" attributes to Mimaki). No calculator, engine, quote, production, dashboard-logic, or schema changes.
- Tests: 177 -> 195 passing (18 new: header detection incl. VersaWorks non-match, the confirmed CMYK example, JobInfo converter, repeated W/Cl summing, blank-INKUSE presence, the 6.72 estimate row with flags, RIP-only timing, cut-only rows, arrange-assumed flag, natural-key equality/divergence, blank-time ink-key case, file hashing, zero/one/many matching, ticket extraction). The endpoint's 2 pre-existing tsc errors (untouched VersaWorks union access) remain; zero new (stash-verified).
- Deferred to 13A.6B+: the Windows watcher script, JobInfo.ini blank-INKUSE fallback wiring, ambiguous/unmatched review UI, re-match tooling.

## Completed Milestone: Automatic RasterLink Watcher + Import Audit Reliability (Patch 13A.6B)

- New `tools/gso-rasterlink-sync.ps1` (~330 lines, Windows PowerShell 5.1 compatible — saved UTF-8 WITH BOM, ASCII-only after an em-dash/ANSI-decode parse failure was diagnosed and fixed) + `tools/gso-rasterlink-sync-config.example.json`. The watcher polls the NAS `rasterlink\incoming` folder and uploads CSVs to the existing token-authenticated `/api/rip-imports/upload` endpoint — no new endpoint, no new auth.
- Modes: default poll loop (PollSeconds), `-Once` single pass, `-DryRun` (logs `would_upload`, moves/uploads nothing), `-Health` (config echo with masked token, reach+write probes on all four folders, GET endpoint probe, side-effect-free POST token probe: 400 = token valid, 401/403 = rejected — token validated before file so no import is ever created), `-SelfTest` (13 offline assertions: duplicate/success response recognition, collision naming determinism, claim acquire/refuse/stale-reclaim/release, sidecar shape, token masking — all pass under 5.1).
- Reliability design: atomic claim files (`<file>.gsoclaim` via CreateNew, SMB-safe; `ClaimStaleMinutes` 30 reclaim) so two watcher instances never double-process; stability wait (`StableFileSeconds` + size/mtime recheck) so half-written RIP exports are not uploaded; retries with stepped backoff (`RetryDelaySeconds x attempt`) for 5xx/network; 401/403 = `fatal_config` (file stays in incoming, exit 2 — bad token never quarantines good files); other 4xx (except 429) = terminal → error folder + `<name>.error.json` sidecar (originalFileName, timestampUtc, retryCount, httpStatus, serverResponse truncated, exception, scriptVersion); success AND server-reported duplicate → processed folder; name collisions resolved with a deterministic content-hash `-<sha8>` suffix. Daily UTC log files; the token is never written to any log (masked as length + first 4 chars).
- Server audit metadata (only change to the upload route — response/notes fields, zero logic changes): RasterLink import notes now end `parseWarnings:<n> outcome:processed`, and the response adds `fileHash` (the sha256 marker), `parseWarnings`, `outcome`. New pure helper `parseWarningCount` in `rasterlink-parse.server.ts` counts rows with `missing_inkuse`, `arrangeAssumed`, or RIP-only timing — so the watcher's log line per file is a complete audit record.
- Setup documentation card added to `/app/erp/print-log-settings` (JSX-only): token location, config file steps, `-Health` / `-Once` / `-DryRun` testing sequence, `schtasks /Create ... /SC ONSTART` install, NAS account permission notes.
- Validation: script parses with 0 errors and `-SelfTest` passes 13/13 under Windows PowerShell 5.1; config validation rejects missing keys; `-Health` verified against scratch folders (graceful INCONCLUSIVE on unreachable endpoint); live fixture test: `-DryRun` leaves the file untouched, real run against an unreachable endpoint produced attempt 1 → `retry_scheduled` → attempt 2 → `moved_to_error` + complete sidecar + claim cleanup. `npm run build` clean; tests 195 -> 196 (new `parseWarningCount` coverage); tsc total 308 = baseline, and a stash round-trip proved the 12 errors matching the touched files are byte-identical pre-existing ones (the 2 upload-route errors only shifted line numbers). Safety scan: no schema/migration diff, no Shopify calls, no new Prisma write verbs, protected cost/quote/pricing files untouched, token never logged.
- Deferred to 13A.6C+: unmatched/ambiguous review + re-match UI, JobInfo.ini blank-INKUSE fallback wiring, machine routing enforcement (13A.9 — the ROLAND-tag rule stays documentation-only).

## Completed Milestone: RIP Import Review + Safe Rematching UI (Patch 13A.6C)

- New page `/app/erp/rip-import-review` (registered in routes.ts under the /app layout; nav link after RIP Imports; cross-links from Actual Costs and Print Log Settings). Shows unmatched / ambiguous / attached PrintLogEntry rows from BOTH RasterLink and VersaWorks with: source, import filename, source job filename, extracted ticket, result/status, software, machine, media, ink ml, print minutes, started/completed stamps, RIP/cut/vector timing details from rawRow, parser warnings (missing KEY_INKUSE, assumed arrange, RIP-only timing, ambiguity, missing ticket), import date, and the current attachment.
- Filters: status (default "unresolved" = unmatched + ambiguous), source (rasterlink/versaworks/other), window (7/30/90/365/all days), free-text search (file/ticket/machine/media), warnings-only. Filtering + ambiguity classification run in memory over a bounded fetch (400 rows, page size 50, prev/next links) — deliberate, because ambiguity lives in rawRow JSON (no-rawRow-SQL rule) and `contains` search differs between SQLite dev and Postgres prod.
- **No schema change.** Mutations write EXACTLY two PrintLogEntry columns — `productionJobId` and `rawRow` — plus a ProductionJobEvent audit row (`print_log_manual_match` / `print_log_manual_unmatch`, createdBy "rip-import-review", the established convention). Ink, timing, sourceJobName, jobTicket, and import linkage are immutable by construction (`buildEntryUpdate` returns only those two keys; pinned by test).
- rawRow audit: reserved `rematchAudit` key appended to the parsed JSON without touching any parser value; entries record action attach/detach, previousProductionJobId, newProductionJobId, ISO timestamp, method "manual_review", shop, via "rip-import-review"; history capped at 20 (oldest dropped). Unparseable/legacy rawRow text is preserved VERBATIM inside `{_originalRawRowText, _originalRawRowParseFailed:true, rematchAudit}` — no byte of parser output is ever lost.
- Safety: explicit confirm checkbox enforced server-side (`confirm=yes`); stale writes rejected by expected-value comparison (PrintLogEntry has no updatedAt — the form round-trips the productionJobId the operator saw); every entry/job lookup is shop-scoped `findFirst({id, shop})` so cross-shop IDs simply never resolve; unmatch requires the row to actually be attached. Bulk attach: server re-verifies every checked row is unresolved AND all share one exact source job name or one exact ticket, runs in a single $transaction, and rejects the whole batch otherwise — no blind bulk, no partial writes.
- Candidate suggestions (never auto-saved, confidence-labeled): exact ticket match first (bounded IN query on visible-page tickets), then ProductionJobItem.ripJobName similarity (the planned secondary key, suggestion-only), then job-ticket-inside-source-name similarity; two+ exact hits are all listed and stay unresolved until the operator confirms one. Manual dropdown shows ticket | customer | status | created date for every job before confirming.
- VersaWorks rows appear in the same list with a visible note that their import-time matching (silent first-`contains` match, no ambiguity detection, in api.rip-imports.upload legacy branch / rip-imports / print-logs) is weaker than RasterLink's — parser hardening deferred to 13A.6D. The old print-logs `matchEntry` mini-UI is untouched (working route) but the review page is the safe path (it does not overwrite jobTicket like matchEntry does).
- Import summaries on the page expose ONLY structured counters parsed from notes (rows/created/duplicatesSkipped/matched/ambiguous/parseWarnings), an 8-char hash prefix, and outcome — raw notes text and the upload token are never sent to the client.
- Files: new `app/lib/rip-import-review.server.ts` (pure logic: classify/filter/paginate/rank/validate/audit — no Prisma, tests import directly), `app/lib/rip-import-review-shared.ts` (client-safe labels, same server-bundle split pattern), `app/routes/app.erp.rip-import-review.tsx`, `tests/rip-import-review.test.ts`; edits: routes.ts, app.tsx (nav), actual-costs (link + warning text now points here), print-log-settings (review button).
- Validation: tests 196 -> 220 (24 new covering all required areas: unmatched/ambiguous listing, attached rows leaving the unresolved filter, VersaWorks rows + source filter, search/warnings filters, pagination bounds, shop-scoped where builders, cross-shop rejection, exact one-job rematch, missing/stale row rejection, confirm-flag rejection, unmatch + its stale/not-attached rejections, update-payload key pinning, audit append/preserve/verbatim-wrap/20-cap, suggestion ranking + labels + two-exact-listed + none, bulk eligibility, import-summary token safety, warnings extraction). Build clean; tsc 308 = baseline with 0 errors in every new/edited file; route verified in client manifest + server bundle; safety scan: no schema diff, no Shopify calls, writes limited to printLogEntry.update + productionJobEvent.create, RR Form/Link only, watcher/parser/upload endpoint untouched.

## Completed Milestone: VersaWorks Import Hardening (Patch 13A.6D)

- The upload endpoint's VersaWorks path now has the same safety standard as RasterLink. New pure module `app/lib/versaworks-parse.server.ts` (no Prisma/network; 25 tests import it directly) + a hardened branch inserted in `api/rip-imports/upload` with **zero deletions** — the legacy path remains byte-identical for non-CSV placeholder uploads and unknown CSV shapes, so no supported format was narrowed.
- Format detection: `looksLikeVersaworksCsv` requires the `Job Name` header plus Ink Consumption/Nick Name/Print Area, and any KEY_* header disqualifies — mutually exclusive with the RasterLink sniffer in both directions (tested both ways). Sniffed files get the hardened branch; printerSoftware and import source are hard-set to "versaworks" (deterministic dedupe key; legacy stored whatever the form's source field said).
- Parsing helpers ported VERBATIM from the legacy branch (cleanText/parseCsv/inkSplit/sqft/date/ticket) so imported values are byte-identical: mm→sqft, colon-split ink classified white / gloss-clear-primer / CMYK, startedAt falls back to RIP times (legacy semantics preserved, now labeled `timingBasis: rip_times_fallback` + warning), greedy full-chain ticket extraction deliberately kept (matches every historical VersaWorks row; RasterLink's first-segment rule is watcher-specific).
- File dedupe: same sha256 marker pattern (notes startsWith, processed-only so crashed partials retry; duplicate upload → deterministic `{ok:true, duplicateFile:true}` with no import/entries). Row dedupe natural key on plain columns: shop + printerSoftware + sourceJobName + machineName + status/event + startedAt/completedAt, plus inkMl AND sqft when both timestamps are blank — repeated exports and overlapping date ranges skip (counted in duplicatesSkipped), never keyed on array position or import time. Fixes forward the dashboard double-counting from re-uploaded exports; historical duplicate rows are NOT rewritten (visible in review instead).
- Matching (never first-match-wins, never bare contains — both replaced): stage 1 exact ticket (`findMany take 5`): exactly one → attach `ticket_exact`; two+ → ambiguous. Stage 2 only when zero ticket hits: exact-NORMALIZED equality against a bounded ProductionJobItem.ripJobName index (300) — one distinct job → attach `rip_job_name_exact`; two+ → ambiguous; contains-only overlap stays unmatched (tested). Ambiguous rows carry the same top-level `matchFlag: "ambiguous_ticket_needs_review"` the review page classifies on — VersaWorks ambiguity appears in `/app/erp/rip-import-review` with zero review-page changes (proven by importing `classifyEntry` in the tests).
- rawRow: original CSV keys spread first and never overwritten (headers contain spaces/brackets so `matchFlag`/`matchMeta`/`timingBasis` cannot collide) + additive `matchMeta {matchMethod, normalizedTicket, normalizedJobName, ticketCandidateCount, ripNameCandidateCount, candidateJobIds ≤5, warnings}`. Source values (filename, job name, ticket, machine, media, ink, timing, event) are never modified by matching.
- Audit surface: import notes `sha256:…\nrows:… created:… duplicatesSkipped:… matched:… ambiguous:… parseWarnings:… outcome:processed` and the response `{ok, format:"versaworks", fileName, fileHash, rows, created, skippedDuplicates, matched, ambiguous, unmatched, parseWarnings, outcome}` — the same contract as RasterLink, already parsed by the review page's import summary.
- Deferred (identified, untouched): the print-logs page's `findMatchingJob` bare-contains matcher and rip-imports manual page findFirst (working routes; replacement in 13A.6E), JobInfo.ini fallback, `productionJobItemId` backfill.
- Validation: tests 220 -> 245 (25 new: format detection incl. BOM + mutual exclusion both directions, malformed/blank, full/RIP-times/minimal header parsing with exact value assertions, clear/primer classification, file-hash determinism, cross-file row-key equality (no double counting), key sensitivity to time/machine/event, blank-time inkMl+sqft key, cross-shop key isolation, all five match-decision outcomes, contains-only stays unmatched, short-name guard, counter aggregation, rawRow preservation + matchFlag + matchMeta, review-page classifyEntry compatibility, greedy ticket extraction). Full suite 245 passing; build clean; tsc 308 = baseline (0 errors in new files; the endpoint's 2 pre-existing errors just shifted lines). Safety scan: endpoint diff 122 insertions / 0 deletions; schema, RasterLink parser, watcher, review page, print-logs/rip-imports pages, actual-cost lib, and all protected pricing files untouched; no Shopify calls; writes limited to the same four operations the RasterLink branch uses.

## Completed Milestone: Legacy Matcher Safety + JobInfo.ini Fallback (Patch 13A.6E)

**Part 1 — legacy print-logs matcher hardened.** `findMatchingJob` (used by the paste/upload import intent) previously attached first-match-wins through three stages: exact findFirst, a bare `jobTicket: {contains}` findFirst, then an includes() scan over 100 recent jobs matching source names against tickets and even raw job IDs. Now: exact unique shop-scoped ticket only (pure `app/lib/print-log-matching.server.ts` — `decidePrintLogMatch` zero/one/many + `printLogTicketWhere`), zero or two+ candidates stay unresolved for the review page. The manual `matchEntry` intent is RETIRED, not forked: it attached with no confirmation, no stale-write protection, no audit metadata, and overwrote the row's parsed `jobTicket` — making it safe would duplicate the entire 13A.6C review workflow. The intent now returns a clear moved-to-review message and writes nothing; the unmatched-rows section links to `/app/erp/rip-import-review`. Listing/import/viewing functionality preserved; historical attachments untouched. Source-scanning regression tests pin the absence of contains/includes matching and of the ticket overwrite.

**Part 2 — JobInfo.ini fallback (implemented, disabled by default).** Architecture: server-side companion upload — smallest option; the web server never reads `C:\MijCtrl\Jobs`; only the folder NAME travels (full local paths are stripped by `safeJobInfoSourceId`); restart-safe by construction (enriched rows stop being eligible); fully offline-tested; the watcher is byte-untouched. Feature flag `GSO_ENABLE_JOBINFO_FALLBACK=1` (default OFF — no real shop JobInfo.ini sample exists in the repo, so per the do-not-guess rule live wiring stays disabled until one is validated). Behavior when enabled, via POST of a `.ini` file + `jobFolder` field to `/api/rip-imports/upload` (same token auth): parse `inkUsed` with the validated conversion (codes 1/2/3/4 = C/M/Y/K, raw/1000 = cc per arranged item — the 0.067/0.070/0.014/0.017 example is pinned); unknown channel codes are preserved verbatim with `unknown_channel:<code>` warnings and NEVER added to totals; malformed pairs warn, never guess. Pairing: exact normalized equality (case/extension/punctuation-insensitive) between the JobInfo folder name and a RasterLink row's stored KEY_FILENAME — exactly one eligible candidate pairs; zero keeps `missing_inkuse`; two+ is ambiguous (IDs reported, no write); never contains, never nearest-date. Eligibility: rawRow `inkBasis` must be `missing_inkuse` (valid CSV ink is NEVER overridden), not already enriched, and at least one timestamp present (**blank-time rows are refused** — their 13A.6A dedupe natural key includes inkMl, so enrichment would break re-upload idempotency). Enrichment writes exactly `{inkMl, cmykInkMl, whiteInkMl:0, glossInkMl:0, rawRow}`: arrange count known → per-item x count with `inkBasis: "jobinfo_arranged_estimate"`; unknown → per-item value with `"jobinfo_per_item"` + warning — both are ESTIMATES, never labeled measured (`estimate: true` in provenance). rawRow gains a `jobInfoFallback` block: sourceId, jobName, raw inkUsed string, per-channel cc, unknown channels, arrangeCnt, perItemTotalCc, estimatedTotalCc, warnings, originalInkBasis, appliedAt, version "13A.6E". Existing basis values are unchanged (valid CSV rows keep `rasterlink_rounded_per_item_estimate` = the spec's "rasterlink_csv" state; untouched blank rows keep `missing_inkuse` = "missing"). When the flag is off, `.ini` uploads are rejected with a clear message (previously the legacy non-CSV path would have created a junk placeholder row).

**Live validation step (REQUIRED before enabling the flag):** copy ONE real `JobInfo.ini` from `C:\MijCtrl\Jobs\<job folder>\` on the RIP PC; confirm its `inkUsed=` line matches the validated `code;raw` comma format and note any channel codes above 4 (report them for mapping approval before trusting white/gloss); with the flag ON in a non-production environment, upload it: `Invoke-RestMethod -Uri "<app>/api/rip-imports/upload" -Method Post -Form @{ token = "<upload token>"; jobFolder = "<job folder name>"; file = Get-Item .\JobInfo.ini }` against a blank-ink test row; verify the response outcome and the row's new inkBasis/provenance in RIP Import Review; only then consider enabling in production.

- Validation: tests 245 -> 273 (28 new: validated four-channel parse, malformed pairs never guessed, unknown-channel preservation/exclusion, ini parsing + bounded rawKeys + path stripping, all eligibility refusals incl. blank-time dedupe protection and already-enriched idempotency, paired/zero/ambiguous/ineligible-reported/short-name pairing, arranged 6.72 vs per-item 0.168 distinction with full provenance assertions, update-payload key pinning, no-usable-ink refusal, flag default-off, conservative print-log decisions, cross-shop where builder, and source-pinned route regressions). Full suite 273; build clean; tsc 308 = baseline (0 new — print-logs' 2 errors stash-proven pre-existing, only line-shifted). Safety: schema, watcher, RasterLink/VersaWorks parsers, review page, and protected pricing files untouched; no Shopify calls; the .ini branch's only write is one `printLogEntry.update`.

## Completed Milestone: Automatic Print Intake + RIP Routing (Patch 13A.6G)

- **Architecture (two separated agents):** the new Print Intake Agent (`tools/gso-print-intake-agent.ps1`, PS 5.1, ASCII+BOM, JSON transport only — no multipart) routes ARTWORK INTO the RIPs from `\\SynologyNAS\GSOP\GSOP\Prints For Today`; the existing RasterLink watcher imports RIP RESULTS back. Staff workflow: drop the file, done — no renaming, no ticket copying, no hot-folder choice, no PowerShell.
- **Deterministic mapping (server-side, read-only `/api/print-intake/route-plan`):** token-authenticated (existing upload token), shop-scoped (`eligibleJobsWhere`: shop + active, bounded 300 recent jobs), receives basenames only (never full local paths). Hierarchy: (a) exact item ticket `GSO-YYYYMMDD-NNNN-II` in the filename; (b) exact job ticket only when the job has exactly ONE item; (c) exact normalized filename equality vs suggestedFileName/ripJobName/job artwork+print-file basenames; (d) exact equality vs stored ProductionJobFile names (single-item jobs); (e) job subfolder identity ("TICKET - CUSTOMER - PRODUCT"); (f) review. Equality only — never contains/fuzzy/nearest-date/customer-name; 2+ candidates at ANY tier routes nothing and lists candidates safely. The server returns a machine KEY only; hot-folder paths exist solely in the local agent config.
- **RIP name:** routed copies are named `ripJobName > itemTicket > suggestedFileName` + original extension (sanitized) — ticket-led on purpose so the RasterLink result watcher's first-underscore-segment ticket extraction auto-matches the eventual result rows.
- **Machine routing (FINALIZED owner rules — 13A.6G continuation):** (1) white and/or gloss REQUIRED -> **Roland LG-540** (`machineRule: white_or_gloss`); (2) CMYK-only + explicit ERP Roland assignment -> Roland (`explicit_erp_machine`); (3) CMYK-only + standalone case-insensitive `ROLAND` filename tag -> Roland (`explicit_roland_tag`; delimiter-bounded — "Rolando" never matches); (4) all other CMYK-only -> **Mimaki UCJV300** default (`default_cmyk`; explicit ERP Mimaki reports `explicit_erp_machine`). Genuinely contradictory data still reviews: white/gloss or ROLAND-tag work explicitly assigned to the CMYK-only Mimaki, or a machineSummary naming both printers. The plan response gained the additive `machineRule` field (`rule` stays the MATCH rule — API contract preserved). Dry-run hardening: -DryRun now creates NO claim files (previously it claimed then released) — plans + logs only. Live routing still gated by config: both flags ship OFF and Roland additionally requires the confirmed `VersaWorksHotFolder`; Roland-bound plans surface as needs_review with the blocking reason until enabled.
- **Agent safety/restart behavior:** `.gsoclaim` atomic claims + stale reclaim, stability wait, sha256 content-hash ledger (`gso-print-intake-ledger.jsonl`) so content is never routed twice and unresolved files are not re-reported; collision-safe `-sha8` destination names; copy length verification; originals preserved ALWAYS (routed -> `_routed-archive` move after verified copy + report; needs-review files stay exactly where staff put them; nothing is ever deleted); 401/403 = fatal-config exit; plan/endpoint failures retry next pass. Modes: default one pass, `-Loop`, `-Once`, `-DryRun` (plans only, zero side effects), `-Health` (masked token, folder + endpoint + side-effect-free token probe: 400 = valid), `-SelfTest` (19 offline assertions, all passing under 5.1).
- **Outcome audit (no schema):** `/api/print-intake/report` is the flow's ONLY mutation — appends one outcome (routed/needs_review/duplicate/failed; basename, rule, reason, tickets, ripName, machine, hash8) to a marker-namespaced rolling 50-entry JSON inside `PrintLogAutoImportSetting.notes` (foreign operator text preserved verbatim; identical head report = idempotent no-op) and, for routed outcomes, one `print_file_routed` ProductionJobEvent on the shop-verified job (stale/cross-shop jobId rejects the whole report). Both in one transaction.
- **UI:** `/app/erp/print-intake` rewritten — live outcome table (Routed / Needs review / Duplicate / Failed with counts, file names only), staff workflow, the machine-routing v1 note incl. the open white/gloss decision, agent setup + `schtasks` install steps, retired-legacy-watcher warning, token card. RIP Import Review's stale "deferred to 13A.6D" VersaWorks banner refreshed to reflect the shipped hardening (pre-13A.6D rows still worth spot-checking).
- **Security/hygiene:** token never logged (masked in -Health only); `.gitignore` now explicitly covers the real watcher/agent configs (`tools/gso-*-config.json` variants) — the local `gso-rasterlink-sync.config.json` was confirmed untracked but previously protected only by a machine-global excludes file. Legacy `gso-print-intake-watcher.ps1` left in place undeleted but documented as retired (destructive renames of originals, contains-needle routing, filename-guessed material, PS7-only `Invoke-RestMethod -Form` upload that cannot work on 5.1 — do not schedule it).
- **Validation:** tests 273 -> 294 (21 new: ticket extraction/underscore tolerance, basename path-stripping, all six hierarchy tiers incl. multi-candidate/multi-item reviews, equality-not-contains proof, Mimaki default + explicit, Roland key, white/gloss review, contradictory machine review, RIP-name preference/sanitize/no-name review, rolling codec cap + foreign-text preservation + idempotent head + decision-change append, shop-scoped where builder). Agent: 0 parse errors, ASCII-only, BOM, SelfTest 19/19 exit 0 under Windows PowerShell 5.1. Build clean; tsc 308 = baseline (0 in new/edited files). Safety scan: schema, validated parsers, RasterLink watcher, review/actual-cost logic, and all protected pricing/calculator/configurator/production files untouched; plan endpoint has zero writes; report endpoint writes exactly `printLogAutoImportSetting.update` + `productionJobEvent.create`; no Shopify calls.
- **Go-live cutoff (13A.6G go-live safety):** the real Prints For Today folder holds ~9,758 historical artwork files that must never be processed. New optional config `ProcessFilesModifiedAfterUtc` (ISO-8601 UTC, e.g. `"2026-07-19T17:20:00Z"`; invalid values throw at config load — a typo can never silently process everything). Files with `LastWriteTimeUtc` at or BEFORE the cutoff (equal = ignored) are filtered at enumeration, before detection logging, claims, hashing, ledger lookups, plan calls, copies, moves, and reports — they never enter the per-file pipeline. Logging is one pass-level `scan_summary` line (`eligible=N historical_files_ignored=N cutoffUtc=...`), emitted only when counts change so -Loop does not spam; never one line per historical file. Reserved locations are excluded from recursive scanning entirely: `_agent-test` and `_routed-archive` folder names anywhere in the path plus the configured RoutedArchiveFolder/ErrorFolder/LogFolder roots. -Health now shows the cutoff value (or a NOT SET warning when >100 files are eligible), historical-ignored count, and eligible pending count. Self-test grew 20 -> 33 assertions (cutoff parse/invalid-throw/boundary semantics: older ignored, equal ignored, newer eligible, null-cutoff eligible; a real temp-folder scan proving only the fresh file survives, the historical count, reserved-name and configured-root exclusion, and that scanning creates no claim files). Routing flags remain config-controlled and OFF.
- **Before live routing:** owner must (1) set `ProcessFilesModifiedAfterUtc` to the go-live moment, (2) run -Health and -DryRun on the shop PC (health must show historical files ignored ~9758, eligible 0), (3) confirm the VersaWorks hot-folder path for Roland work, (4) flip `MimakiRoutingEnabled` (and later `RolandRoutingEnabled`) after the dry run, (5) install the scheduled task. Stop conditions honored: nothing committed/pushed/deployed, no task installed, routing flags ship OFF.

## Completed Milestone: Read-Only Estimated-vs-Actual Variance Report (Patch 13A.7A)

- New "Estimated vs Actual variance (13A.7A)" section on **Audit · Actual Costs** (extends the 13A.5 dashboard — no new navigation; Production Board and Reports Dashboard were evaluated and rejected: the board is a protected mutation-bearing page, the dashboard is generic KPI cards). READ-ONLY: grep-proven zero Prisma write verbs in the lib and the extended route; ProductionMaterialUsage, job actual-cost fields, quotes, and calibration are untouched.
- Pure engine `app/lib/actual-variance.server.ts` (data passed in; 16 tests import directly). Per production job with attached print rows: **Estimated** (revenue, cost, unit cost, profit, margin from qty x unitPrice/unitCost — the same fields the Production Board uses; items with unitCost 0 are flagged, with the costSnapshot estimate.totalCost surfaced in the warning when present; multi-item jobs warn that print rows are job-level). **Observed** (matched row count with duplicate-historical rows deduped in math but visibly counted; print vs cut rows split — cut rows are counted and never ink/time-costed so Color+Cut pairs cannot double-count; printers; match methods item_ticket / job_ticket / manual_review (from rawRow rematchAudit) / attached; channel ink ml; sqft; print minutes; run count = distinct print start stamps with reprintDetected flag — reprints are included in totals and flagged, never merged; timestamp-less rows report runs "unknown", never guessed as 1; zero-sqft and zero-minute rows are flagged). **Partial actual preview** from existing verified sources ONLY: ink = 13A.5 verified DB channel rates (partial when some rows lack attribution), machine time = the undecided $5/$8 per-hour range (both shown), media = display-only name-matched material $/sqft x area; every component reports calculated / partial / **"Not configured"** — nothing is invented. Labor, packing, shipping, outsourcing, reprint extras are EXCLUDED components listed on every row; `complete` is false by construction and each row carries a "NOT a final cost" warning. Variance $ and % as low-high ranges; severity high >25% / medium >10%; manually recorded final actuals (actualTotalCost/actualCostFinalized) display separately and never replace the preview.
- UI: summary cards (jobs analyzed, high variance, reprint jobs, estimated vs preview totals), GET-form filters (match method / printer / variance severity — embedded-safe RR Form), per-job cards with component badges, collapsible warnings, direct link to the production job print page, empty/loading/error states (loader try/catch to an in-page banner).
- **Data-quality finding for 13A.7B:** the Production Board's `roughActualPrintCost` uses hardcoded legacy ink rates (`156.99/750` Roland, `190/1000` Mimaki) that contradict the verified 13.2.4 channel costs (149/750 = 0.19867, 0.176) — the variance report deliberately uses the verified engine and this discrepancy must be reconciled before any writeback.
- **Gate before 13A.7B writeback (owner decisions):** (1) pick the machine rate ($5 vs $8); (2) reconcile the board's legacy ink rates with verified channel costs; (3) decide if name-matched media cost is write-grade or stays preview-only; (4) 13A.7B itself must be preview-then-confirm (the 13.2.2 APPLY-phrase gate pattern), writing ProductionMaterialUsage (`source:"print_log"`) + job actual fields from this same engine.
- Validation: tests 296 -> 312 (16 new covering matched item ticket, job-ticket-only, manual-review labeling, unmatched/empty jobs, duplicate-import protection, Color+Cut handling, reprint visibility + unknown-runs, estimate math, missing cost snapshot + snapshot hint, multi-item jobs, full partial-preview math incl. Not-configured paths, zero minutes/sqft flags, variance/margin rounding, finalized-separate display, all three filters). Build clean; tsc 308 = baseline (0 in touched files); git diff --check clean; protected pricing/board/quote/schema/tools files untouched.

## Completed Milestone: Guarded Print-Log Actual-Cost Writeback (Patch 13A.7B)

- **Action**: "Pull actuals from print logs" per job on the Production Board actual-cost section (no global write-all anywhere). Preview shows job ticket, matched rows, match methods, printers, ink ml + cost, minutes, rate + machine cost, cut rows excluded, duplicates ignored, runs/reprints, material preview-only note, proposed total, existing applied state, and warnings. Apply requires the typed phrase **`APPLY PRINT LOG ACTUALS`** (exact, case-sensitive — 13.2.2 gate standard); the server re-computes from the database at apply time and never trusts client numbers.
- **Rows written** (one `$transaction`): `ProductionMaterialUsage` with `source:"print_log"` — ink row (materialType "ink", unit ml, usedQty = deduped print-row ml, costPerUnit = blended verified $/ml, totalCost) and machine-time row (materialType "other", unit hour, costPerUnit = configured rate, totalCost) — each with `notes = component:<key>|<provenance JSON>` (engine 13A.7B, appliedAt, appliedBy production-board, ratesSource verified_machine_channel_costs, entry IDs, duplicatesIgnored, cutRowsExcluded, runCount, reprintDetected, printers, matchMethods, itemTicket when every print row attributes to one exact item, partial:true) plus one `print_log_actuals_applied` ProductionJobEvent. **Nothing else**: no job `actual*` field writes, no finalization, no media/material cost (owner decision: name matching is not write-grade), no quote/calibration changes.
- **Idempotency**: re-apply deletes ONLY `{shop, jobId, source:"print_log"}` rows and recreates them — manual usage rows, inventory deductions, packing rows, and every other source are untouched (source-pinned tests). Re-running with unchanged logs reproduces identical rows; new print runs increase cost and are flagged (distinct start stamps), never merged; duplicates never double-count; cut rows never cost.
- **Blocks** (clear reasons, nothing written): finalized job (`actualCostFinalized`), ambiguous-flagged attached rows, zero attached rows, cut-only rows, no computable component (no attributable ink rates AND no minutes). A partial import is labeled PARTIAL everywhere and never presented as a finalized cost.
- **Shared engine consolidation (owner decisions)**: the board's legacy hardcoded ink rates (Roland 156.99/750, Mimaki 190/1000) and $5 recovery constant are REMOVED — `summarizeActualPrintLogs` now uses `computeEntryCosts` + `buildBrandRates` (verified channel costs, same as Audit Actual Costs and 13A.7A) and skips cut rows. Machine rate = **$8/hr** through the ONE configurable source: `MACHINE_RATE_CURRENT` (shared constant) + `machineRatePerHour()` (env override `GSO_MACHINE_RATE_PER_HOUR`). Board final-cost math: recorded print_log rows win over the live preview (printCostSource recorded_print_log|live_preview); manual material rows are summed separately from print_log rows so nothing double-counts; `saveFinalCosts` inherits the same split.
- **LG-640 normalization**: the shop's Roland is the **LG-640** — operational evidence (VersaWorks hot folders `LG640-*`) beats the LG-540 display strings. finish-presets `preferredMachine` and routing-doc comments updated to LG-640; `attributeMachine` accepts `lg-540|lg-640` so historical LG-540-named rows stay attributable.
- **Server-bundle split**: `PRINT_LOG_USAGE_SOURCE`/`WRITEBACK_PHRASE` live in client-safe `print-log-writeback-shared.ts` (the board component references the source constant in render); computation stays in `print-log-writeback.server.ts` (re-exports for one import path) — the established pattern after the build caught a component->server reference.
- Validation: tests 312 -> 328 (16 new: full computation with provenance, exact phrase constant, finalized/ambiguous/no-component/cut-only blocks, duplicate ignore, cut exclusion, reprint run doubling, idempotent identical rerun, uniform multi-item attribution vs job-level warning, source-scoped deleteMany + no-manual-field-writes + $transaction source pins, legacy-constants-removed pin, audit-engine ink equality, $8 rate through the configurable source). Full suite 328; build clean; tsc 308 = baseline (2 introduced errors found and fixed during validation); intake routing/watcher/token/cutoff, quote pricing, calculator, configurator, and schema untouched.

## Completed Milestone: Audit Display Normalization (Patch 13A.7B.1)

- Audit · Actual Costs now presents costs identically to the Production Board / writeback: machine time at the ONE configured rate via `machineRatePerHour()` ($8/hr — the $5/$8 dual cards, dual table columns, and low-high preview ranges are removed everywhere on the page), and the variance section shows a single **partial print total = ink + machine** that always equals the board/writeback number. Media/material remains a separate preview-only reference line explicitly excluded from the total (not write-grade). The routing banner now states Roland **LG-640**, the current $8/hr rate, and the verified shared channel costs.
- `actual-variance.server.ts` reshaped to single-rate fields (`machineCost`, `machineRatePerHour`, `previewTotal`, `previewProfit`, `previewMarginPct`, `variance`, `variancePct`); severity thresholds unchanged (>25% high, >10% medium). Cost MATH unchanged: ink = same verified channel engine; machine = minutes/60 x rate (the $8 half of the old range); the only computational change is material's exclusion from the headline total, matching owner decision 4 and making audit = board = writeback everywhere.
- Historical compatibility preserved: `attributeMachine` still classifies LG-540-named rows (and LG-640/`LG 640`) as Roland — pinned by test. The `MACHINE_RATE_LOW/HIGH` constants remain in the shared lib for the untouched 13A.5 lib functions but no page displays them.
- Tests 328 -> 332 (variance suite updated to single-rate fields + 4 new pins: no $5/no-LOW-HIGH display in the audit source, no LG-540 display text, historical LG-540/LG-640 classification, and audit-preview == writeback-total equality on identical rows). Build clean; tsc 308 = baseline; page remains read-only (no writes added); writeback/routing/token/task/cutoff untouched.

## Completed Milestone: VersaWorks Print-Time Reliability + Exact Item Attribution (Patch 13A.7C)

- **Problem solved**: VersaWorks rows import with `printMinutes: 0` (deliberate 13A.6D semantics), understating Roland machine cost, and the hardened import branches never set `productionJobItemId`.
- **Duration precedence** (pure `app/lib/rip-duration.server.ts`, documented order): (1) native explicit VersaWorks duration field — **not available**: the proven export header set has no such field and no real sample exists to prove an alternate name; a guessed key's queue-vs-print semantics would be invented evidence, so this slot stays empty until a real export shows one; (2) **derived** from the row's OWN raw `Print Start Time`/`Print End Time` (same source row; end strictly after start; <= 1440 min plausibility bound; labeled `derived_print_timestamps`; original raw stamps preserved and recorded; **RIP times never derive** — RIP time is not print time); (3) stored imported minutes (`imported_native` — RasterLink print-stamp-computed values and legacy native columns); (4) `unknown` -> 0 with a warning — never derived from file/import/queue/submission times, unrelated stamps, speed, sqft, ink, or averages. Cut rows always 0.
- **Wired everywhere the same**: `computePrintLogWriteback` (machine minutes via resolver + `durationSources` counts in the machine-row provenance), `computeJobVariance`, and the Production Board's `summarizeActualPrintLogs` — board = audit = writeback still hold. Reapplying writeback on a job whose VersaWorks rows have print stamps now updates the machine-time component; ink is untouched; unknown-duration rows keep machine time at 0 with a "never guessed" warning; finalized jobs stay blocked.
- **Strict item attribution** (`attributeEntryToItem`): exact item ticket > exact normalized RIP name (`ripJobName`/`suggestedFileName`) > exact `ProductionJobFile` name (job-level only — the schema has no file->item link, so it reaches an item solely via the single-item rule) > single-item fallback (recorded reason, confidence "fallback") > job-level only on multi-item jobs; two-plus candidates unresolved; equality only, never contains/fuzzy/first-match; a stored `productionJobItemId` is respected and never re-attributed.
- **Migration decision: none.** `PrintLogEntry.productionJobItemId` already exists (now fillable by backfill); `ProductionMaterialUsage` item-provenance stays in notes JSON — sufficient until a consumer needs SQL-level item filtering (revisit at 13A.8 calibration).
- **RIP Import Review additions**: read-only "Roland duration & item attribution audit" — counts (Roland rows, native/derived/unknown duration, exact-item / single-item-fallback / job-level / unresolved attribution, fills available) + a bounded 50-row table (source row, ticket, printer+brand, raw print stamps, selected minutes + source, attribution method + confidence, planned fills, job link, warnings). Owner-gated **fill-only backfill**: exact phrase `APPLY VERIFIED RIP BACKFILL`, server recomputes eligibility fresh, one transaction, fills ONLY `printMinutes` (currently 0 + valid derived) and null `productionJobItemId` (exact or single-item-fallback tiers), appends `durationBackfill`/`itemAttributionBackfill` provenance blocks to rawRow (verbatim-wrap on unparseable), one `rip_backfill_applied` event per affected job; never overwrites nonzero minutes or a different item id; the audit table IS the dry preview; no global fix-all beyond the reviewed deterministic set.
- Validation: tests 332 -> 352 (20 new: derived stamps, native slot, derived-over-stored precedence, backwards/zero/over-24h rejection, RIP-fallback never derives, cut rows, raw-stamp preservation, all five attribution tiers + ambiguous + no-prefix-fuzzy + stored-id respect, writeback machine-cost gain with unchanged ink, idempotent reapply, unknown-stays-zero, finalized block, rawRow block append + verbatim wrap, phrase constant, LG-540/LG-640 classification). Full suite 352; build clean (no server-module-in-client); tsc 308 = baseline; no schema/migration diff.
- **Remaining before 13A.8**: real VersaWorks export sample still wanted (to check for a native duration field name); media/material write-grade decision; per-item usage column decision if calibration needs SQL-level item filtering.

## Completed Milestone: Read-Only Calibration Recommendations (Patch 13A.8A)

- New page **Audit · Calibration** (`/app/erp/calibration`, nav after Audit · Actual Costs) + pure engine `app/lib/calibration.server.ts`. READ-ONLY by construction: the route has NO action export and no write verbs (source-pinned by test); nothing changes pricing, machines, quotes, jobs, or history.
- **Trustworthy data rules**: rows must be job-attached, deduped (natural key), non-cut, non-ambiguous; TEST-token rows (standalone `TEST` in ticket/filename, incl. `_TEST.pdf`) excluded by default with a page toggle — there is NO production/test flag in the schema, so the token filter is the documented safe strategy (blocker recorded). Finish comes only from structured `selectedFinish` via exact/single-item attribution — never inferred from filenames. Per-metric exclusions: zero-sqft rows from ml/sqft metrics, unknown-duration rows from time/machine metrics, unresolved channel splits from channel metrics, missing quantity from per-100-unit metrics. Every exclusion carries an explicit reason shown in the data-quality summary.
- **Sample thresholds** (constants + UI): 5+ reliable runs, 3+ distinct jobs, 2+ distinct dates, no single job >50% of the sample; otherwise the exact message "Not enough verified production data yet" with observed values still displayed. **Outliers**: 1.5x IQR fences applied only at 8+ samples (thin-fence clipping on tiny samples is worse than showing the spread — documented); included/excluded partitions and fence values are listed per card; source rows are never altered.
- **Recommendation logic**: median-based (means shown alongside); +/-10% keep-current tolerance; statuses recommend_increase / recommend_decrease / keep_current / observed_only / not_enough_data. Cards show current value + ACTIVE source, observed median/mean, recommended value, abs/% difference, sample/job counts, date range, printers, min/max/stdev, included + excluded run IDs, rationale, and a representative-job dollar impact where a rate exists. **Confidence** (documented in code + UI): low = meets minimums; medium = 8+ runs, 4+ jobs, 3+ dates, CV <= 0.35; high = 15+ runs, 6+ jobs, 5+ dates, CV <= 0.20.
- **Active assumptions compared**: `MachineInkChannel.mlPerSqft1Pct` (the live recipe-pricing input; seeded 0.0075 fingerprint) stated at 100% reference coverage per channel group, verified `costPerMl` rates, and the single $8/hr `machineRatePerHour()`. The stale duplicate `erpAdminSetting.defaultMachineRecoveryHr` is FLAGGED on-page as contradictory, never used. Metrics with no active assumption (ink $/sqft, machine $/sqft, minutes/sqft, minutes/run, minutes/100 units) report observed_only baselines.
- **Migration decision: none** — runtime-only computation suffices for a read-only report; persistent snapshots/approvals (CalibrationSnapshot etc.) become justified only with the apply action. **Apply decision: NOT built** — the authoritative target (mlPerSqft1Pct) exists, but observed ml/sqft is total-per-area while the assumption is per-1%-coverage per channel; converting requires per-job coverage data the RIP logs do not record (or an owner-chosen reference-coverage policy). Building apply now would write a guessed coverage into live pricing. Gate for 13A.8B: owner supplies the coverage policy (or RIP coverage data), then per-recommendation apply with `APPLY CALIBRATION RECOMMENDATION`, snapshots, rollback, and stale-source refusal per the 13A.8 spec.
- Validation: tests 352 -> 374 (22 new: exclusion reasons incl. test/dup/cut/ambiguous/unmatched, TEST-token boundaries, structured-finish-only, zero-sqft/unknown-duration/quantity extractor guards, all three threshold failures + dominant-job + eligible fixture, median/mean, IQR partitioning + small-sample skip, confidence tiers vs documented constants, increase/decrease/keep/observed-only/not-enough cards, outlier-listed-not-hidden, representative impact, read-only source pins, active-source pins, LG-540 classify + LG-640 display). Full suite 374; build clean; tsc 308 = baseline; no schema/migration diff.
- **Data still needed for high-confidence recommendations**: real (non-TEST) production runs across 6+ jobs and 5+ dates per printer; per-job coverage% (or the reference-coverage policy) to unlock apply; the real VersaWorks export sample remains on the collection list.

## Completed Milestone: Full Cost Calculator & Pricing-System Audit (Patch 14A)

- READ-ONLY audit; zero behavior changes. Full findings in **docs/GSO_COST_CALCULATOR_PRICING_AUDIT.md** (executive summary, calculator flow, source-of-truth map, duplicates, missing costs, family coverage, tier/new-product/Shopify/quote/production findings, historical-safety review, UX findings, 14B–14G roadmap).
- Headline findings: THREE ink-cost systems coexist (calculator's route-hardcoded $0.50–$2.50/sqft estimate profiles vs the recipe engine's channel math vs actual-cost verified rates); TWO calculation engines (cost-calculator.server.ts vs recipe-pricing.server.ts — quotes/products use the latter, the calculator page the former, results can disagree); erpAdminSetting "Pricing"/"Production Cost" keys are **read by no pricing code** (decorative; defaultMachineRecoveryHr contradicts the real $8/hr source); owner labor standards are wired calculator-side only (the engine still uses per-recipe manual labor fields); margin falls back to a silent hardcoded 40; MOQ warn-only; RecipeTier rows are fixed/manual with no below-cost or overlap guard; Shopify product CREATION lives in margin-review/shopify-links, not Product Setup; no duplicate-recipe intent. History is SAFE: quote/production snapshots insulate old records from live assumption changes.
- The optional Audit · Pricing System page (K) was intentionally NOT built — the written audit takes priority and the page would have forced premature assumptions; revisit after 14B consolidation.
- Recommended order confirmed: 14B one shared engine (regression-locked to current quote outputs) → 14C calculator UX (Quick Quote / Detailed Costing / Product Builder modes) → 14D tier generator → 14E product-builder workflow → 14F approved Shopify sync → 14G validate/migrate existing products. Owner decisions queued: cutting/weeding/packout standards, explicit default margin, min-margin/min-price/min-order policy, admin-settings keys wire-or-delete, coverage policy, box family, tier policy, Shopify push authority.

## Completed Milestone: Emergency Cost Calculator Stabilization (Patch 14B.0)

- New pure lib `app/lib/calculator-emergency.server.ts` + "Emergency pricing" panel on the calculator (server-computed via GET params — ONE path; the save action re-computes server-side). Provisional 60/55/50/45/40 tier curve (editable, labeled provisional, highest tier 40%); setup spreads per tier; blank cost qty-aware via the shared `blankItemUnitCostAtQty`/`getBestRange`; every tier priced from its own cost. 40% floor enforced: below-floor blocks save unless the exact phrase `OWNER MARGIN OVERRIDE` + reason. Freight visible and separate (actual > ESTIMATED allowance, three allocation modes, never buried in supplier cost). Owner labor standards updated/split (art 8.3333 + print 1.00; weeding 1.3333/page; bag label 0.078125; packout 2.00/box). Mimaki gloss ink = null (missing, warned, never guessed); Roland uniform rate labeled owner-provisional. Missing costs block finalization with `COST NOT VERIFIED — OWNER REVIEW REQUIRED`; draft-with-warnings allowed. "Save as draft quote" snapshots tiers/freight/gate into a draft Quote (historical quotes untouched). Details: docs/GSO_COST_CALCULATOR_EMERGENCY_FIX.md.
- Tests 374 -> 386 (12 new: owner standards incl. $0.09 bag + rates + roll dims, margin-divisor equality with the engine helper, floor block/case-sensitive override, curve mapping, setup spread + vendor-tier qty awareness + independent tier pricing, below-floor flag, freight actual/estimated/manual+by-value, missing-cost + margin-gate finalization blocks). Build clean; tsc 308 = baseline. Deferred to 14B.1/14C: per-family recompute inside the panel, legacy profile retirement, full source badges.

## Product Builder / Product Setup Scope

Current ERP/Product Builder priority:

- blank jars
- stickers / die cut stickers / regular stickers
- banners
- custom/other as safe catch-all

Stock bag configurator remains separate.
Do not build label-only/application options for 4x5 bags unless explicitly requested.

## Intentionally Deferred

- per-IP intake throttling (needs an ipHash index migration; 10B candidate)
- real production agent credentials (now unblocked: issue via Agent Security page)
- mockup/approval package workflow
- customer-facing quote sending

## Next Major Phase

Candidate tracks, sequencing to be confirmed with the owner:

- Agent platform hardening (aligned roadmap Patch 11): credential management UI, intake rate limiting + lockouts, idempotency unique constraint, submission-log viewer — prerequisite for onboarding real external sales/marketing agents.
- Tier-aware pricing activation (explicit owner approval per change): per-tier floor adjustments (one-line registry diffs), tier-scoped Shopify tag/pricing-rule mapping, function-config sync.
- Longer-term: CustomerProfile model once quote-level tiers prove out (backfill/dedupe strategy required).

Still not allowed:

- external-agent quote/order/production creation
- customer-facing sends without explicit staff action
- production before full payment
- bypassing recipe gates (`active`, `useInQuotes`, `costReviewNeeded: false`)

## Tool Workflow

Use:

- ChatGPT project chat as project brain, roadmap, safety controller, and prompt writer.
- Claude/Fable 5 for larger coding/refactor execution when useful.
- Codex for focused repo patches, audits, and build verification.
- Render for live deploy, DB sync, shell testing.
- PowerShell for git commits, pushes, and local checks.

Every coding-agent prompt should start with:

```text
Read docs/GSO_ERP_PROJECT_STATE.md first.
Do not restart the project.
Do not change files outside the allowed list.
Do not commit or push unless explicitly told.
Report changed files, build result, git status, and risks.
```

## Completed Milestone: Family-Specific Margin Curves (Patch 14B.0A)
Nine researched family curves + family minimums implemented in calculator-emergency.server.ts (FAMILY_MARGIN_RULES; source "GSO 2026 competitor and margin study"); family selector + summary block on the emergency panel; three-level margin protection (target curve / family minimum / 40% global floor) through the existing phrase gate; documented tier-count mapping incl. >5 monotonic clamped interpolation; exact-alias family resolver (no fuzzy; unknown -> provisional curve + FAMILY MARGIN RULE NOT CONFIGURED); draft-quote snapshots carry full margin-rule metadata (engine 14B.0A-emergency). Tests 386 -> 391; build clean; tsc 308 = baseline; historical quotes untouched. Details: docs/GSO_COST_CALCULATOR_EMERGENCY_FIX.md.

## Milestone: Automatic Full Costing Engine Core (Patch 14B.1)
auto-costing.server.ts pure engine + loader auto-mode wiring (emode=auto) computing the full labeled five-family breakdown (D-spec lines with verified/owner-standard/estimated/missing sources) and feeding variable+setup into the 14B.0 tier pipeline; auto-mode draft saves are blocked pending 14B.1a server recomputation (no client-cost trust); manual mode stays as labeled fallback. Tests 391 -> 397; build clean; tsc 308 = baseline. Details: docs/GSO_COST_CALCULATOR_EMERGENCY_FIX.md.

## Milestone: Usable Automatic Calculator Form + Safe Auto Draft Save (Patch 14B.1a)
Automatic Costing form with CALCULATE COST, badge-labeled breakdown, missing-cost DRAFT ONLY banner, Finalizable indicator, copyable customer price summary; auto-mode draft saves recompute server-side (engine 14B.1a-auto, full autoBreakdown snapshot; client totals ignored); manual mode retained as fallback. Tests 397 passing (auto engine covered in 14B.1); build clean; tsc 308 = baseline. Deferred to 14C: DB pickers, per-family field hiding. Details: docs/GSO_COST_CALCULATOR_EMERGENCY_FIX.md.

## Milestone: Calculator Usability Cleanup (Patch 14B.1B)
Page restructured: header -> Cost Calculator section (auto form + breakdown + Pricing Tiers & Margin Review + customer summary + draft save) -> Legacy Manual Calculator wrapped in a collapsed "Fallback Only" details block with the unsupported-products warning (functionality preserved; no legacy content above the new tools). Renames applied; begin prompt added. Remaining for 14C: move the auto form physically above the tier/manual controls inside the section, per-family field hiding, freight/advanced collapse groups. Tests 397 -> 399; build clean; tsc 308 = baseline.

## Milestone: Daily-Use Calculator Layout (Patch 14C core)
Render order rebuilt: page opens directly with the Cost Calculator section (auto form first -> breakdown -> tiers/customer summary behind "View pricing rules & manual tier controls" collapse) -> collapsed "Advanced Pricing Tools" (old quote-builder header cards, sync/token/PowerShell content) -> collapsed "Legacy Manual Calculator - Fallback Only". All engines/gates/saves unchanged. Tests 399 -> 401; build clean; tsc 308 = baseline. Remaining polish: per-family field hiding, step headings, zero-state suppression of the tier table before first calculation.

## Milestone: Product-Driven Calculator Inputs (Patch 14C.1)
New pure engine app/lib/product-driven-costing.server.ts (engine 14C.1): server-derived sqft/waste/boxes/weeding/layer-ink from posted IDs + business inputs only; family-conditional form (What are you pricing? -> verified product/material pickers with price-status labels -> layers 0-14) replacing every manual technical field (blank cost, blank label, material $/sqft, waste %, boxes, weeding pages all removed from normal mode; Advanced overrides require reasons); provisional linear layer model documented; Mimaki gloss layers = DRAFT ONLY blocker; Chiron cap never doubled; Miron jar+lid separate tiered lines; Safe Care packout rules (1000/150/100 per box, $2/box); save re-fetches records and recomputes (engine 14C.1-product snapshot with selections+derived). Tests 401 -> 415 (14 new); build clean; tsc 308 = baseline. Rules doc: docs/GSO_COST_CALCULATOR_INPUT_RULES.md.

## Milestone: Standard + Premium Jar Families (Patch 14C.1B)
Shared classifier + compatibility + family mapping in product-driven-costing.server.ts; calculator families now 4x5 Bags / Standard Jars / Premium Jars (Chiron & Miron grouped via optgroups) / Stickers / Banners / Custom; 4x5 bag auto-selects the single verified blank; Miron jar-only records require a compatible top (size-token rule); save re-classifies from fetched records. Tests 421 -> 430; build clean; tsc 308 = baseline. NOTE: the original 14C.1B "lid-included sets skip the top selector" waiver was overruled by the owner and corrected by 14C.1B1 before commit (see next milestone). Data limitation: separate Miron top records may not exist yet in VendorProduct (seeds are combined sets) - add top records in the Vendor Cost Book to activate verified top pricing.

## Milestone: Required Miron Top Selection (Patch 14C.1B1)
Owner rule enforced: every Miron sale requires an explicit Top type selection in the UI, without exception - the 14C.1B combined-set waiver is removed (uiFamilyToEngine premium+jar_miron always -> miron-jars). Cost policy centralized in ONE shared function resolveMironTopLine (product-driven-costing.server.ts, TOP_ENGINE_VERSION 14C.1B1-required-miron-top): combined jar+lid sets charge the set price once; selecting the included standard top adds $0 incremental ("Standard top - included in selected Miron set", verified); a different compatible top adds ONLY the verified upgrade difference (max(0, top - included standard), both costs required); unverifiable difference = MISSING "TOP UPGRADE COST NOT VERIFIED - DRAFT ONLY" (never assumed $0); true jar-only records add the full qty-tiered top cost; no selection = MISSING "Top type - Required (Miron)" blocker. Canonical top types (type:standard-top / type:black-metal-top) render even with zero Vendor Cost Book top records so the selector is never absent. Loader + save action both build the mironTop policy server-side; snapshot engine 14C.1B1-required-miron-top records set/top selection, includes-standard-top flag, and basis. Chiron unchanged (cap included, no selector). Tests 430 -> 435; build clean; tsc 308 = baseline. Verified standard/black-metal top unit costs still needed in the Vendor Cost Book to unlock $-verified upgrades (until then upgrades stay Draft Only).

## Milestone: Complete Product-to-Price Quoting Flow (Patch 14C.2)
Chiron restored: classifier normalizes vendor/sku (real records are vendor
"SAFE CARE" with a space + productType plain "jar" — the old checks never
matched, so every Chiron jar fell to jar_standard and the Premium CHIRON group
rendered empty); owner precedence Miron top > Miron jar > Chiron/Safe Care >
standard jar > sticker bag > other; 5oz placeholder excluded before the Chiron
rule; family/class fit enforced at loader AND save (stale switches neutralized);
vendor-vs-material picker dedupe; empty optgroups never rendered. Sticker Bags
renamed + data-driven (bag_sticker class; 4x5/4x6/14x16/OZ today, future sizes
appear without route changes; single bag auto-selects; size-resolved owner
application rates — unknown sizes block). Jar multi-label builder (1-6 labels,
same-size or per-row type+dimensions, shared buildLabelRows for loader+save,
stale rows discarded, per-row missing blockers, application labor = labels
applied not jars). Automatic family pricing tiers straight from the calculated
job: per-quantity engine reruns, researched curves + 40% floor untouched,
requested quantity highlighted, no zero-row tables, customer price selection
("Use this price") -> customer-facing summary card (no internal cost/profit),
SAVE DRAFT QUOTE recomputes everything server-side (psearch GET-state
transport; selected tier resolved by quantity; posted totals ignored).
Snapshot engine 14C.2-multilabel-auto-tiers (topEngine
14C.1B1-required-miron-top preserved). Manual fields renamed/kept collapsed as
"Advanced Pricing Controls". Tests 435 -> 457; build clean; tsc 308 = baseline.
Limitations: no per-label material/layer overrides; application standards only
for 4x5/14x16 bags; standard jars + non-4x5 bags on the provisional universal
curve (labeled); Miron separate-top records still needed for verified upgrades.

## Milestone: Corrected Jar and Sticker-Bag Catalog Rules (Patch 14C.2A)
Owner-authoritative corrections to the (uncommitted) 14C.2 catalog pass. The
14C.2 classifier treated SAFE CARE vendor records as Chiron — WRONG: 3 oz /
4 oz / 5 oz normal jars are STANDARD jars (5 oz included in the calculator by
owner rule; caps counted once; no Top Type), and SAFE CARE alone never implies
Chiron. Chiron is now exactly two explicit records seeded additively via
tools/seed-chiron-jars.mjs against VendorProduct (Chiron 100 ml
cmrzkm4om0000w6ysvtyrt97k / chiron-100ml / $1.80; Chiron 150 ml
cmrzkm4u80001w6yslkmw0lfb / chiron-150ml / $1.90; vendor CHIRON; zero tiers;
nothing else touched — Miron tier records verified intact, 5 tiers each).
Chiron blank cost is FLAT at every quantity: enforceFlatChironCost() ignores
any stray tiers at loader AND save; labels render exactly "Chiron 100 ml — cap
included — $1.80 — Verified" / "Chiron 150 ml — cap included — $1.90 —
Verified". Miron unchanged (tiered cost, required Top Type, 14C.1B1 upgrade
logic). Sticker bags: owner size list 4x5/4x6/5x8/6x9/14x16 always renders —
OZ bag excluded from bag_sticker; unpriced records stay visible as NO PRICE;
5x8/6x9 (no records) render as canonical type:bag-<size> options that quote
Draft Only; size-specific application standards preserved (4x5/14x16 only).
Tests 457 -> 463; build clean; tsc 308 = baseline.

## Milestone: Neutralized Stale 4x6 Sticker-Bag Cost (Patch 14C.2A1)
tools/neutralize-4x6-bag-cost.mjs zeroed the never-verified $0.10 seed value
on VendorProduct cmrpjvdf10001av2aajhsnk4f (vendorSku preset:blank-4x6-bag)
and renamed it "4x6 Sticker Bag" — record active, no tiers, nothing deleted,
historical quotes untouched. The calculator now renders "4x6 Sticker Bag — NO
PRICE — not verified"; selection = missing blank-cost blocker, tiers Draft
Only, no borrowed 4x5 rules. Final sticker-bag statuses: 4x5 $0.09 Verified (SUPERSEDED 2026-10-08: $0.11) /
4x6 NO PRICE / 5x8 NO PRICE / 6x9 NO PRICE / 14x16 $1.00 Verified / OZ
excluded. Standard Jars confirmed: 3 oz + 4 oz + 5 oz + soda-can preset (owner
treats the can as a jar); Chiron/Miron/tops excluded. Tests 463 -> 467; build
clean; tsc 308 = baseline.

## Milestone: Unified Product Setup Foundation (Phase 15B)
ONE shared product-family registry (app/lib/product-family-registry.ts,
client-safe): canonical keys, owner labels, recipe-family vocabulary, legacy
aliases, calculator/product-setup/vendor-cost flags, marginRuleKey +
salesRuleKey indexes into the owner-approved tables, sort order — consumed by
the Cost Calculator (options + accepted URL values registry-driven; canonical
resolution in canonicalUiFamily) and Product Setup (registry-first recipe
vocabulary preserving every live string). Reserved dtp-bags entry registered
with calculatorEnabled=false — hidden from the live calculator until 15C.
Owner-standards registry (app/lib/owner-standards.ts): bag 4x5 $0.078125/label
($20/hr at 256), jar $0.20, art $8.3333 + print $1.00/design, weeding
$1.3333/page, packing $2.00/box, machine $8/hr PROVISIONAL — OWNER_LABOR and
all four calculator machine-rate call sites wired to it; legacy conflicting
rates ($0.1111 4x5, $25/hr, $0.15/side) quarantined in
LEGACY_CONFLICTING_RATES with tests proving they cannot override calculator
truth. Product Setup is the product home: grouped sections 1-6 (Basics /
Vendor Cost / Calculator Rules / Features / Shopify / Production Recipe),
read-only Vendor Cost panel over applied VendorProduct records with derived
status (Draft / Unverified / Verified x Active / Inactive via
deriveProductVerification — Cost Book review status upgrades the basis; cost>0
alone is labeled "implicit"), links into the Vendor Cost Book (single cost
store, unchanged apply flow), and the "+ New Product (guided wizard)" entry
(products/new keeps its URL and still redirects back with the draft selected).
Duplicate prevention (findLikelyDuplicates: sku / normalized name /
vendor+size-spec) WARNS before creating recipes (Add Product) and cost items
(Cost Book) — "Nothing was created or merged" unless "Create anyway" is
ticked. No schema change, no navigation change, no margin-curve change,
storefront/configurator/webhooks untouched. Tests 467 -> 481; build clean;
tsc 308 = baseline. 15C entry: flip dtp-bags calculatorEnabled + add the
bag_dtp class/engine family + Spektra seed per GSO_ERP_DTP_READINESS_PLAN.md.

## Milestone: Spektra DTP Bags Through the Unified Product Model (Phase 15C)
Custom Printed Pouches / DTP Bags is LIVE in the calculator via the shared
registry (dtp-bags calculatorEnabled=true; alias dtp-pouches preserved) — no
separate DTP page. Data seeded additively by tools/seed-spektra-dtp.mjs:
Vendor Spektra (cmrzqo6aa0000w618m9c8r624; USD, US, no customs/duty; $85 flat
freight per PO in shippingNotes) + four VendorProducts with EXACT owner tiers
(4x5x2 cmrzqo6gv0002w61849d331gw 0.9897/0.4922/0.4033/0.3232; 5x4x2
cmrzqo6yg000fw6189s0iy2r8 1.0504/0.5419/0.4697/0.3818; 6x5x2
cmrzqo7b4000sw6182tp2iwi6 1.1048/0.5864/0.5290/0.4341; 8x5x2
cmrzqo7no0015w61822yt0jd2 1.2418/0.6991/0.6799/0.5674 — 16 tiers as ranges
1000-2499/2500-4999/5000-7499/7500+) + 28 VendorProductAddOns (6 included
features + optional hang hole $0 per product). 4x5x2 vs 5x4x2 distinct (zipper
location). Engine: bag_dtp class (Spektra vendor/sku/name or non-preset dtp
type; legacy "DTP 4x5x2 Blank Pouch" preset stays out), dtp-bags engine family
= vendor-FINISHED branch: no dimensions/material/ink/machine/application/
weeding/packing/waste; MOQ 1,000 blocker below; vendor setup $0 verified line;
included-features line from DB add-ons; hang hole optional $0; $85 flat
freight as its own verified line INSIDE the cost/margin basis (tier pipeline
never double-adds; user-entered actual freight overrides the default); GSO
design charge = art $8.3333/design ONLY (owner rule: no in-house print setup
on outsourced production). Tier resolution = existing range-based resolver
(highest reached tier, never interpolated; above 7,500 stays on the top tier).
Automatic tiers default to vendor quantities 1000/2500/5000/7500 + requested
qty on the researched dtp-pouches curve (65/58/52/46/42, min 42; 40% floor
untouched). DTP form: size picker (unpriced future sizes NO PRICE/Draft Only),
qty (MOQ hint), designs, hang hole, customer name, notes, read-only included
spec; no in-house print inputs. Snapshot engine 15C-spektra-dtp with size/
vendor tier/unit cost/subtotal/freight+rule/design charge+rule/features/hang
hole/moq/tiers/selected tier; save re-fetches product+tiers+add-ons and
recomputes everything. Adding another DTP size = Vendor Cost Book records
only, zero code. Tests 481 -> 496; build clean; tsc 308 = baseline.

## Milestone: DTP Quantity-Based Margin Mapping (Patch 15C.1)
Corrected before commit: DTP margins now come from dtpMarginPctForQuantity()
(product-driven-costing.server.ts) — owner thresholds 1,000-2,499=65% /
2,500-4,999=58% / 5,000-7,499=52% / 7,500-9,999=46% / 10,000+=42%, values read
from the researched dtp-pouches curve (never duplicated). The generic
curveForTierCount row-count mapping (which compressed four rows to
65/58/46/42, dropping 52%) no longer applies to DTP; all other families keep
it unchanged. Vendor cost above 7,500 stays on the top Spektra tier while
margin follows the thresholds. Both the calculate and save tier pipelines use
the shared function. Tests 496 -> 501; build clean; tsc 308 = baseline.

## Milestone: DTP Size-Specific Owner Price Ladders (Patch 15C.2)
Hybrid pricing live: app/lib/dtp-owner-pricing.server.ts is the centralized
DTP CUSTOMER-price registry (vendor costs untouched in VendorProduct/Tier) —
20 owner prices keyed by vendorSku (4x5x2 1.67/0.88/0.74/0.61/0.60; 5x4x2
1.76/0.97/0.86/0.72/0.71; 6x5x2 1.84/1.04/0.96/0.81/0.81; 8x5x2
2.05/1.23/1.23/1.05/1.05 at 1,000/2,500/5,000/7,500/10,000), highest-reached
lookup, priceDtpQuote() as the ONE pricing function (loader + save). Tier
table rows are the ladder quantities + requested qty with Vendor tier / Owner
tier / Job cost / Owner unit price / Customer total / Gross profit / Gross
margin / Status columns. Safeguards: 40% warning target; hard floors 30/35/38
by band; $500 job-profit target; $350 strategic floor; BLOCKED (below cost /
under $350 / missing cost) never saves; below-floor or sub-$500 saves require
OWNER MARGIN OVERRIDE + reason (server-enforced; generic 40% gate bypassed
for DTP only). Design fees: first included, extras $25/$20/$15 by band,
repeat-order waiver checkbox; internal art cost keeps every design. Freight:
$85 internal, embedded by default; pass-through option backs it out of the
subtotal (never double-recovered). Custom owner unit price on the requested
qty recomputes server-side. Product mapping safeguard: ladders resolve by
vendorSku only — tests prove 4x5x2 and 5x4x2 never share (historical
mislabel regression). Product Setup shows the read-only DTP pricing-rules
card (ladders/floors/fees/source; editability = move the table to
ErpAdminSetting or a dedicated model — documented next step). Snapshot engine
15C.2-dtp-owner-price-ladders + costEngine 15C-spektra-dtp + dtpPricing
block. Tests 501 -> 509; build clean; tsc 308 = baseline.

## Milestone: Quote-to-Production Unification Audit (Phase 15D, audit-only)
No behavior changed. Inventoried: 3 quote creators (calculator draft save,
quote-builder save, agent-queue conversion) + the webhook payment updater;
approval chain (status gate + low-margin approval + approveCreateOrder
deposit/balance/full with boolean duplicate guards); 3 production-job creators
— quotes-page path (idempotent by quoteId findFirst but NO
jobTicket/assetInboxKey: intake/RIP tooling blind to those jobs), production-
page path (near-duplicate WITH tickets), orders_paid configurator branch
(pseudo-quoteId shopify_order_<gid> idempotency; unitCost 0). Gaps: no
transactional/unique-constraint duplicate protection; conversion does not
re-validate snapshot finalizability or DTP override state; quote holds no
productionJobId back-link. Plan: authoritative lifecycle on existing statuses
(draft->sent->approved->deposit_paid->paid=production-ready->production->
completed), ONE createProductionJobFromSource service with transactional
idempotency + always-assigned tickets + family checklist templates (DTP =
outsourced Spektra purchase checklist from the snapshot dtp/dtpPricing
blocks), webhook routed through the service only behind output-equivalence
tests. NO schema migration needed for 15D.1 (optional later: unique index on
(shop, quoteId); queryable vendor-PO fields). Docs:
GSO_ERP_QUOTE_TO_PRODUCTION_AUDIT.md + _PLAN.md.

## Milestone: Central Production-Job Creation Service (Patch 15D.1)
ONE creation path for all sources: app/lib/production-job-source.server.ts
(createProductionJobFromSource; erp_quote / shopify_order / manual_admin).
Concurrency-safe idempotency WITHOUT a migration: transaction-level
pg_advisory_xact_lock keyed by deterministic FNV-1a 32-bit hash pair of
shop|sourceType|sourceId (raw SQL documented; SQLite dev no-ops). The three
divergent creators are deleted (quotes page ~110 lines, production page ~120
lines, webhook ~300 lines; net -571): every job now gets
jobTicket/assetInboxKey/itemTicket/ripJobName/suggestedFileName (closes the
J1 gap — intake/RIP tooling sees quote-created jobs), full snapshot carry,
source event with actor, quote back-link note, and paid->production status
move. Conversion re-validates the STORED snapshot: missing costs refuse, DTP
BLOCKED refuses, DTP override without a written reason refuses. Family
checklists: sticker-bags/standard-jars/premium-jars (Miron top verification
step)/stickers-labels/banners/default + DTP outsourced Spektra purchase
workflow (artwork -> PO -> proof -> confirm -> receive -> QC -> deliver ->
complete; no print/machine/application). Webhook: payment branch byte-
identical; configurator branch through the service behind a field-for-field
parity fixture (pseudo-quoteId, tickets, filenames, summaries, snapshots).
UI: exact disabled reasons + Open Production Job + created date on Quotes;
source type/link on the production board. Tests 509 -> 522 (13 new incl. a
real concurrent-call test over an async advisory-lock fake); build clean; tsc
306 (TWO BELOW the 308 baseline — the deleted duplicates carried two
pre-existing errors). Alerts/proof-sheet behavior preserved (alerts stay in
the routes post-call).

## Milestone: Quote / Product Naming Cleanup (Patch 15D.2)
Root causes from live testing fixed. (1) "Unnamed Quote": calculator drafts
save without company/customer and the CRM header fell back to a literal —
getQuotes now attaches a server-resolved displayName
(resolveQuoteDisplayName: "Customer — Product" | product | customer |
"Custom Quote") and the literal is gone. (2) "NoProduction Test Sticker
selected / unknown": the calculator product-name input PREFILLED with the
manual panel fallback label "Not selected / unknown" (pm.productLabel ||
emergency.family.label); typing into it fused the fragments and nothing
sanitized server-side. Fixes: prefill now uses the real record name, else the
registry family label, else blank; the save action resolves the name through
ONE shared resolver (app/lib/commercial-name-resolver.server.ts) with the
authoritative precedence (explicit entry -> VendorProduct/record name ->
family owner label -> "Custom Quote") and placeholder-fragment stripping that
repairs the exact corruption ("NoProduction Test Sticker selected / unknown"
-> "Production Test Sticker") without ever touching legitimate No…-prefixed
names. Shopify order line titles pass through cleanCommercialName (quote-ID
note matching, totals, quantities untouched). Production service: quote/
manual item titles cleaned; quote-path suggested filenames use the shared
safeNameToken (PRODUCTION-TEST-STICKER; dimensions preserved; never blank;
tickets untouched); the Shopify-order namer stays VERBATIM for webhook
parity. Historical quotes/jobs are never mutated (display-time resolution
only; a backfill utility remains an optional future admin tool). Tests 522 ->
531; build clean; tsc 306 = current baseline.

## Milestone: Actual Cost & Final Margin Audit (Phase 15E, audit-only)
No behavior changed. Verified: saveFinalCosts recomputes revenue/print/
material server-side (revenue from item rows — never client-posted); recorded
print_log rows beat the live preview; manual-vs-print_log material split
prevents print/material double count; material formula matches the
(used+waste+reprint)×cost concept with pulled/estimated fallbacks; inventory
movements audited with before/after. Gaps found: finalize is an ungated
checkbox (zero actuals finalize freely; live-preview print cost silently
becomes final; finalizedBy hardcoded "GSO ERP"; finalized rows silently
editable; uncheck = unaudited reopen); labor rate defaults to legacy $25;
DTP has one flat outsource field (invoice/freight/credit unstructured —
freight double-count risk); no negative-stock guard confirmed; deduction qty
can diverge from costed qty. Plan: 15E.1 = pure assessFinalization gate
module (READY/WARNING with reason/BLOCKED incl. DTP invoice + preview
demotion + zero-revenue block), finalize snapshot + variance + actor,
reopen intent (owner phrase + reason + prior-totals audit event), DTP
three-field outsource entry summing into the existing column — NO schema
migration. Pricing feedback stays owner-reviewed (variance rollups ->
suggested standards -> approval -> Cost Book/standards edit; never
automatic). Docs: GSO_ERP_ACTUAL_COST_AUDIT.md + _PLAN.md.

## Milestone: Governed Actual-Cost Finalization (Patch 15E.1)
Finalization is now gated, audited, and immutable-by-default. Pure module
app/lib/actual-cost-finalize.server.ts (gate/formulas/variance/snapshot/
actor/zero-vs-missing) + production route governance: finalized jobs refuse
saveFinalCosts edits until reopenJobCost (phrase "OWNER COST REOPEN" + 5+
char reason; prior totals/components/finalizedAt/By embedded in the reopen
event); finalize runs the server-recomputed gate — BLOCKED refuses (zero/
negative revenue, negative components/total, DTP missing Spektra invoice or
invalid invoice/freight normalization, deducted-stock-with-no-costed-usage,
labor minutes without rate, already finalized), WARNING requires a typed
reason (live-preview print cost, missing expected material, unconfirmed $0
labor, missing DTP actual freight, >25% deduction drift), READY otherwise;
the actual_cost_finalized event embeds the complete input/component/variance
snapshot and the REAL session actor (email/name/user:id/shop-admin fallback —
"GSO ERP" hardcode removed). DTP actuals are structured (invoice subtotal +
additional charges - credit -> actualOutsourceCost; actual freight ->
actualShippingCost; includes-freight control backs freight out so it is
counted ONCE) and DTP requires no print logs/material/ink/machine/
application. Labor rate no longer defaults to the quarantined $25 (blank
until confirmed; explicit $0 needs its checkbox). Blank inputs are NOT
entered (null) and never become authoritative zeros; variance percent is
unavailable (not 0%) without an estimated cost. Board panel shows the gate
status + reasons + variance and locks inputs when finalized. Tests 531 ->
543 (12 new); build clean; tsc 306 = baseline; no schema migration;
historical finalized rows untouched.

## Milestone: Actual-Cost Reporting & Pricing Feedback (Patch 15E.2)
app/lib/actual-cost-reporting.server.ts + Reports Dashboard section:
finalized-only profitability (open jobs excluded + counted; legacy finals
labeled), executive summary (jobs/revenue/cost/profit/WEIGHTED margin/
variance/below-floor/warnings/reopened/reprint/top families), per-job report
with filters (family/customer/actor/margin-below/warnings/reopened/variance
sign) + leakage flags + source links, aggregates by family/product/customer
(provisional email->company->name grouping)/vendor/quantity band — weighted
margin is the KPI, never percentage averages; DTP rows carry invoice/freight/
tier/custom-price detail with 4x5x2 vs 5x4x2 kept distinct. Centralized
LEAKAGE_THRESHOLDS (40% target, family floors incl. banded DTP, 5-pt margin
drop, 10% cost, 20% freight, 5% vendor invoice, 12% waste, 2% reprint,
warning/reopen flags). Pricing feedback: 3+ comparable finalized jobs (5+ =
high confidence) -> evidence cards (current standard vs observed, variance,
supporting tickets) -> owner review queue accepted/dismissed/deferred stored
in ErpAdminSetting category "pricing-feedback" — destination pricing data is
never written automatically. CSV exports (jobs/families/products/vendors/
feedback) server-generated without snapshots/phrases. Variance % shows
"unavailable" when the estimate is zero. Tests 543 -> 554; build clean; tsc
306 = baseline; no schema migration; nothing mutated.

## Milestone: Report Event Readability + Historical Name Cleanup (Patch 15E.3)
app/lib/production-event-presenter.server.ts: finalize events summarize as
Final cost/profit/margin/Variance/Gate/Reason (SNAPSHOT payload parsed);
reopen events show previous final figures + reason (PRIOR FINAL payload);
job-created/proof/alert/status/note events titled; malformed JSON falls back
safely; blank/unknown events render compact "Legacy event" cards — raw JSON
only inside the collapsed "Show audit details" -> "Raw event data" block, and
original event data is never lost. Display-only historical name cleanup via
the shared resolver: dashboard top products + events, production board item
titles (displayTitle), CSVs; stored values/IDs/snapshots/tickets/filenames
untouched ("NoProduction Test Sticker selected / unknown" displays as
"Production Test Sticker"). New READ-ONLY dry-run name audit on the Reports
Dashboard (?nameaudit=1): assessCommercialName grades QuoteItem/
ProductionJobItem names HIGH (corruption pattern — only class eligible for
the documented future owner-approved backfill) / MEDIUM (placeholder-only) /
LOW (cosmetic); no write path exists (test-pinned). Backfill itself NOT
built. Tests 554 -> 561; build clean; tsc 306 = baseline.

## Phase 15F — Product setup & admin consolidation AUDIT (2026-07-24)
Audit-only; zero app-behavior changes. Delivered 4 new docs:
ADMIN_ROUTE_AUDIT (route decisions on top of the 15A inventory),
PRODUCT_SETUP_PLAN (9-tab true-tab home, query-state tabs, creation
workflow Draft->Unverified->Verified->Active with activation blockers),
SETTINGS_OWNERSHIP_PLAN (ownerConfig ErpAdminSetting contract: key-embedded
namespace because @@unique([shop,key]) spans categories; JSON envelope
carries schemaVersion/updatedBy/note/previous since no updatedBy column; no
migration needed), NAVIGATION_PERMISSION_PLAN (Daily Work / Products &
Pricing / Operations / Owner-Audit groups; verified NO role checks exist —
interim owner-email allowlist gate defined, honest about limits). Roadmap
15F.1-15F.5 recorded in CONSOLIDATION_PLAN. Tests 561, tsc 306, build clean
(docs-only).

## Phase 15F.0 — EMERGENCY calculator forensic audit (2026-07-25)
Audit-only (15F.1 owner settings PAUSED behind it). Owner-reported "quotes
too low" fully explained: the live 100x3x3 sticker quote reproduces TO THE
CENT from production records ($12.2580 cost -> $30.645 at 60%), so the
arithmetic is exact — the money is missing structurally. P0-1: non-DTP tier
margins map by ROW COUNT (curveForTierCount), so the requested quantity
re-interpolates the researched curve (100 -> 60% instead of 65%; neighbors
shift; >=1000 always 40%). P1: machine time (DB Mimaki $5/hr@150sqft/hr
exists, product flow passes 0 minutes), cutting time (no line exists),
outbound shipping (defaults $0), packing for stickers/banners/premium jars
(no rules) — all $0 on "Ready" quotes. P2: no minimum job economics outside
DTP; sticker volume pricing collapses (1,000 x 3x3 = $64.30 vs ~$200-300
market); blanks not waste-adjusted in product flow; recipe waste unwired;
machine-rate conflict $5/$8/$25. NO unit-conversion, mapping, rounding, or
display/save parity defects found; DTP verified working as designed (2,500
4x5x2 -> $1,323.83 landed, 39.83% WARNING). New docs:
CALCULATOR_FORENSIC_AUDIT (findings + P list), CALCULATOR_COST_MATRIX
(component x family), CALCULATOR_QUOTE_FIXTURES (7 reconstructed quotes),
PRICING_CORRECTION_PLAN (sequence 15F.0a-e + owner decision list; smallest
patch = 15F.0a quantity-based margins). Tests 561 -> 579 (18 forensic pins
in tests/calculator-forensic-fixtures.test.ts); tsc 306 = baseline; build
clean; no app behavior changed.

## Phase 15F.0 — PRODUCTION-READY PRICING ENGINE (2026-07-25, implemented)
The calculator now emits customer-ready prices or exact blockers. Delivered:
complete cost contract (machine $8/hr x verified 150 sqft/hr with formula
lines; square-rect cutting $6.53/54x54-page owner model, contour/die BLOCK;
packing never $0 — rules + jar 100/box default + single-box floor, labeled;
outbound shipping EXCLUDED-with-statement, inbound freight unchanged);
quantity-band margins via shared marginPctForQuantity (P0-1 dead: row count
can never shift margins; loader+save identical); NEW
app/lib/commercial-pricing-policy.server.ts (candidates -> max() ->
controlling rule; premium spot-gloss floor for gloss/white stickers; family
minimum slots null pending owner numbers); multi-design split display
(qty=total labels, designs share); multi-line sticker jobs (independent
lines, per-line bands/premium, job-level packing once, combined price; save
recomputes via fReadAll); READY TO QUOTE / BLOCKED presentation with
includes/not-includes; snapshots add commercialPricing/multiLine/designSplit
blocks under engine 15F.0-production-ready-pricing (DTP pipeline byte-
preserved at 15C.2). Acceptance: 11 fixtures in
GSO_ERP_CALCULATOR_QUOTE_FIXTURES.md (100x3x3 -> $60.45 at 65%, in market
range; DTP 2,500 unchanged $2,200/39.83% WARNING). Owner decisions listed in
GSO_ERP_PRICING_OWNER_DECISIONS.md (contour cutting, sticker ladder,
minimums, jar packing density, $8 ratification, banner finishing, blank
waste, recipe waste, overhead, band edges). Tests 579 -> 597 (new
production-ready-pricing.test.ts; forensic pins updated to corrected
values); tsc 306 = baseline; build clean; no migration; historical
quotes/snapshots and Shopify payment/production flows untouched.

## Phase 15F.0-FINAL — employee-ready commercial pricing (2026-07-25)
Closed the commercial gaps on the production-ready engine (no migration; DTP
ladders/vendor costs untouched; historical quotes untouched). Sticker AREA
market floor (sqft-banded $8.00-$3.20 + setup recovery; documented low-end
anchors) now controls volume stickers (1,000 x 3x3: $117.34 -> $209.33, in
the $200-300 band); provisional minimum gross profits (25/75/75/100/25/25,
owner $25/hr basis) + order minimums (stickers 25 / banners 40 / custom 25)
are live max() candidates — NO unit-price floors by design; contour kiss
cutting quotes automatically (x1.15/1.35/1.60 of the $6.53 page standard,
plain-language picker; die-irregular still BLOCKS); DTP normal-ladder quotes
are READY with an informational sub-40% note (floors/$500/$350/overrides
exact); banner finishing deterministic ($5 setup + $0.60/ft hems + $0.30
grommets @24in) and banners pack in $4 tubes; sticker boxes 5,000/box;
multi-line jobs apply job-level packing and minimums ONCE. 14-fixture
acceptance book + market calibration in
GSO_ERP_CALCULATOR_QUOTE_FIXTURES.md (no fixture below its market band).
Provisional-vs-ratify split in GSO_ERP_PRICING_OWNER_DECISIONS.md. Tests
597 -> 605; tsc 306 = baseline; build clean.

## Owner-corrected Roland print profiles (2026-07-25)
Machine-time model corrected per owner RIP screenshots: per-MODE speeds
(CMYK 150 sqft/hr verified; Gloss/Emboss 110 and White HD 75 sqft/hr PER
SELECTED LAYER; overprint 1x per layer — no hidden White-HD 3x), replacing
the equal-speed passes multiplier; minutes = hours x 60 with the full
formula on the machine line. Fixture 5 machine $21.49 -> $27.35 (owner
worked example matched to the cent); gloss/white fixtures repriced (F5
$385.95, F6 $397.09, F7 cost 64.54/final $202.00 unchanged); layerless jobs
unchanged. Tests 605 -> 606; tsc 306; build clean.

## Patch 15F.0G.1 — printer-specific Mimaki/Roland throughput (2026-07-25)
[SUPERSEDED by 15F.0G.2 below — the 169 figure was INCORRECT for the active
RasterLink profile and is retired; kept for log integrity only.]
Mimaki UCJV300 CMYK corrected to the then-assumed 169.0 sqft/hr via a
printer-mode registry that overrides the stale generic 150 Machine value
(documented rule: a deliberately updated record supersedes the registry; no
migration). Roland profiles unchanged (150 CMYK + 110/75 per layer). Mimaki
white pass time falls back to the CMYK baseline labeled provisional; Mimaki
gloss BLOCKS with "Verified Mimaki gloss production and ink profile
required"; Roland ratios never leak into Mimaki (test-pinned). Breakdown
names the printer-specific source; loader/save share the resolver. Mimaki
fixtures repriced (100x3x3 $60.33, bags $540.85/$897.45, Chiron $2,551.16/
$3,049.14, banners $72.12/$118.37); 1,000x3x3 final unchanged at $209.33
(area floor); Roland premium fixture stays 3.4191 hr; DTP untouched. Tests
606 -> 610; tsc 306; build clean.

## Patch 15F.0G.2 — Mimaki UCJV300-130 RasterLink throughput (2026-07-25)
The interim Mimaki single-rate figure was incorrect and is fully retired
(test-enforced absence). Mimaki now prices from the owner-verified COMBINED
RasterLink profile (600x1200 VD / 32-pass / Bi-direction / Fast Print High,
LUS-170): 1-layer 51.6 / 2-layer 18.2 / 3-layer 11.8 / 4-layer 8.6 sqft/hr
x 1.15 turnaround applied once (hours = sqft/rate x 1.15; minutes = hours x
60; recovery = hours x $8). Layer totals 5+ BLOCK ("Verified Mimaki
RasterLink layer profile required"); Mimaki gloss ink stays BLOCKED; Roland
remains the unchanged ADDITIVE model (150 + 110/75). Owner examples pinned:
19.26 sqft CMYK ~25.8 min; two-layer ~73.0 min; 100x3x3 ~9.29 min/$1.24;
1,000x3x3 ~92.9 min/$12.38. Mimaki fixtures repriced (100x3x3 $62.93;
1,000x3x3 final unchanged $209.33 via the area floor; bags $577.59/$970.94;
Chiron $2,558.26/$3,060.96; banners $78.67/$124.92; multi-line $202.00
unchanged). Roland premium fixture stays 3.4191 hr; DTP untouched. Tests
610 -> 612; tsc 306; build clean.

## Patch 15F.0G.3 — provisional Mimaki gloss ink + RIP calibration (2026-07-25)
Routine Mimaki gloss quotes are READY (owner decision): provisional gloss
estimate = adjustedSqft x 0.6 ml/sqft CMYK basis x layers x glossFactor
1.00 x $0.176/ml, labeled estimated with the full formula (blocks only for
missing basis/price, 5+ layers, or other missing components). White ink
stays verified; whiteFactor kept separate. New premium Mimaki quotes
snapshot premiumInkEstimate (profile, basis, layers, factors, estimated
ml/costs, source version) — immutable calibration baseline. New
app/lib/ink-calibration.server.ts: read-only estimate-vs-actual comparison
(never replaces quote estimates) + owner-review recommendations (group by
printer/profile/ink type/material family; weighted factor = actual ml /
base estimated ml; min 3 finalized jobs; confidence low/medium/high) —
never auto-applied; factors become editable via
ownerConfig.inkCalibration.mimaki.* in 15F.1. Customer summary notes
"Premium ink usage is estimated for quoting and reconciled against RIP
actuals after production." Live fixture: 585 x 7.13x3.13 x 3 gloss contour
on Mimaki = $249.65 cost -> $567.39 premium READY ($107.76 machine, $10.64
CMYK, $31.91 gloss est.). Tests 612 -> 621 (new ink-calibration suite +
G.3 fixtures; two obsolete gloss-block pins rewritten); tsc 306; build
clean; no migration; Roland/DTP untouched.

## Phase 15F.0J — print pipeline + calibration ground-truth AUDIT (2026-07-25)
Audit-only. Verified: the intake pipeline is REAL and largely built —
scheduled task "GSO Print Intake Agent" (this RasterLink PC) + deterministic
ERP route-plan (ticket-first matching, white/gloss->Roland LG-640 rules,
Roland hot folder ENABLED at VersaWorks7 Input-A), SHA-256 ledger dedupe,
originals preserved in _routed-archive; RasterLink result sync uploads CSVs
into PrintLogImport/Entry with raw text/rows retained; ONE authoritative
advisory-locked ticket generator (15D.1). Gaps: no Roland result watcher
(manual export only); JobInfo->CSV converter unlocated (owner question);
no PrintIntake DB record/ticket for unmatched files; layout/pass/copies/cut
fields not explicitly parsed. Measured Mimaki sample (owner data): 2-layer
job ran 6.08 sqft/hr vs the 18.2 provisional (3x slower, feed-length
dominated) and CMYK ~1.54 ml/sqft vs the 0.6 basis — calibration data
collection is the priority; combined-layer table stays provisional.
Multi-line sticker defects CONFIRMED (lines silently ignored below count 2;
qty-0 lines vanish; primary-line replacement unstated) -> smallest first
patch 15F.0J.1. 4x5 owner-truth matrix: engine underprices the owner bag
sheet at every cell ($0.29-$1.25/bag; owner-implied margins 58-68%) ->
recommend owner 4x5 ladder as a commercial candidate + operator-labor
model + min-profit-per-machine-hour. Roland all-time CSV NOT present in
this environment — forensic methodology locked, measured tables PENDING
DATA. 13 new docs (see GSO_ERP_PRINTER_CALIBRATION_PLAN.md for the phased
roadmap). Tests 621; tsc 306; build clean; git diff --check clean; no code
or data changed.

## Phase 15F.0J.1 — Roland LG-640 all-time log forensics (2026-07-26)
Read the NAS CSV in place (1.1MB, 5,219 rows, 2026-03-26..07-24; source
untouched, never copied into the repo). 695 accepted completion records
(dupes/cancels/queue events excluded; 1,125 duplicate-completion rows +
483 exact dupes detected). MEASURED LG-640: CMYK median 18.8 sqft/hr (p75
40.4, n=127 HIGH) vs assumed 150; gloss stage 6.6 (p75 11.9, n=164 HIGH)
vs assumed 110/layer; white ~5 (n=7-14) vs 75; ink CMYK 1.05 / white 1.9 /
gloss 2.83 ml/sqft vs the 0.6 basis. Utilization ~99% (layout ~= artwork;
feed-length-driven, fixed 5-50 min per stage present; stages additive;
gloss LAYER count not inferable from logs). Elapsed is wall-clock —
medians = occupancy truth, p75 ~= run speed; final runtime rates await the
attended-vs-idle capture (J.2). Fixture impact (calibration-fixtures.csv):
1,000 4x5 +3X gloss = 5.24 assumed hr vs 42.7 (p75) - 78.4 (median) hr
occupancy; ink $73.58 assumed vs $292 measured — confirms Roland premium
work is severely underquoted; owner-ladder + occupancy pricing justified.
Anonymized derived outputs committed under analysis-output/roland/ (8
files). Docs: ROLAND_LOG_FORENSIC_ANALYSIS + ROLAND_PROFILE_CALIBRATION
rewritten with measured tables; CALIBRATION_PLAN + COST_COMPLETENESS
updated. Tests 621; tsc 306; build clean; app behavior unchanged.

## Patch 15F.0J.2 — multi-line sticker quote safety (2026-07-26)
The audited silent-loss defects are fixed: additional lines activate at
count >= 1 ("01" works; invalid counts rejected with messages); the main
sticker form is ALWAYS Line 1 (additional = Line 2+, stated in the UI);
active incomplete lines surface exact field errors, block READY TO QUOTE,
and refuse the save (never silently dropped — the qty>0 silent filter is
removed from combineStickerLines); explicit Add/Remove line buttons; full
totals panel (lines/pieces/designs/sqft/adjusted/machine/ink/cutting/
line costs/job packing once/job cost/price) + per-line detail table.
Save mirrors the loader (normalizeAdditionalLineCount + validateStickerLine
shared); snapshot multiLine block now includes Line 1 and the totals; no
schema change; DTP/other families untouched. Tests 621 -> 629; tsc 306;
build clean.

## Patch 15F.0J.3 — Roland measured ink calibration (2026-07-26)
Quote-time Roland LG-640 ink now uses the MEASURED forensic medians via the
printer-specific ROLAND_INK_CALIBRATION profile (version
15F.0J.3-roland-measured-ink; source + period + confidence + area basis
documented in the constant and every ink line's formula/note): CMYK 1.05
(HIGH n=127) / white 1.90 x SELECTED layers (MEDIUM n=14-21, never assumed
3X) / gloss 2.83 x selected STAGES (HIGH n=164) ml per layout-proxy sqft
(waste-adjusted sqft, labeled; no second multiplier), coverage 1.00
default exposed. Generic 0.6 basis retired for Roland; Mimaki paths
byte-identical (test-pinned); runtime untouched. Snapshots record the
inkCalibration block whenever any line prints Roland (primary or
multi-line row). Fixture impacts: 585-label 3X gloss job $169.82 ->
$312.71 cost / premium price $385.95 -> $710.71; plain Roland CMYK
+$9.01/100.7 sqft; 0 gloss stays $0. Tests 629 -> 635; tsc 306; build
clean; no migration.

## Patch 15F.0J.4 — RIP capture widening + Roland actuals pipeline (2026-07-26)
Shipped without schema changes: NEW app/lib/rip-capture.server.ts (pure
VersaWorks all-time parser with name-mapped colon ink arrays + dual-channel
sums, event classes, mm->in dims, elapsed seconds, source-record
fingerprints, runtime quality flags with calibration-vs-occupancy
eligibility split, calibration candidate builder, Mimaki converter
contract + widened-field extractor). Active upload branch (13A.6D)
widened: elapsed print time now captured (printMinutes was 0), _gso block
(fingerprint/flags/eligibility/matchMethod) in every VersaWorks rawRow;
manual import path gains fingerprint dedupe + canceled/error audit
handling + match-method recording; review page surfaces quality flags,
eligibility split, canceled/error audit notes, and PROBABLE-match
warnings. Roland pipeline: NAS drop folders + SECOND instance of the
existing sync watcher (tools/gso-roland-sync-config.example.json; install
steps documented, task NOT installed); one manual step remains (VersaWorks
job-log export — no supported export API). Agent v1.3 reports full SHA-256
(fileHash) alongside hash8; live task deploys by script replacement.
JobInfo converter still unlocated (negative machine search documented);
required contract published. Pricing outputs byte-identical (test 20 +
unchanged calculator suites). Tests 635 -> 650; tsc 306; build clean.

## Patch 15F.0J.4A — non-recursive print intake inbox (2026-07-26)
Root cause: the agent's recursive scan treated archive/work subfolders as
intake, so one new test file waited behind 84 unrelated files. Fix: agent
v1.4 scans Get-ChildItem -LiteralPath <root> -File (no -Recurse) — root =
inbox, subfolders never traversed regardless of name; hashing/ledger only
for top-level files; routing, ticket generation, SHA-256 dedupe, archive
moves, destinations, API all unchanged. Self-test rewritten (root
pdf/ai/tiff/png eligible; 1-level and deep subfolder files ignored; 200
nested files leave the scan result unchanged; cutoff/reservation/claims
intact) — 0 failures; repo pin test added. Tests 650 -> 651; tsc 306;
build clean. Deploy by replacing the live task's script.

## Patch 15F.0J.5 — automatic print-intake job creation + linking (2026-07-26)
Dropped files no longer require ANY pre-existing quote/job: exact matches
reuse the existing job/ticket (13A.6G ladder unchanged); unmatched files
with deterministic printer/mode (safe filename hints — premium -> Roland,
explicit tokens, default CMYK -> Mimaki; bare "3x"/"White Widow" hazards
protected; conflicts block) AUTO-CREATE one PrintIntake record + one
controlled ProductionJob via the SAME advisory-locked ticket generator
(idempotent on shop+full-SHA-256: lock + in-transaction recheck + P2002
backstop). Nothing commercial fabricated (qty 0, $0, "Unlinked (print
intake)", source=print_intake, event logged); jobs appear on the Production
Board for later quote/order/customer linkage; routed copies named
<TICKET>__<PRINTER>__<MODE>__<SAFE-ORIGINAL>__A1 so RIP actuals match by
ticket automatically. Route-plan API records matched-file linkage and
returns routeable auto-created plans with linkage WARNINGS (needs_review
retired for deterministic files; true blockers still review). Agent v1.5
sends full hash+size on the plan call; archive-after-verified-route order
test-pinned. SCHEMA: focused PrintIntake migration CREATED but NOT applied
(deploys via npm run setup; rollback = drop table). Live fixture "GSO
PIPELINE TEST_3X SPOT GLOSS_Roland.pdf" -> Roland GLOSS-3X auto-create,
test-pinned end-to-end at the pure layer. Tests 651 -> 663; tsc 306; build
clean; agent self-test 0 failures.

## Patch 15F.0J.5A — print-intake auto-create transaction fix (2026-07-26)
Live-deploy failures fixed: advisory lock cast to ::text (VOID
deserialization error gone; lock still held; blanket catch narrowed —
only SQLite skips, real failures throw advisory_lock_failed); nonexistent
ProductionJob.source removed from create (PrintIntake owns provenance via
generatedProductionJobId + created_from_print_intake event + markers).
Route-plan catch returns actionable safe error codes with connection
strings redacted. New fixture pinned: "GSO PIPELINE TEST 3_1X SPOT
GLOSS_Roland.pdf" -> Roland GLOSS-1X (the bare "3" never counts) ->
GSO-...__ROLAND__GLOSS-1X__...__A1. Rollback-on-failure and duplicate-hash
reuse re-pinned. Tests 663 -> 665; tsc 306; build clean; agent self-test 0
failures; no schema change (migration from J.5 unchanged, already applied
in production).

## Patch 15F.0K.1 — ownerConfig plumbing + Pricing Settings (2026-07-26)
First slice of the 15F.0K market-calibration plan (audit approved; K.2-K.5
NOT started). NEW app/lib/owner-config.server.ts: validated JSON envelopes
in ErpAdminSetting (category OwnerConfig, valueType json, @@unique shop_key)
— { schemaVersion:1, payload, updatedAt, updatedBy (resolveActorFromSession),
note (required >=5 chars), previous (last-good envelope minus its own
previous; one-step restore) }. Fail-closed contract: missing row ->
code_fallback, corrupt/invalid -> invalid_config_fallback with exact reason;
validation all-or-nothing per key (no partial merges); validators reject
non-finite/zero/negative/over-cap values so a bad config can never zero or
corrupt a price; db failure -> code constants. K.1 wires EXACTLY three keys:
ownerConfig.pricing.minimumGrossProfit / .minimumOrderTotals /
.areaFloorBands. minimumUnitPrices is deliberately NOT read (unit floors
activate in K.2 — a rogue row is ignored, test-pinned). Commercial pricing
stays pure: computeCommercialPrice/combineStickerLines gained OPTIONAL
policyValues (absent = code constants, byte-identical — equivalence
test-pinned); the calculator loader AND save action resolve config once via
resolvePricingPolicyConfig and pass it through (loader/save parity). New
staff page /app/erp/pricing-settings (route registered + nav link): per-key
source badge (owner_config / code_fallback / invalid_config_fallback +
reason), effective values, edit forms with required change note, Restore
previous, and confirm-gated Reset to code defaults; component consumes
loader data only (no .server import in the client graph). Research margin
curves, market targets, unit floors, rounding, and override changes are NOT
loaded — with no saved config every price output is unchanged. DTP pipeline
untouched. Tests 665 -> 684 (19 new: defaults mirror constants, K.1
key-scope pin, validator rejections, envelope fail-closed parsing, resolver
shop-scoping + rogue-key ignore + db-failure fallback, save/restore/clear
audit + one-step previous, computeCommercialPrice/combineStickerLines
equivalence, wiring direction proof). Full suite 684; build clean; no
migration; no Shopify/intake/production/DTP surface touched.

## Patch 15F.0K.2 Stage A — config margin bands + tier ladders, equivalence-locked (2026-07-26)
Structural stage ONLY (research calibration = Stage B, NOT started). Margin
resolution is now per-family quantity BANDS resolvable through ownerConfig:
NEW keys ownerConfig.pricing.marginCurves ({families:{key:{familyMinPct,
bands:[{minQty,targetPct}]}}}) and ownerConfig.pricing.tierLadders
({defaultLadder, families:{canonical-ui-family:[qty...]}}) with strict
validators (curves: exactly the 8 configurable families required —
dtp-pouches + provisional-universal REJECTED (code-only), optional
allowlisted variant bags-4x5-double, first band minQty MUST be 1, strictly
ascending, targetPct 40-95 and >= familyMinPct; ladders: the 6 calculator
families required, dtp-bags REJECTED, 1-16 strictly ascending integers).
Stage-A defaults are the EXACT positional translation of the five-point
curves at the global edges: bands at minQty [1,128,256,640,1000] (1, not 64
— quantities 1-127 always took curve[0]) with every familyMinPct preserved;
ladders [64,128,256,640,1000] for every family. ONE shared resolver
(resolveMarginPctForQuantity: config bands -> positional rule ->
40% floor) now feeds computeCommercialPrice AND both route tier-default
maps (loader/save parity); marginCurveKeyFor gives double-sided 4x5 bags
the bags-4x5-double variant key, which falls back to bags-4x5 while no
config entry exists — sides price identically (test-pinned). DTP ladder
stays DTP_LADDER_QUANTITIES in code; a posted eqty list still overrides
config ladders. Pricing Settings gained editors for both keys (band text
format minQty:targetPct, per-family ladders, note/restore/reset). NO
research values loaded — with no saved config every price, candidate,
controlling rule, and snapshot field is byte-identical (oracles: untouched
dollar-pinned forensic/production-ready/DTP suites + NEW
tests/margin-curve-equivalence.test.ts proving old==new at every band
boundary for all nine families). Three obsolete STRUCTURE pins updated to
the new mechanism with the same invariants (production-ready loader/save
parity pin, dtp ladder-branch pin, product-driven curve/floor pin) — no
numeric expectation changed anywhere. Tests 684 -> 698; build clean; tsc
306 = baseline; no migration.

## Patch 15F.0K.2 Stage B — 4x5 bag research calibration (2026-07-26)
DELIBERATE repricing, owner-approved values only — 4x5 sticker-applied bags
and their display ladder; NOTHING else. Code defaults now carry the
study-calibrated curves: bags-4x5 single 1:65/128:64/256:61/500:58/640:57/
1000:55/1500:52/5000:50 and NEW bags-4x5-double 1:65/128:61/256:58/500:54/
1000:52/1500:49/5000:47 (both familyMinPct 45; 40% global floor untouched;
band 1 held at 65 so quantities 1-127 never reprice and NO price decreases
anywhere — engine-proven old-vs-new per approved ladder quantity,
test-pinned). Double-sided jobs (pfaces>=2) now price on their own curve
via the K.2-A variant key; clearing the config entry still falls back to
the single curve. Display ladder: sticker-bags 11-point
64/128/256/500/640/1000/1500/2000/2500/5000/10000 (other families + DTP
ladders unchanged). Exact anchors at 1,000 (costs UNCHANGED 317.68/534.02
— margin-only): single $577.59@45% -> $705.95@55%; double $970.94@45% ->
$1,112.54@52%. Positional FAMILY_MARGIN_RULES deliberately untouched
(legacy fallback-panel reference); ownerConfig overrides keep working; no
unit floors, market targets, crossover warnings, rounding, rush, holo, or
override changes; jars/DTP/labels/banners byte-identical (dollar-pinned
suites untouched except the two bag fixture rows). Fixture book rows 8/9
updated with the intentional-calibration note; owner-decisions ledger
updated (item 18 partially landed; unit floors pending).
margin-curve-equivalence suite restructured: non-bag equivalence still
enforced per boundary; new Stage-B pins (exact curve values, side spread,
64-unit unchanged, no-decrease proof, cleared-config fallback). Tests 698
-> 706; build clean; tsc 306 = baseline; no migration.

## Patch 15F.0K.3 — verified market targets for 4x5 bags (2026-07-26)
Owner decision implemented: standard 4x5 sticker-applied bags normally
target the VERIFIED competitor median — a RAISING-ONLY market-target
candidate in the commercial max() for EXACTLY bags-4x5 + bags-4x5-double
(validator rejects every other family; jars/DTP/direct-print/labels/
banners/specialty carry no market pricing). NEW key
ownerConfig.pricing.marketTargets (active/sourceDate/source/confidence per
family; bands minQty/low/median/high/target/negotiationFloor/premiumTarget/
crossover; strict validation, fail-closed to the ACTIVE code defaults from
the 2026-07-26 study). Shipped ACTIVE: anchors at 1,000 = single $0.85/unit
($850.00; cost-based candidate 705.95 unchanged) and double $1.13/unit
($1,130.00; cost-based 1,112.54). Targets are NULL at 5,000+ so they never
hide the direct-print crossover — cost-based pricing + STRONG advisory +
LIVE Spektra DTP 4x5x2 comparison (ownerPriceForQuantity, display only, no
auto-conversion); 2,500 = mild "price check" advisory. Researched floors =
negotiation-floor DISPLAY data only (below-floor -> stronger warning; never
a block or auto-raise — owner decision keeps unit floors inactive). An
explicit staff per-tier margin edit takes command: the target stops
contending and below-target/below-negotiation-floor badges show
(marketPosition block on every commercial result + quote snapshot);
margin floors and the OWNER MARGIN OVERRIDE gate unchanged. Disabling a
family restores Stage-B outputs exactly (test-pinned). UI: tier-row market
line + AT MARKET TARGET / ABOVE MARKET / BELOW MARKET TARGET / BELOW
NEGOTIATION FLOOR badges, customer-summary market-position line, crossover
banner, Pricing Settings market-target editor. Candidate validator lesson:
negotiationFloor is GSO's own floor and legitimately exceeds the collapsed
market band at crossover tiers — bounded only by positivity/cap. Fixture
book rows 8/9 updated (second deliberate bag change, documented); DTP/
jars/stickers/banners and all COST pins byte-identical. Tests 706 -> 722
(new tests/market-targets.test.ts: anchors, raising-only proof,
disable-restores-Stage-B, allowlist, crossover skip, warnings-never-price,
override-takes-command, validator + squeeze-data acceptance, fail-closed
fallback, resolver); build clean; tsc 306 = baseline; no migration.

## OWNER-VERIFIED SPECIALTY PRINT AND PRICING STANDARDS (2026-07-26)
Authoritative owner-confirmed standards, implemented in 15F.0K.4B:
- **Mimaki UCJV300-130 is CMYK ONLY.** It must never price white ink, clear
  ink, gloss, spot gloss, layered gloss, or raised-gloss work. Any such
  request BLOCKS with "Mimaki UCJV300-130 is CMYK ONLY" and routes to Roland.
- **Roland TrueVIS LG-640** handles CMYK, white, clear/gloss, spot gloss,
  layered gloss, and raised-gloss work.
- **Standard print setup: $1.00 per design/job** ($25/hr at 25 jobs/hr).
- **Gloss-layer Illustrator setup: $6.25 per applicable gloss design**
  ($25/hr at 4 jobs/hr) — charged ONCE per design that needs a gloss mask,
  NEVER multiplied by stage count (one design at 1X-7X = one $6.25; four
  gloss designs = $25.00); separate from standard print setup; white-only
  work does not receive it.
- **Gloss coverage: 90% ESTIMATED before final artwork/gloss-mask analysis
  (estimated_pre_art); the ACTUAL artwork percentage overrides when entered
  (actual_artwork).** Valid range 0-100, never defaulted to 100, out-of-range
  BLOCKS. Coverage scales gloss INK; stage machine time follows layout area.
  Lower actual coverage improves realized margin and never retroactively
  reduces an approved customer price (snapshots are immutable).
- **Machine recovery: $8/hour** (machineRatePerHour, env-overridable) —
  now used by BOTH the product-driven calculator AND the recipe-pricing
  engine (stale Machine.costPerHour can no longer underprice recipe quotes);
  live Machine records and presets corrected to $8.
- **Miron 100 ml tall authoritative base jar+lid cost: $2.78** (owner-approved
  2026-07-17 VendorProduct ladder 2.78/2.54/2.31/2.14/1.99; the stale $2.86
  Material duplicate is aligned).
- **Holographic media: $0.714146/sqft is authoritative** ($488 roll at
  50in x 164ft, owner-approved 13.2.4) — never $0.6624.
- **Stickers/labels minimum order total: $45** (ownerConfig, audited envelope).

## Patch 15F.0K.4B — Roland gloss routing + verified setup costs (2026-07-26)
Owner-verified standards above implemented in ONE patch. ENGINE
(product-driven-costing): Mimaki white/gloss requests BLOCK with the exact
CMYK-only capability line and layers zero (the 15F.0G.3 provisional Mimaki
gloss estimate is QUARANTINED/unreachable; Mimaki CMYK costing untouched);
NEW gloss_setup line $6.25 x designs (once per gloss design, never per
stage; inside setupTotal; white-only never charged); NEW glossCoveragePct
input — 90% estimated_pre_art default, actual_artwork override, 0-100
validated (out-of-range blocks), applied to Roland gloss ink (machine stage
time stays layout-driven); Roland gloss ink now = adjSqft x coverage x
stages x 2.83 x $0.19867. RECIPE ENGINE: machineHourlyCost =
machineRatePerHour() ($8) — stale Machine.costPerHour records can never
underprice again. ROUTE: pglosscoverage param (loader/save/multi-line
parity + UI field), snapshot inkCalibration gains
glossCoveragePctUsed/glossCoverageSource. Machines page presets $5->$8 +
LG-640; stale LG-540 display strings fixed (calendar label keeps lg-540
MATCHING for history). DATA (tools/apply-15f0k4b-data-corrections.mjs, run
once, before/after logged): Miron tall Material 2.86->2.78 (+history),
4x5 bag Material 0->0.09 (+history), both machines $5->$8 + Roland renamed
LG-640, ownerConfig minimumOrderTotals stickers-labels=45 (audited
envelope), blank pouch renamed "(unprinted)". FIXTURE REPRICES (deliberate,
Roland gloss only): 585x3X job cost 312.71->314.47 (gloss ink -10% coverage
+ $18.75 gloss setup), premium price 710.71->714.71; contour twin
317.61->319.37 / 725.84; ALL Mimaki premium fixtures now pin the CMYK-only
block. UNCHANGED (guardrails): 4x5 bag targets ($0.85/$1.13 @1,000
re-pinned), margin curves, DTP ladders, Chiron, holographic, application
labor, area floors, crossover behavior. NEW
tests/specialty-print-standards.test.ts (22: routing matrix, setup
once-per-design proofs, coverage validation/monotonicity, recipe-$8 proof,
preset pins, $45 config resolution, bag regression). Tests 722 -> 744;
build clean; tsc 306 = baseline; no migration.

## Patch 15F.0K.4C — specialty jobs vs standard market targets (2026-07-26)
The verified 4x5 market table is STANDARD matte/gloss data — premium
specialty jobs must never be compared against it. NEW pure classifier
specialtyFinishReasons (white ink / gloss stages / holographic-or-specialty
material; Poseidon matte+gloss = standard) feeds
computeCommercialPrice.marketTargetSpecialtyReasons (loader + save parity).
When non-empty: the market-target candidate stops contending (cost-led
premium pricing controls), comparison flags are suppressed (no
ABOVE MARKET +86/97/129% badges, finalVsMedianPct null, no below-target/
negotiation-floor warnings), and marketPosition carries applicable:false +
reasons + the exact messages ("Specialty finish selected — standard 4x5
market comparison is not applicable..." / "Standard matte reference only —
not a like-for-like specialty comparison."), with low/median/high preserved
as labeled reference data. Crossover advisories, costs, margin curves,
15F.0K.4B gloss setup/coverage, and DTP are byte-untouched; NO specialty
market table or invented 1X-7X medians. Standard bags unchanged
($0.85/$1.13 at 1,000 re-pinned). Tests 744 -> 751 (7 new: classifier
matrix, per-X skip proofs, white/holo skips, cost-led retention,
no-misleading-percentage, standard+crossover regression, route wiring +
message pins); build clean; tsc 306; no migration; no DB changes.

## Patch 15F.0K.4D — Pricing Intelligence evidence capture foundation (2026-07-26)
Minimum safe foundation so every future quote becomes usable pricing
evidence — NO automatic targeting, NO tiny-sample statistics, NO Shopify
order ingestion yet. SCHEMA (migration
20260726230000_add_quote_outcome_fields, two nullable Quote columns,
applied + verified: 5 quotes readable): outcomeAt / outcomeReason. QUOTE
OUTCOMES: status vocabulary gains won/lost/canceled/expired via the pure
resolveQuoteOutcomeChange helper — lost/canceled REQUIRE a reason (>=3
chars, server-enforced), won/expired stamp outcomeAt (reason optional),
draft/sent CLEAR outcome fields, existing ladder statuses untouched;
marking WON respects the low-margin acceptance gate (same as
sent/approved), NEVER creates a production job, NEVER sends email; the
paid->production conversion behavior is unchanged (test-pinned). Quotes
board UI: Mark Sent/Won/Lost/Canceled/Expired buttons + required-reason
field + outcome display. NEW app/lib/pricing-intelligence.server.ts: ONE
conservative shared test-data exclusion (test_ source ids, ALL-CAPS TEST
token, known audit artifacts incl. CMYK Routing Test / NoProduction /
PIPELINE TEST, test emails, [TEST DATA] markers, non-positive qty/price;
reasons returned; common words like "Taste Test Kit" NEVER silently
excluded), conservative basket classification (family/size/finished-vs-
labels/sides/material/white/gloss-stage/qty-band; snapshot selections win;
4X never equals 3X; unknown is its own segment and can never contaminate a
precise basket), hashed customerKey (sha256, identities never leave the
loader), and THRESHOLD-GATED aggregation: accepted low/median/high are
withheld until >=5 accepted + >=3 distinct customers + >=2 distinct months
("Not enough verified sales history yet" / "Insufficient customer
diversity" / "Insufficient time coverage"); eligibility is ADVISORY-ONLY
and creates no market target (pinned). NEW read-only page
/app/erp/pricing-intelligence (route + nav; loader-only, zero writes):
summary cards (reviewed / eligible / excluded / won / lost / open /
distinct-customer COUNT), per-basket readiness table, excluded-records
audit list, and the visible notice "Shopify historical-order evidence is
not yet connected. Current counts are based only on locally stored ERP
records." The evidence-record type carries source erp_quote /
production_job / shopify_order (reserved) so the later Shopify source slots
in without redesign. WHY THRESHOLD-GATED: the 2026-07-26 audit found only
~5-7 genuine accepted line items in all history — tiny-n medians would be
misleading. Tests 751 -> 771 (20 new); build clean; prisma validate clean;
tsc 306 = baseline.

## Patch 15F.0K.4E — Shopify historical-order evidence pull (2026-07-26)
Adds the Shopify order history as a SECOND read-only evidence source for
/app/erp/pricing-intelligence. SCOPE: shopify.app.toml scopes gain
read_all_orders (owner-approved; write_orders deliberately ABSENT and
test-pinned absent). NOT YET LIVE until the owner runs `shopify app
deploy` and reauthorizes the app in admin; until then order queries still
work under read_orders but only cover Shopify's recent (~60-day) window —
the page states this and degrades gracefully (no auth loop: the installed
token already authorizes the orders resource; this mirrors the 12B.2b.1
lesson). NEW app/lib/shopify-pricing-evidence.server.ts (read-only):
cursor-paginated Admin GraphQL order pull (50/page, 20-page defensive cap
with visible TRUNCATED flag; minimal fields — no addresses/phone, pinned),
normalization into the SAME 4D evidence records: order-level rules (test
orders / canceled / non-PAID+PARTIALLY_REFUNDED financial statuses / fully
refunded orders excluded with reasons; PARTIALLY_PAID excluded — no owner
policy), line-level rules (gift cards, refunded lines excluded
conservatively even when partial, shared 4D test-data exclusion, free/
zero-net lines, unclassifiable lines kept out of every basket), NET
selling price = gross line total − ALL allocated discounts (line + order
level; shipping/tax never included); missing price/discount data marks the
line pricingIncomplete and it NEVER enters medians. Classification reuses
the 4D classifier with new structured attributeText input (line
customAttributes + productType beat title inference; 4X≠3X, sides/finish/
form never mix — pinned). PRIVACY: customer id/email are hashed
server-side during normalization (guest orders get a stable per-order
key); raw identity never leaves the module, never serialized (pinned).
STORAGE: normalized summary cached in ErpAdminSetting
(pricingIntelligence.shopifyEvidence, JSON) — chosen over a new Prisma
model because volume is tiny, JSON-in-ErpAdminSetting is established
precedent (ownerConfig), no migration needed, and cached rows are already
normalized + privacy-safe; corrupt cache degrades to "not refreshed",
never breaks the page. PAGE: staff-triggered "Refresh Shopify evidence"
action (the ONLY fetch path — nothing automatic), last-refreshed timestamp
with STALE flag at 7+ days, per-source basket columns (ERP vs Shopify stay
distinguishable while combining toward the SAME 4D thresholds), summary
counts (local eligible, Shopify eligible/excluded/incomplete, evidence
window earliest→latest), access-blocked state shows the exact required
message ("Historical Shopify order access is not yet authorized.
Reauthorize the app with read_all_orders to include orders older than
Shopify's standard recent-order window."), refresh failures are cached as
a visible failed state and the rest of the page keeps working. NO Shopify
writes anywhere (query-only, pinned), NO automatic pricing from evidence,
thresholds/advisory-only behavior unchanged. Tests 771 -> 805 (34 new:
scope pins, order/line eligibility, net-price math, attribute
classification, privacy, combined-threshold aggregation, pagination cap,
blocked-state detection, cache round-trip + corruption, page wiring pins);
build clean; tsc 306 = baseline; no migration.

## Patch 15F.0K.4G — correct pricing evidence classification (2026-07-27)
Accuracy corrections from the 4F audit — evidence gets MORE honest, never
more invented. WHITE INK: bare "white" is COLOR vocabulary ("Matte Vinyl /
White / Front Only" is a white BAG; "3oz Black/White Jar" is the jar color
program; Bag Color / Jar Color values are colors) and NEVER implies white
ink; white classifies ONLY from explicit ink/layer context (white ink,
white layer(s), "+ White", white underbase, numeric whiteLayers, snapshot
selections). Explicit whiteLayers 0 stays 0; missing stays unknown, never
assumed zero. The 4 false white:1+ rows found in 4F all correct to
unknown (verified against production read-back: 0 white:1+ remain). JAR
LABEL ZONES: jar families take sides ONLY from the explicit label-zone
vocabulary (Label Set attribute / materialSummary / exact configurator
tokens): Side Only -> side, Lid Only -> lid, Side + Lid -> side_lid,
Side + Lid + Bottom -> side_lid_bottom, Side + Lid + Lid Side ->
side_lid_lidside; zones never merge; generic double/single tokens and
snapshot faces are IGNORED for jars because the paid-order webhook stamps
a meaningless "Double Sided" default into jar priceSnapshots (4F
finding). Both historical jar rows recover side_lid. SIZE: SIZE_RE is now
case-insensitive ("100ML Tall" parses), ml sizes keep orientation
(100ml-tall / 100ml-wide / bare 100ml are three segments), and decimal
dimensions are preserved (the 14x18 rows correctly become 14x18.6 —
distinct from a true 14x18). DEDUP: one Shopify sale = ONE accepted row.
gatherPricingEvidence takes a ShopifyEvidenceContext (built from the
cache); production-job twins of counted Shopify lines are excluded as
"Duplicate of Shopify order-line evidence" via exact id joins (primary:
priceSnapshot.lineItemId vs the Shopify line id digit-tail; fallback:
order id from quoteId shopify_order_<id>, both numeric and gid forms).
Shopify wins (realized net price, discounts, test flag, refund state).
Fixes the #1008/#1009 double count AND the doubled distinct-customer
counts (per-source hashes differed). Jobs are never deleted — dedup lives
only inside evidence gathering. TEST PROPAGATION: normalization now
returns excluded test orders (id digit-tail + order name, privacy-safe;
cached as testOrders); ERP jobs whose exact ids match are excluded as
"Paid by Shopify test order" (the Ritz #1007 leak). Names are NEVER used
to auto-exclude — "Apples Banana Pebbles" stays counted. STAFF REVIEW:
new page section for suspicious-but-not-deterministic evidence (still
counted): accepted quotes whose payment notes reference a Shopify test
order name (production read-back flags 2 quotes, #1010/#1011 payments),
and classification conflicts between a deduped twin and its Shopify line.
No customer names/emails anywhere. MATERIAL SUMMARY: job records feed
materialSummary (the webhook's clean "Key: Value | ..." echo of real line
properties) through the same classifier path as Shopify attributes;
priceSnapshot is used ONLY for id joins, never classification. REFRESH:
next staff refresh rebuilds classifications; the action compares basket-
key multisets and appends "Historical evidence was reclassified using
updated deterministic rules." when history reclassified. Old caches load
cleanly (testOrders optional). VERIFIED against production (read-only
simulation): 12 Shopify rows -> sides unknown 2->0, white:1+ 4->0 (all
unknown now — no real white evidence exists), gloss unknown stays 10
(2024 rows are honestly unrecoverable); 2 job twins deduped; 1 test-order
job excluded; combined accepted 17 -> 14; 4x5 gloss basket reaches 5
accepted but stays WITHHELD (1/3 customers, 1/2 months); every basket
ineligible, every median withheld, no market target, no repricing, no
Shopify writes, no migration. Tests 805 -> 833; build clean; tsc 306 =
baseline.

## Patch 15F.0K.4H — live sales evidence cutoff (2026-07-27)
OWNER CONFIRMATION: every Shopify order, paid quote, and production job
visible in Pricing Intelligence at activation was a TEST — zero real
storefront sales existed. New owner-controlled cutoff
pricingEvidenceLiveFrom (ErpAdminSetting `pricingIntelligence.liveFrom`,
audited JSON envelope: iso / owner note / changedAt / source / previous;
NO migration). Evidence dated STRICTLY BEFORE the cutoff is excluded from
every source (Shopify order lines during normalization; quotes and
production-job items during gathering — and any future source through the
same isPreLaunchEvidence helper) with the exact reason "Pre-launch test
evidence — before owner-approved live-sales start date": it never counts
as accepted evidence, a distinct customer, a distinct month, an
exact/near match, or a median input, and never feeds a market target.
Records are RETAINED (nothing deleted) and stay visible in the excluded
audit list plus a new "Pre-launch test evidence" summary card. Evidence
exactly AT or after the cutoff is eligible under all existing rules — the
cutoff is NOT a replacement for normal test detection (Shopify test
flags, test_ ids, [TEST DATA], shared helper, refund/cancel/dedup rules
all still apply afterward). DATE BASIS: Shopify processedAt (createdAt
fallback); quotes outcomeAt -> updatedAt ONLY for accepted/paid ->
createdAt (an open quote touched after launch can NOT be rescued by
updatedAt); jobs createdAt (their Shopify-linked orders govern the
Shopify record itself). STALE-CACHE DEFENSE: the page loader re-applies
the cutoff to cached Shopify records, so a cache refreshed before 4H can
never keep pre-launch rows eligible; the next staff refresh rebuilds the
cache and appends "Historical evidence was re-evaluated using the
owner-approved live-sales start date." STAFF REVIEW: pre-cutoff records
are no longer flagged for manual judgment (the cutoff already
deterministically excludes them) — the two 4G-flagged quotes (#1010/
#1011 payments) and Apples Banana Pebbles need no individual [TEST DATA]
notes for Pricing Intelligence anymore; [TEST DATA] remains supported for
future isolated tests. SETTINGS: read-only display on
/app/erp/pricing-settings (value + owner note + changedAt + source) with
explicit copy that moving the date is an owner action; the activation
script tools/apply-15f0k4h-live-from.mjs REFUSES to overwrite an existing
value without FORCE_15F0K4H=1 + a >=5-char CHANGE_NOTE, keeps one-step
`previous`, and can never clear the value. Missing/corrupt config
resolves to NO cutoff with a loud red warning on both pages (never a
silent exclude-everything). PRODUCTION ACTIVATION: script run once —
stored iso pins the live-from moment; verified read-back plus a read-only
pipeline simulation confirming Shopify eligible 0, local accepted 0,
combined accepted 0, distinct customers 0, all historical records listed
as pre-launch excluded, every median withheld. Nothing repriced; $0.85/
$1.13 @1,000 bag pins unchanged. Tests 833 -> 849.

## Phase 15G.1 + 15G.1A — security/data-safety lockdown (2026-08-09)
Commits d758e20 + 2f358b6. Both public configurator proxies now require
authenticate.public.appProxy (shop from session only, wildcard CORS removed,
cost/margin fields stripped from public payloads, checkout errors sanitized);
shop-scoping enforced on Machines/Materials/WholesaleRule/configurator-audit;
phrase gates: OWNER SHOPIFY PRICE PUSH (Margin Review), OWNER RESET SETTINGS
(Admin Settings — reset now deletes ONLY the page's own keys, never
ownerConfig.* / pricingIntelligence.*), RESET STOCK BAG PILOT (Configurator
reseed, now transactional and never loader-triggered); Machines loader no
longer auto-seeds; recipe delete + pricing-rule replace transactional;
production-agent credentials masked everywhere (loader JSON carries only
configured/****suffix; rotation reveals the new token exactly once; owner
must rotate the audit-exposed token after deploy). Shared helpers:
app/lib/security-guards-shared.ts. Tests 849 -> 886.

## Phase 15G.2 — single price truth (2026-08-09)
CANONICAL PRICING AUTHORITY (do not fork): ad-hoc/calculator jobs price via
computeProductDrivenCost + computeCommercialPrice (ownerConfig via
resolvePricingPolicyConfig); persisted recipe products price via
priceRecipeAtQuantity + blockingConversionIssues. Shared authorities under
both: owner-standards registry (labor/setup/application; machine recovery $8
— machineRatePerHour() is the one env-aware accessor, MACHINE_RATE_CURRENT is
bound to it), app/lib/ink-rates-shared.ts (Mimaki 176/1000, Roland 149/750,
Mimaki gloss null = CMYK-only; buildBrandRates + the recipe engine + the
calculator all read it), material cost = calculatedUnitCost -> costPerUnit
ONLY (raw purchaseCost is NEVER a pricing unit cost — fail-closed Cost
Review; blockingConversionIssues flags purchase-cost-only materials).
CONVERGED SURFACES: Quotes/CRM no longer loads/consults ProductCost or
PricingRule — Shopify search resolves quote-ready recipes server-side
(variant GID -> product GID -> SKU); matched lines auto-price through the
recipe engine, unmatched lines are explicit manual_unsupported with the
reason (Shopify list price is reference only, never auto-filled). Printable
work order actuals use computeEntryCosts + machineRatePerHour (retired $5/hr
+ old ink literals deleted). Margin Review cost/suggested price = canonical
recipe engine output (its private model is diagnostics-only; per-side
application floor demoted to reference; purchaseCost fallback removed; 15G.1
push gate intact). Pricing Rules preview prices from canonicalStockBagJob
(app/lib/canonical-bag-pricing.server.ts) — its hardcoded cost model
deleted; rule prices below the canonical recommendation are flagged, never
silently chosen. Configurator admin shows Canonical ERP Recommendation next
to the ConfiguratorPricingRule price, which is now labeled Legacy Storefront
Price (storefront ladder itself BYTE-UNTOUCHED — convergence is 15G.5).
SNAPSHOT STANDARD: app/lib/pricing-snapshot.ts
(15G.2-canonical-snapshot-v1) — Quotes recipe lines embed it; historical
snapshots never rewritten. LEGACY REMAINING (compatibility/history only):
ProductCost + PricingRule tables (rule metadata still edits via
/app/erp/pricing-rules; no pricing consumer besides that preview),
ConfiguratorPricingRule (live storefront until 15G.5), SourcedCostTier,
erpAdminSetting.defaultMachineRecoveryHr (reference-only, flagged stale in
Calibration + Admin Settings). Machine seed presets reconciled to canonical
ink rates (149/176). Owner pins re-proven end to end: 1,000 single $0.85 /
double $1.13; 500 double 3X @55% = $452.37 cost -> $983.41 @54%; Mimaki
CMYK-only; specialty market suppression. OPEN OWNER QUESTION: the 15G.2
brief described 4x5 bag application as 180 bags/hr @ $20 ($0.1111/label) but
the owner-verified registry (2026-07-24) says 256/hr ($0.078125/label) — the
registry value remains live; confirm which is correct (one-line
owner-standards edit if 180/hr is right). Tests 886 -> 906 (rip-actual-costs
missing-channel pin updated deliberately: canonical rates now price Mimaki
white actuals). No live Shopify prices changed.

## Phase 15G.2A — bag application throughput clarification (2026-08-09)
Owner-confirmed: application unit = applied LABEL (front+back bag = 2
labels). NORMAL 256 labels/hr @ $20 = $0.078125/label stays the one
canonical rate (engine already charged rate x quantity x faces — verified,
no pricing change). NEW conservative reference 180 labels/hr =
$0.111111/label added as owner-standards
bagApplicationPerLabel4x5Conservative + BAG_APPLICATION_THROUGHPUT (never
used in quoting). Corrected stale references: cost-verification-shared
LABOR_STANDARDS bag row (was "180 bags/hr" with per-side math), Margin
Review assumption copy + floor row labeled diagnostic-reference-only.
Example math pinned in tests/bag-application-standard.test.ts (500x1 =
$39.0625, 500x2 = $78.125, 1000x2 = $156.25; conservative 55.5556/111.1111/
222.2222). Tests 906 -> 912 (one stale cost-verification pin updated deliberately).

## Phase 15G.3 — canonical cost calculator simplification (2026-08-09)
/app/erp/cost-calculator is now SINGLE-ENGINE for staff: the canonical
product-driven flow (product -> job specs -> Calculate -> cost breakdown ->
commercial price -> tiers -> save) is the only normal path. Legacy tooling
(legacy per-line calculator, GSOQ sync diagnostics, 14B.1 auto-costing mode)
renders ONLY behind the explicit ?legacytools=1 opt-in, labeled "Legacy /
Unsupported Job Calculator — NOT canonical pricing"; the auto mode is
inert without the flag (loader + save parity). The emergency/manual tier
generator renders only when NO product family is engaged (labeled
manual/unsupported, no floors/market targets) — supported products show the
canonical tier table only. Manual cost-entry fields (variable/setup/blank/
waste) hide whenever a product drives the engine; the details section is
renamed "Advanced Overrides" (tier quantities, per-tier margins, freight,
owner override — job-level only). STALE PRESETS: the five Miron code
ladders (incl. the retired $2.86 100ml-tall base) are DELETED — Miron
resolves only through VendorProduct tiers ($2.78 approved ladder); the save
action now prefers a current DB Vendor Product for any preset: id and never
labels a code preset "verified" (remaining presets: customer-supplied, 4x5/
OZ/pound bags, SAFE CARE jars, soda can — all marked estimated at save).
NEW result-card blocks: specialty-gloss explainer (coverage basis 90%
pre-art vs actual mask; $6.25 Illustrator setup charged ONCE per design
never per stage; stage machine time location) and a compact trust card
(engine, $8/hr machine standard, 256 labels/hr application, cost-source
status, Mimaki CMYK-only / Roland specialty, policy source). Saved
calculator quotes embed the 15G.2 canonical snapshot (recomputed by the
action — posted totals still never trusted). No formula changes: all
dollar pins byte-identical ($0.85/$1.13 @1,000; 500 double 3X @55% =
452.37/983.41; 256 labels/hr; Mimaki CMYK-only). Four stale 14B.1B/14C
layout pins updated to the new structure. Next: 15G.4 specialty/gloss
commercial pricing research. Tests 912 -> 921.

## Phase 15G.4C — UV specialty pricing policy (2026-08-09)
Owner-approved 15G.4B model implemented. commercial-pricing-policy:
BAGS_4X5_FRONT_LADDER + BACK_LABEL_PREMIUM_BANDS (double = front+back,
5000+ target null), SpecialtyPricingValues + defaults, computeCommercialPrice
`specialty` input — specialty candidate = base x additive(holo+curve) with
$35/$60 small-run minimums, 40% floor (marginMath at floorPct), specialty
contenders REPLACE the cost-plus primary, DEEP_BUILD_MESSAGE at 9X+;
result.specialty context block. owner-config: PRICING_SPECIALTY_KEY +
validateSpecialtyPricing (fail-closed, additive-only, non-decreasing curve).
Calculator route: specialty context loader+save (holo from material name;
white = decorative unless holo → requiredWhite), $25 pfileprep customer
charge (never internal cost), specialty explainer card (base/tier %/holo %/
candidate/floor/"Cost safety floor controls this quote."/deep-build/file
prep/required-white notes); canonicalStockBagJob passes the same context
(admin previews stay parity-equal). DELIBERATE repricing pins updated:
1,000 single 850→1050, double 1130→1450; 500 dbl 3X commercial 983.41→960
(direct cost 452.37 UNCHANGED); 2,500 double target now controls (3,300);
64-unit band-1 rule superseded by the qty-50 ladder start (raising-only
proven). Direct-cost engine byte-untouched (pinned). New
tests/uv-specialty-pricing.test.ts (12: ladders, back premiums, 5000+ null,
1X-8X finals matrix @90 floors, minimums, deep build, holo additive vs
compound, white treatments, heavy-combo floor, validator, wiring). No
Shopify/storefront changes (15G.5). Tests 921 -> 933.

## Phase 15G.5 — storefront single-price-truth convergence (2026-08-10)
The public storefront now prices supported 4x5 stock bags through the SAME
canonical engine as the ERP. NEW app/lib/storefront-canonical-pricing.server.ts
(parseStorefrontFinish 0X-8X + Deep Build detection; priceStorefrontConfiguration
wraps canonicalStockBagJob — holo implies the REQUIRED white underbase bundled,
90% pre-art coverage internal, round-to-cents unit price, exact-quantity band
pricing so odd quantities can never undercharge; storefrontPriceBreaks at the
approved ladder 50/100/250/500/1000/2500 — no invented 5000+ break).
apps.wholesale-lite.configurator: bags return pricingSource "canonical_erp"
(fail-closed message when canonical inputs unavailable — NO silent legacy
fallback); jars stay "legacy_rule". apps.wholesale-lite.configurator-checkout:
every bag line is REPRICED canonically server-side (posted prices were never
read; unchanged), Deep Build 9X+ and malformed/unsupported combos rejected,
draft-order custom lines remain THE checkout mechanism (Option B — the dead
cart-transform extension stays inert/never used by the supported path;
physical removal deferred to an extension-deploy decision), and each line
carries a hidden `_GSO Canonical` JSON snapshot (profile/qty/faces/material/
bagColor/holo/whiteRequired/glossX/finishLabel/unitPrice/engine) for paid-
order production and future Ticket-First intake. Visible Material/Finish/
Bag Color attributes unchanged — the paid webhook's isConfiguratorLine
contract is a superset (pinned). Admin Configurator: matrix relabeled
"Deprecated / Compatibility"; parity line shows storefront = canonical
(MATCH) for bags, legacy-only for jars. ConfiguratorPricingRule = deprecated
compatibility/audit data for bags (still live for jars). One base Shopify
variant retained; ZERO Shopify price writes. ROLLOUT DELTAS (dbl matte):
64: 1.75→2.70 (+54% FLAG small runs), 100: 1.65-range→1.93 (cost-led; see
note), 250: 1.75→1.63, 500: 1.65→1.50, 1000: 1.55→1.45, 2500: 1.35→1.32;
specialty/holo now tier+floor-priced (e.g. 1000 dbl holo+3X = $2.24/unit
floor-controlled incl. white underbase + gloss setup). OWNER NOTE: the 4B
"qty-100 double decrease to $1.80" cannot materialize — the market target is
raising-only and the 65% band cost-based price ($1.93) wins; realizing 1.80
needs a margin-band edit (owner decision). ACTIVATION: web (Render) deploy
only — the theme block/JS payload shape is unchanged and no theme/extension
deploy is required; prices change the moment Render serves this commit.
Tests 933 -> 944 (tests/storefront-convergence.test.ts: finish mapping,
parity matrix standard/specialty/holo/combo, approved breaks, band step
function, deep-build/tamper/auth/no-variant-write pins, webhook superset,
rollout deltas). Next: Ticket-First Production Intake (owner review first).

## Phase 15G.5A — storefront launch calibration (2026-08-10)
Qty-100 double ratified at $1.80: BAGS_4X5_DOUBLE_BANDS 61% band starts at
100 (was 128); 1-99 unchanged at 65%. Storefront: bag minimum 50, approved
quantity ladder exposed as quantityOptions, 5,000+ = volume-quote response,
canonical 0X-8X finish options served from code (no DB writes), Deep Build
9X+ remains quote-only. Parity re-pinned across engine/admin/proxy/checkout
(double 2.70/1.80/1.63/1.50/1.45/1.32; front 2.15/1.30/1.15/1.05/1.05/0.95).
Deliberate pin updates: storefront-convergence qty-100 (1.93→1.80),
margin-curve-equivalence side-parity (100-127 double now 61%). Tests 944 ->
945. NOT customer-live until Render deploys this commit.

## Phase 15G.5B — storefront checkout handoff hardening (2026-08-11)
LIVE FAILURE ROOT CAUSE (forensically proven with signed direct-to-Render
probes + Admin API schema introspection): DraftOrderLineItemInput.
originalUnitPrice DOES NOT EXIST on the pinned 2025-10 Admin API — every
fully-valid checkout failed GraphQL schema validation (no draft orders were
ever created), our route returned its sanitized 500 JSON, and SHOPIFY'S APP
PROXY REPLACES UPSTREAM 5XX WITH THE STOREFRONT THEME ERROR PAGE — the
browser saw <!doctype html> and threw "Unexpected token '<'". All earlier
probes passed because pre-mutation rejections are 4xx, which the proxy
passes through as JSON. FIXES: (1) line items now use
originalUnitPriceWithCurrency {amount, currencyCode USD} — the exact shape
Quotes/CRM already used; (2) checkout NEVER emits 5xx through the proxy
(failure statuses 500→400 so JSON always reaches the browser); (3) theme JS
hardened — content-type-checked safe parsing for checkout POST and pricing
GET, one automatic 3s retry, friendly "Checkout is temporarily unavailable"
message, button re-enable, no raw HTML/token errors ever surface; (4) Deep
Build 9X+ can no longer enter any cart path client-side (Add button becomes
disabled "Request Custom Quote"; hard gate in the legacy cart path; server
rejection remains defense-in-depth); (5) stale "Minimum order: 64" display:
source = theme block setting minimum_quantity (default was 64) — JS now
syncs the visible minimum + input floor from the server's canonical
product.minQuantity (50), schema default corrected to 50 (no product/theme
data writes needed), and the Admin Configurator now uses the canonical 50
for stock bags (legacy 64 stays deprecated display only). Deployed-build
fingerprinting confirmed Render auto-deploys pushes to main (15G.5A was
already live). ACTIVATION: web deploy (auto on push) fixes checkout;
`shopify app deploy` is additionally required for the THEME extension
changes (JS resilience + MOQ display + liquid default). Tests 945 -> 950.

ROOT CAUSE #2 (found post-deploy, fixed in the follow-up commit): the first
fix alone did not restore checkout — live probes still returned the generic
failure. Replicating the exact mutation directly against 2025-10 proved the
mutation itself was now schema-clean, which localized the remaining failure
to the route: the legacy ConfiguratorPricingRule lookup (kept for jars and
for the "Production Finish" attribute) returns NULL for every canonical bag
line, because all 50 active stock_bag_4x5 rules carry only the old finish
labels ("1X-4X Spot Gloss"/"No Spot Gloss") and can never match the
canonical labels ("No Specialty — 0X" ... "Extreme Raised — 8X"). The
unguarded `rule.productionFinish` threw a TypeError BEFORE draftOrderCreate
ever ran — this was the crash the owner reproduced (old build: caught ->
500 -> proxy swallowed it into theme HTML; it also masked root cause #1,
which any request surviving to the mutation would then have hit). Fix:
`rule?.productionFinish || finish` — for canonical bags the finish label IS
the production finish; the guaranteed-rule jar path is unchanged. Regression
pin added (tests 950 -> 951).

## Phase 15G.5C — final storefront MOQ cleanup (2026-08-11)
The storefront pricing/checkout arc is COMPLETE: one customer-facing MOQ
authority for 4x5 stock bags = 50, served by the canonical server response.
Root causes of the residual 64s (all traced on the live page): (1) the theme
block INSTANCE saved `minimum_quantity: 64` — schema-default changes never
retro-update saved block settings, so the liquid kept rendering 64 into
`data-minimum-quantity`, the quantity input, and the pre-JS notice; (2) the
theme JS initialized from that dataset (with hardcoded "64" fallbacks) and
sent `quantity=64` on the FIRST pricing fetch — the server's raise-only
clamp (max(64,50)) legitimately echoed 64 back, which became the visible
input value; (3) the field-change clamp floored at the BLOCK value (64), so
even a corrected 50 would snap back to 64 on the next material/finish
change; (4) `ConfiguratorProduct.minQuantity` rows store legacy 64
(deprecated display data — canonical paths ignore it for bags); (5) nearly
the whole catalog (1,886 of 1,898 products) carries "Minimum order 64
units" INSIDE the Shopify product description (body_html) from the original
bulk-creation template — this also feeds the SEO/og/twitter meta
description. FIXES (code): liquid no longer renders the saved block setting
into any customer-facing output (canonical 50 literals; setting label marked
DEPRECATED); JS fallbacks 64->50; the FIRST pricing fetch now omits the
quantity param entirely so the server's canonical floor decides (fresh page
=> 50 priced at the 50 band); the change clamp floors at the server minimum
once known; admin Configurator presents "50 (canonical storefront MOQ)"
everywhere, demotes stored 64 as "legacy row value (deprecated)", previews
default to 50, and fresh compatibility seeds write 50. NOT fixed by code
(product DATA, owner decision required): the description sentence — exact
field `Product.descriptionHtml`, safest path is a dedicated owner-approved
bulk phase replacing "Minimum order 64 units" -> "Minimum order 50 units"
(or removing it); until then the app block beside it displays the canonical
copy. Jars keep their own MOQ path untouched. CLEANUP DEBT (documented, not
addressed): gso-product-configurator.js is ~16.3 KB vs the 10 KB theme-check
threshold — WARNING-ONLY, does not block `shopify app deploy`; splitting is
deferred to avoid destabilizing a proven checkout. ACTIVATION: web (Render)
auto-deploys; the theme-extension liquid/JS changes require one more
`shopify app deploy`. Tests 951 -> 958.

## Phase 15G.5D — single purchase path for configurator stock bags (2026-08-11)
On configurator-controlled stock-bag product pages the theme's NATIVE
purchase controls (Add to cart, Buy with Shop / accelerated checkout, More
payment options — Refresh 12.0.0 renders them as .product-form__buttons
wrapping the name="add" submit and .shopify-payment-button >
shopify-accelerated-checkout) created a second path that could bypass
canonical pricing. Lockout shipped in the theme extension only: the block
liquid emits data-gso-lockout="1" from existing deterministic signals
(product.type "Stock Bag" OR tag "configurator-pilot" — jars have neither),
CSS hides the native controls under BOTH body.gso-native-purchase-lockout
(JS-set, universal) and body:has([data-gso-lockout]) (instant, split into a
separate rule so non-:has browsers keep the class rule), and JS activates
the class at init from the marker plus response-confirmed for any active
non-jar configurator page, also hard-disabling name="add" submits as a
non-CSS backstop. The cart-drawer wallet element
(shopify-accelerated-checkout-cart) is deliberately untouched; the legacy
unscoped gso-configurator-hide-dynamic-checkout body class stays dead (no
CSS may hook it — it fires on jar pages too). Fail-closed by design: a
"Stock Bag"-typed product NOT connected to the configurator shows the
configurator error and no native buttons. Residual vector noted: theme
quick-add cards (9 occurrences on live product pages) can still add
recommended products natively — owner can disable quick-add in theme
settings; our CSS also hides form buttons inside quick-add modals opened
from locked pages. Description audit (read-only): 1,886/1,898 products
contain "Minimum order 64 units"; ALL are productType "Stock Bag" — zero
jars/unrelated. Safest bulk criteria for the owner-approved phase:
productType == "Stock Bag" AND exact sentence match, replace 64 -> 50.
ACTIVATION: `shopify app deploy` required (theme extension only; no app
server code changed). Tests 958 -> 959.

## Phase 15G.5E — Stock Bag MOQ description cleanup (2026-08-11)
OWNER-APPROVED Shopify CONTENT-data update, executed and verified: the exact
sentence "Minimum order 64 units" replaced with "Minimum order 50 units" in
Product.descriptionHtml for every qualifying product. Pre-write audit
(tools/audit-moq-descriptions.mjs, read-only) proved: 1,898 products
scanned, 1,886 candidates (productType "Stock Bag" + exact sentence, all
ACTIVE), 0 non-bag matches, 0 loose/case variants, 0 multi-occurrence, 0
pre-existing 50-sentences, 0 manually-saved SEO descriptions, 0
replacement-unsafe (split/join on the exact literal; 64->50 preserves
length). Update (tools/update-moq-descriptions.mjs --execute) used
productUpdate(product: { id, descriptionHtml }) ONLY — introspection-proven
2025-10 shape (the legacy `input` argument no longer exists) — with dry-run
default, per-product freshness re-read (fail-closed on drift), userErrors +
post-mutation content verification, checkpointed idempotent reruns, and a
5-consecutive-failure halt. RESULT: 1,886 updated, 0 skipped, 0 failures.
Post-write verification (tools/verify-moq-descriptions.mjs, read-only):
0 products anywhere still contain the old sentence; exactly 1,886 Stock
Bags carry the new one; 0 non-bag products gained it. Spot-checks (Ritz
Vanilla Cupcake + 4 more): id/title/type/tags/status/variant prices
byte-identical pre/post; live Ritz page shows "Minimum order 50 units" x5
(description, meta description, og:description, twitter:description,
JSON-LD) and zero 64s — SEO meta followed the description automatically
because no product had an independent manually-saved SEO description.
ROLLBACK: tools/moq-cleanup-data/rollback-15g5e.json (git-ignored, local)
holds every original descriptionHtml; restore via
tools/rollback-moq-descriptions.mjs --execute (dry-run default; --all for
every candidate). The audit script now refuses to overwrite an existing
rollback artifact (--refresh-rollback to override). No price, variant,
title, handle, tag, collection, metafield, jar, ERP, or configurator data
touched. Storefront customer-facing 64 debt is now ZERO.

## Phase 15H.1 — ticket identity foundation (2026-08-11)
15H.0's approved scope, implemented exactly: (A) read-only
tools/audit-ticket-uniqueness.mjs ran first against production — 11 jobs /
14 items, 0 duplicate (shop,jobTicket), 0 duplicate (shop,itemTicket), 0
duplicate (shop,quoteId), 0 malformed tickets, 0 null tickets -> PASS. (B)
schema gains @@unique([shop,jobTicket]) + @@unique([shop,itemTicket]);
unique(shop,quoteId) deliberately deferred. (C) migration STAGED at
prisma/migrations-pending/20260811120000_add_ticket_uniqueness — NOT under
prisma/migrations because Render auto-runs `prisma migrate deploy` at
deploy and the owner directed no automatic application; the exact
Prisma-generated SQL is two CREATE UNIQUE INDEX statements (shipped with
IF NOT EXISTS guards + README covering activation and DROP INDEX rollback).
(D/E) allocator exported as allocateJobTicket, exhaustion now throws
(epoch fallback removed — it emitted non-canonical unparseable tickets);
ticket P2002 reruns the whole creation transaction (bounded x3) in both
createProductionJobFromSource and createOrReusePrintIntakeJob. (F/G) local
generators deleted from app.erp.production.tsx (backfill -> central
allocator; NOT run) and the simulator (unticketed test jobs +
fail-closed ALLOW_PRODUCTION_SIMULATION gate). (H) paid-order source key
fails closed without a stable order id — Date.now() fallbacks removed in
BOTH the source key and buildShopifyOrderJobPayload. Tests 959 -> 971
(new tests/ticket-identity.test.ts, 12 tests incl. simulated cross-source
ticket race resolving to distinct tickets). NO production data changed; NO
routing/RIP/intake behavior changed; migration NOT applied. Phase 16
Shopify Store Rebuild roadmap (16A-16I) unchanged. Next: 15H.2 RIP
Identity Repair.

## Phase 15H.2 — RIP identity repair (2026-08-11)
The active Mimaki defect is fixed: RasterLink results whose routed names
carry ITEM tickets now resolve job + item exactly (they previously
searched only jobTicket and imported silently unmatched with no flag).
One strict shared matcher (rip-identity-match.server.ts) now backs all
five ingestion paths with take:2 ambiguity detection, structured
unmatched/ambiguous reasons in rawRow (surfaced in review), and
productionJobItemId population. Loose contains/substring/first-match
linking is deleted from print-logs and the legacy CSV branch; the manual
RIP Imports UI uses the shared matcher. Actual-cost writeback re-verifies
every attached row against the job (ticket/name equality or manual
rematch audit) and blocks anything unverifiable; fallback item
attributions are never persisted and never launder into exact.
Historical unmatched audit: 9 rows total, 8 unmatched, 0 recoverable, 0
ambiguous, 0 laundered — no relinking needed or performed. Watcher config
defects fixed script-side (filename convention + ClaimStaleMinutes
spelling; no Scheduled Task or token changes). Machine routing, pricing,
intake, and ticket allocation untouched. Tests 972 -> 985; tsc 306 -> 304
(two pre-existing errors cleaned). Phase 16 roadmap unchanged. Next:
15H.3 Intake Review + Retry.

## Phase 15H.3 — intake review + retry (2026-08-11)
Server-authoritative intake dispositions: PrintIntake.status now carries
routed/review/failed/retry_allowed/assigned/rejected; the agent ledger is
a CACHE reconciled through the new token-authenticated
/api/print-intake/status endpoint (fail-closed offline; routed entries
stay pure local skips; unknown ledgered hashes auto-surface as
legacy_ledger_blocked review rows). The /app/erp/print-intake page gained
the review queue with RELEASE/RETRY, ASSIGN (exact job/item, validated,
finalized/completed refuse), and confirmation-gated REJECT — all audited
in rawParsedHints JSON + ProductionJobEvent; files are never deleted or
moved by the server. Matched-row reuse fixed (both job pointers honored —
no duplicate jobs per hash). Agent bumped to 1.6. THE THREE BLOCKED FILES
(BUTTAWAY_bently_ROLAND.pdf -> Roland/CMYK, GSO PIPELINE TEST_3X SPOT
GLOSS_Roland.pdf -> Roland/GLOSS-3X, GSO PIPELINE TEST 2_1X SPOT
GLOSS_Roland.pdf -> Roland/GLOSS-1X — classifications pinned by test):
after deploy + agent restart they self-surface in the queue on the next
agent pass; owner clicks Release/Retry; the agent re-plans and current
auto-create logic tickets and routes them. No routing/pricing/RIP/ticket
changes; no schema change; no real files routed during tests. Tests 985
-> 996; tsc stays 304. Phase 16 roadmap unchanged. Next: 15H.4
Order/Manual Convergence (paid-order _GSO Canonical consumption, orderGid
linkage, manual job UI, merge/link action).

## Phase 15H.4A — order convergence foundation (2026-08-12)
Checkout's `_GSO Canonical` snapshot (previously write-only) is now the
authoritative production configuration for paid configurator orders:
config/specialty/price map into ProductionJobItem (explicit holo/white/
gloss tokens make intake route holo orders to Roland), the engine-stamped
unit price is preserved as commercial truth (mismatch = warning, never
recalculated), and unsupported lines are omitted-and-logged, never
fabricated. First-class ProductionJob.orderGid STAGED (additive nullable
column + (shop, orderGid) index) using the 15H.1 pattern PLUS a scripted
schema patch — the column cannot enter schema.prisma before the DB has it
(Prisma selects every declared scalar), so the webhook capability-probes
at runtime and deploying code-first is safe. Read-only live audit: 14
jobs / 3 Shopify-paid / 0 duplicates / 0 malformed; backfill tool ships
(3 deterministic candidates) but does NOT run until owner activation.
Webhook idempotency unchanged (stable GID source key; fail closed).
15H.3 smoke proof recorded: the three blocked files released from the ERP
routed live as GSO-20260811-0001/0002/0003 (Roland CMYK / GLOSS-3X /
GLOSS-1X). Tests 996 -> 1009; tsc 304. Phase 16 roadmap unchanged.
Next: 15H.4B manual/walk-in job UI; 15H.4C merge/link convergence.

## Phase 15H.4B — manual production job creation (2026-08-12)
"New Manual Job" on the Production Board creates permanent-ticket
production work with no Shopify/quote/payment dependency: loader-minted
requestId idempotency (Date.now key removed; manual exemption from the
source idempotency check removed), fail-closed validation, canonical
decideMachine resolution (white/gloss + Mimaki rejects; Auto routes by
owner rules), family-checklist items with resolved machine stored, zero
fabricated commercial data, created_manual_admin audit, and post-create
ticket + Copy Print File Name guidance proven intake-resolvable by all
four deterministic tiers. No schema change (requestId lives in the
existing quoteId source-key field as manual_<requestId>). Tests 1009 ->
1016; tsc 304. Owner smoke test: New Manual Job -> "GSO MANUAL TEST" /
"Manual CMYK Test" / qty 10 / Custom-Other / CMYK / Auto -> expect
Mimaki, fresh GSO ticket, one -01 item, $0 prices. Phase 16 roadmap
unchanged. Next: 15H.4C merge/link (fold unlinked intake jobs into
order/quote jobs without duplicates), then 15H.5 reprints/runs/QC.

## Phase 15H.4C — merge/link production convergence (2026-08-12)
"Link to Existing Job" on the Production Board folds unlinked intake
shells into the real Shopify/quote/manual job: fail-closed source
eligibility (intake provenance required; commercial jobs never shells;
finalized-cost and proof-active sources block), exact owner target
selection (orders first), target-ticket authority, PrintIntake
repointing with preserved shell provenance, file-record copies (physical
files untouched), both-sided audit events, advisory-locked idempotent
transaction, and an active=false tombstone that keeps the shell ticket
historical forever. Print-log history stays on the shell — never
double-counted. Intake Assign dropdown now prioritizes commercial jobs;
order/quote job cards show the attach-automatically filename guidance.
Read-only audit: the three live intake jobs are eligible shells; the
manual smoke job is not. No schema change; RIP matcher/agent/routing/
pricing untouched. Tests 1016 -> 1025; tsc 304 baseline. The 15H.4
convergence arc (A order, B manual, C merge/link) is COMPLETE. Phase 16
roadmap unchanged. Next: 15H.5 Reprints / Runs / QC (attempt/revision/
reprint counters live, R#/P# routed names, run-aware actuals, operator
flow).

## Phase 15H.5 — runs, reprints, QC (2026-08-12)
The production lifecycle is complete: A/R/P run identity lives on the
formerly-dormant PrintIntake counters with a backward-compatible filename
grammar (__A1 historical default; __R#-P#-A# extensions), owner Reprint
(P+1, reason-audited, re-delivery via the agent's new once-per-pass
pending-retries call), automatic revision detection (new hash on a routed
ticket = R+1), QC pass/reprint-required/hold events per run, explicit
Reopen-for-Reprint on completed/finalized jobs (history and finalized
cost snapshots immutable; reprint costs stay preview + manual field),
attempt bumps only on actually-failed deliveries, and run-aware actuals
grouping that provably sums to unchanged job totals. RIP strict matching,
intake review authority, routing, pricing, order convergence, manual
jobs, and merge/link all pinned untouched. Agent 1.7. Tests 1025 ->
1036; tsc 304. Phase 16 Shopify Store Rebuild roadmap unchanged. The
15H program (identity foundation -> RIP repair -> review/retry -> order/
manual/merge convergence -> runs/reprints/QC) is COMPLETE — next:
FINAL ERP AUDIT before Phase 16.

## Phase 16B — purchase-path safety + navigation skeleton (2026-08-12)
P0 containment EXECUTED via gated batch (dry-run -> execute -> verify,
rollback artifact local in tools/storefront-16b-data/): the 31 legacy
calypso/capn/ding-dongz Stock Bags (24 old variants, no configurator/ERP
linkage, native purchase at placeholder prices) and the 8 jar-family
products (native $0/$1 placeholder paths) are DRAFT — 39/39, Shopify now
1,859 ACTIVE / 39 DRAFT; flavor identities preserved for the 16C canonical
rebuild; jars hidden until their canonical storefront phase. Target sets
were criteria-verified live (type + missing tag + multi-variant + no ERP
row), never bare handle lists. Quick-add vector closed in the extension
lockout CSS (.quick-add/.quick-add__submit/quick-add-modal under both rule
families) — live at next `shopify app deploy`. Read-only scopes added to
shopify.app.toml (read_content, read_online_store_navigation, read_themes)
— deploy + reauthorization required, no write scopes. Domain audit:
gsopack.com + www attached with SSL but PRIMARY is still the myshopify
host — owner flips primary before launch. Navigation/pages/homepage are
owner-admin work (no write scopes by design): full click-by-click runbook
with page skeletons, menu structure, specialty-printing page plan, quote
shell (NO safe public quote intake exists yet — micro-phase recommended),
and legacy-page classification in docs/GSO_STORE_16B_NAVIGATION_RUNBOOK.md.
No pricing/ERP/identity changes. Next: owner runbook steps -> 16B nav
verification -> 16C catalog/collections cleanup (incl. legacy-31 canonical
rebuild + collection consolidation).


## 2026-10-04/05 — Operations agent platform: Stages 3-4 live, overnight Stage 5 foundation (local)

Production main before the overnight branch: `cd94033dbca6d74efaa50b38ce1843727869ea22`.
- OPS-2 migration APPLIED; `GSO_OPS_REPOSITORY=prisma`; reasoning OFF; execution OFF; Slack HTTPS Interactivity at /api/slack/interactions, `SLACK_SANDBOX_ONLY=true`, owner mapped.
- Stage 3 PASSED live (synthetic durable intent -> sandbox card -> owner approval -> durable APPROVED -> replay no-op).
- Stage 4 PASSED live: TEST job GSO-20260510-0004 moved proof_approved -> printing through durable intent -> Slack owner approval -> execution switch -> requestProductionTransition() -> guard -> single write -> audit -> completed intent. Execution switch reset to false afterwards. Art-approval fact loader is revision-safe (approval must be newer than the latest proof/artwork revision).
- Overnight branch `ops5-overnight-autonomy-2026-10-04` (LOCAL, not pushed): authenticated worker trigger (api/ops/worker/run, GSO_OPS_WORKER_TOKEN unset, not scheduled), worker consequential-action ceiling (dead-letters job moves etc.), legacy changeStatus hardened to the staff vocabulary, Ops Hub safety dashboard + nav link + collapsed release-test tools, reasoning release readiness, offline e2e + adversarial tests, canonical-vs-legacy calculator display fix, runbooks (GSO_OPS_RUNTIME_EXECUTION_AUDIT, GSO_OPS_RELEASE_RUNBOOK, GSO_REASONING_RELEASE_RUNBOOK).
- Remaining blockers / owner decisions: worker scheduler choice (Render Cron Job) and token; OpenAI key + model (Stage 6, reasoning stays OFF until observed); staff-only production stages (prepress, proof_needed, ready_to_print, laminating, packing, ready_for_pickup) are unknown to the agent guard (fail closed) pending an owner rule; material/routing readiness facts unmodelled; QuickBooks DEFERRED.
- Recommended next release order: merge overnight branch -> deploy (inert) -> set worker token -> diagnostics GET -> one manual POST -> optional cron -> Stage 6 configure-off -> opt-in live test -> reasoning on, execution off -> owner review.

## 2026-10-05 — Fixed-product specs + costing automation (branch costing-product-specs-automation-2026-10-05, LOCAL)

Production main before this branch: `1ed43531c5686eeaea6bb189cf8c4d97cbd7159a` (OPS-5 included). Nothing pushed, deployed or changed in production by this run.
- ONE product-spec authority: `app/lib/product-production-spec.ts` (`getProductProductionSpec`, `listProductSpecs`, label sets Side Only / Lid Only / Side + Lid, optional tamper band) built on the existing geometry, now extracted client-safe and byte-identical: `jar-label-geometry.ts` (Patch 2A table, re-exported by `jar-cost-inputs.server.ts`) and `bag-artboard-geometry.ts` (4x5 artboard, re-exported by `bag-cost-inputs.server.ts`). No dimension was invented; the RecipeLabelZone seed conflict is documented, not merged (`docs/GSO_FIXED_PRODUCT_SPEC_AUDIT.md`).
- Calculator jar flow: family -> exact product -> label set -> quantity -> material -> finish. Standard dims read-only; collapsed "Advanced / Custom Size Override" with a visible CUSTOM SIZE OVERRIDE badge; override reaches the canonical engine (`pjarcustom=1` + `pjarsidew/h`, `pjarlidd`, `pjartamperw/h`, `pjaroverridereason`); unknown spec fails closed ("STANDARD PRODUCTION DIMENSIONS NOT CONFIRMED"). New reason codes `CUSTOM_SIZE_INCOMPLETE`, `CUSTOM_SIZE_CONFLICT`, `STANDARD_PRODUCTION_DIMENSIONS_NOT_CONFIRMED`.
- Snapshot audit trail: `diagnostics.productSpec` (spec version, product, source, standard dims, override dims, pieces, reason) and `diagnostics.finishingBreakdown` (sums of existing lines) ride into `snapshot.canonical.diagnostics` with no schema change.
- Weeding: ONE standard object `app/lib/weeding-standard.ts` (`WEEDING_STANDARD`, $20/hr, 15 pages/hr, 54 in page, ceil per run) consumed by `finishing-cost.server.ts` and `OWNER_STANDARDS.weedingPerPage54x54`; ZERO pricing change (test-pinned). Benchmark helper `app/lib/weeding-benchmark.ts` (analysis only, never writes). RATE UNCHANGED; owner timing data pending (`docs/GSO_WEEDING_COST_AUDIT.md`).
- Read-only visibility: Product Setup shows the cost-engine spec for jar recipes; Cost Verification shows "Production standards in force" (weeding, jar application seconds, fixed-product specs).
- Tests +5 files (product-production-spec, jar-custom-size-override, fixed-product-regression incl. 128-jar multi-piece audit and the 84.143290 control pin, fixed-product-adversarial, weeding-standard).
- Owner decisions pending: `docs/GSO_PRODUCT_SPEC_OWNER_DECISIONS.md` (weeding timing data; Patch 2A geometry confirmation per size; Chiron = Miron?; 3oz/4oz tamper timing; $0.30/jar application basis; 5oz product).

### 2026-10-05 release gate — costing geometry vs confirmed production spec (same branch)
Audit found no owner confirmation record for the Patch 2A jar geometry (commit 5246607, self-labelled). Added explicit authority semantics: `SpecAuthorityStatus` = OWNER_CONFIRMED / CANONICAL_COSTING_PENDING_CONFIRMATION / UNSUPPORTED on `ProductProductionSpec` (`authorityStatus`, `ownerConfirmationRequired`, `authorityNote`, `referenceConflicts`, `conflictSummary`, `sharedSizeKeyNote`) and on `diagnostics.productSpec` (optional fields; old snapshots render as "authority not recorded"). All 10 jars = PENDING (amber in the calculator, warning + reference conflicts for the selected pieces, Chiron shared-key note); bags = OWNER_CONFIRMED (green); unknown/5oz = UNSUPPORTED (red, blocks). RecipeLabelZone seed mirrored read-only in `jar-reference-geometry.ts` for conflict disclosure only (no cost module imports it). ZERO cost change: 30 jar fixtures captured at 292d766 into `tests/fixtures/jar-fixtures-2026-10-05.json` and re-pinned; control case 84.143290 unchanged; weeding and application numbers frozen. No schema change. Not pushed.

### 2026-10-05 live jar smoke follow-up (branch costing-jar-live-smoke-fixes-2026-10-05, LOCAL)
Production main `10036eb` (fixed-product release live; first smoke passed). Live fixture 100ml Tall Miron x128 Side+Lid = 430.0861 / 3.3600 reproduced offline and pinned (`tests/fixtures/jar-live-smoke-100ml-tall-2026-10-05.json`). CUT_PATH_ESTIMATE_REQUIRED traced to the lid contour RATE (straight-line benchmark borrowed; length exact) — PROVISIONAL preserved, explained via `diagnostics.cutPathBasis`. Trust card no longer shows the legacy 4x5 bag application rate on jars; canonical `diagnostics.applicationBreakdown` (per piece, owner seconds at $20/hr) drives the card and a new APPLICATION BREAKDOWN table; legacy 14C.2 application row suffixed "legacy diagnostic only". Zero cost/pricing/weeding/application changes. Not pushed.

## 2026-10-05/06 — Overnight finish-line build (branch gso-erp-overnight-finishline-2026-10-05, LOCAL, not pushed)

Live main before the branch: `a3c79c8d693b9de69fc0c377605d713a6566fc96`. No push, deploy, Render/env change, production DB write, schema change or migration. Operations state unchanged (reasoning OFF, execution OFF, repository prisma, Slack sandbox, worker unscheduled).

- **Jar pricing (customer price only; true cost untouched).** Research recovered: the 65/58/52/47/45 Miron curve (commit d9e2c8b, 2026-07-24) cites a study document that is not in the repo; jar tables were deferred 2026-07-26; the only owner-approved jar price authority is the 16D launch ladder (`canonical-jar-pricing.ts`, 2026-08-12). The ERP calculator now prices ladder jars from that ladder (+ holographic/specialty adders) with the existing minimum-margin protection and a quantity-break envelope (`app/lib/jar-commercial-pricing.ts`, `computeCommercialPrice` `ownerLadder`). 100ml Tall x128: $6.11 / $781.97 (was $8.00 / $1,024.01); x127: $6.11 / $776.40 (was $9.61 / $1,220.05); cliff gone. Chiron keeps its curve + envelope. The ladder sits below the 45% floor at every tier -> OWNER DECISION (`docs/GSO_ERP_FINAL_OWNER_CHECKLIST.md`). Other families' cliffs reported, not changed (`docs/GSO_PRICING_POLICY_SANITY_AUDIT.md`, `docs/GSO_JAR_PRICING_AUTHORITY_AUDIT.md`).
- **Calculator**: quantity-derived jar helper copy (no hard-coded 128); order = true cost -> RECOMMENDED CUSTOMER PRICE -> collapsed legacy diagnostics; owner-ladder vs floor note; margin override explained; price snapshots record policy version / controlling rule / basis / ladder / envelope.
- **Navigation / Dashboard**: 24 grouped links (was 37 flat); purchasing added; audit/owner/configurator pages under Dashboard -> Advanced & owner tools; Dashboard shows read-only "Needs attention today" counts.
- **Pricing Settings**: unused curve rows (die-cut-bags, boxes) read-only NOT USED; Premium tgt hidden carry-through; sections classified; specialtyPricing disclosed.
- **Print flow**: Print Intake / RIP Imports / RIP Import Review / Print Logs share one flow strip, plain headings, empty states.
- **Cost Verification**: pricing authorities read-only; shared `app/lib/erp-ui-tokens.ts` status vocabulary (green only for verified/ready/completed).
- **Product Setup**: spec card states cost authority, pricing authority, MOQ, open owner decisions.
- Docs: GSO_JAR_PRICING_AUTHORITY_AUDIT, GSO_PRICING_POLICY_SANITY_AUDIT, GSO_ERP_UI_UX_AUDIT, GSO_ERP_STAFF_FLOW_AUDIT, GSO_ERP_FINAL_OWNER_CHECKLIST. Frozen: weeding ($20/hr, 15 pages/hr, 54 in), application seconds, geometry, 3x3 control 84.143290, jar fixtures.

## 2026-10-06 — Spektra live cost book + shaped-bag owner rule (same local branch, NOT pushed)

- The three research files named for this task (`docs/vendor-research/SPEKTRA_FLEX_*_2026-10-06.*`) and the market-pricing master are NOT in the repository or on the machine. No observed Spektra price was loaded; nothing was invented.
- Built and tested without vendor data: `app/lib/spektra-live-cost-book.ts` (versioned catalog, 25% exact-public-total discount rule, $185/$138.75 extra-SKU rule, fail-closed lookup OBSERVED / ESTIMATED FROM VALIDATED VENDOR RULE / REQUEST CURRENT VENDOR QUOTE), `app/lib/generated/spektra-live-price-matrix-2026-10-06.ts` (EMPTY artifact, honest header), `tools/generate-spektra-cost-book.mjs` (refuses without the CSV), `app/lib/dtp-catalog.ts` (5 current sizes; 5x4x2 = LEGACY / NO CURRENT STANDARD CATALOG MATCH; freight $85 = UNVERIFIED ASSUMPTION marker), `app/lib/dtp-shaped-bag-policy.ts` (+10% surcharge on the standard customer product price; $700 per unique new die as a separate line; $0 on reuse with Die ID; no double charge).
- Calculator: DTP form gains Shape / Custom die / Die ID / Die reference; policy applied in loader and save (parity); customer summary shows CUSTOM TOOLING separately; freight labelled "FREIGHT ASSUMPTION — OWNER / VENDOR CONFIRMATION NEEDED" (runtime $85 unchanged); legacy 5x4x2 warning. Vendor Cost Book: read-only Spektra card (meta, catalog, filters/expandable rows when loaded). Pricing Intelligence: DTP economics section (reads REQUEST CURRENT VENDOR QUOTE until loaded). Product Setup: DTP catalog status card.
- DTP sell ladders unchanged; recommended tables NOT produced (no vendor data). Owner ladders for 3.5x4.5x2 / 5x5x2 do not exist (owner decision). MOQ 1,000 retained. Durable Die ID registry needs future schema approval.
- Docs: GSO_SPEKTRA_VENDOR_COST_AUTHORITY, GSO_DTP_SHAPED_BAG_POLICY, GSO_PRICING_AUTHORITY_MATRIX, GSO_MARKET_PRICING_MASTER_2026-10.

### 2026-10-06 (later) — Spektra live matrix LOADED
Research files committed; import contract fixed for the research `features` column; `node tools/generate-spektra-cost-book.mjs` -> 1,084 read / 1,084 accepted / 0 rejected / 0 duplicates; every row verified OBSERVED with wholesale = exact public total x 0.75 (no cent rounding). `app/lib/dtp-live-economics.server.ts` computes current vendor cost vs legacy seed, landed (art + $85 UNVERIFIED), current owner-ladder GM/GP and proposals A/B/C (not applied); tables in `docs/generated/dtp-live-economics-*.md` and `docs/GSO_PRICING_AUTHORITY_MATRIX.md`. Calculator DTP form gains Spektra configuration selects and a LIVE SPEKTRA ECONOMICS line (display + snapshot; quote authority unchanged). Pricing Intelligence renders the economics tables. 4x5x2 x1,000 Soft Touch: live vendor $0.7674 vs old $0.9897 (-22.5%); current $1.67 = 48.5% GM / $809 GP.

### 2026-10-06 (evening) — 4x5x2 DTP OWNER-APPROVED pricing patch
Owner approved 4x5x2 = $1.30 / $0.71 / $0.46 / $0.37 at 1,000 / 2,500 / 5,000 / 10,000 (source OWNER_APPROVED_DTP_4X5_2026_10_06; benchmark DESIGN_AND_CUSTOMIZE_PRIMARY). 1,000 tier = acquisition exception ($350+ GP target; actual ~$439 / 33.8% on live landed $0.8607). 25,000 and the other sizes' ladders = OWNER PRICING REVIEW REQUIRED (2026-07-24 ladders for 6x5x2 / 8x5x2 / 5x4x2 still in force). 4x5x2 quotes cost from the live book by exact configuration; other sizes legacy seed. Shaped MOQ 2,500. Historical snapshots untouched. Record: docs/GSO_DTP_4X5_OWNER_PRICING_2026-10-06.md.
