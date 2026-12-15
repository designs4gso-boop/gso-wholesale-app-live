// CCP application integration, Phase 1 (2026-12-14) — read-only job / item
// lookup and the no-side-effect print file name check.
//
// Synthetic records only. Every write on the fake database is logged; the
// integration endpoints may write ONLY the credential usage audit (agent
// security log row + the credential's "last used").

import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any>;
const h = vi.hoisted(() => ({ t: {} as Record<string, Row[]>, writes: [] as string[], seq: 0 }));

vi.mock("../app/shopify.server", () => ({ authenticate: { admin: async () => ({ session: { shop: "shop-1" }, sessionToken: { sub: "1" }, admin: {} }) } }));

vi.mock("../app/db.server", () => {
  const OPS = ["in", "not", "startsWith", "gte", "lt", "equals"];
  const match = (row: Row, where: any = {}): boolean => Object.entries(where || {}).every(([key, value]: [string, any]) => {
    if (key === "OR") return (value as any[]).some((part) => match(row, part));
    if (key === "shop_fileHashSha256") return row.shop === value.shop && row.fileHashSha256 === value.fileHashSha256;
    if (value && typeof value === "object" && !(value instanceof Date)) {
      if (!Object.keys(value).some((k) => OPS.includes(k))) return true;
      if ("in" in value) return value.in.includes(row[key]);
      if ("not" in value) return row[key] !== value.not;
      if ("startsWith" in value) return String(row[key] || "").startsWith(value.startsWith);
      return true;
    }
    return (row[key] ?? null) === (value ?? null);
  });
  const rows = (name: string) => (h.t[name] = h.t[name] || []);
  const withRelations = (name: string, row: Row) => name === "productionJob"
    ? { ...row, items: rows("productionJobItem").filter((item) => item.jobId === row.id), files: rows("productionJobFile").filter((file) => file.jobId === row.id) }
    : { ...row };
  const model = (name: string) => new Proxy({}, {
    get: (_t, method: string) => async (args: any = {}) => {
      const list = rows(name);
      if (method === "findFirst" || method === "findUnique") { const found = list.filter((row) => match(row, args.where))[0]; return found ? withRelations(name, found) : null; }
      if (method === "findMany") return list.filter((row) => match(row, args.where)).map((row) => withRelations(name, row));
      if (method === "count") return list.filter((row) => match(row, args.where)).length;
      h.writes.push(`${name}.${method}`); // anything else is a write
      if (method === "create") { const row = { id: `${name}_${++h.seq}`, ...args.data }; list.push(row); return row; }
      return {};
    },
  });
  const db: any = new Proxy({}, { get: (_t, key: string) => (key.startsWith("$") ? async () => { h.writes.push(key); return []; } : model(key)) });
  return { default: db, db };
});

import { loader as jobLoader, action as jobAction } from "../app/routes/api.integration.v1.jobs.$ticket";
import { loader as itemLoader } from "../app/routes/api.integration.v1.items.$ticket";
import { action as validateAction, loader as validateLoader } from "../app/routes/api.integration.v1.filenames.validate";
import { action as routePlan } from "../app/routes/api.print-intake.route-plan";
import { action as agentIntake } from "../app/routes/api.agent.intake";
import { CCP_ACTIVE_SCOPES, CCP_CREDENTIAL_PROFILES, CCP_INTERFACE_VERSION, CCP_SCOPE_FILENAMES_VALIDATE, CCP_SCOPE_JOBS_READ, CCP_SCOPE_REFERENCES_REGISTER } from "../app/lib/ccp-integration-scopes";
import { CCP_AUTH_FAILURE_LIMIT, CCP_RATE_LIMIT_PER_MINUTE, ccpSignature, resetCcpLimits } from "../app/lib/ccp-integration.server";
import { credentialAllowsIntake, credentialAllowsProposals, sha256Hex } from "../app/lib/agent-security.server";
import { parseRipTickets } from "../app/lib/rip-identity-match.server";

const BASE = "https://erp.test";
const RIP_TOKEN = "synthetic-rip-upload-token";
const HASH = (char: string) => char.repeat(64);
const src = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

const CRED: Record<string, { tokenId: string; secret: string }> = {
  vector: { tokenId: "gso_vector", secret: "vector-secret-synthetic" },
  prepress: { tokenId: "gso_prepress", secret: "prepress-secret-synthetic" },
  sales: { tokenId: "gso_sales", secret: "sales-secret-synthetic" },
  legacy: { tokenId: "gso_legacy", secret: "legacy-secret-synthetic" },
  revoked: { tokenId: "gso_revoked", secret: "revoked-secret-synthetic" },
  otherShop: { tokenId: "gso_other", secret: "other-secret-synthetic" },
};

