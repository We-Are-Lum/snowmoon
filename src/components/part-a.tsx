'use client';
import { useEffect, useState } from 'react';
import { PART_A, partAOpen, SHARE_TAKE } from '~/lib/voice/part-a';
import { inMiniApp } from '~/lib/client-auth';
import { sdk } from '@farcaster/miniapp-sdk';

/**
 * "Enter Part A" (Nate, 2026-12-04): the two-link rule, the closing date and the poidh bounty, while it is open; after
 * the close, the line saying it closed and that recording stays open (`showClosed`), or nothing.
 */
export function PartABox({ showClosed = false }: { showClosed?: boolean }) {
  if (!partAOpen())
    return showClosed ? (
      <p className="eph-under" data-slot="part-a-closed">
        {PART_A.closed}
      </p>
    ) : null;
  return (
    <section className="part-a" data-slot="part-a" aria-labelledby="part-a-h">
      <h3 id="part-a-h">{PART_A.head}</h3>
      <p>{PART_A.rule}</p>
      <p className="eph-meta">{PART_A.closes}</p>
      <p>
        <a href={PART_A.url} target="_blank" rel="noopener noreferrer">
          {PART_A.link}
        </a>
      </p>
    </section>
  );
}

/** The take's link, shown and copied in one tap (Nate, 2026-12-04: "Make the take's link easy to copy"). */
/** `words`: another thing's link (Part B's storyboard, 2026-12-15); a take's own words otherwise. */
export type LinkWords = { head: string; text: (speech: string) => string; on: (network: string) => string; copy: string; field: string };
export function CopyTakeLink({ path, buttonClass = 'eph-btn eph-btn-quiet eph-btn-small', words }: { path: string; buttonClass?: string; words?: Pick<LinkWords, 'copy' | 'field'> }) {
  const [done, setDone] = useState(false);
  const [url, setUrl] = useState(`https://snowmoon.party${path}`);
  useEffect(() => setUrl(`${window.location.origin}${path}`), [path]);
  return (
    <div className="copy-link" data-slot="copy-link">
      {/* The link as text, not a text box (nothing typed here is published): one tap selects it all. */}
      <code className="copy-link-url" aria-label={words?.field ?? 'The take’s link'}>{url}</code>
      <button
        type="button"
        className={buttonClass}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setDone(true);
          } catch {
            /* copying refused: the link is selected in the field above */
          }
        }}
      >
        {done ? PART_A.copied : (words?.copy ?? PART_A.copy)}
      </button>
    </div>
  );
}

/**
 * Share a take (Nate, 2026-12-05): Farcaster (inside the Farcaster app, its own compose; on the web, farcaster.xyz's
 * compose page), Bluesky, Lens (Hey) and X, each prefilled with the line and the take's link, as the remix challenge's
 * share does: links to each network's own page, no script or request of theirs on ours (P6a). Then the link to copy.
 */
export function ShareTake({ path, speech, buttonClass = 'eph-btn eph-btn-quiet eph-btn-small', withCopy = true, words }: { path: string; speech: string; buttonClass?: string; withCopy?: boolean; words?: LinkWords }) {
  const W = words ?? { head: SHARE_TAKE.head, text: SHARE_TAKE.text, on: SHARE_TAKE.on, copy: PART_A.copy, field: 'The take’s link' };
  const [url, setUrl] = useState(`https://snowmoon.party${path}`);
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    setUrl(`${window.location.origin}${path}`);
    void inMiniApp().then(setInApp, () => setInApp(false));
  }, [path]);
  const text = W.text(speech);
  const farcaster = (() => {
    const u = new URL('https://farcaster.xyz/~/compose');
    u.searchParams.set('text', text);
    u.searchParams.append('embeds[]', url);
    return u.toString();
  })();
  const links: [string, string][] = [
    ['Bluesky', `https://bsky.app/intent/compose?${new URLSearchParams({ text: `${text} ${url}` })}`],
    ['Lens', `https://hey.xyz/?${new URLSearchParams({ text: `${text} ${url}` })}`],
    ['X', `https://x.com/intent/post?${new URLSearchParams({ text, url })}`],
  ];
  return (
    <section className="share-take" data-slot="share-take" aria-labelledby="share-take-h">
      <h3 id="share-take-h">{W.head}</h3>
      <div className="share-take-row">
        {inApp ? (
          <button type="button" className={buttonClass} onClick={() => void sdk.actions.composeCast({ text, embeds: [url] }).catch(() => null)} aria-label={W.on('Farcaster')}>
            Farcaster
          </button>
        ) : (
          <a className={buttonClass} href={farcaster} target="_blank" rel="noopener noreferrer" aria-label={W.on('Farcaster')}>
            Farcaster
          </a>
        )}
        {links.map(([name, href]) => (
          <a key={name} className={buttonClass} href={href} target="_blank" rel="noopener noreferrer" aria-label={W.on(name)}>
            {name}
          </a>
        ))}
      </div>
      {withCopy && <CopyTakeLink path={path} buttonClass={buttonClass} words={words ? { copy: words.copy, field: words.field } : undefined} />}
    </section>
  );
}
