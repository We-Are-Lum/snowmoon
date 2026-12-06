/**
 * "Remix a character" (owner, 2026-12-04; branch menu-ephelion-remix): the remix challenge's remix screen, reopened
 * after the challenge as a standing tool under References. The same screen, models, limits and checks as the challenge's
 * (src/app/api/challenge/make/route.ts: consent, the Generate gate, the daily counts and spend caps, the prompt check, the
 * host's checker, one character per picture), with no entry or submit step and no challenge wording. Not called plain
 * "Remix": /remix is the storyboard remix. Client-safe: paths and switches only, no words the pages own.
 *
 * The challenge's own pages keep its remixes as they were at the close: a picture made here after it isn't one of them
 * (src/lib/challenge/pictures.ts `until`), and its page is the one below, not /challenge/p/<id>.
 */
export const CHARACTER_REMIX = {
  /** The switch: the standing tool and its API. Off, its pages answer "not found" and the API refuses, as before. */
  open: true as boolean,
  label: 'Remix a character',
  base: '/references/remix-a-character',
} as const;

export type RemixFlow = 'challenge' | 'standing';

/** Every address the remix flow goes to, for the challenge (as before) or the standing tool. */
export function flowPaths(flow: RemixFlow) {
  if (flow === 'challenge')
    return {
      hub: (character: string) => `/challenge#${character}`,
      character: (character: string) => `/challenge/${character}`,
      make: (from: string) => `/challenge/make?from=${from}`,
      makeBase: '/challenge/make',
      preview: (draft: string) => `/challenge/make/${draft}`,
      picture: (versionId: string) => `/challenge/p/${versionId}`,
    };
  const b = CHARACTER_REMIX.base;
  return {
    hub: (character: string) => `${b}#${character}`,
    character: (character: string) => `${b}#${character}`,
    make: (from: string) => `${b}/make?from=${from}`,
    makeBase: `${b}/make`,
    preview: (draft: string) => `${b}/make/${draft}`,
    picture: (versionId: string) => `${b}/p/${versionId}`,
  };
}
