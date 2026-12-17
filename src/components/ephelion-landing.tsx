'use client';
import { PART_B_WORDS } from '~/lib/voice/part-b-words';
import { PART_B } from '~/lib/voice/part-b';
import { PartBBountyBox } from '~/components/part-b-bounty';
import { PublishedStoryboards } from '~/components/published-storyboards';
import { useEffect, useRef, useState } from 'react';
import { PartABox } from '~/components/part-a';
import Link from 'next/link';
import { authFetch, useAnySignIn } from '~/lib/client-auth';
import { LearnMoreParts } from '~/components/challenge-learn-more';
import type { LearnMoreView } from '~/lib/challenge/learn-more-view';
import { EphelionIntroLead } from '~/components/ephelion-intro';
import { EPHELION_LANDING as W } from '~/lib/voice/ephelion-landing-wording';
import '../styles/ephelion.css';

/**
 * The /ephelion landing (Nate, 2026-11-25: the challenge is recording only; his Main and PhoneLanding files, plan v3).
 * Who may see it is the server's to say, as before: GET /api/voice/status answers 404 to anyone the voice switch doesn't
 * let in (admins and the invited testers, src/lib/voice/flag.ts), and the page then shows the site's not-found; signed
 * out, the sign-in line. Nothing here is published or collected: the cards play the shared ready-made AI readings;
 * people's takes show once publishing for takes exists ("No takes yet" until then).
 * - Each card opens with the speech's words (Garance, via Nate 2026-11-29): its first lines, "Read the whole speech" to
 *   open the rest; the AI reading is a small "Hear an AI reading" link under the words.
 * - Desktop (840 px and wider): the 2:3 image beside the intro, Learn more and two equal buttons lined up with the image's
 *   bottom; the speeches (or Learn more, with "Back to the speeches") in the right column.
 * - Phone: the small image beside the title, the intro, Learn more opening in place, two equal buttons, the cards. No
 *   fixed bar.
 */
interface Speech { id: string; title: string; maxSeconds: number; characters: number; label: { kind: 'book'; block: string } | { kind: 'invented' }; credit?: string | null; paragraphs?: string[]; sentences: { n: number; text: string }[] }
interface Choice { presetId: string; candidate: number; name: string; saved: boolean }
interface Reading { speechId: string; presetId: string; id: string }
interface Take { id: string; performer: string | null; voice: string | null; label: string | null; passage?: string | null }
interface Status { closed?: boolean; speeches: Speech[]; choices: Choice[]; readings: Reading[]; canMakeReadings?: boolean; limits: { readingCreditsPerChar: number }; takes?: Record<string, Take[]> }

/**
 * The picture at the top: the new look (Nate, 2026-12-02), now ge-podium-close (Garance's feedback via Nate,
 * 2026-12-04: younger, a public speech), from @garance's picture, cropped tall around him, his hand and the lectern's
 * emblem (object-position 35%). With versionId and src null, Garance's remix entry 70762e34 shows, as before.
 */
const NEW_LOOK = { versionId: '4fb6bf5d-ee5a-45d2-b3b3-aee6113e2a0f' as string | null, src: 'https://pictures.snowmoon.party/images/readers/90b626857d6842fd72b7541d86d9d310.jpg' as string | null, position: '35% 0' };
export const EPHELION_IMAGE = NEW_LOOK.versionId && NEW_LOOK.src
  ? { src: NEW_LOOK.src, entry: `/image/${NEW_LOOK.versionId}`, position: NEW_LOOK.position, credit: W.imageCreditNew, alt: W.imageAltNew }
  : { src: 'https://pictures.snowmoon.party/images/readers/13c311ffca167d12a348cf4bc4ee7516.jpg', entry: '/challenge/p/70762e34-5d10-4c73-96cd-dba19ef956c6', position: undefined, credit: W.imageCredit, alt: W.imageAlt };

