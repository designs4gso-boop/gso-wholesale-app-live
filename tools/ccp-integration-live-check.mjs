#!/usr/bin/env node
// CCP integration v1 — controlled READ-ONLY live check.
//
// Sends only GET lookups and the no-side-effect file name check. It never
// drops a file, never calls a watcher / RIP endpoint and never writes.
//
// Credentials are read from FILES and are never printed, logged or echoed:
//   --vector-token-file <path>     file holding the CCP Vector Design token
//   --prepress-token-file <path>   file holding the CCP Prepress token
// Each file contains exactly the one-time token shown by Agent Security
// ("<tokenId>.<secret>"), nothing else. Keep the files outside every repository.
//
// Optional:
//   --base <url>          default https://gso-wholesale-app-live.onrender.com
//   --item-ticket <GSO-YYYYMMDD-NNNN-NN>   an existing item the owner names for the check
//
// Output: check names, HTTP status and result codes only. No customer name, no
// file names, no response bodies.
//
//   node tools/ccp-integration-live-check.mjs                       (no credentials: refusal checks only)
//   node tools/ccp-integration-live-check.mjs --vector-token-file C:\Users\<you>\.ccp-secrets\ccp-vector-design-erp.token --prepress-token-file C:\Users\<you>\.ccp-secrets\ccp-prepress-erp.token --item-ticket GSO-...

import crypto from "node:crypto";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const arg = (name) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : ""; };
const BASE = (arg("base") || "https://gso-wholesale-app-live.onrender.com").replace(/\/+$/, "");
const ITEM = (arg("item-ticket") || "").trim().toUpperCase();
const NO_SUCH_JOB = "GSO-20000101-0001";

function loadToken(file) {
  if (!file) return null;
  const text = readFileSync(file, "utf8").replace(/^\uFEFF/, "").trim();
  const dot = text.indexOf(".");
  if (dot < 1 || dot === text.length - 1 || /\s/.test(text)) throw new Error(`Token file is not in "<tokenId>.<secret>" form: ${file}`);
  return { tokenId: text.slice(0, dot), secret: text.slice(dot + 1) };
}

async function call(token, method, path, body = "", { sign = true } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) {
    const timestamp = String(Date.now());
    headers.Authorization = `Bearer ${token.tokenId}.${token.secret}`;
    headers["x-gso-agent-timestamp"] = timestamp;
    headers["x-gso-agent-signature"] = sign ? crypto.createHmac("sha256", token.secret).update(`${timestamp}.${method}.${path}.${body}`).digest("hex") : "0".repeat(64);
  }
  const response = await fetch(BASE + path, { method, headers, body: body || undefined });
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  return { status: response.status, data };
}

