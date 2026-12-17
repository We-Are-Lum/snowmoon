import 'server-only';
import type postgres from 'postgres';
import { formatEther } from 'viem';
import { isAdmin } from '../admins';
import { BOUNTY_REVIEW as B, IMAGES, REVIEW_BOUNTIES, type ReviewBounty } from '../config';
import { socialLinksIn, takeIdsIn, takesById, voiceHints } from './voice';
import { partBHints, storyboardIdsIn, storyboardsById } from './part-b';
import { bookCharacter } from '../images/designs';
import { byline } from '../images/byline';
import { callNameOf } from '../challenge/names';
import { challengePictures, type ChallengePicture } from '../challenge/pictures';
import { entryHref, notEnteredAll, standing, type NotEntered, type Standing } from '../challenge/entries';
import { backstoryOf } from '../challenge/backstories';
import { linkedTo } from '../wallet/credit';
import { configLink } from '../wallet/links';
import { onChain, type OnChain, type Reader } from './chain';
import { hintsFor, linkedFiles, linkedPages, readRules, type LinkedPicture } from './rules';
import { basescanAddress, blueskyProfile, farcasterProfile, lensProfile, poidhAccount, tokenUriHref } from './links';
import { isSocialPerson, isWalletPerson, socialAccountOf, walletAccountOf } from '../people';
import { ARCHIVE_REASON_MAX, isKind, isLabel, LABELS, type ClaimCard, type EntryCard, type InlineView, type Kind, type LabelKey, type Marks, type NotEnteredCard, type PostSlot, type PublishedCard, type ReviewView } from './types';
import { postRefsIn, postView, profilesByAddress, storedRef } from './inline';

/**
 * /admin/bounty's answers (owner, 2026-11-23; branch bounty-review). Admins only: everyone else gets 404 before
 * anything is read, on Base or in the database. The bounty's claims are read on Base each time (src/lib/review/chain.ts,
 * cached a minute), never stored; the labels and notes are the admins' own, private (P5: no public page, feed, agent
 * tool or API reads studio.review_*; npm run test:bounty-review scans every file). It sorts newest first, under P5b's
 * exception for admin-only pages. It publishes nothing and changes nothing anyone else sees.
 */
type Sql = postgres.Sql;
/** The challenge's entries; tests pass their own. */
export type EntriesOf = (sql: Sql) => Promise<Pick<Standing, 'entries'>>;
export type Answer<T> = { status: 200; body: T } | { status: 400 | 404 | 409 | 503; body: { error: string } };

