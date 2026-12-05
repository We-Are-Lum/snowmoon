import 'server-only';
import type postgres from 'postgres';
import { CHALLENGE } from '../config';
import { bookCharacter } from '../images/designs';
import type { CardTile } from '~/components/challenge-card';
import { flowPaths } from '../character-remix';
import { startingSheets } from './entries';
import { basesOf, baseCountOf } from './rules';
import { LANDING_WORDING as L } from './landing-wording';
import { CHALLENGE_WORDING as W } from './wording';
import { callNameOf } from './names';
import { styleLabel } from './make-wording';

/**
 * "Remix a character" (owner, 2026-12-04), /references/remix-a-character: each of the remix challenge's characters with
 * its starting pictures (its bases), each opening the remix screen. No entry, submit step, dates or challenge wording.
 * The words are DRAFT, by the coding agent (Claude, a closed model by Anthropic), for the owner's reread.
 */
type Sql = postgres.Sql;

export const STANDING_WORDING = {
  title: 'Remix a character', // the owner's name for it (2026-12-04)
  line: 'Pick a picture of one of the book’s characters, describe what to change, and publish your remix.', // DRAFT
  limits: 'A remix uses your free pictures for the day, as every picture made here does.', // DRAFT
  remixThis: 'Remix this',
  look: 'Look invented by this edition: the book doesn’t describe it.',
  alt: (name: string) => `AI-generated picture of ${name}`,
  none: (name: string) => `No picture of ${name} to start from yet.`, // DRAFT
  notAffiliated: W.notAffiliated,
} as const;

export type StandingCharacter = { slug: string; name: string; bases: CardTile[]; none: string | null };

export async function standingView(sql: Sql | null): Promise<{ characters: StandingCharacter[]; w: typeof STANDING_WORDING }> {
  const P = flowPaths('standing');
  const chars = CHALLENGE.characters.filter((s) => bookCharacter(s));
  const characters = await Promise.all(
    chars.map(async (slug) => {
      const name = callNameOf(bookCharacter(slug)?.name ?? slug);
      const list = sql ? await startingSheets(sql, slug).catch(() => []) : [];
      const picked = basesOf(slug).length > 0;
      const bases = list.slice(0, picked ? baseCountOf(slug) : 1).map(
        (s): CardTile => ({ versionId: s.versionId, thumb: s.thumb, title: s.title, byName: s.byName, byFid: s.byFid, href: P.make(s.versionId), label: picked ? (s.style ? styleLabel(s.style) : L.baseLabel) : L.sheetLabel }),
      );
      return { slug, name, bases, none: bases.length ? null : STANDING_WORDING.none(name) };
    }),
  );
  return { characters, w: STANDING_WORDING };
}