function signedRequest(who: keyof typeof CRED | null, method: string, path: string, body = "", overrides: { timestamp?: string; signature?: string; secret?: string; signPath?: string } = {}) {
  const headers: Record<string, string> = {};
  if (body) headers["Content-Type"] = "application/json";
  if (who) {
    const cred = CRED[who];
    const timestamp = overrides.timestamp ?? String(Date.now());
    headers.authorization = `Bearer ${cred.tokenId}.${overrides.secret ?? cred.secret}`;
    headers["x-gso-agent-timestamp"] = timestamp;
    headers["x-gso-agent-signature"] = overrides.signature ?? ccpSignature(overrides.secret ?? cred.secret, timestamp, method, overrides.signPath ?? path, body);
  }
  return new Request(`${BASE}${path}`, { method, headers, body: body || undefined });
}
const getJob = async (who: keyof typeof CRED | null, ticket: string, overrides = {}) => {
  const response = await jobLoader({ request: signedRequest(who, "GET", `/api/integration/v1/jobs/${ticket}`, "", overrides), params: { ticket } });
  return { status: response.status, body: (await response.json()) as any, response };
};
const getItem = async (who: keyof typeof CRED | null, ticket: string) => {
  const response = await itemLoader({ request: signedRequest(who, "GET", `/api/integration/v1/items/${ticket}`), params: { ticket } });
  return { status: response.status, body: (await response.json()) as any };
};
const validate = async (who: keyof typeof CRED | null, fields: Row) => {
  const response = await validateAction({ request: signedRequest(who, "POST", "/api/integration/v1/filenames/validate", JSON.stringify(fields)) });
  return { status: response.status, body: (await response.json()) as any };
};
const AUDIT_WRITES = ["agentSubmissionLog.create", "agentApiCredential.update"];
const businessWrites = () => h.writes.filter((write) => !AUDIT_WRITES.includes(write));
const auditRows = () => h.t.agentSubmissionLog || [];
/** Everything except the audit log table. */
const snapshot = () => JSON.stringify({ ...h.t, agentSubmissionLog: undefined });

const JOB = "GSO-20261214-0001";
const ITEM1 = `${JOB}-01`;
const ITEM2 = `${JOB}-02`;

beforeEach(() => {
  resetCcpLimits();
  h.writes = [];
  h.seq = 0;
  const credential = (key: keyof typeof CRED, extra: Row) => ({ id: `cred_${key}`, shop: "shop-1", agentId: `agent_${key}`, agentName: key, tokenId: CRED[key].tokenId, tokenHash: sha256Hex(CRED[key].secret), isActive: true, revokedAt: null, ...extra });
  h.t = {
    agentApiCredential: [
      credential("vector", { scopes: [CCP_SCOPE_JOBS_READ] }),
      credential("prepress", { scopes: [CCP_SCOPE_JOBS_READ, CCP_SCOPE_FILENAMES_VALIDATE] }),
      credential("sales", { scopes: ["intake:create", "proposal:create"] }),
      credential("legacy", { scopes: null }),
      credential("revoked", { scopes: [CCP_SCOPE_JOBS_READ], revokedAt: new Date() }),
      credential("otherShop", { shop: "shop-2", scopes: [CCP_SCOPE_JOBS_READ, CCP_SCOPE_FILENAMES_VALIDATE] }),
    ],
    printLogAutoImportSetting: [{ id: "set_1", shop: "shop-1", uploadToken: RIP_TOKEN, enabled: true, notes: null }],
    productionJob: [{
      id: "job_1", shop: "shop-1", active: true, jobTicket: JOB, quoteId: "manual_req-1", orderGid: null, quoteNumber: "MANUAL-1", status: "prepress", priority: "normal",
      dueDate: new Date("2026-12-20T00:00:00Z"), promisedDate: null, rushRequested: false, proofStatus: "approved", proofSentAt: null, proofApprovedAt: new Date("2026-12-13T00:00:00Z"), proofRejectedAt: null,
      createdAt: new Date("2026-12-12T00:00:00Z"), updatedAt: new Date("2026-12-13T00:00:00Z"), artworkUrl: null, printFileUrl: null,
      // must never be returned:
      customerName: "SECRET-CUSTOMER-NAME", company: "Synthetic Cafe Co", email: "secret@customer.example", phone: "555-0100", customerNotes: "SECRET-NOTE", internalNotes: "SECRET-INTERNAL",
      proofApprovalToken: "gso_SECRETPROOFTOKEN", proofCustomerEmail: "secret-proof@customer.example", actualTotalCost: 4242.42, shipTrackingNumber: "SECRET-TRACKING",
    }],
    productionJobItem: [
      { id: "item_1", shop: "shop-1", jobId: "job_1", itemTicket: ITEM1, ripJobName: ITEM1, suggestedFileName: `${ITEM1}_STICKER-BAG_MATTE_QTY500`, productTitle: "Sticker Bag", variantTitle: "4x5", sku: "SB-45", quantity: 500, selectedFinish: "Matte + Spot Gloss", materialSummary: "Matte BOPP", machineSummary: "Roland LG-640", sortOrder: 0, qcResult: null, reorderArtworkMode: null, unitPrice: 9.99, unitCost: 7.77, costSnapshot: "{\"secret\":\"SECRET-COST\"}", priceSnapshot: "{\"secret\":\"SECRET-PRICE\"}" },
      { id: "item_2", shop: "shop-1", jobId: "job_1", itemTicket: ITEM2, ripJobName: ITEM2, suggestedFileName: null, productTitle: "Jar Label", variantTitle: null, sku: null, quantity: 100, selectedFinish: "Matte", materialSummary: null, machineSummary: "Mimaki UCJV300-130", sortOrder: 1, qcResult: null, reorderArtworkMode: null, unitPrice: 1, unitCost: 1 },
    ],
    productionJobFile: [
      { id: "file_1", shop: "shop-1", jobId: "job_1", productionJobItemId: "item_1", fileName: "zakeke-design-D123", originalFileName: null, fileUrl: "/apps/zakeke/preview/D123", fileType: "artwork", assetRole: "artwork", assetSource: "zakeke", sourceRef: "D123", createdAt: new Date("2026-12-12T01:00:00Z") },
      { id: "file_2", shop: "shop-1", jobId: "job_1", productionJobItemId: null, fileName: "brand-guide.pdf", originalFileName: "brand-guide.pdf", fileUrl: "https://cdn.example/brand-guide.pdf", fileType: "customer_pdf", assetRole: "reference", assetSource: "customer_upload", sourceRef: "asset-9", createdAt: new Date("2026-12-12T02:00:00Z") },
    ],
    printIntake: [],
    productionRun: [],
  };
});