const missing = (e: unknown) => (e as { code?: string })?.code === '42P01';
export const claimSubject = (claimId: number, bountyId: number = B.bountyId) => `${bountyId}:${claimId}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Which Base reader answers, as words: the address only when it is Base's own (a BASE_RPC_URL may hold a key). */
export const rpcInUse = () => (process.env.BASE_RPC_URL ? 'BASE_RPC_URL (set for this deployment)' : IMAGES.prepaid.rpcUrl);

/** Names the site knows for these FIDs, from their own published work (no outside lookup). */
async function namesOf(sql: Sql, fids: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const want = [...new Set(fids.filter((f) => Number.isSafeInteger(f) && f > 0))];
  if (!want.length) return out;
  const rows = await sql<{ fid: string; name: string }[]>`
    select distinct on (e.created_by_fid) e.created_by_fid::text as fid, coalesce(r.params->>'by_name', v.body->>'by_name') as name
    from studio.elements e
    join studio.element_versions v on v.element_id = e.id
    left join studio.recipes r on r.id = v.recipe_id
    where e.created_by_fid in ${sql(want)} and coalesce(r.params->>'by_name', v.body->>'by_name') is not null
    order by e.created_by_fid, v.created_at desc`;
  for (const r of rows) out.set(Number(r.fid), r.name);
  return out;
}

/** For each claimer address: the FID the site shows its work under (a linked wallet account, or the config's links). */
async function fidsOfAddresses(sql: Sql, addresses: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const want = [...new Set(addresses.map((a) => a.toLowerCase()))];
  if (!want.length) return out;
  let accounts: { id: number; address: string }[] = [];
  try {
    accounts = (await sql`select id::int as id, address from studio.wallet_accounts where address in ${sql(want)}`) as unknown as typeof accounts;
  } catch (e) {
    if (!missing(e)) throw e;
  }
  const linked = await linkedTo(sql, accounts.map((a) => -a.id));
  for (const a of accounts) {
    const fid = linked.get(-a.id);
    if (fid) out.set(a.address, fid);
  }
  for (const a of want) if (!out.has(a)) {
    const fid = configLink(a);
    if (fid) out.set(a, fid);
  }
  return out;
}

/** The labels and notes on these subjects, with who set each. */
/** A column that isn't on this database yet (0058_review_archive.sql's `reason`), when an archive is written. */
const noColumn = (e: unknown) => (e as { code?: string })?.code === '42703';

async function marksOf(sql: Sql, kind: Kind): Promise<{ ready: boolean; archiveReady: boolean; marks: Map<string, Marks>; fids: number[] }> {
  const marks = new Map<string, Marks>();
  const get = (s: string) => marks.get(s) ?? (marks.set(s, { labels: [], note: null, archived: null }), marks.get(s)!);
  try {
    // With the archive's reason (owner, 2026-12-04). to_jsonb reads `reason` whether or not 0058_review_archive.sql has
    // added the column (no error, so nothing in a transaction is spoiled); whether it is there decides archiveReady.
    const [col] = await sql<{ here: boolean }[]>`
      select exists (select 1 from information_schema.columns where table_schema = 'studio' and table_name = 'review_labels' and column_name = 'reason') as here`;
    const archiveReady = Boolean(col?.here);
    const labels = await sql<{ subject: string; label: LabelKey | 'archived'; reason: string | null; set_by: string; set_at: Date }[]>`
      select l.subject, l.label, to_jsonb(l) ->> 'reason' as reason, l.set_by::text as set_by, l.set_at from studio.review_labels l where l.kind = ${kind}`;
    const notes = await sql<{ subject: string; note: string; set_by: string; set_at: Date }[]>`
      select subject, note, set_by::text, set_at from studio.review_notes where kind = ${kind}`;
    const order = LABELS.map((l) => l.key as string);
    for (const l of labels) {
      const at = new Date(l.set_at).toISOString();
      if (l.label === 'archived') get(l.subject).archived = { reason: l.reason ?? '', by: l.set_by, at };
      else get(l.subject).labels.push({ label: l.label, by: l.set_by, at });
    }
    for (const m of marks.values()) m.labels.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
    for (const n of notes) get(n.subject).note = { text: n.note, by: n.set_by, at: new Date(n.set_at).toISOString() };
    return { ready: true, archiveReady, marks, fids: [...labels, ...notes].map((r) => Number(r.set_by)) };
  } catch (e) {
    if (missing(e)) return { ready: false, archiveReady: false, marks, fids: [] };
    throw e;
  }
}
const named = (m: Marks | undefined, names: Map<number, string>): Marks => {
  const who = (fid: string) => byline(names.get(Number(fid)) ?? null, Number(fid));
  return { labels: (m?.labels ?? []).map((l) => ({ ...l, by: who(l.by) })), note: m?.note ? { ...m.note, by: who(m.note.by) } : null, archived: m?.archived ? { ...m.archived, by: who(m.archived.by) } : null };
};

const linkedPicture = (p: ChallengePicture): LinkedPicture => {
  const c = bookCharacter(p.character);
  return { versionId: p.versionId, character: p.character, characterName: callNameOf(c?.name ?? p.character), byFid: p.byFid, byName: p.byName, href: entryHref(p.versionId) };
};

/** The claim cards, newest first, with their hints and labels. */
export function claimCards(chainRead: OnChain, pictures: ChallengePicture[], fidOf: Map<string, number>, names: Map<number, string>, marks: Map<string, Marks>): ClaimCard[] {
  const rules = readRules(chainRead.bounty.description, chainRead.bounty.createdAt);
  const byVersion = new Map(pictures.map((p) => [p.versionId, p]));
  const byFile = new Map(pictures.filter((p) => p.thumb).map((p) => [p.thumb!, p]));
  // Each address's claims, oldest first: the claim's place among them.
  const seen = new Map<string, number>();
  const nth = new Map<number, number>();
  for (const c of [...chainRead.claims].sort((a, b) => a.createdAt - b.createdAt || a.id - b.id)) {
    seen.set(c.issuer, (seen.get(c.issuer) ?? 0) + 1);
    nth.set(c.id, seen.get(c.issuer)!);
  }
  return [...chainRead.claims]
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
    .map((c) => {
      const pages = linkedPages(c.description);
      const found = [...pages.map((v) => byVersion.get(v)), ...linkedFiles(c.description, c.uri).map((f) => byFile.get(f))].filter((p): p is ChallengePicture => Boolean(p));
      const linked = [...new Map(found.map((p) => [p.versionId, linkedPicture(p)])).values()];
      const createdAt = new Date(c.createdAt * 1000).toISOString();
      const fid = fidOf.get(c.issuer);
      let host: string | null = null;
      try {
        host = c.uri ? (c.uri.startsWith('ipfs://') ? 'ipfs' : new URL(c.uri).hostname) : null;
      } catch {
        host = null;
      }
      return {
        kind: 'bounty_claim' as const,
        subject: claimSubject(c.id, chainRead.bounty.id),
        id: c.id,
        title: c.name,
        description: c.description,
        claimer: {
          address: c.issuer,
          name: fid ? byline(names.get(fid) ?? null, fid) : null,
          profile: fid ? farcasterProfile(fid, names.get(fid)) : null,
          basescan: basescanAddress(c.issuer),
          poidh: poidhAccount(c.issuer),
        },
        createdAt,
        accepted: c.accepted,
        pictureHost: host,
        pictureHref: tokenUriHref(c.uri, B.ipfsGateway),
        hasPicture: Boolean(c.uri),
        hints: hintsFor(rules, { description: c.description, createdAt }, { pages, pictures: linked }, { n: nth.get(c.id)!, of: seen.get(c.issuer)! }),
        linked,
        entries: [],
        marks: named(marks.get(claimSubject(c.id, chainRead.bounty.id)), names),
      };
    });
}

/** The challenge's entries (not the admin examples), newest first, each with its labels. */
/** Where to see each maker: Farcaster for a FID, Basescan for a wallet account, Lens or Bluesky for theirs. */
async function profilesOf(sql: Sql, makers: { person: number; byName: string | null }[]): Promise<Map<number, string | null>> {
  const out = new Map<number, string | null>();
  const wallets = [...new Set(makers.filter((m) => isWalletPerson(m.person)).map((m) => walletAccountOf(m.person)))];
  const socials = [...new Set(makers.filter((m) => isSocialPerson(m.person)).map((m) => socialAccountOf(m.person)))];
  const address = new Map<number, string>();
  const social = new Map<number, { kind: string; subject: string; handle: string | null }>();
  try {
    if (wallets.length) for (const r of await sql<{ id: number; address: string }[]>`select id::int as id, address from studio.wallet_accounts where id in ${sql(wallets)}`) address.set(r.id, r.address);
    if (socials.length) for (const r of await sql<{ id: number; kind: string; subject: string; handle: string | null }[]>`select id::int as id, kind, subject, handle from studio.social_accounts where id in ${sql(socials)}`) social.set(r.id, r);
  } catch (e) {
    if (!missing(e)) throw e;
  }
  for (const m of makers) {
    if (m.person > 0) out.set(m.person, farcasterProfile(m.person, m.byName));
    else if (isWalletPerson(m.person)) out.set(m.person, basescanAddress(address.get(walletAccountOf(m.person)) ?? ''));
    else if (isSocialPerson(m.person)) {
      const s = social.get(socialAccountOf(m.person));
      out.set(m.person, !s ? null : s.kind === 'lens' ? lensProfile(s.handle) : blueskyProfile(s.handle, s.subject));
    }
  }
  return out;
}

async function entryCards(sql: Sql, marks: Map<string, Marks>, names: Map<number, string>, entriesOf: EntriesOf): Promise<EntryCard[]> {
  const st = await entriesOf(sql);
  const profiles = await profilesOf(sql, st.entries.map((e) => ({ person: e.maker, byName: e.byName })));
  const ids = st.entries.map((e) => e.versionId);
  const bodies = new Map<string, { body: unknown; asset_url: string | null }>();
  if (ids.length) for (const r of await sql<{ id: string; body: unknown; asset_url: string | null }[]>`select id::text, body, asset_url from studio.element_versions where id in ${sql(ids)}`) bodies.set(r.id, r);
  return st.entries.map((e) => {
    const c = bookCharacter(e.character);
    const name = callNameOf(c?.name ?? e.character);
    const v = bodies.get(e.versionId);
    return {
      kind: 'challenge_entry' as const,
      subject: e.versionId,
      title: e.title || name,
      characterName: name,
      by: byline(e.byName, e.maker),
      byHref: profiles.get(e.maker) ?? null,
      createdAt: e.createdAt,
      image: e.thumb ?? v?.asset_url ?? null,
      href: entryHref(e.versionId),
      backstory: backstoryOf(v?.body)?.text ?? null,
      claims: [],
      marks: named(marks.get(e.versionId), names),
    };
  });
}

/** A not-entered picture's eligibility, in words, for admins only. */
export function eligibilityWords(r: Pick<NotEntered, 'eligibility' | 'firstRemix'>): { eligible: boolean; words: string } {
  if (r.firstRemix) return { eligible: false, words: 'The owner’s first remix: never an entry' };
  const e = r.eligibility;
  if (e.eligible) return { eligible: true, words: e.why === 'invited' ? 'Eligible: invited' : 'Eligible: passed the check at publish' };
  if (e.why === 'admin') return { eligible: false, words: 'Admin: never an entry' };
  if (e.why === 'below') return { eligible: false, words: 'Not eligible: didn’t pass the check at publish' };
  if (e.why === 'not-a-farcaster-account') return { eligible: false, words: 'Not eligible: a wallet account' };
  return { eligible: false, words: 'Not eligible: not checked at publish (no answer, or no decision stored)' };
}

async function notEnteredCards(sql: Sql, entries: Pick<Standing, 'entries'>): Promise<NotEnteredCard[]> {
  const rows = await notEnteredAll(sql, entries);
  const profiles = await profilesOf(sql, rows.map((r) => ({ person: r.maker, byName: r.byName })));
  return rows.map((r) => {
    const c = bookCharacter(r.character);
    const name = callNameOf(c?.name ?? r.character);
    const e = eligibilityWords(r);
    const tags = [r.withdrawn ? 'Submitted, then withdrawn' : null, r.example ? 'Admin example (shown with the entries)' : null, r.forked ? null : 'Not a remix of a base: can’t be entered'].filter((t): t is string => Boolean(t));
    return { versionId: r.versionId, title: r.title || name, characterName: name, by: byline(r.byName, r.maker), byHref: profiles.get(r.maker) ?? null, createdAt: r.createdAt, image: r.thumb, href: entryHref(r.versionId), eligible: e.eligible, eligibility: e.words, tags };
  });
}

/** Not-entered pictures that could still count: never an admin's picture or the owner's first remix. */
const reviewable = (r: NotEntered) => !r.firstRemix && r.eligibility.why !== 'admin';

/**
 * Published, not entered (owner, 2026-12-04): each such picture as a review card, like an entry (labels, note, archive
 * under kind 'challenge_entry'), with its maker's eligibility as decided at publish. crossLink keeps those a bounty
 * claim links.
 */
async function publishedCards(sql: Sql, entries: Pick<Standing, 'entries'>, marks: Map<string, Marks>, names: Map<number, string>): Promise<PublishedCard[]> {
  const rows = (await notEnteredAll(sql, entries)).filter(reviewable);
  if (!rows.length) return [];
  const profiles = await profilesOf(sql, rows.map((r) => ({ person: r.maker, byName: r.byName })));
  const bodies = new Map<string, unknown>();
  for (const r of await sql<{ id: string; body: unknown }[]>`select id::text, body from studio.element_versions where id in ${sql(rows.map((r) => r.versionId))}`) bodies.set(r.id, r.body);
  return rows.map((r) => {
    const c = bookCharacter(r.character);
    const name = callNameOf(c?.name ?? r.character);
    const e = eligibilityWords(r);
    const tags = [r.withdrawn ? 'Submitted, then withdrawn' : null, r.example ? 'Admin example' : null, r.forked ? null : 'Not a remix of a base'].filter((t): t is string => Boolean(t));
    return {
      kind: 'challenge_entry' as const, published: true as const, subject: r.versionId, title: r.title || name, characterName: name,
      by: byline(r.byName, r.maker), byHref: profiles.get(r.maker) ?? null, createdAt: r.createdAt, image: r.thumb, href: entryHref(r.versionId),
      backstory: backstoryOf(bodies.get(r.versionId))?.text ?? null, claims: [], marks: named(marks.get(r.versionId), names),
      eligible: e.eligible, eligibility: e.words, tags,
    };
  });
}

/** Everything the page shows. 404 unless an admin, before anything is read. */
export async function reviewView(sql: Sql | null, fid: number | null, opts: { reader?: Reader; fresh?: boolean; entriesOf?: EntriesOf; bounty?: ReviewBounty } = {}): Promise<Answer<ReviewView>> {
  if (!isAdmin(fid)) return { status: 404, body: { error: 'Not found' } };
  if (!sql) return { status: 503, body: { error: 'Not available here' } };
  // Which bounty (owner, 2026-12-05): the Ephelion voice bounty, or the backstory bounty with the remix challenge (archived).
  const key: ReviewBounty = opts.bounty ?? 'backstory';
  const which = REVIEW_BOUNTIES[key];
  const bounties = (Object.keys(REVIEW_BOUNTIES) as ReviewBounty[]).map((k) => ({ key: k, name: REVIEW_BOUNTIES[k].name, archived: REVIEW_BOUNTIES[k].archived }));
  const [claimMarks, entryMarks] = [await marksOf(sql, 'bounty_claim'), await marksOf(sql, 'challenge_entry')];
  let chainRead: OnChain | null = null;
  let bountyError: string | null = null;
  try {
    chainRead = await onChain({ ...opts, bountyId: which.bountyId });
  } catch (e) {
    bountyError = `The bounty couldn't be read on Base just now (${(e as Error).name}). Try again in a minute.`;
  }
  const fidOf = chainRead ? await fidsOfAddresses(sql, chainRead.claims.map((c) => c.issuer)) : new Map<string, number>();
  const names = await namesOf(sql, [...fidOf.values(), ...claimMarks.fids, ...entryMarks.fids]);
  const rules = chainRead ? readRules(chainRead.bounty.description, chainRead.bounty.createdAt) : null;
  const head = {
    bountyKey: key,
    bounties,
    bounty: chainRead && rules ? {
      name: chainRead.bounty.name, poidhUrl: which.poidhUrl, amountEth: formatEther(BigInt(chainRead.bounty.amountWei)), settled: chainRead.bounty.claimer !== null,
      steps: rules.steps, rules: rules.rules, readAt: chainRead.readAt, rpc: rpcInUse(),
    } : null,
    bountyError,
    labelsReady: claimMarks.ready && entryMarks.ready,
    archiveReady: claimMarks.archiveReady && entryMarks.archiveReady,
  };
  if (key === 'partb') {
    // Part B's bounty (2026-12-16): its claims only, each with its storyboard and post (src/lib/review/part-b.ts).
    const claims = chainRead && rules ? await partBClaimCards(sql, chainRead, rules, fidOf, names, claimMarks.marks) : [];
    return { status: 200, body: { ...head, claims, entries: [], published: [], notEntered: [] } };
  }
  if (key === 'ephelion') {
    // The voice bounty: its claims only, each with its take and post (src/lib/review/voice.ts); no challenge tabs.
    const claims = chainRead && rules ? await voiceClaimCards(sql, chainRead, rules, fidOf, names, claimMarks.marks) : [];
    return { status: 200, body: { ...head, claims, entries: [], published: [], notEntered: [] } };
  }
  const pictures = chainRead ? await challengePictures(sql) : [];
  const st = await (opts.entriesOf ?? standing)(sql);
  return {
    status: 200,
    body: {
      bountyKey: key,
      bounties,
      bounty: chainRead && rules ? {
        name: chainRead.bounty.name, poidhUrl: which.poidhUrl, amountEth: formatEther(BigInt(chainRead.bounty.amountWei)), settled: chainRead.bounty.claimer !== null,
        steps: rules.steps, rules: rules.rules, readAt: chainRead.readAt, rpc: rpcInUse(),
      } : null,
      bountyError,
      ...crossLink(chainRead ? claimCards(chainRead, pictures, fidOf, names, claimMarks.marks) : [], await entryCards(sql, entryMarks.marks, names, () => Promise.resolve(st)), await publishedCards(sql, st, entryMarks.marks, names)),
      notEntered: await notEnteredCards(sql, st),
      labelsReady: claimMarks.ready && entryMarks.ready,
      archiveReady: claimMarks.archiveReady && entryMarks.archiveReady,
    },
  };
}

