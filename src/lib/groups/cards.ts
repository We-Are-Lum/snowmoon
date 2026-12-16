import 'server-only';
import { createHash } from 'node:crypto';
import type postgres from 'postgres';
import { chapterNumbers, loadChapter, type Block } from '../book';
import { blockText } from '../book-search';
import { WORKING_GROUPS } from '../config';
import { GroupError } from './store';

/**
 * A Design's or a Study's written card (Nate, 2026-12-15: "a written card for each Design, beside its picture … A Study
 * itself gets one card too"; supabase/migrations/NEXT_group_cards.sql). A Design's card says where it comes from ("From
 * the book" or "Builds on the book", with book passages, or "Invented"), why it's plausible and how the story uses it;
 * a Study's card is a summary. Each with an optional link to a longer doc.
 * - Book passages are references, never typed words: the card keeps block ids (c4-b113, or c4-b110–b114 for up to five
 *   in a row), checked against the book's committed text here, and every quote shown is read from that text, word for
 *   word, each time. Card text with eight or more words in a row from the book is refused ("cite the block instead").
 * - A link is kept as written and never opened by the site: no fetch, no preview, no icon.
 * - Versions: a new one never overwrites an old one. Each part remembers the Version it was written in, so a part left as
 *   it was keeps its writer (an agent's words stay its own, marked DRAFT). Its writer, or the group's lead, can remove a
 *   Version: its words, passages and links go, and the same parts kept in later Versions with them; its number, who
 *   wrote it and when stay.
 * - Notes on a card are the group's notes (studio.group_notes), about the card Version, never the picture.
 * Writing a card spends nothing, needs no Run and never remakes a picture. Members only; nothing is published.
 */
type Sql = postgres.Sql;
const L = WORKING_GROUPS.cards;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export const ORIGINS = { book: 'From the book', builds: 'Builds on the book', invented: 'Invented' } as const;
export type Origin = keyof typeof ORIGINS;
export const CARD_NOTE_KINDS = ['note', 'change', 'question'] as const;

// ---- Book passages -----------------------------------------------------------------------------------------------------
const WORDS = new Set(['paragraph', 'quote', 'screen', 'heading', 'dateline']);
export type Passage = { cite: string; chapter: number; from: number; to: number };

function blocksOf(p: Passage): Block[] {
  const ch = loadChapter(p.chapter);
  return ch ? ch.blocks.filter((b) => b.idx >= p.from && b.idx <= p.to) : [];
}

/**
 * A passage as written ("c4-b113", "c4-b110–b114"; a hyphen for the dash is fine), checked against the book: the chapter
 * and every block exist, at most five blocks in a row of one chapter, and at least one of them has words. Returns the
 * passage, or what is wrong with it.
 */
export function parsePassage(raw: unknown): Passage | string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  const m = /^c(\d{1,2})-b(\d{1,4})(?:\s*[–—‒-]\s*(?:c(\d{1,2})-)?b?(\d{1,4}))?$/.exec(s);
  if (!m) return `"${s.slice(0, 40)}" isn't a block id (like c4-b113, or c4-b110–b114 for a few blocks in a row)`;
  const chapter = Number(m[1]), from = Number(m[2]), to = m[4] ? Number(m[4]) : from;
  if (m[3] && Number(m[3]) !== chapter) return `${s}: a passage stays inside one chapter`;
  if (to < from) return `${s}: the last block comes before the first`;
  if (to - from + 1 > L.rangeBlocks) return `${s}: at most ${L.rangeBlocks} blocks in a row`;
  const ch = loadChapter(chapter);
  if (!ch) return `${s}: the book has no chapter ${chapter}`;
  for (let i = from; i <= to; i++) if (!ch.blocks.some((b) => b.idx === i)) return `${s}: chapter ${chapter} has no block ${i}`;
  const cite = from === to ? `c${chapter}-b${from}` : `c${chapter}-b${from}–b${to}`;
  const p = { cite, chapter, from, to };
  if (!blocksOf(p).some((b) => WORDS.has(b.kind) && blockText(b).trim())) return `${cite} has no words (a break or a picture)`;
  return p;
}

