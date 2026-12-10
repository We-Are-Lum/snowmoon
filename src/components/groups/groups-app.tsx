'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { authFetch, useAuth } from '~/lib/client-auth';
import { WORKING_GROUPS } from '~/lib/config';
import { CONNECT_WORDS as CW } from '~/lib/groups/discord/commands';
import { GroupTextField } from './group-text-field';
import { queuePicture } from './picture-queue';
import { GO_WORDS, HOME_WORDS, ROUND_WORDS } from '~/lib/groups/review-words';
import { Compare, GoThroughPage } from './go-through';
import { Arrange, BoardPage, ChosenStrip, chipsFor, Home, ItemCard, PickHistory, StatusChips, Thread, useMarkSeen, type ChosenTile, type ThreadNote } from './review-parts';
import { IncompleteTag, UploadNewPage, UploadPage } from './upload-screens';
import '../../styles/groups.css';

/**
 * Working groups (docs/proposals/working-groups-studio.md, phase 1): the members' pages, drawn in the browser. The
 * server answers every /groups page with the site's usual "not found" (status 404, nothing of the group in it, never
 * cached); a signed-in member's browser then draws the group from the members-only routes under /api/groups. Words on
 * screen: Scene and Study, Shot and Design, Version, Run.
 */
type Shown = { id: number; n: number; width: number | null; height: number | null } | null;
export type Item = { id: number; kind: 'shot' | 'design'; label: string; versions: number; shown: Shown; picked: boolean; openAsks: number; inRun: boolean; marked: boolean; isNew?: boolean; answeredForYou?: number };
export type Board = { id: number; kind: 'scene' | 'study'; title: string; items: Item[] };
type Run = { id: number; changes: { change: string; notes: number[] }[]; capUsd: number; costUsd: number; overCap: boolean; calls: number; approvedWords: string; agentName: string | null; madeAt: string; finishedAt: string | null; versions: number; ready?: boolean };
type Upload = { id: number; key: string; credit: string; madeHow: string; status: string; uploadedBy: number; width: number; height: number; createdAt: string; url: string | null; recipeComplete: boolean; frozen: boolean; canEdit: boolean };
type ReviewLink = { id: number; targetKind: string; boardId: number | null; runId: number | null; title: string | null; createdAt: string; revoked: boolean };
type AskLine = { id: number; kind: string; person: number; body: string; state: string; answeredIn: number | null; repliedBy: number | null; itemId: number; item: string; versionN: number; createdAt: string };
type ActivityLine = { what: 'versions' | 'note' | 'pick' | 'resolution' | 'upload' | 'run-started' | 'run-finished'; at: string; person: number; itemId: number | null; item: string | null; n: number | null; count: number; runId: number | null; kind: string | null };
export type GroupData = {
  group: { key: string; name: string; lead: number; members: number[] }; role: 'lead' | 'member';
  uploads: { open: boolean; why?: string; agreement: string }; models: { id: string; name: string; maker: string }[];
  boards: Board[]; runs: Run[]; uploadList: Upload[]; reviewLinks: ReviewLink[]; discord?: boolean;
  me: number; asks?: { answeredForYou: AskLine[]; questionsWaiting: AskLine[] }; activity?: ActivityLine[]; chosen?: ChosenTile[];
};
type Ref = { position: number; kind: string; what: string; version: { id: number; n: number; itemId: number; itemLabel: string } | null; upload: { id: number; credit: string; madeHow: string; status: string; url: string | null; recipeComplete: boolean } | null; sheetVersion: string | null };
type Version = {
  id: number; n: number; source: 'model' | 'code'; runId: number | null; parentId: number | null; width: number; height: number; recipe: Record<string, unknown>;
  costUsd: number; directedBy: number; agentName: string | null; createdAt: string; refs: Ref[];
  earlierPicks: { refVersionId: number; refItemId: number; currentVersionId: number; currentN: number }[]; answers: { noteId: number; body: string }[];
};
type ItemData = { item: { id: number; kind: string; label: string; boardId: number; boardTitle: string; boardKind: string }; pick: number | null; versions: Version[]; thread: ThreadNote[]; lead: boolean; me: number;
  picks: { versionId: number; n: number; by: number; at: string }[]; chosenAs: string | null; moveTo: { id: number; title: string }[]; uploads?: { open: boolean } };
type Round = { members: { person: number; through: boolean; noted: boolean; own?: { looked: number; of: number } }[]; feedback: number; needed: number; ready: boolean };
type RunData = { id: number; changes: { change: string; notes: number[] }[]; capUsd: number; costUsd: number; overCap: boolean; calls: number; callsAdded: number; approvedWords: string; agentName: string | null; madeAt: string; versions: { id: number; n: number; itemId: number; label: string; width: number; height: number; costUsd: number }[]; round?: Round | null };

