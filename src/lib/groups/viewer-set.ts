/**
 * The picture viewer's set (src/components/groups/picture-viewer.tsx): one Scene or Study, every Shot or Design in it in
 * its page's order (the group page's cards), one with no Version yet included, so the count matches the page. Plain
 * functions, safe in the browser and in tests.
 */
export type ViewerSlot = { itemId: number; label: string; kind: string; hasVersions: boolean };
type SetItem = { id: number; label: string; kind: string; versions: number };

export const slotsOf = (items: SetItem[]): ViewerSlot[] => items.map((i) => ({ itemId: i.id, label: i.label, kind: i.kind, hasVersions: i.versions > 0 }));

/**
 * The Version the viewer opens on (Nate, 2026-12-17): the one asked for (a Version tapped on a Design's page, or the
 * page's address), else the pick, if the Shot or Design has one, else the newest. `versions` are newest first, as the
 * members' route gives them; returns an index into them.
 */
export function firstVersionAt(versions: { id: number }[], pick: number | null, want: number | null = null): number {
  const at = (id: number | null) => (id === null ? -1 : versions.findIndex((v) => v.id === id));
  if (at(want) >= 0) return at(want);
  if (at(pick) >= 0) return at(pick);
  return 0;
}

/**
 * The Version buttons (Nate, 2026-12-17): the right arrow goes to a newer Version, the left to an older one; the right
 * is greyed on the newest, the left on v1; the label reads "v2 of 3" in that order. Index `i` into the newest-first list.
 */
export function versionButtons(i: number, count: number): { olderDisabled: boolean; newerDisabled: boolean; olderAt: number; newerAt: number } {
  return { olderDisabled: i >= count - 1, newerDisabled: i <= 0, olderAt: Math.min(count - 1, i + 1), newerAt: Math.max(0, i - 1) };
}

/** Which Scene or Study holds a Shot or Design, and its place there; null if none of them does. */
export function findSlot<B extends { id: number; title: string; items: SetItem[] }>(boards: B[], itemId: number): { board: B; index: number } | null {
  for (const b of boards) { const i = b.items.findIndex((x) => x.id === itemId); if (i >= 0) return { board: b, index: i }; }
  return null;
}
