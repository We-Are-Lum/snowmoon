'use client';
import { useEffect, useState } from 'react';
import { authFetch } from '~/lib/client-auth';
import { WORKING_GROUPS } from '~/lib/config';
import { GroupTextField } from './group-text-field';
import { send, who as whoIs } from './groups-app';
import { removalConfirm } from '~/lib/groups/card-removal';

/**
 * A Design's or a Study's written card (Nate, 2026-12-15), on the Design's page, at the top of a Study, and under the
 * picture in the picture viewer. A Design's card: where it comes from ("From the book" or "Builds on the book", with the
 * book's own words for each cited passage, or "Invented"), why it's plausible and how the story uses it; a Study's card:
 * its summary. Each part with its optional link and who wrote it; an agent's words are marked DRAFT.
 * - The quotes come from the site (the book's committed text, read by block id); nobody types them.
 * - Links open in a new tab, as written; the site never opens them itself (no preview, no icon).
 * - Notes on a card are about the card, apart from the picture's notes.
 * - The form starts from the newest Version; a part left as it was keeps its writer. What is typed stays on this device
 *   (this page's memory) until Save.
 * - Removing (its writer or the lead) deletes the Version's words, passages and links for everyone; its number, who wrote
 *   it and when stay.
 * Members only; nothing here is published.
 */
type Writer = { person: number | null; agent: { name: string | null; model: string; asked: string | null } | null };
type Part = { text: string | null; link: string | null; writtenIn: number; by: Writer; draft: boolean; removedWith: number | null };
type Passage = { cite: string; href: string; blocks: { id: string; text: string }[]; changed: boolean };
type CardNote = { id: number; person: number; body: string; kind: string; createdAt: string; answeredBy: number | null };
export type CardV = {
  id: number; n: number; basedOn: number | null; createdAt: string; by: Writer; draft: boolean; removed: { at: string; by: number | null } | null;
  origin: (Part & { kind: 'book' | 'builds' | 'invented' | null; label: string | null; passages: Passage[] }) | null;
  plausible: Part | null; story: Part | null; summary: Part | null; notes: CardNote[]; answers: { noteId: number; body: string }[];
};
export type CardTarget = { design: number } | { study: number };

const L = WORKING_GROUPS.cards;
const ORIGIN_WORDS = { book: 'From the book', builds: 'Builds on the book', invented: 'Invented' } as const;
const KIND_WORDS: Record<string, string> = { note: 'Note', change: 'Ask for a change', question: 'Question' };
const day = (t: string) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
/** A member by handle; "a former member" once their name was taken off (an account's deletion). */
const who = (person: number | null) => (person === null ? 'a former member' : whoIs(person));
const writer = (w: Writer) => (w.agent ? (w.agent.name ? `${w.agent.name}, agent of ${who(w.person)}` : `an agent of ${who(w.person)}`) : who(w.person));
const host = (link: string) => { try { return new URL(link).host; } catch { return link; } };

/** The newest Version not removed: the one a card shows. */
export const shownCard = (versions: CardV[]) => versions.find((v) => !v.removed) ?? null;

function Link_({ link }: { link: string }) {
  // Opened by the reader's browser only, in a new tab; never fetched by the site, and no referrer is sent.
  return <a className="gr-cardv-link" href={link} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer">Linked doc ({host(link)}) ↗</a>;
}