export const who = (person: number) => (WORKING_GROUPS.handles[person] ? `@${WORKING_GROUPS.handles[person]}` : `person ${person}`);
const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const BOARD = { scene: 'Scene', study: 'Study' } as const;
const ITEM = { shot: 'Shot', design: 'Design' } as const;
const modelName = (id: unknown) => {
  const m = WORKING_GROUPS.models.find((x) => x.id === id);
  return m ? `${m.name} (${m.maker}, closed model)` : String(id ?? '');
};

/**
 * The route this page is: /groups, /groups/<group>, …/item/<id>, …/run/<id>, …/board/<id>, …/upload (a new one),
 * …/upload/<id>, and …/go-through/new, …/go-through/board/<id> or …/go-through/run/<id>.
 */
function parse(path: string): { group: string | null; kind: 'item' | 'run' | 'board' | 'upload' | 'go-through' | null; id: number | null; set?: string } | null {
  const m = path.match(/^\/groups(?:\/([a-z0-9][a-z0-9-]{1,39})(?:\/(?:(item|run|board)\/(\d{1,12})|(upload)(?:\/(\d{1,12}))?|(go-through)\/(new|(?:board|run)\/\d{1,12})))?)?\/?$/);
  if (!m) return null;
  if (m[6]) return { group: m[1] ?? null, kind: 'go-through', id: null, set: m[7] };
  if (m[4]) return { group: m[1] ?? null, kind: 'upload', id: m[5] ? Number(m[5]) : null };
  return { group: m[1] ?? null, kind: (m[2] ?? null) as 'item' | 'run' | 'board' | null, id: m[3] ? Number(m[3]) : null };
}

export function useGet<T>(url: string | null, enabled: boolean) {
  const [state, setState] = useState<{ data: T | null; status: number | null }>({ data: null, status: null });
  const load = useCallback(async () => {
    if (!url || !enabled) return;
    const r = await authFetch(url).catch(() => null);
    if (!r) return setState({ data: null, status: 0 });
    setState({ data: r.ok ? ((await r.json()) as T) : null, status: r.status });
  }, [url, enabled]);
  useEffect(() => { void load(); }, [load]);
  return { ...state, reload: load };
}

export async function send(url: string, method: string, payload?: unknown): Promise<{ ok: boolean; body: Record<string, unknown> }> {
  const r = await authFetch(url, { method, headers: payload ? { 'Content-Type': 'application/json' } : undefined, body: payload ? JSON.stringify(payload) : undefined }).catch(() => null);
  if (!r) return { ok: false, body: { error: 'No connection.' } };
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, body };
}

/**
 * A Version's picture, fetched with the member's sign-in (the image route is members-only). Nate, 2026-12-08: it loads
 * only when it comes near the screen, a few at a time (picture-queue.ts); lists and grids get the thumbnail; the full
 * picture ("full") loads only where someone opens it, after its thumbnail. The browser keeps both (the route says so).
 */
export function VersionPicture({ id, width, height, alt, size = 'thumb' }: { id: number; width: number | null; height: number | null; alt: string; size?: 'thumb' | 'full' }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    let alive = true;
    const urls: string[] = [], stop = new AbortController();
    const load = (view: 'thumb' | 'full') => queuePicture(async () => {
      if (!alive) return null;
      const r = await authFetch(`/api/groups/image/${id}${view === 'thumb' ? '?size=thumb' : ''}`, { signal: stop.signal }).catch(() => null);
      if (!r) return null;
      if (!r.ok) { await r.arrayBuffer().catch(() => null); return null; }
      return r.blob().catch(() => null);
    });
    const show = (b: Blob | null) => { if (!b || !alive) return false; const u = URL.createObjectURL(b); urls.push(u); setSrc(u); return true; };
    void (async () => {
      const thumb = show(await load('thumb'));
      const full = size === 'full' && alive ? show(await load('full')) : false;
      if (alive && !thumb && !full) setFailed(true);
    })();
    return () => { alive = false; stop.abort(); for (const u of urls) URL.revokeObjectURL(u); };
  }, [near, id, size]);
  const ratio = width && height ? `${width} / ${height}` : '4 / 3';
  return (
    <div ref={box} className="gr-pic" style={{ aspectRatio: ratio }}>
      {src ? <img src={src} alt={alt} /> : <div className="gr-pic-none" style={{ aspectRatio: ratio }}>{failed ? 'Picture not found' : near ? 'Loading…' : ''}</div>}
    </div>
  );
}

