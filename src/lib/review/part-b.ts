import 'server-only';
import type postgres from 'postgres';
import { linkParts } from './links';
import type { BountyRules, Hint } from './rules';
import type { SocialLink, StoryboardView } from './types';
import { publishedPartB } from '../voice/part-b-server';
import { partBTake } from '../voice/part-b';
import { speechById } from '../voice/speech';

/**
 * Part B's bounty on /admin/bounty (Nate, 2026-12-16; poidh.xyz's 1606). A claim should hold two links: a published
 * storyboard on snowmoon.party (/ephelion/storyboard/<id>) and the post that shares it (Farcaster, Bluesky, Lens or X),
 * up to 4 claims a person, one per speech. Each storyboard is looked up in the site's own records
 * (studio.part_b_publications: live, unpublished by its maker, or not one here) and shown with its first picture when
 * live; the post is read as the voice bounty's (src/lib/review/voice.ts). Flags, never labels: a missing link, a
 * storyboard that isn't live, two claims on one speech, and an address over the bounty's limit. Read-only.
 */
type Sql = postgres.Sql;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const STORYBOARD = new RegExp(`^https?://(?:www\\.)?snowmoon\\.party/ephelion/storyboard/(${UUID})(?:[/?#]|$)`, 'i');

/** The storyboard ids a claim links (snowmoon.party/ephelion/storyboard/<id>), in order, no repeats. */
export function storyboardIdsIn(description: string): string[] {
  const out: string[] = [];
  for (const p of linkParts(description)) {
    if (!('href' in p)) continue;
    const m = STORYBOARD.exec(p.href);
    if (m && !out.includes(m[1].toLowerCase())) out.push(m[1].toLowerCase());
  }
  return out;
}

const titleOf = (speechId: string | null) => {
  if (!speechId) return null;
  const t = partBTake(speechId);
  return speechById(t?.speech ?? speechId)?.title ?? null;
};

/** The storyboards, from the site's own records: live (with its page's title, maker and first picture), unpublished, or not one here. */
export async function storyboardsById(sql: Sql, ids: string[]): Promise<Map<string, StoryboardView>> {
  const out = new Map<string, StoryboardView>();
  const want = [...new Set(ids)];
  if (!want.length) return out;
  const rows = await sql<{ id: string; speech_id: string; name: string | null; published_at: Date; unpublished_at: Date | null }[]>`
    select id::text, speech_id, name, published_at, unpublished_at from studio.part_b_publications where id in ${sql(want)}`;
  for (const id of want) {
    const href = `/ephelion/storyboard/${id}`;
    const r = rows.find((x) => x.id === id);
    if (!r) {
      out.set(id, { id, href, state: 'not-found', speechId: null, title: null, maker: null, publishedAt: null, picture: null, shots: 0 });
      continue;
    }
    const live = r.unpublished_at ? null : await publishedPartB(sql, id).catch(() => null);
    out.set(id, {
      id, href, state: live ? 'live' : 'unpublished', speechId: r.speech_id, title: live?.title ?? titleOf(r.speech_id), maker: r.name,
      publishedAt: new Date(r.published_at).toISOString(), picture: live?.shots[0]?.url ?? null, shots: live?.shots.length ?? 0,
    });
  }
  return out;
}

const STATE_WORDS = {
  'not-found': 'The storyboard link isn’t a published storyboard on snowmoon.party.',
  unpublished: 'The storyboard was unpublished by its maker (if they republished it, it has a new link).',
} as const;

/**
 * The hints (✓ ✗ ?) and flags for one claim: a missing storyboard or post link, a storyboard that isn't live, the close,
 * the bounty's limit per person, and one claim per speech (another claim from this address on the same speech).
 */
export function partBHints(rules: BountyRules, claim: { createdAt: string }, boards: StoryboardView[], socials: SocialLink[], nth: { n: number; of: number }, sameSpeech: number): { hints: Hint[]; flags: string[] } {
  const hints: Hint[] = [];
  const flags: string[] = [];
  const step1 = rules.steps.find((s) => /storyboard|snowmoon\.party/i.test(s)) ?? null;
  const step2 = rules.steps.find((s) => /shar/i.test(s)) ?? null;
  if (!boards.length) {
    hints.push({ key: 'take', state: 'no', text: 'No link to a published storyboard on snowmoon.party.', rule: step1 });
    flags.push('Missing the storyboard link');
  } else {
    const live = boards.filter((b) => b.state === 'live');
    const bad = boards.filter((b) => b.state !== 'live');
    hints.push(live.length
      ? { key: 'take', state: 'yes', text: `Links ${live.length === 1 ? 'a published storyboard' : `${live.length} published storyboards`} on snowmoon.party.${bad.length ? ` ${bad.map((b) => STATE_WORDS[b.state as Exclude<StoryboardView['state'], 'live'>]).join(' ')}` : ''}`, rule: step1 }
      : { key: 'take', state: 'no', text: bad.map((b) => STATE_WORDS[b.state as Exclude<StoryboardView['state'], 'live'>]).join(' '), rule: step1 });
    if (!live.length) flags.push('The storyboard isn’t published on the site');
  }
  if (!socials.length) {
    hints.push({ key: 'post', state: 'no', text: 'No link to a post on Farcaster, Bluesky, Lens or X.', rule: step2 });
    flags.push('Missing the post link');
  } else {
    hints.push({ key: 'post', state: 'yes', text: `Links a post on ${[...new Set(socials.map((s) => ({ farcaster: 'Farcaster', bluesky: 'Bluesky', lens: 'Lens', x: 'X' })[s.network]))].join(', ')}.`, rule: step2 });
  }
  const cl = rules.close;
  const pacific = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(claim.createdAt));
  hints.push(cl
    ? { key: 'onTime', state: Date.parse(claim.createdAt) < Date.parse(cl.endsAt) ? 'yes' : 'no', text: `${Date.parse(claim.createdAt) < Date.parse(cl.endsAt) ? 'Made before the close' : 'Made after the close'}: ${pacific} PT.`, rule: cl.text }
    : { key: 'onTime', state: 'unknown', text: `Made ${pacific} PT. The bounty's text doesn't give a close to check against.`, rule: null });
  const pp = rules.perPerson;
  const over = pp ? nth.n > pp.max : false;
  hints.push({ key: 'perPerson', state: pp ? (over ? 'no' : 'yes') : 'unknown', text: `This address's ${nth.n}${nth.n % 100 >= 11 && nth.n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][nth.n % 10] ?? 'th'} claim of ${nth.of} on this bounty.${sameSpeech ? ` ${sameSpeech === 1 ? 'Another of its claims is' : `${sameSpeech} of its other claims are`} on the same speech.` : ''}`, rule: pp?.text ?? null });
  if (over) flags.push(`Over ${pp!.max} claims from this address`);
  if (sameSpeech) flags.push('Another claim from this address is on the same speech');
  return { hints, flags };
}
