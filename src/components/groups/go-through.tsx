'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { COMPARE_WORDS, GO_WORDS, THREAD_WORDS } from '~/lib/groups/review-words';
import { GroupTextField } from './group-text-field';
import { send, useGet, VersionPicture, who } from './groups-app';

/**
 * "Go through" (Nate, 2026-12-09: Review mode, named so on screen) and Compare: step 2 of
 * docs/proposals/working-groups-group-page-and-discord.md. One picture at a time, full width, with the Version before it
 * one tap away and the asks it answers above it; under it: Looks right, Ask for a change, Question, Skip. Swipe on a
 * phone, arrow keys on a computer. Each picture seen counts as a look ("last looked", only yours). At the end: how many
 * you looked at and how many asks and questions you left. A "Looks right" is never counted, there or anywhere.
 */
type Pic = { id: number; n: number; width: number; height: number };
type GoItem = { itemId: number; item: string; board: string; boardKind: string; version: Pic; before: Pic | null; answers: { noteId: number; person: number; body: string }[] };
type GoData = { title: string; kind: 'new' | 'board' | 'run'; items: GoItem[] };

export function GoThroughPage({ group, set, fallback, crumbs }: { group: string; set: string; fallback: ReactNode; crumbs: ReactNode }) {
  const g = useGet<GoData>(`/api/groups/${group}/go-through/${set}`, true);
  const [at, setAt] = useState(0);
  const [before, setBefore] = useState(false);
  const [box, setBox] = useState<'change' | 'question' | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [tally, setTally] = useState({ asks: 0, questions: 0 });
  const looked = useRef(new Set<number>());
  const items = g.data?.items ?? [];
  const done = items.length > 0 && at >= items.length;
  const cur = items[Math.min(at, items.length - 1)];
  const go = useCallback((d: number) => { setAt((a) => Math.max(0, Math.min(items.length, a + d))); setBefore(false); setBox(null); setText(''); setErr(null); }, [items.length]);
  // A look, once per Shot or Design seen here.
  useEffect(() => {
    if (!cur || done || looked.current.has(cur.itemId)) return;
    looked.current.add(cur.itemId);
    void send(`/api/groups/${group}/seen`, 'POST', { item: cur.itemId });
  }, [cur, done, group]);
  // Arrow keys (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('textarea, input, select')) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);
  const touch = useRef<number | null>(null);
  if (g.status === null) return <div className="gr" aria-busy="true" />;
  if (!g.data) return g.status === 404 ? <>{fallback}</> : <main className="gr"><p className="gr-error">Couldn’t load this ({g.status}).</p></main>;
  const title = g.data.kind === 'new' ? GO_WORDS.setNew : g.data.title;
  const note = async (kind: string, body: string) => {
    const r = await send(`/api/groups/${group}/notes`, 'POST', { version: cur.version.id, body, kind });
    if (!r.ok) { setErr(String(r.body.error ?? 'Not sent.')); return false; }
    return true;
  };
  return (
    <main className="gr gr-go">
      {crumbs}
      <p className="gr-kicker">{GO_WORDS.title}</p>
      <h1>{title}</h1>
      {items.length === 0 && <p className="gr-note gr-muted">{GO_WORDS.empty}</p>}
      {done && (
        <section className="gr-section" aria-labelledby="h-done">
          <h2 id="h-done">{GO_WORDS.done}</h2>
          <p className="gr-note">{GO_WORDS.summary(looked.current.size, tally.asks, tally.questions)}</p>
          <div className="gr-row"><Link className="gr-btn" data-strong="true" href={`/groups/${group}`}>{GO_WORDS.back}</Link><button className="gr-btn" onClick={() => go(-1)}>{GO_WORDS.previous}</button></div>
        </section>
      )}
      {cur && !done && (
        <article className="gr-go-item" aria-labelledby="h-go">
          <p className="gr-note gr-muted" aria-live="polite">{GO_WORDS.of(at + 1, items.length)} · {GO_WORDS.hint}</p>
          <h2 id="h-go"><Link href={`/groups/${group}/item/${cur.itemId}`}>{GO_WORDS.versionLine(cur.item, cur.version.n)}</Link></h2>
          {cur.answers.map((a) => <p key={a.noteId} className="gr-note">{GO_WORDS.answers(who(a.person), a.body.length > 160 ? `${a.body.slice(0, 159)}…` : a.body)}</p>)}
          <div className="gr-go-pic" onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
            onTouchEnd={(e) => { const x = e.changedTouches[0]?.clientX; if (touch.current !== null && x !== undefined && Math.abs(x - touch.current) > 60) go(x < touch.current ? 1 : -1); touch.current = null; }}>
            {before && cur.before
              ? <VersionPicture key={`b-${cur.before.id}`} id={cur.before.id} width={cur.before.width} height={cur.before.height} alt={`${cur.item}, Version ${cur.before.n}`} size="full" />
              : <VersionPicture key={`v-${cur.version.id}`} id={cur.version.id} width={cur.version.width} height={cur.version.height} alt={`${cur.item}, Version ${cur.version.n}`} size="full" />}
          </div>
          {cur.before && (
            <div className="gr-row">
              <button className="gr-btn" aria-pressed={before} onClick={() => setBefore((b) => !b)}>{before ? GO_WORDS.showingBefore(cur.before.n) : GO_WORDS.before(cur.before.n)}</button>
            </div>
          )}
          <div className="gr-row gr-go-actions">
            <button className="gr-btn" onClick={async () => { if (await note('keep', THREAD_WORDS.looksRightBody)) go(1); }}>{GO_WORDS.looksRight}</button>
            <button className="gr-btn" aria-pressed={box === 'change'} onClick={() => setBox(box === 'change' ? null : 'change')}>{GO_WORDS.askForChange}</button>
            <button className="gr-btn" aria-pressed={box === 'question'} onClick={() => setBox(box === 'question' ? null : 'question')}>{GO_WORDS.question}</button>
            <button className="gr-btn" onClick={() => go(1)}>{GO_WORDS.skip}</button>
            {at > 0 && <button className="gr-btn" onClick={() => go(-1)}>{GO_WORDS.previous}</button>}
          </div>
          {box && (
            <form className="gr-form" onSubmit={async (e) => {
              e.preventDefault();
              if (!(await note(box, text))) return;
              setTally((t) => (box === 'change' ? { ...t, asks: t.asks + 1 } : { ...t, questions: t.questions + 1 }));
              go(1);
            }}>
              <GroupTextField id="go-text" label={box === 'change' ? GO_WORDS.askLabel : GO_WORDS.questionLabel} value={text} onChange={setText} maxLength={2000} rows={3} />
              <div className="gr-row"><button className="gr-btn" data-strong="true" disabled={!text.trim()}>{GO_WORDS.send}</button><button type="button" className="gr-btn" onClick={() => setBox(null)}>{GO_WORDS.cancel}</button></div>
            </form>
          )}
          {err && <p className="gr-error" role="alert">{err}</p>}
        </article>
      )}
    </main>
  );
}

