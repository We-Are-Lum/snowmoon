'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { authFetch, useAuth } from '~/lib/client-auth';
import { WORKING_GROUPS } from '~/lib/config';
import { GroupTextField } from './group-text-field';
import { queuePicture } from './picture-queue';
import { IncompleteTag, UploadNewPage, UploadPage } from './upload-screens';
import { findSlot, PictureViewer, slotsOf, useViewerPlace } from './picture-viewer';
import { CardPanel, StudyCard, type CardV } from './card-view';
import '../../styles/groups.css';

/**
 * Working groups (docs/proposals/working-groups-studio.md, phase 1): the members' pages, drawn in the browser. The
 * server answers every /groups page with the site's usual "not found" (status 404, nothing of the group in it, never
 * cached); a signed-in member's browser then draws the group from the members-only routes under /api/groups. Words on
 * screen: Scene and Study, Shot and Design, Version, Run.
 */
type Shown = { id: number; n: number; width: number | null; height: number | null } | null;
/** A Design's or a Study's card on the group's page: its newest Version not removed (n), and the asks on it not answered. */
type CardSum = { n: number | null; openAsks: number } | null;
export type Item = { id: number; kind: 'shot' | 'design'; label: string; versions: number; shown: Shown; picked: boolean; openAsks: number; marked: boolean; card?: CardSum };
export type Board = { id: number; kind: 'scene' | 'study'; title: string; items: Item[]; card?: CardSum };
type Run = { id: number; changes: { change: string; notes: number[] }[]; capUsd: number; costUsd: number; overCap: boolean; calls: number; approvedWords: string; agentName: string | null; madeAt: string; versions: number };
type Upload = { id: number; key: string; credit: string; madeHow: string; status: string; uploadedBy: number; width: number; height: number; createdAt: string; url: string | null; recipeComplete: boolean; frozen: boolean; canEdit: boolean };
type ReviewLink = { id: number; targetKind: string; boardId: number | null; runId: number | null; title: string | null; createdAt: string; revoked: boolean };
type GroupData = {
  group: { key: string; name: string; lead: number; members: number[] }; role: 'lead' | 'member'; me: number;
  uploads: { open: boolean; why?: string; agreement: string }; models: { id: string; name: string; maker: string }[];
  boards: Board[]; runs: Run[]; uploadList: Upload[]; reviewLinks: ReviewLink[];
};
type Ref = { position: number; kind: string; what: string; version: { id: number; n: number; itemId: number; itemLabel: string } | null; upload: { id: number; credit: string; madeHow: string; status: string; url: string | null; recipeComplete: boolean } | null; sheetVersion: string | null };
export type Note = { id: number; person: number; body: string; kind: string; createdAt: string; answeredBy: number | null };
export type Version = {
  id: number; n: number; source: 'model' | 'code'; runId: number | null; parentId: number | null; width: number; height: number; recipe: Record<string, unknown>;
  costUsd: number; directedBy: number; agentName: string | null; createdAt: string; refs: Ref[];
  earlierPicks: { refVersionId: number; refItemId: number; currentVersionId: number; currentN: number }[]; notes: Note[]; answers: { noteId: number; body: string }[];
};
export type ItemData = { item: { id: number; kind: string; label: string; boardId: number; boardTitle: string; boardKind: string }; pick: number | null; versions: Version[]; lead: boolean; me: number; uploads?: { open: boolean };
  /** A Design's written card, every Version newest first (card-view.tsx); null for a Shot. */
  card?: CardV[] | null };
type RunData = { id: number; changes: { change: string; notes: number[] }[]; capUsd: number; costUsd: number; overCap: boolean; calls: number; callsAdded: number; approvedWords: string; agentName: string | null; madeAt: string;
  capApprovedAt: string | null; stoppedAt: string | null; heldUsd: number; leftUsd: number; lead: boolean; versions: { id: number; n: number; itemId: number; label: string; width: number; height: number; costUsd: number }[] };

