'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { authFetch } from '~/lib/client-auth';
import { WORKING_GROUPS } from '~/lib/config';
import { CLOSE_MATCH, KIND_LABEL, MAX_REFS, normalizeRecipe, recipeMissing, UPLOAD_KINDS, type RecipeRef, type UploadKind, type UploadRecipe } from '~/lib/groups/upload-recipe';
import { GroupTextField } from './group-text-field';

/**
 * The upload screens (Nate, 2026-12-06): a new Upload with its recipe, and one Upload's page, where its uploader or the
 * group's lead edits the recipe until a published work uses the picture. A recipe can be saved unfinished; it then shows
 * "Recipe incomplete" wherever the Upload shows. Drawn in a member's browser, like every /groups page.
 */
type Pictures = { versions: { id: number; label: string }[]; uploads: { id: number; label: string }[] };
type GroupInfo = { group: { name: string }; role: 'lead' | 'member'; uploads: { open: boolean; why?: string; agreement: string }; pictures: Pictures };
type UploadInfo = {
  id: number; credit: string; madeHow: string; status: string; uploadedBy: number; width: number; height: number; url: string | null;
  recipe: UploadRecipe; recipeComplete: boolean; missing: string[]; editedAt: string | null; editedBy: number | null; frozen: boolean; edits: number; canEdit: boolean;
};

const who = (person: number) => (WORKING_GROUPS.handles[person] ? `@${WORKING_GROUPS.handles[person]}` : `person ${person}`);
const groupName = (key: string) => WORKING_GROUPS.groups.find((g) => g.key === key)?.name ?? key;

function useJson<T>(url: string) {
  const [state, setState] = useState<{ data: T | null; status: number | null }>({ data: null, status: null });
  const load = useCallback(async () => {
    const r = await authFetch(url).catch(() => null);
    setState({ data: r?.ok ? ((await r.json()) as T) : null, status: r ? r.status : 0 });
  }, [url]);
  useEffect(() => { void load(); }, [load]);
  return { ...state, reload: load };
}

export function IncompleteTag({ complete }: { complete: boolean }) {
  return complete ? null : <span className="gr-tag" data-kind="over">Recipe incomplete</span>;
}