/** Any two Versions of a Shot or Design: side by side on a wide screen; on a phone, one at a time, a tap to switch. */
export function Compare({ label, versions, first }: { label: string; versions: Pic[]; first: number | null }) {
  const byN = [...versions].sort((a, b) => b.n - a.n);
  const start = byN.find((v) => v.id === first) ?? byN[0];
  const [a, setA] = useState<number>(start?.id ?? 0);
  const [b, setB] = useState<number>((byN.find((v) => v.id !== start?.id) ?? byN[0])?.id ?? 0);
  const [showB, setShowB] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 720px)');
    const on = () => setWide(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  if (byN.length < 2) return null;
  const va = byN.find((v) => v.id === a)!, vb = byN.find((v) => v.id === b)!;
  const pick = (which: 'a' | 'b') => (
    <label className="gr-field">{which === 'a' ? COMPARE_WORDS.first : COMPARE_WORDS.second}{' '}
      <select className="gr-select" value={which === 'a' ? a : b} onChange={(e) => { (which === 'a' ? setA : setB)(Number(e.target.value)); setShowB(false); }}>
        {byN.map((v) => <option key={v.id} value={v.id}>{COMPARE_WORDS.version(v.n)}</option>)}
      </select>
    </label>
  );
  const pic = (v: Pic) => <figure className="gr-compare-pic"><VersionPicture key={v.id} id={v.id} width={v.width} height={v.height} alt={`${label}, Version ${v.n}`} size="full" /><figcaption>{COMPARE_WORDS.version(v.n)}</figcaption></figure>;
  return (
    <details className="gr-older gr-compare">
      <summary className="gr-btn">{COMPARE_WORDS.heading}</summary>
      <div className="gr-row">{pick('a')}{pick('b')}</div>
      {a === b ? <p className="gr-note gr-muted">{COMPARE_WORDS.same}</p> : wide ? (
        <div className="gr-compare-side">{pic(va)}{pic(vb)}</div>
      ) : (
        <>
          {pic(showB ? vb : va)}
          <div className="gr-row"><button className="gr-btn" aria-pressed={showB} onClick={() => setShowB((s) => !s)}>{COMPARE_WORDS.show(showB ? va.n : vb.n)}</button></div>
        </>
      )}
    </details>
  );
}
