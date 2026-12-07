'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { authFetch, useAuth } from '~/lib/client-auth';
import { WORKING_GROUPS } from '~/lib/config';
import { GroupTextField } from './group-text-field';
import '../../styles/groups.css';

/**
 * Working groups (docs/proposals/working-groups-studio.md, phase 1): the members' pages, drawn in the browser. The
 * server answers every /groups page with the site's usual "not found" (status 404, nothing of the group in it, never
 * cached); a signed-in member's browser then draws the group from the members-only routes under /api/groups. Words on
 * screen: Scene and Study, Shot and Design, Version, Run.
 */
type Shown = { id: number; n: number; width: number | null; height: number | null } | null;
type Item = { id: number; kind: 'shot' | 'design'; label: string; versions: number; shown: Shown; picked: boolean; openNotes: number; marked: boolean };
type Board = { id: number; kind: 'scene' | 'study'; title: string; items: Item[] };
type Run = { id: number; changes: { change: string; notes: number[] }[]; capUsd: number; costUsd: number; overCap: boolean; calls: number; approvedWords: string; agentName: string | null; madeAt: string; versions: number };
type Upload = { id: number; key: string; credit: string; madeHow: string; status: string; uploadedBy: number; width: number; height: number; createdAt: string; url: string | null };
type ReviewLink = { id: number; targetKind: string; boardId: number | null; runId: number | null; title: string | null; createdAt: string; revoked: boolean };
type GroupData = {
  group: { key: string; name: string; lead: number; members: number[] }; role: 'lead' | 'member';
  uploads: { open: boolean; why?: string; agreement: string }; models: { id: string; name: string; maker: string }[];
  boards: Board[]; runs: Run[]; uploadList: Upload[]; reviewLinks: ReviewLink[];
};
type Ref = { position: number; kind: string; what: string; version: { id: number; n: number; itemId: number; itemLabel: string } | null; upload: { id: number; credit: string; madeHow: string; status: string; url: string | null } | null; sheetVersion: string | null };
type Note = { id: number; person: number; body: string; kind: string; via?: string; createdAt: string; answeredBy: number | null };
type Version = {
  id: number; n: number; source: 'model' | 'code'; runId: number | null; parentId: number | null; width: number; height: number; recipe: Record<string, unknown>;
  costUsd: number; directedBy: number; agentName: string | null; createdAt: string; refs: Ref[];
  earlierPicks: { refVersionId: number; refItemId: number; currentVersionId: number; currentN: number }[]; notes: Note[]; answers: { noteId: number; body: string }[];
};
type ItemData = { item: { id: number; kind: string; label: string; boardId: number; boardTitle: string; boardKind: string }; pick: number | null; versions: Version[]; lead: boolean; me: number };
type RunData = { id: number; changes: { change: string; notes: number[] }[]; capUsd: number; costUsd: number; overCap: boolean; calls: number; callsAdded: number; approvedWords: string; agentName: string | null; madeAt: string; versions: { id: number; n: number; itemId: number; label: string; width: number; height: number; costUsd: number }[] };

export const who = (person: number) => (WORKING_GROUPS.handles[person] ? `@${WORKING_GROUPS.handles[person]}` : `person ${person}`);
const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const BOARD = { scene: 'Scene', study: 'Study' } as const;
const ITEM = { shot: 'Shot', design: 'Design' } as const;
const modelName = (id: unknown) => {
  const m = WORKING_GROUPS.models.find((x) => x.id === id);
  return m ? `${m.name} (${m.maker}, closed model)` : String(id ?? '');
};

/** The route this page is: /groups, /groups/<group>, /groups/<group>/item/<id>, /groups/<group>/run/<id>. */
function parse(path: string) {
  const m = path.match(/^\/groups(?:\/([a-z0-9][a-z0-9-]{1,39})(?:\/(item|run)\/(\d{1,12}))?)?\/?$/);
  if (!m) return null;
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

async function send(url: string, method: string, payload?: unknown): Promise<{ ok: boolean; body: Record<string, unknown> }> {
  const r = await authFetch(url, { method, headers: payload ? { 'Content-Type': 'application/json' } : undefined, body: payload ? JSON.stringify(payload) : undefined }).catch(() => null);
  if (!r) return { ok: false, body: { error: 'No connection.' } };
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, body };
}

