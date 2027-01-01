/**
 * Small, deterministic helpers shared by SkyCall's interactive surfaces.
 * Keep local wishlist search instant; this normalises terms without a network
 * round-trip and merges realtime chat events without duplicate bubbles.
 */
export function normalizeSearchTerm(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase();
}

export function mergeMessagesById(existing, incoming) {
  const merged = new Map();
  for (const message of [...(existing || []), ...(incoming || [])]) {
    if (!message?.id) continue;
    merged.set(message.id, message);
  }
  return [...merged.values()].sort((a, b) => {
    const timeDifference = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    return timeDifference || String(a.id).localeCompare(String(b.id));
  });
}
