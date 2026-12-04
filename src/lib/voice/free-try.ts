import 'server-only';
import type postgres from 'postgres';
import { IMAGES } from '../config';
import { checkNeynar } from '../images/neynar';
import { refusalFor } from '../images/gate';
import { isSocialPerson } from '../people';
import { freeFor } from '../social/free';
import { voiceInsider } from './flag';
import { FREE_TRY_LINES } from './free-try-wording';

/**
 * The free try (Nate, 2026-12-04: "one free entry ever"; 0059_voice_every_signin.sql): one whole conversion and up to
 * 3 redone sentences, once per person, for anyone signed in who passes the site's free check, the same check as for
 * free pictures (src/lib/images/gate.ts): a Farcaster account with a Neynar score of at least IMAGES.neynarMinScore; a
 * Lens or Bluesky account by freeFor (its own check, or the account it is linked to); a wallet alone never passes (it
 * links an account that does). Admins and testers keep their daily allowance instead. Only the counts are kept (who,
 * how many), never a score. Money buys extra generations, never entries (a later PR, behind its own switch).
 *
 * Words: DRAFT, by the coding agent (Claude, a closed model by Anthropic), for Nate's reread.
 */
type Sql = postgres.Sql;
export type Part = 'whole' | 'sentence';

export const FREE_TRY_WORDING = {
  wallet: 'Your free try comes with a Farcaster, Lens or Bluesky account that passes the site’s check. Link one to this wallet to record.',
  wholeUsed: FREE_TRY_LINES.wholeUsed,
  sentencesUsed: 'You’ve redone the 3 sentences your free try includes. Extra generations open soon.',
  sentenceFirst: 'Turn your whole recording into his voice first; then you can redo up to 3 sentences.',
  unreachable: 'We can’t check your account right now. Try again in a minute.',
  line: FREE_TRY_LINES.line,
} as const;

export type FreeCheck = { ok: true } | { ok: false; status: 403 | 503; error: string; reason: string };

/** Whether this person passes the site's free check (insiders always do). Never stores or returns a score. */
export async function passesFreeCheck(sql: Sql, person: number): Promise<FreeCheck> {
  if (voiceInsider(person) || IMAGES.invited.includes(person)) return { ok: true };
  if (isSocialPerson(person)) {
    const d = await freeFor(sql, person);
    if (d.free) return { ok: true };
    return { ok: false, status: d.reason === 'lens-unreachable' || d.reason === 'bluesky-unreachable' ? 503 : 403, error: d.error, reason: d.reason };
  }
  if (person < 0) return { ok: false, status: 403, error: FREE_TRY_WORDING.wallet, reason: 'link-needed' };
  const r = await checkNeynar(sql, person, IMAGES.neynarMinScore);
  if (!r.ok) return { ok: false, status: 503, error: FREE_TRY_WORDING.unreachable, reason: 'unreachable' };
  return r.passed ? { ok: true } : { ok: false, status: 403, error: refusalFor(r), reason: 'score' };
}

/** Use one part of the free try; false when that part is used (or, for a sentence, before the whole). */
export async function useFreeTry(sql: Sql, person: number, part: Part): Promise<boolean> {
  const [r] = await sql<{ ok: boolean }[]>`select studio.use_voice_free_try(${person}::bigint, ${part}) as ok`;
  return Boolean(r?.ok);
}
/** Give a part back: the conversion failed before anything was charged. */
export async function giveBackFreeTry(sql: Sql, person: number, part: Part): Promise<void> {
  await sql`select studio.give_back_voice_free_try(${person}::bigint, ${part})`;
}
/** What's left of the free try, for the page: null for insiders (their daily allowance applies). */
export async function freeTryLeft(sql: Sql, person: number): Promise<{ whole: boolean; sentences: number } | null> {
  if (voiceInsider(person)) return null;
  const [r] = await sql<{ wholes: number; sentences: number }[]>`select wholes, sentences from studio.voice_free_tries where person = ${person}`;
  return { whole: !r || r.wholes === 0, sentences: r ? 3 - r.sentences : 3 };
}
/** The refusal when a part is used. */
export const usedRefusal = (part: Part, wholeUsed: boolean) => (part === 'whole' ? FREE_TRY_WORDING.wholeUsed : wholeUsed ? FREE_TRY_WORDING.sentencesUsed : FREE_TRY_WORDING.sentenceFirst);
