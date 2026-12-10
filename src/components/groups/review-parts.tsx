'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ACTIVITY_WORDS, ARRANGE_WORDS, CHIP_WORDS, CHOSEN_WORDS, FILTER_WORDS, GO_WORDS, HOME_WORDS, KIND_WORDS, ROUND_WORDS, STATE_WORDS, THREAD_WORDS } from '~/lib/groups/review-words';
import { GroupTextField } from './group-text-field';
import { send, useGet, VersionPicture, who, type Board, type GroupData, type Item } from './groups-app';

/**
 * The group as a review tool (Nate, 2026-12-08/09; step 2 of docs/proposals/working-groups-group-page-and-discord.md):
 * each Shot's or Design's status, the group's Home (Needs you, In the works, Current, Lately), a Scene's or Study's own
 * page with filters, and one notes thread per Shot or Design where asks are resolved, marked Won't do, reopened, asked
 * again or replied to. "Looks right" is a note to the lead: shown as a note, never counted, sorted or scored.
 */

export type NoteState = 'open' | 'in_run' | 'answered' | 'asked_again' | 'resolved' | 'wont_do';
export type ThreadNote = {
  id: number; versionId: number; versionN: number | null; person: number; body: string; kind: string; via?: string; createdAt: string;
  answeredBy: number | null; followsNoteId: number | null; state: NoteState | null; askedAgainAs: number | null; repliedBy: number | null;
  last: { action: string; by: number; at: string; reason: string | null } | null;
};
const ASKS = ['change', 'question'];

// ---- Status chips -----------------------------------------------------------------------------------------------------
type Chip = { kind: 'review' | 'asks' | 'works' | 'pick' | 'earlier'; text: string };
export function chipsFor(i: { openAsks: number; inRun: boolean; picked: boolean; marked: boolean; isNew?: boolean; answeredForYou?: number }): Chip[] {
  const out: Chip[] = [];
  if (i.isNew || (i.answeredForYou ?? 0) > 0) out.push({ kind: 'review', text: CHIP_WORDS.needsReview });
  if (i.inRun) out.push({ kind: 'works', text: CHIP_WORDS.inTheWorks });
  else if (i.openAsks > 0) out.push({ kind: 'asks', text: CHIP_WORDS.asksOpen(i.openAsks) });
  if (i.picked && i.openAsks === 0) out.push({ kind: 'pick', text: CHIP_WORDS.picked });
  if (i.marked) out.push({ kind: 'earlier', text: CHIP_WORDS.earlierPick });
  return out;
}
export function StatusChips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return <span className="gr-chips">{chips.map((c) => <span key={c.kind} className="gr-chip" data-kind={c.kind}>{c.text}</span>)}</span>;
}

/** A Shot's or Design's card: its shown Version's thumbnail, its name, its Version and its status. */
export function ItemCard({ group, i }: { group: string; i: Item }) {
  return (
    <Link className="gr-card" href={`/groups/${group}/item/${i.id}`}>
      {i.shown ? <VersionPicture id={i.shown.id} width={i.shown.width} height={i.shown.height} alt={`${i.label}, Version ${i.shown.n}`} /> : <div className="gr-pic gr-pic-none" style={{ aspectRatio: '4 / 3' }}>No Version yet</div>}
      <span className="gr-card-label">{i.label}</span>
      <span className="gr-card-meta">
        {i.shown && <span>v{i.shown.n}</span>}
        <StatusChips chips={chipsFor(i)} />
      </span>
    </Link>
  );
}

// ---- The notes thread ---------------------------------------------------------------------------------------------------
function stateText(n: ThreadNote): string | null {
  if (!n.state) return null;
  return n.state === 'answered' ? STATE_WORDS.answered(n.answeredBy) : STATE_WORDS[n.state];
}

function InlineText({ label, id, onSend, onCancel }: { label: string; id: string; onSend: (text: string) => Promise<string | null>; onCancel: () => void }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  return (
    <form className="gr-form gr-inline" onSubmit={async (e) => { e.preventDefault(); const r = await onSend(text); if (r) setErr(r); }}>
      <GroupTextField id={id} label={label} value={text} onChange={setText} maxLength={id.startsWith('wont') ? 500 : 2000} rows={2} />
      {err && <p className="gr-error" role="alert">{err}</p>}
      <div className="gr-row"><button className="gr-btn" data-strong="true" disabled={!text.trim()}>{THREAD_WORDS.send}</button><button type="button" className="gr-btn" onClick={onCancel}>{THREAD_WORDS.cancel}</button></div>
    </form>
  );
}

