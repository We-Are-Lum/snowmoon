/**
 * A remix challenge picture has no passage (owner, 2026-11-10: "challenge pictures must never be attached to a passage
 * or moment"): where an image is labelled by its chapter, it is labelled this way instead, and links to its own
 * challenge page. DRAFT wording, drafted by the coding agent (Claude, a closed model by Anthropic).
 */
export const NO_PASSAGE = {
  label: 'Remix challenge',
  title: 'An image for the Snowmoon remix challenge',
  what: 'An image for the remix challenge, made by a reader, not canon.',
  page: (versionId: string) => `/challenge/p/${versionId}`,
} as const;

/**
 * Where an image with no passage links beyond its own /image page (2026-12-17): a remix challenge picture (it has a
 * challenge character) to its challenge page; any other (an image made for no passage, such as Lord Ephelion's pictures
 * since December) has no other page, so null. Before this, every no-passage image was sent to /challenge/p/<id>, which
 * answers "not found" for those that aren't remix pictures.
 */
export const noPassageHref = (versionId: string, challengeCharacter: string | null | undefined) => (challengeCharacter ? NO_PASSAGE.page(versionId) : null);

/** "Chapter 4" or, with no passage, "Remix challenge". */
export const chapterLabel = (chapter: number | null) => (chapter === null ? NO_PASSAGE.label : `Chapter ${chapter}`);

/** An image with its passage (every reader's image but a remix challenge picture), for the lists organised by passage. */
export type Anchored<T extends { chapter: number | null; start: number | null; end: number | null }> = T & { chapter: number; start: number; end: number };
export const hasPassage = <T extends { chapter: number | null; start: number | null; end: number | null }>(im: T): im is Anchored<T> => im.chapter !== null && im.start !== null && im.end !== null;
