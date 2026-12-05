'use client';
import { useEffect, useState } from 'react';
import { PART_A, partAOpen } from '~/lib/voice/part-a';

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
export function CopyTakeLink({ path, buttonClass = 'eph-btn eph-btn-quiet eph-btn-small' }: { path: string; buttonClass?: string }) {
  const [done, setDone] = useState(false);
  const [url, setUrl] = useState(`https://snowmoon.party${path}`);
  useEffect(() => setUrl(`${window.location.origin}${path}`), [path]);
  return (
    <div className="copy-link" data-slot="copy-link">
      {/* The link as text, not a text box (nothing typed here is published): one tap selects it all. */}
      <code className="copy-link-url" aria-label="The take’s link">{url}</code>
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
        {done ? PART_A.copied : PART_A.copy}
      </button>
    </div>
  );
}
