'use client';

import Link from 'next/link';
import NotFound from 'next/dist/client/components/builtin/not-found';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { authFetch, useAuth, useSocialSession, useWalletSession } from '~/lib/client-auth';
import { shuffleFresh } from '~/lib/challenge/shuffle';
import type { MakeView } from '~/lib/challenge/make';
import { flowKeys, saveDraft, type FlowDraft } from '~/lib/challenge/flow-storage';
import { AiTag } from './ai-tag';
import { ConsentScreen, PublishedTextField } from './publish-words';
import { SignInChoices } from './sign-in-choices';
import { StyleExamples } from './style-examples';
import { useChallengeModel } from './challenge-model-row';
import { flowPaths, type RemixFlow } from '~/lib/character-remix';
import { oneCharacterProblem } from '~/lib/challenge/one-character';
import { withReset } from '~/lib/challenge/model-wording';
import { parseQuotes } from '~/lib/images/lettering';
import { LetteringMismatch, LetteringWarning, WordsToDraw, mismatchOf, type Mismatch } from './lettering';

/**
 * The remix screen, /challenge/make?from=<version> (owner, 2026-11-05; simplified 2026-11-08, the simpler challenge).
 * The picture tapped, small, is the reference (nothing of its old prompt is shown or kept). Then:
 * - ONE box, "Change {Name}: clothes, colours, age, pose…" (a PublishedTextField: the publication line under it, P1);
 * - the Style row: the presets and the site's published styles (from the server), "Random" (the server draws one of
 *   the published styles when the picture is made, and the recipe records both) and "Write your own" (a short box, also
 *   a PublishedTextField: its words go into the prompt, which is published, and through the prompt check). It starts
 *   on the picture's own style when it has one, else the first. Each published style shows its display label
 *   (STYLE_LABELS: "Mood" as "Moody graphic novel"), and "See examples" under the row opens StyleExamples (owner,
 *   2026-11-12);
 * - the Model row: one chip per model the server lists (src/lib/challenge/models.ts), today one;
 * - Make it.
 * While the moments are on (CHALLENGE.moments; off since 2026-11-08), the server also sends the fifteen moments and the
 * screen shows their strip and "Surprise me", which draws one of them afresh, unweighted (P5g's fourth exception:
 * `shuffleFresh(MOMENTS.filter((m) => m.id !== moment))`, the list the server sent, all but the one chosen), and the
 * chosen moment's quote, word for word with its block. With them off the server sends none, and none of it shows.
 *
 * Navigation: one URL per step. Make it pushes the preview (/challenge/make/<draft>). "‹ Back" is the browser's back;
 * "✕" goes to /challenge at this character. The words are kept for this picture in this tab (sessionStorage), so going
 * back finds them as typed. Once a picture made here is published, coming back here goes to the hub instead.
 *
 * Every word comes from the server's answer (src/lib/challenge/make-wording.ts); none lives in this script.
 *
 * Layout, redesign D (Claude Design's handoff, screen 3, 2026-11-12): from 1024px a full-height page, the picture large
 * on the left (with its AI label and "The picture of {name} you start from"), and a 520px panel on the right: "Remixing
 * {name}", the box, the Style row (a fieldset of toggle chips, "See examples" under it), the Model row (one option per
 * model: its name, then its maker and open/closed), its body scrolling over the MakeBar ("Make it" and what it uses of
 * today's pictures; errors inline above it). Under 1024px one column; under 768px the MakeBar is pinned to the bottom of
 * the screen and the Style chips scroll sideways. A closed pick's notice is a modal dialog (a bottom sheet on phones).
 */
type Wording = { version: string; line: string; title: string; text: string[]; sha256: string };
type StyleSel = string; // 'same' (the default), a listed style's id, 'random' or 'own'

