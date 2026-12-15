// CCP application integration (Phase 1, 2026-12-14) — scopes and credential
// profiles. Pure and client-safe: the Agent Security page renders these, the
// server enforces them.
//
// Each CCP application gets its OWN credential (the existing AgentApiCredential
// record: per application, secret stored only as a hash, revocable). A scope is
// never implied: a legacy credential (null scopes), a sales-agent credential
// (intake:create / proposal:create) and the shop-wide RIP upload token can not
// call the integration endpoints, and a CCP credential can not call the agent
// or RIP endpoints.

export const CCP_INTERFACE_VERSION = "0.3.0";

/** Read one job or one item by its existing ticket. */
export const CCP_SCOPE_JOBS_READ = "jobs:read";
/** Ask the ERP what it would do with a print file name. Writes nothing. */
export const CCP_SCOPE_FILENAMES_VALIDATE = "filenames:validate";
/** DESIGNED, NOT ACTIVE: no endpoint accepts this scope and no profile grants it. */
export const CCP_SCOPE_REFERENCES_REGISTER = "references:register";

export const CCP_ACTIVE_SCOPES = [CCP_SCOPE_JOBS_READ, CCP_SCOPE_FILENAMES_VALIDATE] as const;

export type CcpCredentialProfile = { key: string; label: string; sourceType: string; scopes: readonly string[]; summary: string };

export const CCP_CREDENTIAL_PROFILES: readonly CcpCredentialProfile[] = [
  {
    key: "ccp_vector_design",
    label: "CCP Vector Design",
    sourceType: "ccp_vector_design",
    scopes: [CCP_SCOPE_JOBS_READ],
    summary: "Read-only: look up a job or an item by its ticket.",
  },
  {
    key: "ccp_prepress",
    label: "CCP Prepress",
    sourceType: "ccp_prepress",
    scopes: [CCP_SCOPE_JOBS_READ, CCP_SCOPE_FILENAMES_VALIDATE],
    summary: "Read-only: look up a job or an item by its ticket, and check a print file name. Writes nothing.",
  },
];

export function ccpCredentialProfile(key: unknown): CcpCredentialProfile | null {
  return CCP_CREDENTIAL_PROFILES.find((profile) => profile.key === String(key || "")) || null;
}
