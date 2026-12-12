'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { authFetch, useAuth } from '~/lib/client-auth';
import { sentenceAt, snapToWordEnd, stepCut, type Timeline } from '~/lib/voice/board';
import { addAt, movePick, placementAt, removeAt, swapPicks, type Placement } from '~/lib/voice/part-b';
import '../styles/part-b.css';

/**
 * Part B (Nate, 2026-12-10, DRAFT): set the library's pictures to a chosen take. Drag a picture onto the take (or, on a
 * phone, tap it and "Add at the playhead"), move and swap shots, set when each starts and ends, play it through, save.
 * Who may use it is the server's to say: its routes answer 404 to anyone it doesn't let in, and the page then shows the
 * site's usual not-found. Every line on screen is a DRAFT for Nate's reread.
 */
type Pic = { id: string; label: string; kind: 'him' | 'cutaway'; invented: boolean; recipe: string | null; url: string };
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
// Wide enough that each word along the strip can be read and chosen with a finger (Nate, 2026-12-11).
const PX_PER_SECOND = 64;

export function PartBBoard({ fallback }: { fallback: React.ReactNode }) {
  const auth = useAuth();
  const [data, setData] = useState<Data | 'none' | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [cuts, setCuts] = useState<number[]>([]);
  const [shots, setShots] = useState<Placement[]>([]);
  const [current, setCurrent] = useState(0);
  // Tapping a picture adds it after the chosen shot; after "Change this shot's picture", it replaces it instead.
  const [replacing, setReplacing] = useState(false);
  const [bandDrag, setBandDrag] = useState<{ from: number; x0: number; moved: boolean; to: number } | null>(null);
  const [cutDrag, setCutDrag] = useState<number | null>(null);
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
  // Tap a picture: it goes after the chosen shot (the chosen shot is split at its middle word), and becomes the chosen
  // shot, so tapping pictures one after another lays them down in order.
  const tapPick = (id: string) => {
    const s = shots[current];
    if (!s) return;
    if (replacing) {
      set(cuts, shots.map((x, k) => (k === current ? { ...x, pick: id } : x)));
      setReplacing(false);
      return;
    }
    addPick(id, (s.start + s.end) / 2);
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
    setCutDrag(i);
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
  // The word just before a cut: shown while the cut is dragged, so the person sees which word it follows.
  const wordBefore = (at: number) => [...t.words].reverse().find((w) => w.end <= at + 0.05)?.text ?? '';
  const tile = (p: Pic) => (
    <button
      key={p.id}
      type="button"
      className="pb-tile"
      onClick={() => tapPick(p.id)}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)}
      aria-label={replacing ? `Use ${p.label} for shot ${current + 1}` : `Add ${p.label} after shot ${current + 1}`}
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
        <p className="pb-small">Tap a shot to choose it. Drag the line between two shots to move the cut to another word; drag a shot onto another to reorder them. Swipe the words to scroll.</p>
        <div className="pb-strip-wrap">
          <div
            className="pb-strip"
            ref={strip}
            // As wide as the words need: at least 64 px a second, more when the take speaks fast (each word about 46 px).
            style={{ minWidth: `${Math.round(t.seconds * Math.max(PX_PER_SECOND, (t.words.length / Math.max(1, t.seconds)) * 46))}px` }}
            onPointerMove={onDrag}
            onPointerUp={() => setTimeout(() => ((drag.current = null), setCutDrag(null)), 0)}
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
                className={`pb-band${i === current ? ' pb-on' : ''}${bandDrag?.moved && bandDrag.from === i ? ' pb-lift' : ''}${bandDrag?.moved && bandDrag.to === i && bandDrag.from !== i ? ' pb-target' : ''}`}
                style={{ left: `${(s.start / t.seconds) * 100}%`, width: `${((s.end - s.start) / t.seconds) * 100}%`, backgroundImage: urls[s.pick] ? `url(${urls[s.pick]})` : undefined }}
                // Tap to choose; drag onto another shot to reorder (by touch too: the band takes the pointer).
                onPointerDown={(e) => {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  setBandDrag({ from: i, x0: e.clientX, moved: false, to: i });
                }}
                onPointerMove={(e) => {
                  if (!bandDrag || bandDrag.from !== i) return;
                  const moved = bandDrag.moved || Math.abs(e.clientX - bandDrag.x0) > 12;
                  const at = xToTime(e.clientX);
                  const to = Math.max(0, shots.findIndex((x) => at >= x.start && at < x.end));
                  if (moved !== bandDrag.moved || to !== bandDrag.to) setBandDrag({ ...bandDrag, moved, to });
                }}
                onPointerUp={() => {
                  const b = bandDrag;
                  setBandDrag(null);
                  if (b && b.moved && b.to !== b.from) set(cuts, movePick(shots, b.from, b.to), b.to);
                  else select(i);
                }}
                onPointerCancel={() => setBandDrag(null)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && select(i)}
                aria-label={`Shot ${i + 1}, ${labels[s.pick] ?? ''}, ${fmt(s.start)} to ${fmt(s.end)}`}
              >
                <span>{i + 1}</span>
              </button>
            ))}
            {cuts.map((c, i) => (
              <span
                key={`${i}-${c}`}
                className={`pb-cut${cutDrag === i ? ' pb-cut-on' : ''}`}
                style={{ left: `${(c / t.seconds) * 100}%` }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  drag.current = i;
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                }}
                onPointerMove={onDrag}
                onPointerUp={() => ((drag.current = null), setCutDrag(null))}
                role="slider"
                aria-label={`The cut after "${wordBefore(c)}"`}
                aria-valuenow={c}
              >
                {cutDrag === i && <span className="pb-cut-word">after &ldquo;{wordBefore(c)}&rdquo;</span>}
              </span>
            ))}
            <div className="pb-words-row" aria-hidden>
              {t.words.map((w, k) => (
                <span key={k} className={`pb-word${k % 2 ? ' pb-word-low' : ''}${cutDrag !== null && Math.abs(w.end - cuts[cutDrag]) < 0.05 ? ' pb-word-on' : ''}`} style={{ left: `${(w.start / t.seconds) * 100}%` }}>
                  {w.text}
                </span>
              ))}
            </div>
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
          {/* Each picture's recipe (2026-12-11, DRAFT wording): how it was made, with its prompt and model. */}
          {(() => {
            const r = d.library.find((p) => p.id === shot.pick)?.recipe;
            return r ? <p className="pb-small">The picture is made with AI (GPT Image, OpenAI). <a href={r} target="_blank" rel="noreferrer">Recipe ›</a></p> : null;
          })()}
          <div className="pb-row">
            <button type="button" className="pb-btn" onClick={() => { seek(Math.max(0, shot.start - 0.8)); void audio.current?.play(); }}>Play this shot</button>
            <button type="button" className={`pb-btn${replacing ? '' : ' pb-quiet'}`} onClick={() => setReplacing(!replacing)} aria-pressed={replacing}>{replacing ? 'Now tap a picture in the library' : 'Change this shot’s picture'}</button>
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
        <p className="pb-small">{replacing ? `Tap a picture to use it for shot ${current + 1}.` : `Tap pictures in the order you want: each one goes after the chosen shot (now shot ${current + 1}). On a wide screen you can also drag a picture onto the take.`}</p>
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
