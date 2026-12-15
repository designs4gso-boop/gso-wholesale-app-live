// CCP application integration (Phase 1, 2026-12-14) — canonical print-file
// name check for CCP Prepress. NO SIDE EFFECTS.
//
// The ERP stays the only filename authority. This module does NOT contain a
// second planner: after a few input checks it asks the EXISTING print-intake
// plan endpoint (api.print-intake.route-plan) the exact question the RIP PC
// watcher asks, with `dryRun: true`. That endpoint runs the whole plan against
// its read-only database facade and reports `wrote: false`; this module fails
// closed if it ever reports anything else. So the answer — match, press,
// routed name, collision mark, revision / reprint / attempt run mark, 120
// character limit, held-for-proof, closed job — is by construction the answer
// production routing would give, and nothing is allocated, routed or recorded.
//
// The shop's RIP upload token is read server-side only to make that in-process
// call. It is never returned, logged or sent anywhere.

import { action as routePlanAction } from "../routes/api.print-intake.route-plan";
import { CCP_ITEM_TICKET_EXACT_RE, ccpReadOnlyDb, itemLayers, normalizeTicket } from "./ccp-integration.server";
import { reviewReasonLabel, canonicalReviewReason } from "./print-intake-review.server";
import { ROUTED_NAME_MAX, basenameOf, extractItemTicketFrom, extractJobTicketFrom, isArtworkFileName, isClosedIntakeJobStatus, parseIntakeLayerTokens, parseRunIdentity } from "./print-intake-routing.server";

export const CCP_ORIGINAL_NAME_MAX = 200;
export const CCP_LAYERS = ["cmyk", "gloss", "white"] as const;
const LAYER_SUFFIX: Record<string, string> = { cmyk: "_cmyk", gloss: "_g", white: "_w" };
const RUN_MARK_IN_NAME_RE = /(?:^|[_\-\s])(?:R\d+-)?(?:P\d+-)?A\d+$/i;

export type FilenameIssue = { severity: "error" | "warning"; code: string; message: string };

export type FilenameValidationInput = { itemTicket?: unknown; originalFileName?: unknown; layer?: unknown; fileSha256?: unknown; fileSize?: unknown; subfolder?: unknown };

export type FilenameValidationResult =
  | { ok: false; status: number; code: string; message: string }
  | { ok: true; body: Record<string, unknown> };

/**
 * What would the ERP do with this file for this item? Read-only.
 * `shop` always comes from the caller's credential.
 */