export function GroupsApp({ fallback }: { fallback: ReactNode }) {
  const path = usePathname() ?? '';
  const auth = useAuth();
  const route = parse(path);
  if (auth.kind === 'loading') return <div className="gr" aria-busy="true" />;
  if (auth.kind !== 'signed-in' || !route) return <>{fallback}</>;
  if (!route.group) return <GroupList fallback={fallback} />;
  if (route.kind === 'item' && route.id) return <ItemPage group={route.group} id={route.id} fallback={fallback} />;
  if (route.kind === 'run' && route.id) return <RunPage group={route.group} id={route.id} fallback={fallback} />;
  if (route.kind === 'go-through' && route.set) {
    const g = route.group;
    return <GoThroughPage group={g} set={route.set} fallback={fallback} crumbs={
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${g}`}>{WORKING_GROUPS.groups.find((x) => x.key === g)?.name ?? g}</Link><span aria-hidden="true">›</span><span>{GO_WORDS.title}</span></nav>
    } />;
  }
  if (route.kind === 'board' && route.id) {
    const g = route.group;
    return <BoardPage group={g} id={route.id} fallback={fallback} crumbs={(b) => (
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${g}`}>{WORKING_GROUPS.groups.find((x) => x.key === g)?.name ?? g}</Link><span aria-hidden="true">›</span><span>{b.title}</span></nav>
    )} />;
  }
  if (route.kind === 'upload') return route.id ? <UploadPage group={route.group} id={route.id} fallback={fallback} /> : <UploadNewPage group={route.group} fallback={fallback} />;
  return <GroupPage group={route.group} fallback={fallback} />;
}

function Private() {
  return <p className="gr-private">Private: only this group sees these pages. Nothing here is published. A Review link shows one Scene, Study or Run to anyone who has it, until the lead revokes it.</p>;
}

function GroupList({ fallback }: { fallback: ReactNode }) {
  const g = useGet<{ groups: { key: string; name: string; role: string }[]; discord?: boolean; discordRegister?: boolean }>('/api/groups', true);
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data?.groups.length) return <>{fallback}</>;
  return (
    <main className="gr">
      <p className="gr-kicker">Working groups</p>
      <h1>Your groups</h1>
      <Private />
      <ul className="gr-list">
        {g.data.groups.map((x) => (
          <li key={x.key}><Link href={`/groups/${x.key}`}>{x.name}</Link><span className="gr-tag">{x.role}</span></li>
        ))}
      </ul>
      {g.data.discord && <DiscordConnect />}
      {g.data.discordRegister && <RegisterDiscord />}
    </main>
  );
}

/**
 * A member's Discord account (Nate, 2026-12-08): connect it with a one-time code typed as /connect in the Snowmoon
 * server (the page checks every 5 seconds while the code lasts), or disconnect it. The Discord account itself is never
 * shown here; only since when it is connected.
 */