/** A passage's words, block by block, read from the book's committed text (never from what anyone typed). */
export function passageQuote(cite: string): { id: string; text: string }[] {
  const p = parsePassage(cite);
  if (typeof p === 'string') return [];
  return blocksOf(p).filter((b) => WORDS.has(b.kind)).map((b) => ({ id: `c${p.chapter}-b${b.idx}`, text: blockText(b).trim() })).filter((b) => b.text);
}

/** A fingerprint of the passage's text in the book (each block's own sha256), so a card can say if the text changed. */
export function passageSha(cite: string): string {
  const p = parsePassage(cite);
  if (typeof p === 'string') return '';
  return sha256(blocksOf(p).map((b) => `c${p.chapter}-b${b.idx}:${b.sha256}`).join('\n'));
}

/** Where a passage starts in the reader. */
export const passageHref = (cite: string) => {
  const m = /^c(\d+)-b(\d+)/.exec(cite);
  return m ? `/chapter/${m[1]}#c${m[1]}-b${m[2]}` : '/chapter/1';
};

// ---- Typed book words --------------------------------------------------------------------------------------------------
// Every run of eight words in the book, by a 53-bit hash, each pointing at its block; a hit is checked against the
// block's words before it counts. Built once, on first use (about 130,000 runs).
type Index = { runs: Map<number, number>; blocks: { id: string; words: string }[] };
let index: Index | null = null;
const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’‘']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
function h53(s: string) {
  let a = 0x811c9dc5, b = 0x9747b28c;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
  return (a >>> 0) * 0x200000 + ((b >>> 0) & 0x1fffff);
}
function bookIndex(): Index {
  if (index) return index;
  const runs = new Map<number, number>(), blocks: Index['blocks'] = [];
  for (const c of chapterNumbers()) {
    for (const b of loadChapter(c)?.blocks ?? []) {
      if (!WORDS.has(b.kind)) continue;
      const w = words(blockText(b));
      if (w.length < L.bookRun) continue;
      const k = blocks.push({ id: `c${c}-b${b.idx}`, words: ` ${w.join(' ')} ` }) - 1;
      for (let i = 0; i + L.bookRun <= w.length; i++) { const h = h53(w.slice(i, i + L.bookRun).join(' ')); if (!runs.has(h)) runs.set(h, k); }
    }
  }
  return (index = { runs, blocks });
}

/** The first run of eight or more of the book's words in a text, with its block; null if there is none. */
export function bookRunIn(text: string): { block: string; words: string } | null {
  const w = words(text);
  if (w.length < L.bookRun) return null;
  const ix = bookIndex();
  for (let i = 0; i + L.bookRun <= w.length; i++) {
    const run = w.slice(i, i + L.bookRun).join(' ');
    const k = ix.runs.get(h53(run));
    if (k !== undefined && ix.blocks[k].words.includes(` ${run} `)) return { block: ix.blocks[k].id, words: run };
  }
  return null;
}

// ---- Links ---------------------------------------------------------------------------------------------------------------
/** The same rule as the database's: https, a host name, no name or password, at most 500 characters. */
const LINK = /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?([/?#][^\s<>"]*)?$/;
export function linkOf(raw: unknown, what: string): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return null;
  if (s.length > L.link) throw new GroupError(`${what}: a link of at most ${L.link} characters`);
  if (!LINK.test(s)) throw new GroupError(`${what}: an https link to a page (no name or password in it)`);
  return s;
}

// ---- A card as written ---------------------------------------------------------------------------------------------------
export type CardInput = { origin?: unknown; passages?: unknown; plausible?: unknown; plausibleLink?: unknown; story?: unknown; storyLink?: unknown; summary?: unknown; summaryLink?: unknown };
export type CardParts = {
  origin: Origin | null; passages: string[] | null; shas: string[] | null;
  plausible: string | null; plausibleLink: string | null; story: string | null; storyLink: string | null; summary: string | null; summaryLink: string | null;
};
const PART_NAMES = { plausible: "Why it's plausible", story: 'How the story uses it', summary: 'The summary' } as const;

function words_(raw: unknown, part: keyof typeof PART_NAMES, max: number): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') throw new GroupError(`${PART_NAMES[part]}: text`);
  const s = raw.trim();
  if (!s) return null;
  if (s.length > max) throw new GroupError(`${PART_NAMES[part]}: at most ${max} characters (this is ${s.length}); long research goes in the linked doc`);
  const run = bookRunIn(s);
  if (run) throw new GroupError(`${PART_NAMES[part]}: "${run.words} …" is the book's words (${run.block}). Cite the block instead: book words come in only as passages.`);
  return s;
}