/**
 * The voice bounty's claims (owner, 2026-12-05): the usual card (picture, claimer, labels), with the bounty's own hints
 * replaced by the take and the post it links, and its flags. The takes are read from the site's own records.
 */
async function voiceClaimCards(sql: Sql, chainRead: OnChain, rules: ReturnType<typeof readRules>, fidOf: Map<string, number>, names: Map<number, string>, marks: Map<string, Marks>): Promise<ClaimCard[]> {
  const base = claimCards(chainRead, [], fidOf, names, marks);
  const ids = base.flatMap((c) => takeIdsIn(c.description));
  const takes = await takesById(sql, ids);
  const seen = new Map<string, number>();
  const nth = new Map<number, number>();
  for (const c of [...chainRead.claims].sort((a, b) => a.createdAt - b.createdAt || a.id - b.id)) {
    seen.set(c.issuer, (seen.get(c.issuer) ?? 0) + 1);
    nth.set(c.id, seen.get(c.issuer)!);
  }
  return base.map((c) => {
    const t = takeIdsIn(c.description).map((id) => takes.get(id)!).filter(Boolean);
    const socials = socialLinksIn(c.description);
    const issuer = chainRead.claims.find((x) => x.id === c.id)!.issuer;
    const { hints, flags } = voiceHints(rules, c, t, socials, { n: nth.get(c.id)!, of: seen.get(issuer)! });
    return { ...c, hints, linked: [], entries: [], voice: { takes: t, socials, flags } };
  });
}