/** A Version's picture, fetched with the member's sign-in (the image route is members-only). */
export function VersionPicture({ id, width, height, alt }: { id: number; width: number | null; height: number | null; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url: string | null = null, alive = true;
    void (async () => {
      const r = await authFetch(`/api/groups/image/${id}`).catch(() => null);
      if (!alive) return;
      if (!r?.ok) return setFailed(true);
      url = URL.createObjectURL(await r.blob());
      if (alive) setSrc(url);
    })();
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  const ratio = width && height ? `${width} / ${height}` : '4 / 3';
  return (
    <div className="gr-pic" style={{ aspectRatio: ratio }}>
      {src ? <img src={src} alt={alt} /> : <div className="gr-pic-none" style={{ aspectRatio: ratio }}>{failed ? 'Picture not found' : 'Loading…'}</div>}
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
  return <GroupPage group={route.group} fallback={fallback} />;
}

function Private() {
  return <p className="gr-private">Private: only this group sees these pages. Nothing here is published. A Review link shows one Scene, Study or Run to anyone who has it, until the lead revokes it.</p>;
}

function GroupList({ fallback }: { fallback: ReactNode }) {
  const g = useGet<{ groups: { key: string; name: string; role: string }[]; discordRegister?: boolean }>('/api/groups', true);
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
      {g.data.discordRegister && <RegisterDiscord />}
    </main>
  );
}

/** The owner's button to add the working groups' commands to the Snowmoon Discord server (only while the switch is on). */
function RegisterDiscord() {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <section className="gr-section" aria-label="Discord">
      <h2>Discord</h2>
      <p className="gr-note">Adds /note, /notes, /show, /link, /unlink and “Add as note” to the Snowmoon server, beside /xpost.</p>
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
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><span>{d.group.name}</span></nav>
      <h1>{d.group.name}</h1>
      <p className="gr-note gr-muted">Lead {who(d.group.lead)} · members {d.group.members.map(who).join(', ')} · you are the {d.role}</p>
      <Private />
      {[['Scenes', scenes, 'scene'], ['Studies', studies, 'study']].map(([title, list, kind]) => (
        <section className="gr-section" key={kind as string} aria-labelledby={`h-${kind}`}>
          <h2 id={`h-${kind}`}>{title as string}</h2>
          {(list as Board[]).length === 0 && <p className="gr-note gr-muted">None yet.</p>}
          {(list as Board[]).map((b) => <BoardView key={b.id} group={group} board={b} lead={lead} links={d.reviewLinks.filter((l) => l.boardId === b.id)} onChange={g.reload} />)}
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
                {lead && <ReviewLinkButton group={group} kind="run" id={r.id} links={d.reviewLinks.filter((l) => l.runId === r.id)} onChange={g.reload} />}
              </li>
            ))}
          </ul>
        )}
      </section>
      <Uploads group={group} data={d} onChange={g.reload} />
    </main>
  );
}