/** Checks a card as written for a Design or a Study; returns its parts, or refuses with what is wrong. */
export function checkCard(kind: 'design' | 'study', a: CardInput): CardParts {
  if (kind === 'study') {
    for (const k of ['origin', 'passages', 'plausible', 'plausibleLink', 'story', 'storyLink'] as const) {
      if (a[k] !== undefined && a[k] !== null && a[k] !== '' && !(Array.isArray(a[k]) && !(a[k] as unknown[]).length)) throw new GroupError('a Study\'s card has only a summary and its link');
    }
    const summary = words_(a.summary, 'summary', L.summary);
    if (!summary) throw new GroupError(`a Study's card needs its summary (1 to ${L.summary} characters)`);
    return { origin: null, passages: null, shas: null, plausible: null, plausibleLink: null, story: null, storyLink: null, summary, summaryLink: linkOf(a.summaryLink, 'The summary\'s link') };
  }
  if (a.summary !== undefined && a.summary !== null && a.summary !== '') throw new GroupError('a Design\'s card has no summary (that is a Study\'s card)');
  const origin = typeof a.origin === 'string' && a.origin in ORIGINS ? (a.origin as Origin) : null;
  if (!origin) throw new GroupError('Where it comes from: "book" (From the book), "builds" (Builds on the book) or "invented" (Invented)');
  const raw = a.passages === undefined || a.passages === null ? [] : a.passages;
  if (!Array.isArray(raw)) throw new GroupError('passages: a list of block ids');
  let passages: string[] | null = null;
  if (origin === 'invented') {
    if (raw.length) throw new GroupError('"Invented" cites no book passages; choose "From the book" or "Builds on the book" to cite them');
  } else {
    if (!raw.length || raw.length > L.passages) throw new GroupError(`"${ORIGINS[origin]}" cites 1 to ${L.passages} book passages`);
    passages = raw.map((x) => { const p = parsePassage(x); if (typeof p === 'string') throw new GroupError(p); return p.cite; });
    if (new Set(passages).size !== passages.length) throw new GroupError('the same passage twice');
  }
  const plausible = words_(a.plausible, 'plausible', L.plausible);
  const story = words_(a.story, 'story', L.story);
  const plausibleLink = linkOf(a.plausibleLink, 'Why it\'s plausible: the link');
  const storyLink = linkOf(a.storyLink, 'How the story uses it: the link');
  if (plausibleLink && !plausible) throw new GroupError('Why it\'s plausible: a link goes with a few words saying what it is');
  if (storyLink && !story) throw new GroupError('How the story uses it: a link goes with a few words saying what it is');
  return { origin, passages, shas: passages ? passages.map(passageSha) : null, plausible, plausibleLink, story, storyLink, summary: null, summaryLink: null };
}

// ---- Writing and removing ------------------------------------------------------------------------------------------------
export type Target = { design: number } | { study: number };
export type Writer = { person: number; agent?: { id: string | null; name: string; model: string; asked: string } };

const dbError = (e: unknown) => {
  const err = e as { code?: string; message?: string };
  if (err?.code === '22023') return new GroupError(String(err.message ?? '').replace(/^refused: /, ''), /no such/.test(String(err.message)) ? 404 : 400);
  if (err?.code === '23514') return new GroupError('the card doesn\'t fit its rules (a part too long, a link that isn\'t https, or passages that don\'t match "Where it comes from")');
  return e;
};

/** The target's kind, checked against the group (a Design of one of its Studies, or one of its Studies). */
async function targetOf(sql: Sql, group: string, t: Target): Promise<{ item: number | null; board: number | null; kind: 'design' | 'study'; label: string }> {
  if ('design' in t) {
    const [r] = await sql<{ id: string; kind: string; label: string }[]>`select i.id, i.kind, i.label from studio.group_items i join studio.group_boards b on b.id = i.board_id where i.id = ${t.design} and b.group_key = ${group}`;
    if (!r) throw new GroupError('no such Design', 404);
    if (r.kind !== 'design') throw new GroupError('cards are for Designs and Studies, not Shots (not in this release)');
    return { item: n(r.id), board: null, kind: 'design', label: r.label };
  }
  const [r] = await sql<{ id: string; kind: string; title: string }[]>`select id, kind, title from studio.group_boards where id = ${t.study} and group_key = ${group}`;
  if (!r) throw new GroupError('no such Study', 404);
  if (r.kind !== 'study') throw new GroupError('cards are for Designs and Studies, not Scenes (not in this release)');
  return { item: null, board: n(r.id), kind: 'study', label: r.title };
}