/**
 * Part B's claims (2026-12-16): the usual card (its picture: a still from the storyboard, as the bounty asks; the
 * claimer; labels), with the storyboard and post it links, and its flags, one claim per speech counted per address.
 */
async function partBClaimCards(sql: Sql, chainRead: OnChain, rules: ReturnType<typeof readRules>, fidOf: Map<string, number>, names: Map<number, string>, marks: Map<string, Marks>): Promise<ClaimCard[]> {
  const base = claimCards(chainRead, [], fidOf, names, marks);
  const boards = await storyboardsById(sql, base.flatMap((c) => storyboardIdsIn(c.description)));
  const issuerOf = (id: number) => chainRead.claims.find((x) => x.id === id)!.issuer;
  const seen = new Map<string, number>();
  const nth = new Map<number, number>();
  for (const c of [...chainRead.claims].sort((a, b) => a.createdAt - b.createdAt || a.id - b.id)) {
    seen.set(c.issuer, (seen.get(c.issuer) ?? 0) + 1);
    nth.set(c.id, seen.get(c.issuer)!);
  }
  // One per speech: counted on published storyboards only (an unpublished one is flagged as such already).
  const speechesOf = (c: ClaimCard) => new Set(storyboardIdsIn(c.description).map((id) => boards.get(id)).filter((b) => b?.state === 'live').map((b) => b!.speechId).filter((x): x is string => !!x));
  return base.map((c) => {
    const b = storyboardIdsIn(c.description).map((id) => boards.get(id)!).filter(Boolean);
    const socials = socialLinksIn(c.description);
    const issuer = issuerOf(c.id);
    const mine = speechesOf(c);
    const sameSpeech = base.filter((o) => o.id !== c.id && issuerOf(o.id) === issuer && [...speechesOf(o)].some((s) => mine.has(s))).length;
    const { hints, flags } = partBHints(rules, c, b, socials, { n: nth.get(c.id)!, of: seen.get(issuer)! }, sameSpeech);
    return { ...c, hints, linked: [], entries: [], voice: { takes: [], socials, flags, storyboards: b } };
  });
}

