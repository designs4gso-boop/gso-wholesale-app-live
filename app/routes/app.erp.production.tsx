import { completionGuardApplies, evaluateQcForCompletion } from "../lib/production-qc-guard";
import { QC_REQUIRED_AFTER_REPRINT, awaitingQcAfterReprint, itemQcState, itemReprintSummary } from "../lib/production-qc-display";
import {
  Page,
  Layout,
  Card,
  Text,
  Button,
  BlockStack,
  InlineStack,
  Badge,
  Divider,
  Checkbox,
} from "@shopify/polaris";
import { FormTextField } from "../components/FormTextField";
import { useEffect, useState } from "react";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation, useNavigate, useSearchParams } from "react-router";
import { authenticate } from "../shopify.server";
import { productionFinancialVisibility } from "../lib/owner-authorization.server";
import { redactJobFinancials } from "../lib/production-financial-redaction";
import { friendlyMessage } from "../lib/employee-messages";
import { PRODUCTION_ROLE_DENIED, PRODUCTION_VIEW_DENIED_REDIRECT, advancedProductionRedirect, roleMayRunProductionIntent, roleMayViewProduction } from "../lib/production-role-access";
import { CLASSIC_PRODUCTION_HREF, SIMPLE_BOARD_HREF, jobWorkspaceHref } from "../lib/simple-nav";
import { MANUAL_JOB_FAMILIES, MANUAL_JOB_FINISHES, parseAdditionalManualItems, allocateJobTicket, assessLinkSource, createProductionJobFromSource, familyFromQuoteItems, itemTicketFor, jobSourceType, linkIntakeJobToTarget, runWithTicketRetry } from "../lib/production-job-source.server";
import { REOPEN_PHRASE, assessFinalization, buildActualCostFinalizeSnapshot, estimateExpectations, numberOrNull, resolveActorFromSession } from "../lib/actual-cost-finalize.server";
import { cleanCommercialName } from "../lib/commercial-name-resolver.server";
import db from "../db.server";
import { formatDueDate } from "../lib/business-date";
import { jobSourceLabel } from "../lib/production-status-vocabulary";
import { isJobOverdue, toIntakeFileView } from "../lib/simple-production";
import { MATERIAL_USAGE_REPLAY_WINDOW_MS, isMaterialUsageReplay, manualUsageSource } from "../lib/material-usage-guard";
import { buildBrandRates, computeEntryCosts, machineRatePerHour, type BrandInkRates } from "../lib/rip-actual-costs.server";
import { PRINT_LOG_USAGE_SOURCE } from "../lib/print-log-writeback-shared";
import { assetStateLabel, isFetchableAssetUrl } from "../lib/security-guards-shared";
import {
  WRITEBACK_PHRASE,
  computePrintLogWriteback,
  parseWritebackProvenance,
} from "../lib/print-log-writeback.server";
import { resolvePrintDuration } from "../lib/rip-duration.server";
import { applyRunSuffix } from "../lib/print-intake-routing.server";
import { actualsByRun, newReprintRequestId, findReprintRequest, isReprintRequestId, reprintRequestRecord, isRunChargeType, isRunKind, layersToReroute, nextReprintNumber, openRunOf, parseReprintQuantity, planReprintRuns, runChargeLabel, runKindLabel, runStatusForQc } from "../lib/production-run";
import { appendIntakeAudit, reviewReasonLabel } from "../lib/print-intake-review.server";
import crypto from "node:crypto";

import { PRODUCTION_STATUS_OPTIONS, isStaffProductionStatus } from "../lib/production-status-vocabulary";
import { runCostDollars } from "../lib/run-cost-dollars.server";
import { FULFILLMENT_STATE_LABEL, fulfillmentSyncDecision, fulfillmentSyncNote, readyMarkVerdict } from "../lib/fulfillment-sync";
import { PICKUP_ALREADY_RECORDED, REPRINT_REASONS, SHIPMENT_ALREADY_RECORDED, formatShipDate, fulfillmentQcGuardApplies, isReprintReason, parsePickupInput, parseShipmentInput, reprintReasonLabel, savedPickupForJob, savedShipmentForJob, shipmentSummary, statusChangeFulfillmentVerdict } from "../lib/production-fulfillment";
import { permissionDeniedResponse, resolveStaffAccess, type StaffPermission } from "../lib/staff-roles.server";
import { applyStockMovement } from "../lib/inventory-stock.server";
import { releaseJobReservations } from "../lib/inventory-reservation.server";

// Hardening (2026-10-04): the staff vocabulary lives in a client-safe module so
// the change-status action can validate against the SAME list the UI offers.
const productionStatuses = [...PRODUCTION_STATUS_OPTIONS];

const priorityOptions = [
  { label: "Low", value: "low" },
  { label: "Normal", value: "normal" },
  { label: "Rush", value: "rush" },
  { label: "Critical", value: "critical" },
];

const fileTypeOptions = [
  { label: "Artwork", value: "artwork" },
  { label: "Proof", value: "proof" },
  { label: "Dieline", value: "dieline" },
  { label: "Customer PDF", value: "customer_pdf" },
  { label: "Print File", value: "print_file" },
  { label: "Product Image", value: "image" },
  { label: "Other", value: "other" },
];

const assetSourceOptions = [
  { label: "Manual link", value: "manual" },
  { label: "Google Drive", value: "google_drive" },
  { label: "Shopify / customer upload", value: "shopify" },
  { label: "Zakeke", value: "zakeke" },
  { label: "Email attachment", value: "email" },
  { label: "NAS / local storage", value: "nas" },
  { label: "VersaWorks", value: "versaworks" },
  { label: "RasterLink", value: "rasterlink" },
  { label: "Generated by GSO ERP", value: "generated" },
];

function labelForStatus(value: string) {
  return productionStatuses.find((status) => status.value === value)?.label || value;
}

const PROOF_STATUS_LABEL: Record<string, string> = { draft: "Draft", sent: "Sent to customer", viewed: "Viewed by customer", approved: "Approved", changes_requested: "Changes requested" };
const CHECKLIST_SECTION_LABEL: Record<string, string> = { prepress: "Prepress", production: "Production", qc: "QC", packing: "Packing" };

// ---------------------------------------------------------------------------
// Staff at-a-glance helpers (2026-10-05). DISPLAY ONLY: every value below is
// derived from fields the loader already returns (job, items, files,
// checklistItems, materialUsages, proofStatus, writebackPreview). Nothing here
// feeds any action, status validation, or transition.
// Tone rule: green = verified/ready/completed, amber = provisional/pending/
// needs a decision, red = blocked/failed, grey = informational.
// ---------------------------------------------------------------------------
type GlanceTone = "success" | "attention" | "warning" | "critical" | undefined;

function statusToneFor(status: string): GlanceTone {
  if (status === "completed" || status === "shipped") return "success";
  if (status === "on_hold" || status === "reprint_needed" || status === "cancelled") return "critical";
  if (status === "new" || status === "proof_needed" || status === "proof_sent" || status === "qc") return "attention";
  return undefined;
}

function glanceProduct(job: any) {
  const items = job.items || [];
  if (!items.length) return "No items";
  const first = items[0].displayTitle || items[0].productTitle || "Item";
  return items.length > 1 ? `${first} (+${items.length - 1} more)` : first;
}

function glanceQuantity(job: any) {
  const total = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0);
  return total > 0 ? String(total) : "Not set";
}

function glanceDue(job: any): { text: string; tone: GlanceTone } {
  if (!job.dueDate) return { text: "Not set", tone: undefined };
  const due = new Date(job.dueDate);
  if (Number.isNaN(due.getTime())) return { text: "Not set", tone: undefined };
  // 2026-11-15: the same late rule as the Simple Mode board (business-timezone date; shipped / picked up / completed / cancelled are never late).
  return { text: formatDueDate(job.dueDate), tone: isJobOverdue(job) ? "critical" : undefined };
}

function glanceMachine(job: any) {
  const fromItems = Array.from(new Set((job.items || []).map((item: any) => String(item.machineSummary || "").trim()).filter(Boolean))) as string[];
  if (fromItems.length) return fromItems.join(", ");
  const printers = (job.writebackPreview?.printers || []) as string[];
  if (printers.length) return `${printers.join(", ")} (from print logs)`;
  return "Not assigned";
}

function glanceArt(job: any): { text: string; tone: GlanceTone } {
  const hasArtwork = Boolean(job.artworkUrl) || (job.files || []).some((file: any) => file.assetRole === "artwork" || file.fileType === "artwork");
  if (job.proofStatus === "approved" || job.proofApprovedAt) return { text: "Proof approved", tone: "success" };
  if (job.proofStatus === "changes_requested") return { text: "Customer requested changes", tone: "critical" };
  if (job.proofStatus === "sent" || job.proofStatus === "viewed") return { text: "Proof sent — waiting on customer", tone: "attention" };
  if (hasArtwork) return { text: "Artwork linked — proof not sent", tone: "attention" };
  return { text: "No artwork linked", tone: "attention" };
}

function glanceMaterial(job: any): { text: string; tone: GlanceTone } {
  const rows = (job.materialUsages || []).filter((usage: any) => String(usage.source || "") !== PRINT_LOG_USAGE_SOURCE);
  if (!rows.length) return { text: "Not logged", tone: "attention" };
  const deducted = rows.reduce((sum: number, usage: any) => sum + Number(usage.stockDeductedQty || 0), 0);
  return { text: deducted > 0 ? `${rows.length} row(s) logged, stock deducted` : `${rows.length} row(s) logged`, tone: undefined };
}

function glanceNextAction(job: any) {
  if (String(job.status) === "completed") return "Done — close out final cost if still open";
  if (String(job.status) === "cancelled") return "None (cancelled)";
  const next = (job.checklistItems || []).find((check: any) => !check.completed);
  if (next) return next.label;
  return "Checklist complete — update status";
}

function Glance({ label, value, tone }: { label: string; value: string; tone?: GlanceTone }) {
  const color = tone === "success" ? "#065f46" : tone === "critical" ? "#991b1b" : tone === "attention" || tone === "warning" ? "#92400e" : "#202223";
  return (
    <div style={{ minWidth: 140 }}>
      <div style={{ fontSize: 11, color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color }}>{value}</div>
    </div>
  );
}

function money(value: any) {
  // Blank / missing = not entered (never shown as a confirmed 0.00); numeric strings are accepted.
  if (value == null || value === "" || Number.isNaN(Number(value))) return "—";
  return Number(value).toFixed(2);
}

// 13A.7B: the legacy hardcoded ink rates (Roland 156.99/750, Mimaki 190/1000)
// and the $5 recovery constant are REMOVED. Ink cost comes from the shared
// verified channel-cost engine (same as Audit Actual Costs / 13A.7A) and the
// machine rate from the ONE configurable source machineRatePerHour() ($5/hr owner standard).
function summarizeActualPrintLogs(job: any, entries: any[], rates: BrandInkRates[], ratePerHour: number) {
  const revenue = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  const estimatedCost = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
  // Cut rows are separate operations: never ink/time-costed.
  const printEntries = entries.filter((entry: any) => !String(entry.status || "").toLowerCase().startsWith("cut:"));
  const actualSqft = printEntries.reduce((sum, entry) => sum + Number(entry.sqft || 0), 0);
  const actualInkMl = printEntries.reduce((sum, entry) => sum + Number(entry.inkMl || 0), 0);
  const cmykInkMl = printEntries.reduce((sum, entry) => sum + Number(entry.cmykInkMl || 0), 0);
  const whiteInkMl = printEntries.reduce((sum, entry) => sum + Number(entry.whiteInkMl || 0), 0);
  const glossInkMl = printEntries.reduce((sum, entry) => sum + Number(entry.glossInkMl || 0), 0);
  // 13A.7C: reliable per-row duration (derived print stamps > stored > 0).
  const actualPrintMinutes = printEntries.reduce((sum, entry) => sum + resolvePrintDuration(entry).minutes, 0);
  let actualInkCost = 0;
  let inkRatesCovered = true;
  for (const entry of printEntries) {
    const costs = computeEntryCosts(entry, rates);
    if (costs.inkCost != null) actualInkCost += costs.inkCost;
    else if (Number(entry.inkMl) > 0) inkRatesCovered = false;
  }
  const actualMachineCost = (actualPrintMinutes / 60) * ratePerHour;
  const roughActualPrintCost = actualInkCost + actualMachineCost;
  const estimatedProfit = revenue - estimatedCost;
  return {
    entryCount: entries.length,
    cutRowCount: entries.length - printEntries.length,
    actualSqft,
    actualInkMl,
    cmykInkMl,
    whiteInkMl,
    glossInkMl,
    actualPrintMinutes,
    actualInkCost,
    inkRatesCovered,
    actualMachineCost,
    machineRatePerHour: ratePerHour,
    roughActualPrintCost,
    revenue,
    estimatedCost,
    estimatedProfit,
    conservativeProfitAfterLoggedPrintCost: revenue - estimatedCost - roughActualPrintCost,
    lastLogAt: entries[0]?.createdAt || null,
  };
}

function summarizeMaterialUsage(usages: any[]) {
  // 13A.7B split: rows imported by the print-log writeback (source
  // "print_log") are PRINT cost, not media/material cost — separating them
  // prevents double counting in the final-cost formula.
  const manualUsages = usages.filter((usage: any) => String(usage.source || "") !== PRINT_LOG_USAGE_SOURCE);
  const printLogUsages = usages.filter((usage: any) => String(usage.source || "") === PRINT_LOG_USAGE_SOURCE);
  const materialCost = manualUsages.reduce((sum, usage) => sum + Number(usage.totalCost || 0), 0);
  const printLogRecordedCost = printLogUsages.reduce((sum, usage) => sum + Number(usage.totalCost || 0), 0);
  const pulledQty = manualUsages.reduce((sum, usage) => sum + Number(usage.pulledQty || 0), 0);
  const usedQty = manualUsages.reduce((sum, usage) => sum + Number(usage.usedQty || 0), 0);
  const wasteQty = manualUsages.reduce((sum, usage) => sum + Number(usage.wasteQty || 0), 0);
  const reprintQty = manualUsages.reduce((sum, usage) => sum + Number(usage.reprintQty || 0), 0);
  const deductedQty = manualUsages.reduce((sum, usage) => sum + Number(usage.stockDeductedQty || 0), 0);
  const wastePct = usedQty > 0 ? (wasteQty / usedQty) * 100 : 0;
  return { materialCost, printLogRecordedCost, printLogUsageCount: printLogUsages.length, pulledQty, usedQty, wasteQty, reprintQty, deductedQty, wastePct };
}

function summarizeFinalActualCosts(job: any, actuals: any, materialSummary: any) {
  const revenue = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  const estimatedCost = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
  // Recorded print-log actuals (owner-gated writeback) win over the live
  // preview; the live number remains a preview until applied.
  const printLogRecorded = Number(materialSummary?.printLogRecordedCost || 0);
  const printCost = printLogRecorded > 0 ? printLogRecorded : Number(actuals?.roughActualPrintCost || 0);
  const printCostSource = printLogRecorded > 0 ? "recorded_print_log" : "live_preview";
  const materialCost = Number(materialSummary?.materialCost || 0);
  const laborCost = Number(job.actualLaborCost || 0);
  const packingCost = Number(job.actualPackingCost || 0);
  const shippingCost = Number(job.actualShippingCost || 0);
  const outsourceCost = Number(job.actualOutsourceCost || 0);
  const otherCost = Number(job.actualOtherCost || 0);
  const reprintCost = Number(job.actualReprintCost || 0);
  const liveActualTotal = printCost + materialCost + laborCost + packingCost + shippingCost + outsourceCost + otherCost + reprintCost;
  const finalTotal = Number(job.actualTotalCost || 0) || liveActualTotal;
  const finalProfit = revenue - finalTotal;
  const finalMargin = revenue > 0 ? (finalProfit / revenue) * 100 : 0;
  const estimateVariance = finalTotal - estimatedCost;
  return { revenue, estimatedCost, printCost, printCostSource, materialCost, laborCost, packingCost, shippingCost, outsourceCost, otherCost, reprintCost, liveActualTotal, finalTotal, finalProfit, finalMargin, estimateVariance };
}

function materialStockTone(material: any) {
  if (material?.stockOnHand == null || material?.reorderPoint == null) return undefined;
  return Number(material.stockOnHand) <= Number(material.reorderPoint) ? "critical" : "success";
}

function materialStockLabel(material: any) {
  if (!material) return "No database material";
  const stock = material.stockOnHand == null ? "not set" : `${Number(material.stockOnHand).toFixed(2)} ${material.baseUnit || material.unit || "units"}`;
  const reorder = material.reorderPoint == null ? "not set" : `${Number(material.reorderPoint).toFixed(2)}`;
  return `Stock: ${stock} | Reorder point: ${reorder}`;
}

function materialTypeLabel(value: string) {
  const labels: Record<string, string> = {
    roll_media: "Roll media",
    laminate: "Laminate",
    ink: "Ink",
    packaging: "Packaging",
    labor: "Labor",
    outsourced: "Outsourced",
    other: "Other",
  };
  return labels[value] || value || "Material";
}

function materialOptions(materials: any[]) {
  return [
    { label: "Manual material / not in database", value: "" },
    ...materials.map((material) => ({
      label: `${material.name} (${material.unit || material.baseUnit || "unit"}) - $${money(material.calculatedUnitCost || material.costPerUnit || 0)}`,
      value: material.id,
    })),
  ];
}

function safeDateInput(value: any) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function slugPart(value: any, fallback = "JOB") {
  const clean = String(value || fallback)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return clean || fallback;
}

// 15H.1: the local buildNextJobTicket/itemTicketFor copies are RETIRED — the
// central authoritative allocator in production-job-source.server.ts is the
// only ticket generator (advisory-locked, DB-unique-backed, fail-closed).

function normalizeFilePart(value: any, fallback = "ITEM") {
  return slugPart(value || fallback, fallback).slice(0, 40);
}

// 15H.1B: the dead ripNameForItem helper was deleted — with zero callers it
// survived React Router's dead-code elimination (which only removes bindings
// the stripped server exports referenced) and dragged the .server import
// into the client bundle, breaking the build.

function suggestedFileNameForItem(jobTicket: string, item: any, index: number) {
  const ticket = itemTicketFor(jobTicket, index);
  const product = normalizeFilePart(item.productName || item.productTitle || "PRODUCT");
  const variant = normalizeFilePart(item.variant || item.variantTitle || "VARIANT");
  const qty = Number(item.quantity || 1);
  return `${ticket}_${product}_${variant}_QTY${qty}`;
}

function folderNameForJob(job: any) {
  const ticket = job.jobTicket || `GSO-${String(job.id || "JOB").slice(-8).toUpperCase()}`;
  const customer = slugPart(job.company || job.customerName || "CUSTOMER");
  const firstProduct = slugPart(job.items?.[0]?.productTitle || "JOB");
  return `${ticket} - ${customer} - ${firstProduct}`;
}

