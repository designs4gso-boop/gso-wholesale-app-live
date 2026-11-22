// Identity of a staff print file for REVISION purposes. Pure, client-safe.
//
// One rule, used both when a file is routed (is this the same staff file saved
// again -> R+1?) and when an item is reprinted (which rows are older revisions
// of the same file and must NOT be printed again?). The two used different
// keys until 2026-11-22: a revision saved with the ticket typed in front was a
// revision when routed but a second "layer" on a reprint.

const TYPED_TICKET_RE = /GSO[-_]\d{8}[-_]\d{4}(?:[-_]\d{2})?(?!\d)/gi;

/** The file's own name, minus a folder path, minus a ticket the staff typed, letter case ignored. */
export function staffFileKey(originalFileName: string | null | undefined): string {
  const parts = String(originalFileName || "").split(/[\\/]/);
  return (parts[parts.length - 1] || "")
    .replace(TYPED_TICKET_RE, " ")
    .replace(/^[\s_.-]+/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