/**
 * Entries and the bounty claims made from them (owner, 2026-12-04): a claim belongs to an entry when it links the
 * entry's picture (its page on snowmoon.party, or the picture's own file), as the "links a published remix" hint reads it.
 * No outside lookup: the claims are already read on Base, and the pictures in the database.
 */
export function crossLink(claims: ClaimCard[], entries: EntryCard[], published: PublishedCard[] = []): { claims: ClaimCard[]; entries: EntryCard[]; published: PublishedCard[] } {
  const all = [...entries.map((e) => ({ e, entered: true })), ...published.map((e) => ({ e, entered: false }))];
  const bySubject = new Map(all.map((x) => [x.e.subject, x]));
  const found = new Map<string, EntryCard['claims']>();
  const linkedClaims = claims.map((c) => {
    const hits = [...new Set(c.linked.map((p) => p.versionId))].filter((v) => bySubject.has(v));
    for (const v of hits) found.set(v, [...(found.get(v) ?? []), { subject: c.subject, id: c.id, title: c.title, createdAt: c.createdAt, claimer: c.claimer.name ?? `${c.claimer.address.slice(0, 6)}…${c.claimer.address.slice(-4)}` }]);
    return { ...c, entries: hits.map((v) => ({ subject: v, title: bySubject.get(v)!.e.title, characterName: bySubject.get(v)!.e.characterName, entered: bySubject.get(v)!.entered })) };
  });
  return {
    claims: linkedClaims,
    entries: entries.map((e) => ({ ...e, claims: found.get(e.subject) ?? [] })),
    // Only the published pictures a bounty claim links: those whose makers went to poidh.
    published: published.map((e) => ({ ...e, claims: found.get(e.subject) ?? [] })).filter((e) => e.claims.length > 0),
  };
}

