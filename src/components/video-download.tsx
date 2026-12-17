'use client';
import { useEffect, useState } from 'react';
import { sdk } from '@farcaster/miniapp-sdk';
import { authFetch, inMiniApp } from '~/lib/client-auth';
import { VIDEO_WORDS as W } from '~/lib/voice/video-wording';

/**
 * A published Part B storyboard's video, for its maker (Nate, 2026-12-16): one big button that is always there.
 * - While the video is made (once, on the site's server, right after publishing): the button, greyed, "Making your
 *   video…", a moving bar, and "Usually under a minute. You can stay here or come back."; the page asks again every few
 *   seconds.
 * - Ready: inside the Farcaster app, which can't save a file, "Open the video" opens it in the phone's browser (the
 *   file is served as a download there); on a phone whose share sheet takes a file, "Save or share the video" hands it
 *   to the sheet (Photos, or a post), with the plain download under it; anywhere else, "Download the video". The file
 *   is served with Content-Disposition: attachment, so a tap downloads it where the browser allows.
 * - Not made after 5 minutes 10 seconds (just over the server's limit): "The video couldn't be made." and, for its
 *   maker, "Try again".
 * `ownerOnly`: shown only to its maker (the storyboard's public page); the board is its maker's already.
 */
type State = 'asking' | 'making' | 'ready' | 'stuck' | 'gone' | 'hidden';

const absolute = (u: string) => new URL(u, window.location.href).toString();
const fileName = (u: string) => decodeURIComponent(u.split('/').slice(-2, -1)[0] ?? 'storyboard').slice(0, 8);

export function VideoDownload({ kind, id, buttonClass, note, ownerOnly = false, lead }: { kind: 'part-b'; id: string; buttonClass: string; note: string; ownerOnly?: boolean; lead?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<State>('asking');
  const [round, setRound] = useState(0);
  const [app, setApp] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    void inMiniApp().then(setApp, () => setApp(false));
    // A phone whose share sheet takes a file (iOS Safari, Android Chrome): offer it first.
    try {
      const probe = new File([new Uint8Array(1)], 'v.mp4', { type: 'video/mp4' });
      setCanShare(window.matchMedia('(pointer: coarse)').matches && typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] }));
    } catch {
      setCanShare(false);
    }
  }, []);
  useEffect(() => {
    let stop = false;
    let tries = 0;
    const ask = async () => {
      const r = await authFetch(`/api/voice/video?kind=${kind}&id=${encodeURIComponent(id)}`, { cache: 'no-store' }).catch(() => null);
      if (stop) return;
      if (r?.status === 404) return setState('gone');
      const j = r?.ok ? ((await r.json()) as { url: string | null; mine?: boolean }) : { url: null, mine: false };
      if (ownerOnly && !j.mine) return setState('hidden');
      if (j.url) {
        setUrl(j.url);
        return setState('ready');
      }
      tries++;
      // Just over the server's 5-minute limit (maxDuration 300 on the routes that make a video; Nate, 2026-12-16): 62
      // asks, 5 s apart, so a slow video is never shown as failed, and made twice, while it is still being made.
      if (tries >= 62) return setState('stuck');
      setState('making');
      setTimeout(() => void ask(), 5000);
    };
    void ask();
    return () => void (stop = true);
  }, [kind, id, ownerOnly, round]);
  const retry = async () => {
    setState('making');
    const r = await authFetch('/api/voice/video', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, id }) }).catch(() => null);
    if (!r?.ok) return setState('stuck');
    setRound((n) => n + 1);
  };
  const share = async () => {
    if (!url) return;
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `snowmoon-storyboard-${fileName(url)}.mp4`, { type: 'video/mp4' });
      await navigator.share({ files: [file] });
    } catch (e) {
      // Closed without choosing: nothing more. Anything else: the plain download.
      if ((e as Error)?.name !== 'AbortError') window.location.href = url;
    }
  };
  if (state === 'gone' || state === 'hidden') return null;
  const big = `${buttonClass} video-big`;
  return (
    <div className="video-download" data-slot="video-download" data-state={state} data-way={app ? 'miniapp' : canShare ? 'share' : 'download'}>
      {lead && <p className="pb-note">{lead}</p>}
      <p className="pb-small">{note}</p>
      {state === 'ready' && url ? (
        app ? (
          <>
            <button type="button" className={big} onClick={() => void sdk.actions.openUrl(absolute(url)).catch(() => { window.location.href = url; })}>{W.openInBrowser}</button>
            <p className="pb-small">{W.openNote}</p>
          </>
        ) : canShare ? (
          <>
            <button type="button" className={big} onClick={() => void share()}>{W.share}</button>
            <a className="pb-small video-file" href={url} download>{W.file}</a>
          </>
        ) : (
          <a className={big} href={url} download>{W.download}</a>
        )
      ) : state === 'stuck' ? (
        <>
          <p className="pb-small">{W.failedShort}</p>
          <button type="button" className={big} onClick={() => void retry()}>{W.tryAgain}</button>
        </>
      ) : (
        <>
          <button type="button" className={big} disabled aria-busy="true">{W.makingButton}</button>
          <span className="video-bar" aria-hidden="true"><span /></span>
          <p className="pb-small" role="status">{W.wait}</p>
        </>
      )}
    </div>
  );
}