function DiscordConnect() {
  const c = useGet<{ connected: { since: string } | null }>('/api/groups/discord/connection', true);
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { reload } = c;
  const connected = c.data?.connected ?? null;
  useEffect(() => {
    if (!code || connected) return;
    const t = setInterval(() => {
      if (Date.parse(code.expiresAt) <= Date.now()) { setCode(null); setSaid(CW.expired); return; }
      reload();
    }, 5000);
    return () => clearInterval(t);
  }, [code, connected, reload]);
  useEffect(() => { if (connected) setCode(null); }, [connected]);
  if (c.status === null) return <section className="gr-section" aria-label={CW.heading} aria-busy="true" />;
  if (!c.data) return null;
  return (
    <section className="gr-section" aria-labelledby="h-discord">
      <h2 id="h-discord">{CW.heading}</h2>
      {connected ? (
        <>
          <p className="gr-note">{CW.connected(new Date(connected.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}</p>
          <button className="gr-btn" onClick={async () => {
            const r = await send('/api/groups/discord/connection', 'DELETE');
            setSaid(r.ok ? CW.disconnectedNote : String(r.body.error ?? 'Failed.'));
            reload();
          }}>{CW.disconnectButton}</button>
        </>
      ) : code ? (
        <>
          <p className="gr-note">{CW.codeIntro}</p>
          <p className="gr-code"><code>{code.code}</code></p>
          <button className="gr-btn" onClick={async () => {
            await navigator.clipboard?.writeText(code.code).then(() => setCopied(true), () => setCopied(false));
          }}>{copied ? CW.copied : CW.copy}</button>
          <p className="gr-note gr-muted" role="status">{CW.waiting}</p>
        </>
      ) : (
        <>
          <p className="gr-note">{CW.notConnected}</p>
          <button className="gr-btn" data-strong="true" onClick={async () => {
            setSaid(null); setCopied(false);
            const r = await send('/api/groups/discord/connection', 'POST');
            if (r.ok) setCode({ code: String(r.body.code), expiresAt: String(r.body.expiresAt) });
            else setSaid(r.body.error === 'too-many' ? CW.tooMany : String(r.body.error ?? 'Failed.'));
          }}>{CW.connectButton}</button>
        </>
      )}
      {said && <p className="gr-note" role="status">{said}</p>}
    </section>
  );
}

/** The lead's button: every connected account gets the group's Discord role if its person is a member, and loses it if not. */
function MatchDiscordRoles({ group }: { group: string }) {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <section className="gr-section" aria-label={CW.heading}>
      <h2>{CW.heading}</h2>
      <button className="gr-btn" onClick={async () => {
        setSaid('…');
        const r = await send(`/api/groups/${group}/discord-roles`, 'POST');
        const b = r.body as { given?: number; taken?: number; notInServer?: number; error?: string };
        setSaid(r.ok ? CW.matched(b.given ?? 0, b.taken ?? 0, b.notInServer ?? 0) : String(b.error ?? 'Failed.'));
      }}>{CW.matchButton}</button>
      {said && <p className="gr-note" role="status">{said}</p>}
    </section>
  );
}

/** The owner's button to add the working groups' commands to the Snowmoon Discord server (only while the switch is on). */
function RegisterDiscord() {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <section className="gr-section" aria-label="Discord commands">
      <h2>Discord commands</h2>
      <p className="gr-note">Adds /note, /notes, /show, /link, /unlink, “Add as note”, “Add as upload”, /connect and /disconnect to the Snowmoon server, beside /xpost.</p>
      <button className="gr-btn" onClick={async () => {
        setSaid('Registering…');
        const r = await send('/api/groups/discord/commands', 'POST');
        setSaid(r.ok ? 'Registered.' : String(r.body.error ?? 'Failed.'));
      }}>Register the Discord commands</button>
      {said && <p className="gr-note" role="status">{said}</p>}
    </section>
  );
}

function GroupPage({ group, fallback }: { group: string; fallback: ReactNode }) {
  const g = useGet<GroupData>(`/api/groups/${group}`, true);
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data) return g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this group ({g.status}).</p></main>;
  const d = g.data, lead = d.role === 'lead';
  const scenes = d.boards.filter((b) => b.kind === 'scene'), studies = d.boards.filter((b) => b.kind === 'study');
  // Each Scene and Study is a section; only the first starts open (Nate, 2026-12-08), so a closed one loads no pictures.
  const firstBoard = (scenes[0] ?? studies[0])?.id ?? null;
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><span>{d.group.name}</span></nav>
      <h1>{d.group.name}</h1>
      <p className="gr-note gr-muted">Lead {who(d.group.lead)} · members {d.group.members.map(who).join(', ')} · you are the {d.role}</p>
      <Private />
      <UploadTop group={group} open={d.uploads.open} />
      <ChosenStrip group={group} tiles={d.chosen ?? []} lead={lead} />
      <Home group={group} d={d} onChange={g.reload} />
      {[['Scenes', scenes, 'scene'], ['Studies', studies, 'study']].map(([title, list, kind]) => (
        <section className="gr-section" key={kind as string} aria-labelledby={`h-${kind}`}>
          <h2 id={`h-${kind}`}>{title as string}</h2>
          {(list as Board[]).length === 0 && <p className="gr-note gr-muted">None yet.</p>}
          {(list as Board[]).map((b) => <BoardView key={b.id} group={group} board={b} lead={lead} open={b.id === firstBoard} links={d.reviewLinks.filter((l) => l.boardId === b.id)} onChange={g.reload} />)}
        </section>
      ))}
      {lead && <NewBoard group={group} onDone={g.reload} />}
      <section className="gr-section" aria-labelledby="h-runs">
        <h2 id="h-runs">Runs</h2>
        <p className="gr-note gr-muted">A Run makes new Versions from the notes, within a cap the lead approves in chat. Runs are made off the site for now.</p>
        {d.runs.length === 0 ? <p className="gr-note gr-muted">None yet.</p> : (
          <ul className="gr-list">
            {d.runs.map((r) => (
              <li key={r.id}>
                <Link href={`/groups/${group}/run/${r.id}`}>Run {r.id}</Link>
                <span>{r.changes.length} change{r.changes.length === 1 ? '' : 's'} · {r.versions} Version{r.versions === 1 ? '' : 's'} · spent {usd(r.costUsd)} of the {usd(r.capUsd)} cap on {r.calls} paid call{r.calls === 1 ? '' : 's'}</span>
                {r.overCap && <span className="gr-tag" data-kind="over">Over the cap</span>}
                {r.ready && <span className="gr-chip" data-kind="review">{ROUND_WORDS.chip}</span>}
                {lead && <ReviewLinkButton group={group} kind="run" id={r.id} links={d.reviewLinks.filter((l) => l.runId === r.id)} onChange={g.reload} />}
              </li>
            ))}
          </ul>
        )}
      </section>
      <Uploads group={group} data={d} onChange={g.reload} />
      {lead && d.discord && <MatchDiscordRoles group={group} />}
    </main>
  );
}