export function ChallengeMake({ flow = 'challenge' }: { flow?: RemixFlow } = {}) {
  // The challenge's screen (as before) or the standing tool's ("Remix a character"): the same screen, its own addresses.
  const P = flowPaths(flow);
  const router = useRouter();
  const q = useSearchParams();
  const from = q.get('from') ?? '';
  const moment = q.get('moment');
  const auth = useAuth();
  const social = useSocialSession();
  const wallet = useWalletSession();
  const signedIn = auth.kind === 'signed-in' || social !== null || wallet !== null;
  const [view, setView] = useState<MakeView | null | 'missing'>(null);
  const [words, setWords] = useState('');
  const [styleSel, setStyleSel] = useState<StyleSel | null>(null);
  const [ownStyle, setOwnStyle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  const [consent, setConsent] = useState<Wording | null>(null);
  // Lettering (part C): a picture whose words were read back wrong; nothing was kept, and the only way on is Try again.
  const [mismatch, setMismatch] = useState<Mismatch | null>(null);
  // The Model row (branch challenge-models): the server's list for this visitor; a closed pick waits for its maker's
  // notice and, once per device, the 18+ box; a wallet account sees why closed models aren't offered.
  const loaded = view && view !== 'missing' ? (view as MakeView & { modelsNote?: string | null; picturesLeft?: number | null; defaultModel?: string | null; capLine?: { text: string; resetAt: string } | null; notFree?: string | null }) : null;
  const mc = useChallengeModel(loaded?.models, loaded?.modelsNote ?? null, loaded?.defaultModel ?? null);
  // The latest make, for the notice asked at "Make it": answered, it makes the picture with the words as they are then.
  const makeRef = useRef<() => void>(() => {});
  // The notice opens under the Model row, right above "Make it"; the page isn't scrolled (owner, 2026-11-07).

  useEffect(() => {
    if (!from) return setView('missing');
    // A picture made from this one was published: back here goes to the hub (publish replaced the preview).
    const k = flowKeys(from);
    try {
      if (sessionStorage.getItem(k.published)) {
        sessionStorage.removeItem(k.published);
        sessionStorage.removeItem(k.words);
      } else setWords(sessionStorage.getItem(k.words) ?? '');
    } catch {}
    authFetch(`/api/challenge/make?from=${encodeURIComponent(from)}`)
      .then(async (r) => (r.ok ? ((await r.json()) as MakeView) : 'missing'))
      .then((v) => {
        setView(v);
        if (v !== 'missing') {
          setStyleSel(v.defaultStyle ?? 'same');
        }
      })
      .catch(() => setView('missing'));
  }, [from]);

  const MOMENTS = view && view !== 'missing' ? view.moments : [];
  const chosen = MOMENTS.find((m) => m.id === moment) ?? null;
  const go = (id: string) => router.replace(`${P.make(from)}&moment=${encodeURIComponent(id)}`, { scroll: false });
  const surprise = () => {
    const next = shuffleFresh(MOMENTS.filter((m) => m.id !== moment))[0];
    if (next) go(next.id);
  };
  // Only while the moments are on: a remix keeps its picture's moment; a base gets a "Surprise me" draw, shown as chosen.
  useEffect(() => {
    if (!view || view === 'missing' || chosen || !view.moments.length) return;
    if (view.source.moment && view.moments.some((m) => m.id === view.source.moment)) go(view.source.moment);
    else surprise();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, moment]);
  // The chosen chip in view in the strip (it scrolls sideways).
  useEffect(() => {
    const strip = document.querySelector<HTMLElement>('.mk-strip');
    const chip = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && chip) strip.scrollLeft = chip.offsetLeft - (strip.clientWidth - chip.clientWidth) / 2;
  }, [moment, view]);
  useEffect(() => {
    try {
      if (from) sessionStorage.setItem(flowKeys(from).words, words);
    } catch {}
  }, [from, words]);

  if (view === 'missing') return <NotFound />;
  if (!view) return <div className="mk-page" aria-busy="true" />;
  const w = view.w;
  const hub = P.hub(view.source.character);
  const momentsOn = view.moments.length > 0;
  const hasPublished = view.styles.some((s) => s.kind === 'published');
  const style = styleSel === 'same' ? { kind: 'same' as const } : styleSel === 'random' ? { kind: 'random' as const } : styleSel === 'own' ? { kind: 'own' as const, text: ownStyle } : styleSel ? { kind: 'style' as const, id: styleSel } : null;
  const model = mc.chosen;
  // Lettering (part C): the words in double quotation marks, as they would be drawn; only a closed model draws them.
  const L = view.lettering;
  const parsed = parseQuotes(words);
  const phrases = parsed.ok ? parsed.phrases : [];
  const openWithWords = phrases.length > 0 && Boolean(model?.open);

  const make = async () => {
    if (momentsOn && !chosen) return setError(w.noMoment);
    if (!words.trim()) return setError(w.noWords);
    if (!momentsOn && !style) return setError(w.noStyle);
    if (style?.kind === 'own' && !style.text.trim()) return setError(w.ownEmpty);
    if (!model) return setError(w.noModel);
    // Quoted words: within the cap, and never with the open model (the server refuses both too, before any spend).
    if (!parsed.ok) return setError(parsed.error);
    if (openWithWords) return setError(L.openRefused);
    // One character per picture (owner, 2026-11-09): said here before any notice or request; the server refuses it too.
    const second = oneCharacterProblem(words, view.source.character);
    if (second) return setError(second);
    // A closed default's first picture on this device: its maker's notice and the 18+ box, under the Model row, first.
    if (!mc.readyNow()) return mc.askFirst(() => makeRef.current()) ? setError(null) : setError(w.noModel);
    setBusy(true);
    setError(null);
    setMismatch(null);
    const body = momentsOn ? { from, moment: chosen!.id, words, ...mc.body() } : { from, words, style, ...mc.body() };
    const r = await authFetch('/api/challenge/make', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const out = (await r?.json().catch(() => ({}))) as { ticket?: string; image?: string; prompt?: string; style?: string | null; setting?: { id: string; text: string; blocks: string[] } | null; lettering?: FlowDraft['lettering']; error?: string; reason?: string; resetAt?: string; asked?: string[]; read?: string[]; reader?: string };
    setBusy(false);
    // The words came out wrong (or couldn't be read back): nothing was kept; the screen shows what was read, and Try again.
    const wrong = mismatchOf(out);
    if (wrong) return setMismatch(wrong);
    if (r?.status === 403 && out.reason === 'consent') {
      const c = await authFetch('/api/consent').catch(() => null);
      if (c?.ok) setConsent(((await c.json()) as { wording: Wording }).wording);
      return;
    }
    // A refusal naming when closed models come back: written here in the visitor's own time (the server sends the instant).
    if (!r?.ok || !out.ticket || !out.image) return setError(out.error ? withReset(out.error, out.resetAt) : 'Could not make it');
    const draft: FlowDraft = {
      id: crypto.randomUUID(), from, character: view.source.character, name: view.source.name, sourceUrl: view.source.url,
      moment: chosen ? { id: chosen.id, title: chosen.title, chip: chosen.chip } : null, words, style: momentsOn ? null : style, modelId: model.id, styleLine: out.style ?? null, setting: out.setting ?? null,
      ticket: out.ticket, image: out.image, prompt: out.prompt ?? '', model: model.chip, w,
      ...(out.lettering ? { lettering: out.lettering, letteringW: L } : {}),
    };
    if (!saveDraft(draft)) return setError('Could not keep the picture in this tab. Try again.');
    router.push(P.preview(draft.id));
  };
  makeRef.current = () => void make();
  const agree = async () => {
    const r = await authFetch('/api/consent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sha256: consent?.sha256 }) });
    if (r.ok) {
      setConsent(null);
      void make();
    }
  };

  // Under "Make it" (redesign D): what this picture uses of today's pictures, and how many are left when the server knows.
  const left = loaded?.picturesLeft;
  // Why no Make it: the account has no free count (freeFor's own line), else the day's pictures are used up.
  const notFree = loaded?.notFree ?? null;
  const noneLeft = left === 0 && !notFree;
  const blocked = signedIn && (notFree !== null || noneLeft);
  const uses = model ? `${w.uses.replace('{n}', String(model.countsAs))}${typeof left === 'number' ? ` · ${w.left.replace('{n}', String(left))}` : ''}` : null;

  // Redesign D (Claude Design's handoff, screen 3): on a wide screen the picture fills the left and the form is a panel on
  // the right, its body scrolling over the bar with "Make it"; on a phone one column, the bar pinned to the bottom.
  return (
    <div className="mk-page mk-d" data-step="remix">
      <nav className="mk-bar">
        <button type="button" className="mk-back" onClick={() => router.back()}>
          {w.back}
        </button>
        <Link className="mk-back-name" href={P.character(view.source.character)}>
          ← {view.source.name}
        </Link>
        <h1 className="mk-title">{w.remixing}</h1>
        <Link className="mk-close" href={hub} aria-label={w.close}>
          ✕
        </Link>
      </nav>
      <div className="mk-pictures">
        <figure className="mk-figure">
          <div className="mk-frame">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="mk-picture mk-source" src={view.source.url} alt={w.pictureAlt} />
            <span className="mk-ai">
              <AiTag />
            </span>
          </div>
          <figcaption className="mk-cap">{w.picture}</figcaption>
        </figure>
      </div>
      <div className="mk-panel">
        <PublishedTextField id="mk-words" label={w.wordsLabel} value={words} onChange={setWords} rows={3} maxLength={600} placeholder={w.wordsPlaceholder || undefined} />
        {/* Lettering (part C): the words in quotation marks, as they would be drawn, or why they can't be. */}
        <WordsToDraw parsed={parsed} w={L} refused={openWithWords} />
        {momentsOn && (
          <section className="mk-moments" aria-labelledby="mk-moment">
            <div className="mk-moment-head">
              <h2 id="mk-moment" className="cc-head">
                {w.moment}
              </h2>
              <button type="button" className="cc-chip mk-surprise" onClick={surprise}>
                {w.surprise} <span aria-hidden="true">⟳</span>
              </button>
            </div>
            <ul className="mk-strip" role="list" aria-label={w.momentsBy}>
              {MOMENTS.map((m) => (
                <li key={m.id}>
                  <button type="button" className="cc-chip" aria-pressed={m.id === moment} data-moment={m.id} onClick={() => go(m.id)}>
                    {m.title} <span className="cc-chip-ch">· {m.chip}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!momentsOn && (
          <section className="mk-styles" aria-labelledby="mk-style">
            <fieldset className="mk-set">
              <legend id="mk-style" className="mk-legend">
                {w.style}
              </legend>
              <ul className="mk-chips" role="list">
                <li>
                  <button type="button" className="cc-chip" aria-pressed={styleSel === 'same'} data-style="same" onClick={() => setStyleSel('same')}>
                    {w.sameStyle}
                  </button>
                </li>
                {view.styles.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="cc-chip" aria-pressed={styleSel === s.id} data-style={s.id} onClick={() => setStyleSel(s.id)}>
                      {s.label}
                    </button>
                  </li>
                ))}
                {hasPublished && (
                  <li>
                    <button type="button" className="cc-chip" aria-pressed={styleSel === 'random'} data-style="random" onClick={() => setStyleSel('random')}>
                      {w.random} <span aria-hidden="true">⟳</span>
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="cc-chip" aria-pressed={styleSel === 'own'} data-style="own" onClick={() => setStyleSel('own')}>
                    {w.ownStyle}
                  </button>
                </li>
              </ul>
              {styleSel === 'own' && <PublishedTextField id="mk-own-style" label={w.ownStyleLabel} value={ownStyle} onChange={setOwnStyle} rows={1} maxLength={view.ownStyleMax} />}
            </fieldset>
            {/* "See examples" (owner, 2026-11-12): each published style's name, words and samples; tapping one picks it. */}
            <StyleExamples styles={view.examples} w={w} selected={styleSel} onPick={setStyleSel} />
          </section>
        )}
        <section className="mk-model" aria-labelledby="mk-model-head">
          <fieldset className="mk-set">
            <legend id="mk-model-head" className="mk-legend">
              {w.model}
            </legend>
            {/* One option per model the server lists: its name, then "maker · open/closed" (the server's chip, split). */}
            <ul className="mk-models" role="list" data-slot="model-choice">
              {view.models.map((m) => {
                const tag = m.chip.startsWith(`${m.label} · `) ? m.chip.slice(m.label.length + 3) : null;
                return (
                  <li key={m.id}>
                    <button type="button" className="cc-chip mk-model-chip" aria-pressed={model?.id === m.id} data-model={m.id} onClick={() => mc.pick(m)}>
                      {tag ? (
                        <>
                          <span className="mk-model-name">{m.label}</span>
                          <span className="sr-only"> · </span>
                          <span className="mk-model-tag">{tag}</span>
                        </>
                      ) : (
                        <span className="mk-model-name">{m.chip}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          {/* A closed pick: its maker's notice (and the 18+ box the first time on this device) as a dialog, then its line. */}
          {mc.notice}
          {model && !model.open && !mc.notice && <p className="mk-model-meta" data-slot="model-meta">{mc.meta(model)}</p>}
          {!mc.notice && !notFree && mc.tooFew(loaded?.picturesLeft) && <p className="dz-muted mk-model-few" data-slot="model-too-few">{mc.tooFew(loaded?.picturesLeft)}</p>}
          {mc.note && <p className="dz-muted mk-model-note" data-slot="model-note">{mc.note}</p>}
          {/* Today's closed spending limit reached: the row started on FLUX; the line, with {reset} in the visitor's time. */}
          {loaded?.capLine && !mc.notice && <p className="dz-muted mk-model-cap" data-slot="model-cap">{withReset(loaded.capLine.text, loaded.capLine.resetAt)}</p>}
        </section>
        {momentsOn && (
          <section className="mk-moment-words" aria-label={w.momentsBy}>
            <p className="dz-muted mk-by">{w.momentsBy}</p>
            {chosen && (
              <div className="mk-quotes" aria-live="polite">
                {chosen.quotes.map((x) => (
                  <blockquote key={x.block} className="cc-quote" cite={x.href}>
                    <p>{x.text}</p>
                    <p className="cc-quote-foot">
                      <span className="cc-block">{x.block}</span>{' '}
                      <a href={x.href} target="_blank" rel="noopener">
                        {w.readIt}
                      </a>
                    </p>
                  </blockquote>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
      {/* The MakeBar: errors and limits inline above it, today's messages. */}
      <div className="mk-makebar">
        {/* Before Make it, whenever quoted words go to a closed model: words can come out wrong, and a redo uses a picture. */}
        {phrases.length > 0 && model && !model.open && !mismatch && <LetteringWarning w={L} />}
        {error && (
          <p className="ia-note mk-error" role="alert">
            {error}
          </p>
        )}
        {mismatch ? (
          // Option a (owner, 2026-11-22): a mismatch is never kept; Try again is the only way on.
          <LetteringMismatch m={mismatch} w={L} busy={busy} onTryAgain={() => void make()} />
        ) : blocked ? (
          // No Make it (owner, 2026-11-16): an account without the free count says why (its own line; waiting won't help),
          // else the day's pictures are used up, said plainly.
          notFree ? (
            <p className="mk-none-left" data-slot="not-free" role="status">
              {notFree}
            </p>
          ) : (
            <p className="mk-none-left" data-slot="none-left" role="status">
              {withReset(w.noneLeft, null)}
            </p>
          )
        ) : signedIn ? (
          // Pressing it keeps the focus where it is: while typing the bar sits in place under the fields, and moving the focus
          // off the box would put the bar back at the bottom mid-press, so the press would miss it (390 wide, 2026-11-16).
          <button type="button" className="rl-remix mk-make" onMouseDown={(e) => e.preventDefault()} onClick={make} disabled={busy}>
            {busy ? w.making : w.makeIt}
          </button>
        ) : (
          <>
            {signIn && <SignInChoices wallet={false} />}
            <button type="button" className="rl-remix mk-make" aria-expanded={signIn} onClick={() => setSignIn((s) => !s)}>
              {w.signIn}
            </button>
          </>
        )}
        {uses && !blocked && <p className="mk-uses">{uses}</p>}
      </div>
      {consent && <ConsentScreen wording={consent} name={auth.kind === 'signed-in' ? (auth.username ?? null) : null} onAgree={agree} onCancel={() => setConsent(null)} error={null} />}
    </div>
  );
}