/** The card's newest Version not removed, or null. */
export async function newestCard(sql: Sql, group: string, t: Target): Promise<{ id: number; n: number } | null> {
  const tt = await targetOf(sql, group, t);
  const [r] = await sql<{ id: string; n: number }[]>`select id, n from studio.group_card_versions where group_key = ${group} and removed_at is null
    and ${tt.item !== null ? sql`item_id = ${tt.item}` : sql`board_id = ${tt.board}`} order by n desc limit 1`;
  return r ? { id: n(r.id)!, n: r.n } : null;
}

/**
 * Adds the next Version of a card. `basedOn` is the Version it started from (the page's form starts from the newest);
 * 'newest' takes the newest not removed (an agent's). Parts left as they were keep their writer.
 */
export async function addCard(sql: Sql, group: string, t: Target, input: CardInput, w: Writer, basedOn: number | 'newest' | null = null, answers: number[] = []) {
  const tt = await targetOf(sql, group, t);
  const p = checkCard(tt.kind, input);
  if (w.agent) {
    if (!w.agent.name.trim() || w.agent.name.length > 80) throw new GroupError('the agent\'s name: 1 to 80 characters');
    if (!w.agent.model.trim() || w.agent.model.length > L.agentModel) throw new GroupError(`model: the model you are, 1 to ${L.agentModel} characters`);
    if (!w.agent.asked.trim() || w.agent.asked.length > L.agentAsked) throw new GroupError(`asked: what your person asked you, 1 to ${L.agentAsked} characters`);
  }
  const base = basedOn === 'newest' ? (await newestCard(sql, group, t))?.id ?? null : basedOn;
  try {
    const [v] = await sql<{ id: string; n: number }[]>`select * from studio.group_add_card_version(${group}, ${tt.item}, ${tt.board}, ${base},
      ${p.origin}, ${p.passages}, ${p.shas}, ${p.plausible}, ${p.plausibleLink}, ${p.story}, ${p.storyLink}, ${p.summary}, ${p.summaryLink},
      ${w.person}, ${w.agent?.id ?? null}, ${w.agent?.name.trim() ?? null}, ${w.agent?.model.trim() ?? null}, ${w.agent?.asked.trim() ?? null}, ${answers.length ? answers : null})`;
    return { id: n(v.id)!, n: v.n, label: tt.label, kind: tt.kind };
  } catch (e) { throw dbError(e); }
}

/** Its writer, or the group's lead (`lead`: the route checked), removes a card Version. */
export async function removeCard(sql: Sql, group: string, cardId: number, person: number, lead: boolean): Promise<'removed' | 'already'> {
  const [r] = await sql<{ s: string }[]>`select studio.group_remove_card_version(${group}, ${cardId}, ${person}, ${lead}) as s`;
  if (r.s === 'no_card') throw new GroupError('no such card Version', 404);
  if (r.s === 'not_yours') throw new GroupError('only its writer or the group\'s lead removes a card Version', 403);
  return r.s as 'removed' | 'already';
}

/** A member's note on a card Version: the group's note, about the card, never the picture. */
export async function addCardNote(sql: Sql, group: string, cardId: unknown, person: number, body: unknown, kind: unknown = 'note') {
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 2000) throw new GroupError('a note of 1 to 2,000 characters');
  const k = typeof kind === 'string' && (CARD_NOTE_KINDS as readonly string[]).includes(kind) ? kind : 'note';
  const id = Number(cardId);
  if (!Number.isInteger(id) || id < 1) throw new GroupError('no such card Version', 404);
  const [c] = await sql<{ removed: boolean }[]>`select removed_at is not null as removed from studio.group_card_versions where id = ${id} and group_key = ${group}`;
  if (!c) throw new GroupError('no such card Version', 404);
  if (c.removed) throw new GroupError('that card Version was removed', 409);
  const [r] = await sql<{ id: string }[]>`insert into studio.group_notes (card_version_id, person, body, kind) values (${id}, ${person}, ${text}, ${k}) returning id`;
  return n(r.id)!;
}