/** Whether a subject is one the page lists now: a claim on the bounty (read on Base), or a challenge entry. */
async function known(sql: Sql, kind: Kind, subject: string, reader: Reader | undefined, entriesOf: EntriesOf): Promise<boolean> {
  if (kind === 'bounty_claim') {
    const m = /^(\d+):(\d+)$/.exec(subject);
    if (!m || !Object.values(REVIEW_BOUNTIES).some((b) => b.bountyId === Number(m[1]))) return false;
    const read = await onChain({ reader, bountyId: Number(m[1]) });
    return read.claims.some((c) => c.id === Number(m[2]));
  }
  if (!UUID.test(subject)) return false;
  const st = await entriesOf(sql);
  if (st.entries.some((e) => e.versionId === subject)) return true;
  // A picture published but not entered (owner, 2026-12-04): reviewable too (never an admin's or a first remix).
  return (await notEnteredAll(sql, st).catch(() => [])).some((r) => r.versionId === subject && reviewable(r));
}

export type Change = { kind: unknown; subject: unknown; label?: unknown; on?: unknown; note?: unknown; archive?: unknown; reason?: unknown };

/**
 * One admin's change: a label on or off, or the note set (an empty note clears it). Each is kept in studio.review_log
 * with who and when. 404 unless an admin, before anything is read.
 */