/** The recipe's fields, for a new Upload or an edit. What it still lacks is listed under it; it can be saved unfinished. */
export function RecipeForm({ id, value, onChange, pictures, self }: { id: string; value: UploadRecipe; onChange: (r: UploadRecipe) => void; pictures: Pictures; self?: number }) {
  const set = (patch: Partial<UploadRecipe>) => onChange({ ...value, ...patch });
  const text = (k: keyof UploadRecipe, label: string, max: number, rows?: number) => (
    <GroupTextField id={`${id}-${k}`} label={label} value={String(value[k] ?? '')} onChange={(v) => set({ [k]: v } as Partial<UploadRecipe>)} maxLength={max} rows={rows} recipe />
  );
  const refs = value.references ?? [];
  const missing = recipeMissing(normalizeRecipe(value));
  const kind = value.kind;
  return (
    <div className="gr-recipe-form">
      <GroupTextField id={`${id}-made_by`} label="Who made it" value={value.made_by} onChange={(v) => set({ made_by: v })} maxLength={200} credit />
      <fieldset className="gr-fieldset">
        <legend>What kind of picture</legend>
        {UPLOAD_KINDS.map((k) => (
          <label key={k} className="gr-check"><input type="radio" name={`${id}-kind`} checked={kind === k} onChange={() => set({ kind: k as UploadKind })} /> {KIND_LABEL[k]}</label>
        ))}
      </fieldset>
      {kind === 'ai' && (
        <>
          {text('tool', 'The tool or model', 200)}
          {text('tool_version', 'Its exact version', 200)}
          {text('prompt', 'The exact prompt, word for word', 8000, 4)}
          {text('settings', 'Every setting (one per line: size, quality, style and so on)', 4000, 3)}
          {value.rerun !== CLOSE_MATCH && text('seed', 'The seed', 40)}
          <label className="gr-check"><input type="checkbox" checked={value.rerun === CLOSE_MATCH} onChange={(e) => set(e.target.checked ? { rerun: CLOSE_MATCH, seed: '' } : { rerun: undefined })} /> This tool takes no seed</label>
          {value.rerun === CLOSE_MATCH && <p className="gr-line">The recipe says: a re-run gives a close match, not the same picture.</p>}
        </>
      )}
      {kind === 'code' && (
        <>
          {text('script', 'The script', 500)}
          {text('commit', 'Its commit or version', 200)}
          {text('inputs', 'Its inputs (the parameters and any files it read)', 4000, 3)}
        </>
      )}
      {kind === 'hand' && text('made_with', 'What it was made with', 500)}
      {(kind === 'ai' || kind === 'hand') && (
        <fieldset className="gr-fieldset">
          <legend>Reference pictures, in order</legend>
          {refs.length === 0 && <p className="gr-line">None. Add the group’s Uploads and Versions it used, Picture 1 first.</p>}
          <ol className="gr-refs">
            {refs.map((r, i) => (
              <li key={`${r.kind}-${r.id}`} className="gr-ref-row">
                <span>{labelOf(pictures, r)}</span>
                <GroupTextField id={`${id}-ref-${i}`} label="What it was for" value={r.what} onChange={(v) => set({ references: refs.map((x, j) => (j === i ? { ...x, what: v } : x)) })} maxLength={300} recipe />
                <span className="gr-row">
                  <button type="button" className="gr-link-btn" disabled={i === 0} onClick={() => set({ references: move(refs, i, -1) })}>Up</button>
                  <button type="button" className="gr-link-btn" disabled={i === refs.length - 1} onClick={() => set({ references: move(refs, i, 1) })}>Down</button>
                  <button type="button" className="gr-link-btn" onClick={() => set({ references: refs.filter((_, j) => j !== i) })}>Remove</button>
                </span>
              </li>
            ))}
          </ol>
          {refs.length < MAX_REFS && <AddReference pictures={pictures} taken={refs} self={self} onAdd={(r) => set({ references: [...refs, r] })} id={`${id}-add`} />}
        </fieldset>
      )}
      {text('anything_else', kind === 'photo' || kind === 'other' ? 'What is needed to recreate it (what, where, with what)' : 'Anything else needed to recreate it', 4000, 3)}
      {missing.length > 0 ? (
        <p className="gr-private" role="status">Recipe incomplete. Still needed: {missing.join('; ')}. You can save it unfinished and finish it later.</p>
      ) : <p className="gr-line" role="status">Recipe complete.</p>}
    </div>
  );
}

const move = (refs: RecipeRef[], i: number, d: number) => { const a = [...refs]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; };
function labelOf(p: Pictures, r: RecipeRef) {
  return (r.kind === 'upload' ? p.uploads : p.versions).find((x) => x.id === r.id)?.label ?? `${r.kind === 'upload' ? 'Upload' : 'Version'} ${r.id}`;
}

function AddReference({ id, pictures, taken, self, onAdd }: { id: string; pictures: Pictures; taken: RecipeRef[]; self?: number; onAdd: (r: RecipeRef) => void }) {
  const [pick, setPick] = useState('');
  const free = (kind: 'upload' | 'version', x: { id: number }) => !taken.some((t) => t.kind === kind && t.id === x.id) && !(kind === 'upload' && x.id === self);
  const ups = pictures.uploads.filter((x) => free('upload', x)), vs = pictures.versions.filter((x) => free('version', x));
  if (!ups.length && !vs.length) return <p className="gr-line">No other pictures in the group yet.</p>;
  return (
    <div className="gr-row">
      <label className="gr-field" htmlFor={id}>Add a picture
        <select id={id} className="gr-select" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choose…</option>
          {ups.length > 0 && <optgroup label="Uploads">{ups.map((x) => <option key={`u${x.id}`} value={`upload:${x.id}`}>{x.label}</option>)}</optgroup>}
          {vs.length > 0 && <optgroup label="Versions">{vs.map((x) => <option key={`v${x.id}`} value={`version:${x.id}`}>{x.label}</option>)}</optgroup>}
        </select>
      </label>
      <button type="button" className="gr-btn" disabled={!pick} onClick={() => { const [k, n] = pick.split(':'); onAdd({ kind: k as 'upload' | 'version', id: Number(n), what: '' }); setPick(''); }}>Add</button>
    </div>
  );
}