// ---- Reading -------------------------------------------------------------------------------------------------------------
type Row = {
  id: string; n: number; item_id: string | null; board_id: string | null; based_on: string | null; origin: string | null; passages: string[] | null; passage_sha256: string[] | null;
  plausible: string | null; plausible_link: string | null; story: string | null; story_link: string | null; summary: string | null; summary_link: string | null;
  origin_from: string | null; plausible_from: string | null; story_from: string | null; summary_from: string | null;
  person: string | null; agent_name: string | null; agent_model: string | null; agent_asked: string | null; created_at: Date; removed_at: Date | null; removed_by: string | null;
};
/** The member who wrote it, or whose agent did; null once their name was taken off (an account's deletion). */
export type CardWriter = { person: number | null; agent: { name: string | null; model: string; asked: string | null } | null };
/** A part: its words (null if empty, or removed with the Version it was written in), the Version it was written in, by whom. */
export type CardPart = { text: string | null; link: string | null; writtenIn: number; by: CardWriter; draft: boolean; removedWith: number | null };
export type CardPassage = { cite: string; href: string; blocks: { id: string; text: string }[]; changed: boolean };
export type CardNote = { id: number; person: number; body: string; kind: string; createdAt: Date; answeredBy: number | null };
export type CardVersion = {
  id: number; n: number; basedOn: number | null; createdAt: Date; by: CardWriter; draft: boolean;
  removed: { at: Date; by: number | null } | null;
  origin: (CardPart & { kind: Origin | null; label: string | null; passages: CardPassage[] }) | null;
  plausible: CardPart | null; story: CardPart | null; summary: CardPart | null;
  notes: CardNote[]; answers: { noteId: number; body: string }[];
};

const writerOf = (r: Row): CardWriter => ({ person: n(r.person), agent: r.agent_model ? { name: r.agent_name, model: r.agent_model, asked: r.agent_asked } : null });

/** Every Version of a Design's or a Study's card, newest first, with its notes; quotes read from the book now. */
export async function cardOf(sql: Sql, group: string, t: Target): Promise<{ kind: 'design' | 'study'; label: string; versions: CardVersion[] }> {
  const tt = await targetOf(sql, group, t);
  const rows = await sql<Row[]>`select id, n, item_id, board_id, based_on, origin, passages, passage_sha256, plausible, plausible_link, story, story_link, summary, summary_link,
      origin_from, plausible_from, story_from, summary_from, person, agent_name, agent_model, agent_asked, created_at, removed_at, removed_by
    from studio.group_card_versions where group_key = ${group} and ${tt.item !== null ? sql`item_id = ${tt.item}` : sql`board_id = ${tt.board}`} order by n desc`;
  if (!rows.length) return { kind: tt.kind, label: tt.label, versions: [] };
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ids = rows.map((r) => r.id);
  const notes = await sql<{ id: string; card_version_id: string; person: string; body: string; kind: string; created_at: Date; answered_by: number | null }[]>`
    select nt.id, nt.card_version_id, nt.person, nt.body, nt.kind, nt.created_at,
      (select min(c.n) from studio.group_card_answers a join studio.group_card_versions c on c.id = a.card_version_id where a.note_id = nt.id) as answered_by
    from studio.group_notes nt where nt.card_version_id in ${sql(ids)} order by nt.created_at`;
  const answers = await sql<{ card_version_id: string; note_id: string; body: string }[]>`
    select a.card_version_id, a.note_id, nt.body from studio.group_card_answers a join studio.group_notes nt on nt.id = a.note_id where a.card_version_id in ${sql(ids)}`;
  const part = (r: Row, text: string | null, link: string | null, from: string | null): CardPart | null => {
    const src = from ? byId.get(from) ?? r : r;
    if (text === null && !from) return null;
    const by = writerOf(src);
    return { text, link, writtenIn: src.n, by, draft: by.agent !== null, removedWith: text === null && src.removed_at ? src.n : null };
  };
  const versions = rows.map((r): CardVersion => {
    const by = writerOf(r);
    const o = part(r, r.origin, null, r.origin_from);
    const origin = o ? {
      ...o, kind: (r.origin as Origin | null), label: r.origin ? ORIGINS[r.origin as Origin] : null,
      passages: (r.passages ?? []).map((cite, i) => ({ cite, href: passageHref(cite), blocks: passageQuote(cite), changed: !!r.passage_sha256 && passageSha(cite) !== r.passage_sha256[i] })),
    } : null;
    const parts = [origin, part(r, r.plausible, r.plausible_link, r.plausible_from), part(r, r.story, r.story_link, r.story_from), part(r, r.summary, r.summary_link, r.summary_from)];
    return {
      id: n(r.id)!, n: r.n, basedOn: r.based_on ? byId.get(r.based_on)?.n ?? null : null, createdAt: r.created_at, by,
      draft: by.agent !== null || parts.some((x) => x?.draft && x.text !== null),
      removed: r.removed_at ? { at: r.removed_at, by: n(r.removed_by) } : null,
      origin, plausible: parts[1], story: parts[2], summary: parts[3],
      notes: notes.filter((x) => x.card_version_id === r.id).map((x) => ({ id: n(x.id)!, person: n(x.person)!, body: x.body, kind: x.kind, createdAt: x.created_at, answeredBy: x.answered_by })),
      answers: answers.filter((a) => a.card_version_id === r.id).map((a) => ({ noteId: n(a.note_id)!, body: a.body })),
    };
  });
  return { kind: tt.kind, label: tt.label, versions };
}

