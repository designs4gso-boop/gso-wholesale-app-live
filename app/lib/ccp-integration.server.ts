// CCP application integration (Phase 1, 2026-12-14) — authentication, limits
// and the read-only job / item views for /api/integration/v1/*.
//
// READ-ONLY BY CONSTRUCTION. Every database call made for these endpoints goes
// through `ccpReadOnlyDb()` — the same read-only facade the print-intake dry
// run uses: reads pass through, every write / transaction / raw statement is
// not executed. Nothing here allocates a ticket, changes a job or routes a
// file (rate limits are kept in memory). The one write the endpoints make is
// the credential usage audit, which lives in ccp-integration-audit.server.ts
// and touches only the agent security log and the credential's "last used".
//
// Authentication reuses the AgentApiCredential record and its crypto helpers
// (Bearer tokenId.secret, timestamp, HMAC-SHA256). Two differences from the
// sales-agent endpoints, both deliberate:
//   * the signature also covers the HTTP method and the path + query, so a
//     signed GET can not be replayed against another ticket;
//   * the scope must be explicit (jobs:read / filenames:validate).
// The shop-wide RIP upload token is never accepted here.

import liveDb from "../db.server";
import crypto from "node:crypto";

import { AGENT_TIMESTAMP_TOLERANCE_MS, parseAgentBearer, sha256Hex, timingSafeEqualString } from "./agent-security.server";
import { recordCcpUsage } from "./ccp-integration-audit.server";
import { CCP_INTERFACE_VERSION } from "./ccp-integration-scopes";
import { readOnlyIntakeDb } from "./print-intake-dry-run.server";
import { intakeContentHash } from "./print-intake-review.server";
import { assignedMachineOf, buildRunSuffix, isClosedIntakeJobStatus, needsGlossLayer, needsWhiteLayer } from "./print-intake-routing.server";
import { jobSourceType } from "./production-job-source.server";
import { staffStatusLabel } from "./production-status-vocabulary";

export const CCP_RATE_LIMIT_PER_MINUTE = 60;
export const CCP_RATE_LIMIT_PER_HOUR = 1000;
export const CCP_AUTH_FAILURE_LIMIT = 20;
export const CCP_AUTH_FAILURE_WINDOW_MS = 5 * 60 * 1000;
export const CCP_MAX_BODY_BYTES = 8 * 1024;
export const CCP_MAX_LIST_ROWS = 100;

export const CCP_JOB_TICKET_EXACT_RE = /^GSO-\d{8}-\d{4}$/;
export const CCP_ITEM_TICKET_EXACT_RE = /^GSO-\d{8}-\d{4}-\d{2}$/;

/** The only database handle the integration endpoints use. */
export function ccpReadOnlyDb() {
  return readOnlyIntakeDb(liveDb as any);
}

