'use client';

import { useEffect, useRef, useState } from 'react';
import { PART_B_PUBLISH as W } from '~/lib/voice/part-b-words';
import { sentenceAt, type Timeline } from '~/lib/voice/board';

/**
 * A published Part B storyboard, played (Nate, 2026-12-15): the team's take, and over it each shot's picture from its
 * start to its end; the sentence being said under the picture, as the take's words; Play or Pause, and a bar of the
 * shots to tap along. Every picture is loaded up front (they are few), so a cut never waits for one.
 */
export type PlayerShot = { start: number; end: number; id: string; label: string; url: string; invented: boolean };
type Sentence = { n: number; start: number; end: number };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function PartBPlayer({ audio, seconds, shots, sentences, texts }: { audio: string; seconds: number; shots: PlayerShot[]; sentences: Sentence[]; texts: { n: number; text: string }[] }) {
  const el = useRef<HTMLAudioElement | null>(null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  // While playing, follow the audio every frame (timeupdate alone is four times a second: cuts would land late).
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      if (el.current) setNow(el.current.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  const at = shots.findIndex((s) => now >= s.start && now < s.end);
  const shown = at >= 0 ? at : now >= seconds - 0.05 ? shots.length - 1 : 0;
  // The sentence being said, as the board shows it: the last one to have started (it stays through a pause and at the end).
  const n = sentenceAt({ sentences } as unknown as Timeline, now) ?? undefined;
  const said = n === undefined ? '' : (texts.find((x) => x.n === n)?.text ?? '');
  const toggle = () => {
    const a = el.current;
    if (!a) return;
    if (a.paused) {
      if (a.currentTime >= seconds - 0.05) a.currentTime = 0;
      void a.play();
    } else a.pause();
  };
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = Math.max(0, Math.min(seconds, ((e.clientX - r.left) / r.width) * seconds));
    if (el.current) el.current.currentTime = t;
    setNow(t);
  };
  return (
    <div className="pbp" data-slot="part-b-player">
      <div className="pbp-stage">
        {shots.map((s, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${s.id}-${i}`} src={s.url} alt={s.label} className={i === shown ? 'pbp-on' : undefined} aria-hidden={i === shown ? undefined : true} />
        ))}
        <span className="pb-ai">AI</span>
        <span className="pbp-shot">{shown + 1} / {shots.length}</span>
      </div>
      <p className="pbp-said" aria-live="off">{said || ' '}</p>
      <div className="pbp-controls">
        <button type="button" className="pb-btn" onClick={toggle} data-slot="part-b-play">{playing ? W.pause : W.play}</button>
        <span className="pb-small">{fmt(now)} / {fmt(seconds)}</span>
      </div>
      <div className="pbp-bar" onPointerDown={seek} role="slider" aria-label="Where in the take" aria-valuemin={0} aria-valuemax={Math.round(seconds)} aria-valuenow={Math.round(now)} tabIndex={0}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0;
          if (!step || !el.current) return;
          el.current.currentTime = Math.max(0, Math.min(seconds, el.current.currentTime + step));
          setNow(el.current.currentTime);
        }}>
        {shots.map((s, i) => (
          <span key={`${s.id}-${i}`} className={`pbp-seg${i === shown ? ' pbp-on' : ''}`} style={{ left: `${(s.start / seconds) * 100}%`, width: `${((s.end - s.start) / seconds) * 100}%`, backgroundImage: `url(${s.url})` }} />
        ))}
        <span className="pbp-head" style={{ left: `${(now / seconds) * 100}%` }} />
      </div>
      <audio ref={el} src={audio} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setNow(seconds); }} onTimeUpdate={(e) => !playing && setNow(e.currentTarget.currentTime)} />
    </div>
  );
}