/** Per Design and per Study of the group: its card's newest Version not removed, and the asks on its card not answered. */
export async function cardSummaries(sql: Sql, group: string) {
  const rows = await sql<{ item_id: string | null; board_id: string | null; n: number | null; open_asks: number }[]>`
    select c.item_id, c.board_id,
      max(c.n) filter (where c.removed_at is null) as n,
      (select count(*)::int from studio.group_notes nt join studio.group_card_versions c2 on c2.id = nt.card_version_id
        where c2.group_key = ${group} and c2.item_id is not distinct from c.item_id and c2.board_id is not distinct from c.board_id
          and nt.kind in ('change', 'question') and not exists (select 1 from studio.group_card_answers a where a.note_id = nt.id)) as open_asks
    from studio.group_card_versions c where c.group_key = ${group} group by c.item_id, c.board_id`;
  return {
    designs: new Map(rows.filter((r) => r.item_id).map((r) => [n(r.item_id)!, { n: r.n, openAsks: r.open_asks }])),
    studies: new Map(rows.filter((r) => r.board_id).map((r) => [n(r.board_id)!, { n: r.n, openAsks: r.open_asks }])),
  };
}

/**
 * The open list's notes on cards, by the picture notes' rule (Nate, 2026-12-16, answer (a); store.ts openNotes): an
 * ask (Ask for a change, Question) until a later card Version answers it; a Note while its card Version is the card's
 * newest (removed or not), marked as a Note. Each marked as about the card.
 */
export async function openCardNotes(sql: Sql, group: string) {
  const rows = await sql<{ id: string; card_version_id: string; n: number; item_id: string | null; board_id: string | null; label: string; board_title: string; person: string; body: string; kind: string; created_at: Date }[]>`
    select nt.id, nt.card_version_id, c.n, c.item_id, c.board_id, coalesce(i.label, b.title) as label, b.title as board_title, nt.person, nt.body, nt.kind, nt.created_at
    from studio.group_notes nt join studio.group_card_versions c on c.id = nt.card_version_id
    left join studio.group_items i on i.id = c.item_id
    join studio.group_boards b on b.id = coalesce(i.board_id, c.board_id)
    where c.group_key = ${group} and (
      (nt.kind in ('change', 'question') and not exists (select 1 from studio.group_card_answers a where a.note_id = nt.id))
      or (nt.kind not in ('change', 'question') and c.n = (select max(c2.n) from studio.group_card_versions c2
        where (c.item_id is not null and c2.item_id = c.item_id) or (c.board_id is not null and c2.board_id = c.board_id))))
    order by nt.created_at, nt.id`;
  return rows.map((r) => ({
    id: n(r.id)!, about: 'card' as const, ask: r.kind === 'change' || r.kind === 'question', card: `card v${r.n}`, cardVersionId: n(r.card_version_id)!, cardN: r.n,
    ...(r.item_id ? { itemId: n(r.item_id)!, item: r.label } : { studyId: n(r.board_id)!, study: r.label }),
    board: r.board_title, person: n(r.person)!, body: r.body, kind: r.kind, createdAt: r.created_at,
  }));
}
