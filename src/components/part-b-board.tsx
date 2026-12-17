'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { authFetch, useAnySignIn, webNameProof } from '~/lib/client-auth';
import { ShareTake } from '~/components/part-a';
import { VideoDownload } from '~/components/video-download';
import { PartBBountyBox } from '~/components/part-b-bounty';
import { PublishedStoryboards } from '~/components/published-storyboards';
import { VIDEO_WORDS } from '~/lib/voice/video-wording';
import { sentenceAt, snapToWordEnd, stepCut, type Timeline } from '~/lib/voice/board';
import { emptySlots, movePick, placementAt, toggleCut, type Placement } from '~/lib/voice/part-b';
import { PART_B_PUBLISH as PW, PART_B_WORDS } from '~/lib/voice/part-b-words';
import { SignInChoices } from '~/components/sign-in-choices';
import '../styles/part-b.css';

/**
 * Part B (Nate, 2026-12-11, DRAFT): set the library's pictures to a chosen take, in three steps shown at the top.
 *   1. Cuts: listen or read through the take and tap where a new shot starts ("Cut" while it plays, or a word); tapping a
 *      cut again removes it. No automatic cuts.
 *   2. Pictures: each shot is a slot showing its words: tap a slot then a picture, or drag a picture onto it; drag a
 *      picture from one slot to another to reorder (the cuts stay). Empty slots are marked; no entering with gaps.
 *      (Room is left for a later "Make a new picture", 2 or 3 per person with credits: not built.)
 *   3. Fine-tune: the strip, its cuts snapping to the take's words, play-through, then Publish (Enter before 2026-12-15).
 * Who may use it is the server's to say (its routes answer 404 to anyone it doesn't let in; the page then shows the
 * site's usual not-found). Every line on screen is a DRAFT for Nate's reread.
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
  // Publishing (Nate, 2026-12-15): on, the step ends in Publish, not Enter.
  publishing?: boolean;
  published?: Published | null;
  limits: { maxShots: number; minShot: number };
};
type Published = { id: string; version: number; at: string; href: string };
type Step = 1 | 2 | 3 | 4 | 5;
// The Speech and Setting steps (Nate, 2026-12-12): the chosen takes and the scenes, before a storyboard is open.
type ListTake = { speechId: string; title: string; line: string | null; audio: string | null; credit?: string | null };
type ListData = { takes: ListTake[]; scenes: { id: string; title: string; cover: string | null }[] };

const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
// Wide enough that each word along the strip can be read and chosen with a finger (Nate, 2026-12-11).
const PX_PER_SECOND = 64;
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: 'Speech' },
  { n: 2, label: 'Setting' },
  { n: 3, label: 'Cuts' },
  { n: 4, label: 'Pictures' },
  { n: 5, label: 'Fine-tune' },
];

/**
 * A signed-out visitor to /storyboard/part-b (Nate, 2026-12-13): Part B's heading, one line and the site's sign-in, in
 * the page. Farcaster, the wallet and Lens sign in without leaving it; Bluesky comes back to it (src/lib/social/client.ts).
 */
function PartBSignIn() {
  const auth = useAnySignIn();
  return (
    <main className="pb-page pb-signin" data-slot="part-b-signin">
      <p className="pb-kicker">Challenge · Lord Ephelion · Part B · draft</p>
      <h1>Set pictures to the words</h1>
      <p className="pb-small">{PART_B_WORDS.signIn}</p>
      <SignInChoices note={false} wallet={auth.kind === 'signed-out' && !auth.inApp} />
      <PublishedStoryboards />
    </main>
  );
}

