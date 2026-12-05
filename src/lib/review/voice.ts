import 'server-only';
import type postgres from 'postgres';
import { readPostAddress } from '../challenge/post-links';
import { publicUrl } from '../voice/public-store';
import { recipePassageLabel } from '../voice/passage';
import { linkParts } from './links';
import type { Hint, BountyRules } from './rules';
import type { SocialLink, TakeState, TakeView } from './types';

/**
 * The Ephelion voice bounty on /admin/bounty (owner, 2026-12-05; branch bounty-voice; poidh.xyz's 1582). A claim
 * should hold two links: the take on snowmoon.party (/ephelion/take/<id>) and the post that shares it (Farcaster,
 * Bluesky, Lens or X). For each claim: the take is looked up in the site's own database (studio.voice_publications: a
 * take there was recorded and converted on the site), and shown with its player when it is live; the post is read as
 * for the backstory bounty (src/lib/review/inline.ts). Flags, never labels: a missing link, a take that isn't on the
 * site, and an address over the bounty's own limit per person. Read-only: nothing is sent to poidh.
 */
type Sql = postgres.Sql;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const TAKE = new RegExp(`^https?://(?:www\\.)?snowmoon\\.party/ephelion/take/(${UUID})(?:[/?#]|$)`, 'i');
const X_POST = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d{5,25}(?:[/?#]|$)/i;

/** The take ids a claim links (snowmoon.party/ephelion/take/<id>), in order, no repeats. */
export function takeIdsIn(description: string): string[] {
  const out: string[] = [];
  for (const p of linkParts(description)) {
    if (!('href' in p)) continue;
    const m = TAKE.exec(p.href);
    if (m && !out.includes(m[1].toLowerCase())) out.push(m[1].toLowerCase());
  }
  return out;
}

/** The social posts a claim links: Farcaster, Bluesky or Lens (read as Submit reads them), or X (a link only). */
export function socialLinksIn(description: string): SocialLink[] {
  const out: SocialLink[] = [];
  for (const p of linkParts(description)) {
    if (!('href' in p)) continue;
    const r = readPostAddress(p.href);
    if (r.ok) out.push({ network: r.ref.network, url: p.href });
    else if (X_POST.test(p.href)) out.push({ network: 'x', url: p.href });
  }
  return out.filter((x, i) => out.findIndex((y) => y.url === x.url) === i);
}

/** The takes, from the site's own records: live, hidden after a report, taken down by its maker, or not a take here. */
export async function takesById(sql: Sql, ids: string[]): Promise<Map<string, TakeView>> {
  const out = new Map<string, TakeView>();
  const want = [...new Set(ids)];
  if (!want.length) return out;
  const rows = await sql<{ id: string; published_at: Date; taken_down_at: Date | null; hidden_at: Date | null; recipe: Record<string, unknown>; files: { role: string; key: string; part?: string; replaces?: [number, number] | null }[] }[]>`
    select id::text, published_at, taken_down_at, hidden_at, recipe, files from studio.voice_publications where id in ${sql(want)} and kind = 'take'`;
  for (const id of want) {
    const r = rows.find((x) => x.id === id);
    const href = `/ephelion/take/${id}`;
    if (!r) {
      out.set(id, { id, href, state: 'not-found', title: null, passage: null, performer: null, voice: null, label: null, publishedAt: null, picture: null, audio: [] });
      continue;
    }
    const rec = r.recipe as { speech?: { title?: string }; performer?: { name?: string | null }; voice?: { preset?: { name?: string } }; take?: { label?: string } };
    const state: TakeState = r.taken_down_at ? 'taken-down' : r.hidden_at ? 'hidden' : 'live';
    const files = state === 'live' ? r.files : [];
    const pic = files.find((f) => f.role === 'picture');
    out.set(id, {
      id, href, state, title: rec.speech?.title ?? null, passage: recipePassageLabel(rec.speech), performer: rec.performer?.name ?? null,
      voice: rec.voice?.preset?.name ?? null, label: rec.take?.label ?? null, publishedAt: new Date(r.published_at).toISOString(),
      picture: pic ? publicUrl(pic.key) : null,
      audio: files.filter((f) => f.role === 'audio').map((f) => ({ url: publicUrl(f.key), part: f.part ?? 'take', replaces: f.replaces ?? null })),
    });
  }
  return out;
}

const STATE_WORDS: Record<Exclude<TakeState, 'live'>, string> = {
  'not-found': 'The take link isn’t a take on snowmoon.party.',
  hidden: 'The take is hidden (after a report).',
  'taken-down': 'The take was taken down by its maker.',
};

/**
 * The hints (✓ ✗ ?) and flags for one claim. Flags (owner, 2026-12-05): a missing take link or post link, a take that
 * isn't live on the site, and an address over the bounty's limit per person. Each hint quotes the bounty's own rule.
 */
export function voiceHints(rules: BountyRules, claim: { createdAt: string }, takes: TakeView[], socials: SocialLink[], nth: { n: number; of: number }): { hints: Hint[]; flags: string[] } {
  const hints: Hint[] = [];
  const flags: string[] = [];
  const step1 = rules.steps.find((s) => /made on the site|snowmoon\.party/i.test(s)) ?? null;
  const step2 = rules.steps.find((s) => /share/i.test(s)) ?? null;
  if (!takes.length) {
    hints.push({ key: 'take', state: 'no', text: 'No link to a take on snowmoon.party.', rule: step1 });
    flags.push('Missing the take link');
  } else {
    const live = takes.filter((t) => t.state === 'live');
    const bad = takes.filter((t) => t.state !== 'live');
    hints.push(live.length
      ? { key: 'take', state: 'yes', text: `Links ${live.length === 1 ? 'a live take' : `${live.length} live takes`} on snowmoon.party, made on the site.${bad.length ? ` ${bad.map((t) => STATE_WORDS[t.state as Exclude<TakeState, 'live'>]).join(' ')}` : ''}`, rule: step1 }
      : { key: 'take', state: 'no', text: bad.map((t) => STATE_WORDS[t.state as Exclude<TakeState, 'live'>]).join(' '), rule: step1 });
    if (!live.length) flags.push('The take isn’t on the site');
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
  hints.push({ key: 'perPerson', state: pp ? (over ? 'no' : 'yes') : 'unknown', text: `This address's ${nth.n}${nth.n % 100 >= 11 && nth.n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][nth.n % 10] ?? 'th'} claim of ${nth.of} on this bounty.`, rule: pp?.text ?? null });
  if (over) flags.push(`Over ${pp!.max} submissions from this address`);
  return { hints, flags };
}
