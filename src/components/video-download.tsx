'use client';
import { useEffect, useState } from 'react';
import { authFetch } from '~/lib/client-auth';
import { VIDEO_WORDS as W } from '~/lib/voice/video-wording';

/**
 * Download a published take's or Part B storyboard's video (Nate, 2026-12-15), beside its Share buttons: the file is made
 * once, on the site's servers, right after publishing; until it is there, a line says so and the page asks again every
 * few seconds. After a while, its owner may ask for it to be made (a video that failed, or a take from before videos).
 */
export function VideoDownload({ kind, id, buttonClass, note }: { kind: 'take' | 'part-b'; id: string; buttonClass: string; note: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'asking' | 'making' | 'ready' | 'stuck' | 'gone'>('asking');
  useEffect(() => {
    let stop = false;
    let tries = 0;
    const ask = async () => {
      const r = await fetch(`/api/voice/video?kind=${kind}&id=${encodeURIComponent(id)}`, { cache: 'no-store' }).catch(() => null);
      if (stop) return;
      if (r?.status === 404) return setState('gone');
      const j = r?.ok ? ((await r.json()) as { url: string | null }) : { url: null };
      if (j.url) {
        setUrl(j.url);
        return setState('ready');
      }
      tries++;
      // About two minutes of asking, then the owner can ask for it to be made.
      if (tries >= 16) return setState('stuck');
      setState('making');
      setTimeout(() => void ask(), 8000);
    };
    void ask();
    return () => void (stop = true);
  }, [kind, id, state === 'asking']); // eslint-disable-line react-hooks/exhaustive-deps
  const retry = async () => {
    setState('making');
    const r = await authFetch('/api/voice/video', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, id }) }).catch(() => null);
    if (!r?.ok) return setState('stuck');
    setState('asking');
  };
  if (state === 'gone') return null;
  return (
    <div className="video-download" data-slot="video-download" data-state={state}>
      <p className="pb-small">{note}</p>
      {state === 'ready' && url ? (
        <a className={buttonClass} href={url} download>
          {W.download}
        </a>
      ) : state === 'stuck' ? (
        <>
          <p className="pb-small">{W.failed}</p>
          <button type="button" className={buttonClass} onClick={() => void retry()}>
            {W.retry}
          </button>
        </>
      ) : (
        <p className="pb-small" role="status">{W.making}</p>
      )}
    </div>
  );
}
