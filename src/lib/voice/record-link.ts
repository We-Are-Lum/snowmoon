/**
 * A take page's "Record your own" (Nate, 2026-12-04): the recorder opens on the take's own speech. A speech id is its
 * family and its version (`doing-fine-v2`: family `doing-fine`, version 2; the book speech has no version suffix). If
 * the take's speech is no longer offered (an older version, retired or gone), the newest offered version of the same
 * family opens; with none, the speech list (`?speeches=1`: nothing chosen, not even the speech last chosen on this
 * device).
 */
export const speechFamily = (id: string) => id.replace(/-v\d+$/, '');

export function recordSpeechFor(speechId: string | null | undefined, offered: readonly { id: string; version: number }[]): string | null {
  if (!speechId) return null;
  if (offered.some((s) => s.id === speechId)) return speechId;
  const fam = speechFamily(speechId);
  return [...offered].filter((s) => speechFamily(s.id) === fam).sort((a, b) => b.version - a.version)[0]?.id ?? null;
}

export function recordHref(speechId: string | null | undefined, offered: readonly { id: string; version: number }[]): string {
  const id = recordSpeechFor(speechId, offered);
  return id ? `/ephelion/record?speech=${encodeURIComponent(id)}` : '/ephelion/record?speeches=1';
}