export async function validateProductionFileName(shop: string, input: FilenameValidationInput): Promise<FilenameValidationResult> {
  const itemTicket = normalizeTicket(input.itemTicket);
  if (!CCP_ITEM_TICKET_EXACT_RE.test(itemTicket)) return { ok: false, status: 400, code: "invalid_item_ticket", message: "itemTicket must be an existing ERP item ticket (GSO-YYYYMMDD-NNNN-NN)." };
  const rawName = String(input.originalFileName || "").trim();
  if (!rawName) return { ok: false, status: 400, code: "missing_file_name", message: "originalFileName is required." };
  if (rawName.length > CCP_ORIGINAL_NAME_MAX) return { ok: false, status: 400, code: "file_name_too_long", message: `originalFileName is limited to ${CCP_ORIGINAL_NAME_MAX} characters.` };
  const originalFileName = basenameOf(rawName);
  const layer = String(input.layer || "").trim().toLowerCase();
  if (layer && !(CCP_LAYERS as readonly string[]).includes(layer)) return { ok: false, status: 400, code: "invalid_layer", message: "layer must be cmyk, gloss or white (or omitted)." };
  const fileSha256 = String(input.fileSha256 || "").trim().toLowerCase();
  if (fileSha256 && !/^[0-9a-f]{64}$/.test(fileSha256)) return { ok: false, status: 400, code: "invalid_file_hash", message: "fileSha256 must be the full SHA-256 of the file (64 hex characters)." };
  const subfolder = basenameOf(String(input.subfolder || "").trim()).slice(0, CCP_ORIGINAL_NAME_MAX);

  const db = ccpReadOnlyDb().client as any;
  const item = await db.productionJobItem.findFirst({
    where: { shop, itemTicket },
    select: { id: true, jobId: true, itemTicket: true, selectedFinish: true, materialSummary: true, machineSummary: true },
  });
  if (!item || item.itemTicket !== itemTicket) return { ok: false, status: 404, code: "item_not_found", message: "No item with this ticket." };
  const job = await db.productionJob.findFirst({ where: { shop, id: item.jobId }, select: { id: true, jobTicket: true, status: true, active: true, proofStatus: true } });
  if (!job) return { ok: false, status: 404, code: "item_not_found", message: "No item with this ticket." };

  const issues: FilenameIssue[] = [];
  const add = (severity: FilenameIssue["severity"], code: string, message: string) => issues.push({ severity, code, message });

  // --- input checks (the plan below is still the authority) ---
  if (!isArtworkFileName(originalFileName)) add("error", "unsupported_file_type", "Not a print file type the ERP routes (.pdf .eps .ai .tif .tiff .png .jpg .jpeg).");
  const typedItemTicket = extractItemTicketFrom(originalFileName);
  const typedJobTicket = typedItemTicket ? typedItemTicket.slice(0, 17) : extractJobTicketFrom(originalFileName);
  if (typedItemTicket && typedItemTicket !== itemTicket) add("error", "file_name_ticket_mismatch", `The file name carries ${typedItemTicket}, not ${itemTicket}.`);
  else if (!typedItemTicket && typedJobTicket && typedJobTicket !== job.jobTicket) add("error", "file_name_ticket_mismatch", `The file name carries ${typedJobTicket}, which is not the job of ${itemTicket}.`);
  // The name staff are told to use: the item ticket in front of the file's own name.
  const dropFileName = typedItemTicket === itemTicket ? originalFileName : `${itemTicket}_${originalFileName}`;

  const stem = originalFileName.replace(/\.[A-Za-z0-9]{1,5}$/, "");
  const detectedLayers = parseIntakeLayerTokens(dropFileName).layers;
  const expectedLayers = itemLayers(item);
  if (layer) {
    if (!detectedLayers.includes(layer as any)) add("error", detectedLayers.length ? "layer_suffix_mismatch" : "layer_suffix_missing", `A ${layer} layer file must end with ${LAYER_SUFFIX[layer]} (found: ${detectedLayers.length ? detectedLayers.map((found) => LAYER_SUFFIX[found]).join(", ") : "no layer suffix"}).`);
    if (!expectedLayers.includes(layer)) add("warning", "layer_not_expected_for_item", `The item's finish does not call for a ${layer} layer (expected: ${expectedLayers.join(", ")}).`);
  }
  if (detectedLayers.length > 1) add("warning", "multiple_layer_suffixes", "The file name carries more than one layer suffix.");
  if (RUN_MARK_IN_NAME_RE.test(stem)) add("warning", "run_mark_in_file_name", "Run marks (A2, R2-A1, P1-A1) are issued by the ERP. One typed into a file name is treated as part of the name, not as a run.");
  if (isClosedIntakeJobStatus(job.status) || job.active === false) add("warning", "job_closed_for_new_files", "The job is completed, cancelled or inactive; a new file is held until the job is reopened for a reprint.");
  if (!fileSha256) add("warning", "file_hash_not_supplied", "Without fileSha256 the ERP cannot tell a retry from a revision; the routed name is shown without collision or run marks.");

  // --- the existing plan, read-only ---
  const setting = await db.printLogAutoImportSetting.findUnique({ where: { shop }, select: { uploadToken: true, enabled: true } });
  if (!setting || !setting.enabled || !setting.uploadToken) return { ok: false, status: 503, code: "planner_unavailable", message: "Print intake planning is not enabled for this shop." };
  let planBody: any = null;
  try {
    const response = await routePlanAction({
      request: new Request("http://erp.internal/api/print-intake/route-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: setting.uploadToken, fileName: dropFileName, subfolder: subfolder || undefined, fileHash: fileSha256 || undefined, fileSize: Number(input.fileSize) || 0, dryRun: true }),
      }),
    });
    planBody = await response.json();
  } catch {
    planBody = null;
  }
  // Fail closed: only a confirmed read-only plan is ever reported.
  if (!planBody || planBody.ok !== true || planBody.dryRun !== true || planBody.wrote !== false || !planBody.plan) {
    return { ok: false, status: 502, code: "planner_unavailable", message: "The ERP could not produce a read-only plan for this file." };
  }
  const plan = planBody.plan;
  const routes = plan.decision === "route";
  const plannedItemTicket = String(plan.itemTicket || "").toUpperCase();
  if (routes && plannedItemTicket !== itemTicket) add("error", "planned_item_differs", `The ERP would attach this file to ${plannedItemTicket || "another item"}, not ${itemTicket}.`);
  const reasons: string[] = Array.isArray(plan.reasons) ? plan.reasons.map(String).slice(0, 10) : [];
  if (!routes) add("error", "would_not_route", `The ERP would hold this file for review: ${reviewReasonLabel(canonicalReviewReason(reasons)) || reasons.join(", ") || "no reason given"}`);

  const routedName = routes ? String(plan.ripName || "") : null;
  const extension = (originalFileName.match(/\.[A-Za-z0-9]{1,5}$/) || [""])[0].toLowerCase();
  if (routedName && routedName.length > ROUTED_NAME_MAX) add("error", "routed_name_too_long", `The routed name would pass ${ROUTED_NAME_MAX} characters.`);
  const run = routedName ? parseRunIdentity(routedName) : null;

  return {
    ok: true,
    body: {
      ok: true,
      valid: routes && !issues.some((issue) => issue.severity === "error"),
      readOnly: true,
      wrote: false,
      itemTicket,
      jobTicket: job.jobTicket,
      originalFileName,
      dropFileName,
      layer: { requested: layer || null, detected: detectedLayers, expectedForItem: expectedLayers },
      plan: {
        decision: routes ? "route" : "review",
        rule: routes ? plan.rule || null : null,
        press: routes ? plan.machine || null : null,
        routedName,
        routedFileName: routedName ? `${routedName}${extension}` : null,
        routedNameLength: routedName ? routedName.length : null,
        routedNameMax: ROUTED_NAME_MAX,
        run: run ? { ...run, evaluated: Boolean(fileSha256) } : null,
        reasons,
      },
      issues,
    },
  };
}