/** The AI reading, secondary (Garance, 2026-11-29): a small link under the words; the player opens under it once asked. */
function ReadingPlay({ id, voice }: { id: string; voice: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return (
    <div className="eph-hear">
      <button
        type="button"
        className="eph-link eph-hear-link"
        aria-label={`${W.hearReading}, ${voice}`}
        disabled={busy}
        onClick={async () => {
          if (url) return void audio.current?.play();
          setBusy(true);
          const r = await authFetch(`/api/voice/drafts/${id}/0`).catch(() => null);
          setBusy(false);
          if (r?.ok) setUrl(URL.createObjectURL(await r.blob()));
          else setFailed(true);
        }}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>
        {W.hearReading}
      </button>
      <div className="eph-meta eph-hear-voice">{failed ? W.notAvailable : W.noPerson(voice)}</div>
      {url && <audio ref={audio} controls autoPlay src={url} className="eph-audio" />}
    </div>
  );
}

/** The speech's words (Garance, 2026-11-29): the first lines, and "Read the whole speech" to open the rest. */
function SpeechWords({ s }: { s: Speech }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const paras = (s.paragraphs?.length ? s.paragraphs : [s.sentences.map((x) => x.text).join(' ')]).filter((p, i) => !(i === 0 && p === s.title));
  // The link shows only when the words run past the first lines.
  useEffect(() => {
    const el = box.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [open, s.id]);
  const id = `eph-words-${s.id}`;
  return (
    <div className="eph-words-wrap">
      <div id={id} ref={box} className={open ? 'eph-words eph-words-open' : 'eph-words'}>
        {paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      {(long || open) && (
        <button type="button" className="eph-link eph-read" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? W.readLess : W.readWhole}
        </button>
      )}
      {open && <p className="eph-meta eph-words-source">{s.label.kind === 'book' ? W.fromBook(s.label.block) : (s.credit ?? W.invented)}</p>}
    </div>
  );
}

/** An admin's "Make the AI reading" for a speech with none (Nate, 2026-11-26), in the first saved voice. */
function MakeReading({ s, choice, credits, onMade }: { s: Speech; choice: Choice; credits: number; onMade: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="eph-hear">
      <div>
        <button
          type="button"
          className="eph-btn eph-btn-quiet eph-btn-small"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const r = await authFetch('/api/voice/reading', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ speechId: s.id, presetId: choice.presetId, candidate: choice.candidate }) }).catch(() => null);
            setBusy(false);
            if (r?.ok) onMade();
            else setError(((await r?.json().catch(() => ({}))) as { error?: string } | undefined)?.error ?? W.readingFailed);
          }}
        >
          {busy ? W.makingReading : W.makeReading(choice.name, credits)}
        </button>
        <div className="eph-meta">{error ?? W.adminOnly}</div>
      </div>
    </div>
  );
}

/** A person's take on a card: links to its page (P7: at most one a person, newest first; nothing paid or popular orders it). */
function TakeRow({ t, latest }: { t: Take; latest: boolean }) {
  return (
    <Link className="eph-row eph-take-row" href={`/ephelion/take/${t.id}`}>
      <span className="eph-play eph-play-filled" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>
      </span>
      <span className="eph-row-text">
        <span className="eph-row-title">{latest ? W.latestTake(t.performer) : (t.performer ?? W.someone)}</span>
        <span className="eph-meta">{[t.voice, t.label, t.passage].filter(Boolean).join(' · ')}</span>
      </span>
    </Link>
  );
}

function SpeechCard({ s, reading, voice, make, takes }: { s: Speech; reading: Reading | null; voice: string | null; make: React.ReactNode; takes: Take[] }) {
  const [more, setMore] = useState(false);
  return (
    <article className="eph-card" data-speech={s.id}>
      <header className="eph-card-head">
        <h3>{s.title}</h3>
        <span className="eph-meta eph-up">{s.label.kind === 'book' ? W.book : W.invented}</span>
      </header>
      <SpeechWords s={s} />
      {reading && voice ? <ReadingPlay id={reading.id} voice={voice} /> : make ? make : <p className="eph-meta eph-hear">{W.readingSoon}</p>}
      {takes.length ? (
        <>
          <TakeRow t={takes[0]} latest />
          {more && takes.slice(1).map((t) => <TakeRow key={t.id} t={t} latest={false} />)}
        </>
      ) : (
        <div className="eph-row eph-row-empty">
          <span className="eph-play eph-play-empty" aria-hidden="true" />
          <div className="eph-row-text eph-muted">{W.noTakes}</div>
        </div>
      )}
      <footer className="eph-card-foot">
        {takes.length > 1 && (
          <button type="button" className="eph-link eph-more" aria-expanded={more} onClick={() => setMore((m) => !m)}>
            {more ? W.fewer : W.more}
          </button>
        )}
        <Link className="eph-btn eph-btn-small" href={`/ephelion/record?speech=${encodeURIComponent(s.id)}`}>
          {W.record}
        </Link>
      </footer>
    </article>
  );
}