export const who = (person: number) => (WORKING_GROUPS.handles[person] ? `@${WORKING_GROUPS.handles[person]}` : `person ${person}`);
/** A note's kind in words; only an ask (Ask for a change, Question) is open until answered. */
export const NOTE_WORDS: Record<string, string> = { note: 'Note', change: 'Ask for a change', question: 'Question', keep: 'Looks right', answer: 'Answer' };
export const isAsk = (kind: string) => kind === 'change' || kind === 'question';
export const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const BOARD = { scene: 'Scene', study: 'Study' } as const;
const ITEM = { shot: 'Shot', design: 'Design' } as const;
export const modelName = (id: unknown) => {
  const m = WORKING_GROUPS.models.find((x) => x.id === id);
  return m ? `${m.name} (${m.maker}, closed model)` : String(id ?? '');
};

/** The route this page is: /groups, /groups/<group>, …/item/<id>, …/run/<id>, …/upload (a new one), …/upload/<id>. */
function parse(path: string) {
  const m = path.match(/^\/groups(?:\/([a-z0-9][a-z0-9-]{1,39})(?:\/(?:(item|run)\/(\d{1,12})|(upload)(?:\/(\d{1,12}))?))?)?\/?$/);
  if (!m) return null;
  if (m[4]) return { group: m[1] ?? null, kind: 'upload' as const, id: m[5] ? Number(m[5]) : null };
  return { group: m[1] ?? null, kind: (m[2] ?? null) as 'item' | 'run' | null, id: m[3] ? Number(m[3]) : null };
}

function useGet<T>(url: string | null, enabled: boolean) {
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
  if (route.kind === 'upload') return route.id ? <UploadPage group={route.group} id={route.id} fallback={fallback} /> : <UploadNewPage group={route.group} fallback={fallback} />;
  return <GroupPage group={route.group} fallback={fallback} />;
}

function Private() {
  return <p className="gr-private">Private: only this group sees these pages. Nothing here is published. A Review link shows one Scene, Study or Run to anyone who has it, until the lead revokes it.</p>;
}

function GroupList({ fallback }: { fallback: ReactNode }) {
  const g = useGet<{ groups: { key: string; name: string; role: string }[] }>('/api/groups', true);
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
    </main>
  );
}

function GroupPage({ group, fallback }: { group: string; fallback: ReactNode }) {
  const g = useGet<GroupData>(`/api/groups/${group}`, true);
  const viewer = useViewerPlace();
  const found = viewer.place && g.data ? findSlot(g.data.boards, viewer.place.itemId) : null;
  const slots = useMemo(() => (found ? slotsOf(found.board.items) : []), [found?.board]); // eslint-disable-line react-hooks/exhaustive-deps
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
      {[['Scenes', scenes, 'scene'], ['Studies', studies, 'study']].map(([title, list, kind]) => (
        <section className="gr-section" key={kind as string} aria-labelledby={`h-${kind}`}>
          <h2 id={`h-${kind}`}>{title as string}</h2>
          {(list as Board[]).length === 0 && <p className="gr-note gr-muted">None yet.</p>}
          {(list as Board[]).map((b) => <BoardView key={b.id} group={group} board={b} lead={lead} me={d.me} open={b.id === firstBoard} links={d.reviewLinks.filter((l) => l.boardId === b.id)} onChange={g.reload} onOpen={(itemId) => viewer.open(itemId)} />)}
        </section>
      ))}
      {lead && <NewBoard group={group} onDone={g.reload} />}
      <section className="gr-section" aria-labelledby="h-runs">
        <h2 id="h-runs">Runs</h2>
        <p className="gr-note gr-muted">A Run makes new Versions from the notes, within a cap the lead approves. The site makes a Run’s pictures only after the lead approves its cap on the Run’s page; pictures made elsewhere are added to it.</p>
        {d.runs.length === 0 ? <p className="gr-note gr-muted">None yet.</p> : (
          <ul className="gr-list">
            {d.runs.map((r) => (
              <li key={r.id}>
                <Link href={`/groups/${group}/run/${r.id}`}>Run {r.id}</Link>
                <span>{r.changes.length} change{r.changes.length === 1 ? '' : 's'} · {r.versions} Version{r.versions === 1 ? '' : 's'} · spent {usd(r.costUsd)} of the {usd(r.capUsd)} cap on {r.calls} paid call{r.calls === 1 ? '' : 's'}</span>
                {r.overCap && <span className="gr-tag" data-kind="over">Over the cap</span>}
                {lead && <ReviewLinkButton group={group} kind="run" id={r.id} links={d.reviewLinks.filter((l) => l.runId === r.id)} onChange={g.reload} />}
              </li>
            ))}
          </ul>
        )}
      </section>
      <Uploads group={group} data={d} onChange={g.reload} />
      {found && (
        <PictureViewer key={found.board.id} group={group} title={found.board.title} slots={slots} start={found.index} startVersion={viewer.place?.versionId}
          onClose={() => { viewer.close(); g.reload(); }} onMove={viewer.move} onLeave={viewer.leave} />
      )}
    </main>
  );
}