export async function changeMarks(sql: Sql | null, fid: number | null, c: Change, opts: { reader?: Reader; entriesOf?: EntriesOf } = {}): Promise<Answer<{ ok: true }>> {
  if (!isAdmin(fid)) return { status: 404, body: { error: 'Not found' } };
  if (!sql) return { status: 503, body: { error: 'Not available here' } };
  if (!isKind(c.kind) || typeof c.subject !== 'string') return { status: 400, body: { error: 'Say which claim or entry' } };
  const kind = c.kind;
  const subject = c.subject;
  // Archive (owner, 2026-12-04): { archive: true, reason } puts it away with why; { archive: false } brings it back.
  if (c.archive !== undefined) {
    if (typeof c.archive !== 'boolean') return { status: 400, body: { error: 'archive: true or false' } };
    const reason = typeof c.reason === 'string' ? c.reason.trim() : '';
    if (c.archive && (!reason || reason.length > ARCHIVE_REASON_MAX)) return { status: 400, body: { error: `Say why, in at most ${ARCHIVE_REASON_MAX} characters` } };
    try {
      if (!(await known(sql, kind, subject, opts.reader, opts.entriesOf ?? standing))) return { status: 404, body: { error: 'No such claim or entry' } };
    } catch {
      return { status: 503, body: { error: "The bounty couldn't be read on Base just now" } };
    }
    try {
      await sql.begin(async (tx) => {
        const changed = c.archive
          ? await tx`insert into studio.review_labels (kind, subject, label, reason, set_by) values (${kind}, ${subject}, 'archived', ${reason}, ${fid}) on conflict do nothing returning label`
          : await tx`delete from studio.review_labels where kind = ${kind} and subject = ${subject} and label = 'archived' returning label`;
        if (changed.length) await tx`insert into studio.review_log (kind, subject, change, label, note, by_fid) values (${kind}, ${subject}, ${c.archive ? 'label_on' : 'label_off'}, 'archived', ${c.archive ? reason : null}, ${fid})`;
      });
    } catch (e) {
      if (missing(e) || noColumn(e) || (e as { code?: string })?.code === '23514') return { status: 503, body: { error: 'Archive isn’t available yet on this database.' } };
      throw e;
    }
    return { status: 200, body: { ok: true } };
  }
  const isNote = c.note !== undefined;
  if (!isNote && (!isLabel(c.label) || typeof c.on !== 'boolean')) return { status: 400, body: { error: 'A label (followed_directions, good or top) and on: true or false' } };
  const note = isNote ? (typeof c.note === 'string' ? c.note.trim() : null) : null;
  if (isNote && (note === null || note.length > B.noteMax)) return { status: 400, body: { error: `A note of at most ${B.noteMax} characters` } };
  try {
    if (!(await known(sql, kind, subject, opts.reader, opts.entriesOf ?? standing))) return { status: 404, body: { error: 'No such claim or entry' } };
  } catch {
    return { status: 503, body: { error: "The bounty couldn't be read on Base just now" } };
  }
  try {
    await sql.begin(async (tx) => {
      if (!isNote) {
        const label = c.label as LabelKey;
        const changed = c.on
          ? await tx`insert into studio.review_labels (kind, subject, label, set_by) values (${kind}, ${subject}, ${label}, ${fid}) on conflict do nothing returning label`
          : await tx`delete from studio.review_labels where kind = ${kind} and subject = ${subject} and label = ${label} returning label`;
        if (changed.length) await tx`insert into studio.review_log (kind, subject, change, label, by_fid) values (${kind}, ${subject}, ${c.on ? 'label_on' : 'label_off'}, ${label}, ${fid})`;
      } else if (note) {
        await tx`insert into studio.review_notes (kind, subject, note, set_by) values (${kind}, ${subject}, ${note}, ${fid})
          on conflict (kind, subject) do update set note = excluded.note, set_by = excluded.set_by, set_at = now()`;
        await tx`insert into studio.review_log (kind, subject, change, note, by_fid) values (${kind}, ${subject}, 'note_set', ${note}, ${fid})`;
      } else {
        const gone = await tx`delete from studio.review_notes where kind = ${kind} and subject = ${subject} returning subject`;
        if (gone.length) await tx`insert into studio.review_log (kind, subject, change, by_fid) values (${kind}, ${subject}, 'note_cleared', ${fid})`;
      }
    });
  } catch (e) {
    if (missing(e)) return { status: 503, body: { error: 'Labels can’t be saved yet: the review tables aren’t on this database.' } };
    throw e;
  }
  return { status: 200, body: { ok: true } };
}