export function ccpJson(data: Record<string, unknown>, status = 200, headers: Record<string, string> = {}) {
  return Response.json({ interfaceVersion: CCP_INTERFACE_VERSION, ...data }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function ccpError(status: number, code: string, message: string, headers: Record<string, string> = {}) {
  return ccpJson({ ok: false, error: { code, message } }, status, headers);
}

/** A ticket as the ERP stores it: upper case, `_` read as `-`, nothing else changed. */
export function normalizeTicket(value: unknown): string {
  return String(value || "").trim().toUpperCase().replace(/_/g, "-");
}

// ---------- signature ----------

/** What a CCP application signs: "<timestamp>.<METHOD>.<path + query>.<raw body>". */
export function ccpSigningString(timestamp: string, method: string, pathAndQuery: string, rawBody: string) {
  return `${timestamp}.${method.toUpperCase()}.${pathAndQuery}.${rawBody}`;
}

export function ccpSignature(tokenSecret: string, timestamp: string, method: string, pathAndQuery: string, rawBody: string) {
  return crypto.createHmac("sha256", tokenSecret).update(ccpSigningString(timestamp, method, pathAndQuery, rawBody)).digest("hex");
}

/** Unix seconds or milliseconds only (digits), inside the shared ±5 minute window. */
export function parseCcpTimestamp(value: string, now = Date.now()): number | null {
  if (!/^\d{10,13}$/.test(String(value || "").trim())) return null;
  let timestamp = Number(value);
  if (timestamp < 1e11) timestamp *= 1000;
  return Math.abs(now - timestamp) <= AGENT_TIMESTAMP_TOLERANCE_MS ? timestamp : null;
}

// ---------- in-memory limits (no database writes) ----------

const requestTimes = new Map<string, number[]>();
const failureTimes = new Map<string, number[]>();

function recent(store: Map<string, number[]>, key: string, windowMs: number, now: number) {
  const kept = (store.get(key) || []).filter((at) => now - at < windowMs);
  store.set(key, kept);
  return kept;
}

function noteFailure(key: string, now: number) {
  recent(failureTimes, key, CCP_AUTH_FAILURE_WINDOW_MS, now).push(now);
}

/** Test hook: forget every counter. */
export function resetCcpLimits() {
  requestTimes.clear();
  failureTimes.clear();
}

// ---------- authentication ----------

export type CcpCaller = { credentialId: string; shop: string; agentId: string; agentName: string; scopes: string[] };
export type CcpAuthResult = { ok: true; caller: CcpCaller } | { ok: false; response: Response };

/** Audit the outcome of an authorised request and hand the response back. */
export async function ccpFinish(request: Request, caller: CcpCaller, capability: string, response: Response, ticket?: string | null, code?: string | null): Promise<Response> {
  await recordCcpUsage({ request, who: caller, capability, httpStatus: response.status, code: code || null, ticket: ticket || null, authorized: true });
  return response;
}

function scopeList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string").map((entry) => entry.trim().toLowerCase()).filter(Boolean) : [];
}

/**
 * Authenticate one integration request for one scope. Reads the credential
 * through the read-only facade; never writes. A refusal never says which part
 * of the credential was wrong.
 */
export async function authenticateCcpRequest(request: Request, rawBody: string, requiredScope: string, now = Date.now()): Promise<CcpAuthResult> {
  const refuse = (status: number, code: string, message: string, headers: Record<string, string> = {}): CcpAuthResult => ({ ok: false, response: ccpError(status, code, message, headers) });
  const bearer = parseAgentBearer(request.headers.get("authorization"));
  const timestamp = (request.headers.get("x-gso-agent-timestamp") || "").trim();
  const signature = (request.headers.get("x-gso-agent-signature") || "").trim();
  const failureKey = bearer ? `token:${bearer.tokenId.slice(0, 80)}` : "anonymous";
  if (recent(failureTimes, failureKey, CCP_AUTH_FAILURE_WINDOW_MS, now).length >= CCP_AUTH_FAILURE_LIMIT) {
    return refuse(429, "too_many_failed_attempts", "Too many refused requests. Try again later.", { "Retry-After": "300" });
  }
  const unauthenticated = () => {
    noteFailure(failureKey, now);
    return refuse(401, "invalid_authentication", "Invalid application authentication.");
  };
  if (!bearer || !timestamp || !signature) return unauthenticated();

  const db = ccpReadOnlyDb().client as any;
  const credentials = await db.agentApiCredential.findMany({ where: { tokenId: bearer.tokenId, isActive: true }, take: 2 });
  if (!Array.isArray(credentials) || credentials.length !== 1) return unauthenticated();
  const credential = credentials[0];
  // From here the credential is known, so refusals are audited against it. The
  // failure brake above bounds how many such rows one token id can produce.
  const who = { credentialId: String(credential.id), shop: String(credential.shop), agentId: String(credential.agentId || ""), agentName: String(credential.agentName || "") };
  const audited = async (result: CcpAuthResult, httpStatus: number, code: string) => {
    await recordCcpUsage({ request, who, capability: requiredScope, httpStatus, code, authorized: false });
    return result;
  };
  if (credential.revokedAt || credential.isActive === false) {
    noteFailure(failureKey, now);
    return audited(refuse(403, "credential_revoked", "This credential is disabled."), 403, "credential_revoked");
  }
  if (!timingSafeEqualString(sha256Hex(bearer.tokenSecret), String(credential.tokenHash || ""))) return audited(unauthenticated(), 401, "invalid_secret");
  if (!parseCcpTimestamp(timestamp, now)) return audited(unauthenticated(), 401, "invalid_timestamp");
  const url = new URL(request.url);
  const expected = ccpSignature(bearer.tokenSecret, timestamp, request.method, `${url.pathname}${url.search}`, rawBody);
  if (!timingSafeEqualString(expected, signature.toLowerCase())) return audited(unauthenticated(), 401, "invalid_signature");

  // Every authenticated request uses allowance, including one refused for its
  // scope — so the audit rows a credential can produce are bounded by its rate limit.
  const minute = recent(requestTimes, `m:${credential.id}`, 60 * 1000, now);
  const hour = recent(requestTimes, `h:${credential.id}`, 60 * 60 * 1000, now);
  if (minute.length >= CCP_RATE_LIMIT_PER_MINUTE || hour.length >= CCP_RATE_LIMIT_PER_HOUR) {
    return refuse(429, "rate_limited", "Rate limit reached. Try again later.", { "Retry-After": minute.length >= CCP_RATE_LIMIT_PER_MINUTE ? "60" : "600" });
  }
  minute.push(now);
  hour.push(now);

  const scopes = scopeList(credential.scopes);
  if (!scopes.includes(requiredScope)) return audited(refuse(403, "missing_scope", `This credential does not carry the ${requiredScope} scope.`), 403, "missing_scope");

  return { ok: true, caller: { credentialId: String(credential.id), shop: String(credential.shop), agentId: String(credential.agentId || ""), agentName: String(credential.agentName || ""), scopes } };
}

// ---------- read-only views ----------
// Explicit `select` lists: customer contact details, addresses, prices, costs,
// payment and notes are never loaded, so they can never be returned.
// 2026-12-14 (owner approved): ONE customer display label so staff can
// recognise the job — the company name, or the customer name when the job has
// no company. No e-mail, phone, address or any other customer field.

const JOB_SELECT = {
  id: true, jobTicket: true, quoteId: true, orderGid: true, company: true, customerName: true, status: true, priority: true, dueDate: true, promisedDate: true, rushRequested: true,
  proofStatus: true, proofSentAt: true, proofApprovedAt: true, proofRejectedAt: true, active: true, createdAt: true, updatedAt: true,
} as const;

const ITEM_SELECT = {
  id: true, jobId: true, itemTicket: true, ripJobName: true, suggestedFileName: true, productTitle: true, variantTitle: true, sku: true, quantity: true,
  selectedFinish: true, materialSummary: true, machineSummary: true, sortOrder: true, qcResult: true, reorderArtworkMode: true,
} as const;

const FILE_SELECT = {
  id: true, fileName: true, originalFileName: true, fileUrl: true, fileType: true, assetRole: true, assetSource: true, sourceRef: true, productionJobItemId: true, createdAt: true,
} as const;

const INTAKE_SELECT = {
  originalFilename: true, routedFilename: true, fileHashSha256: true, status: true, reviewReason: true, printer: true, authoritativeTicket: true, productionJobItemId: true,
  revisionNumber: true, reprintNumber: true, attemptNumber: true, receivedAt: true,
} as const;

const iso = (value: unknown) => (value ? new Date(value as any).toISOString() : null);

const LAYER_SUFFIX: Record<string, string> = { cmyk: "_cmyk", white: "_w", gloss: "_g" };

/** Layers the item's ERP data calls for (CMYK always; white / gloss from the same helpers intake routing uses). */
export function itemLayers(item: { selectedFinish?: string | null; materialSummary?: string | null; machineSummary?: string | null }): string[] {
  const spec = { selectedFinish: item.selectedFinish ?? null, materialSummary: item.materialSummary ?? null, machineSummary: item.machineSummary ?? null } as any;
  return ["cmyk", ...(needsWhiteLayer(spec) ? ["white"] : []), ...(needsGlossLayer(spec) ? ["gloss"] : [])];
}

function fileView(file: any, itemTicketById: Map<string, string>) {
  const url = String(file.fileUrl || "");
  return {
    fileName: file.fileName,
    originalFileName: file.originalFileName || null,
    fileType: file.fileType,
    role: file.assetRole,
    source: file.assetSource,
    sourceRef: file.sourceRef || null,
    itemTicket: file.productionJobItemId ? itemTicketById.get(String(file.productionJobItemId)) || null : null,
    url: /^https:\/\//i.test(url) ? url : null, // internal ERP paths are not usable outside the ERP
    createdAt: iso(file.createdAt),
  };
}

function intakeView(row: any) {
  const run = { revision: Number(row.revisionNumber) || 1, reprint: Number(row.reprintNumber) || 0, attempt: Number(row.attemptNumber) || 1 };
  return {
    originalFileName: row.originalFilename,
    routedName: row.routedFilename || null,
    press: row.printer || null,
    status: row.status,
    reviewReason: row.reviewReason || null,
    ticket: row.authoritativeTicket || null,
    run,
    runMark: buildRunSuffix(run).replace(/^__/, ""),
    contentSha256: intakeContentHash(row.fileHashSha256) || null,
    receivedAt: iso(row.receivedAt),
  };
}

function itemView(item: any, jobTicket: string | null, files: any[], intake: any[], itemTicketById: Map<string, string>) {
  const layers = itemLayers(item);
  const ticket = String(item.itemTicket || "").toUpperCase();
  return {
    itemTicket: item.itemTicket,
    jobTicket,
    line: (Number(item.sortOrder) || 0) + 1,
    product: { title: item.productTitle, variant: item.variantTitle || null, sku: item.sku || null },
    quantity: item.quantity,
    specifications: {
      finish: item.selectedFinish || null,
      material: item.materialSummary || null,
      press: assignedMachineOf(item),
      layers,
      layerSuffixes: layers.map((layer) => LAYER_SUFFIX[layer]),
    },
    productionFile: { suggestedFileName: item.suggestedFileName || null, ripJobName: item.ripJobName || null },
    qcResult: item.qcResult || null,
    reorderArtworkMode: item.reorderArtworkMode || null,
    files: files.filter((file) => String(file.productionJobItemId || "") === String(item.id)).map((file) => fileView(file, itemTicketById)),
    intakeFiles: intake
      .filter((row) => (row.productionJobItemId ? String(row.productionJobItemId) === String(item.id) : Boolean(ticket) && String(row.authoritativeTicket || "").toUpperCase() === ticket))
      .map(intakeView),
  };
}

/** The single customer display label: company first, else the customer name. */
function customerLabel(job: any) {
  const company = String(job.company || "").trim().slice(0, 120);
  if (company) return { displayName: company, basis: "company" as const };
  const name = String(job.customerName || "").trim().slice(0, 120);
  return name ? { displayName: name, basis: "customer_name" as const } : null;
}

function jobSummary(job: any) {
  return {
    jobTicket: job.jobTicket,
    source: jobSourceType({ orderGid: job.orderGid ?? null, quoteId: job.quoteId ?? null }),
    customer: customerLabel(job),
    status: job.status,
    statusLabel: staffStatusLabel(String(job.status || "")),
    closedForNewFiles: isClosedIntakeJobStatus(job.status) || job.active === false,
    active: job.active !== false,
    priority: job.priority,
    rush: Boolean(job.rushRequested),
    dueDate: iso(job.dueDate),
    promisedDate: iso(job.promisedDate),
    proof: { status: job.proofStatus, sentAt: iso(job.proofSentAt), approvedAt: iso(job.proofApprovedAt), changesRequestedAt: iso(job.proofRejectedAt) },
    createdAt: iso(job.createdAt),
    updatedAt: iso(job.updatedAt),
  };
}

async function loadJobParts(db: any, shop: string, jobId: string) {
  const [items, files, intake] = await Promise.all([
    db.productionJobItem.findMany({ where: { shop, jobId }, orderBy: { sortOrder: "asc" }, take: CCP_MAX_LIST_ROWS, select: ITEM_SELECT }),
    db.productionJobFile.findMany({ where: { shop, jobId }, orderBy: { createdAt: "asc" }, take: CCP_MAX_LIST_ROWS, select: FILE_SELECT }),
    db.printIntake.findMany({ where: { shop, matchedProductionJobId: jobId, status: { not: "rejected" } }, orderBy: { receivedAt: "asc" }, take: CCP_MAX_LIST_ROWS, select: INTAKE_SELECT }),
  ]);
  const list = (rows: unknown) => (Array.isArray(rows) ? rows : []);
  const itemRows = list(items).filter((item: any) => item && item.jobId === jobId);
  const itemTicketById = new Map<string, string>(itemRows.filter((item: any) => item.itemTicket).map((item: any) => [String(item.id), String(item.itemTicket)]));
  return { items: itemRows, files: list(files), intake: list(intake), itemTicketById };
}

/** One job with its items, by exact job ticket, in the caller's shop. null = not found. */
export async function lookupJobByTicket(shop: string, jobTicket: string) {
  const db = ccpReadOnlyDb().client as any;
  const job = await db.productionJob.findFirst({ where: { shop, jobTicket }, select: JOB_SELECT });
  if (!job || job.jobTicket !== jobTicket) return null;
  const parts = await loadJobParts(db, shop, String(job.id));
  return {
    ...jobSummary(job),
    items: parts.items.map((item: any) => itemView(item, job.jobTicket, parts.files, parts.intake, parts.itemTicketById)),
    jobFiles: parts.files.filter((file: any) => !file.productionJobItemId).map((file: any) => fileView(file, parts.itemTicketById)),
  };
}

/** One item with a summary of its job, by exact item ticket, in the caller's shop. null = not found. */
export async function lookupItemByTicket(shop: string, itemTicket: string) {
  const db = ccpReadOnlyDb().client as any;
  const item = await db.productionJobItem.findFirst({ where: { shop, itemTicket }, select: ITEM_SELECT });
  if (!item || item.itemTicket !== itemTicket) return null;
  const job = await db.productionJob.findFirst({ where: { shop, id: item.jobId }, select: JOB_SELECT });
  if (!job) return null;
  const parts = await loadJobParts(db, shop, String(job.id));
  return { item: itemView(item, job.jobTicket, parts.files, parts.intake, parts.itemTicketById), job: { ...jobSummary(job), itemCount: parts.items.length } };
}