function BoardView({ group, board, lead, me, open, links, onChange, onOpen }: { group: string; board: Board; lead: boolean; me: number; open: boolean; links: ReviewLink[]; onChange: () => void; onOpen: (itemId: number) => void }) {
  const n = board.items.length, unit = board.kind === 'scene' ? 'Shot' : 'Design';
  return (
    <details className="gr-board" open={open}>
      <summary className="gr-board-head">
        <h3>{board.title} <span className="gr-tag">{BOARD[board.kind]}</span> <span className="gr-board-count">{n} {unit}{n === 1 ? '' : 's'}</span></h3>
      </summary>
      {lead && <div className="gr-row"><ReviewLinkButton group={group} kind="board" id={board.id} links={links} onChange={onChange} /></div>}
      {/* The Study's own card (Nate, 2026-12-15): a short summary and a link to its long doc. Not on a Review link. */}
      {board.kind === 'study' && <StudyCard group={group} study={board.id} me={me} lead={lead} />}
      {board.items.length === 0 && <p className="gr-note gr-muted">No {board.kind === 'scene' ? 'Shots' : 'Designs'} yet.</p>}
      <div className="gr-grid">
        {board.items.map((i) => (
          // A card opens the picture viewer (Nate, 2026-12-15); the Shot or Design's page is one tap away inside it.
          <button key={i.id} type="button" className="gr-card gr-card-btn" onClick={() => onOpen(i.id)} aria-label={`${i.label}: open in the picture viewer`}>
            {i.shown ? <VersionPicture id={i.shown.id} width={i.shown.width} height={i.shown.height} alt={`${i.label}, Version ${i.shown.n}`} /> : <div className="gr-pic gr-pic-none" style={{ aspectRatio: '4 / 3' }}>No Version yet</div>}
            <span className="gr-card-label">{i.label}</span>
            <span className="gr-card-meta">
              {i.shown && <span>v{i.shown.n}</span>}
              {i.picked && <span className="gr-tag" data-kind="pick">Picked</span>}
              {i.marked && <span className="gr-tag" data-kind="earlier">Made with an earlier pick</span>}
              {/* Asks only (Ask for a change, Question) until answered; a Note is not an ask (Nate, 2026-12-16). */}
              {i.openAsks > 0 && <span>{i.openAsks} open ask{i.openAsks === 1 ? '' : 's'}</span>}
              {i.card?.n ? <span className="gr-tag" data-kind="card">Card v{i.card.n}</span> : null}
              {i.card && i.card.openAsks > 0 && <span>{i.card.openAsks} open ask{i.card.openAsks === 1 ? '' : 's'} on the card</span>}
            </span>
          </button>
        ))}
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
  // The picture viewer opens on this Shot or Design, in its Scene or Study's set (from the group's page, loaded on first use).
  const viewer = useViewerPlace();
  const ov = useGet<GroupData>(`/api/groups/${group}`, viewer.place !== null);
  const found = viewer.place && ov.data ? findSlot(ov.data.boards, viewer.place.itemId) : null;
  const slots = useMemo(() => (found ? slotsOf(found.board.items) : []), [found?.board]); // eslint-disable-line react-hooks/exhaustive-deps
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
        <span aria-hidden="true">›</span><span>{d.item.boardTitle}</span>
      </nav>
      <p className="gr-kicker">{kind} · {BOARD[d.item.boardKind as 'scene' | 'study']} “{d.item.boardTitle}”</p>
      <h1>{d.item.label}</h1>
      <Private />
      <UploadTop group={group} open={d.uploads?.open === true} />
      {d.versions.length === 0 && <p className="gr-note gr-muted">No Version yet. Versions come from a Run.</p>}
      {shown && (
        <div className="gr-versions">
          <VersionView key={shown.id} group={group} v={shown} label={d.item.label} picked={d.pick === shown.id} lead={d.lead} me={d.me} large onChange={g.reload} onView={(v) => viewer.open(d.item.id, v)} />
        </div>
      )}
      {/* A Design's written card, beside its picture (Nate, 2026-12-15), with its own notes. */}
      {d.item.kind === 'design' && d.card && <CardPanel group={group} target={{ design: d.item.id }} versions={d.card} me={d.me} lead={d.lead} onChange={g.reload} />}
      {others.length > 0 && (
        <details className="gr-older">
          <summary className="gr-btn">{others.every((v) => v.n < shown!.n) ? `Show older (${others.length})` : `Show the other Versions (${others.length})`}</summary>
          <div className="gr-versions">
            {others.map((v) => <VersionView key={v.id} group={group} v={v} label={d.item.label} picked={d.pick === v.id} lead={d.lead} me={d.me} large={false} onChange={g.reload} onView={(x) => viewer.open(d.item.id, x)} />)}
          </div>
        </details>
      )}
      {found && (
        <PictureViewer key={found.board.id} group={group} title={found.board.title} slots={slots} start={found.index} startVersion={viewer.place?.versionId}
          onClose={() => { viewer.close(); g.reload(); }} onMove={viewer.move} onLeave={viewer.leave} />
      )}
    </main>
  );
}

