// CCP integration v1 — GET /api/integration/v1/jobs/:ticket
// Read-only lookup of ONE existing job by its job ticket. Scope: jobs:read.
// See docs/integration/CCP_ERP_INTERFACE_v0.2.0.md.

import { CCP_SCOPE_JOBS_READ } from "../lib/ccp-integration-scopes";
import { CCP_JOB_TICKET_EXACT_RE, authenticateCcpRequest, ccpError, ccpFinish, ccpJson, lookupJobByTicket, normalizeTicket } from "../lib/ccp-integration.server";

export async function loader({ request, params }: { request: Request; params: { ticket?: string } }) {
  const auth = await authenticateCcpRequest(request, "", CCP_SCOPE_JOBS_READ);
  if (!auth.ok) return auth.response;
  const ticket = normalizeTicket(params.ticket);
  const done = (response: Response, code?: string) => ccpFinish(request, auth.caller, CCP_SCOPE_JOBS_READ, response, ticket, code);
  if (!CCP_JOB_TICKET_EXACT_RE.test(ticket)) return done(ccpError(400, "invalid_ticket", "Not a job ticket (GSO-YYYYMMDD-NNNN)."), "invalid_ticket");
  try {
    const job = await lookupJobByTicket(auth.caller.shop, ticket);
    if (!job) return done(ccpError(404, "not_found", "No job with this ticket."), "not_found");
    return done(ccpJson({ ok: true, job }));
  } catch {
    return done(ccpError(500, "internal_error", "The lookup failed."), "internal_error");
  }
}

export async function action() {
  return ccpError(405, "method_not_allowed", "GET only. This endpoint is read-only.", { Allow: "GET" });
}
