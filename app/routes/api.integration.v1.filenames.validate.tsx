// CCP integration v1 — POST /api/integration/v1/filenames/validate
// "What would the ERP do with this print file for this item?" Scope:
// filenames:validate. No side effects: the existing print-intake plan is run
// in its read-only dry-run mode. See docs/integration/CCP_ERP_INTERFACE_v0.2.0.md.

import { validateProductionFileName } from "../lib/ccp-filename-validation.server";
import { CCP_SCOPE_FILENAMES_VALIDATE } from "../lib/ccp-integration-scopes";
import { CCP_MAX_BODY_BYTES, authenticateCcpRequest, ccpError, ccpJson } from "../lib/ccp-integration.server";

export async function loader() {
  return ccpError(405, "method_not_allowed", "POST a JSON body.", { Allow: "POST" });
}

export async function action({ request }: { request: Request }) {
  if (request.method.toUpperCase() !== "POST") return ccpError(405, "method_not_allowed", "POST a JSON body.", { Allow: "POST" });
  if (Number(request.headers.get("content-length") || 0) > CCP_MAX_BODY_BYTES) return ccpError(413, "body_too_large", `Request body is limited to ${CCP_MAX_BODY_BYTES} bytes.`);
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > CCP_MAX_BODY_BYTES) return ccpError(413, "body_too_large", `Request body is limited to ${CCP_MAX_BODY_BYTES} bytes.`);
  const auth = await authenticateCcpRequest(request, rawBody, CCP_SCOPE_FILENAMES_VALIDATE);
  if (!auth.ok) return auth.response;
  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) return ccpError(415, "json_required", "Content-Type must be application/json.");
  let body: any = null;
  try { body = JSON.parse(rawBody); } catch { body = null; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return ccpError(400, "invalid_json", "The body must be one JSON object.");
  try {
    const result = await validateProductionFileName(auth.caller.shop, body);
    if (!result.ok) return ccpError(result.status, result.code, result.message);
    return ccpJson(result.body);
  } catch {
    return ccpError(500, "internal_error", "The check failed.");
  }
}