function VersionView({ group, v, label, picked, lead, me, large, onChange, onView }: { group: string; v: Version; label: string; picked: boolean; lead: boolean; me: number; large: boolean; onChange: () => void; onView?: (versionId: number) => void }) {
  const [full, setFull] = useState(large);
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'note' | 'change' | 'question'>('change');
  const [err, setErr] = useState<string | null>(null);
  const made = v.source === 'model' ? `made by ${v.agentName ?? 'an agent'} with ${modelName(v.recipe.model)}` : `drawn in code${v.agentName ? ` by ${v.agentName}` : ''}`;
  return (
    <article className="gr-version" data-picked={picked} aria-labelledby={`v-${v.id}`}>
      {onView ? <button className="gr-pic-open" aria-label={`Open Version ${v.n} in the picture viewer`} onClick={() => onView(v.id)}><VersionPicture id={v.id} width={v.width} height={v.height} alt={`${label}, Version ${v.n}`} size={large ? 'full' : 'thumb'} /></button>
        : full ? <VersionPicture id={v.id} width={v.width} height={v.height} alt={`${label}, Version ${v.n}`} size="full" />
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
          <RecipeFields group={group} v={v} />
        </details>
        <section aria-label={`Notes on Version ${v.n}`}>
          {v.notes.length > 0 && (
            <ul className="gr-notes">
              {v.notes.map((n) => (
                <li key={n.id}>
                  <p>{n.body}</p>
                  <span className="gr-note-by">
                    {who(n.person)} · {NOTE_WORDS[n.kind] ?? n.kind}{isAsk(n.kind) ? (n.answeredBy ? <> · answered in v{n.answeredBy}</> : <> · open</>) : null}
                    {n.person === me && <button className="gr-link-btn" onClick={async () => { await send(`/api/groups/${group}/notes/${n.id}`, 'DELETE'); onChange(); }}>Delete</button>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <form className="gr-form" onSubmit={async (e) => {
            e.preventDefault();
            const r = await send(`/api/groups/${group}/notes`, 'POST', { version: v.id, body: note, kind });
            if (!r.ok) return setErr(String(r.body.error ?? 'Not sent.'));
            setNote(''); setErr(null); onChange();
          }}>
            <div className="gr-row" role="radiogroup" aria-label="What kind of note">
              {(['change', 'note', 'question'] as const).map((k) => (
                <label key={k} className="gr-check"><input type="radio" name={`kind-${v.id}`} checked={kind === k} onChange={() => setKind(k)} /> {k === 'change' ? 'Ask for a change' : k === 'note' ? 'Note' : 'Question'}</label>
              ))}
            </div>
            <GroupTextField id={`note-${v.id}`} label={`Your note on Version ${v.n}`} value={note} onChange={setNote} maxLength={2000} rows={3} />
            {err && <p className="gr-error" role="alert">{err}</p>}
            <div><button className="gr-btn" data-strong="true" disabled={!note.trim()}>Send</button></div>
          </form>
        </section>
      </div>
    </article>
  );
}

/** A Version's recipe, as the Design page and the picture viewer show it: model or code, prompt, cost, size, the pictures it used. */
export function RecipeFields({ group, v }: { group: string; v: Version }) {
  return (
    <>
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
    </>
  );
}

/**
 * Whether the site may make this Run's pictures (group_make_version): only once the lead approves its cap here with one
 * tap, until the lead stops it (Nate, 2026-12-13: "Words in chat don't count."). Within the cap and the group's daily cap.
 */
function RunSpending({ group, run: r, onChange }: { group: string; run: RunData; onChange: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const day = (t: string) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const act = async (action: 'approve' | 'stop') => {
    if (action === 'stop' && !window.confirm(`Stop Run ${r.id}? Nothing more will be made on it, and it can't be started again.`)) return;
    setBusy(true);
    const res = await send(`/api/groups/${group}/runs/${r.id}`, 'POST', { action });
    setBusy(false);
    if (!res.ok) return setErr(String(res.body.error ?? 'Not done.'));
    setErr(null); onChange();
  };
  const daily = usd(WORKING_GROUPS.make.dailyCapUsd);
  return (
    <section className="gr-section" aria-labelledby="h-spending">
      <h2 id="h-spending">Making pictures on the site</h2>
      {r.stoppedAt ? (
        <p className="gr-note">Stopped {day(r.stoppedAt)}: nothing more is made on this Run.</p>
      ) : r.capApprovedAt ? (
        <p className="gr-note">Cap approved here {day(r.capApprovedAt)}. Left: {usd(r.leftUsd)}{r.heldUsd > 0 ? ` (${usd(r.heldUsd)} held for pictures being made)` : ''}. The group can spend at most {daily} a day.</p>
      ) : (
        <p className="gr-note">Not approved here yet. The site makes no picture for this Run until the lead approves its cap on this page; words in chat don’t count.</p>
      )}
      {r.lead && !r.stoppedAt && (
        <div className="gr-row">
          {!r.capApprovedAt && <button className="gr-btn" data-strong="true" disabled={busy} onClick={() => void act('approve')}>Approve the {usd(r.capUsd)} cap</button>}
          <button className="gr-btn" disabled={busy} onClick={() => void act('stop')}>Stop this Run</button>
        </div>
      )}
      {r.lead && !r.stoppedAt && !r.capApprovedAt && <p className="gr-note gr-muted">Approving lets your agent have the site make pictures for this Run, up to {usd(r.capUsd)} in all and {daily} a day for the group, until you stop it.</p>}
      {err && <p className="gr-error" role="alert">{err}</p>}
    </section>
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
      <p className="gr-note">Cap {usd(r.capUsd)}, approved by the lead: “{r.approvedWords}”{/[.!?]$/.test(r.approvedWords.trim()) ? '' : '.'}{r.agentName ? ` Made by ${r.agentName}.` : ''}</p>
      <p className="gr-note">Spent {usd(r.costUsd)} on {r.calls} paid call{r.calls === 1 ? '' : 's'}: {r.callsAdded} added as {r.callsAdded === 1 ? 'a Version' : 'Versions'}{r.calls - r.callsAdded > 0 ? `, ${r.calls - r.callsAdded} set aside or failed` : ''}.</p>
      <RunSpending group={group} run={r} onChange={g.reload} />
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
