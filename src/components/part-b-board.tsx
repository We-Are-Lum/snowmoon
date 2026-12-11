'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { authFetch, useAuth } from '~/lib/client-auth';
import { sentenceAt, snapToWordEnd, stepCut, type Timeline } from '~/lib/voice/board';
import { addAt, placementAt, removeAt, swapPicks, type Placement } from '~/lib/voice/part-b';
import '../styles/part-b.css';

/**
 * Part B (Nate, 2026-12-10, DRAFT): set the library's pictures to a chosen take. Drag a picture onto the take (or, on a
 * phone, tap it and "Add at the playhead"), move and swap shots, set when each starts and ends, play it through, save.
 * Who may use it is the server's to say: its routes answer 404 to anyone it doesn't let in, and the page then shows the
 * site's usual not-found. Every line on screen is a DRAFT for Nate's reread.
 */
type Pic = { id: string; label: string; kind: 'him' | 'cutaway'; invented: boolean; url: string };
type Data = {
  speechId: string;
  take: { id: string; href: string; title: string; performer: string | null; voice: string | null; improvised: boolean; audio: string; sentences: { n: number; text: string }[]; timeline: Timeline };
  scenes: { id: string; title: string }[];
  scene: string;
  library: Pic[];
  board: { version: number; cuts: number[]; shots: Placement[] };
  entries: boolean;
  entered: { version: number; scene: string; at: string } | null;
  limits: { maxShots: number; minShot: number };
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const PX_PER_SECOND = 28;

export function PartBBoard({ fallback }: { fallback: React.ReactNode }) {
  const auth = useAuth();
  const [data, setData] = useState<Data | 'none' | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [cuts, setCuts] = useState<number[]>([]);
  const [shots, setShots] = useState<Placement[]>([]);
  const [current, setCurrent] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [entered, setEntered] = useState<Data['entered']>(null);
  const [now, setNow] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  const drag = useRef<number | null>(null);

  const load = useCallback(async (speech: string | null, scene: string | null) => {
    let s = speech;
    if (!s) {
      const r = await authFetch('/api/voice/part-b', { cache: 'no-store' }).catch(() => null);
      const j = r?.ok ? ((await r.json()) as { takes: { speechId: string }[] }) : null;
      s = j?.takes[0]?.speechId ?? null;
      if (!s) return setData('none');
    }
    const r = await authFetch(`/api/voice/part-b?speech=${encodeURIComponent(s)}${scene ? `&scene=${encodeURIComponent(scene)}` : ''}`, { cache: 'no-store' }).catch(() => null);
    if (!r?.ok) return setData('none');
    const d = (await r.json()) as Data;
    setData(d);
    setCuts(d.board.cuts);
    setShots(d.board.shots);
    setSaved(d.board.version);
    setEntered(d.entered);
    setCurrent(0);
    setDirty(false);
  }, []);
  useEffect(() => {
    if (auth.kind === 'signed-in') void load(new URLSearchParams(window.location.search).get('speech'), null);
    else if (auth.kind === 'signed-out') setData('none');
  }, [auth.kind, load]);

  // The library's private pictures come with the sign-in (an <img> can't send it): fetched once, shown from blobs.
  useEffect(() => {
    if (!data || data === 'none') return;
    let alive = true;
    const made: string[] = [];
    void Promise.all(
      data.library.map(async (p) => {
        if (!p.url.startsWith('/api/')) return [p.id, p.url] as const;
        const r = await authFetch(p.url).catch(() => null);
        if (!r?.ok) return [p.id, ''] as const;
        const u = URL.createObjectURL(await r.blob());
        made.push(u);
        return [p.id, u] as const;
      }),
    ).then((pairs) => alive && setUrls(Object.fromEntries(pairs)));
    return () => {
      alive = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [data]);

  const d = data && data !== 'none' ? data : null;
  const t = d?.take.timeline ?? null;
  const labels = useMemo(() => Object.fromEntries((d?.library ?? []).map((p) => [p.id, p.label])), [d]);

  if (data === 'none') return <>{fallback}</>;
  if (!d || !t) return <main className="pb-page"><p className="pb-small">Loading…</p></main>;

  const set = (c: number[], s: Placement[], index = current) => {
    setCuts(c);
    setShots(s);
    setCurrent(Math.max(0, Math.min(index, s.length - 1)));
    setDirty(true);
    setMessage(null);
  };
  const seek = (at: number) => {
    if (audio.current) audio.current.currentTime = at;
    setNow(at);
  };
  const select = (i: number) => {
    setCurrent(i);
    seek(shots[i].start + 0.01);
  };
  const addPick = (id: string, at: number) => {
    const r = addAt(t.seconds, cuts, shots, snapToWordEnd(t, at), id);
    set(r.cuts, r.shots, r.index);
  };
  const retime = (cutIndex: number, dir: -1 | 1) => {
    const next = stepCut(t, cuts, cutIndex, dir);
    if (!next) return;
    set(next, shots.map((s, k) => ({ ...s, start: k === 0 ? 0 : next[k - 1], end: k === shots.length - 1 ? t.seconds : next[k] })));
  };
  const move = (dir: -1 | 1) => {
    const j = current + dir;
    if (j < 0 || j >= shots.length) return;
    set(cuts, swapPicks(shots, current, j), j);
  };
  const remove = () => {
    const r = removeAt(cuts, shots, current);
    set(r.cuts, r.shots, Math.max(0, current - 1));
  };
  const save = async () => {
    setBusy(true);
    const r = await authFetch('/api/voice/part-b', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speech: d.speechId, scene: d.scene, cuts, shots }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { version?: number; error?: string }) : {};
    setBusy(false);
    if (r?.ok && j.version) {
      setSaved(j.version);
      setDirty(false);
    } else setMessage(j.error ?? 'It could not be saved. Try again in a moment.');
  };

  // Entering (once the entries migration is applied): the saved version; entering again replaces it.
  const enter = async () => {
    setBusy(true);
    const r = await authFetch('/api/voice/part-b/enter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speech: d.speechId, version: saved }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { entered?: Data['entered']; error?: string }) : {};
    setBusy(false);
    if (r?.ok && j.entered) setEntered(j.entered);
    else setMessage(j.error ?? 'It could not be entered. Try again in a moment.');
  };
  const withdraw = async () => {
    setBusy(true);
    const r = await authFetch(`/api/voice/part-b/enter?speech=${encodeURIComponent(d.speechId)}`, { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (r?.ok) setEntered(null);
    else setMessage('It could not be withdrawn. Try again in a moment.');
  };

  const xToTime = (clientX: number) => {
    const el = strip.current!;
    const box = el.getBoundingClientRect();
    return Math.max(0, Math.min(t.seconds, ((clientX - box.left) / box.width) * t.seconds));
  };
  const onDrag = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    const i = drag.current;
    const at = snapToWordEnd(t, xToTime(e.clientX));
    const lo = i > 0 ? cuts[i - 1] + d.limits.minShot : d.limits.minShot;
    const hi = i < cuts.length - 1 ? cuts[i + 1] - d.limits.minShot : t.seconds - d.limits.minShot;
    if (at > lo && at < hi) {
      const next = cuts.map((c, k) => (k === i ? at : c));
      set(next, shots.map((s, k) => ({ ...s, start: k === 0 ? 0 : next[k - 1], end: k === shots.length - 1 ? t.seconds : next[k] })));
    }
  };

  const showing = placementAt(shots, now) ?? shots[current];
  const shownNo = shots.indexOf(showing) + 1;
  const n = sentenceAt(t, now);
  const words = d.take.sentences.find((x) => x.n === n)?.text ?? d.take.sentences[0]?.text ?? '';
  const shot = shots[current];
  const scene = d.scenes.find((s) => s.id === d.scene);
  const him = d.library.filter((p) => p.kind === 'him');
  const cutaways = d.library.filter((p) => p.kind === 'cutaway');
  const tile = (p: Pic) => (
    <button
      key={p.id}
      type="button"
      className={`pb-tile${pick === p.id ? ' pb-on' : ''}`}
      onClick={() => setPick(pick === p.id ? null : p.id)}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}
      aria-pressed={pick === p.id}
    >
      {urls[p.id] ? <img src={urls[p.id]} alt="" /> : <span className="pb-tile-empty" />}
      <span className="pb-tile-label">{p.label}{p.invented ? <span className="pb-tag pb-tag-small">Invented</span> : null}</span>
    </button>
  );

  return (
    <main className="pb-page">
      <p className="pb-kicker">Challenge · Lord Ephelion · Part B · draft</p>
      <h1>Set pictures to the words</h1>
      <p className="pb-meta">
        The take: <Link href={d.take.href}>&ldquo;{d.take.title}&rdquo;</Link>
        {d.take.performer ? `, performed by ${d.take.performer}` : ''}
        {d.take.voice ? ` · in ${d.take.voice}` : ''} · {fmt(t.seconds)}
      </p>
      <div className="pb-scenes" role="group" aria-label="The scene">
        {d.scenes.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`pb-btn${s.id === d.scene ? '' : ' pb-quiet'}`}
            aria-pressed={s.id === d.scene}
            onClick={() => {
              if (s.id === d.scene) return;
              if ((dirty || shots.length > 1) && !window.confirm('Change the scene? Your shots start again from the new scene’s wide shot.')) return;
              void load(d.speechId, s.id);
            }}
          >
            {s.title}
          </button>
        ))}
      </div>
      <p className="pb-meta">Scene: {scene?.title ?? d.scene}. The pictures are ready-made by AI (GPT Image, OpenAI); you choose them and their timing.</p>

      <section className="pb-player" aria-label="Play it through">
        <div className="pb-screen">
          {showing && urls[showing.pick] ? <img src={urls[showing.pick]} alt={`Shot ${shownNo}: ${labels[showing.pick] ?? ''}`} /> : <span className="pb-screen-empty">Loading the pictures…</span>}
          <span className="pb-ai">AI</span>
          <span className="pb-shotno">Shot {shownNo}</span>
        </div>
        <p className="pb-words"><span className="pb-tag">{d.take.improvised ? 'Their words' : 'The speech'}</span> {words}</p>
        <audio ref={audio} controls src={d.take.audio} className="pb-audio" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} onSeeked={(e) => setNow(e.currentTarget.currentTime)} />
      </section>

      <section aria-labelledby="pb-strip-h">
        <h2 id="pb-strip-h">The take</h2>
        <p className="pb-small">Tap a shot to choose it. On a wide screen, drag a picture from the library onto the take, or drag the line between two shots.</p>
        <div className="pb-strip-wrap">
          <div
            className="pb-strip"
            ref={strip}
            style={{ minWidth: `${Math.round(t.seconds * PX_PER_SECOND)}px` }}
            onPointerMove={onDrag}
            onPointerUp={() => setTimeout(() => (drag.current = null), 0)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain');
              if (id) addPick(id, xToTime(e.clientX));
            }}
            role="group"
            aria-label="The shots along the take"
          >
            {shots.map((s, i) => (
              <button
                key={s.key}
                type="button"
                className={`pb-band${i === current ? ' pb-on' : ''}`}
                style={{ left: `${(s.start / t.seconds) * 100}%`, width: `${((s.end - s.start) / t.seconds) * 100}%`, backgroundImage: urls[s.pick] ? `url(${urls[s.pick]})` : undefined }}
                onClick={() => select(i)}
                aria-label={`Shot ${i + 1}, ${labels[s.pick] ?? ''}, ${fmt(s.start)} to ${fmt(s.end)}`}
              >
                <span>{i + 1}</span>
              </button>
            ))}
            {cuts.map((c, i) => (
              <span
                key={`${i}-${c}`}
                className="pb-cut"
                style={{ left: `${(c / t.seconds) * 100}%` }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  drag.current = i;
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                }}
              />
            ))}
            <span className="pb-playhead" style={{ left: `${(now / t.seconds) * 100}%` }} />
          </div>
        </div>
      </section>

      {shot && (
        <section className="pb-card" aria-labelledby="pb-shot-h">
          <div className="pb-shot-head">
            <h2 id="pb-shot-h">Shot {current + 1} of {shots.length}: {labels[shot.pick] ?? ''}</h2>
            <span className="pb-small">{fmt(shot.start)} – {fmt(shot.end)} · {(shot.end - shot.start).toFixed(1)} s</span>
          </div>
          <div className="pb-row" role="group" aria-label="Move this shot">
            <button type="button" className="pb-btn pb-quiet" onClick={() => move(-1)} disabled={current === 0}>Move earlier</button>
            <button type="button" className="pb-btn pb-quiet" onClick={() => move(1)} disabled={current === shots.length - 1}>Move later</button>
            <button type="button" className="pb-btn pb-quiet" onClick={remove} disabled={shots.length <= 1}>Remove this shot</button>
          </div>
          <div className="pb-row" role="group" aria-label="When this shot starts and ends">
            <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current - 1, -1)} disabled={current === 0 || !stepCut(t, cuts, current - 1, -1)}>Start a word sooner</button>
            <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current - 1, 1)} disabled={current === 0 || !stepCut(t, cuts, current - 1, 1)}>Start a word later</button>
            <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current, -1)} disabled={current >= cuts.length || !stepCut(t, cuts, current, -1)}>End a word sooner</button>
            <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current, 1)} disabled={current >= cuts.length || !stepCut(t, cuts, current, 1)}>End a word later</button>
          </div>
        </section>
      )}

      <section className="pb-card" aria-labelledby="pb-lib-h">
        <h2 id="pb-lib-h">The library</h2>
        <p className="pb-small">Choose a picture, then add it where the take is playing, or use it for the chosen shot.</p>
        <div className="pb-row pb-sticky">
          <button type="button" className="pb-btn" disabled={!pick} onClick={() => pick && addPick(pick, now)}>Add at the playhead ({fmt(now)})</button>
          <button type="button" className="pb-btn pb-quiet" disabled={!pick || !shot} onClick={() => pick && set(cuts, shots.map((s, k) => (k === current ? { ...s, pick } : s)))}>Use for shot {current + 1}</button>
        </div>
        <h3>Lord Ephelion</h3>
        <div className="pb-tiles">{him.map(tile)}</div>
        {cutaways.length > 0 && (
          <>
            <h3>What he talks about</h3>
            <div className="pb-tiles">{cutaways.map(tile)}</div>
          </>
        )}
      </section>

      <div className="pb-row pb-save">
        <button type="button" className="pb-btn" onClick={save} disabled={busy || !dirty}>{busy ? 'Saving…' : dirty ? 'Save' : saved ? `Saved (version ${saved})` : 'Saved'}</button>
        <button type="button" className="pb-btn pb-quiet" onClick={() => { seek(0); void audio.current?.play(); }}>Play from the start</button>
        <span className="pb-small">{shots.length} of at most {d.limits.maxShots} shots</span>
      </div>
      {d.entries && (
        <section className="pb-card" aria-labelledby="pb-enter-h">
          <h2 id="pb-enter-h">Enter it</h2>
          {entered ? (
            <p className="pb-note">Version {entered.version} is entered.{entered.version !== saved && saved ? ` Your newest is version ${saved}: enter it to replace it.` : ''}</p>
          ) : (
            <p className="pb-small">Entering sends your saved storyboard to Part B. You can enter a newer version later; it replaces the one before.</p>
          )}
          <div className="pb-row">
            <button type="button" className="pb-btn" onClick={enter} disabled={busy || dirty || !saved || entered?.version === saved}>{dirty ? 'Save first' : entered?.version === saved ? 'Entered' : `Enter version ${saved || ''}`.trim()}</button>
            {entered && <button type="button" className="pb-btn pb-quiet" onClick={withdraw} disabled={busy}>Withdraw it</button>}
          </div>
        </section>
      )}
      {message && <p className="pb-note" role="status">{message}</p>}
    </main>
  );
}