/** A claim's picture for an admin: its tokenURI read on Base now (never from the request), then fetched with the guards. */
export async function claimPictureFor(fid: number | null, claimParam: string | null, deps: { reader?: Reader; picture: (uri: string) => Promise<{ jpeg: Buffer } | null>; bounty?: ReviewBounty }): Promise<{ status: 200; jpeg: Buffer } | { status: 400 | 404 | 502 | 503; error: string }> {
  if (!isAdmin(fid)) return { status: 404, error: 'Not found' };
  const id = Number(claimParam);
  if (!Number.isSafeInteger(id) || id < 0) return { status: 400, error: 'Say which claim' };
  let read: OnChain;
  try {
    read = await onChain({ reader: deps.reader, bountyId: REVIEW_BOUNTIES[deps.bounty ?? 'backstory'].bountyId });
  } catch {
    return { status: 503, error: "The bounty couldn't be read on Base just now" };
  }
  const claim = read.claims.find((c) => c.id === id);
  if (!claim) return { status: 404, error: 'No such claim on this bounty' };
  if (!claim.uri) return { status: 404, error: 'This claim names no picture' };
  const pic = await deps.picture(claim.uri);
  return pic ? { status: 200, jpeg: pic.jpeg } : { status: 502, error: 'Picture not readable' };
}

/** Run `fn` over `items`, a few at a time (the networks are asked politely). */
async function inBatches<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

/**
 * The live part of the page (owner, 2026-11-27; the principle 6 exception for /admin/bounty): each claimer's Farcaster
 * profile (by their address), the posts each claim's description links, and the posts each entry's maker added, read
 * from their networks now (src/lib/review/inline.ts; 5 minutes in memory, never stored). 404 unless an admin, before
 * anything is read.
 */
export async function inlineView(sql: Sql | null, fid: number | null, opts: { reader?: Reader; entriesOf?: EntriesOf; fetcher?: typeof fetch; bounty?: ReviewBounty } = {}): Promise<Answer<InlineView>> {
  if (!isAdmin(fid)) return { status: 404, body: { error: 'Not found' } };
  if (!sql) return { status: 503, body: { error: 'Not available here' } };
  const f = opts.fetcher ?? fetch;
  let chainRead: OnChain | null = null;
  try {
    chainRead = await onChain({ reader: opts.reader, bountyId: REVIEW_BOUNTIES[opts.bounty ?? 'backstory'].bountyId });
  } catch {
    chainRead = null;
  }
  const claims: InlineView['claims'] = {};
  let farcasterNote: string | null = null;
  if (chainRead) {
    const { profiles, note } = await profilesByAddress(chainRead.claims.map((c) => c.issuer), f);
    farcasterNote = note;
    const posts = await inBatches(chainRead.claims, 4, async (c) => inBatches(postRefsIn(c.description), 2, (ref) => postView(ref, f)));
    chainRead.claims.forEach((c, i) => {
      claims[claimSubject(c.id, chainRead!.bounty.id)] = { profile: profiles.get(c.issuer) ?? null, posts: posts[i] };
    });
  }
  // The voice bounty has no challenge entries to read posts for.
  const st = opts.bounty === 'ephelion' ? { entries: [] } : await (opts.entriesOf ?? standing)(sql);
  const ids = st.entries.map((e) => e.versionId);
  type Stored = { version_id: string; network: string; post_id: string; url: string };
  let rows: Stored[] = [];
  if (ids.length) {
    try {
      rows = [...(await sql<Stored[]>`select version_id::text, network, post_id, url from studio.version_posts where version_id in ${sql(ids)} order by added_at, id`)];
    } catch (e) {
      if (!missing(e)) throw e;
    }
  }
  const entries: InlineView['entries'] = {};
  const byVersion = new Map<string, Stored[]>();
  for (const r of rows) byVersion.set(r.version_id, [...(byVersion.get(r.version_id) ?? []), r]);
  const entryPosts = await inBatches(ids, 4, async (v) => {
    const refs = (byVersion.get(v) ?? []).slice(0, 3).map((r) => storedRef(r.network, r.post_id, r.url)).filter((r): r is NonNullable<typeof r> => Boolean(r));
    return inBatches(refs, 2, (ref) => postView(ref, f)) as Promise<PostSlot[]>;
  });
  ids.forEach((v, i) => (entries[v] = { posts: entryPosts[i] }));
  if (!farcasterNote && [...Object.values(entries), ...Object.values(claims)].some((x) => x.posts.some((p) => !p.ok && /Neynar key/.test(p.why)))) farcasterNote = 'Farcaster posts and profiles can’t be read on this deployment (no Neynar key).';
  return { status: 200, body: { claims, entries, farcasterNote, readAt: new Date().toISOString() } };
}