const EMPTY: UploadRecipe = { v: 1, made_by: '', kind: null };

/** /groups/<group>/upload: a new Upload, with the publishing agreement and its recipe (finished or not). */
export function UploadNewPage({ group, fallback }: { group: string; fallback: ReactNode }) {
  const g = useJson<GroupInfo>(`/api/groups/${group}`);
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [recipe, setRecipe] = useState<UploadRecipe>(EMPTY);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data) return g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this group ({g.status}).</p></main>;
  const d = g.data;
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${group}`}>{groupName(group)}</Link><span aria-hidden="true">›</span><span>Upload</span></nav>
      <h1>Upload a picture</h1>
      <p className="gr-note">A picture from outside the site is an Upload. Give its recipe: enough for someone to closely recreate it.</p>
      {!d.uploads.open ? <p className="gr-private">{d.uploads.why}</p> : (
        <form className="gr-form" onSubmit={async (e) => {
          e.preventDefault();
          if (!file) return;
          setBusy(true);
          const f = new FormData();
          f.set('file', file); f.set('agreement', d.uploads.agreement); f.set('recipe', JSON.stringify(recipe));
          const r = await authFetch(`/api/groups/${group}/uploads`, { method: 'POST', body: f }).catch(() => null);
          const b = (await r?.json().catch(() => ({}))) as { error?: string; upload?: number } | undefined;
          setBusy(false);
          if (!r?.ok || !b?.upload) return setErr(b?.error ?? 'Not uploaded.');
          router.push(`/groups/${group}/upload/${b.upload}`);
        }}>
          <label className="gr-field">The picture (PNG, JPEG or WebP, at most 8 MB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <RecipeForm id="new" value={recipe} onChange={setRecipe} pictures={d.pictures} />
          <blockquote className="gr-agreement">{d.uploads.agreement}</blockquote>
          <label className="gr-check"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I agree.</label>
          {err && <p className="gr-error" role="alert">{err}</p>}
          <div><button className="gr-btn" data-strong="true" disabled={busy || !file || !agreed || !recipe.made_by.trim()}>Upload</button></div>
        </form>
      )}
    </main>
  );
}

/** /groups/<group>/upload/<id>: one Upload, its recipe, and (for its uploader or the lead, until frozen) the recipe's edit. */
export function UploadPage({ group, id, fallback }: { group: string; id: number; fallback: ReactNode }) {
  const u = useJson<UploadInfo>(`/api/groups/${group}/uploads/${id}`);
  const g = useJson<GroupInfo>(`/api/groups/${group}`);
  const [draft, setDraft] = useState<UploadRecipe | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (u.status === null || g.status === null) return <div className="gr" aria-busy="true" />;
  if (!u.data || !g.data) return u.status === 404 || g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this Upload ({u.status}).</p></main>;
  const x = u.data, r = x.recipe;
  return (
    <main className="gr">
      <nav className="gr-crumbs" aria-label="Where you are"><Link href="/groups">Groups</Link><span aria-hidden="true">›</span><Link href={`/groups/${group}`}>{groupName(group)}</Link><span aria-hidden="true">›</span><span>Upload {x.id}</span></nav>
      <div className="gr-row"><h1>Upload {x.id}</h1><IncompleteTag complete={x.recipeComplete} />{x.frozen && <span className="gr-tag">Frozen</span>}{x.status !== 'live' && <span className="gr-tag">Blocked</span>}</div>
      <p className="gr-note">Made by {x.credit} · {x.madeHow} · uploaded by {who(x.uploadedBy)}{x.editedBy ? ` · recipe last edited by ${who(x.editedBy)}` : ''} · {x.edits} edit{x.edits === 1 ? '' : 's'} kept</p>
      {x.url && (
        <div className="gr-pic" style={{ aspectRatio: `${x.width} / ${x.height}`, maxWidth: 720 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={x.url} alt={`Upload ${x.id}, made by ${x.credit}`} referrerPolicy="no-referrer" />
        </div>
      )}
      {!draft ? (
        <section className="gr-section" aria-labelledby="h-recipe">
          <h2 id="h-recipe">Recipe</h2>
          <dl className="gr-dl">
            <dt>Who made it</dt><dd>{r.made_by || '—'}</dd>
            <dt>What kind</dt><dd>{r.kind ? KIND_LABEL[r.kind] : '—'}</dd>
            {r.kind === 'ai' && <><dt>Tool or model</dt><dd>{r.tool || '—'}</dd><dt>Exact version</dt><dd>{r.tool_version || '—'}</dd><dt>Prompt</dt><dd>{r.prompt || '—'}</dd><dt>Settings</dt><dd>{r.settings || '—'}</dd><dt>Seed</dt><dd>{r.rerun === CLOSE_MATCH ? 'None: a re-run gives a close match, not the same picture.' : r.seed || '—'}</dd></>}
            {r.kind === 'code' && <><dt>Script</dt><dd>{r.script || '—'}</dd><dt>Commit or version</dt><dd>{r.commit || '—'}</dd><dt>Inputs</dt><dd>{r.inputs || '—'}</dd></>}
            {r.kind === 'hand' && <><dt>Made with</dt><dd>{r.made_with || '—'}</dd></>}
            {(r.references ?? []).length > 0 && <><dt>References</dt><dd><ol className="gr-refs">{r.references!.map((ref, i) => <li key={i}>{labelOf(g.data!.pictures, ref)}{ref.what ? `: ${ref.what}` : ''}</li>)}</ol></dd></>}
            {r.anything_else && <><dt>Anything else</dt><dd>{r.anything_else}</dd></>}
          </dl>
          {x.missing.length > 0 && <p className="gr-private">Recipe incomplete. Still needed: {x.missing.join('; ')}.</p>}
          {x.canEdit ? <div><button className="gr-btn" onClick={() => setDraft(r)}>Edit the recipe</button></div>
            : <p className="gr-line">{x.frozen ? 'Frozen: a published work uses this picture, so its recipe can’t change.' : x.status !== 'live' ? 'Blocked.' : 'Only its uploader or the group lead can edit this recipe.'}</p>}
        </section>
      ) : (
        <form className="gr-form" onSubmit={async (e) => {
          e.preventDefault();
          const res = await authFetch(`/api/groups/${group}/uploads/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipe: draft }) }).catch(() => null);
          const b = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
          if (!res?.ok) return setErr(b?.error ?? 'Not saved.');
          setDraft(null); setErr(null); void u.reload(); void g.reload();
        }}>
          <h2>Edit the recipe</h2>
          <RecipeForm id="edit" value={draft} onChange={setDraft} pictures={g.data.pictures} self={x.id} />
          {err && <p className="gr-error" role="alert">{err}</p>}
          <div className="gr-row"><button className="gr-btn" data-strong="true" disabled={!draft.made_by.trim()}>Save</button><button type="button" className="gr-link-btn" onClick={() => { setDraft(null); setErr(null); }}>Cancel</button></div>
        </form>
      )}
    </main>
  );
}