describe("1. authentication and scopes", () => {
  it("a valid Vector Design credential reads a job; the response carries the interface version and is not cacheable", async () => {
    const { status, body, response } = await getJob("vector", JOB);
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.interfaceVersion).toBe(CCP_INTERFACE_VERSION);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("no credential, a wrong secret, a wrong signature, a stale timestamp and a non-numeric timestamp are all 401 with one indistinguishable answer", async () => {
    const answers = [
      await getJob(null, JOB),
      await getJob("vector", JOB, { secret: "not-the-secret" }),
      await getJob("vector", JOB, { signature: "0".repeat(64) }),
      await getJob("vector", JOB, { timestamp: String(Date.now() - 6 * 60 * 1000) }),
      await getJob("vector", JOB, { timestamp: new Date().toISOString() }),
    ];
    for (const answer of answers) {
      expect(answer.status).toBe(401);
      expect(answer.body).toEqual({ interfaceVersion: CCP_INTERFACE_VERSION, ok: false, error: { code: "invalid_authentication", message: "Invalid application authentication." } });
    }
  });

  it("the signature covers the path: a request signed for one ticket is refused on another", async () => {
    const other = "GSO-20261214-0002";
    expect((await getJob("vector", JOB, { signPath: `/api/integration/v1/jobs/${other}` })).status).toBe(401);
  });

  it("the old agent signature (timestamp.body, no method / path) is refused", async () => {
    const timestamp = String(Date.now());
    const legacySignature = crypto.createHmac("sha256", CRED.vector.secret).update(`${timestamp}.`).digest("hex");
    expect((await getJob("vector", JOB, { timestamp, signature: legacySignature })).status).toBe(401);
  });

  it("a revoked credential is 403; a sales-agent credential and a legacy (null scopes) credential are 403 missing_scope", async () => {
    expect((await getJob("revoked", JOB)).body.error.code).toBe("credential_revoked");
    for (const who of ["sales", "legacy"] as const) {
      const answer = await getJob(who, JOB);
      expect(answer.status).toBe(403);
      expect(answer.body.error.code).toBe("missing_scope");
    }
  });

  it("least privilege: Vector Design can not validate file names; Prepress can", async () => {
    const fields = { itemTicket: ITEM1, originalFileName: "art_cmyk.pdf", layer: "cmyk" };
    const vector = await validate("vector", fields);
    expect(vector.status).toBe(403);
    expect(vector.body.error.code).toBe("missing_scope");
    expect((await validate("prepress", fields)).status).toBe(200);
  });

  it("the shop-wide RIP upload token is not a credential here, in any position", async () => {
    const path = `/api/integration/v1/jobs/${JOB}`;
    const attempts = [
      new Request(`${BASE}${path}`, { headers: { authorization: `Bearer ${RIP_TOKEN}` } }),
      new Request(`${BASE}${path}`, { headers: { "x-gso-rip-token": RIP_TOKEN, "x-gso-print-log-token": RIP_TOKEN } }),
      new Request(`${BASE}${path}?token=${RIP_TOKEN}`),
    ];
    for (const request of attempts) expect((await jobLoader({ request, params: { ticket: JOB } })).status).toBe(401);
    const response = await validateAction({ request: new Request(`${BASE}/api/integration/v1/filenames/validate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: RIP_TOKEN, itemTicket: ITEM1, originalFileName: "a.pdf" }) }) });
    expect(response.status).toBe(401);
  });

  it("a CCP credential can not use the sales-agent endpoints, and CCP profiles never grant intake / proposal / write scopes", async () => {
    for (const profile of CCP_CREDENTIAL_PROFILES) {
      expect(credentialAllowsIntake([...profile.scopes])).toBe(false);
      expect(credentialAllowsProposals([...profile.scopes])).toBe(false);
      expect(profile.scopes).not.toContain(CCP_SCOPE_REFERENCES_REGISTER);
      for (const scope of profile.scopes) expect(CCP_ACTIVE_SCOPES as readonly string[]).toContain(scope);
    }
    expect(CCP_CREDENTIAL_PROFILES.find((p) => p.key === "ccp_vector_design")!.scopes).toEqual([CCP_SCOPE_JOBS_READ]);
    expect(CCP_CREDENTIAL_PROFILES.find((p) => p.key === "ccp_prepress")!.scopes).toEqual([CCP_SCOPE_JOBS_READ, CCP_SCOPE_FILENAMES_VALIDATE]);
    const body = JSON.stringify({ productFamily: "jars", quantity: "100", customerName: "Synthetic" });
    const timestamp = String(Date.now());
    const response = await agentIntake({ request: new Request(`${BASE}/api/agent/intake`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${CRED.prepress.tokenId}.${CRED.prepress.secret}`, "x-gso-agent-timestamp": timestamp, "x-gso-agent-signature": crypto.createHmac("sha256", CRED.prepress.secret).update(`${timestamp}.${body}`).digest("hex") }, body }) });
    expect(response.status).toBe(403);
    expect(h.t.agentReviewQueueItem || []).toHaveLength(0);
  });

  it("rate limit: the request after the per-minute allowance is 429 with Retry-After; refused requests do not use allowance", async () => {
    for (let index = 0; index < CCP_RATE_LIMIT_PER_MINUTE; index += 1) expect((await getJob("vector", JOB)).status).toBe(200);
    const limited = await getJob("vector", JOB);
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe("rate_limited");
    expect(limited.response.headers.get("retry-after")).toBe("60");
    expect((await getJob("prepress", JOB)).status).toBe(200); // another credential is unaffected
  });

  it("repeated refused requests for one token id are throttled; another application is unaffected", async () => {
    for (let index = 0; index < CCP_AUTH_FAILURE_LIMIT; index += 1) expect((await getJob("vector", JOB, { secret: "wrong" })).status).toBe(401);
    expect((await getJob("vector", JOB)).status).toBe(429);
    expect((await getJob("prepress", JOB)).status).toBe(200);
  });

  it("POST to a lookup and GET to the validator are 405", async () => {
    expect((await jobAction()).status).toBe(405);
    expect((await validateLoader()).status).toBe(405);
  });
});