// Any sign-in (useAnySignIn, Nate 2026-12-13): Part B is open to every signed-in person, as its routes are (partBPerson).
export function PartBBoard({ fallback }: { fallback: React.ReactNode }) {
  const auth = useAnySignIn();
  const [data, setData] = useState<Data | 'none' | null>(null);
  const [list, setList] = useState<ListData | null>(null);
  // A short listen to each speech's take on the Speech step: one player, the speech it is playing.
  const preview = useRef<HTMLAudioElement | null>(null);
  const [listening, setListening] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [cuts, setCuts] = useState<number[]>([]);
  const [shots, setShots] = useState<Placement[]>([]);
  const [current, setCurrent] = useState(0);
  const [slotDrag, setSlotDrag] = useState<{ from: number; x0: number; y0: number; moved: boolean; to: number } | null>(null);
  const [bandDrag, setBandDrag] = useState<{ from: number; x0: number; moved: boolean; to: number } | null>(null);
  const [cutDrag, setCutDrag] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [entered, setEntered] = useState<Data['entered']>(null);
  const [published, setPublished] = useState<Published | null>(null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  // Fine-tune: the strip's scroller, the part of the take in view (for the overview bar), and when the person last moved
  // it themselves (the strip stops following the audio for a moment after).
  const wrap = useRef<HTMLDivElement | null>(null);
  const lastManual = useRef(0);
  const miniDrag = useRef(false);
  const [view, setView] = useState({ l: 0, w: 1 });
  // A lifted copy of the picture being dragged, under the finger (Nate, 2026-12-11: "clearer that I am … dragging").
  const [ghost, setGhost] = useState<{ x: number; y: number; url: string | null; label: string } | null>(null);
  const lastWord = useRef<Element | null>(null);
  const drag = useRef<number | null>(null);

  const load = useCallback(async (speech: string | null, scene: string | null) => {
    const s = speech;
    if (!s) return;
    const r = await authFetch(`/api/voice/part-b?speech=${encodeURIComponent(s)}${scene ? `&scene=${encodeURIComponent(scene)}` : ''}`, { cache: 'no-store' }).catch(() => null);
    if (!r?.ok) return setData('none');
    const d = (await r.json()) as Data;
    setData(d);
    setCuts(d.board.cuts);
    setShots(d.board.shots);
    setSaved(d.board.version);
    setEntered(d.entered);
    setPublished(d.published ?? null);
    setCurrent(0);
    setDirty(false);
  }, []);
  // First the list (the Speech and Setting steps); a speech in the address (?speech=) opens on the Setting step.
  useEffect(() => {
    // Signed out: the sign-in prompt below, in the page, so signing in leaves them here and this runs again.
    if (auth.kind !== 'signed-in') return;
    void (async () => {
      const r = await authFetch('/api/voice/part-b', { cache: 'no-store' }).catch(() => null);
      const j = r?.ok ? ((await r.json()) as ListData) : null;
      if (!j || !j.takes.length) return setData('none');
      setList(j);
      const asked = new URLSearchParams(window.location.search).get('speech');
      if (asked && j.takes.some((x) => x.speechId === asked)) {
        await load(asked, null);
        setStep(2);
      }
    })();
  }, [auth.kind, load]);

  // Fine-tune: while the take plays, the strip follows it (Nate, 2026-12-11: "As I play the audio, the timeline should
  // move"), keeping the playhead in the left third, unless the person moved the strip in the last 2.5 seconds.
  useEffect(() => {
    if (step !== 5 || !playing || !data || data === 'none') return;
    const w = wrap.current;
    const st = strip.current;
    if (!w || !st || Date.now() - lastManual.current < 2500) return;
    const x = (now / data.take.timeline.seconds) * st.scrollWidth;
    if (x < w.scrollLeft + w.clientWidth * 0.15 || x > w.scrollLeft + w.clientWidth * 0.7) w.scrollLeft = Math.max(0, x - w.clientWidth * 0.3);
  }, [now, playing, step, data]);
  // Cuts: while it plays, the word being spoken stays in view.
  useEffect(() => {
    if (step !== 3 || !playing) return;
    const el = document.querySelector('.pb-script-word.pb-now');
    if (el && el !== lastWord.current) {
      lastWord.current = el;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [now, playing, step]);
  // The overview bar's frame: what part of the take the strip shows.
  useEffect(() => {
    const w = wrap.current;
    if (step === 5 && w) setView({ l: w.scrollLeft / w.scrollWidth, w: w.clientWidth / w.scrollWidth });
  }, [step, shots.length]);

  // Step 2: the chosen slot comes into view in the row of slots (a phone shows two or three at a time).
  useEffect(() => {
    if (step !== 4) return;
    document.querySelector(`[data-slot="${current}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [current, step]);

  const d = data && data !== 'none' ? data : null;
  const t = d?.take.timeline ?? null;
  const pics = useMemo(() => Object.fromEntries((d?.library ?? []).map((p) => [p.id, p])), [d]);

  if (auth.kind === 'signed-out') return <PartBSignIn />;
  if (data === 'none') return <>{fallback}</>;
  if (!list) return <main className="pb-page"><p className="pb-small">Loading…</p></main>;

  const togglePreview = (tk: ListTake) => {
    const a = preview.current;
    if (!a || !tk.audio) return;
    if (listening === tk.speechId) {
      a.pause();
      return setListening(null);
    }
    a.src = tk.audio;
    a.currentTime = 0;
    void a.play();
    setListening(tk.speechId);
  };
  const chooseSpeech = async (id: string) => {
    preview.current?.pause();
    setListening(null);
    if (d && d.speechId === id) return setStep(2);
    if (d && (dirty || cuts.length > 0 || shots.some((x) => x.pick)) && !window.confirm('Change the speech? Unsaved changes on this one are lost; what you saved stays saved.')) return;
    await load(id, null);
    setStep(2);
  };
  const speechStep = (
    <section aria-labelledby="pb-speech-h">
      <h2 id="pb-speech-h">1. Speech</h2>
      <p className="pb-small">Choose the speech you want to set pictures to. Tap ▶ to listen first.</p>
      <PartBBountyBox className="pb-card pb-bounty" />
      <audio ref={preview} onEnded={() => setListening(null)} onPause={() => setListening(null)} hidden />
      <div className="pb-pickcards">
        {list.takes.map((tk) => (
          <div key={tk.speechId} className={`pb-pickcard${d?.speechId === tk.speechId ? ' pb-on' : ''}`} data-speech-card={tk.speechId}>
            <button type="button" className="pb-listen" onClick={() => togglePreview(tk)} aria-label={`${listening === tk.speechId ? 'Pause' : 'Listen to'} "${tk.title}"`}>
              {listening === tk.speechId ? '❚❚' : '▶'}
            </button>
            <button type="button" className="pb-pickcard-main" onClick={() => void chooseSpeech(tk.speechId)}>
              <strong>{tk.title}</strong>
              {tk.line && <span className="pb-pickcard-line">&ldquo;{tk.line}&rdquo;</span>}
              {tk.credit && <span className="pb-small pb-pickcard-credit">{tk.credit}</span>}
            </button>
          </div>
        ))}
      </div>
      {/* Everyone's published storyboards (Nate, 2026-12-17), under the speeches. */}
      <PublishedStoryboards />
    </section>
  );
  const header = (
    <>
      <p className="pb-kicker">Challenge · Lord Ephelion · Part B · draft</p>
      <h1>Set pictures to the words</h1>
    </>
  );
  const stepBar = (
    <nav className="pb-steps" aria-label="Steps">
      {STEPS.map((x) => (
        <button key={x.n} type="button" className={`pb-step${step === x.n ? ' pb-on' : ''}`} aria-current={step === x.n ? 'step' : undefined} disabled={!d && x.n > 1} onClick={() => setStep(x.n)}>
          <span className="pb-step-n">{x.n}</span> {x.label}
        </button>
      ))}
    </nav>
  );
  if (!d || !t) {
    return (
      <main className="pb-page">
        {header}
        {stepBar}
        {speechStep}
      </main>
    );
  }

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
  const playFrom = (at: number) => {
    seek(Math.max(0, at));
    void audio.current?.play();
  };
  const empty = emptySlots(shots);
  // The words of a shot: the take's own timed words that start inside it.
  const wordsOf = (s: Placement) => t.words.filter((w) => w.start >= s.start - 0.01 && w.start < s.end - 0.01).map((w) => w.text).join(' ');

  // Step 1: a cut at a word's end goes in, or comes out if one is there.
  const cutAt = (at: number) => {
    const r = toggleCut(t.seconds, cuts, shots, at);
    if ('error' in r) return setMessage(r.error);
    set(r.cuts, r.shots);
  };
  const cutNow = () => {
    const at = snapToWordEnd(t, audio.current?.currentTime ?? now);
    if (cuts.some((c) => Math.abs(c - at) < 0.05)) return; // "Cut" only adds; tapping the cut itself removes it.
    cutAt(at);
  };

  // Step 2: fill a slot, then move on to the next empty one.
  const fill = (slot: number, id: string) => {
    const next = shots.map((s, k) => (k === slot ? { ...s, pick: id } : s));
    const after = next.findIndex((s, k) => k > slot && !s.pick);
    const first = next.findIndex((s) => !s.pick);
    set(cuts, next, after >= 0 ? after : first >= 0 ? first : slot);
  };

  // Step 3: retime a cut a word at a time (the buttons), or by dragging it on the strip.
  const retime = (cutIndex: number, dir: -1 | 1) => {
    const next = stepCut(t, cuts, cutIndex, dir);
    if (!next) return;
    set(next, shots.map((s, k) => ({ ...s, start: k === 0 ? 0 : next[k - 1], end: k === shots.length - 1 ? t.seconds : next[k] })));
  };
  const xToTime = (clientX: number) => {
    const box = strip.current!.getBoundingClientRect();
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
  const wordBefore = (at: number) => [...t.words].reverse().find((w) => w.end <= at + 0.05)?.text ?? '';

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
  const enter = async () => {
    setBusy(true);
    const r = await authFetch('/api/voice/part-b/enter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speech: d.speechId, version: saved }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { entered?: Data['entered']; error?: string }) : {};
    setBusy(false);
    if (r?.ok && j.entered) setEntered(j.entered);
    else setMessage(j.error ?? 'It could not be entered. Try again in a moment.');
  };
  const publish = async () => {
    if (published && !window.confirm(PW.replace(saved))) return;
    setBusy(true);
    const r = await authFetch('/api/voice/part-b/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speech: d.speechId, version: saved, nameProof: webNameProof() }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { published?: Published | null; error?: string }) : {};
    setBusy(false);
    if (r?.ok && j.published) {
      setPublished(j.published);
      setMessage(null);
    } else setMessage(j.error ?? PW.failed);
  };
  const unpublish = async () => {
    if (!window.confirm(PW.unpublishAsk)) return;
    setBusy(true);
    const r = await authFetch(`/api/voice/part-b/publish?speech=${encodeURIComponent(d.speechId)}`, { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (r?.ok) {
      setPublished(null);
      setMessage(PW.unpublished);
    } else setMessage(PW.unpublishFailed);
  };
  const withdraw = async () => {
    setBusy(true);
    const r = await authFetch(`/api/voice/part-b/enter?speech=${encodeURIComponent(d.speechId)}`, { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (r?.ok) setEntered(null);
    else setMessage('It could not be withdrawn. Try again in a moment.');
  };

  const showing = placementAt(shots, now) ?? shots[current];
  const shownNo = shots.indexOf(showing) + 1;
  const sentence = d.take.sentences.find((x) => x.n === sentenceAt(t, now))?.text ?? d.take.sentences[0]?.text ?? '';
  const nowWord = t.words.findIndex((w) => now >= w.start && now < w.end);
  const shot = shots[current];
  const scene = d.scenes.find((s) => s.id === d.scene);
  const player = (
    <audio ref={audio} controls src={d.take.audio} className="pb-audio" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} onSeeked={(e) => setNow(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
  );

  return (
    <main className="pb-page">
      {header}
      <p className="pb-meta">
        The take: <Link href={d.take.href}>&ldquo;{d.take.title}&rdquo;</Link>
        {d.take.performer ? `, performed by ${d.take.performer}` : ''}
        {d.take.voice ? ` · in ${d.take.voice}` : ''} · {fmt(t.seconds)}
      </p>
      {stepBar}
      {/* A published version on this speech: its video's button on every step before Fine-tune (Nate, 2026-12-16). */}
      {published && step > 1 && step < 5 && (
        <div className="pb-card" data-slot="board-video">
          <VideoDownload key={`top-${published.id}`} kind="part-b" id={published.id} buttonClass="pb-btn" note={VIDEO_WORDS.note} lead={VIDEO_WORDS.ready(published.version)} />
        </div>
      )}
      {step === 1 && speechStep}
      {step === 2 && (
        <section aria-labelledby="pb-setting-h">
          <h2 id="pb-setting-h">2. Setting</h2>
          <p className="pb-small">Choose where Lord Ephelion gives the speech. Its pictures are the ones you&rsquo;ll set to the words.</p>
          <div className="pb-settings">
            {d.scenes.map((sc) => {
              const cover = list.scenes.find((x) => x.id === sc.id)?.cover ?? null;
              return (
                <button
                  key={sc.id}
                  type="button"
                  className={`pb-setting${sc.id === d.scene ? ' pb-on' : ''}`}
                  data-scene-card={sc.id}
                  aria-pressed={sc.id === d.scene}
                  onClick={() => {
                    if (sc.id === d.scene) return setStep(3);
                    if (shots.some((x) => x.pick) && !window.confirm('Change the setting? Your cuts stay, and the slots are emptied.')) return;
                    const keep = { cuts, shots: shots.map((x) => ({ ...x, pick: '' })) };
                    void load(d.speechId, sc.id).then(() => {
                      if (keep.cuts.length) {
                        setCuts(keep.cuts);
                        setShots(keep.shots);
                        setDirty(true);
                      }
                      setStep(3);
                    });
                  }}
                >
                  {cover ? <img src={cover} alt="" /> : <span className="pb-slot-none" />}
                  <span className="pb-setting-title">{sc.title}{sc.id === d.scene ? ' · chosen' : ''}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="pb-cuts-h">
          <h2 id="pb-cuts-h">3. Cuts</h2>
          <p className="pb-small">Listen or read through the take and tap where a new shot starts: tap &ldquo;Cut&rdquo; while it plays, or tap a word. Tap a cut again to remove it.</p>
          {player}
          <div className="pb-row">
            <button type="button" className="pb-btn pb-cut-btn" onClick={cutNow} disabled={!playing}>Cut</button>
            <span className="pb-small">{shots.length} {shots.length === 1 ? 'shot' : 'shots'}</span>
          </div>
          <div className="pb-script" role="group" aria-label="The take's words: tap a word to start a new shot after it">
            <span className="pb-shotmark pb-shotmark-first">Shot 1</span>
            {t.words.map((w, k) => {
              const cut = cuts.findIndex((c) => Math.abs(c - w.end) < 0.05);
              return (
                <span key={k} className="pb-script-item">
                  <button type="button" className={`pb-script-word${k === nowWord ? ' pb-now' : ''}`} onClick={() => cutAt(w.end)} aria-label={`Start a new shot after "${w.text}"`}>
                    {w.text}
                  </button>
                  {cut >= 0 && (
                    <button type="button" className="pb-shotmark" onClick={() => cutAt(cuts[cut])} aria-label={`Remove the cut before shot ${cut + 2}`}>
                      ✂ Shot {cut + 2}
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {step === 4 && (
        <section aria-labelledby="pb-pics-h">
          <h2 id="pb-pics-h">4. Pictures</h2>
          <p className="pb-small">Each shot is a slot with its words. Tap a slot, then a picture, or drag a picture onto a slot. Drag a picture from one slot to another to change their order; the cuts stay.</p>
          <p className="pb-meta">Setting: {scene?.title ?? d.scene} <button type="button" className="pb-link" onClick={() => setStep(2)}>Change</button>. The pictures are ready-made by AI (GPT Image, OpenAI); you choose them and their order.</p>
          <p className={`pb-small${empty ? ' pb-warn' : ''}`} role="status">{empty ? `${empty} of ${shots.length} ${shots.length === 1 ? 'slot' : 'slots'} ${empty === 1 ? 'has' : 'have'} no picture yet.` : shots.length === 1 ? 'The slot has a picture.' : `All ${shots.length} slots have a picture.`}</p>
          <div className="pb-slots" role="list" aria-label="The shots">
            {shots.map((s, i) => (
              <div
                key={s.key}
                role="listitem"
                data-slot={i}
                className={`pb-slot${i === current ? ' pb-on' : ''}${s.pick ? '' : ' pb-slot-empty'}${slotDrag?.moved && slotDrag.to === i && slotDrag.from !== i ? ' pb-target' : ''}${slotDrag?.moved && slotDrag.from === i ? ' pb-lift' : ''}`}
                onClick={() => setCurrent(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain');
                  if (id && pics[id]) fill(i, id);
                }}
              >
                <span className="pb-slot-n">{i + 1}</span>
                {s.pick && pics[s.pick] ? (
                  <img
                    src={pics[s.pick].url}
                    alt={pics[s.pick].label}
                    className="pb-slot-pic"
                    draggable={false}
                    // Drag a slot's picture onto another slot to reorder (by touch too: the picture takes the finger).
                    onPointerDown={(e) => {
                      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      setSlotDrag({ from: i, x0: e.clientX, y0: e.clientY, moved: false, to: i });
                    }}
                    onPointerMove={(e) => {
                      if (!slotDrag || slotDrag.from !== i) return;
                      const moved = slotDrag.moved || Math.hypot(e.clientX - slotDrag.x0, e.clientY - slotDrag.y0) > 12;
                      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]');
                      const to = el ? Number(el.getAttribute('data-slot')) : slotDrag.to;
                      if (moved !== slotDrag.moved || to !== slotDrag.to) setSlotDrag({ ...slotDrag, moved, to });
                      if (moved) setGhost({ x: e.clientX, y: e.clientY, url: pics[s.pick]?.url ?? null, label: `Shot ${i + 1}` });
                    }}
                    onPointerUp={() => {
                      const b = slotDrag;
                      setSlotDrag(null);
                      setGhost(null);
                      if (b && b.moved && b.to !== b.from) set(cuts, movePick(shots, b.from, b.to), b.to);
                      else setCurrent(i);
                    }}
                    onPointerCancel={() => {
                      setSlotDrag(null);
                      setGhost(null);
                    }}
                  />
                ) : (
                  <span className="pb-slot-pic pb-slot-none">No picture yet</span>
                )}
                <span className="pb-slot-words">{wordsOf(s)}</span>
                {i === current && <span className="pb-chosen">Chosen</span>}
                {slotDrag?.moved && slotDrag.to === i && slotDrag.from !== i && <span className="pb-drop">Drop here</span>}
              </div>
            ))}
          </div>
          <div className="pb-pickbar" role="status">
            {shot?.pick && pics[shot.pick] ? <img src={pics[shot.pick].url} alt="" /> : <span className="pb-pickbar-none" />}
            <span>
              <strong>Tap a picture for shot {current + 1}</strong>
              <span className="pb-pickbar-words">{shot ? wordsOf(shot) : ''}</span>
            </span>
          </div>
          {(['him', 'cutaway'] as const).map((kind) => {
            const list = d.library.filter((p) => p.kind === kind);
            if (!list.length) return null;
            return (
              <div key={kind}>
                <h3 className="pb-lib-h">{kind === 'him' ? 'Lord Ephelion' : 'What he talks about'}</h3>
                <div className="pb-tiles">
                  {list.map((p) => (
                    <button key={p.id} type="button" className={`pb-tile${shot?.pick === p.id ? ' pb-on' : ''}`} onClick={() => fill(current, p.id)} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)} aria-label={`Use ${p.label} for shot ${current + 1}`}>
                      <img src={p.url} alt="" />
                      <span className="pb-tile-label">{p.label}{p.invented ? <span className="pb-tag pb-tag-small">Invented</span> : null}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {step === 5 && (
        <section aria-labelledby="pb-fine-h">
          <h2 id="pb-fine-h">5. Fine-tune</h2>
          <p className="pb-small">Play it through: the strip follows the take. Tap a shot to choose it. Drag a cut&rsquo;s ⇔ to move it to another word; hold a shot and drag it onto another to change their order.</p>
          <section className="pb-player" aria-label="Play it through">
            <div className="pb-screen">
              {showing?.pick && pics[showing.pick] ? <img src={pics[showing.pick].url} alt={`Shot ${shownNo}: ${pics[showing.pick].label}`} /> : <span className="pb-screen-empty">Shot {shownNo}: no picture yet</span>}
              <span className="pb-ai">AI</span>
              <span className="pb-shotno">Shot {shownNo}</span>
            </div>
            <p className="pb-words"><span className="pb-tag">{d.take.improvised ? 'Their words' : 'The speech'}</span> {sentence}</p>
          </section>
          {player}
          <div
            className="pb-strip-wrap"
            ref={wrap}
            onScroll={(e) => {
              const w = e.currentTarget;
              setView({ l: w.scrollLeft / w.scrollWidth, w: w.clientWidth / w.scrollWidth });
            }}
            onPointerDown={() => (lastManual.current = Date.now())}
            onWheel={() => (lastManual.current = Date.now())}
          >
            <div
              className="pb-strip"
              id="pb-strip"
              ref={strip}
              // As wide as the words need: at least 64 px a second, more when the take speaks fast (each word about 46 px).
              style={{ minWidth: `${Math.round(t.seconds * Math.max(PX_PER_SECOND, (t.words.length / Math.max(1, t.seconds)) * 46))}px` }}
              onPointerMove={onDrag}
              onPointerUp={() => setTimeout(() => ((drag.current = null), setCutDrag(null)), 0)}
              role="group"
              aria-label="The shots along the take"
            >
              {shots.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  className={`pb-band${i === current ? ' pb-on' : ''}${s.pick ? '' : ' pb-band-empty'}${bandDrag?.moved && bandDrag.from === i ? ' pb-lift' : ''}${bandDrag?.moved && bandDrag.to === i && bandDrag.from !== i ? ' pb-target' : ''}`}
                  style={{ left: `${(s.start / t.seconds) * 100}%`, width: `${((s.end - s.start) / t.seconds) * 100}%`, backgroundImage: s.pick && pics[s.pick] ? `url(${pics[s.pick].url})` : undefined }}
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
                    if (moved) setGhost({ x: e.clientX, y: e.clientY, url: s.pick && pics[s.pick] ? pics[s.pick].url : null, label: `Shot ${i + 1}` });
                  }}
                  onPointerUp={() => {
                    const b = bandDrag;
                    setBandDrag(null);
                    setGhost(null);
                    if (b && b.moved && b.to !== b.from) set(cuts, movePick(shots, b.from, b.to), b.to);
                    else {
                      setCurrent(i);
                      seek(s.start + 0.01);
                    }
                  }}
                  onPointerCancel={() => {
                    setBandDrag(null);
                    setGhost(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setCurrent(i);
                      seek(s.start + 0.01);
                    }
                  }}
                  aria-label={`Shot ${i + 1}, ${s.pick && pics[s.pick] ? pics[s.pick].label : 'no picture yet'}, ${fmt(s.start)} to ${fmt(s.end)}`}
                >
                  <span>{i + 1}</span>
                  {bandDrag?.moved && bandDrag.to === i && bandDrag.from !== i && <span className="pb-drop">Drop here</span>}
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
                  <span className="pb-cut-knob" aria-hidden>⇔</span>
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
          {/* The whole take at a glance: tap or drag here to move the strip along it (2026-12-11, DRAFT wording). */}
          <div
            className="pb-mini"
            role="scrollbar"
            aria-orientation="horizontal"
            aria-controls="pb-strip"
            aria-valuenow={Math.round(view.l * 100)}
            aria-label="The whole take: drag to move along it"
            onPointerDown={(e) => {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              miniDrag.current = true;
              const w = wrap.current;
              const box = e.currentTarget.getBoundingClientRect();
              if (w) {
                lastManual.current = Date.now();
                w.scrollLeft = ((e.clientX - box.left) / box.width) * w.scrollWidth - w.clientWidth / 2;
              }
            }}
            onPointerMove={(e) => {
              if (!miniDrag.current) return;
              const w = wrap.current;
              const box = e.currentTarget.getBoundingClientRect();
              if (w) {
                lastManual.current = Date.now();
                w.scrollLeft = ((e.clientX - box.left) / box.width) * w.scrollWidth - w.clientWidth / 2;
              }
            }}
            onPointerUp={() => (miniDrag.current = false)}
            onPointerCancel={() => (miniDrag.current = false)}
          >
            {shots.map((s) => (
              <span key={s.key} className={`pb-mini-shot${s.pick ? '' : ' pb-band-empty'}`} style={{ left: `${(s.start / t.seconds) * 100}%`, width: `${((s.end - s.start) / t.seconds) * 100}%`, backgroundImage: s.pick && pics[s.pick] ? `url(${pics[s.pick].url})` : undefined }} />
            ))}
            <span className="pb-mini-view" style={{ left: `${view.l * 100}%`, width: `${Math.min(1, view.w) * 100}%` }} />
            <span className="pb-mini-head" style={{ left: `${(now / t.seconds) * 100}%` }} />
          </div>
          <p className="pb-small pb-hint">⇠ Drag the bar above, or swipe the words, to move along the take ⇢</p>
          {shot && (
            <div className="pb-card">
              <div className="pb-shot-head">
                <h3>Shot {current + 1} of {shots.length}: {shot.pick && pics[shot.pick] ? pics[shot.pick].label : 'no picture yet'}</h3>
                <span className="pb-small">{fmt(shot.start)} – {fmt(shot.end)} · {(shot.end - shot.start).toFixed(1)} s</span>
              </div>
              {shot.pick && pics[shot.pick]?.recipe && (
                <p className="pb-small">The picture is made with AI (GPT Image, OpenAI). <a href={pics[shot.pick].recipe!} target="_blank" rel="noreferrer">Recipe ›</a></p>
              )}
              <div className="pb-row">
                <button type="button" className="pb-btn" onClick={() => playFrom(shot.start - 0.8)}>Play this shot</button>
                <button type="button" className="pb-btn pb-quiet" onClick={() => setStep(4)}>Change its picture</button>
              </div>
              <div className="pb-row" role="group" aria-label="When this shot starts and ends">
                <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current - 1, -1)} disabled={current === 0 || !stepCut(t, cuts, current - 1, -1)}>Start a word sooner</button>
                <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current - 1, 1)} disabled={current === 0 || !stepCut(t, cuts, current - 1, 1)}>Start a word later</button>
                <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current, -1)} disabled={current >= cuts.length || !stepCut(t, cuts, current, -1)}>End a word sooner</button>
                <button type="button" className="pb-btn pb-quiet" onClick={() => retime(current, 1)} disabled={current >= cuts.length || !stepCut(t, cuts, current, 1)}>End a word later</button>
              </div>
            </div>
          )}
          {d.publishing && (
            <section className="pb-card" aria-labelledby="pb-publish-h" data-slot="part-b-publish">
              <h3 id="pb-publish-h">{PW.head}</h3>
              {published ? (
                <>
                  <p className="pb-note">
                    {PW.published(published.version)} <a href={published.href}>{PW.open}</a>
                    {published.version !== saved && saved ? ` ${PW.newer(saved)}` : ''}
                  </p>
                  {/* Its video first (Nate, 2026-12-16): one big button, then Share and the bounty. */}
                  <VideoDownload key={published.id} kind="part-b" id={published.id} buttonClass="pb-btn" note={VIDEO_WORDS.note} />
                </>
              ) : (
                <p className="pb-small">{PW.intro}</p>
              )}
              {empty > 0 && <p className="pb-small pb-warn">{PW.empty(empty)}</p>}
              <div className="pb-row">
                <button type="button" className="pb-btn" onClick={publish} disabled={busy || dirty || !saved || empty > 0 || published?.version === saved}>
                  {dirty || !saved ? PW.saveFirst : published?.version === saved ? PW.publishedButton : PW.publish(saved)}
                </button>
                {published && <button type="button" className="pb-btn pb-quiet" onClick={unpublish} disabled={busy}>{PW.unpublish}</button>}
              </div>
              {published && <ShareTake path={published.href} speech={d.take.title} buttonClass="pb-btn pb-quiet" words={PW.share} />}
              {published && <PartBBountyBox className="pb-bounty" />}
            </section>
          )}
          {d.entries && (
            <section className="pb-card" aria-labelledby="pb-enter-h">
              <h3 id="pb-enter-h">Enter it</h3>
              {entered ? (
                <p className="pb-note">Version {entered.version} is entered.{entered.version !== saved && saved ? ` Your newest is version ${saved}: enter it to replace it.` : ''}</p>
              ) : (
                <p className="pb-small">Entering sends your saved storyboard to Part B. You can enter a newer version later; it replaces the one before.</p>
              )}
              {empty > 0 && <p className="pb-small pb-warn">Every shot needs a picture before you enter: {empty} {empty === 1 ? 'is' : 'are'} empty.</p>}
              <div className="pb-row">
                <button type="button" className="pb-btn" onClick={enter} disabled={busy || dirty || !saved || empty > 0 || entered?.version === saved}>{dirty ? 'Save first' : entered?.version === saved ? 'Entered' : `Enter version ${saved || ''}`.trim()}</button>
                {entered && <button type="button" className="pb-btn pb-quiet" onClick={withdraw} disabled={busy}>Withdraw it</button>}
              </div>
            </section>
          )}
        </section>
      )}

      {ghost && (
        <div className="pb-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden>
          {ghost.url ? <img src={ghost.url} alt="" /> : <span className="pb-ghost-none" />}
          <span>{ghost.label}</span>
        </div>
      )}
      {message && <p className="pb-note" role="status">{message}</p>}
      <div className="pb-row pb-save">
        {step > 1 && <button type="button" className="pb-btn pb-quiet" onClick={() => setStep((step - 1) as Step)}>Back</button>}
        <button type="button" className="pb-btn pb-quiet" onClick={save} disabled={busy || !dirty}>{busy ? 'Saving…' : dirty ? 'Save' : saved ? `Saved (v${saved})` : 'Saved'}</button>
        {step < 5 && <button type="button" className="pb-btn" onClick={() => setStep((step + 1) as Step)}>Next: {STEPS[step].label}</button>}
      </div>
    </main>
  );
}
