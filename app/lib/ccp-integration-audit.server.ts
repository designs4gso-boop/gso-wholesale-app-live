// CCP application integration — credential usage audit (2026-12-14, owner
// approved). THE ONLY PLACE the integration endpoints write to the database.
//
// What is written, and nothing else:
//   * one AgentSubmissionLog row per request made with a KNOWN credential
//     (the existing agent security log shown on the Agent Security page):
//     credential id, capability asked for, endpoint, HTTP status, result code,
//     the ERP ticket asked about, time, and hashes of the caller address and
//     user agent;
//   * AgentApiCredential.lastUsedAt / lastUsedIpHash when the credential
//     authenticated and carried the scope.
//
// Never written: the token or any part of it, the signature, request or
// response bodies, file names, customer data. Business tables are never
// touched — lookups and the file name check still run on the read-only facade.
//
// Requests with no credential or an unknown token id are NOT logged here (they
// are throttled in memory), and neither are rate-limit refusals: logging them
// would let a stranger grow the table without bound.
//
// Rows use their own status values (ccp_ok / ccp_refused) so they can never
// count toward the sales-agent endpoints' "rejected_auth" brake, and each
// credential's rows only count against that credential.

import crypto from "node:crypto";
import db from "../db.server";
import { sha256Hex } from "./agent-security.server";
import { CCP_INTERFACE_VERSION } from "./ccp-integration-scopes";

export const CCP_AUDIT_CHANNEL = "ccp_integration";
export const CCP_AUDIT_STATUS_OK = "ccp_ok";
export const CCP_AUDIT_STATUS_REFUSED = "ccp_refused";

const TICKET_RE = /^GSO-\d{8}-\d{4}(?:-\d{2})?$/;

export type CcpAuditWho = { credentialId: string; shop: string; agentId: string; agentName: string };

function hashedHeader(request: Request, names: string[], first = false) {
  for (const name of names) {
    const raw = request.headers.get(name);
    const value = (first ? raw?.split(",")[0] : raw)?.trim();
    if (value) return sha256Hex(value);
  }
  return null;
}

/** "jobs", "items" or "filenames/validate" — never the ticket or the query. */
function endpointOf(request: Request) {
  const parts = new URL(request.url).pathname.split("/").filter(Boolean); // api integration v1 <endpoint> ...
  return parts[3] === "filenames" ? "filenames/validate" : String(parts[3] || "").slice(0, 40);
}

/**
 * Record one integration request. Never throws: an audit failure must not turn
 * a read into an error, and must not be reported to the caller.
 */
export async function recordCcpUsage(input: {
  request: Request;
  who: CcpAuditWho;
  capability: string;
  httpStatus: number;
  code?: string | null;
  ticket?: string | null;
  /** The credential authenticated and carried the scope (updates "last used"). */
  authorized: boolean;
}): Promise<void> {
  try {
    const ok = input.httpStatus >= 200 && input.httpStatus < 300;
    const ticket = String(input.ticket || "").toUpperCase();
    const ipHash = hashedHeader(input.request, ["cf-connecting-ip", "x-forwarded-for", "x-real-ip"], true);
    await (db as any).agentSubmissionLog.create({
      data: {
        shop: input.who.shop,
        credentialId: input.who.credentialId,
        agentId: input.who.agentId || null,
        agentName: input.who.agentName || null,
        sourceChannel: CCP_AUDIT_CHANNEL,
        requestId: crypto.randomUUID(),
        status: ok ? CCP_AUDIT_STATUS_OK : CCP_AUDIT_STATUS_REFUSED,
        outcome: `${input.capability} · HTTP ${input.httpStatus}`,
        errorCode: ok ? null : String(input.code || "refused").slice(0, 60),
        ipHash,
        userAgentHash: hashedHeader(input.request, ["user-agent"]),
        safeSummary: {
          interface: CCP_AUDIT_CHANNEL,
          interfaceVersion: CCP_INTERFACE_VERSION,
          capability: input.capability,
          method: input.request.method.toUpperCase(),
          endpoint: endpointOf(input.request),
          httpStatus: input.httpStatus,
          ticket: TICKET_RE.test(ticket) ? ticket : null,
        },
      },
    });
    if (input.authorized) {
      await (db as any).agentApiCredential.update({ where: { id: input.who.credentialId }, data: { lastUsedAt: new Date(), lastUsedIpHash: ipHash } });
    }
  } catch {
    // deliberately silent — see the function comment
  }
}