describe("2. job and item lookup", () => {
  it("returns the job by its ticket with its items, specifications, files and status", async () => {
    const { body } = await getJob("vector", JOB);
    expect(body.job.customer).toEqual({ displayName: "Synthetic Cafe Co", basis: "company" });
    expect(body.job).toMatchObject({ jobTicket: JOB, source: "manual", status: "prepress", statusLabel: "Prepress", closedForNewFiles: false, active: true, proof: { status: "approved" } });
    expect(body.job.items.map((item: any) => item.itemTicket)).toEqual([ITEM1, ITEM2]);
    const first = body.job.items[0];
    expect(first).toMatchObject({
      jobTicket: JOB, line: 1, quantity: 500, product: { title: "Sticker Bag", variant: "4x5", sku: "SB-45" },
      specifications: { finish: "Matte + Spot Gloss", material: "Matte BOPP", press: "roland", layers: ["cmyk", "gloss"], layerSuffixes: ["_cmyk", "_g"] },
      productionFile: { suggestedFileName: `${ITEM1}_STICKER-BAG_MATTE_QTY500`, ripJobName: ITEM1 },
    });
    expect(first.files).toEqual([expect.objectContaining({ fileName: "zakeke-design-D123", source: "zakeke", sourceRef: "D123", itemTicket: ITEM1, url: null })]);
    expect(body.job.jobFiles).toEqual([expect.objectContaining({ fileName: "brand-guide.pdf", url: "https://cdn.example/brand-guide.pdf", itemTicket: null })]);
    expect(body.job.items[1].specifications).toMatchObject({ press: "mimaki", layers: ["cmyk"] });
  });

  it("returns one item with a summary of its job; lower case and underscores in the ticket are accepted", async () => {
    const { status, body } = await getItem("prepress", ITEM2.toLowerCase().replace(/-/g, "_"));
    expect(status).toBe(200);
    expect(body.item.itemTicket).toBe(ITEM2);
    expect(body.job).toMatchObject({ jobTicket: JOB, itemCount: 2 });
    expect(body.job.items).toBeUndefined();
  });

  it("customer display: the company name only; the customer name is used only when the job has no company; nothing else", async () => {
    expect((await getItem("prepress", ITEM1)).body.job.customer).toEqual({ displayName: "Synthetic Cafe Co", basis: "company" });
    h.t.productionJob[0].company = "  ";
    expect((await getJob("vector", JOB)).body.job.customer).toEqual({ displayName: "SECRET-CUSTOMER-NAME", basis: "customer_name" });
    h.t.productionJob[0].customerName = null;
    expect((await getJob("vector", JOB)).body.job.customer).toBeNull();
  });

  it("never returns customer contact details, notes, prices, costs, tokens or internal ids", async () => {
    const text = JSON.stringify([(await getJob("vector", JOB)).body, (await getItem("vector", ITEM1)).body]);
    for (const secret of ["SECRET", "secret@", "555-0100", "4242.42", "9.99", "7.77", "job_1", "item_1", "file_1", "cred_", RIP_TOKEN]) expect(text).not.toContain(secret);
    for (const key of ["customerName", "company", "email", "phone", "unitPrice", "unitCost", "costSnapshot", "priceSnapshot", "internalNotes", "customerNotes", "proofApprovalToken"]) expect(text).not.toContain(`"${key}":`);
  });

  it("an invalid ticket is 400, an unknown ticket is 404, and a ticket of the wrong kind is refused", async () => {
    for (const bad of ["1", "GSO-2026-1", "GSO-20261214-00011", `${JOB}-1`, "GSOQ-123456", ITEM1]) expect((await getJob("vector", bad)).status).toBe(400);
    expect((await getItem("vector", JOB)).status).toBe(400);
    const unknown = await getJob("vector", "GSO-20261214-0999");
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("not_found");
    expect((await getItem("vector", `${JOB}-09`)).status).toBe(404);
  });

  it("another shop's credential can not see this shop's job (plain 404)", async () => {
    expect((await getJob("otherShop", JOB)).status).toBe(404);
    expect((await getItem("otherShop", ITEM1)).status).toBe(404);
  });

  it("shows the canonical production file once the ERP has routed one", async () => {
    h.t.printIntake.push({ id: "pi_1", shop: "shop-1", originalFilename: "art_cmyk.pdf", routedFilename: `${ITEM1}__art_cmyk__R2-A1`, fileHashSha256: `${HASH("a")}#item_1`, status: "routed", reviewReason: null, printer: "roland", authoritativeTicket: ITEM1, productionJobItemId: "item_1", matchedProductionJobId: "job_1", revisionNumber: 2, reprintNumber: 0, attemptNumber: 1, receivedAt: new Date("2026-12-13T05:00:00Z") });
    const { body } = await getItem("prepress", ITEM1);
    expect(body.item.intakeFiles).toEqual([expect.objectContaining({ originalFileName: "art_cmyk.pdf", routedName: `${ITEM1}__art_cmyk__R2-A1`, press: "roland", status: "routed", run: { revision: 2, reprint: 0, attempt: 1 }, runMark: "R2-A1", contentSha256: HASH("a") })]);
  });
});