function BoardView({ group, board, lead, open, links, onChange }: { group: string; board: Board; lead: boolean; open: boolean; links: ReviewLink[]; onChange: () => void }) {
  const n = board.items.length, unit = board.kind === 'scene' ? 'Shot' : 'Design';
  return (
    <details className="gr-board" open={open}>
      <summary className="gr-board-head">
        <h3>{board.title} <span className="gr-tag">{BOARD[board.kind]}</span> <span className="gr-board-count">{n} {unit}{n === 1 ? '' : 's'}</span></h3>
      </summary>
      <div className="gr-row"><Link className="gr-btn" href={`/groups/${group}/board/${board.id}`}>{HOME_WORDS.openBoard(board.kind)}</Link>{lead && <ReviewLinkButton group={group} kind="board" id={board.id} links={links} onChange={onChange} />}</div>
      {board.items.length === 0 && <p className="gr-note gr-muted">No {board.kind === 'scene' ? 'Shots' : 'Designs'} yet.</p>}
      <div className="gr-grid">
        {board.items.map((i) => <ItemCard key={i.id} group={group} i={i} />)}
      </div>
      {lead && <NewItem group={group} board={board} onDone={onChange} />}
    </details>
  );
}

function NewBoard({ group, onDone }: { group: string; onDone: () => void }) {
  const [kind, setKind] = useState<'scene' | 'study'>('study');
  const [title, setTitle] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="gr-form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      const r = await send(`/api/groups/${group}/boards`, 'POST', { kind, title });
      setBusy(false);
      if (!r.ok) return setErr(String(r.body.error ?? 'Not added.'));
      setTitle(''); setErr(null); onDone();
    }}>
      <h3>Add a Scene or Study</h3>
      <div className="gr-row" role="radiogroup" aria-label="Kind">
        {(['scene', 'study'] as const).map((k) => (
          <label key={k} className="gr-check"><input type="radio" name="board-kind" checked={kind === k} onChange={() => setKind(k)} /> {BOARD[k]}</label>
        ))}
      </div>
      <GroupTextField id="new-board-title" label="Title" value={title} onChange={setTitle} maxLength={120} />
      {err && <p className="gr-error" role="alert">{err}</p>}
      <div><button className="gr-btn" data-strong="true" disabled={busy || !title.trim()}>Add</button></div>
    </form>
  );
}

