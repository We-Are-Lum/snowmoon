import 'server-only';
import type postgres from 'postgres';
import { CHALLENGE } from '../config';
import { designByline } from '../images/byline';
import { bookCharacter } from '../images/designs';
import { entryHref, standing, type Standing } from './entries';
import { entrantCounts, phase } from './rules';
import { CHALLENGE_WORDING as W } from './wording';
import { LANDING_WORDING as L } from './landing-wording';
import { callNameOf } from './names';

/**
 * Everything /challenge/rules shows (owner, 2026-11-04: the rules behind /challenge's "Rules" link), as plain data with
 * its words already written: the deadline, who can enter, what you do, what happens next, the rules, the admins line,
 * each character's count of entrants (a count, never a ranking) and the entries so far, newest first. Every date from
 * CHALLENGE.dates. The public page renders it on the server once CHALLENGE.public is on; before that only admins see
 * it, from GET /api/challenge/view?page=rules (admins only), so no challenge words are in what everyone else is served
 * (owner, 2026-11-04: "admins see /challenge/rules and /challenge/remixes too, exactly like /challenge").
 * src/components/challenge-rules-body.tsx draws it. Nothing ordered by anything but time (P5, P7).
 */
type Sql = postgres.Sql;
export interface RulesRow {
  href: string;
  title: string;
  meta: string;
  thumb: string | null;
}
export interface RulesView {
  adminNote: string | null;
  back: string;
  title: string;
  /** A page-wide "Draft wording" line; null since the owner approved the rules (2026-11-06). */
  draft: string | null;
  /** The intro's own "Draft wording" mark: its picture wording isn't approved yet. */
  introDraft: string | null;
  deadline: string;
  deadlineAfter: string | null;
  who: string | null;
  intro: string;
  /** What happens next; none after the close. */
  next: [string, string] | null;
  rulesHead: string;
  rules: string[];
  notAffiliated: string;
  counts: { head: string; rows: { slug: string; name: string; text: string }[] } | null;
  entriesHead: string;
  entriesOff: string | null;
  entriesNote: string | null;
  entries: RulesRow[];
  entriesNone: string;
  badge: string;
  alt: string;
  adminsHead: string | null;
  byAdmins: { href: string; text: string }[];
}

const callName = callNameOf;

export async function rulesView(sql: Sql | null, now: Date = new Date()): Promise<RulesView> {
  const chars = CHALLENGE.characters.map((s) => bookCharacter(s)).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const none: Standing = { entries: [], byAdmins: [], examples: [], entrants: entrantCounts([]) };
  const st: Standing = sql && CHALLENGE.entries ? await standing(sql).catch(() => none) : none;
  const ph = phase(now);
  const nameOf = (slug: string) => callName(chars.find((c) => c.slug === slug)?.name ?? slug);
  return {
    adminNote: CHALLENGE.public ? null : 'Admins only for now: everyone else gets “not found” here, and nothing opens until the owner opens it (CHALLENGE.public).',
    back: L.back,
    title: L.rulesTitle,
    // The rules, dates and who-can-enter lines were approved (owner, 2026-11-06; "reviewed by the coordinator, approved
    // by the owner"); only the intro's wording is still a draft, so the mark sits beside it alone.
    draft: null,
    // The intro was approved too (owner, 2026-11-06): no "Draft wording" mark is left on the rules page.
    introDraft: null,
    deadline: ph === 'before' ? W.opensOn() : ph === 'open' ? W.deadline() : W.closedOn(),
    deadlineAfter: ph === 'before' ? W.deadline() : null,
    who: ph !== 'closed' ? W.whoCanEnter() : null,
    // After the close, the past tense (the audit, Nate 2026-12-17).
    intro: ph === 'closed' ? W.introClosed() : W.intro(),
    next: ph === 'closed' ? null : [W.nextHead, W.next()],
    rulesHead: W.rulesHead,
    rules: ph === 'closed' ? [...W.rulesClosed(), W.adminsLineClosed] : [...W.rules(), W.adminsLine],
    notAffiliated: W.notAffiliated,
    counts: CHALLENGE.entries ? { head: ph === 'closed' ? W.countsHeadClosed : L.countsHead, rows: chars.map((c) => ({ slug: c.slug, name: callName(c.name), text: W.entrants(st.entrants.get(c.slug) ?? 0) })) } : null,
    entriesHead: ph === 'closed' ? W.entriesHeadClosed : W.entriesHead,
    entriesOff: CHALLENGE.entries ? null : W.entriesOff,
    entriesNote: CHALLENGE.entries && st.entries.length ? W.entriesOrder : null,
    // A picture has one version: no "· v1" for picture entries (owner, 2026-11-07, approved).
    entries: st.entries.map((e) => ({ href: entryHref(e.versionId), title: W.entryLabel(nameOf(e.character), e.title),
    meta: CHALLENGE.pictureEntries ? designByline(e.byName, e.maker) : `${designByline(e.byName, e.maker)} · v${e.versionNo}`, thumb: e.thumb })),
    entriesNone: W.entriesNone,
    badge: W.badge,
    alt: CHALLENGE.pictureEntries ? 'AI-generated picture' : 'AI-generated front view',
    adminsHead: CHALLENGE.entries && st.byAdmins.length > 0 ? W.adminsHead : null,
    byAdmins: st.byAdmins.map((v) => ({ href: entryHref(v.versionId), text: [W.entryLabel(nameOf(v.character), v.title), designByline(v.byName, v.maker), ...(CHALLENGE.pictureEntries ? [] : [`v${v.versionNo}`])].join(' · ') })),
  };
}