describe("3. file name check (no side effects)", () => {
  it("a correctly named layer file is valid: the ERP's own drop name, routed name, press and run are returned", async () => {
    const { status, body } = await validate("prepress", { itemTicket: ITEM1, originalFileName: "Flavaz Camp_cmyk.pdf", layer: "cmyk", fileSha256: HASH("b") });
    expect(status).toBe(200);
    expect(body).toMatchObject({
      ok: true, valid: true, readOnly: true, wrote: false, itemTicket: ITEM1, jobTicket: JOB,
      dropFileName: `${ITEM1}_Flavaz Camp_cmyk.pdf`,
      layer: { requested: "cmyk", detected: ["cmyk"], expectedForItem: ["cmyk", "gloss"] },
      plan: { decision: "route", rule: "item_ticket", press: "roland", routedName: `${ITEM1}__Flavaz_Camp_cmyk`, routedFileName: `${ITEM1}__Flavaz_Camp_cmyk.pdf`, routedNameMax: 120, run: { revision: 1, reprint: 0, attempt: 1, evaluated: true } },
    });
    expect(body.issues.filter((issue: any) => issue.severity === "error")).toEqual([]);
  });

  it("gives exactly the answer the production plan endpoint gives for the same drop name", async () => {
    const check = await validate("prepress", { itemTicket: ITEM1, originalFileName: "Flavaz Camp_cmyk.pdf", fileSha256: HASH("b") });
    const direct = await routePlan({ request: new Request(`${BASE}/api/print-intake/route-plan`, { method: "POST", body: JSON.stringify({ token: RIP_TOKEN, fileName: check.body.dropFileName, fileHash: HASH("b"), dryRun: true }) }) });
    const plan = ((await direct.json()) as any).plan;
    expect(check.body.plan).toMatchObject({ decision: plan.decision, rule: plan.rule, press: plan.machine, routedName: plan.ripName });
  });

  it("the routed name still leads with the exact item ticket the RIP result matcher lifts", async () => {
    const { body } = await validate("prepress", { itemTicket: ITEM1, originalFileName: "Flavaz Camp_cmyk.pdf", fileSha256: HASH("b") });
    expect(parseRipTickets(body.plan.routedName).itemTicket).toBe(ITEM1);
  });

  it("a file that already carries its item ticket keeps its name; a different ticket is an error", async () => {
    const same = await validate("prepress", { itemTicket: ITEM1, originalFileName: `${ITEM1}_art_cmyk.pdf`, fileSha256: HASH("c") });
    expect(same.body.dropFileName).toBe(`${ITEM1}_art_cmyk.pdf`);
    expect(same.body.valid).toBe(true);
    const other = await validate("prepress", { itemTicket: ITEM1, originalFileName: `${ITEM2}_art_cmyk.pdf`, fileSha256: HASH("c") });
    expect(other.body.valid).toBe(false);
    expect(other.body.issues.map((issue: any) => issue.code)).toContain("file_name_ticket_mismatch");
  });

  it("layer rules: a missing or wrong suffix is an error; a layer the finish does not call for is a warning", async () => {
    const missing = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art.pdf", layer: "gloss", fileSha256: HASH("d") });
    expect(missing.body.valid).toBe(false);
    expect(missing.body.issues.map((issue: any) => issue.code)).toContain("layer_suffix_missing");
    const wrong = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk.pdf", layer: "gloss", fileSha256: HASH("d") });
    expect(wrong.body.issues.map((issue: any) => issue.code)).toContain("layer_suffix_mismatch");
    const unexpected = await validate("prepress", { itemTicket: ITEM2, originalFileName: "art_w.pdf", layer: "white", fileSha256: HASH("d") });
    expect(unexpected.body.issues).toContainEqual(expect.objectContaining({ severity: "warning", code: "layer_not_expected_for_item" }));
  });

  it("revision: the same staff file with new content gets the ERP's R2 mark; a different file is a plain name", async () => {
    h.t.printIntake.push({ id: "pi_1", shop: "shop-1", originalFilename: `${ITEM1}_art_cmyk.pdf`, routedFilename: `${ITEM1}__art_cmyk`, fileHashSha256: HASH("a"), status: "routed", reviewReason: null, printer: "roland", authoritativeTicket: ITEM1, productionJobItemId: "item_1", matchedProductionJobId: "job_1", generatedProductionJobId: null, revisionNumber: 1, reprintNumber: 0, attemptNumber: 1, receivedAt: new Date(), updatedAt: new Date(), rawParsedHints: null });
    const revised = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk.pdf", layer: "cmyk", fileSha256: HASH("e") });
    expect(revised.body.plan).toMatchObject({ routedName: `${ITEM1}__art_cmyk__R2-A1`, run: { revision: 2, reprint: 0, attempt: 1 } });
    const sameContent = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk.pdf", layer: "cmyk", fileSha256: HASH("a") });
    expect(sameContent.body.plan).toMatchObject({ routedName: `${ITEM1}__art_cmyk`, run: { revision: 1, reprint: 0, attempt: 1 } });
  });

  it("reprint: a file checked while a reprint run is open carries that run's P mark", async () => {
    h.t.productionRun.push({ id: "run_2", shop: "shop-1", jobId: "job_1", itemId: "item_1", runNumber: 2, kind: "reprint", status: "open", runLabel: "P1-A1" });
    const { body } = await validate("prepress", { itemTicket: ITEM1, originalFileName: "fresh_cmyk.pdf", layer: "cmyk", fileSha256: HASH("f") });
    expect(body.plan.routedName).toBe(`${ITEM1}__fresh_cmyk__P1-A1`);
    expect(body.plan.run).toMatchObject({ revision: 1, reprint: 1, attempt: 1 });
  });

  it("length: a very long name is cut by the ERP to 120 characters with the ticket and layer suffix kept", async () => {
    const long = `${"Very-Long-Design-Name-".repeat(7)}final_cmyk.pdf`;
    const { body } = await validate("prepress", { itemTicket: ITEM1, originalFileName: long, layer: "cmyk", fileSha256: HASH("1") });
    expect(body.valid).toBe(true);
    expect(body.plan.routedNameLength).toBeLessThanOrEqual(120);
    expect(body.plan.routedName.startsWith(`${ITEM1}__`)).toBe(true);
    expect(body.plan.routedName.toLowerCase().endsWith("_cmyk")).toBe(true);
  });

  it("routing constraints are reported, not bypassed: closed job, unsupported type, run mark typed into a name", async () => {
    h.t.productionJob[0].status = "completed";
    const closed = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk.pdf", fileSha256: HASH("2") });
    expect(closed.body.valid).toBe(false);
    expect(closed.body.plan.decision).toBe("review");
    expect(closed.body.plan.routedName).toBeNull();
    expect(closed.body.issues.map((issue: any) => issue.code)).toEqual(expect.arrayContaining(["job_closed_for_new_files", "would_not_route"]));
    h.t.productionJob[0].status = "prepress";
    const type = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk.docx", fileSha256: HASH("3") });
    expect(type.body.valid).toBe(false);
    expect(type.body.issues.map((issue: any) => issue.code)).toContain("unsupported_file_type");
    const run = await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk_R2-A1.pdf", fileSha256: HASH("4") });
    expect(run.body.issues).toContainEqual(expect.objectContaining({ severity: "warning", code: "run_mark_in_file_name" }));
  });

  it("refuses bad input with 400 / 404 and never returns the RIP token", async () => {
    expect((await validate("prepress", { itemTicket: JOB, originalFileName: "a.pdf" })).body.error.code).toBe("invalid_item_ticket");
    expect((await validate("prepress", { itemTicket: ITEM1 })).body.error.code).toBe("missing_file_name");
    expect((await validate("prepress", { itemTicket: ITEM1, originalFileName: "a.pdf", layer: "primer" })).body.error.code).toBe("invalid_layer");
    expect((await validate("prepress", { itemTicket: ITEM1, originalFileName: "a.pdf", fileSha256: "abc" })).body.error.code).toBe("invalid_file_hash");
    expect((await validate("prepress", { itemTicket: ITEM1, originalFileName: `${"x".repeat(201)}.pdf` })).body.error.code).toBe("file_name_too_long");
    expect((await validate("prepress", { itemTicket: `${JOB}-09`, originalFileName: "a.pdf" })).status).toBe(404);
    expect((await validate("otherShop", { itemTicket: ITEM1, originalFileName: "a.pdf" })).status).toBe(404);
    const ok = await validate("prepress", { itemTicket: ITEM1, originalFileName: "a_cmyk.pdf", fileSha256: HASH("5") });
    expect(JSON.stringify(ok.body)).not.toContain(RIP_TOKEN);
  });

  it("a body over 8 KB is 413 and a non-JSON body is refused", async () => {
    const big = await validate("prepress", { itemTicket: ITEM1, originalFileName: "a.pdf", padding: "x".repeat(9000) });
    expect(big.status).toBe(413);
    const text = "not json";
    const response = await validateAction({ request: signedRequest("prepress", "POST", "/api/integration/v1/filenames/validate", text) });
    expect(response.status).toBe(400);
  });

  it("when intake planning is disabled for the shop the check answers 503 instead of guessing", async () => {
    h.t.printLogAutoImportSetting[0].enabled = false;
    const { status, body } = await validate("prepress", { itemTicket: ITEM1, originalFileName: "a_cmyk.pdf" });
    expect(status).toBe(503);
    expect(body.error.code).toBe("planner_unavailable");
  });
});