const manualInput: React.CSSProperties = { display: "block", width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb", marginTop: 4 };

function copyText(value: any) {
  if (typeof navigator !== "undefined" && navigator.clipboard && value) {
    navigator.clipboard.writeText(String(value));
  }
}

function sourceLabel(value: string) {
  return assetSourceOptions.find((option) => option.value === value)?.label || value || "Manual link";
}

function isImageUrl(url: any) {
  const value = String(url || "").split("?")[0].toLowerCase();
  return /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(value);
}

function isPdfUrl(url: any) {
  const value = String(url || "").split("?")[0].toLowerCase();
  return value.endsWith(".pdf");
}

function assetRoleLabel(role: string) {
  if (role === "productImage") return "Product image";
  if (role === "artwork") return "Main artwork";
  if (role === "proof") return "Current proof";
  if (role === "printFile") return "Print file";
  return "Reference file";
}

function jobAssetUpdateForRole(role: string, fileUrl: string) {
  // 6A: a state sentinel (gso:…) is not a real asset. Promoting one would push
  // an unfetchable string into job.artworkUrl / printFileUrl, which the customer
  // proof page and the RIP route-plan both read as if it were artwork.
  if (!isFetchableAssetUrl(fileUrl)) return {};
  if (role === "productImage") return { productImageUrl: fileUrl };
  if (role === "artwork") return { artworkUrl: fileUrl };
  if (role === "proof") return { proofUrl: fileUrl };
  if (role === "printFile") return { printFileUrl: fileUrl };
  return {};
}

function roleFromFileType(fileType: string) {
  if (fileType === "image") return "productImage";
  if (fileType === "artwork" || fileType === "customer_pdf") return "artwork";
  if (fileType === "proof") return "proof";
  if (fileType === "print_file") return "printFile";
  return "reference";
}

function parseJson(value: any) {
  if (!value) return null;
  try {
    return typeof value === "string" ? JSON.parse(value) : value;
  } catch (_error) {
    return null;
  }
}

function configFromItem(item: any) {
  const selected = parseJson(item.selectedAddOns) || {};
  const materialSummary = String(item.materialSummary || item.productionNotes || "");
  const variantParts = String(item.variantTitle || "")
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
  const productType = String(selected.productType || "");
  const productFamily = String(selected.productFamily || "");
  const isJar =
    productFamily.toLowerCase() === "jars" ||
    productType.startsWith("jar_") ||
    String(item.sku || "").toUpperCase().startsWith("JAR-") ||
    /Product Family:\s*Jars/i.test(materialSummary);

  const summaryValue = (label: string) => {
    const match = materialSummary.match(new RegExp(`${label}:\\s*([^|\\n]+)`, "i"));
    return match?.[1]?.trim() || "";
  };

  return {
    isJar,
    productFamily,
    productType,
    material: selected.material || variantParts[0] || "",
    finish: selected.finish || variantParts[1] || "",
    productionFinish: selected.productionFinish || item.selectedFinish || "",
    bagColor: selected.bagColor || variantParts[2] || "",
    sides: selected.sides || "",
    jarColor: selected.jarColor || summaryValue("Jar Color") || "",
    labelSet: selected.labelSet || summaryValue("Label Set") || "",
  };
}

function lineTotalForItem(item: any) {
  return Number(item.quantity || 0) * Number(item.unitPrice || 0);
}

function firstImageFromQuoteItem(item: any) {
  const costSnapshot = parseJson(item.costSnapshot);
  const priceSnapshot = parseJson(item.priceSnapshot);
  return (
    item.productImageUrl ||
    costSnapshot?.productImageUrl ||
    costSnapshot?.imageUrl ||
    priceSnapshot?.productImageUrl ||
    priceSnapshot?.imageUrl ||
    ""
  );
}

function snapshotValue(item: any, key: string) {
  return item?.[key] || parseJson(item.costSnapshot)?.[key] || parseJson(item.priceSnapshot)?.[key] || "";
}

async function createEvent(shop: string, jobId: string, eventType: string, message: string, data?: { oldValue?: string; newValue?: string; createdBy?: string }) {
  // SECURITY 2026-11-18: an event is only ever written onto a job of THIS shop (several intents passed a
  // posted job id straight through).
  if (!(await db.productionJob.findFirst({ where: { shop, id: jobId }, select: { id: true } }))) return null;
  return db.productionJobEvent.create({
    data: {
      shop,
      jobId,
      eventType,
      message,
      oldValue: data?.oldValue || null,
      newValue: data?.newValue || null,
      createdBy: data?.createdBy || null,
    },
  });
}

function publicBaseUrl(request: Request) {
  const envUrl = process.env.SHOPIFY_APP_URL || process.env.APP_URL || process.env.HOST || "";
  if (envUrl.startsWith("http://") || envUrl.startsWith("https://")) return envUrl.replace(/\/$/, "");
  if (envUrl) return `https://${envUrl.replace(/\/$/, "")}`;
  return new URL(request.url).origin;
}

async function ensureProofApprovalToken(shop: string, jobId: string) {
  const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
  if (!job) throw new Error("Production job not found.");
  if (job.proofApprovalToken) return job.proofApprovalToken;
  const token = `gso_${crypto.randomBytes(24).toString("hex")}`;
  await db.productionJob.update({
    where: { id: job.id },
    data: {
      proofApprovalToken: token,
      proofStatus: job.proofStatus === "approved" ? job.proofStatus : "sent",
      proofSentAt: job.proofSentAt || new Date(),
    },
  });
  await createEvent(shop, job.id, "proof_portal_created", "Customer proof approval link created.");
  return token;
}

async function sendProductionAlert(job: any) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL || process.env.PRODUCTION_SLACK_WEBHOOK_URL;
  if (!webhookUrl) return { sent: false, reason: "No Slack webhook configured." };

  const text = [
    "🚨 New GSO Production Job",
    `Customer: ${job.company || job.customerName || "Unknown"}`,
    `Job: ${job.jobTicket || job.id}`,
    `Quote: ${job.quoteId || "N/A"}`,
    `Priority: ${job.priority}`,
    `Status: ${labelForStatus(job.status)}`,
  ].join("\n");

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return { sent: response.ok, reason: response.ok ? "Slack alert sent." : `Slack returned ${response.status}` };
  } catch (error: any) {
    return { sent: false, reason: error?.message || "Slack alert failed." };
  }
}

// 15D.1: thin wrapper over the CENTRAL creation service — the local duplicate
// implementation is retired. Alerts stay here (unchanged user behavior).
async function createProductionJobFromQuote(shop: string, quoteId: string) {
  const result = await createProductionJobFromSource(db, { shop, source: { type: "erp_quote", quoteId }, actor: "production_page" });
  if (result.created && result.job) {
    const alertResult = await sendProductionAlert(result.job);
    await createEvent(shop, result.job.id, alertResult.sent ? "alert_sent" : "alert_skipped", alertResult.reason || "Production alert processed.");
    await db.productionJob.update({ where: { id: result.job.id }, data: { alertSentAt: alertResult.sent ? new Date() : null } });
  }
  return { job: result.job, created: result.created };
}