let failed = 0;
function report(name, pass, detail) {
  if (!pass) failed += 1;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}  [${detail}]`);
}
const code = (result) => result.data?.error?.code || (result.data?.ok ? "ok" : "-");
const expect = (name, result, status, wantCode) => report(name, result.status === status && (!wantCode || code(result) === wantCode), `HTTP ${result.status} ${code(result)}`);

const health = await call(null, "GET", "/api/health");
report("service is up", health.status === 200 && health.data?.ok === true, `HTTP ${health.status} commit ${health.data?.commit || "?"}`);

// --- no credential ---
expect("job lookup without credential is refused", await call(null, "GET", `/api/integration/v1/jobs/${NO_SUCH_JOB}`), 401, "invalid_authentication");
expect("item lookup without credential is refused", await call(null, "GET", `/api/integration/v1/items/${NO_SUCH_JOB}-01`), 401, "invalid_authentication");
expect("file name check without credential is refused", await call(null, "POST", "/api/integration/v1/filenames/validate", JSON.stringify({ itemTicket: `${NO_SUCH_JOB}-01`, originalFileName: "check_cmyk.pdf" })), 401, "invalid_authentication");
expect("lookup endpoint refuses POST", await call(null, "POST", `/api/integration/v1/jobs/${NO_SUCH_JOB}`, "{}"), 405, "method_not_allowed");

const vector = loadToken(arg("vector-token-file"));
const prepress = loadToken(arg("prepress-token-file"));

for (const [label, token] of [["Vector Design", vector], ["Prepress", prepress]]) {
  if (!token) { console.log(`SKIP  ${label}: no token file given`); continue; }
  expect(`${label}: wrong signature is refused`, await call(token, "GET", `/api/integration/v1/jobs/${NO_SUCH_JOB}`, "", { sign: false }), 401, "invalid_authentication");
  expect(`${label}: unknown job ticket is not found`, await call(token, "GET", `/api/integration/v1/jobs/${NO_SUCH_JOB}`), 404, "not_found");
  expect(`${label}: malformed ticket is refused`, await call(token, "GET", "/api/integration/v1/jobs/NOT-A-TICKET"), 400, "invalid_ticket");
  if (ITEM) {
    const item = await call(token, "GET", `/api/integration/v1/items/${ITEM}`);
    const text = JSON.stringify(item.data || {});
    const leaks = ["\"email\":", "\"phone\":", "\"unitPrice\":", "\"unitCost\":", "\"customerNotes\":", "\"internalNotes\":", "Address\":"].filter((key) => text.includes(key));
    report(`${label}: authorised item lookup`, item.status === 200 && item.data?.item?.itemTicket === ITEM && leaks.length === 0, `HTTP ${item.status} ${code(item)}; status=${item.data?.job?.status || "?"}; customer label ${item.data?.job?.customer ? "present" : "absent"}; restricted fields ${leaks.length}`);
    const job = await call(token, "GET", `/api/integration/v1/jobs/${ITEM.slice(0, 17)}`);
    report(`${label}: authorised job lookup`, job.status === 200 && job.data?.job?.jobTicket === ITEM.slice(0, 17), `HTTP ${job.status} ${code(job)}; items=${job.data?.job?.items?.length ?? "?"}`);
  }
}

if (vector) {
  expect("scope: Vector Design can not use the file name check", await call(vector, "POST", "/api/integration/v1/filenames/validate", JSON.stringify({ itemTicket: ITEM || `${NO_SUCH_JOB}-01`, originalFileName: "check_cmyk.pdf" })), 403, "missing_scope");
}
if (prepress) {
  expect("Prepress: file name check on an unknown item is not found", await call(prepress, "POST", "/api/integration/v1/filenames/validate", JSON.stringify({ itemTicket: `${NO_SUCH_JOB}-01`, originalFileName: "check_cmyk.pdf" })), 404, "item_not_found");
  if (ITEM) {
    const before = await call(prepress, "GET", `/api/integration/v1/items/${ITEM}`);
    const check = await call(prepress, "POST", "/api/integration/v1/filenames/validate", JSON.stringify({ itemTicket: ITEM, originalFileName: "ccp-live-check_cmyk.pdf", layer: "cmyk", fileSha256: crypto.createHash("sha256").update(`ccp-live-check ${Date.now()}`).digest("hex") }));
    report("Prepress: file name check answers and reports it wrote nothing", check.status === 200 && check.data?.readOnly === true && check.data?.wrote === false && String(check.data?.dropFileName || "").startsWith(ITEM), `HTTP ${check.status} ${code(check)}; decision=${check.data?.plan?.decision || "?"}; valid=${check.data?.valid}`);
    const after = await call(prepress, "GET", `/api/integration/v1/items/${ITEM}`);
    const same = (a, b) => JSON.stringify([a.data?.job?.status, a.data?.job?.proof, a.data?.job?.updatedAt, a.data?.item?.intakeFiles?.length, a.data?.item?.files?.length]) === JSON.stringify([b.data?.job?.status, b.data?.job?.proof, b.data?.job?.updatedAt, b.data?.item?.intakeFiles?.length, b.data?.item?.files?.length]);
    report("job status, proof, last-changed time and file lists are unchanged by the check", before.status === 200 && after.status === 200 && same(before, after), "compared before / after");
  }
}

console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