function PartView({ title, part, v }: { title: string; part: Part | null; v: CardV }) {
  if (!part) return null;
  const kept = part.writtenIn !== v.n;
  return (
    <div className="gr-cardv-part">
      <h4>{title}</h4>
      {part.text === null ? (
        <p className="gr-muted">{part.removedWith ? `Removed with card v${part.removedWith}.` : 'Not written yet.'}</p>
      ) : (
        <>
          <p className="gr-cardv-text">{part.text}</p>
          {part.link && <p className="gr-cardv-linkline"><Link_ link={part.link} /></p>}
          {/* A part kept from an earlier Version says whose words it is (an agent's are DRAFT); the Version's own are in its stamp. */}
          {kept && (
            <p className="gr-note-by">
              {kept ? <>Kept from card v{part.writtenIn} · </> : null}{writer(part.by)}{part.draft && <> · <span className="gr-tag" data-kind="draft">DRAFT</span></>}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function PassageView({ p }: { p: Passage }) {
  const [all, setAll] = useState(false);
  const long = p.blocks.reduce((n, b) => n + b.text.length, 0) > 320;
  return (
    <figure className="gr-quote">
      <blockquote data-clamped={long && !all}>
        {p.blocks.map((b) => <p key={b.id}>{b.text}</p>)}
      </blockquote>
      <figcaption>
        <a href={p.href}>{p.cite}</a> · the book’s words
        {long && <button type="button" className="gr-link-btn" onClick={() => setAll((x) => !x)} aria-expanded={all}>{all ? 'Show less' : 'Show all'}</button>}
        {p.changed && <span className="gr-tag" data-kind="over">The book’s text changed since this was cited</span>}
      </figcaption>
    </figure>
  );
}

/** One card Version: its parts, who wrote it, and (on the page and in the viewer) its notes and a note box. */
export function CardVersionView({ group, v, all, me, lead, onChange, notes = true, compact = false }: {
  group: string; v: CardV; all: CardV[]; me: number; lead: boolean; onChange: () => void; notes?: boolean; compact?: boolean;
}) {
  const total = all.length;
  const [err, setErr] = useState<string | null>(null);
  const remove = async () => {
    // Names every later Version that loses a part, and which (card-removal.ts), before anything is removed.
    if (!window.confirm(removalConfirm(all, v.n))) return;
    const r = await send(`/api/groups/${group}/cards/${v.id}`, 'DELETE');
    if (!r.ok) return setErr(String(r.body.error ?? 'Not removed.'));
    setErr(null); onChange();
  };
  return (
    <article className="gr-cardv" data-removed={!!v.removed} aria-label={`Card v${v.n}`}>
      <div className="gr-row">
        <h3 className="gr-cardv-title">Card v{v.n}{total > 1 ? <span className="gr-muted"> of {total}</span> : null}</h3>
        {v.draft && !v.removed && <span className="gr-tag" data-kind="draft">DRAFT</span>}
      </div>
      <p className="gr-stamp">
        Written by {writer(v.by)}, {day(v.createdAt)}{v.basedOn ? `, from card v${v.basedOn}` : ''}.
        {v.by.agent && <> Model, as the agent said: {v.by.agent.model}.{v.by.agent.asked ? <> Asked: “{v.by.agent.asked}”</> : null}</>}
      </p>
      {v.removed ? (
        <p className="gr-note gr-muted">Removed by {who(v.removed.by)}, {day(v.removed.at)}. Only its number, who wrote it and when are kept.</p>
      ) : (
        <>
          {v.origin && (
            <div className="gr-cardv-part">
              <h4>Where it comes from</h4>
              {v.origin.text === null && v.origin.kind === null ? (
                <p className="gr-muted">{v.origin.removedWith ? `Removed with card v${v.origin.removedWith}.` : 'Not written yet.'}</p>
              ) : (
                <>
                  <p className="gr-row gr-cardv-origin"><span className="gr-tag" data-kind={v.origin.kind ?? undefined}>{v.origin.label}</span>
                    {v.origin.kind === 'builds' && <span className="gr-muted">This edition extends the book here.</span>}
                    {v.origin.kind === 'invented' && <span className="gr-muted">Not in the book: this edition’s.</span>}</p>
                  {v.origin.passages.map((p) => <PassageView key={p.cite} p={p} />)}
                  {v.origin.writtenIn !== v.n && <p className="gr-note-by">{v.origin.writtenIn !== v.n ? <>Kept from card v{v.origin.writtenIn} · </> : null}{writer(v.origin.by)}{v.origin.draft && <> · <span className="gr-tag" data-kind="draft">DRAFT</span></>}</p>}
                </>
              )}
            </div>
          )}
          <PartView title="Why it’s plausible" part={v.plausible} v={v} />
          <PartView title="How the story uses it" part={v.story} v={v} />
          <PartView title="Summary" part={v.summary} v={v} />
        </>
      )}
      {v.answers.length > 0 && <div><p className="gr-note gr-muted">Answers these notes on the card:</p><ul className="gr-notes">{v.answers.map((a) => <li key={a.noteId}><p>{a.body}</p></li>)}</ul></div>}
      {!v.removed && (v.by.person === me || lead) && !compact && <div><button type="button" className="gr-link-btn" onClick={() => void remove()}>Remove card v{v.n}</button></div>}
      {err && <p className="gr-error" role="alert">{err}</p>}
      {notes && <CardNotes group={group} v={v} me={me} onChange={onChange} />}
    </article>
  );
}

/** The notes on one card Version, apart from the picture's, and a note box (Note by default). */
function CardNotes({ group, v, me, onChange }: { group: string; v: CardV; me: number; onChange: () => void }) {
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'note' | 'change' | 'question'>('note');
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  return (
    <section className="gr-cardv-notes" aria-label={`Notes on card v${v.n}`}>
      <h4>Notes on card v{v.n} <span className="gr-muted">(the card, not the picture)</span></h4>
      {v.notes.length === 0 && <p className="gr-note gr-muted">No notes on this card yet.</p>}
      {v.notes.length > 0 && (
        <ul className="gr-notes">
          {v.notes.map((x) => (
            <li key={x.id}>
              <p>{x.body}</p>
              <span className="gr-note-by">
                {who(x.person)} · {KIND_WORDS[x.kind] ?? x.kind}{x.kind === 'change' || x.kind === 'question' ? (x.answeredBy ? <> · answered in card v{x.answeredBy}</> : <> · open</>) : null}
                {x.person === me && <button type="button" className="gr-link-btn" onClick={async () => { await send(`/api/groups/${group}/notes/${x.id}`, 'DELETE'); onChange(); }}>Delete</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!v.removed && (
        <form className="gr-form" onSubmit={async (e) => {
          e.preventDefault();
          setStatus('Sending…');
          const r = await send(`/api/groups/${group}/cards/${v.id}/notes`, 'POST', { body: note, kind });
          setStatus(null);
          if (!r.ok) return setErr(String(r.body.error ?? 'Not sent.'));
          setNote(''); setKind('note'); setErr(null); setStatus(`Sent: your note is on card v${v.n}.`); onChange();
        }}>
          <div className="gr-row gr-viewer-kinds" role="radiogroup" aria-label="What kind of note on the card">
            {(['note', 'change', 'question'] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className="gr-viewer-chip" onClick={() => setKind(k)}>{KIND_WORDS[k]}</button>
            ))}
          </div>
          <GroupTextField id={`card-note-${v.id}`} label={`Your note on card v${v.n}`} value={note} onChange={setNote} maxLength={2000} rows={2} />
          <div><button className="gr-btn" disabled={!note.trim() || status === 'Sending…'}>Send note on the card</button></div>
          {status && <p className="gr-note" role="status">{status}</p>}
          {err && <p className="gr-error" role="alert">{err}</p>}
        </form>
      )}
    </section>
  );
}

/** Writing the card's next Version, starting from the one shown. */
export function CardForm({ group, target, start, next, onDone, onCancel }: { group: string; target: CardTarget; start: CardV | null; next: number; onDone: () => void; onCancel: () => void }) {
  const study = 'study' in target;
  const [origin, setOrigin] = useState<'book' | 'builds' | 'invented' | null>(start?.origin?.kind ?? null);
  const [passages, setPassages] = useState((start?.origin?.passages ?? []).map((p) => p.cite).join('\n'));
  const [plausible, setPlausible] = useState(start?.plausible?.text ?? '');
  const [plausibleLink, setPlausibleLink] = useState(start?.plausible?.text ? start.plausible.link ?? '' : '');
  const [story, setStory] = useState(start?.story?.text ?? '');
  const [storyLink, setStoryLink] = useState(start?.story?.text ? start.story.link ?? '' : '');
  const [summary, setSummary] = useState(start?.summary?.text ?? '');
  const [summaryLink, setSummaryLink] = useState(start?.summary?.text ? start.summary.link ?? '' : '');
  const [preview, setPreview] = useState<{ cite: string; blocks?: { id: string; text: string }[]; error?: string }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cites = passages.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);
  const cited = origin === 'book' || origin === 'builds';
  // The book's words for what is typed, as the site will show them (from the book's text, by block id).
  useEffect(() => {
    if (!cited || !cites.length) { setPreview([]); return; }
    let alive = true;
    const t = setTimeout(async () => {
      const out = await Promise.all(cites.slice(0, L.passages + 1).map(async (cite) => {
        const r = await authFetch(`/api/groups/${group}/passages?cite=${encodeURIComponent(cite)}`).catch(() => null);
        const b = r ? ((await r.json().catch(() => ({}))) as { cite?: string; blocks?: { id: string; text: string }[]; error?: string }) : { error: 'No connection.' };
        return { cite: b.cite ?? cite, blocks: b.blocks, error: b.error };
      }));
      if (alive) setPreview(out);
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [passages, origin]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setBusy(true);
    const payload = study
      ? { study: target.study, basedOn: start?.id ?? null, summary, summaryLink }
      : { design: (target as { design: number }).design, basedOn: start?.id ?? null, origin, passages: cited ? cites : [], plausible, plausibleLink, story, storyLink };
    const r = await send(`/api/groups/${group}/cards`, 'POST', payload);
    setBusy(false);
    if (!r.ok) return setErr(String(r.body.error ?? 'Not saved.'));
    setErr(null); onDone();
  };
  return (
    <form className="gr-form gr-card-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h3>Card v{next}: {study ? 'the Study’s summary' : 'this Design’s card'}</h3>
      <p className="gr-note gr-muted">{start ? `It starts from card v${start.n}; parts you leave as they are keep their writer. ` : ''}Short: long research goes in a linked doc. The site never opens links.</p>
      {study ? (
        <>
          <GroupTextField id="card-summary" label={`Summary (up to ${L.summary} characters)`} value={summary} onChange={setSummary} maxLength={L.summary} rows={4} />
          <GroupTextField id="card-summary-link" label="Link to its long doc (https, optional)" value={summaryLink} onChange={setSummaryLink} maxLength={L.link} />
        </>
      ) : (
        <>
          <fieldset className="gr-fieldset">
            <legend>Where it comes from</legend>
            {(['book', 'builds', 'invented'] as const).map((k) => (
              <label key={k} className="gr-check"><input type="radio" name="card-origin" checked={origin === k} onChange={() => setOrigin(k)} /> {ORIGIN_WORDS[k]}
                <span className="gr-muted"> {k === 'book' ? '(the book shows it; cite the passages)' : k === 'builds' ? '(the book has it, and this edition extends it; cite the passages)' : '(not in the book; no passages)'}</span></label>
            ))}
          </fieldset>
          {cited && (
            <>
              <GroupTextField id="card-passages" label={`Book passages: block ids, one per line (c4-b113, or c4-b110–b114 for up to ${L.rangeBlocks} in a row; at most ${L.passages})`} value={passages} onChange={setPassages} maxLength={400} rows={3} />
              {preview.map((p, i) => (
                <div key={`${p.cite}-${i}`} className="gr-quote-preview">
                  {p.error ? <p className="gr-error">{p.error}</p> : <figure className="gr-quote"><blockquote data-clamped="true">{p.blocks?.map((b) => <p key={b.id}>{b.text}</p>)}</blockquote><figcaption>{p.cite} · the book’s words, as the card will show them</figcaption></figure>}
                </div>
              ))}
            </>
          )}
          <GroupTextField id="card-plausible" label={`Why it’s plausible (up to ${L.plausible} characters)`} value={plausible} onChange={setPlausible} maxLength={L.plausible} rows={4} />
          <GroupTextField id="card-plausible-link" label="Link to a longer doc (https, optional)" value={plausibleLink} onChange={setPlausibleLink} maxLength={L.link} />
          <GroupTextField id="card-story" label={`How the story uses it (up to ${L.story} characters)`} value={story} onChange={setStory} maxLength={L.story} rows={4} />
          <GroupTextField id="card-story-link" label="Link to a longer doc (https, optional)" value={storyLink} onChange={setStoryLink} maxLength={L.link} />
        </>
      )}
      <p className="gr-note gr-muted">Don’t type the book’s words: {L.bookRun} words in a row from the book are refused. Cite the block instead.</p>
      {err && <p className="gr-error" role="alert">{err}</p>}
      <div className="gr-row">
        <button className="gr-btn" data-strong="true" disabled={busy || (study ? !summary.trim() : !origin)}>Save as card v{next}</button>
        <button type="button" className="gr-link-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

/**
 * A card as a whole: the Version shown (the newest not removed) with its notes, a way to write the next one, and the
 * others. `viewer`: under the picture in the picture viewer (writing and the other Versions are on the Design's page).
 */
export function CardPanel({ group, target, versions, me, lead, onChange, viewer = false, pageHref }: {
  group: string; target: CardTarget; versions: CardV[]; me: number; lead: boolean; onChange: () => void; viewer?: boolean; pageHref?: string;
}) {
  const [writing, setWriting] = useState(false);
  const shown = shownCard(versions);
  const others = versions.filter((v) => v.id !== shown?.id);
  const what = 'study' in target ? 'Study' : 'Design';
  return (
    <section className="gr-cardp" aria-label={`The ${what}’s card`} data-viewer={viewer}>
      <h2 className="gr-cardp-head">{'study' in target ? 'Study card' : 'Card'}</h2>
      {!shown && !writing && <p className="gr-note gr-muted">{versions.length ? 'Every Version of this card was removed.' : `No card yet: where it comes from, why it’s plausible, how the story uses it.`}</p>}
      {shown && !writing && <CardVersionView group={group} v={shown} all={versions} me={me} lead={lead} onChange={onChange} compact={viewer} />}
      {viewer ? (
        pageHref && <p className="gr-note"><a href={pageHref}>{shown ? 'Its other Versions, and writing a new one: on its page' : 'Write one on its page'}</a></p>
      ) : writing ? (
        <CardForm group={group} target={target} start={shown} next={(versions[0]?.n ?? 0) + 1} onDone={() => { setWriting(false); onChange(); }} onCancel={() => setWriting(false)} />
      ) : (
        <div><button type="button" className="gr-btn" onClick={() => setWriting(true)}>{shown ? `Write card v${(versions[0]?.n ?? 0) + 1}` : 'Write the card'}</button></div>
      )}
      {!viewer && others.length > 0 && (
        <details className="gr-older">
          <summary className="gr-btn">Other card Versions ({others.length})</summary>
          {others.map((v) => <CardVersionView key={v.id} group={group} v={v} all={versions} me={me} lead={lead} onChange={onChange} />)}
        </details>
      )}
    </section>
  );
}

/** A Study's card at the top of the Study, loaded from the members' route. */
export function StudyCard({ group, study, me, lead }: { group: string; study: number; me: number; lead: boolean }) {
  const [d, setD] = useState<{ versions: CardV[] } | null | 'failed'>(null);
  const load = async () => {
    const r = await authFetch(`/api/groups/${group}/cards?study=${study}`).catch(() => null);
    setD(r?.ok ? ((await r.json()) as { versions: CardV[] }) : 'failed');
  };
  useEffect(() => { void load(); }, [group, study]); // eslint-disable-line react-hooks/exhaustive-deps
  if (d === null) return <p className="gr-note gr-muted" aria-busy="true">Loading the Study card…</p>;
  if (d === 'failed') return <p className="gr-error">Couldn’t load the Study card.</p>;
  return <CardPanel group={group} target={{ study }} versions={d.versions} me={me} lead={lead} onChange={() => void load()} />;
}