function NewItem({ group, board, onDone }: { group: string; board: Board; onDone: () => void }) {
  const [label, setLabel] = useState('');
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const what = board.kind === 'scene' ? 'Shot' : 'Design';
  if (!open) return <div><button className="gr-link-btn" onClick={() => setOpen(true)}>Add a {what}</button></div>;
  return (
    <form className="gr-form" onSubmit={async (e) => {
      e.preventDefault();
      const r = await send(`/api/groups/${group}/items`, 'POST', { board: board.id, label });
      if (!r.ok) return setErr(String(r.body.error ?? 'Not added.'));
      setLabel(''); setErr(null); setOpen(false); onDone();
    }}>
      <GroupTextField id={`new-item-${board.id}`} label={`${what} name`} value={label} onChange={setLabel} maxLength={80} />
      {err && <p className="gr-error" role="alert">{err}</p>}
      <div className="gr-row"><button className="gr-btn" data-strong="true" disabled={!label.trim()}>Add</button><button type="button" className="gr-link-btn" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

function ReviewLinkButton({ group, kind, id, links, onChange }: { group: string; kind: 'board' | 'run'; id: number; links: ReviewLink[]; onChange: () => void }) {
  const [made, setMade] = useState<string | null>(null);
  const live = links.filter((l) => !l.revoked);
  return (
    <div className="gr-row">
      <button className="gr-link-btn" onClick={async () => {
        const r = await send(`/api/groups/${group}/review-links`, 'POST', { kind, id });
        if (r.ok) { setMade(`${window.location.origin}${String(r.body.path)}`); onChange(); }
      }}>Make a Review link</button>
      {made && <span className="gr-mono" aria-live="polite">Shown once: {made}</span>}
      {live.map((l) => (
        <button key={l.id} className="gr-link-btn" onClick={async () => { await send(`/api/groups/${group}/review-links/${l.id}`, 'PATCH'); onChange(); }}>Revoke link {l.id}</button>
      ))}
    </div>
  );
}

/**
 * "Upload a picture" near the top of the group's page and of every Shot and Design (Nate, 2026-12-09, after the call
 * with Garance: "Upload is hard to find: Garance only found it at the bottom"). Only while the group takes Uploads; the
 * Uploads section further down still explains what an Upload is, or why they're off.
 */
function UploadTop({ group, open }: { group: string; open: boolean }) {
  if (!open) return null;
  return <div className="gr-row gr-upload-top"><Link className="gr-btn" data-strong="true" href={`/groups/${group}/upload`}>Upload a picture</Link></div>;
}

function Uploads({ group, data, onChange }: { group: string; data: GroupData; onChange: () => void }) {
  const lead = data.role === 'lead';
  return (
    <section className="gr-section" aria-labelledby="h-uploads">
      <h2 id="h-uploads">Uploads</h2>
      <p className="gr-note">A picture from outside the site (a drawing, another tool’s picture, a photo) is an Upload, with its recipe: enough to closely recreate it. A picture one of the group’s models makes in a Run is a Version.</p>
      {!data.uploads.open ? <p className="gr-private">{data.uploads.why}</p> : <div><Link className="gr-btn" data-strong="true" href={`/groups/${group}/upload`}>Upload a picture</Link></div>}
      {data.uploadList.length > 0 && (
        <ul className="gr-list">
          {data.uploadList.map((u) => (
            <li key={u.id}>
              <span><Link href={`/groups/${group}/upload/${u.id}`}>Upload {u.id}</Link>: {u.credit} ({u.madeHow}), by {who(u.uploadedBy)}</span>
              <span className="gr-row">
                {u.status === 'live' ? <IncompleteTag complete={u.recipeComplete} /> : <span className="gr-tag">Blocked</span>}
                {u.frozen && <span className="gr-tag">Frozen</span>}
                {lead && u.status === 'live' && <BlockUpload group={group} id={u.id} onDone={onChange} />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BlockUpload({ group, id, onDone }: { group: string; id: number; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  if (!open) return <button className="gr-link-btn" onClick={() => setOpen(true)}>Block</button>;
  return (
    <form className="gr-form" onSubmit={async (e) => {
      e.preventDefault();
      const r = await send(`/api/groups/${group}/uploads/${id}/block`, 'POST', { note });
      if (r.ok) { setOpen(false); onDone(); }
    }}>
      <GroupTextField id={`block-${id}`} label="Why (for the record, e.g. the date of Cloudflare’s email)" value={note} onChange={setNote} maxLength={2000} rows={2} />
      <p className="gr-line">Blocking moves the file out of view (kept privately, never deleted). It can’t be used again, and no work using it can be published.</p>
      <div className="gr-row"><button className="gr-btn" data-strong="true" disabled={!note.trim()}>Block</button><button type="button" className="gr-link-btn" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

function ItemPage({ group, id, fallback }: { group: string; id: number; fallback: ReactNode }) {
  const g = useGet<ItemData>(`/api/groups/${group}/items/${id}`, true);
  // "Last looked" (Nate, 2026-12-09: on the server, each member's own): once the page has loaded.
  useMarkSeen(group, id, !!g.data);
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data) return g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this ({g.status}).</p></main>;
  const d = g.data;
  const kind = ITEM[d.item.kind as 'shot' | 'design'] ?? 'Item';
  // The Version the Shot or Design shows (its pick, else its newest), large; the rest behind "Show older" (Nate, 2026-12-08).
  const shown = d.versions.find((v) => v.id === d.pick) ?? d.versions[0] ?? null;
  const others = d.versions.filter((v) => v.id !== shown?.id);
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are">
        <Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${group}`}>{WORKING_GROUPS.groups.find((x) => x.key === group)?.name ?? group}</Link>
        <span aria-hidden="true">›</span><Link href={`/groups/${group}/board/${d.item.boardId}`}>{d.item.boardTitle}</Link>
      </nav>
      <p className="gr-kicker">{kind} · {BOARD[d.item.boardKind as 'scene' | 'study']} “{d.item.boardTitle}”</p>
      <h1>{d.item.label}</h1>
      <StatusChips chips={chipsFor({
        openAsks: d.thread.filter((t) => t.state === 'open' || t.state === 'in_run').length, inRun: d.thread.some((t) => t.state === 'in_run'),
        picked: d.pick !== null, marked: !!shown && shown.earlierPicks.length > 0, answeredForYou: d.thread.filter((t) => t.state === 'answered' && t.person === d.me).length,
      })} />
      <Private />
      <UploadTop group={group} open={d.uploads?.open === true} />
      {d.versions.length === 0 && <p className="gr-note gr-muted">No Version yet. Versions come from a Run.</p>}
      <PickHistory picks={d.picks} />
      {d.lead && <Arrange group={group} itemId={d.item.id} kind={d.item.kind} boardKind={d.item.boardKind} label={d.item.label} chosenAs={d.chosenAs} moveTo={d.moveTo} onChange={g.reload} />}
      {shown && (
        <div className="gr-versions">
          <VersionView key={shown.id} group={group} v={shown} label={d.item.label} picked={d.pick === shown.id} lead={d.lead} me={d.me} large onChange={g.reload} />
        </div>
      )}
      {others.length > 0 && (
        <details className="gr-older">
          <summary className="gr-btn">{others.every((v) => v.n < shown!.n) ? `Show older (${others.length})` : `Show the other Versions (${others.length})`}</summary>
          <div className="gr-versions">
            {others.map((v) => <VersionView key={v.id} group={group} v={v} label={d.item.label} picked={d.pick === v.id} lead={d.lead} me={d.me} large={false} onChange={g.reload} />)}
          </div>
        </details>
      )}
      <Compare label={d.item.label} versions={d.versions.map((v) => ({ id: v.id, n: v.n, width: v.width, height: v.height }))} first={shown?.id ?? null} />
      <Thread group={group} thread={d.thread} versions={d.versions.map((v) => ({ id: v.id, n: v.n }))} shownId={shown?.id ?? null} me={d.me} lead={d.lead} onChange={g.reload} />
    </main>
  );
}

function VersionView({ group, v, label, picked, lead, me, large, onChange }: { group: string; v: Version; label: string; picked: boolean; lead: boolean; me: number; large: boolean; onChange: () => void }) {
  const [full, setFull] = useState(large);
  const made = v.source === 'model' ? `made by ${v.agentName ?? 'an agent'} with ${modelName(v.recipe.model)}` : `drawn in code${v.agentName ? ` by ${v.agentName}` : ''}`;
  return (
    <article className="gr-version" data-picked={picked} aria-labelledby={`v-${v.id}`}>
      {full ? <VersionPicture id={v.id} width={v.width} height={v.height} alt={`${label}, Version ${v.n}`} size="full" />
        : <button className="gr-pic-open" aria-label={`Open Version ${v.n}'s full picture`} onClick={() => setFull(true)}><VersionPicture id={v.id} width={v.width} height={v.height} alt={`${label}, Version ${v.n}`} /></button>}
      <div className="gr-version-side">
        <div className="gr-row">
          <h2 id={`v-${v.id}`}>Version {v.n}</h2>
          <span className="gr-tag" data-kind="draft">Draft</span>
          {picked && <span className="gr-tag" data-kind="pick">Picked</span>}
          {v.earlierPicks.length > 0 && <span className="gr-tag" data-kind="earlier">Made with an earlier pick</span>}
        </div>
        <p className="gr-stamp">Directed by {who(v.directedBy)}; {made}.{v.runId ? <> <Link href={`/groups/${group}/run/${v.runId}`}>Run {v.runId}</Link>.</> : null}</p>
        {v.earlierPicks.map((e) => {
          const used = v.refs.find((r) => r.version?.id === e.refVersionId)?.version;
          const name = used?.itemLabel ?? 'a Design';
          return <p key={e.refVersionId} className="gr-note">Made with an earlier pick: it used {name} v{used?.n ?? '?'}; <Link href={`/groups/${group}/item/${e.refItemId}`}>{name} v{e.currentN} is picked now</Link>.</p>;
        })}
        {v.answers.length > 0 && (
          <div><p className="gr-note gr-muted">Answers these notes:</p><ul className="gr-notes">{v.answers.map((a) => <li key={a.noteId}><p>{a.body}</p></li>)}</ul></div>
        )}
        {lead && !picked && <div><button className="gr-btn" onClick={async () => { await send(`/api/groups/${group}/picks`, 'POST', { version: v.id }); onChange(); }}>Pick this Version</button></div>}
        <details className="gr-recipe">
          <summary>Recipe</summary>
          <dl>
            {v.source === 'model' && <><dt>Model</dt><dd>{modelName(v.recipe.model)}</dd><dt>Prompt</dt><dd>{String(v.recipe.prompt ?? '')}</dd></>}
            {v.source === 'code' && <><dt>Code</dt><dd>{String(v.recipe.code ?? '')}</dd></>}
            <dt>Cost</dt><dd>{usd(v.costUsd)}</dd>
            <dt>Size</dt><dd>{v.width} × {v.height}</dd>
          </dl>
          {v.refs.length > 0 && (
            <>
              <p className="gr-note">Pictures it used:</p>
              <ol className="gr-refs">
                {v.refs.map((r) => (
                  <li key={r.position}>
                    {r.version && <><Link href={`/groups/${group}/item/${r.version.itemId}`}>{r.version.itemLabel} v{r.version.n}</Link> (Version): </>}
                    {r.upload && <>{r.upload.status === 'live' ? <Link href={`/groups/${group}/upload/${r.upload.id}`}>Upload {r.upload.id}</Link> : `Upload ${r.upload.id} (blocked)`}, {r.upload.credit}{r.upload.status === 'live' && <> <IncompleteTag complete={r.upload.recipeComplete} /></>}: </>}
                    {r.sheetVersion && <>Published sheet: </>}
                    {r.what}
                  </li>
                ))}
              </ol>
            </>
          )}
        </details>
      </div>
    </article>
  );
}

function RunPage({ group, id, fallback }: { group: string; id: number; fallback: ReactNode }) {
  const g = useGet<RunData>(`/api/groups/${group}/runs/${id}`, true);
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data) return g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this Run ({g.status}).</p></main>;
  const r = g.data;
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${group}`}>{WORKING_GROUPS.groups.find((x) => x.key === group)?.name ?? group}</Link><span aria-hidden="true">›</span><span>Run {r.id}</span></nav>
      <h1>Run {r.id}</h1>
      <Private />
      {r.versions.length > 0 && <div className="gr-row"><Link className="gr-btn" data-strong="true" href={`/groups/${group}/go-through/run/${r.id}`}>{GO_WORDS.goRun}</Link></div>}
      {r.round && r.versions.length > 0 && (
        <section className="gr-section" aria-labelledby="h-round">
          <h2 id="h-round">{ROUND_WORDS.heading}</h2>
          <ul className="gr-list">{r.round.members.map((m) => <li key={m.person}><span>{m.own ? ROUND_WORDS.self(who(m.person), m.through, m.own.looked, m.own.of, m.noted) : ROUND_WORDS.other(who(m.person), m.through, m.noted)}</span></li>)}</ul>
          <p className="gr-note">{r.round.ready ? ROUND_WORDS.ready(r.round.feedback) : ROUND_WORDS.notReady(r.round.feedback, r.round.needed)}</p>
          <p className="gr-note gr-muted">{ROUND_WORDS.leadOnly}</p>
        </section>
      )}
      <p className="gr-note">Cap {usd(r.capUsd)}, approved by the lead: “{r.approvedWords}”{/[.!?]$/.test(r.approvedWords.trim()) ? '' : '.'}{r.agentName ? ` Made by ${r.agentName}.` : ''}</p>
      <p className="gr-note">Spent {usd(r.costUsd)} on {r.calls} paid call{r.calls === 1 ? '' : 's'}: {r.callsAdded} added as {r.callsAdded === 1 ? 'a Version' : 'Versions'}{r.calls - r.callsAdded > 0 ? `, ${r.calls - r.callsAdded} set aside or failed` : ''}.</p>
      {r.overCap && <p className="gr-private">Over the cap by {usd(r.costUsd - r.capUsd)}. Spending past the cap is recorded, not refused: the pictures were already made and paid for.</p>}
      <section className="gr-section" aria-labelledby="h-changes">
        <h2 id="h-changes">Changes</h2>
        <ol className="gr-refs">{r.changes.map((c, i) => <li key={i}>{c.change}{c.notes.length ? <span className="gr-muted"> (notes {c.notes.join(', ')})</span> : null}</li>)}</ol>
      </section>
      <section className="gr-section" aria-labelledby="h-made">
        <h2 id="h-made">Versions it made</h2>
        <div className="gr-grid">
          {r.versions.map((v) => (
            <Link key={v.id} className="gr-card" href={`/groups/${group}/item/${v.itemId}`}>
              <VersionPicture id={v.id} width={v.width} height={v.height} alt={`${v.label}, Version ${v.n}`} />
              <span className="gr-card-label">{v.label}</span>
              <span className="gr-card-meta"><span>v{v.n}</span><span>{usd(v.costUsd)}</span></span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