describe("4. nothing is written", () => {
  it("lookups, checks and refusals leave the database byte-identical and issue no write call", async () => {
    h.t.printIntake.push({ id: "pi_1", shop: "shop-1", originalFilename: `${ITEM1}_art_cmyk.pdf`, routedFilename: `${ITEM1}__art_cmyk`, fileHashSha256: HASH("a"), status: "routed", reviewReason: null, printer: "roland", authoritativeTicket: ITEM1, productionJobItemId: "item_1", matchedProductionJobId: "job_1", generatedProductionJobId: null, revisionNumber: 1, reprintNumber: 0, attemptNumber: 1, receivedAt: new Date("2026-12-13T05:00:00Z"), updatedAt: new Date("2026-12-13T05:00:00Z"), rawParsedHints: null });
    const before = snapshot();
    await getJob("vector", JOB);
    await getItem("prepress", ITEM1);
    await getJob("vector", "GSO-20261214-0999");
    await getJob("sales", JOB);
    await getJob(null, JOB);
    await validate("prepress", { itemTicket: ITEM1, originalFileName: "art_cmyk.pdf", layer: "cmyk", fileSha256: HASH("e") }); // would be a revision
    await validate("prepress", { itemTicket: ITEM1, originalFileName: "brand new_cmyk.pdf", fileSha256: HASH("9") }); // would create a row
    await validate("prepress", { itemTicket: ITEM2, originalFileName: "unmatched.docx", fileSha256: HASH("8") }); // would create a review row
    await validate("vector", { itemTicket: ITEM1, originalFileName: "a.pdf" });
    expect(businessWrites()).toEqual([]);
    expect(snapshot()).toBe(before);
  });

  it("the same file through the REAL (non dry-run) plan endpoint does write — proving the check above is the read-only path", async () => {
    await routePlan({ request: new Request(`${BASE}/api/print-intake/route-plan`, { method: "POST", body: JSON.stringify({ token: RIP_TOKEN, fileName: `${ITEM1}_brand new_cmyk.pdf`, fileHash: HASH("9") }) }) });
    expect(h.writes.length).toBeGreaterThan(0);
  });
});