export function EphelionLanding({ fallback, signedOut, learn }: { fallback: React.ReactNode; signedOut: React.ReactNode; learn: LearnMoreView | null }) {
  const auth = useAnySignIn();
  const [status, setStatus] = useState<Status | 'none' | null>(null);
  const [learnOpen, setLearnOpen] = useState(false);
  const speechesRef = useRef<HTMLElement>(null);
  const load = async () => {
    const r = await authFetch('/api/voice/status', { cache: 'no-store' }).catch(() => null);
    setStatus(r?.ok ? ((await r.json()) as Status) : 'none');
  };
  useEffect(() => {
    if (auth.kind !== 'signed-in') return;
    void load();
  }, [auth.kind]);
  if (auth.kind === 'signed-out') return <>{signedOut}</>;
  if (status === 'none') return <>{fallback}</>;
  if (auth.kind !== 'signed-in' || !status) return <div className="eph-wait" aria-busy="true" />;

  // One AI reading per card: the first voice (in the voices' order) that has one for this speech.
  const order = status.choices.map((c) => c.presetId);
  const nameOf = (p: string) => status.choices.find((c) => c.presetId === p)?.name ?? null;
  const readingFor = (sid: string) =>
    status.readings.filter((r) => r.speechId === sid).sort((a, b) => order.indexOf(a.presetId) - order.indexOf(b.presetId))[0] ?? null;
  const bookMinutes = Math.round((status.speeches.find((s) => s.label.kind === 'book')?.maxSeconds ?? 180) / 60);
  const toSpeeches = () => {
    setLearnOpen(false);
    requestAnimationFrame(() => speechesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const learnBody = learn && (
    <div className="eph-learn">
      <div className="eph-learn-head">
        <h2>{W.learnTitle}</h2>
        <button type="button" className="eph-btn eph-btn-quiet eph-btn-small" onClick={toSpeeches}>
          {W.back}
        </button>
      </div>
      <LearnMoreParts learn={learn} />
    </div>
  );

  return (
    <div className="eph-wrap">
    <main className="eph">
      <section className="eph-left">
        <div className="eph-hero">
          <a className="eph-image" href={EPHELION_IMAGE.entry} title={EPHELION_IMAGE.credit}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={EPHELION_IMAGE.src} alt={EPHELION_IMAGE.alt} style={EPHELION_IMAGE.position ? { objectPosition: EPHELION_IMAGE.position } : undefined} />
          </a>
          <div className="eph-hero-text">
            <p className="eph-meta eph-up">{W.kicker}</p>
            <h1>{W.title}</h1>
            <div className="eph-intro">
              <EphelionIntroLead />
            </div>
            {learn && (
              <button type="button" className="eph-link" aria-expanded={learnOpen} onClick={() => setLearnOpen((o) => !o)}>
                {W.learn} <span aria-hidden="true">{learnOpen ? '⌃' : '›'}</span>
              </button>
            )}
            {learnOpen && <div className="eph-learn-inline">{learnBody}</div>}
            <div className="eph-two">
              <Link className="eph-btn" href="/ephelion/record">
                {W.record}
              </Link>
              <button type="button" className="eph-btn eph-btn-quiet" onClick={toSpeeches}>
                <span className="eph-wide">{W.listen}</span>
                <span className="eph-narrow">{W.listenShort}</span>
              </button>
            </div>
          </div>
        </div>
        <p className="eph-under">{W.under(bookMinutes)}</p>
        {/* When submissions close (VOICE.closes, Nate 2026-12-04), or that they have. */}
        {/* Part A, the poidh bounty (Nate, 2026-12-04): how to enter while open; after the close, that recording stays open. */}
        <PartABox showClosed />
        {/* Part B (Nate, 2026-12-13): its line and link, while it is open to everyone signed in. DRAFT words (PART_B_WORDS). */}
        {PART_B.open && (
          <p className="eph-under" data-slot="part-b-link">
            {PART_B_WORDS.line}{' '}
            <Link href="/storyboard/part-b">{PART_B_WORDS.link} ›</Link>
          </p>
        )}
        {/* Part B's poidh bounty (Nate, 2026-12-16): how to enter while open; after the close, one line. */}
        {PART_B.open && <PartBBountyBox showClosed />}
        {/* Everyone's published storyboards (Nate, 2026-12-17). */}
        {PART_B.open && <PublishedStoryboards className="eph-pbl" />}
        {/* No credit line under the page (Nate, 2026-12-05: "we don't need it"); the picture links to its own page, with its credit and recipe. */}
      </section>
      <aside className="eph-right" ref={speechesRef}>
        {/* Desktop: Learn more takes the right column's place; a phone keeps the cards below and opens it in place. */}
        {learnOpen && learnBody && <div className="eph-learn-side">{learnBody}</div>}
        <div className={learnOpen ? 'eph-speeches eph-hide-wide' : 'eph-speeches'}>
          <h2>{W.speechesTitle}</h2>
          <p className="eph-muted eph-note">{W.speechesNote}</p>
          {status.speeches.map((s) => {
            const r = readingFor(s.id);
            const first = status.choices.find((c) => c.saved);
            const make = !r && status.canMakeReadings && first ? <MakeReading s={s} choice={first} credits={Math.ceil(s.characters * status.limits.readingCreditsPerChar)} onMade={() => void load()} /> : null;
            return <SpeechCard key={s.id} s={s} reading={r} voice={r ? nameOf(r.presetId) : null} make={make} takes={status.takes?.[s.id] ?? []} />;
          })}
        </div>
      </aside>
    </main>
    </div>
  );
}