export async function loader({ request }: { request: Request }) {
  const auth = await authenticate.admin(request);
  const { session } = auth;
  const shop = session.shop;
  const baseUrl = publicBaseUrl(request);
  // 2026-11-11: production staff do not receive revenue / cost / profit / margin.
  const financials = productionFinancialVisibility(auth);
  // SERVER HARDENING 2026-11-14: production pages are for production roles.
  // This loader also serves the Simple Mode board and job page, so Sales and
  // unassigned accounts are turned away here — before any job is read.
  if (!roleMayViewProduction(resolveStaffAccess(auth).role)) throw redirect(PRODUCTION_VIEW_DENIED_REDIRECT);
  // OWNER DECISION 2026-11-14: this full page is the Advanced view (owner and
  // financially authorized managers). Anyone else opening /app/erp/production
  // itself is sent to Simple Mode. The Simple Mode routes call this same loader
  // with their own URLs and are not redirected. Access to data is unchanged.
  if (new URL(request.url).pathname.replace(/\/+$/, "") === CLASSIC_PRODUCTION_HREF) {
    const target = advancedProductionRedirect(resolveStaffAccess(auth).role, financials.show);
    if (target) throw redirect(`${target}${new URL(request.url).search}`);
  }

  const [jobs, quotes] = await Promise.all([
    db.productionJob.findMany({
      where: { shop, active: true },
      orderBy: [{ updatedAt: "desc" }],
      include: {
        items: { orderBy: { sortOrder: "asc" } },
        files: { orderBy: { createdAt: "desc" } },
        events: { orderBy: { createdAt: "desc" }, take: 20 },
        checklistItems: { orderBy: [{ section: "asc" }, { sortOrder: "asc" }] },
        materialUsages: { orderBy: { createdAt: "desc" } },
        inventoryMovements: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    }),
    db.quote.findMany({
      where: { shop, status: { in: ["approved", "paid", "production"] } },
      orderBy: { updatedAt: "desc" },
      // The board shows only who / status / item count — never quote prices or costs.
      select: { id: true, company: true, customerName: true, email: true, status: true, items: { select: { id: true } } },
    }),
  ]);

  const jobIds = jobs.map((job: any) => job.id);
  const [printLogEntries, machines] = await Promise.all([
    jobIds.length
      ? db.printLogEntry.findMany({
          where: { shop, productionJobId: { in: jobIds } },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    db.machine.findMany({
      where: { shop, active: true },
      select: { name: true, inkChannels: { select: { inkType: true, inkName: true, enabled: true, costPerMl: true, cartridgeCost: true, cartridgeMl: true } } },
      take: 50,
    }),
  ]);
  const rates = buildBrandRates(machines);
  const ratePerHour = machineRatePerHour();

  const entriesByJob = printLogEntries.reduce((map: Record<string, any[]>, entry: any) => {
    if (!entry.productionJobId) return map;
    map[entry.productionJobId] = map[entry.productionJobId] || [];
    map[entry.productionJobId].push(entry);
    return map;
  }, {});

  const jobsWithActuals = jobs.map((job: any) => {
    const jobEntries = entriesByJob[job.id] || [];
    // 13A.7B: server-computed writeback preview (the apply action re-computes
    // fresh — client numbers are never trusted) + digest of already-applied
    // print_log usage rows for the UI.
    const writeback = computePrintLogWriteback({
      job: { id: job.id, jobTicket: job.jobTicket, items: job.items || [], actualCostFinalized: Boolean(job.actualCostFinalized) },
      entries: jobEntries,
      rates,
      machineRatePerHour: ratePerHour,
    });
    const appliedRows = (job.materialUsages || []).filter((usage: any) => String(usage.source || "") === PRINT_LOG_USAGE_SOURCE);
    const appliedProvenance = appliedRows.length ? parseWritebackProvenance(appliedRows[0].notes).provenance : null;
    const jobFamily = familyFromQuoteItems(job.items || []);
    const displayItems = (job.items || []).map((item: any) => ({ ...item, displayTitle: cleanCommercialName(item.productTitle) || item.productTitle })); // 15E.3: display-only cleanup — stored values untouched
    const jobMaterialSummary = summarizeMaterialUsage(job.materialUsages || []);
    const jobActuals = summarizeActualPrintLogs(job, jobEntries, rates, ratePerHour);
    const finalizeGate = assessFinalization({
      family: jobFamily,
      alreadyFinalized: Boolean(job.actualCostFinalized),
      revenue: (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0),
      estimate: estimateExpectations(job.items || []),
      sources: {
        printLogRecordedCost: Number(jobMaterialSummary.printLogRecordedCost || 0),
        previewPrintCost: Number(jobActuals?.roughActualPrintCost || 0),
        materialCost: Number(jobMaterialSummary.materialCost || 0),
        materialRowCount: (job.materialUsages || []).filter((usage: any) => String(usage.source || "") !== PRINT_LOG_USAGE_SOURCE).length,
        deductedQty: Number(jobMaterialSummary.deductedQty || 0),
        usedQty: Number(jobMaterialSummary.usedQty || 0),
        wasteQty: Number(jobMaterialSummary.wasteQty || 0),
        reprintQty: Number(jobMaterialSummary.reprintQty || 0),
        pulledQty: Number(jobMaterialSummary.pulledQty || 0),
      },
      // display gate reflects the SAVED fields; the action re-assesses with the posted form
      inputs: {
        laborMinutes: Number(job.actualLaborMinutes || 0) > 0 ? Number(job.actualLaborMinutes) : null,
        laborRate: Number(job.actualLaborRate || 0) > 0 ? Number(job.actualLaborRate) : null,
        laborCostOverride: null,
        laborZeroConfirmed: false,
        packingCost: Number(job.actualPackingCost || 0) > 0 ? Number(job.actualPackingCost) : null,
        shippingCost: Number(job.actualShippingCost || 0) > 0 ? Number(job.actualShippingCost) : null,
        outsourceCost: Number(job.actualOutsourceCost || 0) > 0 ? Number(job.actualOutsourceCost) : null,
        reprintCost: Number(job.actualReprintCost || 0) > 0 ? Number(job.actualReprintCost) : null,
        otherCost: Number(job.actualOtherCost || 0) > 0 ? Number(job.actualOtherCost) : null,
        dtp: jobFamily === "dtp-bags" ? { invoiceSubtotal: Number(job.actualOutsourceCost || 0) > 0 ? Number(job.actualOutsourceCost) : null, additionalCharges: null, credit: null, freight: Number(job.actualShippingCost || 0) > 0 ? Number(job.actualShippingCost) : null, invoiceIncludesFreight: false } : null,
        warningReason: "",
      },
    });
    return {
      ...job,
      items: displayItems,
      jobFamily,
      finalizeGate: { status: finalizeGate.status, blockedReasons: finalizeGate.blockedReasons, warningReasons: finalizeGate.warningReasons, varianceDollars: finalizeGate.varianceDollars, variancePct: finalizeGate.variancePct, estimatedTotalCost: finalizeGate.estimatedTotalCost },
      actuals: jobActuals,
      writebackPreview: writeback,
      printLogApplied: appliedRows.length
        ? {
            totalCost: appliedRows.reduce((sum: number, usage: any) => sum + Number(usage.totalCost || 0), 0),
            components: appliedRows.map((usage: any) => ({ name: usage.materialName, totalCost: Number(usage.totalCost || 0), unit: usage.unit, usedQty: Number(usage.usedQty || 0) })),
            appliedAt: (appliedProvenance?.appliedAt as string) || null,
            appliedBy: (appliedProvenance?.appliedBy as string) || null,
          }
        : null,
      customerProofUrl: job.proofApprovalToken ? `${baseUrl}/proof/${job.proofApprovalToken}` : "",
      sourceType: jobSourceType(job),
    };
  });

  // 15H.4C: link-convergence data — which active jobs are unlinked intake
  // shells (provenance-proven), and the ordered target options (Shopify
  // orders first, then quotes, then manual).
  const provenanceJobIds = jobs.map((job: any) => job.id);
  const intakeProvenance = await db.printIntake.findMany({
    where: { shop, OR: [{ generatedProductionJobId: { in: provenanceJobIds } }, { matchedProductionJobId: { in: provenanceJobIds } }] },
    // 2026-11-20 (first-real-job observability): + the read-only facts the job page shows per file — its name, where it
    // stands (matched / held and why / routed), the routed name and the press. No path, no token, no parsed hints.
    select: { generatedProductionJobId: true, matchedProductionJobId: true, authoritativeTicket: true, attemptNumber: true, revisionNumber: true, reprintNumber: true, updatedAt: true, originalFilename: true, status: true, reviewReason: true, routedFilename: true, printer: true, productionJobItemId: true, fileHashSha256: true, receivedAt: true },
    orderBy: { updatedAt: "asc" },
  });
  const provenanceIds = new Set(intakeProvenance.map((row) => row.generatedProductionJobId).filter(Boolean));
  // 15H.5: latest run identity per authoritative ticket (later rows win).
  const runByTicket = new Map<string, { revision: number; reprint: number; attempt: number }>();
  for (const row of intakeProvenance) {
    if (row.authoritativeTicket) runByTicket.set(row.authoritativeTicket, { revision: row.revisionNumber, reprint: row.reprintNumber, attempt: row.attemptNumber });
  }
  // 2026-11-19: structured production runs per item, and reorder lineage in staff words.
  const runRows: any[] = provenanceJobIds.length ? ((await db.productionRun.findMany({ where: { shop, jobId: { in: provenanceJobIds } }, orderBy: [{ runNumber: "asc" }] })) || []) : [];
  const runsByItem = new Map<string, any[]>();
  for (const run of runRows) runsByItem.set(run.itemId, [...(runsByItem.get(run.itemId) || []), { runNumber: run.runNumber, kind: run.kind, quantity: run.quantity, reasonCode: run.reasonCode, chargeType: run.chargeType, status: run.status, runLabel: run.runLabel, requestedBy: run.requestedBy, notes: run.notes, createdAt: run.createdAt }]);
  const lineageSourceIds = Array.from(new Set((jobsWithActuals as any[]).flatMap((job) => (job.items || []).map((item: any) => item.reorderSourceItemId).filter(Boolean)))) as string[];
  const lineageSources: any[] = lineageSourceIds.length ? ((await db.productionJobItem.findMany({ where: { shop, id: { in: lineageSourceIds } }, select: { id: true, itemTicket: true, productTitle: true, quantity: true, jobId: true } })) || []) : [];
  const lineageById = new Map<string, any>(lineageSources.map((source) => [source.id, source]));
  for (const job of jobsWithActuals as any[]) {
    for (const item of job.items || []) {
      item.runIdentity = runByTicket.get(item.itemTicket) || null;
      item.runs = runsByItem.get(item.id) || [];
      // actual ink / time per run, from the press results linked to this exact item (mL and minutes only — no money)
      item.runActuals = actualsByRun(item.runs, (entriesByJob[job.id] || []).filter((entry: any) => entry.productionJobItemId === item.id));
      // 2026-11-20: dollars per run (ink + press time only) — attached ONLY for the owner / financially authorized managers
      if (financials.show) item.runCosts = runCostDollars(item.runs, (entriesByJob[job.id] || []).filter((entry: any) => entry.productionJobItemId === item.id), rates, ratePerHour, {
        costSnapshot: item.costSnapshot, // the ORIGINAL run's quoted estimate only — labelled as an estimate, never an actual
        jobMaterialRows: (job.materialUsages || []).filter((usage: any) => String(usage.source || "") !== PRINT_LOG_USAGE_SOURCE).length,
      });
      const source = item.reorderSourceItemId ? lineageById.get(item.reorderSourceItemId) : null;
      item.reorderOf = source ? { itemTicket: source.itemTicket, productTitle: source.productTitle, quantity: source.quantity, jobId: source.jobId, artworkMode: item.reorderArtworkMode || null } : null;
    }
  }
  // 2026-11-20: the print files the intake has seen for each job, in floor words (no money, no path, no secret).
  for (const job of jobsWithActuals as any[]) {
    const itemIdByTicket = new Map<string, string>((job.items || []).filter((item: any) => item.itemTicket).map((item: any) => [String(item.itemTicket), String(item.id)]));
    job.intakeFiles = intakeProvenance
      .filter((row: any) => row.generatedProductionJobId === job.id || row.matchedProductionJobId === job.id)
      .map((row: any) => toIntakeFileView(row, itemIdByTicket, reviewReasonLabel));
  }
  const SOURCE_ORDER: Record<string, number> = { shopify: 0, quote: 1, manual: 2, other: 3, intake: 4 };
  for (const job of jobsWithActuals as any[]) {
    job.linkEligible = assessLinkSource(
      { id: job.id, shop, active: true, status: job.status, actualCostFinalized: Boolean(job.actualCostFinalized), orderGid: job.orderGid, quoteId: job.quoteId, jobTicket: job.jobTicket, proofApprovalToken: job.proofApprovalToken || null, proofStatus: job.proofStatus || "draft", internalNotes: null },
      provenanceIds.has(job.id),
    ).ok;
  }
  const linkTargets = (jobsWithActuals as any[])
    .filter((job) => !job.linkEligible && !job.actualCostFinalized && !["completed", "cancelled", "canceled", "archived"].includes(String(job.status || "").toLowerCase()))
    .sort((a, b) => (SOURCE_ORDER[a.sourceType] ?? 9) - (SOURCE_ORDER[b.sourceType] ?? 9))
    .map((job) => ({
      id: job.id,
      jobTicket: job.jobTicket,
      // 2026-11-15: staff words only — no raw source / status codes, no database id.
      label: [`${jobSourceLabel(job.sourceType)}: ${job.jobTicket || "no ticket yet"}`, job.quoteNumber && !/^MANUAL-/i.test(String(job.quoteNumber)) ? String(job.quoteNumber) : "", job.customerName || job.company || "", labelForStatus(String(job.status || ""))].filter(Boolean).join(" · "),
      items: (job.items || []).map((item: any) => ({ id: item.id, itemTicket: item.itemTicket, productTitle: item.displayTitle || item.productTitle, quantity: item.quantity })),
    }));

  const materials = await db.material.findMany({
    where: { shop, active: true },
    orderBy: [{ materialType: "asc" }, { name: "asc" }],
  });

  return Response.json({
    jobs: financials.show ? jobsWithActuals : jobsWithActuals.map(redactJobFinancials),
    quotes,
    materials: financials.show ? materials : materials.map((material: any) => ({ ...material, costPerUnit: null, calculatedUnitCost: null, purchaseCost: null })),
    showFinancials: financials.show,
    financialVisibilityNote: financials.reason,
    // 15H.4B: one requestId per rendered form — double-clicks and network
    // retries of the same form resolve to the SAME manual job (server key:
    // shop + requestId). A successful creation revalidates the loader and
    // mints a fresh id for the next job.
    manualRequestId: crypto.randomUUID(),
    manualFamilies: MANUAL_JOB_FAMILIES,
    manualFinishes: MANUAL_JOB_FINISHES,
    linkTargets,
  });
}

export async function action({ request }: { request: Request }) {
  const auth = await authenticate.admin(request);
  const { session } = auth;
  const shop = session.shop;
  const formData = await request.formData();
  const intent = String(formData.get("intent") || "");

  // 2026-11-11: cost finalization, cost reopen, print-log cost writeback and
  // stock-value adjustment are owner cost controls (same rule as the loader).
  if (["saveFinalCosts", "reopenJobCost", "pullPrintLogActuals", "adjustInventory"].includes(intent)) {
    const financials = productionFinancialVisibility(auth);
    if (!financials.show) return Response.json({ ok: false, message: `Owner only. ${financials.owner.reason}` }, { status: 403 });
  }
  // 2026-11-11 owner role matrix (staff-roles.server.ts): production-record actions
  // need an assigned role with that permission; owners hold every permission.
  const PRODUCTION_PERMISSION: Record<string, StaffPermission> = { qcItem: "recordQc", reprintItem: "recordReprint", recordShipment: "recordShipment", recordPickup: "recordShipment" };
  const staffAccess = resolveStaffAccess(auth);
  if (PRODUCTION_PERMISSION[intent] && !staffAccess.can(PRODUCTION_PERMISSION[intent])) return permissionDeniedResponse(staffAccess, PRODUCTION_PERMISSION[intent]);
  // OWNER DECISION 2026-11-14 (production-role-access.ts): material use and its
  // stock deduction / restore, manual job creation, scheduling edits, revisions,
  // reopen-for-reprint, intake linking and file removal need a listed production
  // role. Refused here — before any read or write — for Sales, unassigned
  // accounts and any role not listed for that action.
  // SERVER HARDENING 2026-11-14: the same table now also covers status moves
  // (incl. Complete job), checklist, notes, file links, proof link / proof sent,
  // work-order printed, file roles, ticket backfill and create-from-quote; any
  // intent it does not list needs a production floor role (fail closed).
  if (!roleMayRunProductionIntent(staffAccess.role, intent)) return Response.json({ ok: false, message: `${PRODUCTION_ROLE_DENIED} ${staffAccess.reason}` }, { status: 403 });
  // 2026-11-15: this app uses offline Shopify sessions, which carry no person, so the
  // session-based actor fell back to "shop-admin:… (offline session)" on every record.
  // The verified Shopify staff user (session token) is recorded instead when that happens.
  const verifiedActor = (fromSession: string) => (/\(offline session\)$/.test(fromSession) ? staffAccess.actor : fromSession);

  // 15H.4C: link an UNLINKED intake shell job onto the real commercial job.
  // Exact owner selection + confirmation; the service validates both sides,
  // repoints intake identity, audits both jobs, and tombstones the shell.
  if (intent === "linkJobToTarget") {
    if (String(formData.get("confirmLink") || "") !== "yes") {
      return Response.json({ ok: false, message: "Check the confirmation box before linking." });
    }
    const [targetJobId, targetItemId] = String(formData.get("linkTarget") || "").split("|");
    try {
      const result = await linkIntakeJobToTarget(db, {
        shop,
        sourceJobId: String(formData.get("sourceJobId") || ""),
        targetJobId: targetJobId || "",
        targetItemId: targetItemId || null,
        actor: verifiedActor(resolveActorFromSession(session, shop)),
        reason: String(formData.get("linkReason") || ""),
      });
      return Response.json({ ok: result.ok, message: result.message });
    } catch (error: any) {
      return Response.json({ ok: false, message: error?.message || "Could not link the job." });
    }
  }

  // 15H.4B: manual / walk-in / internal job — a real permanent GSO ticket
  // with no Shopify order, quote, or payment. Admin session only; shop from
  // the session; validation + canonical machine resolution in the service.
  if (intent === "createManualJob") {
    try {
      const actor = verifiedActor(resolveActorFromSession(session, shop));
      // 2026-11-19 (order-to-production O3): more items on the same job, one per line.
      const firstItem = {
        quantity: Number(formData.get("quantity") || 0),
        family: String(formData.get("family") || "default"),
        finish: String(formData.get("finish") || "CMYK"),
        printer: (staffAccess.can("selectPrinter") ? String(formData.get("printer") || "auto") : "auto") as any,
        size: String(formData.get("size") || ""),
      };
      const moreItems = parseAdditionalManualItems(String(formData.get("moreItems") || ""), firstItem);
      if (!moreItems.ok) return Response.json({ ok: false, message: moreItems.reason });
      const result = await createProductionJobFromSource(db, {
        shop,
        actor,
        source: {
          type: "manual_admin",
          authorizedBy: actor,
          requestId: String(formData.get("requestId") || ""),
          payload: {
            customerName: String(formData.get("customerName") || ""),
            email: String(formData.get("email") || ""),
            phone: String(formData.get("phone") || ""),
            notes: String(formData.get("notes") || ""),
            reference: String(formData.get("reference") || ""),
            dueDate: String(formData.get("dueDate") || ""),
            items: [{
              productTitle: String(formData.get("itemTitle") || ""),
              quantity: Number(formData.get("quantity") || 0),
              family: String(formData.get("family") || "default"),
              finish: String(formData.get("finish") || "CMYK"),
              // 2026-11-11: a manual compatible-printer choice is limited to owners and
              // authorized print operators (selectPrinter); everyone else gets AUTO —
              // a forged "printer" field from anyone else is ignored on the server.
              printer: (staffAccess.can("selectPrinter") ? String(formData.get("printer") || "auto") : "auto") as any,
              sku: String(formData.get("sku") || ""),
              size: String(formData.get("size") || ""),
              notes: String(formData.get("itemNotes") || ""),
            }, ...moreItems.items],
          },
        },
      });
      const item = result.job?.items?.[0];
      return Response.json({
        ok: true,
        message: result.created
          ? `Manual job ${result.job.jobTicket} created.`
          : `Already created as ${result.job.jobTicket} (same request).`,
        manualJob: {
          jobId: result.job.id, // 2026-11-20: so the New Job page can open the job it just created
          jobTicket: result.job.jobTicket,
          itemTicket: item?.itemTicket || null,
          suggestedFileName: item?.suggestedFileName || null,
          machine: item?.machineSummary || null,
          itemCount: result.job?.items?.length || 1,
          itemTickets: (result.job?.items || []).map((row: any) => `${row.itemTicket} — ${row.productTitle} × ${row.quantity}`),
        },
      });
    } catch (error: any) {
      return Response.json({ ok: false, message: error?.message || "Could not create the manual job." });
    }
  }

  if (intent === "createFromQuote") {
    const quoteId = String(formData.get("quoteId") || "");
    try {
      const result = await createProductionJobFromQuote(shop, quoteId);
      return Response.json({ ok: true, message: result.created ? "Production job created." : "Production job already exists.", jobId: result.job.id });
    } catch (error: any) {
      return Response.json({ ok: false, message: error?.message || "Could not create production job." });
    }
  }

  if (intent === "backfillTickets") {
    const jobs = await db.productionJob.findMany({
      where: { shop, active: true },
      orderBy: { createdAt: "asc" },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });

    let updatedJobs = 0;
    let updatedItems = 0;

    for (const job of jobs) {
      let jobTicket = job.jobTicket;
      if (!jobTicket) {
        // 15H.1: central allocator inside a transaction, with the standard
        // ticket-P2002 retry — the DB unique index is the final authority.
        jobTicket = await runWithTicketRetry(() =>
          db.$transaction(async (tx: any) => {
            const ticket = await allocateJobTicket(tx, shop, new Date(job.createdAt || Date.now()));
            await tx.productionJob.update({
              where: { id: job.id },
              data: {
                jobTicket: ticket,
                assetInboxKey: job.assetInboxKey || ticket,
              },
            });
            return ticket;
          }),
        );
        await createEvent(shop, job.id, "job_ticket_backfilled", `Job ticket assigned: ${jobTicket}.`);
        updatedJobs += 1;
      }

      for (let index = 0; index < (job.items || []).length; index += 1) {
        const item = job.items[index];
        if (!item.itemTicket || !item.ripJobName || !item.suggestedFileName) {
          const itemTicket = itemTicketFor(jobTicket, index);
          await db.productionJobItem.update({
            where: { id: item.id },
            data: {
              itemTicket,
              ripJobName: item.ripJobName || itemTicket,
              suggestedFileName: item.suggestedFileName || suggestedFileNameForItem(jobTicket, item, index),
            },
          });
          updatedItems += 1;
        }
      }
    }

    return Response.json({ ok: true, message: `Backfilled ${updatedJobs} job ticket(s) and ${updatedItems} item ticket(s).` });
  }

  if (intent === "changeStatus") {
    const jobId = String(formData.get("jobId") || "");
    const status = String(formData.get("status") || "");
    // Hardening (2026-10-04): only the canonical staff vocabulary is accepted.
    // Arbitrary strings are rejected. This manual move records a status_change
    // event ONLY — it never manufactures art-approval, QC or shipping evidence
    // (the agent fact loader reads proof_approved/qc_result/shipped events and
    // proof fields, never a bare status), and no agent/runtime code calls it.
    if (!isStaffProductionStatus(status)) return Response.json({ ok: false, message: `Invalid production status "${status}".` }, { status: 400 });
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
    if (!job) return Response.json({ ok: false, message: "Job not found." }, { status: 404 });
    // 2026-11-12: a replayed / double-submitted move to the CURRENT status is a no-op
    // (no second event, no completedAt rewrite).
    if (status === job.status) return Response.json({ ok: true, message: `Job is already ${labelForStatus(status)}.` });
    // OWNER DECISION 2026-11-11: Completed only after Shipped / Picked Up; those
    // two are set only through the shipment / pickup record.
    const fulfillment = statusChangeFulfillmentVerdict(job.status, status);
    if (!fulfillment.ok) return Response.json({ ok: false, message: fulfillment.message }, { status: 400 });
    // OWNER DECISION 2026-10-07: QC PASS REQUIRED BEFORE COMPLETION (existing
    // QC events only; no schema; already-completed jobs are never touched).
    if (completionGuardApplies(job.status, status)) {
      const [items, events] = await Promise.all([
        db.productionJobItem.findMany({ where: { shop, jobId }, select: { id: true, itemTicket: true, productTitle: true } }),
        db.productionJobEvent.findMany({ where: { shop, jobId, eventType: { in: ["qc_result", "production_run_qc_passed", "production_run_qc_hold", "production_run_qc_failed"] } }, orderBy: { createdAt: "asc" }, select: { eventType: true, message: true, oldValue: true, newValue: true, createdAt: true } }),
      ]);
      const verdict = evaluateQcForCompletion(items, events);
      if (!verdict.ok) return Response.json({ ok: false, message: verdict.message }, { status: 400 });
    }

    // 2026-11-12 (migration 20261112090000): cancelling RELEASES the job's active
    // inventory reservations in the same transaction (exactly once — only rows
    // still "reserved" change; consumed stock is never released).
    const { released } = await db.$transaction(async (tx: any) => {
      await tx.productionJob.update({
        where: { id: jobId },
        data: {
          status,
          completedAt: status === "completed" ? new Date() : job.completedAt,
        },
      });
      return status === "cancelled" ? releaseJobReservations(tx, { shop, jobId }) : { released: 0 };
    });
    await createEvent(shop, jobId, "status_change", `Status changed from ${labelForStatus(job.status)} to ${labelForStatus(status)}.${released ? ` ${released} inventory reservation(s) released.` : ""}`, {
      oldValue: job.status,
      newValue: status,
    });
    return Response.json({ ok: true, message: released ? `Status updated. ${released} inventory reservation(s) released.` : "Status updated." });
  }

  // OWNER DECISION 2026-11-11: shipment / pickup records. QC PASS is required
  // first; the job moves to Shipped / Picked Up (Completed is a later, separate
  // step). Details live in the ProductionJob ship* / pickedUp* columns plus a
  // ProductionJobEvent audit row. Shipping
  // cost is exactly what was entered — never invented.
  // 2026-11-19: "packed and waiting". Sets only the internal fulfilment state — the job
  // status, the shipment / pickup record and Shopify are untouched. QC PASS on every
  // item is required, exactly as for shipping. Marking twice changes nothing.
  if (intent === "markFulfillmentReady") {
    const jobId = String(formData.get("jobId") || "");
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
    if (!job) return Response.json({ ok: false, message: "Job not found." }, { status: 404 });
    const verdict = readyMarkVerdict(job as any, formData.get("kind"));
    if (!verdict.ok) return Response.json({ ok: false, message: verdict.message }, { status: 400 });
    if (verdict.unchanged) return Response.json({ ok: true, message: `Already marked ${FULFILLMENT_STATE_LABEL[verdict.state].toLowerCase()}.` });
    const [qcItems, qcEvents] = await Promise.all([
      db.productionJobItem.findMany({ where: { shop, jobId }, select: { id: true, itemTicket: true, productTitle: true } }),
      db.productionJobEvent.findMany({ where: { shop, jobId, eventType: { in: ["qc_result", "production_run_qc_passed", "production_run_qc_hold", "production_run_qc_failed"] } }, orderBy: { createdAt: "asc" }, select: { eventType: true, message: true, oldValue: true, newValue: true, createdAt: true } }),
    ]);
    const qcVerdict = evaluateQcForCompletion(qcItems, qcEvents as any);
    if (!qcVerdict.ok) return Response.json({ ok: false, message: qcVerdict.message }, { status: 400 });
    const marked = await db.productionJob.updateMany({ where: { shop, id: jobId, status: job.status }, data: { fulfillmentState: verdict.state, fulfillmentReadyAt: new Date(), fulfillmentReadyBy: staffAccess.actor || null } });
    if (!marked.count) return Response.json({ ok: false, message: "This job changed while it was being marked. Refresh and try again." }, { status: 409 });
    await db.productionJobEvent.create({ data: { shop, jobId, eventType: "fulfillment_ready", message: `${FULFILLMENT_STATE_LABEL[verdict.state]}.`, oldValue: (job as any).fulfillmentState || null, newValue: verdict.state, createdBy: staffAccess.actor || null } });
    return Response.json({ ok: true, message: `Marked ${FULFILLMENT_STATE_LABEL[verdict.state].toLowerCase()}.` });
  }

  if (intent === "recordShipment" || intent === "recordPickup") {
    const jobId = String(formData.get("jobId") || "");
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
    if (!job) return Response.json({ ok: false, message: "Job not found." }, { status: 404 });
    if (["cancelled", "shipped", "picked_up"].includes(String(job.status))) {
      // 2026-11-14: a replayed shipment names the shipment that is already saved (nothing is overwritten)
      const saved = intent === "recordShipment" ? savedShipmentForJob(job) : null;
      const savedPickup = intent === "recordPickup" ? savedPickupForJob(job) : null;
      return Response.json({ ok: false, message: `This job is already ${labelForStatus(job.status)}.${saved ? ` ${SHIPMENT_ALREADY_RECORDED}: ${saved.carrier}${saved.trackingNumber ? `, tracking ${saved.trackingNumber}` : ""}, ${saved.packageCount ?? "?"} package(s), ship date ${formatShipDate(saved.shipDate)}.` : ""}${savedPickup ? ` ${PICKUP_ALREADY_RECORDED}: picked up ${savedPickup.pickedUpAt}${savedPickup.pickedUpBy ? ` by ${savedPickup.pickedUpBy}` : ""}.` : ""}` }, { status: 400 });
    }
    const target = intent === "recordShipment" ? "shipped" : "picked_up";
    if (fulfillmentQcGuardApplies(job.status, target)) {
      const [items, events] = await Promise.all([
        db.productionJobItem.findMany({ where: { shop, jobId }, select: { id: true, itemTicket: true, productTitle: true } }),
        db.productionJobEvent.findMany({ where: { shop, jobId, eventType: { in: ["qc_result", "production_run_qc_passed", "production_run_qc_hold", "production_run_qc_failed"] } }, orderBy: { createdAt: "asc" }, select: { eventType: true, message: true, oldValue: true, newValue: true, createdAt: true } }),
      ]);
      const verdict = evaluateQcForCompletion(items, events);
      if (!verdict.ok) return Response.json({ ok: false, message: verdict.message }, { status: 400 });
    }
    const actor = staffAccess.actor;
    // 2026-11-19: Shopify is NOT updated from here (the app holds no fulfilment scope). The decision and
    // its reason are stored on the job so nobody assumes the Shopify order was marked fulfilled.
    const shopifySync = fulfillmentSyncDecision(job as any, { env: process.env, grantedScopes: (auth.session as any)?.scope || null, adapterInstalled: false });
    const shopifySyncNote = fulfillmentSyncNote(shopifySync.status, shopifySync.reason);
    if (intent === "recordShipment") {
      const parsed = parseShipmentInput({ carrier: formData.get("carrier"), trackingNumber: formData.get("trackingNumber"), packageCount: formData.get("packageCount"), shipDate: formData.get("shipDate"), actualShippingCost: formData.get("actualShippingCost") });
      if (!parsed.ok) return Response.json({ ok: false, message: parsed.errors.join(" ") }, { status: 400 });
      const record = parsed.record;
      // 2026-11-12: structured shipment columns (migration 20261112090000). The
      // update is conditional on the status we just read, so a replayed / double
      // submission matches no row and records nothing twice.
      // 2026-11-14 LIVE QA: status + ship* columns + the shipped / tracking
      // audit events are ONE transaction — all saved or none.
      const shippedNow = await db.$transaction(async (tx: any) => {
        const shippedRows = await tx.productionJob.updateMany({
          where: { shop, id: jobId, status: job.status },
          // the entered cost fills actualShippingCost only while job costs are still open
          data: {
            status: "shipped",
            shippedAt: new Date(`${record.shipDate}T12:00:00Z`),
            shipCarrier: record.carrier,
            shipTrackingNumber: record.trackingNumber,
            shipPackageCount: record.packageCount,
            fulfillmentState: "shipped",
            fulfillmentSyncStatus: shopifySync.status,
            fulfillmentSyncError: shopifySync.reason,
            ...(record.actualShippingCost != null && !job.actualCostFinalized ? { actualShippingCost: record.actualShippingCost } : {}),
          },
        });
        if (!shippedRows.count) return false;
        await tx.productionJobEvent.create({ data: { shop, jobId, eventType: "shipped", message: shipmentSummary(record), oldValue: job.status, newValue: JSON.stringify(record), createdBy: actor || null } });
        if (record.trackingNumber) await tx.productionJobEvent.create({ data: { shop, jobId, eventType: "tracking_added", message: `Tracking ${record.trackingNumber} (${record.carrier}).`, oldValue: null, newValue: record.trackingNumber, createdBy: actor || null } });
        return true;
      });
      if (!shippedNow) return Response.json({ ok: false, message: `${SHIPMENT_ALREADY_RECORDED} — this job changed while the shipment was being saved. Refresh to see the saved shipment.` }, { status: 409 });
      return Response.json({ ok: true, message: `Shipment recorded. ${shipmentSummary(record)} Mark the job Completed when done.${shopifySyncNote ? ` ${shopifySyncNote}` : ""}` });
    }
    const parsed = parsePickupInput({ pickedUpAt: formData.get("pickedUpAt"), pickedUpBy: formData.get("pickedUpBy"), note: formData.get("pickupNote") });
    if (!parsed.ok) return Response.json({ ok: false, message: parsed.errors.join(" ") }, { status: 400 });
    // 2026-11-14 LIVE QA: status + pickedUp* columns + the picked_up audit event
    // (which carries the note — there is no note column) are ONE transaction.
    // The update is conditional on the status read, so a replay records nothing.
    const pickedUpNow = await db.$transaction(async (tx: any) => {
      const pickupRows = await tx.productionJob.updateMany({
        where: { shop, id: jobId, status: job.status },
        data: { status: "picked_up", pickedUpAt: new Date(parsed.record.pickedUpAt), pickedUpBy: parsed.record.pickedUpBy, fulfillmentState: "picked_up", fulfillmentSyncStatus: shopifySync.status, fulfillmentSyncError: shopifySync.reason },
      });
      if (!pickupRows.count) return false;
      await tx.productionJobEvent.create({ data: { shop, jobId, eventType: "picked_up", message: `Picked up ${parsed.record.pickedUpAt}${parsed.record.pickedUpBy ? ` by ${parsed.record.pickedUpBy}` : ""}.`, oldValue: job.status, newValue: JSON.stringify(parsed.record), createdBy: actor || null } });
      return true;
    });
    if (!pickedUpNow) return Response.json({ ok: false, message: `${PICKUP_ALREADY_RECORDED} — this job changed while the pickup was being saved. Refresh to see the saved pickup.` }, { status: 409 });
    return Response.json({ ok: true, message: `Pickup recorded. Mark the job Completed when done.${shopifySyncNote ? ` ${shopifySyncNote}` : ""}` });
  }

  if (intent === "updateJob") {
    const jobId = String(formData.get("jobId") || "");
    const dueDate = String(formData.get("dueDate") || "");
    await db.productionJob.updateMany({
      where: { shop, id: jobId },
      data: {
        priority: String(formData.get("priority") || "normal"),
        assignedTo: String(formData.get("assignedTo") || "") || null,
        dueDate: dueDate ? new Date(`${dueDate}T12:00:00`) : null,
        internalNotes: String(formData.get("internalNotes") || "") || null,
        customerNotes: String(formData.get("customerNotes") || "") || null,
        artworkUrl: String(formData.get("artworkUrl") || "") || null,
        proofUrl: String(formData.get("proofUrl") || "") || null,
        printFileUrl: String(formData.get("printFileUrl") || "") || null,
        productImageUrl: String(formData.get("productImageUrl") || "") || null,
        assetFolderUrl: String(formData.get("assetFolderUrl") || "") || null,
        sourceFolderUrl: String(formData.get("sourceFolderUrl") || "") || null,
        assetInboxKey: String(formData.get("assetInboxKey") || "") || null,
      },
    });
    await createEvent(shop, jobId, "job_updated", "Production job details updated.");
    return Response.json({ ok: true, message: "Job updated." });
  }

  // 2026-11-19: a hand-added file is attached to an item only when that is
  // certain: the item chosen on the form (and it belongs to this job) or the
  // only item of a single-item job. Otherwise it stays a job-level file.
  const fileItemIdFor = async (jobId: string, wanted: string): Promise<string | null> => {
    const items: any[] = (await db.productionJobItem.findMany({ where: { shop, jobId }, select: { id: true } })) || [];
    if (wanted) return items.some((item) => item.id === wanted) ? wanted : null;
    return items.length === 1 ? items[0].id : null;
  };

  if (intent === "addFile") {
    const jobId = String(formData.get("jobId") || "");
    const fileUrl = String(formData.get("fileUrl") || "").trim();
    if (!fileUrl) return Response.json({ ok: false, message: "File URL is required." }, { status: 400 });
    const fileName = String(formData.get("fileName") || "") || fileUrl.split("/").pop() || "Production file";
    const fileType = String(formData.get("fileType") || "artwork");
    const assetRole = String(formData.get("assetRole") || roleFromFileType(fileType));
    const assetSource = String(formData.get("assetSource") || "manual");
    const sourceRef = String(formData.get("sourceRef") || "") || null;
    const matchedBy = String(formData.get("matchedBy") || "manual_asset_intake") || null;
    const fileNotes = String(formData.get("fileNotes") || "") || null;
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
    // SECURITY 2026-11-18: the lookup result was never checked — a file row could be attached to a job id
    // that is not this shop's (and would then show on that job and its customer proof page).
    if (!job) return Response.json({ ok: false, message: "Production job not found." }, { status: 404 });

    await db.productionJobFile.create({
      data: {
        shop,
        jobId,
        fileName,
        fileType,
        fileUrl,
        assetRole,
        assetSource,
        sourceRef,
        matchedBy,
        jobTicket: job?.jobTicket || null,
        originalFileName: fileName,
        productionJobItemId: await fileItemIdFor(jobId, String(formData.get("fileItemId") || "")),
        notes: fileNotes ? `${fileNotes}
Asset role: ${assetRole}
Source: ${sourceLabel(assetSource)}${sourceRef ? `
Source ref: ${sourceRef}` : ""}` : `Asset role: ${assetRole}
Source: ${sourceLabel(assetSource)}${sourceRef ? `
Source ref: ${sourceRef}` : ""}`,
      },
    });

    const roleUpdate = jobAssetUpdateForRole(assetRole, fileUrl);
    if (Object.keys(roleUpdate).length) {
      await db.productionJob.updateMany({ where: { shop, id: jobId }, data: roleUpdate });
      await createEvent(shop, jobId, "asset_role_set", `${fileName} set as ${assetRoleLabel(assetRole)}.`);
    }

    await createEvent(shop, jobId, "file_added", `${fileType} file added from ${sourceLabel(assetSource)}: ${fileName}.`);
    return Response.json({ ok: true, message: "File added." });
  }

  if (intent === "setFileRole") {
    const jobId = String(formData.get("jobId") || "");
    const fileId = String(formData.get("fileId") || "");
    const assetRole = String(formData.get("assetRole") || "reference");
    const file = await db.productionJobFile.findFirst({ where: { shop, id: fileId, jobId } });
    if (!file) return Response.json({ ok: false, message: "File not found." }, { status: 404 });

    const roleUpdate = jobAssetUpdateForRole(assetRole, file.fileUrl);
    await db.productionJobFile.update({ where: { id: file.id }, data: { assetRole } });
    if (Object.keys(roleUpdate).length) {
      await db.productionJob.updateMany({ where: { shop, id: jobId }, data: roleUpdate });
      await createEvent(shop, jobId, "asset_role_set", `${file.fileName} set as ${assetRoleLabel(assetRole)}.`);
    }
    return Response.json({ ok: true, message: `${file.fileName} set as ${assetRoleLabel(assetRole)}.` });
  }

  if (intent === "deleteFile") {
    const jobId = String(formData.get("jobId") || "");
    const fileId = String(formData.get("fileId") || "");
    const file = await db.productionJobFile.findFirst({ where: { shop, id: fileId, jobId } });
    if (!file) return Response.json({ ok: false, message: "File not found." }, { status: 404 });
    await db.productionJobFile.delete({ where: { id: file.id } });
    await createEvent(shop, jobId, "file_deleted", `${file.fileType} file removed: ${file.fileName}.`);
    return Response.json({ ok: true, message: "File removed." });
  }

  if (intent === "toggleChecklist") {
    const checklistId = String(formData.get("checklistId") || "");
    const jobId = String(formData.get("jobId") || "");
    const completed = String(formData.get("completed") || "false") === "true";
    const checklistActor = verifiedActor(resolveActorFromSession(session, shop));
    await db.productionChecklistItem.updateMany({
      where: { shop, id: checklistId, jobId },
      data: { completed, completedAt: completed ? new Date() : null, completedBy: completed ? checklistActor : null },
    });
    await createEvent(shop, jobId, "checklist_updated", `Checklist item marked ${completed ? "complete" : "incomplete"} by ${checklistActor}.`, { createdBy: checklistActor });
    return Response.json({ ok: true, message: "Checklist updated." });
  }

  if (intent === "addMaterialUsage") {
    const jobId = String(formData.get("jobId") || "");
    const materialId = String(formData.get("materialId") || "");
    const material = materialId ? await db.material.findFirst({ where: { shop, id: materialId } }) : null;
    const materialName = String(formData.get("materialName") || "").trim() || material?.name || "Manual material";
    const materialType = String(formData.get("materialType") || "") || material?.materialType || "other";
    const unit = String(formData.get("unit") || "") || material?.baseUnit || material?.unit || "sqft";
    const pulledQty = Number(formData.get("pulledQty") || 0);
    const usedQty = Number(formData.get("usedQty") || 0);
    const wasteQty = Number(formData.get("wasteQty") || 0);
    const reprintQty = Number(formData.get("reprintQty") || 0);
    const estimatedQty = Number(formData.get("estimatedQty") || 0);
    // 2026-11-11: only an owner may type a cost; staff usage is costed from the material record.
    const ownerCosts = productionFinancialVisibility(auth).show;
    const costPerUnit = Number((ownerCosts && formData.get("costPerUnit")) || material?.calculatedUnitCost || material?.costPerUnit || 0);
    const billableQty = usedQty || pulledQty || estimatedQty || 0;
    const totalCost = Number((ownerCosts && formData.get("totalCost")) || 0) || (billableQty + wasteQty + reprintQty) * costPerUnit;

    // 2026-11-15 replay guard: the same material + quantities posted again for the same job
    // within a few seconds is a double-click / network retry, not a second use. It is NOT
    // recorded again, so stock is never deducted twice for one entry.
    const replayOf = await db.productionMaterialUsage.findFirst({
      where: { shop, jobId, materialId: material?.id || null, materialName, unit, usedQty, pulledQty, wasteQty, reprintQty, createdAt: { gte: new Date(Date.now() - MATERIAL_USAGE_REPLAY_WINDOW_MS) } },
      orderBy: { createdAt: "desc" },
    });
    if (isMaterialUsageReplay(replayOf, { jobId, materialId: material?.id || null, materialName, unit, usedQty, pulledQty, wasteQty, reprintQty })) {
      return Response.json({ ok: true, message: "This material use was already recorded a moment ago — it was not added a second time." });
    }

    const usage = await db.productionMaterialUsage.create({
      data: {
        shop,
        jobId,
        materialId: material?.id || null,
        materialName,
        materialType,
        unit,
        estimatedQty,
        pulledQty,
        usedQty,
        wasteQty,
        reprintQty,
        costPerUnit,
        totalCost,
        source: manualUsageSource(formData.get("source")),
        notes: String(formData.get("materialNotes") || "") || null,
      },
    });

    const shouldDeductInventory = String(formData.get("deductInventory") || "") === "on";
    const deductionQty = Number(formData.get("deductQty") || 0) || pulledQty || (usedQty + wasteQty + reprintQty) || usedQty || 0;

    let deductionMessage = "";
    if (material && shouldDeductInventory && deductionQty > 0) {
      // 2026-11-11: one atomic, never-negative deduction + movement + usage stamp.
      const deducted = await db.$transaction(async (tx: any) => {
        const moved = await applyStockMovement(tx, {
          shop, materialId: material.id, delta: -deductionQty, movementType: "production_deduction", unit, costPerUnit,
          source: "production", reference: `Job ${jobId}`, notes: `Deducted from stock when material usage was logged for ${materialName}.`,
          jobId, materialUsageId: usage.id,
        });
        if (moved.ok) await tx.productionMaterialUsage.update({ where: { id: usage.id }, data: { stockDeductedQty: deductionQty, stockDeductedAt: new Date() } });
        return moved;
      });
      if (deducted.ok) {
        await createEvent(shop, jobId, "inventory_deducted", `${deductionQty} ${unit} deducted from ${materialName}. Stock ${deducted.beforeQty.toFixed(2)} → ${deducted.afterQty.toFixed(2)}.`);
        deductionMessage = " and inventory deducted";
      } else {
        deductionMessage = `; inventory NOT deducted — ${deducted.message}`;
      }
    }

    await createEvent(shop, jobId, "material_usage_added", `${materialName} added. Used ${usedQty || pulledQty || estimatedQty} ${unit}. Cost $${money(totalCost)}.`);
    return Response.json({ ok: true, message: `Material usage added${deductionMessage}.` });
  }

  if (intent === "deleteMaterialUsage") {
    const jobId = String(formData.get("jobId") || "");
    const usageId = String(formData.get("usageId") || "");
    const usage = await db.productionMaterialUsage.findFirst({ where: { shop, id: usageId, jobId } });
    if (usage) {
      // 2026-11-11: reversals + usage delete in ONE transaction. The delete is
      // conditional, so a replayed request restores nothing a second time.
      const restored = await db.$transaction(async (tx: any) => {
        const removed = await tx.productionMaterialUsage.deleteMany({ where: { shop, id: usage.id, jobId } });
        if (!removed.count) return [] as string[];
        const notes: string[] = [];
        const movements = await tx.materialInventoryMovement.findMany({ where: { shop, materialUsageId: usage.id } });
        const alreadyReversed = new Set(movements.filter((m: any) => m.movementType === "reversal").map((m: any) => String(m.reference || "")));
        for (const movement of movements) {
          if (Number(movement.quantity || 0) >= 0 || alreadyReversed.has(`Reversal for ${movement.id}`)) continue;
          const restoreQty = Math.abs(Number(movement.quantity || 0));
          const moved = await applyStockMovement(tx, {
            shop, materialId: movement.materialId, delta: restoreQty, movementType: "reversal", unit: movement.unit || "each", costPerUnit: Number(movement.costPerUnit || 0),
            source: "production", reference: `Reversal for ${movement.id}`, notes: "Restored stock because material usage was removed.", jobId, materialUsageId: null,
          });
          if (moved.ok) notes.push(`${restoreQty} ${movement.unit} restored to ${usage.materialName}. Stock ${moved.beforeQty.toFixed(2)} → ${moved.afterQty.toFixed(2)}.`);
        }
        return notes;
      });
      for (const note of restored) await createEvent(shop, jobId, "inventory_restored", note);
      await createEvent(shop, jobId, "material_usage_deleted", `${usage.materialName} material usage removed.`);
    }
    return Response.json({ ok: true, message: "Material usage removed." });
  }

  if (intent === "adjustInventory") {
    const materialId = String(formData.get("materialId") || "");
    const jobId = String(formData.get("jobId") || "");
    const quantity = Number(formData.get("adjustQty") || 0);
    const notes = String(formData.get("adjustNotes") || "") || null;
    const material = await db.material.findFirst({ where: { shop, id: materialId } });
    if (!material || !quantity) return Response.json({ ok: false, message: "Choose a material and enter adjustment qty." }, { status: 400 });
    const unit = material.baseUnit || material.unit || "each";
    const costPerUnit = Number(material.calculatedUnitCost || material.costPerUnit || 0);
    // 2026-11-22 replay guard (same rule as material use): the same material, quantity, job
    // and note posted again within a few seconds is a double-click / network retry — stock
    // is not adjusted a second time.
    const adjustReplay = await db.materialInventoryMovement.findFirst({
      where: { shop, materialId: material.id, movementType: "adjustment", source: "manual", quantity, jobId: jobId || null, notes, createdAt: { gte: new Date(Date.now() - MATERIAL_USAGE_REPLAY_WINDOW_MS) } },
      orderBy: { createdAt: "desc" },
    });
    if (adjustReplay) return Response.json({ ok: true, message: "This adjustment was already recorded a moment ago — stock was not adjusted a second time." });
    // 2026-11-11: atomic adjustment; a downward adjustment never takes stock below zero.
    const moved = await db.$transaction((tx: any) => applyStockMovement(tx, {
      shop, materialId: material.id, delta: quantity, movementType: "adjustment", unit, costPerUnit, source: "manual", reference: jobId || null, notes, jobId: jobId || null,
    }));
    if (!moved.ok) return Response.json({ ok: false, message: moved.message }, { status: 400 });
    if (jobId) await createEvent(shop, jobId, "inventory_adjusted", `${material.name} adjusted by ${quantity} ${unit}. Stock ${moved.beforeQty.toFixed(2)} → ${moved.afterQty.toFixed(2)}.`);
    return Response.json({ ok: true, message: "Inventory adjusted." });
  }

  if (intent === "addNote") {
    const jobId = String(formData.get("jobId") || "");
    const note = String(formData.get("note") || "").trim();
    if (!note) return Response.json({ ok: false, message: "Note cannot be empty." }, { status: 400 });
    await createEvent(shop, jobId, "note", note);
    return Response.json({ ok: true, message: "Note added." });
  }

  if (intent === "createProofPortal") {
    const jobId = String(formData.get("jobId") || "");
    const token = await ensureProofApprovalToken(shop, jobId);
    return Response.json({ ok: true, message: "Customer proof link created.", token });
  }

  if (intent === "markProofSent") {
    const jobId = String(formData.get("jobId") || "");
    const token = await ensureProofApprovalToken(shop, jobId);
    await db.productionJob.updateMany({
      where: { shop, id: jobId },
      data: { proofStatus: "sent", proofSentAt: new Date(), status: "proof_sent" },
    });
    await createEvent(shop, jobId, "proof_sent", "Customer proof link marked sent.");
    return Response.json({ ok: true, message: "Proof marked sent.", token });
  }

  if (intent === "saveFinalCosts") {
    const jobId = String(formData.get("jobId") || "");
    const job = await db.productionJob.findFirst({
      where: { shop, id: jobId },
      include: { items: true, materialUsages: true },
    });
    if (!job) return Response.json({ ok: false, message: "Job not found." }, { status: 404 });

    // 15E.1-G: finalized figures are never silently overwritten.
    if (job.actualCostFinalized) {
      return Response.json({ ok: false, message: `This job's actual cost is FINALIZED (${job.actualCostFinalizedAt ? new Date(job.actualCostFinalizedAt).toLocaleString() : ""} by ${job.actualCostFinalizedBy || "unknown"}). Reopen it first with Reopen Actual Cost — type "${REOPEN_PHRASE}" and a reason. Nothing was changed.` });
    }

    const printLogEntries = await db.printLogEntry.findMany({
      where: { shop, productionJobId: jobId },
      orderBy: { createdAt: "desc" },
    });
    const costMachines = await db.machine.findMany({
      where: { shop, active: true },
      select: { name: true, inkChannels: { select: { inkType: true, inkName: true, enabled: true, costPerMl: true, cartridgeCost: true, cartridgeMl: true } } },
      take: 50,
    });
    const actuals = summarizeActualPrintLogs(job, printLogEntries, buildBrandRates(costMachines), machineRatePerHour());
    const materialSummary = summarizeMaterialUsage(job.materialUsages || []);
    const family = familyFromQuoteItems(job.items || []);
    const revenue = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);

    // 15E.1-M: blank means NOT ENTERED (null), never an authoritative $0.
    const inputs = {
      laborMinutes: numberOrNull(formData.get("actualLaborMinutes")),
      laborRate: numberOrNull(formData.get("actualLaborRate")),
      laborCostOverride: numberOrNull(formData.get("actualLaborCost")),
      laborZeroConfirmed: String(formData.get("laborZeroConfirmed") || "") === "on",
      packingCost: numberOrNull(formData.get("actualPackingCost")),
      shippingCost: family === "dtp-bags" ? null : numberOrNull(formData.get("actualShippingCost")),
      outsourceCost: family === "dtp-bags" ? null : numberOrNull(formData.get("actualOutsourceCost")),
      reprintCost: numberOrNull(formData.get("actualReprintCost")),
      otherCost: numberOrNull(formData.get("actualOtherCost")),
      dtp: family === "dtp-bags" ? {
        invoiceSubtotal: numberOrNull(formData.get("dtpInvoiceSubtotal")),
        additionalCharges: numberOrNull(formData.get("dtpAdditionalCharges")),
        credit: numberOrNull(formData.get("dtpCredit")),
        freight: numberOrNull(formData.get("dtpFreight")),
        invoiceIncludesFreight: String(formData.get("dtpInvoiceIncludesFreight") || "") === "on",
      } : null,
      warningReason: String(formData.get("finalizeReason") || ""),
    };
    const assessment = assessFinalization({
      family,
      alreadyFinalized: false,
      revenue,
      estimate: estimateExpectations(job.items || []),
      sources: {
        printLogRecordedCost: Number(materialSummary.printLogRecordedCost || 0),
        previewPrintCost: Number(actuals?.roughActualPrintCost || 0),
        materialCost: Number(materialSummary.materialCost || 0),
        materialRowCount: (job.materialUsages || []).filter((usage: any) => String(usage.source || "") !== PRINT_LOG_USAGE_SOURCE).length,
        deductedQty: Number(materialSummary.deductedQty || 0),
        usedQty: Number(materialSummary.usedQty || 0),
        wasteQty: Number(materialSummary.wasteQty || 0),
        reprintQty: Number(materialSummary.reprintQty || 0),
        pulledQty: Number(materialSummary.pulledQty || 0),
      },
      inputs,
    });

    const wantsFinalize = String(formData.get("actualCostFinalized") || "false") === "true";
    if (wantsFinalize) {
      if (assessment.status === "BLOCKED") {
        return Response.json({ ok: false, message: `BLOCKED — cannot finalize: ${assessment.blockedReasons.join(" | ")}` });
      }
      if (assessment.requiresReason && inputs.warningReason.trim().length < 5) {
        return Response.json({ ok: false, message: `WARNING — REASON REQUIRED: ${assessment.warningReasons.join(" | ")}. Type a finalization reason (5+ characters) to finalize anyway.` });
      }
    }

    const actor = verifiedActor(resolveActorFromSession(session, shop));
    const actualCostNotes = String(formData.get("actualCostNotes") || "") || null;
    await db.productionJob.update({
      where: { id: jobId },
      data: {
        actualLaborMinutes: inputs.laborMinutes ?? 0,
        actualLaborRate: inputs.laborRate ?? 0,
        actualLaborCost: assessment.components.laborCost,
        actualPackingCost: assessment.components.packingCost,
        actualShippingCost: assessment.components.shippingCost,
        actualOutsourceCost: assessment.components.outsourceCost,
        actualOtherCost: assessment.components.otherCost,
        actualReprintCost: assessment.components.reprintCost,
        actualTotalCost: assessment.totalCost,
        actualFinalProfit: assessment.grossProfit,
        actualFinalMargin: assessment.grossMarginPct,
        actualCostNotes,
        // 2026-11-12 (migration 20261112090000): the quoted true cost comes from the
        // immutable quote-item cost snapshot and is written ONCE; the variance is
        // stored separately and only when an estimate exists (never invented).
        quotedTrueCost: job.quotedTrueCost ?? (assessment.estimatedTotalCost > 0 ? assessment.estimatedTotalCost : null),
        actualVarianceAmount: assessment.estimatedTotalCost > 0 ? assessment.varianceDollars : null,
        actualVariancePct: assessment.variancePct,
        actualCostFinalized: wantsFinalize,
        actualCostFinalizedAt: wantsFinalize ? new Date() : null,
        actualCostFinalizedBy: wantsFinalize ? actor : null,
      },
    });

    if (wantsFinalize) {
      const snapshot = buildActualCostFinalizeSnapshot({ assessment, inputs, actor, finalizedAt: new Date().toISOString(), family });
      await createEvent(shop, jobId, "actual_cost_finalized", `Actual cost FINALIZED by ${actor}. Total: $${assessment.totalCost.toFixed(2)} | Profit: $${assessment.grossProfit.toFixed(2)} | Margin: ${assessment.grossMarginPct.toFixed(1)}% | Variance: $${assessment.varianceDollars.toFixed(2)}${assessment.variancePct != null ? ` (${assessment.variancePct.toFixed(1)}%)` : " (variance % unavailable)"} | Gate: ${assessment.status}${assessment.warningReasons.length ? ` | Warnings: ${assessment.warningReasons.join("; ")} | Reason: ${inputs.warningReason.trim()}` : ""} | SNAPSHOT ${JSON.stringify(snapshot)}`, { createdBy: actor });
      return Response.json({ ok: true, message: `Actual cost finalized (${assessment.status === "WARNING" ? "with warning reason" : "READY"}).` });
    }
    await createEvent(shop, jobId, "actual_cost_updated", `Actual job cost updated by ${actor}. Total: $${assessment.totalCost.toFixed(2)} (gate: ${assessment.status}).`, { createdBy: actor });
    return Response.json({ ok: true, message: `Actual cost updated (gate: ${assessment.status}).` });
  }

  // 15E.1-J: controlled reopen — owner phrase + written reason; the prior
  // final figures are preserved in an immutable audit event before the flags
  // clear (component values themselves stay on the job for review).
  if (intent === "reopenJobCost") {
    const jobId = String(formData.get("jobId") || "");
    const phrase = String(formData.get("reopenPhrase") || "");
    const reason = String(formData.get("reopenReason") || "").trim();
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
    if (!job) return Response.json({ ok: false, message: "Job not found." }, { status: 404 });
    if (!job.actualCostFinalized) return Response.json({ ok: false, message: "This job is not finalized — nothing to reopen." });
    if (phrase !== REOPEN_PHRASE) return Response.json({ ok: false, message: `Type the exact phrase "${REOPEN_PHRASE}" to reopen a finalized job cost. Nothing was changed.` });
    if (reason.length < 5) return Response.json({ ok: false, message: "A written reopen reason (5+ characters) is required. Nothing was changed." });
    const actor = verifiedActor(resolveActorFromSession(session, shop));
    const prior = {
      totalCost: Number(job.actualTotalCost || 0),
      profit: Number(job.actualFinalProfit || 0),
      marginPct: Number(job.actualFinalMargin || 0),
      laborCost: Number(job.actualLaborCost || 0),
      packingCost: Number(job.actualPackingCost || 0),
      shippingCost: Number(job.actualShippingCost || 0),
      outsourceCost: Number(job.actualOutsourceCost || 0),
      reprintCost: Number(job.actualReprintCost || 0),
      otherCost: Number(job.actualOtherCost || 0),
      finalizedAt: job.actualCostFinalizedAt ? new Date(job.actualCostFinalizedAt).toISOString() : null,
      finalizedBy: job.actualCostFinalizedBy || null,
    };
    await createEvent(shop, jobId, "actual_cost_reopened", `Actual cost REOPENED by ${actor}. Reason: ${reason}. PRIOR FINAL ${JSON.stringify(prior)}`, { createdBy: actor });
    await db.productionJob.update({
      where: { id: jobId },
      data: { actualCostFinalized: false, actualCostFinalizedAt: null, actualCostFinalizedBy: null },
    });
    return Response.json({ ok: true, message: "Finalized cost reopened — prior figures preserved in the job history. Edits are allowed again." });
  }
  // 13A.7B: guarded print-log actual-cost writeback. Preview lives on the
  // board (loader-computed); this action RE-COMPUTES server-side, enforces the
  // typed owner phrase, and writes ink + machine-time ProductionMaterialUsage
  // rows (source "print_log") in ONE transaction. Material/media cost is
  // preview-only and never written. Manual rows and manual actual fields are
  // never touched; the job is never auto-finalized.
  if (intent === "pullPrintLogActuals") {
    const jobId = String(formData.get("jobId") || "");
    const confirmPhrase = String(formData.get("confirmPhrase") || "");
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId }, include: { items: true } });
    if (!job) return Response.json({ ok: false, message: "Job not found." }, { status: 404 });
    if (confirmPhrase !== WRITEBACK_PHRASE) {
      return Response.json({ ok: false, message: `Confirmation phrase must be exactly "${WRITEBACK_PHRASE}" (case-sensitive) — nothing was written.` });
    }
    const entries = await db.printLogEntry.findMany({ where: { shop, productionJobId: jobId }, orderBy: { createdAt: "desc" } });
    const writebackMachines = await db.machine.findMany({
      where: { shop, active: true },
      select: { name: true, inkChannels: { select: { inkType: true, inkName: true, enabled: true, costPerMl: true, cartridgeCost: true, cartridgeMl: true } } },
      take: 50,
    });
    const computation = computePrintLogWriteback({
      job: { id: job.id, jobTicket: job.jobTicket, items: job.items || [], actualCostFinalized: Boolean(job.actualCostFinalized) },
      entries: entries as any,
      rates: buildBrandRates(writebackMachines),
      machineRatePerHour: machineRatePerHour(),
    });
    if (!computation.ok) {
      return Response.json({ ok: false, message: `Blocked: ${computation.blockedReason}` });
    }
    await db.$transaction([
      // Replace ONLY rows this feature owns — manual usage, inventory
      // deductions, and every other source survive untouched.
      db.productionMaterialUsage.deleteMany({ where: { shop, jobId, source: PRINT_LOG_USAGE_SOURCE } }),
      ...computation.rows.map((row) =>
        db.productionMaterialUsage.create({
          data: {
            shop,
            jobId,
            materialName: row.materialName,
            materialType: row.materialType,
            unit: row.unit,
            usedQty: row.usedQty,
            costPerUnit: row.costPerUnit,
            totalCost: row.totalCost,
            source: row.source,
            notes: row.notes,
          },
        }),
      ),
      db.productionJobEvent.create({
        data: {
          shop,
          jobId,
          eventType: "print_log_actuals_applied",
          message: `Print-log actuals imported (PARTIAL, not finalized): $${computation.totalCost.toFixed(2)} = ink ${computation.inkCost == null ? "n/a" : `$${computation.inkCost.toFixed(2)}`} + machine ${computation.machineCost == null ? "n/a" : `$${computation.machineCost.toFixed(2)} @ $${computation.machineRatePerHour}/hr`} across ${computation.printRowCount} print row(s)${computation.cutRowsExcluded ? `, ${computation.cutRowsExcluded} cut row(s) excluded` : ""}${computation.duplicatesIgnored ? `, ${computation.duplicatesIgnored} duplicate(s) ignored` : ""}. Material/media stays preview-only.`,
          newValue: computation.totalCost.toFixed(2),
          createdBy: "production-board",
        },
      }),
    ]);
    return Response.json({ ok: true, message: `Applied $${computation.totalCost.toFixed(2)} print-log actuals (ink + machine time, PARTIAL — job not finalized). Re-run any time new logs arrive; reruns replace only these imported rows.` });
  }

  if (intent === "markPrinted") {
    const jobId = String(formData.get("jobId") || "");
    await db.productionJob.updateMany({ where: { shop, id: jobId }, data: { printedAt: new Date() } });
    await createEvent(shop, jobId, "work_order_printed", "Work order marked printed.");
    return Response.json({ ok: true, message: "Work order print event tracked." });
  }

  // ---------- 15H.5: runs / reprints / QC ----------
  // Lifecycle: Routed -> Printed (work order) -> QC (events) -> Completed
  // (status). Attempt = operational re-delivery; Revision = corrected
  // artwork; Reprint = intentional physical re-production. The job and item
  // tickets NEVER change across runs; a reprint never creates a job.

  if (intent === "reprintItem") {
    const jobId = String(formData.get("jobId") || "");
    const itemId = String(formData.get("itemId") || "");
    const reasonCode = String(formData.get("reprintReason") || "");
    // OWNER DECISION 2026-11-11: one of the owner's reprint categories, validated here.
    if (!isReprintReason(reasonCode)) return Response.json({ ok: false, message: `Pick a reprint reason: ${REPRINT_REASONS.map((r) => r.label).join(", ")}.` }, { status: 400 });
    const reason = `${reprintReasonLabel(reasonCode)} [${reasonCode}]`; // label + stable category code in the event / intake record
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId }, include: { items: true } });
    const item = job?.items.find((row: any) => row.id === itemId);
    if (!job || !item) return Response.json({ ok: false, message: "Job/item not found." }, { status: 404 });
    const itemLabel = item.itemTicket || item.productTitle;
    // 2026-11-20 (reprint request identity): the form sends one requestId per rendered form. A POST whose
    // requestId already created a run for THIS item is the same request again (double tap, retry, replay
    // after QC) and gets the same answer: 200, already recorded, nothing written. A later reprint is a new
    // form and carries a new id. No requestId = the earlier behaviour, unchanged.
    const requestIdRaw = String(formData.get("requestId") || "").trim();
    if (requestIdRaw && !isReprintRequestId(requestIdRaw)) return Response.json({ ok: false, message: "This reprint form is out of date — refresh the page and try again. Nothing was changed." }, { status: 400 });
    const requestId = requestIdRaw || null;
    const alreadyRecorded = async () => {
      if (!requestId) return null;
      const events = (await db.productionJobEvent.findMany({ where: { shop, jobId, eventType: "production_reprint_requested", oldValue: { contains: requestId } } })) || [];
      const prior = findReprintRequest(events as any, requestId, item.id);
      if (!prior) return null;
      return Response.json({ ok: true, alreadyRecorded: true, message: `ALREADY RECORDED — this reprint of ${itemLabel} (run ${prior.runLabel || `#${prior.runNumber}`}) was recorded the first time this form was sent. No second run was created; QC and routing were not touched.` });
    };
    const replay = await alreadyRecorded();
    if (replay) return replay;
    // 2026-11-12: a reprint that has not been QC'd yet is not recorded twice
    // (double click / resubmitted form). Record QC on the reprinted piece first.
    if (awaitingQcAfterReprint(item)) {
      return Response.json({ ok: false, message: `A reprint is already recorded for ${itemLabel} (${reprintReasonLabel(String(item.lastReprintReason || ""))}, ${item.lastReprintAt ? new Date(item.lastReprintAt).toLocaleString() : "earlier"}) and is waiting for QC. Record QC on the reprinted piece before requesting another reprint. Nothing was changed.` }, { status: 409 });
    }
    const actor = verifiedActor(resolveActorFromSession(session, shop));
    const note = String(formData.get("reprintNote") || "").slice(0, 200);
    // 2026-11-19 (production runs): the reprint QUANTITY is required and is kept
    // apart from the ordered quantity (500 ordered + 25 reprinted is never 525
    // ordered); kind and charge type are explicit. Nothing here changes the
    // item's quantity or price, and no money is posted anywhere.
    const reprintQty = parseReprintQuantity(formData.get("reprintQty"));
    if (!reprintQty.ok) return Response.json({ ok: false, message: reprintQty.reason }, { status: 400 });
    // 2026-11-20: who pays is never assumed (a missing value is refused), and an unknown kind is refused
    // instead of being recorded as a reprint. A form that sends no kind at all is the plain "reprint" button.
    const runKindRaw = String(formData.get("runKind") || "reprint");
    if (!isRunKind(runKindRaw)) return Response.json({ ok: false, message: "Choose reprint (print again) or remake (redo the piece)." }, { status: 400 });
    const runKind = runKindRaw;
    const chargeRaw = String(formData.get("chargeType") || "");
    if (!isRunChargeType(chargeRaw)) return Response.json({ ok: false, message: "Pick who pays for this reprint: internal, warranty or customer-paid." }, { status: 400 });
    const chargeType = chargeRaw;
    const row = item.itemTicket
      ? await db.printIntake.findFirst({
          where: { shop, authoritativeTicket: item.itemTicket, OR: [{ matchedProductionJobId: jobId }, { generatedProductionJobId: jobId }] },
          orderBy: { updatedAt: "desc" },
        })
      : null;
    // 2026-11-19: EVERY layer file of the item is re-routed (a CMYK + gloss item
    // needs both back at the press), not only the most recent file. The newest
    // row per staff file name is used; all layers share one reprint number.
    const siblingRows: any[] = item.itemTicket
      ? ((await db.printIntake.findMany({
          where: { shop, authoritativeTicket: item.itemTicket, OR: [{ matchedProductionJobId: jobId }, { generatedProductionJobId: jobId }] },
          orderBy: { updatedAt: "desc" },
        })) || [])
      : [];
    const layerRows: any[] = layersToReroute([...(row ? [row] : []), ...siblingRows.filter((sibling: any) => sibling.id !== row?.id)] as any);
    const reprintNumber = layerRows.length ? nextReprintNumber(layerRows as any) : row ? row.reprintNumber + 1 : 1;
    const layerPlans = (layerRows.length ? layerRows : row ? [row] : []).map((layer: any) => {
      const run = { revision: layer.revisionNumber, reprint: reprintNumber, attempt: 1 };
      return { layer, run, name: applyRunSuffix(layer.routedFilename || item.ripJobName || item.itemTicket || "", run) };
    });
    const nextRun = row ? { revision: row.revisionNumber, reprint: reprintNumber, attempt: 1 } : null;
    const runLabel = nextRun ? `${nextRun.revision > 1 ? `R${nextRun.revision}-` : ""}P${nextRun.reprint}-A1` : "P1-A1";
    const nextName = layerPlans.map((plan: any) => plan.name).join(" and ");
    const reprintAt = new Date();
    // 2026-11-12: ONE transaction — the structured reprint record, the CURRENT QC
    // reset (a new QC PASS is required), the intake re-route and the audit
    // events either all persist or none do. Earlier QC / reprint events are
    // never deleted. The item claim is conditional on the lastReprintAt we
    // read, so a concurrent duplicate matches no row and changes nothing.
    const REPRINT_ALREADY_RECORDED = "REPRINT_ALREADY_RECORDED";
    try {
      await db.$transaction(async (tx: any) => {
        const claimed = await tx.productionJobItem.updateMany({
          where: { shop, id: item.id, lastReprintAt: item.lastReprintAt ?? null },
          data: { lastReprintReason: reasonCode, lastReprintBy: actor, lastReprintAt: reprintAt, qcResult: null, qcBy: null, qcAt: null, qcNote: null },
        });
        if (!claimed.count) throw new Error(REPRINT_ALREADY_RECORDED);
        for (const plan of layerPlans) {
          await tx.printIntake.update({
            where: { id: plan.layer.id },
            data: {
              reprintNumber: plan.run.reprint,
              attemptNumber: 1,
              routedFilename: plan.name,
              status: "retry_allowed",
              rawParsedHints: appendIntakeAudit(plan.layer.rawParsedHints, { at: reprintAt.toISOString(), actor, action: "reprint_requested", reason }),
            },
          });
        }
        // The structured run record: run 1 (original) is written the first time
        // it is needed; this reprint / remake is the next run of the SAME item.
        const existingRuns = (await tx.productionRun.findMany({ where: { shop, itemId: item.id } })) || [];
        const planned = planReprintRuns(existingRuns, item, { kind: runKind, quantity: reprintQty.quantity });
        if (planned.original) {
          await tx.productionRun.create({
            data: { shop, jobId, itemId: item.id, runNumber: planned.original.runNumber, kind: "original", quantity: planned.original.quantity, chargeType: "customer_paid", status: planned.original.status, printer: item.machineSummary || null, requestedBy: "system", notes: "Original production of the ordered quantity (recorded when the first reprint was requested).", runLabel: "A1" },
          });
        }
        await tx.productionRun.create({
          data: { shop, jobId, itemId: item.id, runNumber: planned.next.runNumber, kind: runKind, quantity: reprintQty.quantity, reasonCode, chargeType, status: "open", printer: item.machineSummary || null, requestedBy: actor, authorizedBy: actor, notes: note || null, runLabel },
        });
        await tx.productionJobEvent.create({
          data: { shop, jobId, eventType: "production_reprint_requested", message: `${runKindLabel(runKind)} requested for ${itemLabel} (run ${runLabel}) by ${actor}. Quantity: ${reprintQty.quantity} (ordered quantity stays ${item.quantity}). Charge: ${runChargeLabel(chargeType)}. Reason: ${reason}.${note ? ` Note: ${note}` : ""}`, oldValue: requestId ? reprintRequestRecord({ requestId, itemId: item.id, runNumber: planned.next.runNumber, runLabel }) : null, newValue: reasonCode, createdBy: actor },
        });
        // 2026-11-11 QC guard: a reprint invalidates this item's earlier QC PASS
        // (production-qc-guard reads the latest qc_result per item).
        await tx.productionJobEvent.create({
          data: { shop, jobId, eventType: "qc_result", message: `QC reset by reprint request for ${itemLabel} (run ${runLabel}).`, oldValue: String(itemLabel || ""), newValue: "reprint_required", createdBy: actor },
        });
      });
    } catch (error: any) {
      if (error?.message === REPRINT_ALREADY_RECORDED) {
        const same = await alreadyRecorded(); // the same request, sent twice at once: the other copy recorded it
        if (same) return same;
        return Response.json({ ok: false, message: `This reprint was already recorded for ${itemLabel} — refresh the page. Nothing was changed.` }, { status: 409 });
      }
      throw error;
    }
    const instruction = layerPlans.length
      ? `Place the artwork back into Prints For Today (original is in the routed archive) — the agent will re-route ${layerPlans.length > 1 ? `all ${layerPlans.length} layer files` : "it"} as ${nextName}.`
      : "No routed artwork on record yet — when artwork is dropped it will run normally; use this reprint note for the record.";
    const chargeNote = chargeType === "customer_paid" ? " CUSTOMER-PAID: nothing was charged here — the owner / admin creates the new sale for it; this job's price is unchanged." : "";
    return Response.json({ ok: true, message: `REPRINT RECORDED for ${itemLabel} (run ${runLabel}) — ${reprintQty.quantity} piece(s), ${runChargeLabel(chargeType)}, reason: ${reprintReasonLabel(reasonCode)}, by ${actor}. QC STATUS: ${QC_REQUIRED_AFTER_REPRINT}. ${instruction}${chargeNote}` });
  }

  if (intent === "revisionItem") {
    const jobId = String(formData.get("jobId") || "");
    const itemId = String(formData.get("itemId") || "");
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId }, include: { items: true } });
    const item = job?.items.find((row: any) => row.id === itemId);
    if (!job || !item) return Response.json({ ok: false, message: "Job/item not found." });
    const actor = verifiedActor(resolveActorFromSession(session, shop));
    const latest = item.itemTicket
      ? await db.printIntake.findFirst({ where: { shop, authoritativeTicket: item.itemTicket }, orderBy: { revisionNumber: "desc" }, select: { revisionNumber: true } })
      : null;
    const nextRevision = (latest?.revisionNumber || 1) + (latest ? 1 : 0) || 1;
    await createEvent(shop, jobId, "production_revision_created", `Revision R${latest ? latest.revisionNumber + 1 : 2} expected for ${item.itemTicket || item.productTitle} by ${actor}. Prior artwork/files are preserved.`, { createdBy: actor });
    return Response.json({
      ok: true,
      message: latest
        ? `Revision recorded. Drop the CORRECTED artwork (new file) into Prints For Today named with the ticket — it will route automatically as R${latest.revisionNumber + 1}. Old artwork stays in history.`
        : `Revision recorded. Drop the corrected artwork named with the ticket ${item.itemTicket || job.jobTicket} — it routes automatically; prior files stay in history.`,
    });
  }

  if (intent === "qcItem") {
    const jobId = String(formData.get("jobId") || "");
    const itemId = String(formData.get("itemId") || "");
    const result = String(formData.get("qcResult") || "");
    if (!["pass", "reprint_required", "hold"].includes(result)) return Response.json({ ok: false, message: "Pick a QC result." });
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId }, include: { items: true } });
    const item = job?.items.find((row: any) => row.id === itemId);
    if (!job || !item) return Response.json({ ok: false, message: "Job/item not found." });
    const actor = verifiedActor(resolveActorFromSession(session, shop));
    const row = item.itemTicket
      ? await db.printIntake.findFirst({ where: { shop, authoritativeTicket: item.itemTicket }, orderBy: { updatedAt: "desc" }, select: { revisionNumber: true, reprintNumber: true, attemptNumber: true } })
      : null;
    const runLabel = row ? `R${row.revisionNumber}-P${row.reprintNumber}-A${row.attemptNumber}` : "R1-P0-A1";
    const eventType = result === "pass" ? "production_run_qc_passed" : result === "hold" ? "production_run_qc_hold" : "production_run_qc_failed";
    const note = String(formData.get("qcNote") || "").slice(0, 300);
    await createEvent(shop, jobId, eventType, `QC ${result.toUpperCase().replace("_", " ")} for ${item.itemTicket || item.productTitle} (run ${runLabel}) by ${actor}.${note ? ` Note: ${note}` : ""}`, { createdBy: actor, oldValue: item.itemTicket || item.productTitle, newValue: result });
    // Machine-readable QC fact (the transition guard reads eventType "qc_result" + newValue "pass").
    await createEvent(shop, jobId, "qc_result", `QC result ${result} for ${item.itemTicket || item.productTitle} (run ${runLabel}).`, { createdBy: actor, oldValue: item.itemTicket || item.productTitle, newValue: result });
    // 2026-11-12: structured QC record on the item (migration 20261112090000). The
    // completion guard still reads the qc_result events above.
    await db.productionJobItem.updateMany({ where: { shop, id: item.id }, data: { qcResult: result, qcBy: actor, qcAt: new Date(), qcNote: note || null } });
    // 2026-11-19 (production runs): the QC result closes the newest open run of
    // this item (hold leaves it open). Items with no reprint have no run rows.
    const runStatus = runStatusForQc(result);
    if (runStatus) {
      const openRun = openRunOf(((await db.productionRun.findMany({ where: { shop, itemId: item.id } })) || []) as any);
      if (openRun?.id) await db.productionRun.updateMany({ where: { shop, id: openRun.id, status: "open" }, data: { status: runStatus, completedAt: new Date() } });
    }
    return Response.json({
      ok: true,
      message: result === "reprint_required"
        ? `QC recorded (run ${runLabel}) — this item needs a reprint. A print operator, a manager or the owner starts it under NEEDS REPRINT on this item. Prior history is preserved.`
        : `QC ${result} recorded for ${item.itemTicket || item.productTitle} (run ${runLabel}).`,
    });
  }

  // 15H.5-F: explicit reopen for completed/finalized jobs — history stays
  // intact: completedAt and the finalized cost snapshot are NEVER touched;
  // production state moves to the existing "reprint_needed" status.
  if (intent === "reopenReprint") {
    if (String(formData.get("confirmReopen") || "") !== "yes") return Response.json({ ok: false, message: "Check the confirmation box to reopen." });
    const jobId = String(formData.get("jobId") || "");
    const reason = String(formData.get("reopenReason") || "").trim();
    if (!reason) return Response.json({ ok: false, message: "A reopen reason is required." });
    const job = await db.productionJob.findFirst({ where: { shop, id: jobId } });
    if (!job) return Response.json({ ok: false, message: "Job not found." });
    if (String(job.status) !== "completed" && !job.actualCostFinalized) {
      return Response.json({ ok: false, message: "Job is not completed/finalized — use the normal Reprint button instead." });
    }
    const actor = verifiedActor(resolveActorFromSession(session, shop));
    await db.productionJob.update({ where: { id: job.id }, data: { status: "reprint_needed" } });
    await createEvent(
      shop, job.id, "production_job_reopened_for_reprint",
      `Reopened for reprint by ${actor}. Reason: ${reason}. Original state preserved: status=${job.status}, completedAt=${job.completedAt ? new Date(job.completedAt).toISOString() : "—"}, actualCostFinalized=${job.actualCostFinalized}. The finalized cost snapshot is immutable — reprint machine costs appear as run previews and additional reprint cost is entered via the manual reprint-cost field.`,
      { oldValue: String(job.status), newValue: "reprint_needed", createdBy: actor },
    );
    // 2026-11-11 QC guard: reopening invalidates every earlier QC PASS, so the
    // job cannot be completed again until QC passes after the reprint.
    const reopenedItems = await db.productionJobItem.findMany({ where: { shop, jobId: job.id }, select: { itemTicket: true, productTitle: true } });
    for (const reopened of reopenedItems.length ? reopenedItems : [{ itemTicket: null, productTitle: null }]) {
      await createEvent(shop, job.id, "qc_result", `QC reset to HOLD by reopen for reprint${reopened.itemTicket || reopened.productTitle ? ` (${reopened.itemTicket || reopened.productTitle})` : ""}.`, { oldValue: String(reopened.itemTicket || reopened.productTitle || ""), newValue: "hold", createdBy: actor });
    }
    return Response.json({ ok: true, message: `${job.jobTicket} reopened for reprint (was ${job.status}${job.actualCostFinalized ? ", cost finalized — snapshot preserved" : ""}).` });
  }

  return Response.json({ ok: false, message: "Unknown production action." }, { status: 400 });
}

