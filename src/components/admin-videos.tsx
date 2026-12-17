'use client';
import { useEffect, useState } from 'react';
import { authFetch, useAuth } from '~/lib/client-auth';

/**
 * /admin/videos (Nate, 2026-12-16): the published Part B storyboards, each with its video or "missing"; "Make the
 * missing videos" makes them one at a time on the site's server, showing each one's link and how long it took. Takes have
 * no videos (Nate, 2026-12-16): any take video files left are counted, and "Delete the take videos" removes them.
 * Admins only (GET /api/admin/videos answers 404 to everyone else).
 */
type Item = { kind: 'part-b'; id: string; title: string; by: string | null; url: string | null };
type Done = { url: string | null; seconds: number; made: boolean } | { error: string };

export function AdminVideos({ fallback }: { fallback: React.ReactNode }) {
  const auth = useAuth();
  const [items, setItems] = useState<Item[] | 'none' | null>(null);
  const [takeVideos, setTakeVideos] = useState<number | null>(null);
  const [deleted, setDeleted] = useState<number | null>(null);
  const [done, setDone] = useState<Record<string, Done | 'making'>>({});
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (auth.kind === 'signed-out') return setItems('none');
    if (auth.kind !== 'signed-in') return;
    void authFetch('/api/admin/videos', { cache: 'no-store' }).then(async (r) => {
      if (!r.ok) return setItems('none');
      const j = (await r.json()) as { items: Item[]; takeVideos: number };
      setItems(j.items);
      setTakeVideos(j.takeVideos);
    }, () => setItems('none'));
  }, [auth.kind]);
  if (items === 'none') return <>{fallback}</>;
  if (!items) return <main className="pb-page"><p>Loading…</p></main>;
  const missing = items.filter((i) => !i.url);
  const run = async () => {
    setRunning(true);
    for (const i of missing) {
      setDone((d) => ({ ...d, [i.id]: 'making' }));
      const r = await authFetch('/api/admin/videos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: i.id }) }).catch(() => null);
      const j = (r ? await r.json().catch(() => ({ error: `status ${r.status}` })) : { error: 'no answer' }) as Done;
      setDone((d) => ({ ...d, [i.id]: j }));
    }
    setRunning(false);
  };
  return (
    <main className="pb-page" data-slot="admin-videos">
      <h1>Videos</h1>
      <p className="pb-small">{items.length - missing.length} of {items.length} have a video. Each is made on the site’s server, one at a time, as publishing makes it.</p>
      <button type="button" className="pb-btn" onClick={() => void run()} disabled={running || !missing.length} data-slot="make-missing">
        {running ? 'Making…' : missing.length ? `Make the missing videos (${missing.length})` : 'None missing'}
      </button>
      <p className="pb-small" data-slot="take-videos">
        {deleted !== null ? `Take videos deleted: ${deleted}.` : takeVideos === null ? '' : `Take videos left: ${takeVideos}.`}{' '}
        {deleted === null && !!takeVideos && (
          <button type="button" className="pb-btn pb-quiet" onClick={async () => {
            const r = await authFetch('/api/admin/videos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'delete-take-videos' }) }).catch(() => null);
            if (r?.ok) setDeleted(((await r.json()) as { deleted: number }).deleted);
          }}>
            Delete the take videos
          </button>
        )}
      </p>
      <ol className="pbp-list" style={{ display: 'block' }}>
        {items.map((i) => {
          const d = done[i.id];
          const url = i.url ?? (d && d !== 'making' && 'url' in d ? d.url : null);
          return (
            <li key={i.id} data-id={i.id} style={{ display: 'block', margin: '10px 0' }}>
              <strong>Storyboard:</strong> {i.title}{i.by ? ` · ${i.by}` : ''}
              <br />
              <span className="pb-small" data-slot="video-state">
                {d === 'making' ? 'Making…' : d && 'error' in d ? `Failed: ${d.error}` : d && 'seconds' in d && d.made ? `Made in ${d.seconds} s · ` : i.url ? 'Had a video · ' : 'Missing'}
                {url && <a href={url}>{url.split('/').pop()}</a>}
              </span>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
