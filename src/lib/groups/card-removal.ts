/**
 * What removing a card Version takes with it (Nate, 2026-12-16: "before removing, the page names every later Version
 * that will lose a part and which part, and says it cannot be undone"). A later Version that kept one of its parts
 * unchanged (the part says it was written in that Version) loses that part too; the database does the same
 * (studio.group_remove_card_version). Plain functions, safe in the browser and in tests.
 */
export type PartKey = 'origin' | 'plausible' | 'story' | 'summary';
export const PART_LABEL: Record<PartKey, string> = { origin: 'Where it comes from', plausible: 'Why it’s plausible', story: 'How the story uses it', summary: 'Summary' };
const KEYS: PartKey[] = ['origin', 'plausible', 'story', 'summary'];
type Part = { text: string | null; writtenIn: number } | null;
type V = { n: number; removed: unknown } & Record<PartKey, Part>;

/** Every later Version not removed that would lose a part if Version `n` were removed, oldest first, with those parts. */
export function removalLosses(versions: V[], n: number): { n: number; parts: PartKey[] }[] {
  return versions
    .filter((w) => w.n > n && !w.removed)
    .map((w) => ({ n: w.n, parts: KEYS.filter((k) => { const p = w[k]; return !!p && p.text !== null && p.writtenIn === n; }) }))
    .filter((x) => x.parts.length > 0)
    .sort((a, b) => a.n - b.n);
}

/** The words of the confirm before removing card Version `n`. */
export function removalConfirm(versions: V[], n: number): string {
  const losses = removalLosses(versions, n);
  const later = losses.length
    ? `Later Versions that kept some of them unchanged lose those parts too: ${losses.map((l) => `card v${l.n} (${l.parts.map((k) => PART_LABEL[k]).join(', ')})`).join('; ')}.`
    : 'No later Version kept any of them.';
  return `Remove card v${n}? Its words, passages and links, and what an agent was asked, are deleted for everyone. ${later} Its number, who wrote it and when stay, with who removed it and when. This can’t be undone.`;
}