function NoteItem({ group, n, replies, byId, me, lead, onChange }: { group: string; n: ThreadNote; replies: ThreadNote[]; byId: Map<number, ThreadNote>; me: number; lead: boolean; onChange: () => void }) {
  const [open, setOpen] = useState<'again' | 'reply' | 'wont' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const ask = ASKS.includes(n.kind), mine = n.person === me;
  const live = n.state === 'open' || n.state === 'in_run' || n.state === 'answered';
  const act = async (url: string, payload: unknown) => {
    const r = await send(url, 'POST', payload);
    if (!r.ok) return String(r.body.error ?? 'Not saved.');
    setOpen(null); setErr(null); onChange();
    return null;
  };
  const resolution = (action: string, reason?: string) => act(`/api/groups/${group}/notes/${n.id}/resolution`, { action, reason });
  const st = stateText(n);
  const followed = n.followsNoteId ? byId.get(n.followsNoteId) : null;
  return (
    <li id={`note-${n.id}`} className="gr-thread-item" data-kind={n.kind} data-state={n.state ?? undefined}>
      <span className="gr-note-by">
        {who(n.person)} · {KIND_WORDS[n.kind] ?? n.kind}{n.versionN ? <> · {THREAD_WORDS.on(n.versionN)}</> : null}{n.via === 'discord' && <> · {THREAD_WORDS.fromDiscord}</>}
        {st && <span className="gr-chip" data-kind={n.state === 'open' || n.state === 'in_run' ? 'asks' : n.state === 'answered' ? 'review' : 'done'}>{st}</span>}
      </span>
      {followed && ASKS.includes(n.kind) && <p className="gr-note gr-muted">{THREAD_WORDS.followsAsk} <a href={`#note-${followed.id}`}>{THREAD_WORDS.thisEarlierAsk}</a>.</p>}
      <p>{n.body}</p>
      {n.last && n.last.action === 'resolved' && <p className="gr-note gr-muted">{THREAD_WORDS.resolvedBy(who(n.last.by))}</p>}
      {n.last && n.last.action === 'wont_do' && <p className="gr-note gr-muted">{THREAD_WORDS.wontDoBy(who(n.last.by), n.last.reason ?? '')}</p>}
      {n.last && n.last.action === 'reopened' && n.state !== 'resolved' && n.state !== 'wont_do' && <p className="gr-note gr-muted">{THREAD_WORDS.reopenedBy(who(n.last.by))}</p>}
      {n.askedAgainAs && <p className="gr-note gr-muted">{THREAD_WORDS.askedAgainAs} <a href={`#note-${n.askedAgainAs}`}>{THREAD_WORDS.theNewAsk}</a>.</p>}
      <div className="gr-row gr-actions">
        {ask && live && (mine || lead) && <button className="gr-btn" onClick={async () => setErr(await resolution('resolved'))}>{THREAD_WORDS.resolve}</button>}
        {ask && n.state === 'answered' && (mine || lead) && <button className="gr-btn" onClick={() => setOpen(open === 'again' ? null : 'again')}>{THREAD_WORDS.askAgain}</button>}
        {n.kind === 'question' && live && <button className="gr-btn" onClick={() => setOpen(open === 'reply' ? null : 'reply')}>{THREAD_WORDS.reply}</button>}
        {ask && live && lead && <button className="gr-btn" onClick={() => setOpen(open === 'wont' ? null : 'wont')}>{THREAD_WORDS.wontDo}</button>}
        {ask && ((n.state === 'resolved' && (mine || lead)) || (n.state === 'wont_do' && lead)) && <button className="gr-btn" onClick={async () => setErr(await resolution('reopened'))}>{THREAD_WORDS.reopen}</button>}
        {mine && <button className="gr-link-btn" onClick={async () => { await send(`/api/groups/${group}/notes/${n.id}`, 'DELETE'); onChange(); }}>{THREAD_WORDS.delete}</button>}
      </div>
      {err && <p className="gr-error" role="alert">{err}</p>}
      {open === 'again' && <InlineText id={`again-${n.id}`} label={THREAD_WORDS.askAgainLabel} onSend={(t) => act(`/api/groups/${group}/notes/${n.id}/again`, { body: t })} onCancel={() => setOpen(null)} />}
      {open === 'reply' && <InlineText id={`reply-${n.id}`} label={THREAD_WORDS.replyLabel} onSend={(t) => act(`/api/groups/${group}/notes/${n.id}/reply`, { body: t })} onCancel={() => setOpen(null)} />}
      {open === 'wont' && <InlineText id={`wont-${n.id}`} label={THREAD_WORDS.wontDoLabel} onSend={(t) => resolution('wont_do', t)} onCancel={() => setOpen(null)} />}
      {replies.length > 0 && (
        <ul className="gr-notes gr-replies">
          {replies.map((r) => (
            <li key={r.id} id={`note-${r.id}`}>
              <span className="gr-note-by">{who(r.person)} · {KIND_WORDS.answer}{r.via === 'discord' && <> · {THREAD_WORDS.fromDiscord}</>}
                {r.person === me && <button className="gr-link-btn" onClick={async () => { await send(`/api/groups/${group}/notes/${r.id}`, 'DELETE'); onChange(); }}>{THREAD_WORDS.delete}</button>}
              </span>
              <p>{r.body}</p>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** One thread for the whole Shot or Design, oldest first, with the note box under it. */
export function Thread({ group, thread, versions, shownId, me, lead, onChange }: { group: string; thread: ThreadNote[]; versions: { id: number; n: number }[]; shownId: number | null; me: number; lead: boolean; onChange: () => void }) {
  const byId = new Map(thread.map((t) => [t.id, t]));
  const replies = (id: number) => thread.filter((t) => t.kind === 'answer' && t.followsNoteId === id);
  const top = thread.filter((t) => !(t.kind === 'answer' && t.followsNoteId && byId.has(t.followsNoteId)));
  return (
    <section className="gr-section" aria-labelledby="h-notes">
      <h2 id="h-notes">{THREAD_WORDS.heading}</h2>
      {top.length === 0 ? <p className="gr-note gr-muted">{THREAD_WORDS.none}</p> : (
        <ul className="gr-notes gr-thread">{top.map((t) => <NoteItem key={t.id} group={group} n={t} replies={replies(t.id)} byId={byId} me={me} lead={lead} onChange={onChange} />)}</ul>
      )}
      {versions.length > 0 && <NoteForm group={group} versions={versions} shownId={shownId ?? versions[0].id} onChange={onChange} />}
    </section>
  );
}

function NoteForm({ group, versions, shownId, onChange }: { group: string; versions: { id: number; n: number }[]; shownId: number; onChange: () => void }) {
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'change' | 'question' | 'note'>('change');
  const [version, setVersion] = useState(shownId);
  const [err, setErr] = useState<string | null>(null);
  const n = versions.find((v) => v.id === version)?.n ?? versions[0].n;
  const post = async (body: string, k: string) => {
    const r = await send(`/api/groups/${group}/notes`, 'POST', { version, body, kind: k });
    if (!r.ok) return setErr(String(r.body.error ?? 'Not sent.'));
    setNote(''); setErr(null); onChange();
  };
  return (
    <form className="gr-form" aria-labelledby="h-leave" onSubmit={async (e) => { e.preventDefault(); await post(note, kind); }}>
      <h3 id="h-leave">{THREAD_WORDS.formHeading}</h3>
      <div className="gr-row">
        <label className="gr-field">{THREAD_WORDS.onVersion}{' '}
          <select className="gr-select" value={version} onChange={(e) => setVersion(Number(e.target.value))}>
            {versions.map((v) => <option key={v.id} value={v.id}>{THREAD_WORDS.version(v.n)}</option>)}
          </select>
        </label>
      </div>
      <div className="gr-row" role="radiogroup" aria-label="What kind of note">
        {(['change', 'question', 'note'] as const).map((k) => (
          <label key={k} className="gr-check"><input type="radio" name="note-kind" checked={kind === k} onChange={() => setKind(k)} /> {KIND_WORDS[k]}</label>
        ))}
      </div>
      <GroupTextField id="note-body" label={THREAD_WORDS.yourNote} value={note} onChange={setNote} maxLength={2000} rows={3} />
      {err && <p className="gr-error" role="alert">{err}</p>}
      <div className="gr-row">
        <button className="gr-btn" data-strong="true" disabled={!note.trim()}>{THREAD_WORDS.send}</button>
        <button type="button" className="gr-btn" onClick={() => post(THREAD_WORDS.looksRightBody, 'keep')} aria-describedby="looks-right-hint">{THREAD_WORDS.looksRight}</button>
      </div>
      <p id="looks-right-hint" className="gr-note gr-muted">{THREAD_WORDS.looksRightHint(n)}</p>
    </form>
  );
}

/** The item page records the member's look once it has loaded ("last looked"; only theirs). */
export function useMarkSeen(group: string, itemId: number, ready: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    void send(`/api/groups/${group}/seen`, 'POST', { item: itemId });
  }, [group, itemId, ready]);
}

// ---- The group's Home ---------------------------------------------------------------------------------------------------
const usd = (x: number) => `$${x.toFixed(2)}`;
const dayOf = (iso: string) => {
  const d = new Date(iso), today = new Date();
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const y = new Date(); y.setDate(today.getDate() - 1);
  return same(d, today) ? HOME_WORDS.today : same(d, y) ? HOME_WORDS.yesterday : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
};

function Strip({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="gr-section gr-strip" aria-labelledby={id}><h2 id={id}>{title}</h2>{children}</section>;
}

export function Home({ group, d, onChange }: { group: string; d: GroupData; onChange: () => void }) {
  const items = d.boards.flatMap((b) => b.items.map((i) => ({ ...i, board: b })));
  const fresh = items.filter((i) => i.isNew);
  const answered = d.asks?.answeredForYou ?? [], questions = d.asks?.questionsWaiting ?? [];
  const incomplete = d.uploadList.filter((u) => u.uploadedBy === d.me && !u.recipeComplete && u.status === 'live');
  const asking = items.filter((i) => i.openAsks > 0);
  const running = d.runs.filter((r) => !r.finishedAt);
  const picks = d.boards.map((b) => ({ b, items: b.items.filter((i) => i.picked) })).filter((x) => x.items.length);
  const SHOW = 12;
  const nothing = !fresh.length && !answered.length && !questions.length && !incomplete.length;
  return (
    <>
      <Strip id="h-needs" title={HOME_WORDS.needsYou}>
        {nothing && <p className="gr-note gr-muted">{HOME_WORDS.nothingNeedsYou}</p>}
        {!nothing && fresh.length === 0 && <p className="gr-note gr-muted">{HOME_WORDS.nothingNew}</p>}
        {fresh.length > 0 && (
          <div>
            <h3>{HOME_WORDS.newSince(fresh.length)}</h3>
            <div className="gr-grid gr-grid-strip">{fresh.slice(0, SHOW).map((i) => <ItemCard key={i.id} group={group} i={i} />)}</div>
            <div className="gr-row">
              <Link className="gr-btn" data-strong="true" href={`/groups/${group}/go-through/new`}>{GO_WORDS.goNew}</Link>
              {fresh.length > SHOW && <span className="gr-note gr-muted">{HOME_WORDS.andMore(fresh.length - SHOW)}</span>}
              <button className="gr-btn" onClick={async () => { await send(`/api/groups/${group}/seen`, 'POST', { all: true }); onChange(); }}>{HOME_WORDS.markAllSeen}</button>
            </div>
          </div>
        )}
        {answered.length > 0 && (
          <div>
            <h3>{HOME_WORDS.yourAnswered(answered.length)}</h3>
            <p className="gr-note gr-muted">{HOME_WORDS.answeredHint}</p>
            <ul className="gr-list">{answered.map((a) => <li key={a.id}><Link href={`/groups/${group}/item/${a.itemId}#note-${a.id}`}>{a.item}</Link><span>{a.answeredIn ? STATE_WORDS.answered(a.answeredIn) : STATE_WORDS.answered(null)}: “{a.body.length > 90 ? `${a.body.slice(0, 89)}…` : a.body}”</span></li>)}</ul>
          </div>
        )}
        {questions.length > 0 && (
          <div>
            <h3>{HOME_WORDS.questionsWaiting(questions.length)}</h3>
            <ul className="gr-list">{questions.map((q) => <li key={q.id}><Link href={`/groups/${group}/item/${q.itemId}#note-${q.id}`}>{q.item}</Link><span>{who(q.person)}: “{q.body.length > 90 ? `${q.body.slice(0, 89)}…` : q.body}”</span></li>)}</ul>
          </div>
        )}
        {incomplete.length > 0 && (
          <div>
            <h3>{HOME_WORDS.incompleteUploads(incomplete.length)}</h3>
            <ul className="gr-list">{incomplete.map((u) => <li key={u.id}><Link href={`/groups/${group}/upload/${u.id}`}>Upload {u.id}</Link><span>{u.credit}</span></li>)}</ul>
          </div>
        )}
      </Strip>
      <Strip id="h-works" title={HOME_WORDS.inTheWorks}>
        <h3>{HOME_WORDS.asksOpen}</h3>
        {asking.length === 0 ? <p className="gr-note gr-muted">{HOME_WORDS.noAsks}</p> : (
          <ul className="gr-list">{asking.map((i) => <li key={i.id}><Link href={`/groups/${group}/item/${i.id}#h-notes`}>{i.label}</Link><span>{i.board.title} · {HOME_WORDS.asksOn(i.openAsks, i.inRun)}</span></li>)}</ul>
        )}
        <h3>{HOME_WORDS.runsRunning}</h3>
        {running.length === 0 ? <p className="gr-note gr-muted">{HOME_WORDS.noRuns}</p> : (
          <ul className="gr-list">{running.map((r) => <li key={r.id}><Link href={`/groups/${group}/run/${r.id}`}>Run {r.id}</Link><span>{HOME_WORDS.runLine(r.changes.length, usd(r.costUsd), usd(r.capUsd))}</span>{r.ready && <span className="gr-chip" data-kind="review">{ROUND_WORDS.chip}</span>}</li>)}</ul>
        )}
      </Strip>
      <Strip id="h-current" title={HOME_WORDS.current}>
        <p className="gr-note gr-muted">{HOME_WORDS.currentHint}</p>
        {picks.length === 0 ? <p className="gr-note gr-muted">{HOME_WORDS.nothingPicked}</p> : picks.map(({ b, items: its }) => (
          <div key={b.id}>
            <h3><Link href={`/groups/${group}/board/${b.id}`}>{b.title}</Link></h3>
            <div className="gr-grid gr-grid-strip">{its.map((i) => <ItemCard key={i.id} group={group} i={i} />)}</div>
          </div>
        ))}
      </Strip>
      <Lately group={group} d={d} />
    </>
  );
}

function Lately({ group, d }: { group: string; d: GroupData }) {
  const lines = d.activity ?? [];
  const days: { day: string; lines: typeof lines }[] = [];
  for (const l of lines) {
    const day = dayOf(l.at);
    const last = days[days.length - 1];
    if (last && last.day === day) last.lines.push(l); else days.push({ day, lines: [l] });
  }
  const target = (l: (typeof lines)[number]) => (l.itemId ? <Link href={`/groups/${group}/item/${l.itemId}`}>{l.item}{l.n ? ` v${l.n}` : ''}</Link> : null);
  return (
    <Strip id="h-lately" title={HOME_WORDS.lately}>
      {days.length === 0 && <p className="gr-note gr-muted">{HOME_WORDS.nothingLately}</p>}
      {days.map((g) => (
        <div key={g.day}>
          <h3>{g.day}</h3>
          <ul className="gr-activity">
            {g.lines.map((l, k) => (
              <li key={k}>
                {l.what === 'versions' && (l.runId ? <><Link href={`/groups/${group}/run/${l.runId}`}>{ACTIVITY_WORDS.versions(l.count, l.runId)}</Link>{l.count === 1 && <>: {target(l)}</>}</> : <>{who(l.person)} {ACTIVITY_WORDS.versions(l.count, null)}: {target(l)}</>)}
                {l.what === 'note' && <>{who(l.person)} {ACTIVITY_WORDS.note[l.kind ?? 'note'] ?? ACTIVITY_WORDS.note.note} {target(l)}</>}
                {l.what === 'pick' && <>{who(l.person)} {ACTIVITY_WORDS.pick} {target(l)}</>}
                {l.what === 'resolution' && <>{who(l.person)} {ACTIVITY_WORDS.resolution[l.kind ?? 'resolved']} {target(l)}</>}
                {l.what === 'upload' && l.runId && <>{who(l.person)} <Link href={`/groups/${group}/upload/${l.runId}`}>{ACTIVITY_WORDS.upload(l.runId)}</Link></>}
                {l.what === 'run-started' && l.runId && <>{who(l.person)} <Link href={`/groups/${group}/run/${l.runId}`}>{ACTIVITY_WORDS.runStarted(l.runId)}</Link></>}
                {l.what === 'run-finished' && l.runId && <Link href={`/groups/${group}/run/${l.runId}`}>{ACTIVITY_WORDS.runFinished(l.runId)}</Link>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Strip>
  );
}

// ---- A Scene's or Study's own page ----------------------------------------------------------------------------------------
type Filter = 'all' | 'needsReview' | 'asksOpen' | 'picked' | 'earlierPick';
const FILTERS: Filter[] = ['all', 'needsReview', 'asksOpen', 'picked', 'earlierPick'];
const keep = (f: Filter, i: Item) => f === 'all' || (f === 'needsReview' ? !!i.isNew || (i.answeredForYou ?? 0) > 0 : f === 'asksOpen' ? i.openAsks > 0 : f === 'picked' ? i.picked : i.marked);

export function BoardPage({ group, id, fallback, crumbs }: { group: string; id: number; fallback: ReactNode; crumbs: (b: Board) => ReactNode }) {
  const g = useGet<GroupData>(`/api/groups/${group}`, true);
  const [filter, setFilter] = useState<Filter>('all');
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  const b = g.data?.boards.find((x) => x.id === id);
  if (!g.data || !b) return g.status === 404 || g.data ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this ({g.status}).</p></main>;
  const shown = b.items.filter((i) => keep(filter, i));
  return (
    <main className="gr">
      {crumbs(b)}
      <p className="gr-kicker">{b.kind === 'scene' ? 'Scene' : 'Study'}</p>
      <h1>{b.title}</h1>
      {b.items.length > 0 && <div className="gr-row"><Link className="gr-btn" data-strong="true" href={`/groups/${group}/go-through/board/${b.id}`}>{GO_WORDS.goBoard(b.kind)}</Link></div>}
      <div className="gr-row gr-filters" role="group" aria-label="Show">
        {FILTERS.map((f) => {
          const k = b.items.filter((i) => keep(f, i)).length;
          return <button key={f} className="gr-btn gr-filter" aria-pressed={filter === f} onClick={() => setFilter(f)}>{FILTER_WORDS[f]} ({k})</button>;
        })}
      </div>
      <div className="gr-grid">{shown.map((i) => <ItemCard key={i.id} group={group} i={i} />)}</div>
    </main>
  );
}

// ---- "Chosen for this group" (Nate, 2026-12-09) ---------------------------------------------------------------------------
export type ChosenTile = { itemId: number; label: string; as: string; board: string; picked: boolean; shown: { id: number; n: number; width: number | null; height: number | null } | null };

/** At the top of the group's page: the city, the drawing style and each character, each with its current pick. */
export function ChosenStrip({ group, tiles, lead }: { group: string; tiles: ChosenTile[]; lead: boolean }) {
  if (!tiles.length && !lead) return null;
  return (
    <section className="gr-section gr-strip gr-chosen" aria-labelledby="h-chosen">
      <h2 id="h-chosen">{CHOSEN_WORDS.heading}</h2>
      <p className="gr-note gr-muted">{CHOSEN_WORDS.hint}</p>
      {tiles.length === 0 ? <p className="gr-note gr-muted">{CHOSEN_WORDS.none}</p> : (
        <div className="gr-grid gr-grid-strip">
          {tiles.map((t) => (
            <Link key={t.itemId} className="gr-card" href={`/groups/${group}/item/${t.itemId}`}>
              {t.shown ? <VersionPicture id={t.shown.id} width={t.shown.width} height={t.shown.height} alt={`${t.label}, Version ${t.shown.n}`} /> : <div className="gr-pic gr-pic-none" style={{ aspectRatio: '4 / 3' }}>No Version yet</div>}
              <span className="gr-card-label">{t.as === 'character' ? t.label : CHOSEN_WORDS.as[t.as]}</span>
              <span className="gr-card-meta">
                {t.as !== 'character' && <span>{t.label}</span>}
                {t.shown && <span>v{t.shown.n}</span>}
                {!t.picked && <span className="gr-chip" data-kind="asks">{CHOSEN_WORDS.notPicked}</span>}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

/** The picks' history on a Shot's or Design's page: one current pick, the older ones kept. */
export function PickHistory({ picks }: { picks: { versionId: number; n: number; at: string }[] }) {
  if (!picks.length) return null;
  const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const [now, ...before] = picks;
  return (
    <p className="gr-note gr-muted">
      {ARRANGE_WORDS.picked(now.n, date(now.at))}{before.length > 0 && <> {ARRANGE_WORDS.before(before.map((p) => `v${p.n} (${date(p.at)})`).join(', '))}</>}
    </p>
  );
}

/** The lead's "Arrange": a Design's place in "Chosen for this group", and moving or renaming a Shot or Design. */
export function Arrange({ group, itemId, kind, boardKind, label, chosenAs, moveTo, onChange }: {
  group: string; itemId: number; kind: string; boardKind: string; label: string; chosenAs: string | null; moveTo: { id: number; title: string }[]; onChange: () => void;
}) {
  const [as, setAs] = useState(chosenAs ?? '');
  const [to, setTo] = useState(moveTo[0]?.id ?? 0);
  const [name, setName] = useState(label);
  const [said, setSaid] = useState<string | null>(null);
  return (
    <details className="gr-older gr-arrange">
      <summary className="gr-btn">{ARRANGE_WORDS.summary}</summary>
      {kind === 'design' && (
        <div className="gr-row">
          <label className="gr-field">{ARRANGE_WORDS.chosenLabel}{' '}
            <select className="gr-select" value={as} onChange={(e) => setAs(e.target.value)}>
              <option value="">{ARRANGE_WORDS.notShown}</option>
              {['city', 'style', 'character'].map((k) => <option key={k} value={k}>{CHOSEN_WORDS.as[k]}</option>)}
            </select>
          </label>
          <button className="gr-btn" onClick={async () => {
            const r = await send(`/api/groups/${group}/items/${itemId}/chosen`, 'POST', { as: as || null });
            setSaid(r.ok ? ARRANGE_WORDS.saved : String(r.body.error ?? 'Not saved.'));
            if (r.ok) onChange();
          }}>{ARRANGE_WORDS.save}</button>
        </div>
      )}
      {moveTo.length === 0 ? <p className="gr-note gr-muted">{ARRANGE_WORDS.nowhere(boardKind)}</p> : (
        <div className="gr-row">
          <label className="gr-field">{ARRANGE_WORDS.moveLabel(boardKind)}{' '}
            <select className="gr-select" value={to} onChange={(e) => setTo(Number(e.target.value))}>
              {moveTo.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
          </label>
          <GroupTextField id={`name-${itemId}`} label={ARRANGE_WORDS.nameLabel} value={name} onChange={setName} maxLength={80} />
          <button className="gr-btn" disabled={!name.trim()} onClick={async () => {
            const r = await send(`/api/groups/${group}/items/${itemId}/move`, 'POST', { board: to, label: name.trim() === label ? null : name.trim() });
            setSaid(r.ok ? ARRANGE_WORDS.moved(moveTo.find((b) => b.id === to)?.title ?? '') : String(r.body.error ?? 'Not moved.'));
            if (r.ok) onChange();
          }}>{ARRANGE_WORDS.move}</button>
        </div>
      )}
      {said && <p className="gr-note" role="status">{said}</p>}
    </details>
  );
}