describe("4b. credential usage audit", () => {
  it("a served request records one security log row and the credential's last use — no token, no body, no customer data", async () => {
    await getItem("prepress", ITEM1);
    expect(h.writes).toEqual(AUDIT_WRITES);
    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0]).toMatchObject({
      shop: "shop-1", credentialId: "cred_prepress", agentId: "agent_prepress", sourceChannel: "ccp_integration", status: "ccp_ok", errorCode: null,
      safeSummary: { interface: "ccp_integration", capability: "jobs:read", method: "GET", endpoint: "items", httpStatus: 200, ticket: ITEM1 },
    });
    const text = JSON.stringify(auditRows());
    for (const secret of [CRED.prepress.secret, CRED.prepress.tokenId, "Synthetic Cafe", "SECRET", "Sticker Bag", RIP_TOKEN]) expect(text).not.toContain(secret);
  });

  it("the file name check is audited by capability and ticket, never by file name", async () => {
    await validate("prepress", { itemTicket: ITEM1, originalFileName: "Confidential Launch_cmyk.pdf", layer: "cmyk", fileSha256: HASH("b") });
    expect(businessWrites()).toEqual([]);
    expect(auditRows()).toHaveLength(1);
    expect(auditRows()[0].safeSummary).toMatchObject({ capability: "filenames:validate", endpoint: "filenames/validate", method: "POST", httpStatus: 200, ticket: ITEM1 });
    expect(JSON.stringify(auditRows())).not.toContain("Confidential");
  });

  it("refusals of a known credential are recorded with the reason; they never update last use", async () => {
    await getJob("vector", JOB, { secret: "wrong" });
    await getJob("vector", JOB, { signature: "0".repeat(64) });
    await getJob("revoked", JOB);
    await validate("vector", { itemTicket: ITEM1, originalFileName: "a.pdf" });
    expect(auditRows().map((row) => [row.status, row.errorCode])).toEqual([["ccp_refused", "invalid_secret"], ["ccp_refused", "invalid_signature"], ["ccp_refused", "credential_revoked"], ["ccp_refused", "missing_scope"]]);
    expect(h.writes).not.toContain("agentApiCredential.update");
    expect(JSON.stringify(auditRows())).not.toContain("wrong");
  });

  it("not found and invalid tickets by an authorised credential are recorded as refused, with last use updated", async () => {
    await getJob("vector", "GSO-20261214-0999");
    await getJob("vector", "not-a-ticket");
    expect(auditRows().map((row) => [row.status, row.errorCode, row.safeSummary.ticket])).toEqual([["ccp_refused", "not_found", "GSO-20261214-0999"], ["ccp_refused", "invalid_ticket", null]]);
    expect(h.writes.filter((write) => write === "agentApiCredential.update")).toHaveLength(2);
  });

  it("strangers can not grow the log: no credential, unknown token ids and rate-limit refusals write nothing", async () => {
    await getJob(null, JOB);
    const path = `/api/integration/v1/jobs/${JOB}`;
    await jobLoader({ request: new Request(`${BASE}${path}`, { headers: { authorization: "Bearer gso_unknown.secret", "x-gso-agent-timestamp": String(Date.now()), "x-gso-agent-signature": "0".repeat(64) } }), params: { ticket: JOB } });
    expect(h.writes).toEqual([]);
    for (let index = 0; index < CCP_RATE_LIMIT_PER_MINUTE; index += 1) await getJob("vector", JOB);
    const rows = auditRows().length;
    expect((await getJob("vector", JOB)).status).toBe(429);
    expect(auditRows()).toHaveLength(rows);
  });

  it("audit rows never count toward the sales-agent authentication brake, and an audit failure never breaks a lookup", async () => {
    await getJob("vector", JOB, { secret: "wrong" });
    expect(auditRows().some((row) => row.status === "rejected_auth")).toBe(false);
    const source = src("app/lib/ccp-integration-audit.server.ts");
    expect(source).toContain("} catch {");
    expect(source.match(/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(\s*\{/g)).toEqual([".create({", ".update({"]);
    expect(source).toContain("agentSubmissionLog.create(");
    expect(source).toContain("agentApiCredential.update(");
    expect(source).not.toMatch(/tokenSecret|tokenHash|"authorization"|rawBody|x-gso-agent-signature/);
  });
});

