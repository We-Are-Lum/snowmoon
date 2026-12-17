'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PUBLISHED_LIST as W } from '~/lib/voice/part-b-words';
import '~/styles/published-storyboards.css';

/**
 * "Published storyboards" (Nate, 2026-12-17): the live published Part B storyboards, newest first, each with its first
 * picture (made with AI, so labelled), its speech, its maker and a link to its page; a filter by speech. From GET
 * /api/voice/part-b/published (public), 24 at a time.
 */
type Item = { id: string; href: string; speechId: string; title: string; maker: string | null; publishedAt: string; picture: string | null; label: string | null };

export function PublishedStoryboards({ className = '' }: { className?: string }) {
  const [speech, setSpeech] = useState<string | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [speeches, setSpeeches] = useState<{ id: string; title: string }[]>([]);
  const [more, setMore] = useState(false);
  const load = async (s: string | null, before: string | null) => {
    const q = new URLSearchParams();
    if (s) q.set('speech', s);
    if (before) q.set('before', before);
    const r = await fetch(`/api/voice/part-b/published?${q}`, { cache: 'no-store' }).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { items: Item[]; speeches: { id: string; title: string }[]; more: boolean }) : { items: [], speeches: [], more: false };
    setSpeeches(j.speeches);
    setMore(j.more);
    setItems((prev) => (before && prev ? [...prev, ...j.items] : j.items));
  };
  useEffect(() => {
    setItems(null);
    void load(speech, null);
  }, [speech]);
  return (
    <section className={`pbl ${className}`} aria-labelledby="pbl-h" data-slot="published-storyboards">
      <h2 id="pbl-h">{W.head}</h2>
      {speeches.length > 1 && (
        <div className="pbl-filter" role="group" aria-label={W.filter}>
          <button type="button" aria-pressed={speech === null} onClick={() => setSpeech(null)}>{W.all}</button>
          {speeches.map((s) => (
            <button key={s.id} type="button" aria-pressed={speech === s.id} onClick={() => setSpeech(s.id)}>{s.title}</button>
          ))}
        </div>
      )}
      {items === null ? (
        <p className="pbl-note">…</p>
      ) : items.length === 0 ? (
        <p className="pbl-note">{speech ? W.noneFor : W.none}</p>
      ) : (
        <ul className="pbl-list">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={i.href} className="pbl-card" data-storyboard={i.id}>
                <span className="pbl-pic">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.picture ? <img src={i.picture} alt={i.label ? `${i.label} (AI)` : ''} loading="lazy" /> : null}
                  <span className="pbl-ai">AI</span>
                </span>
                <span className="pbl-text">
                  <strong>{i.title}</strong>
                  <span>{W.by(i.maker)} · {i.publishedAt.slice(0, 10)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {items && more && (
        <button type="button" className="pbl-more" onClick={() => void load(speech, items[items.length - 1]?.publishedAt ?? null)}>{W.more}</button>
      )}
    </section>
  );
}