/**
 * 2026-11-20: one request identity per rendered reprint form. A new id is made each time the page
 * settles after a submit, so a double click sends the same id twice (one run) and the next reprint
 * sends a new one. Made in the browser only (empty in the server render = the earlier behaviour).
 */
function ReprintRequestId() {
  const navigation = useNavigation();
  const [requestId, setRequestId] = useState("");
  useEffect(() => {
    if (navigation.state === "idle") setRequestId(newReprintRequestId());
  }, [navigation.state]);
  return <input type="hidden" name="requestId" value={requestId} />;
}

function JobCard({ job, materials, linkTargets, showFinancials = true }: { job: any; materials: any[]; linkTargets?: any[]; showFinancials?: boolean }) {
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";
  const navigate = useNavigate();
  const firstImage = job.productImageUrl || job.items?.find((item: any) => item.productImageUrl)?.productImageUrl;
  const totalRevenue = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  const totalCost = (job.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0) * Number(item.unitCost || 0), 0);
  const materialSummary = summarizeMaterialUsage(job.materialUsages || []);
  const savedShipment = savedShipmentForJob(job, job.events || []);
  const savedPickup = savedPickupForJob(job, job.events || []);

  return (
    <Card>
      <BlockStack gap="400">
        <InlineStack align="space-between" blockAlign="start">
          <InlineStack gap="300" blockAlign="start">
            {firstImage ? (
              <img src={firstImage} alt="Product" style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 12, border: "1px solid #ddd" }} />
            ) : (
              <div style={{ width: 96, height: 96, borderRadius: 12, border: "1px dashed #bbb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>
                No image
              </div>
            )}
            <BlockStack gap="100">
              <Text as="h3" variant="headingMd">{job.company || job.customerName || "Production Job"}</Text>
              {/* At-a-glance row (2026-10-05): every value comes from fields the loader already returns. */}
              <InlineStack gap="200" wrap>
                <Badge tone={statusToneFor(job.status)}>{labelForStatus(job.status)}</Badge>
                <Badge>{job.jobTicket ? `Job ${job.jobTicket}` : "No ticket yet"}</Badge>
                <Badge tone={job.priority === "rush" || job.priority === "critical" ? "attention" : undefined}>{`Priority: ${job.priority}`}</Badge>
              </InlineStack>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", padding: "8px 10px", border: "1px solid #e5e7eb", borderRadius: 10, background: "#fafafa" }}>
                <Glance label="Customer" value={job.company || job.customerName || "Unknown"} />
                <Glance label="Product" value={glanceProduct(job)} />
                <Glance label="Quantity" value={glanceQuantity(job)} />
                <Glance label="Due date" value={glanceDue(job).text} tone={glanceDue(job).tone} />
                <Glance label="Machine" value={glanceMachine(job)} />
                <Glance label="Art / proof" value={glanceArt(job).text} tone={glanceArt(job).tone} />
                <Glance label="Material" value={glanceMaterial(job).text} tone={glanceMaterial(job).tone} />
                <Glance label="Next action" value={glanceNextAction(job)} tone="attention" />
              </div>
              <InlineStack gap="150" wrap>
                <Button onClick={() => copyText(job.jobTicket || job.id)}>Copy Job Ticket</Button>
                {job.jobTicket ? <Button onClick={() => copyText(folderNameForJob(job))}>Copy Job Folder Name</Button> : null}
              </InlineStack>
              {/* 2026-11-19 (order-to-production O3): job first, files second. */}
              {job.jobTicket ? (
                <BlockStack gap="050">
                  <Text as="p" tone="subdued">
                    Job folder: <b>{folderNameForJob(job)}</b> — create it inside Prints For Today and save the print files in it. Files are renamed with the item ticket and sent to the printer automatically; no ticket is needed in the file name.
                  </Text>
                  {(job.items?.length || 0) > 1 ? (
                    <Text as="p" tone="subdued">
                      This job has {job.items.length} items — start each file name with its item ticket (for example {job.items[0]?.itemTicket || `${job.jobTicket}-01`}) so the file goes to the right item. A file with no item ticket waits in Incoming Print Files to be linked to an item.
                    </Text>
                  ) : null}
                </BlockStack>
              ) : null}
              <details>
                <summary style={{ cursor: "pointer", fontSize: 12, color: "#6b7280" }}>Technical identifiers (folder name, RIP name, quote/job ids)</summary>
                <BlockStack gap="100">
                  <Text as="p" tone="subdued">Ticket {job.jobTicket || job.id} | Quote {job.quoteId || "N/A"} | Job id <code>{job.id}</code></Text>
                  <Text as="p" tone="subdued">Recommended folder: {folderNameForJob(job)}</Text>
                  <InlineStack gap="150" wrap>
                    <Button onClick={() => copyText(folderNameForJob(job))}>Copy Folder Name</Button>
                    <Button onClick={() => copyText(job.items?.[0]?.ripJobName || job.jobTicket || job.id)}>Copy RIP Name</Button>
                  </InlineStack>
                </BlockStack>
              </details>
              <Card>
                <BlockStack gap="150">
                  <InlineStack align="space-between" blockAlign="center">
                    <Text as="h4" variant="headingSm">Customer Proof Approval</Text>
                    <Badge tone={job.proofStatus === "approved" ? "success" : job.proofStatus === "changes_requested" ? "critical" : job.proofApprovalToken ? "attention" : "warning"}>
                      {job.proofStatus ? PROOF_STATUS_LABEL[job.proofStatus] || String(job.proofStatus).replaceAll("_", " ") : job.proofApprovalToken ? "Link Ready" : "No Link"}
                    </Badge>
                  </InlineStack>
                  {job.customerProofUrl ? (
                    <BlockStack gap="100">
                      <Text as="p" tone="subdued">Customer link: {job.customerProofUrl}</Text>
                      <InlineStack gap="150" wrap>
                        <Button onClick={() => copyText(job.customerProofUrl)}>Copy Customer Proof Link</Button>
                        <Button onClick={() => window.open(job.customerProofUrl, "_blank")}>Open Customer Proof</Button>
                        <Form method="post">
                          <input type="hidden" name="intent" value="markProofSent" />
                          <input type="hidden" name="jobId" value={job.id} />
                          <Button submit>Mark Sent</Button>
                        </Form>
                      </InlineStack>
                    </BlockStack>
                  ) : (
                    <Form method="post">
                      <input type="hidden" name="intent" value="createProofPortal" />
                      <input type="hidden" name="jobId" value={job.id} />
                      <Button submit>Create Customer Proof Link</Button>
                    </Form>
                  )}
                  {job.proofApprovedAt ? <Text as="p" tone="success">Approved: {new Date(job.proofApprovedAt).toLocaleString()}</Text> : null}
                  {job.proofCustomerComment ? <Text as="p" tone="subdued">Customer comment: {job.proofCustomerComment}</Text> : null}
                </BlockStack>
              </Card>
            </BlockStack>
          </InlineStack>
          <InlineStack gap="200">
            <Button onClick={() => navigate(`/app/erp/production/${job.id}/proof`)}>Edit Proof</Button>
            <Button onClick={() => navigate(`/app/erp/production/${job.id}/print`)}>Print Work Order</Button>
            <Form method="post">
              <input type="hidden" name="intent" value="markPrinted" />
              <input type="hidden" name="jobId" value={job.id} />
              <Button submit>Mark printed</Button>
            </Form>
          </InlineStack>
        </InlineStack>

        <InlineStack gap="300" wrap>
          {showFinancials ? (<>
            <Text as="p">Revenue: ${money(totalRevenue)}</Text>
            <Text as="p">Cost: ${money(totalCost)}</Text>
            <Text as="p">Profit: ${money(totalRevenue - totalCost)}</Text>
          </>) : null}
          <Text as="p">Assigned: {job.assignedTo || "Unassigned"}</Text>
        </InlineStack>

        {showFinancials ? (<>
        <Card>
          <BlockStack gap="200">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h4" variant="headingSm">Actual Cost Summary</Text>
              {Number(job.actuals?.entryCount || 0) > 0 ? <Badge>{`${job.actuals.entryCount} print log(s) matched`}</Badge> : <Badge tone="warning">No print logs matched</Badge>}
            </InlineStack>
            {Number(job.actuals?.entryCount || 0) > 0 ? (
              <BlockStack gap="150">
                <InlineStack gap="300" wrap>
                  <Text as="p">Actual sqft: {Number(job.actuals.actualSqft || 0).toFixed(2)}</Text>
                  <Text as="p">Ink: {Number(job.actuals.actualInkMl || 0).toFixed(2)} ml</Text>
                  <Text as="p">Print time: {Number(job.actuals.actualPrintMinutes || 0).toFixed(2)} min</Text>
                  <Text as="p">Rough print cost: ${money(job.actuals.roughActualPrintCost)}</Text>
                  <Text as="p">Actual material cost: ${money(materialSummary.materialCost)}</Text>
                </InlineStack>
                <InlineStack gap="300" wrap>
                  <Text as="p">CMYK: {Number(job.actuals.cmykInkMl || 0).toFixed(2)} ml</Text>
                  <Text as="p">White: {Number(job.actuals.whiteInkMl || 0).toFixed(2)} ml</Text>
                  <Text as="p">Gloss: {Number(job.actuals.glossInkMl || 0).toFixed(2)} ml</Text>
                  <Text as="p">Profit after logged print + material cost: ${money(job.actuals.conservativeProfitAfterLoggedPrintCost - materialSummary.materialCost)}</Text>
                </InlineStack>
                <Text as="p" tone="subdued">
                  Print cost preview uses the verified ink channel costs and the configured ${job.actuals.machineRatePerHour}/hr machine rate
                  (the same figures as Actual Costs). {job.actuals.inkRatesCovered ? "" : "Some rows lack attributable ink rates and are excluded from the ink preview. "}
                  {Number(job.actuals.cutRowCount || 0) > 0 ? `${job.actuals.cutRowCount} cut row(s) are excluded from ink/time cost. ` : ""}
                </Text>

                {/* 13A.7B: guarded print-log writeback (preview -> typed phrase -> apply) */}
                <Card>
                  <BlockStack gap="150">
                    <InlineStack align="space-between" blockAlign="center">
                      <Text as="h4" variant="headingSm">Pull actuals from print logs</Text>
                      {job.printLogApplied ? <Badge tone="success">{`Imported $${money(job.printLogApplied.totalCost)}`}</Badge> : <Badge tone="attention">Not imported yet</Badge>}
                    </InlineStack>
                    {job.printLogApplied ? (
                      <Text as="p" tone="subdued">
                        Applied {job.printLogApplied.appliedAt ? new Date(job.printLogApplied.appliedAt).toLocaleString() : "(time unknown)"}
                        {job.printLogApplied.appliedBy ? ` by ${job.printLogApplied.appliedBy}` : ""}:{" "}
                        {job.printLogApplied.components.map((component: any) => `${component.name} $${money(component.totalCost)} (${component.usedQty.toFixed(2)} ${component.unit})`).join(" + ")}.
                        Material excluded. PARTIAL — job is not finalized. Re-apply below when new logs arrive (replaces only these imported rows).
                      </Text>
                    ) : null}
                    {job.writebackPreview?.ok ? (
                      <BlockStack gap="100">
                        <Text as="p">
                          Proposed writeback: <b>${money(job.writebackPreview.totalCost)}</b> = ink {job.writebackPreview.inkCost == null ? "n/a" : `$${money(job.writebackPreview.inkCost)} (${job.writebackPreview.inkMl.toFixed(2)} ml)`}
                          {" + "}machine {job.writebackPreview.machineCost == null ? "n/a" : `$${money(job.writebackPreview.machineCost)} (${job.writebackPreview.printMinutes.toFixed(1)} min @ $${job.writebackPreview.machineRatePerHour}/hr)`}
                        </Text>
                        <details>
                          <summary style={{ cursor: "pointer", fontSize: 12, color: "#6b7280" }}>How this preview was matched (rows, runs, printers)</summary>
                          <Text as="p" tone="subdued">
                            {job.writebackPreview.printRowCount} print row(s){job.writebackPreview.cutRowsExcluded ? `, ${job.writebackPreview.cutRowsExcluded} cut excluded` : ""}
                            {job.writebackPreview.duplicatesIgnored ? `, ${job.writebackPreview.duplicatesIgnored} duplicate(s) ignored` : ""}
                            {" · runs: "}{job.writebackPreview.runCount == null ? "unknown" : job.writebackPreview.runCount}{job.writebackPreview.reprintDetected ? " (reprints included)" : ""}
                            {" · match: "}{job.writebackPreview.matchMethods.join(", ")} · {job.writebackPreview.printers.join(", ")}
                            {job.writebackPreview.itemTicketAttribution ? ` · item ${job.writebackPreview.itemTicketAttribution}` : ""}
                            {" · material preview-only (not written)"}
                          </Text>
                        </details>
                        {(job.writebackPreview.warnings || []).slice(0, 6).map((warning: string) => (
                          <Text as="p" tone="subdued" key={warning}>⚠ {warning}</Text>
                        ))}
                        <Form method="post">
                          <input type="hidden" name="intent" value="pullPrintLogActuals" />
                          <input type="hidden" name="jobId" value={job.id} />
                          <InlineStack gap="200" blockAlign="center" wrap>
                            <input
                              name="confirmPhrase"
                              placeholder='Type APPLY PRINT LOG ACTUALS'
                              autoComplete="off"
                              style={{ padding: 8, borderRadius: 8, border: "1px solid #aaa", minWidth: 260 }}
                            />
                            <Button submit variant="primary">{job.printLogApplied ? "Re-apply print-log actuals" : "Apply print-log actuals"}</Button>
                            <Button onClick={() => navigate("/app/erp/actual-costs")}>Audit · Actual Costs</Button>
                          </InlineStack>
                        </Form>
                      </BlockStack>
                    ) : (
                      <Text as="p" tone="subdued">Writeback unavailable: {job.writebackPreview?.blockedReason || "no preview computed"}</Text>
                    )}
                  </BlockStack>
                </Card>
              </BlockStack>
            ) : (
              <Text as="p" tone="subdued">Import a VersaWorks/RasterLink log using the job or item ticket to fill actual sqft, ink, time, and rough print cost.</Text>
            )}
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="250">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h4" variant="headingSm">Final Actual Cost</Text>
              {job.actualCostFinalized ? <Badge tone="success">VERIFIED — finalized</Badge> : <Badge tone="warning">PROVISIONAL — open</Badge>}
            </InlineStack>
            <InlineStack gap="300" wrap>
              <Text as="p">Revenue: ${money(summarizeFinalActualCosts(job, job.actuals, materialSummary).revenue)}</Text>
              <Text as="p">Final cost: ${money(summarizeFinalActualCosts(job, job.actuals, materialSummary).finalTotal)}</Text>
              <Text as="p">Final profit: ${money(summarizeFinalActualCosts(job, job.actuals, materialSummary).finalProfit)}</Text>
              <Text as="p">Final margin: {Number(summarizeFinalActualCosts(job, job.actuals, materialSummary).finalMargin || 0).toFixed(1)}%</Text>
              <Text as="p">Variance vs estimate: ${money(summarizeFinalActualCosts(job, job.actuals, materialSummary).estimateVariance)}</Text>
            </InlineStack>
            <Text as="p" tone="subdued">Use this to close the job after production. Print/material costs come from logs and material usage; add labor, packing, shipping, vendor invoices, reprints, and other costs here. Blank = not entered (never counted as a confirmed $0).</Text>
            {/* 15E.1: server-computed finalization gate */}
            {job.finalizeGate ? (
              <div style={{ border: "1px solid", borderColor: job.actualCostFinalized ? "#bbf7d0" : job.finalizeGate.status === "READY" ? "#bbf7d0" : job.finalizeGate.status === "WARNING" ? "#fde68a" : "#fecaca", background: job.actualCostFinalized ? "#f0fdf4" : job.finalizeGate.status === "READY" ? "#f0fdf4" : job.finalizeGate.status === "WARNING" ? "#fffbeb" : "#fef2f2", borderRadius: 8, padding: 10, fontSize: 13 }}>
                <b>{job.actualCostFinalized ? "FINALIZED" : job.finalizeGate.status === "READY" ? "READY TO FINALIZE" : job.finalizeGate.status === "WARNING" ? "WARNING — REASON REQUIRED" : "BLOCKED"}</b>
                {" "}· Variance vs estimate: ${money(job.finalizeGate.varianceDollars)}{job.finalizeGate.variancePct != null ? ` (${Number(job.finalizeGate.variancePct).toFixed(1)}%)` : " (% unavailable — no estimated cost)"} · Estimated: ${money(job.finalizeGate.estimatedTotalCost)}
                {!job.actualCostFinalized && job.finalizeGate.blockedReasons?.length ? <div style={{ color: "#991b1b" }}>{job.finalizeGate.blockedReasons.join(" | ")}</div> : null}
                {!job.actualCostFinalized && job.finalizeGate.warningReasons?.length ? <div style={{ color: "#92400e" }}>{job.finalizeGate.warningReasons.join(" | ")}</div> : null}
              </div>
            ) : null}
            {job.actualCostFinalized ? (
              <BlockStack gap="200">
                <Text as="p" tone="success">Finalized {job.actualCostFinalizedAt ? new Date(job.actualCostFinalizedAt).toLocaleString() : ""} by {job.actualCostFinalizedBy || "unknown"}. Inputs are locked — reopen to edit.</Text>
                <Form method="post">
                  <input type="hidden" name="intent" value="reopenJobCost" />
                  <input type="hidden" name="jobId" value={job.id} />
                  <InlineStack gap="200" blockAlign="end" wrap>
                    <label>Reopen phrase<input name="reopenPhrase" placeholder="OWNER COST REOPEN" style={{ width: 220, padding: 8 }} /></label>
                    <label>Reopen reason (required)<input name="reopenReason" style={{ width: 280, padding: 8 }} /></label>
                    <Button submit tone="critical">Reopen Actual Cost</Button>
                  </InlineStack>
                </Form>
              </BlockStack>
            ) : (
            <Form method="post">
              <input type="hidden" name="intent" value="saveFinalCosts" />
              <input type="hidden" name="jobId" value={job.id} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(160px, 1fr))", gap: 12 }}>
                <label>Labor minutes<input name="actualLaborMinutes" type="number" step="0.01" defaultValue={job.actualLaborMinutes || ""} style={{ width: "100%", padding: 8 }} /></label>
                <label>Labor rate/hr (confirm — no default)<input name="actualLaborRate" type="number" step="0.01" defaultValue={job.actualLaborRate || ""} placeholder="Enter confirmed rate" style={{ width: "100%", padding: 8 }} /></label>
                <label>Labor cost override<input name="actualLaborCost" type="number" step="0.01" defaultValue={job.actualLaborCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                <label style={{ gridColumn: "1 / -1", fontSize: 13 }}><input type="checkbox" name="laborZeroConfirmed" /> Confirm $0 labor for this job (required when leaving labor blank)</label>
                <label>Packing cost<input name="actualPackingCost" type="number" step="0.01" defaultValue={job.actualPackingCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                {job.jobFamily === "dtp-bags" ? (<>
                  <label>Spektra invoice subtotal<input name="dtpInvoiceSubtotal" type="number" step="0.01" defaultValue={job.actualOutsourceCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                  <label>Additional vendor charges<input name="dtpAdditionalCharges" type="number" step="0.01" style={{ width: "100%", padding: 8 }} /></label>
                  <label>Vendor credit / adjustment<input name="dtpCredit" type="number" step="0.01" style={{ width: "100%", padding: 8 }} /></label>
                  <label>Actual Spektra freight<input name="dtpFreight" type="number" step="0.01" defaultValue={job.actualShippingCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                  <label style={{ gridColumn: "1 / -1", fontSize: 13 }}><input type="checkbox" name="dtpInvoiceIncludesFreight" /> Invoice total INCLUDES freight (freight will be backed out of vendor cost and counted once as shipping)</label>
                </>) : (<>
                  <label>Shipping cost<input name="actualShippingCost" type="number" step="0.01" defaultValue={job.actualShippingCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                  <label>Outsource invoice cost<input name="actualOutsourceCost" type="number" step="0.01" defaultValue={job.actualOutsourceCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                </>)}
                <label>Reprint cost<input name="actualReprintCost" type="number" step="0.01" defaultValue={job.actualReprintCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                <label>Other cost<input name="actualOtherCost" type="number" step="0.01" defaultValue={job.actualOtherCost || ""} style={{ width: "100%", padding: 8 }} /></label>
                <label>Finalize job cost<select name="actualCostFinalized" defaultValue="false" style={{ width: "100%", padding: 8 }}><option value="false">No</option><option value="true">Yes - lock final cost</option></select></label>
                <label style={{ gridColumn: "1 / -1" }}>Finalization reason (required when the gate shows WARNING)<input name="finalizeReason" style={{ width: "100%", padding: 8 }} /></label>
              </div>
              <label style={{ display: "block", marginTop: 12 }}>Final cost notes<textarea name="actualCostNotes" defaultValue={job.actualCostNotes || ""} rows={3} style={{ width: "100%", padding: 8 }} /></label>
              <Button submit>Save final cost</Button>
            </Form>
            )}
          </BlockStack>
        </Card>

        </>) : null}

        <Card>
          <BlockStack gap="250">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h4" variant="headingSm">Material Usage + Waste</Text>
              {(job.materialUsages || []).length ? <Badge>{`${job.materialUsages.length} material row(s)`}</Badge> : <Badge tone="warning">No material logged</Badge>}
            </InlineStack>
            <InlineStack gap="300" wrap>
              {showFinancials ? <Text as="p">Material cost: ${money(materialSummary.materialCost)}</Text> : null}
              <Text as="p">Pulled: {Number(materialSummary.pulledQty || 0).toFixed(2)}</Text>
              <Text as="p">Used: {Number(materialSummary.usedQty || 0).toFixed(2)}</Text>
              <Text as="p">Waste: {Number(materialSummary.wasteQty || 0).toFixed(2)}</Text>
              <Text as="p">Reprint: {Number(materialSummary.reprintQty || 0).toFixed(2)}</Text>
              <Text as="p">Deducted from stock: {Number(materialSummary.deductedQty || 0).toFixed(2)}</Text>
              <Text as="p">Waste %: {Number(materialSummary.wastePct || 0).toFixed(1)}%</Text>
            </InlineStack>

            {(job.materialUsages || []).length ? (
              <BlockStack gap="150">
                {(job.materialUsages || []).map((usage: any) => (
                  <Card key={usage.id}>
                    <InlineStack align="space-between" blockAlign="center" gap="200">
                      <BlockStack gap="050">
                        <Text as="p" fontWeight="bold">{usage.materialName}</Text>
                        <Text as="p" tone="subdued">
                          {materialTypeLabel(usage.materialType)} | Used {Number(usage.usedQty || usage.pulledQty || usage.estimatedQty || 0).toFixed(2)} {usage.unit} | Waste {Number(usage.wasteQty || 0).toFixed(2)} | Deducted {Number(usage.stockDeductedQty || 0).toFixed(2)} | Cost ${money(usage.totalCost)}
                        </Text>
                        {usage.notes ? <Text as="p" tone="subdued">{usage.notes}</Text> : null}
                      </BlockStack>
                      <Form method="post">
                        <input type="hidden" name="intent" value="deleteMaterialUsage" />
                        <input type="hidden" name="jobId" value={job.id} />
                        <input type="hidden" name="usageId" value={usage.id} />
                        <Button submit tone="critical">Remove</Button>
                      </Form>
                    </InlineStack>
                  </Card>
                ))}
              </BlockStack>
            ) : (
              <Text as="p" tone="subdued">Track roll media, laminate, packaging, reprints, and waste here. This moves the job from estimated cost toward true production cost.</Text>
            )}

            <Form method="post">
              <input type="hidden" name="intent" value="addMaterialUsage" />
              <input type="hidden" name="jobId" value={job.id} />
              <BlockStack gap="200">
                <InlineStack gap="200" wrap>
                  <div style={{ minWidth: 260, flex: 1 }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Material from database</label>
                    <select name="materialId" defaultValue="" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                      {materialOptions(materials).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>
                  <FormTextField label="Manual material name" name="materialName" autoComplete="off" placeholder="Only needed if not choosing database material" />
                  <div style={{ minWidth: 160 }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Type</label>
                    <select name="materialType" defaultValue="roll_media" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                      <option value="roll_media">Roll media</option>
                      <option value="laminate">Laminate</option>
                      <option value="packaging">Packaging</option>
                      <option value="ink">Ink</option>
                      <option value="labor">Labor</option>
                      <option value="outsourced">Outsourced</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <FormTextField label="Unit" name="unit" defaultValue="sqft" autoComplete="off" />
                </InlineStack>
                <InlineStack gap="200" wrap>
                  <FormTextField label="Estimated qty" name="estimatedQty" type="number" autoComplete="off" />
                  <FormTextField label="Pulled qty" name="pulledQty" type="number" autoComplete="off" />
                  <FormTextField label="Used qty" name="usedQty" type="number" autoComplete="off" />
                  <FormTextField label="Waste qty" name="wasteQty" type="number" autoComplete="off" />
                  <FormTextField label="Reprint qty" name="reprintQty" type="number" autoComplete="off" />
                  {showFinancials ? <FormTextField label="Cost / unit" name="costPerUnit" type="number" autoComplete="off" /> : null}
                  {showFinancials ? <FormTextField label="Override total cost" name="totalCost" type="number" autoComplete="off" /> : null}
                </InlineStack>
                <InlineStack gap="200" wrap>
                  <div style={{ minWidth: 180 }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Source</label>
                    <select name="source" defaultValue="manual" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                      <option value="manual">Manual</option>
                      <option value="recipe">Recipe estimate</option>
                      <option value="inventory">Inventory pull</option>
                      <option value="vendor_invoice">Vendor invoice</option>
                    </select>
                  </div>
                  <FormTextField label="Deduct qty override" name="deductQty" type="number" autoComplete="off" placeholder="Optional" />
                  <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 22 }}>
                    <input type="checkbox" name="deductInventory" />
                    Deduct from material stock
                  </label>
                  <FormTextField label="Notes" name="materialNotes" autoComplete="off" />
                </InlineStack>
                <Text as="p" tone="subdued">Inventory deduction only works when a database material is selected. Deducted qty uses pulled qty first, then used + waste + reprint.</Text>
                <Button submit>Add material usage</Button>
              </BlockStack>
            </Form>
          </BlockStack>
        </Card>

        <Card>
          <BlockStack gap="250">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h4" variant="headingSm">Inventory Snapshot</Text>
              <Badge>{materials.length} active material(s)</Badge>
            </InlineStack>
            <Text as="p" tone="subdued">Use this to make quick stock adjustments while checking production jobs. Positive qty adds stock, negative qty removes stock.</Text>
            <InlineStack gap="200" wrap>
              {materials.slice(0, 8).map((material: any) => (
                <Badge key={material.id} tone={materialStockTone(material) as any}>{material.name}: {material.stockOnHand == null ? "stock not set" : Number(material.stockOnHand).toFixed(2)} {material.baseUnit || material.unit}</Badge>
              ))}
            </InlineStack>
            <Form method="post">
              <input type="hidden" name="intent" value="adjustInventory" />
              <input type="hidden" name="jobId" value={job.id} />
              <InlineStack gap="200" wrap>
                <div style={{ minWidth: 260, flex: 1 }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Material</label>
                  <select name="materialId" defaultValue="" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                    {materialOptions(materials).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </div>
                <FormTextField label="Adjustment qty" name="adjustQty" type="number" autoComplete="off" placeholder="ex: 100 or -10" />
                <FormTextField label="Adjustment notes" name="adjustNotes" autoComplete="off" />
                <Button submit>Adjust stock</Button>
              </InlineStack>
            </Form>
          </BlockStack>
        </Card>

        <Divider />

        <BlockStack gap="200">
          <Text as="h4" variant="headingSm">Items / variants</Text>
          {(job.items || []).map((item: any) => (
            <Card key={item.id}>
              <InlineStack gap="300" blockAlign="start" wrap>
                {item.productImageUrl ? (
                  <img src={item.productImageUrl} alt="Item" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 10, border: "1px solid #ddd" }} />
                ) : null}
                <BlockStack gap="050">
                  <Text as="p" fontWeight="bold">{item.displayTitle || item.productTitle}</Text>
                  <Text as="p" tone="subdued">Variant: {item.variantTitle || "None"} | SKU: {item.sku || "None"}</Text>
                  {(() => {
                    const config = configFromItem(item);
                    return (
                      <BlockStack gap="050">
                        <Text as="p">Qty: {item.quantity}{showFinancials ? ` | Unit: $${money(item.unitPrice)} | Total: $${money(lineTotalForItem(item))}` : ""}</Text>
                        {config.isJar ? (
                          <>
                            <Text as="p">Material: {config.material || "N/A"} | Finish: {config.finish || "N/A"} | Label Set: {config.labelSet || "N/A"}</Text>
                            {config.jarColor ? <Text as="p">Jar Color: {config.jarColor}</Text> : null}
                            <Text as="p">Production Finish: {config.productionFinish || "N/A"}</Text>
                          </>
                        ) : (
                          <>
                            <Text as="p">Material: {config.material || "N/A"} | Finish: {config.finish || "N/A"} | Bag Color: {config.bagColor || "N/A"}</Text>
                            <Text as="p">Production Finish: {config.productionFinish || "N/A"} | Sides: {config.sides || "N/A"}</Text>
                          </>
                        )}
                      </BlockStack>
                    );
                  })()}
                  {item.recipeName ? <Text as="p" tone="subdued">Recipe: {item.recipeName}</Text> : null}
                  <Text as="p" tone="subdued">Print file name: {item.suggestedFileName || "Not assigned yet"}</Text>
                  {(job.sourceType === "shopify" || job.sourceType === "quote") && item.suggestedFileName ? (
                    <Text as="p" tone="subdued" fontWeight="semibold">
                      Use this filename before placing artwork into Prints For Today so it attaches automatically.
                    </Text>
                  ) : null}
                  <InlineStack gap="150" wrap>
                    <Button onClick={() => copyText(item.suggestedFileName || "")}>Copy Print File Name</Button>
                  </InlineStack>
                  <details>
                    <summary style={{ cursor: "pointer", fontSize: 12, color: "#6b7280" }}>Item ticket, RIP name and run identity</summary>
                    <BlockStack gap="050">
                      <Text as="p" tone="subdued">Item ticket: {item.itemTicket || "Not assigned yet"}</Text>
                      <Text as="p" tone="subdued">RIP job name: {item.ripJobName || item.itemTicket || "Not assigned yet"}</Text>
                      <Text as="p" tone="subdued">
                        Run: R{item.runIdentity?.revision ?? 1} · P{item.runIdentity?.reprint ?? 0} · A{item.runIdentity?.attempt ?? 1} (revision · reprint · attempt)
                      </Text>
                      <InlineStack gap="150" wrap>
                        <Button onClick={() => copyText(item.itemTicket || "")}>Copy Item Ticket</Button>
                        <Button onClick={() => copyText(item.ripJobName || item.itemTicket || "")}>Copy RIP Job Name</Button>
                      </InlineStack>
                    </BlockStack>
                  </details>
                  {/* 15H.5: compact run controls — QC, Reprint, New Revision */}
                  <details style={{ marginTop: 6 }}>
                    <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 600 }}>QC / Reprint / Revision</summary>
                    <div style={{ display: "grid", gap: 8, padding: "8px 0" }}>
                      <Form method="post">
                        <input type="hidden" name="intent" value="qcItem" />
                        <input type="hidden" name="jobId" value={job.id} />
                        <input type="hidden" name="itemId" value={item.id} />
                        <InlineStack gap="150" blockAlign="center" wrap>
                          <select name="qcResult" defaultValue="" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }}>
                            <option value="" disabled>QC result…</option>
                            <option value="pass">PASS</option>
                            <option value="reprint_required">REPRINT REQUIRED</option>
                            <option value="hold">HOLD / REVIEW</option>
                          </select>
                          <input name="qcNote" placeholder="QC note (optional)" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb", minWidth: 180 }} />
                          <Button submit size="micro">Record QC</Button>
                        </InlineStack>
                      </Form>
                      <Form method="post">
                        <input type="hidden" name="intent" value="reprintItem" />
                        <input type="hidden" name="jobId" value={job.id} />
                        <input type="hidden" name="itemId" value={item.id} />
                        <ReprintRequestId />
                        <InlineStack gap="150" blockAlign="center" wrap>
                          <select name="reprintReason" defaultValue="" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }}>
                            <option value="" disabled>Reprint reason…</option>
                            {REPRINT_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                          </select>
                          <input name="reprintQty" type="number" min={1} step={1} required placeholder="Reprint qty" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb", width: 110 }} />
                          <select name="chargeType" defaultValue="internal" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }}>
                            <option value="internal">Internal — no charge</option>
                            <option value="warranty">Warranty / replacement — no charge</option>
                            <option value="customer_paid">Customer-paid</option>
                          </select>
                          <input name="reprintNote" placeholder="Note (optional)" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb", minWidth: 160 }} />
                          <Button submit size="micro">Reprint</Button>
                        </InlineStack>
                      </Form>
                      <Form method="post">
                        <input type="hidden" name="intent" value="revisionItem" />
                        <input type="hidden" name="jobId" value={job.id} />
                        <input type="hidden" name="itemId" value={item.id} />
                        <InlineStack gap="150" blockAlign="center">
                          <Button submit size="micro">New Revision (corrected artwork)</Button>
                          <Text as="span" tone="subdued">Same job + item; the corrected file routes as R2+ automatically.</Text>
                        </InlineStack>
                      </Form>
                    </div>
                  </details>
                </BlockStack>
              </InlineStack>
            </Card>
          ))}
        </BlockStack>

        {/* 15H.5-F: explicit reopen for completed/finalized jobs — history and
            the finalized cost snapshot stay immutable. */}
        {(job.status === "completed" || job.actualCostFinalized) ? (
          <Form method="post">
            <input type="hidden" name="intent" value="reopenReprint" />
            <input type="hidden" name="jobId" value={job.id} />
            <InlineStack gap="150" blockAlign="center" wrap>
              <input name="reopenReason" placeholder="Reopen reason (required)" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb", minWidth: 220 }} />
              <label style={{ fontSize: 12 }}><input type="checkbox" name="confirmReopen" value="yes" /> confirm</label>
              <Button submit size="micro">Reopen for Reprint</Button>
              <Text as="span" tone="subdued">Completed/finalized state stays on record; job moves to Reprint Needed.</Text>
            </InlineStack>
          </Form>
        ) : null}

        {/* 15H.4C: link an unlinked intake shell onto the real commercial
            job — exact owner selection, confirmation, full audit, tombstone. */}
        {job.linkEligible ? (
          <div style={{ border: "1px dashed #a78bfa", background: "#faf5ff", borderRadius: 10, padding: 12 }}>
            <Text as="p" fontWeight="semibold">Unlinked print-intake shell — link it to the real job:</Text>
            <Form method="post">
              <input type="hidden" name="intent" value="linkJobToTarget" />
              <input type="hidden" name="sourceJobId" value={job.id} />
              <InlineStack gap="200" blockAlign="end" wrap>
                <div style={{ minWidth: 340, flex: 1 }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Link to Existing Job (orders first, then quotes, then manual)</label>
                  <select name="linkTarget" defaultValue="" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                    <option value="" disabled>Pick the exact target job/item…</option>
                    {(linkTargets || []).map((target: any) =>
                      target.items.length > 1
                        ? target.items.map((titem: any) => (
                            <option key={`${target.id}|${titem.id}`} value={`${target.id}|${titem.id}`}>
                              {target.label} → {titem.itemTicket || titem.id} · {String(titem.productTitle || "").slice(0, 28)} x{titem.quantity}
                            </option>
                          ))
                        : <option key={target.id} value={`${target.id}|${target.items[0]?.id || ""}`}>{target.label}</option>,
                    )}
                  </select>
                </div>
                <input name="linkReason" placeholder="Reason (optional)" style={{ padding: 8, borderRadius: 8, border: "1px solid #bbb" }} />
                <label style={{ fontSize: 12 }}>
                  <input type="checkbox" name="confirmLink" value="yes" /> confirm
                </label>
                <Button submit loading={busy}>Link to Existing Job</Button>
              </InlineStack>
              <Text as="p" tone="subdued">
                The target job&apos;s ticket stays authoritative; this shell ({job.jobTicket}) tombstones with full history. Files and RIP records are never deleted.
              </Text>
            </Form>
          </div>
        ) : null}

        <InlineStack gap="300" wrap>
          <div style={{ minWidth: 260, flex: 1 }}>
            <Form method="post">
              <input type="hidden" name="intent" value="changeStatus" />
              <input type="hidden" name="jobId" value={job.id} />
              <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Move job to</label>
              <select name="status" defaultValue={job.status} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                {productionStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
              <Button submit>Update status</Button>
            </Form>
            <Text as="p" tone="subdued">Completed is only available after the job is Shipped or Picked Up — record it below (QC PASS required).</Text>
            {/* 2026-11-14 LIVE QA: a saved shipment is shown read-only from the loader (survives refresh); the blank form is offered only while none is saved. */}
            {savedShipment ? (
              <div style={{ marginTop: 6, padding: 8, borderRadius: 8, border: "1px solid #9fd5b0", background: "#f1faf3" }}>
                <Text as="p" fontWeight="semibold">SHIPMENT RECORDED</Text>
                <Text as="p">Carrier: {savedShipment.carrier}</Text>
                <Text as="p">Tracking: {savedShipment.trackingNumber || "none entered"}</Text>
                <Text as="p">Packages: {savedShipment.packageCount ?? "—"}</Text>
                <Text as="p">Ship date: {formatShipDate(savedShipment.shipDate)}</Text>
                {showFinancials ? <Text as="p">Actual shipping cost: {savedShipment.actualShippingCost != null ? `$${money(savedShipment.actualShippingCost)}` : "not entered"}</Text> : null}
                <Text as="p" tone="subdued">Recorded by: {savedShipment.recordedBy || "staff"} · Recorded at: {savedShipment.recordedAt ? new Date(savedShipment.recordedAt).toLocaleString() : "—"}</Text>
              </div>
            ) : (
            <details style={{ marginTop: 6 }}>
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>Record shipment</summary>
              <Form method="post">
                <input type="hidden" name="intent" value="recordShipment" />
                <input type="hidden" name="jobId" value={job.id} />
                <BlockStack gap="100">
                  <input name="carrier" placeholder="Carrier (UPS, FedEx, USPS…) *" required style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <input name="trackingNumber" placeholder="Tracking number" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <input name="packageCount" type="number" min={1} defaultValue={1} placeholder="Packages *" required style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <input name="shipDate" type="date" required style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <input name="actualShippingCost" type="number" min={0} step="0.01" placeholder="Actual shipping cost $ (blank if not known)" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <Button submit size="slim">Save shipment</Button>
                </BlockStack>
              </Form>
            </details>
            )}
            {/* 2026-11-14 LIVE QA: a saved pickup is shown read-only from the loader (survives refresh); the blank form is offered only while none is saved. */}
            {savedPickup ? (
              <div style={{ marginTop: 6, padding: 8, borderRadius: 8, border: "1px solid #9fd5b0", background: "#f1faf3" }}>
                <Text as="p" fontWeight="semibold">CUSTOMER PICKUP RECORDED</Text>
                <Text as="p">Picked up by: {savedPickup.pickedUpBy || "not entered"}</Text>
                <Text as="p">Pickup date/time: {savedPickup.pickedUpAt ? new Date(savedPickup.pickedUpAt).toLocaleString() : "—"}</Text>
                {savedPickup.note ? <Text as="p">Note: {savedPickup.note}</Text> : null}
                <Text as="p" tone="subdued">Recorded by: {savedPickup.recordedBy || "staff"} · Recorded at: {savedPickup.recordedAt ? new Date(savedPickup.recordedAt).toLocaleString() : "—"}</Text>
              </div>
            ) : (
            <details style={{ marginTop: 6 }}>
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>Record customer pickup</summary>
              <Form method="post">
                <input type="hidden" name="intent" value="recordPickup" />
                <input type="hidden" name="jobId" value={job.id} />
                <BlockStack gap="100">
                  <input name="pickedUpBy" placeholder="Picked up by (optional)" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <input name="pickupNote" placeholder="Note (optional)" style={{ padding: 6, borderRadius: 6, border: "1px solid #bbb" }} />
                  <Button submit size="slim">Save pickup (now)</Button>
                </BlockStack>
              </Form>
            </details>
            )}
          </div>

          <div style={{ minWidth: 320, flex: 2 }}>
            <Form method="post">
              <input type="hidden" name="intent" value="updateJob" />
              <input type="hidden" name="jobId" value={job.id} />
              <BlockStack gap="200">
                <InlineStack gap="200">
                  <div style={{ minWidth: 160 }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Priority</label>
                    <select name="priority" defaultValue={job.priority || "normal"} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                      {priorityOptions.map((priority) => <option key={priority.value} value={priority.value}>{priority.label}</option>)}
                    </select>
                  </div>
                  <FormTextField label="Due date" name="dueDate" type="date" defaultValue={safeDateInput(job.dueDate)} autoComplete="off" />
                  <FormTextField label="Assigned to" name="assignedTo" defaultValue={job.assignedTo || ""} autoComplete="off" />
                </InlineStack>
                <FormTextField label="Job ticket" name="assetInboxKey" defaultValue={job.assetInboxKey || job.jobTicket || ""} autoComplete="off" helpText="Use this exact ticket in Google Drive folders, VersaWorks, RasterLink, and print file names." />
                <FormTextField label="Drive / asset folder URL" name="assetFolderUrl" defaultValue={job.assetFolderUrl || ""} autoComplete="off" />
                <FormTextField label="Source folder URL / customer upload folder" name="sourceFolderUrl" defaultValue={job.sourceFolderUrl || ""} autoComplete="off" />
                <FormTextField label="Product image URL" name="productImageUrl" defaultValue={job.productImageUrl || ""} autoComplete="off" />
                <FormTextField label="Artwork URL" name="artworkUrl" defaultValue={job.artworkUrl || ""} autoComplete="off" />
                <FormTextField label="Proof URL" name="proofUrl" defaultValue={job.proofUrl || ""} autoComplete="off" />
                <FormTextField label="Print file URL" name="printFileUrl" defaultValue={job.printFileUrl || ""} autoComplete="off" />
                <FormTextField label="Internal notes" name="internalNotes" defaultValue={job.internalNotes || ""} multiline={3} autoComplete="off" />
                <FormTextField label="Customer notes" name="customerNotes" defaultValue={job.customerNotes || ""} multiline={2} autoComplete="off" />
                <Button submit>Save job details</Button>
              </BlockStack>
            </Form>
          </div>
        </InlineStack>

        <InlineStack gap="300" align="start" wrap>
          <div style={{ minWidth: 280, flex: 1 }}>
            <Card>
              <BlockStack gap="200">
                <Text as="h4" variant="headingSm">QC</Text>
                {(() => {
                  const qcChecks = (job.checklistItems || []).filter((check: any) => check.section === "qc");
                  // 2026-11-12: per item, from the structured QC / reprint columns (a reprint
                  // clears the current QC, so a stale PASS is never shown as current).
                  const itemStates = (job.items || []).map((item: any) => ({ item, qc: itemQcState(item, job.events || []), reprint: itemReprintSummary(item) }));
                  const allPass = itemStates.length > 0 && itemStates.every((state: any) => state.qc.status === "pass");
                  const anyRecorded = itemStates.some((state: any) => state.qc.status !== "none");
                  const stepDone = qcChecks.some((check: any) => check.completed);
                  const disagree = (stepDone && anyRecorded && !allPass) || (!stepDone && allPass);
                  return (
                    <BlockStack gap="100">
                      <Text as="p">
                        <b>QC step:</b>{" "}
                        {qcChecks.length ? qcChecks.map((check: any) => `${check.label} — ${check.completed ? `marked complete${check.completedBy ? ` by ${check.completedBy}` : ""}` : "not yet"}`).join("; ") : "no QC step on this job's checklist"}
                      </Text>
                      {!itemStates.length ? <Text as="p">No items on this job.</Text> : null}
                      {itemStates.map(({ item, qc, reprint }: any) => (
                        <BlockStack gap="050" key={`qc-${item.id}`}>
                          <Text as="p" fontWeight="semibold">{item.itemTicket || item.productTitle || "Item"}</Text>
                          <Text as="p">
                            <b>CURRENT QC STATUS:</b>{" "}
                            {qc.status === "pending_reprint" ? <Badge tone="attention">{QC_REQUIRED_AFTER_REPRINT}</Badge> : qc.status === "none" ? "No QC recorded yet (use QC / Reprint / Revision on the item)" : `${qc.label}${qc.by ? ` — ${qc.by}` : ""}${qc.at ? ` at ${new Date(qc.at).toLocaleString()}` : ""}`}
                          </Text>
                          {reprint ? (
                            <Text as="p">
                              <b>MOST RECENT REPRINT:</b> REPRINT RECORDED — Reason: {reprint.reason} · Recorded by: {reprint.by || "staff"} · Recorded at: {reprint.at ? new Date(reprint.at).toLocaleString() : "—"}
                            </Text>
                          ) : null}
                        </BlockStack>
                      ))}
                      {disagree ? <Badge tone="critical">QC step and recorded QC result disagree — confirm with the operator before completing this job</Badge> : null}
                    </BlockStack>
                  );
                })()}
              </BlockStack>
            </Card>
            <Card>
              <BlockStack gap="200">
                <Text as="h4" variant="headingSm">Checklist</Text>
                {!(job.checklistItems || []).length ? <Text as="p" tone="subdued">No checklist items for this job.</Text> : null}
                {(job.checklistItems || []).map((check: any) => (
                  <Form method="post" key={check.id}>
                    <input type="hidden" name="intent" value="toggleChecklist" />
                    <input type="hidden" name="jobId" value={job.id} />
                    <input type="hidden" name="checklistId" value={check.id} />
                    <input type="hidden" name="completed" value={check.completed ? "false" : "true"} />
                    <Checkbox label={`${CHECKLIST_SECTION_LABEL[check.section] || check.section} — ${check.label}`} checked={check.completed} onChange={() => {}} />
                    <Button submit>{check.completed ? "Undo" : "Complete"}</Button>
                  </Form>
                ))}
              </BlockStack>
            </Card>
          </div>

          <div style={{ minWidth: 360, flex: 1 }}>
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="h4" variant="headingSm">Asset Manager</Text>
                  <Badge>{(job.files || []).length} file(s)</Badge>
                </InlineStack>

                <BlockStack gap="100">
                  <Text as="p" tone="subdued">Job ticket: {job.jobTicket || "Not assigned"}</Text>
                    {/* 15D.1: source traceability */}
                    <Text as="p" tone="subdued">
                      Source: {String(job.quoteId || "").startsWith("shopify_order_") ? `Shopify order ${job.quoteNumber || ""}` : String(job.quoteId || "").startsWith("manual_") ? "Manual admin" : job.quoteId ? "ERP quote" : "Unlinked"}
                      {job.quoteId && !String(job.quoteId).startsWith("shopify_order_") && !String(job.quoteId).startsWith("manual_") ? <> — <a href={`/app/quotes?quote=${job.quoteId}`}>{job.quoteId.slice(0, 8)}…</a></> : null}
                    </Text>
                  <Text as="p" tone="subdued">Drive folder: {job.assetFolderUrl ? "Linked" : "Not linked"}</Text>
                  <Text as="p" tone="subdued">Source folder: {job.sourceFolderUrl ? "Linked" : "Not linked"}</Text>
                  <Text as="p" tone="subdued">Main product image: {job.productImageUrl ? "Linked" : "Not linked"}</Text>
                  <Text as="p" tone="subdued">Main artwork: {job.artworkUrl ? "Linked" : "Not linked"}</Text>
                  <Text as="p" tone="subdued">Current proof: {job.proofUrl ? "Linked" : "Not linked"}</Text>
                  <Text as="p" tone="subdued">Print file: {job.printFileUrl ? "Linked" : "Not linked"}</Text>
                </BlockStack>

                {(job.files || []).length ? (job.files || []).map((file: any) => (
                  <Card key={file.id}>
                    <BlockStack gap="200">
                      <InlineStack align="space-between" blockAlign="start">
                        <BlockStack gap="050">
                          {/* 6A: only a real http(s)/app URL becomes a link. A state
                              sentinel renders as operator state, never as artwork. */}
                          <Text as="p" fontWeight="bold">
                            {isFetchableAssetUrl(file.fileUrl)
                              ? <a href={file.fileUrl} target="_blank" rel="noreferrer">{file.fileName}</a>
                              : <>{file.fileName} — <Text as="span" tone={String(file.fileUrl || "").startsWith("gso:nas-print-file/") ? "subdued" : "critical"}>{assetStateLabel(file.fileUrl)}</Text></>}
                          </Text>
                          <Text as="p" tone="subdued">{file.fileType} | {assetRoleLabel(file.assetRole || "reference")} | {sourceLabel(file.assetSource || "manual")} | {new Date(file.createdAt).toLocaleString()}</Text>
                          {file.sourceRef ? <Text as="p" tone="subdued">Source ref: {file.sourceRef}</Text> : null}
                        </BlockStack>
                        <Badge>{file.fileType}</Badge>
                      </InlineStack>

                      {isImageUrl(file.fileUrl) ? (
                        <img src={file.fileUrl} alt={file.fileName} style={{ width: "100%", maxHeight: 180, objectFit: "contain", border: "1px solid #ddd", borderRadius: 10, background: "#fafafa" }} />
                      ) : isPdfUrl(file.fileUrl) ? (
                        <div style={{ padding: 12, border: "1px solid #ddd", borderRadius: 10, background: "#fafafa" }}>
                          <Text as="p">PDF attached. Open the link to view or print.</Text>
                        </div>
                      ) : null}

                      {file.notes ? <Text as="p" tone="subdued">{file.notes}</Text> : null}

                      <InlineStack gap="150" wrap>
                        {["productImage", "artwork", "proof", "printFile"].map((role) => (
                          <Form method="post" key={`${file.id}-${role}`}>
                            <input type="hidden" name="intent" value="setFileRole" />
                            <input type="hidden" name="jobId" value={job.id} />
                            <input type="hidden" name="fileId" value={file.id} />
                            <input type="hidden" name="assetRole" value={role} />
                            <Button submit>{assetRoleLabel(role)}</Button>
                          </Form>
                        ))}
                        <Form method="post">
                          <input type="hidden" name="intent" value="deleteFile" />
                          <input type="hidden" name="jobId" value={job.id} />
                          <input type="hidden" name="fileId" value={file.id} />
                          <Button submit tone="critical">Remove</Button>
                        </Form>
                      </InlineStack>
                    </BlockStack>
                  </Card>
                )) : <Text as="p" tone="subdued">No assets linked yet. Add artwork, PDF, proof, image, dieline, or print file URLs below.</Text>}

                <Form method="post">
                  <input type="hidden" name="intent" value="addFile" />
                  <input type="hidden" name="jobId" value={job.id} />
                  <BlockStack gap="150">
                    <FormTextField label="File name" name="fileName" autoComplete="off" />
                    <InlineStack gap="200">
                      <div style={{ flex: 1 }}>
                        <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>File type</label>
                        <select name="fileType" defaultValue="artwork" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                          {fileTypeOptions.map((fileType) => <option key={fileType.value} value={fileType.value}>{fileType.label}</option>)}
                        </select>
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Source</label>
                        <select name="assetSource" defaultValue="google_drive" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                          {assetSourceOptions.map((source) => <option key={source.value} value={source.value}>{source.label}</option>)}
                        </select>
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Use as</label>
                        <select name="assetRole" defaultValue="artwork" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                          <option value="reference">Reference only</option>
                          <option value="productImage">Product image</option>
                          <option value="artwork">Main artwork</option>
                          <option value="proof">Current proof</option>
                          <option value="printFile">Print file</option>
                        </select>
                      </div>
                    </InlineStack>
                    <FormTextField label="File URL / PDF / artwork link" name="fileUrl" autoComplete="off" helpText="Paste a Shopify Files, Google Drive, Dropbox, Cloudinary, S3, or public artwork link." />
                    <FormTextField label="Source reference optional" name="sourceRef" autoComplete="off" helpText="Example: email subject, Zakeke design ID, Google Drive file ID, VersaWorks job name, RasterLink job name." />
                    <FormTextField label="Notes" name="fileNotes" autoComplete="off" />
                    <Button submit variant="primary">Add asset link</Button>
                  </BlockStack>
                </Form>
              </BlockStack>
            </Card>
          </div>

          <div style={{ minWidth: 320, flex: 1 }}>
            <Card>
              <BlockStack gap="200">
                <Text as="h4" variant="headingSm">Event log / notes</Text>
                <Form method="post">
                  <input type="hidden" name="intent" value="addNote" />
                  <input type="hidden" name="jobId" value={job.id} />
                  <FormTextField label="Add production note" name="note" autoComplete="off" />
                  <Button submit>Add note</Button>
                </Form>
                {(job.events || []).slice(0, 3).map((event: any) => (
                  <Text as="p" key={event.id} tone="subdued">{new Date(event.createdAt).toLocaleString()}: {event.message}</Text>
                ))}
                {(job.events || []).length > 3 ? (
                  <details>
                    <summary style={{ cursor: "pointer", fontSize: 12, color: "#6b7280" }}>{`Older events (${(job.events || []).length - 3} more of the last ${(job.events || []).length})`}</summary>
                    {(job.events || []).slice(3).map((event: any) => (
                      <Text as="p" key={event.id} tone="subdued">{new Date(event.createdAt).toLocaleString()}: {event.message}</Text>
                    ))}
                  </details>
                ) : null}
              </BlockStack>
            </Card>
          </div>
        </InlineStack>
      </BlockStack>
    </Card>
  );
}

export default function ProductionBoard() {
  const { jobs, quotes, materials, manualRequestId, manualFamilies, manualFinishes, linkTargets, showFinancials = true } = useLoaderData<any>();
  const actionData = useActionData<any>();
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";

  const quoteOptions = [
    { label: "Choose approved / paid quote", value: "" },
    ...quotes.map((quote: any) => ({
      label: `${quote.company || quote.customerName || quote.email || quote.id} | ${quote.status} | ${quote.items?.length || 0} item(s)`,
      value: quote.id,
    })),
  ];

  // SIMPLE MODE (2026-11-14): "Open advanced view" from a job workspace lands
  // here with ?job=<id> — display filter only, the loader and actions are unchanged.
  const [searchParams] = useSearchParams();
  const focusJobId = searchParams.get("job");
  const visibleJobs = focusJobId ? jobs.filter((job: any) => String(job.id) === focusJobId) : jobs;
  const actionFeedback = friendlyMessage(actionData?.message);

  const statusGroups = productionStatuses
    .map((status) => ({ ...status, jobs: visibleJobs.filter((job: any) => job.status === status.value) }))
    .filter((group) => group.jobs.length || (!focusJobId && ["new", "prepress", "printing", "qc", "completed"].includes(group.value)));

  return (
    <Page title="Production — Advanced View" subtitle="The full job record: create jobs, costs, files, materials, links and history. Day-to-day work happens on the simple Production Board.">
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="100">
                  <Text as="h2" variant="headingMd">Create production job</Text>
                  <Text as="p" tone="subdued">Production jobs snapshot quote items, variants, quantities, images, recipes, file links, and pricing/cost data.</Text>
                </BlockStack>
                <InlineStack gap="200">
                  <Badge>{`${jobs.length} active job(s)`}</Badge>
                  <Form method="post">
                    <input type="hidden" name="intent" value="backfillTickets" />
                    <Button submit>Backfill tickets</Button>
                  </Form>
                </InlineStack>
              </InlineStack>
              {actionData?.message ? (
                <div>
                  <Text as="p" tone={actionData.ok ? "success" : "critical"} fontWeight="semibold">{actionFeedback.primary}</Text>
                  {actionFeedback.detail ? <details><summary style={{ cursor: "pointer", fontSize: 12, color: "#6b7280" }}>Details</summary><Text as="p" tone="subdued" variant="bodySm">{actionFeedback.detail}</Text></details> : null}
                </div>
              ) : null}
              {focusJobId ? (
                <InlineStack gap="300" blockAlign="center">
                  <Badge tone="info">Advanced view — showing one job</Badge>
                  <Link to={jobWorkspaceHref(focusJobId)}>Back to the job page</Link>
                  <Link to={CLASSIC_PRODUCTION_HREF}>Show all jobs</Link>
                </InlineStack>
              ) : <Link to={SIMPLE_BOARD_HREF}>Open the simple Production Board</Link>}
              <Form method="post">
                <input type="hidden" name="intent" value="createFromQuote" />
                <InlineStack gap="300" blockAlign="end">
                  <div style={{ minWidth: 360, flex: 1 }}>
                    <label style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Approved / paid quote</label>
                    <select name="quoteId" defaultValue="" style={{ width: "100%", padding: 8, borderRadius: 8, border: "1px solid #bbb" }}>
                      {quoteOptions.map((quote) => <option key={quote.value} value={quote.value}>{quote.label}</option>)}
                    </select>
                  </div>
                  <Button submit variant="primary" loading={busy}>Create from quote</Button>
                </InlineStack>
              </Form>
              <Text as="p" tone="subdued">Slack alerts are sent automatically when the production Slack webhook has been configured by the administrator.</Text>

              {actionData?.manualJob ? (
                <div style={{ border: "1px solid #86efac", background: "#f0fdf4", borderRadius: 10, padding: 12 }}>
                  <Text as="p" fontWeight="semibold">Manual job ready — name your artwork with the ticket and drop it into Prints For Today:</Text>
                  <Text as="p" tone="subdued">Or create a folder inside Prints For Today whose name starts with the job ticket and save the files in it — they are renamed with the item ticket and routed automatically.</Text>
                  <p style={{ margin: "6px 0 0", fontFamily: "monospace" }}>
                    Job ticket: <b>{actionData.manualJob.jobTicket}</b> · Item ticket: <b>{actionData.manualJob.itemTicket}</b> · Machine: {actionData.manualJob.machine || "—"}
                  </p>
                  {(actionData.manualJob.itemCount || 1) > 1 ? (
                    <div style={{ margin: "6px 0 0", fontFamily: "monospace", fontSize: 12 }}>
                      <div>{actionData.manualJob.itemCount} items — start each print file name with its item ticket:</div>
                      {(actionData.manualJob.itemTickets || []).map((line: string) => <div key={line}>{line}</div>)}
                    </div>
                  ) : null}
                  {actionData.manualJob.suggestedFileName && (actionData.manualJob.itemCount || 1) === 1 ? (
                    <p style={{ margin: "6px 0 0", fontFamily: "monospace" }}>
                      {actionData.manualJob.suggestedFileName}{" "}
                      <Button size="micro" onClick={() => copyText(actionData.manualJob.suggestedFileName)}>Copy Print File Name</Button>
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* 15H.4B: manual / walk-in / internal job — permanent GSO
                  ticket with NO Shopify order, quote, or payment required. */}
              <details style={{ border: "1px solid #d1d5db", borderRadius: 10, padding: 12 }}>
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>New Manual Job (walk-in / internal / test — no order or quote needed)</summary>
                <Form method="post">
                  <input type="hidden" name="intent" value="createManualJob" />
                  <input type="hidden" name="requestId" value={manualRequestId} />
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, marginTop: 10 }}>
                    <label>Job / customer name *<input name="customerName" required style={manualInput} placeholder="Walk-in — Jane D." /></label>
                    <label>Item / product name *<input name="itemTitle" required style={manualInput} placeholder="4x5 bag labels" /></label>
                    <label>Quantity *<input name="quantity" type="number" min="1" step="1" required style={manualInput} /></label>
                    <label>Production family
                      <select name="family" defaultValue="default" style={manualInput}>
                        {manualFamilies.map((family: any) => <option key={family.value} value={family.value}>{family.label}</option>)}
                      </select>
                    </label>
                    <label>Finish / requirement
                      <select name="finish" defaultValue="CMYK" style={manualInput}>
                        {manualFinishes.map((finish: string) => <option key={finish} value={finish}>{finish}</option>)}
                      </select>
                    </label>
                    <label>Printer
                      <select name="printer" defaultValue="auto" style={manualInput}>
                        <option value="auto">Auto (routing rules)</option>
                        <option value="mimaki">Mimaki UCJV300 (CMYK + White)</option>
                        <option value="roland">Roland LG-640</option>
                      </select>
                    </label>
                    <label>SKU (optional)<input name="sku" style={manualInput} /></label>
                    <label>Size (optional)<input name="size" style={manualInput} placeholder='4" x 5"' /></label>
                    <label>Due date (optional)<input name="dueDate" type="date" style={manualInput} /></label>
                    <label>Reference # (invoice / PO, optional)<input name="reference" style={manualInput} placeholder="QuickBooks invoice 1270" /></label>
                    <label>Customer email (optional)<input name="email" type="email" style={manualInput} /></label>
                    <label>Customer phone (optional)<input name="phone" style={manualInput} /></label>
                  </div>
                  <label style={{ display: "block", marginTop: 10 }}>More items on this job (optional) — one per line: name | quantity
                    <textarea name="moreItems" rows={3} style={{ ...manualInput, width: "100%" }} placeholder={"SHORTCAKES pouch | 500\nMIXED BERRIES pouch | 250"} />
                  </label>
                  <Text as="p" tone="subdued">Each line becomes its own item ticket on the same job, with the family, finish, printer and size chosen above. Leave the quantity off to use the quantity above. Up to 50 items per job.</Text>
                  <label style={{ display: "block", marginTop: 10 }}>Notes (optional)
                    <textarea name="itemNotes" rows={2} style={{ ...manualInput, width: "100%" }} placeholder="Specialty details, finishing instructions…" />
                  </label>
                  <div style={{ marginTop: 10 }}>
                    <Button submit variant="primary" loading={busy}>Create Manual Job</Button>
                  </div>
                  <Text as="p" tone="subdued">Auto sends CMYK and CMYK + Gloss to the Mimaki, and White + Gloss to the Roland. For White alone, Auto picks the less busy press only when machine load is complete — otherwise choose Mimaki or Roland.</Text>
                </Form>
              </details>
            </BlockStack>
          </Card>
        </Layout.Section>

        {statusGroups.map((group) => (
          <Layout.Section key={group.value}>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">{group.label}</Text>
                <Badge>{group.jobs.length}</Badge>
              </InlineStack>
              {group.jobs.length ? group.jobs.map((job: any) => <JobCard key={job.id} job={job} materials={materials || []} linkTargets={linkTargets || []} showFinancials={showFinancials} />) : <Card><Text as="p" tone="subdued">No jobs in this stage.</Text></Card>}
            </BlockStack>
          </Layout.Section>
        ))}
      </Layout>
    </Page>
  );
}
