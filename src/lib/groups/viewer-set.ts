/**
 * The picture viewer's set (src/components/groups/picture-viewer.tsx): one Scene or Study, every Shot or Design in it in
 * its page's order (the group page's cards), one with no Version yet included, so the count matches the page. Plain
 * functions, safe in the browser and in tests.
 */
export type ViewerSlot = { itemId: number; label: string; kind: string; hasVersions: boolean };
type SetItem = { id: number; label: string; kind: string; versions: number };

export const slotsOf = (items: SetItem[]): ViewerSlot[] => items.map((i) => ({ itemId: i.id, label: i.label, kind: i.kind, hasVersions: i.versions > 0 }));

/** Which Scene or Study holds a Shot or Design, and its place there; null if none of them does. */
export function findSlot<B extends { id: number; title: string; items: SetItem[] }>(boards: B[], itemId: number): { board: B; index: number } | null {
  for (const b of boards) { const i = b.items.findIndex((x) => x.id === itemId); if (i >= 0) return { board: b, index: i }; }
  return null;
}