function BoardView({ group, board, lead, links, onChange }: { group: string; board: Board; lead: boolean; links: ReviewLink[]; onChange: () => void }) {
  return (
    <div className="gr-board">
      <div className="gr-board-head">
        <h3>{board.title} <span className="gr-tag">{BOARD[board.kind]}</span></h3>
        {lead && <ReviewLinkButton group={group} kind="board" id={board.id} links={links} onChange={onChange} />}
      </div>
      {board.items.length === 0 && <p className="gr-note gr-muted">No {board.kind === 'scene' ? 'Shots' : 'Designs'} yet.</p>}
      <div className="gr-grid">
        {board.items.map((i) => (
          <Link key={i.id} className="gr-card" href={`/groups/${group}/item/${i.id}`}>
            {i.shown ? <VersionPicture id={i.shown.id} width={i.shown.width} height={i.shown.height} alt={`${i.label}, Version ${i.shown.n}`} /> : <div className="gr-pic gr-pic-none" style={{ aspectRatio: '4 / 3' }}>No Version yet</div>}
            <span className="gr-card-label">{i.label}</span>
            <span className="gr-card-meta">
              {i.shown && <span>v{i.shown.n}</span>}
              {i.picked && <span className="gr-tag" data-kind="pick">Picked</span>}
              {i.marked && <span className="gr-tag" data-kind="earlier">Made with an earlier pick</span>}
              {i.openNotes > 0 && <span>{i.openNotes} open note{i.openNotes === 1 ? '' : 's'}</span>}
            </span>
          </Link>
        ))}
      </div>
      {lead && <NewItem group={group} board={board} onDone={onChange} />}
    </div>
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

function Uploads({ group, data, onChange }: { group: string; data: GroupData; onChange: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [credit, setCredit] = useState('');
  const [madeHow, setMadeHow] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lead = data.role === 'lead';
  return (
    <section className="gr-section" aria-labelledby="h-uploads">
      <h2 id="h-uploads">Uploads</h2>
      <p className="gr-note">A picture from outside the site (a drawing, another tool’s picture) is an Upload. A picture one of the group’s models makes in a Run is a Version.</p>
      {!data.uploads.open ? <p className="gr-private">{data.uploads.why}</p> : (
        <form className="gr-form" onSubmit={async (e) => {
          e.preventDefault();
          if (!file) return;
          const f = new FormData();
          f.set('file', file); f.set('credit', credit); f.set('made_how', madeHow); f.set('agreement', data.uploads.agreement);
          const r = await authFetch(`/api/groups/${group}/uploads`, { method: 'POST', body: f }).catch(() => null);
          const b = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
          if (!r?.ok) return setErr(b?.error ?? 'Not uploaded.');
          setFile(null); setCredit(''); setMadeHow(''); setAgreed(false); setErr(null); onChange();
        }}>
          <label className="gr-field">Picture (PNG, JPEG or WebP, at most 8 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <GroupTextField id="up-credit" label="Who made it" value={credit} onChange={setCredit} maxLength={200} credit />
          <GroupTextField id="up-how" label="How it was made" value={madeHow} onChange={setMadeHow} maxLength={200} credit />
          <blockquote className="gr-agreement">{data.uploads.agreement}</blockquote>
          <label className="gr-check"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I agree.</label>
          {err && <p className="gr-error" role="alert">{err}</p>}
          <div><button className="gr-btn" data-strong="true" disabled={!file || !agreed || !credit.trim() || !madeHow.trim()}>Upload</button></div>
        </form>
      )}
      {data.uploadList.length > 0 && (
        <ul className="gr-list">
          {data.uploadList.map((u) => (
            <li key={u.id}>
              <span>Upload {u.id}: {u.credit} ({u.madeHow}), by {who(u.uploadedBy)}</span>
              {u.status === 'live' ? (u.url && <a href={u.url} target="_blank" rel="noreferrer">Open</a>) : <span className="gr-tag">Blocked</span>}
              {lead && u.status === 'live' && <BlockUpload group={group} id={u.id} onDone={onChange} />}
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
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data) return g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this ({g.status}).</p></main>;
  const d = g.data;
  const kind = ITEM[d.item.kind as 'shot' | 'design'] ?? 'Item';
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are">
        <Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${group}`}>{WORKING_GROUPS.groups.find((x) => x.key === group)?.name ?? group}</Link>
        <span aria-hidden="true">›</span><span>{d.item.boardTitle}</span>
      </nav>
      <p className="gr-kicker">{kind} · {BOARD[d.item.boardKind as 'scene' | 'study']} “{d.item.boardTitle}”</p>
      <h1>{d.item.label}</h1>
      <Private />
      {d.versions.length === 0 && <p className="gr-note gr-muted">No Version yet. Versions come from a Run.</p>}
      <div className="gr-versions">
        {d.versions.map((v) => <VersionView key={v.id} group={group} v={v} label={d.item.label} picked={d.pick === v.id} lead={d.lead} me={d.me} onChange={g.reload} />)}
      </div>
    </main>
  );
}

function VersionView({ group, v, label, picked, lead, me, onChange }: { group: string; v: Version; label: string; picked: boolean; lead: boolean; me: number; onChange: () => void }) {
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'note' | 'change' | 'question'>('change');
  const [err, setErr] = useState<string | null>(null);
  const made = v.source === 'model' ? `made by ${v.agentName ?? 'an agent'} with ${modelName(v.recipe.model)}` : `drawn in code${v.agentName ? ` by ${v.agentName}` : ''}`;
  return (
    <article className="gr-version" data-picked={picked} aria-labelledby={`v-${v.id}`}>
      <VersionPicture id={v.id} width={v.width} height={v.height} alt={`${label}, Version ${v.n}`} />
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
                    {r.upload && <>{r.upload.status === 'live' && r.upload.url ? <a href={r.upload.url} target="_blank" rel="noreferrer">Upload {r.upload.id}</a> : `Upload ${r.upload.id} (blocked)`}, {r.upload.credit}: </>}
                    {r.sheetVersion && <>Published sheet: </>}
                    {r.what}
                  </li>
                ))}
              </ol>
            </>
          )}
        </details>
        <section aria-label={`Notes on Version ${v.n}`}>
          {v.notes.length > 0 && (
            <ul className="gr-notes">
              {v.notes.map((n) => (
                <li key={n.id}>
                  <p>{n.body}</p>
                  <span className="gr-note-by">
                    {who(n.person)} · {n.kind}{n.via === 'discord' && <> · from Discord</>}{n.answeredBy ? <> · answered in v{n.answeredBy}</> : <> · open</>}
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