describe("5. source guarantees", () => {
  const lib = src("app/lib/ccp-integration.server.ts");
  const validation = src("app/lib/ccp-filename-validation.server.ts");
  const routes = ["app/routes/api.integration.v1.jobs.$ticket.tsx", "app/routes/api.integration.v1.items.$ticket.tsx", "app/routes/api.integration.v1.filenames.validate.tsx"].map(src);

  it("integration code never touches the live database handle directly and contains no write call", () => {
    for (const text of [lib, validation, ...routes]) expect(text).not.toMatch(/\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(\s*\{/); // a Prisma write takes an object
    for (const text of [validation, ...routes]) expect(text).not.toMatch(/db\.server/);
    expect(lib.match(/liveDb/g)).toHaveLength(2); // the import and the single read-only wrapper
    expect(lib).toContain("readOnlyIntakeDb(liveDb");
  });

  it("the check always plans with dryRun: true and fails closed unless the plan confirms it wrote nothing", () => {
    expect(validation).toContain("dryRun: true");
    expect(validation).toContain("planBody.dryRun !== true || planBody.wrote !== false");
    expect(validation).not.toMatch(/allocateJobTicket|createProductionJobFromSource|recordRoutedPrintFile/);
  });

  it("existing routing, ticket allocation, watcher and RIP endpoints are not part of this change", () => {
    const plan = src("app/routes/api.print-intake.route-plan.tsx");
    expect(plan).toContain("this endpoint NEVER creates a ProductionJob");
    expect(plan).not.toContain("ccp-integration");
    for (const file of ["app/routes/api.print-intake.report.tsx", "app/routes/api.print-intake.status.tsx", "app/routes/api.rip-imports.upload.tsx", "app/lib/print-intake-routing.server.ts", "app/lib/production-job-source.server.ts", "app/lib/rip-identity-match.server.ts"]) expect(src(file)).not.toContain("ccp-integration");
  });

  it("the three routes are registered and the write scope is not accepted by any route", () => {
    const table = src("app/routes.ts");
    for (const path of ["api/integration/v1/jobs/:ticket", "api/integration/v1/items/:ticket", "api/integration/v1/filenames/validate"]) expect(table).toContain(`route("${path}"`);
    expect(table.match(/api\/integration\//g)).toHaveLength(3);
    for (const text of routes) expect(text).not.toContain("CCP_SCOPE_REFERENCES_REGISTER");
  });

  it("the Agent Security page issues CCP credentials from the profile scopes only", () => {
    const page = src("app/routes/app.erp.agent-security.tsx");
    expect(page).toContain("...(ccpProfile ? { scopes: [...ccpProfile.scopes], allowedProductFamilies: undefined } : {}),");
    expect(page).toContain('name="credentialProfile"');
    expect(page).toContain("requireOwner(auth)");
  });
});
