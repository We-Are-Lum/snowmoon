import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '~/lib/db';
import { groupByKey } from '~/lib/groups/access';
import { review } from '~/lib/groups/store';
import '../../../styles/groups.css';

/**
 * A Review page (docs/proposals/working-groups-studio.md, phase 1): one Scene, Study or Run of a working group, for
 * anyone holding the link, until the group lead revokes it. Unlisted, not access-controlled (Nate, 2026-12-03: fine for
 * phase 1): no notes, no names, no recipes; pictures only through the link. Never indexed, never cached, and the link is
 * never sent on to other sites (no referrer).
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Review (draft)', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sql = db();
  const r = sql ? await review(sql, token) : null;
  if (!r) notFound();
  const group = groupByKey(r.group)?.name ?? r.group;
  const img = (id: number) => `/api/groups/image/${id}?review=${encodeURIComponent(token)}`;
  return (
    <main className="gr">
      <p className="gr-kicker">Review · {group} · Draft</p>
      {r.kind === 'board' ? (
        <>
          <h1>{r.board.title}</h1>
          <p className="gr-private">A working draft, shared by link for review. Not published. Invented for this edition of Snowmoon; pictures made with closed models or drawn in code.</p>
          <div className="gr-grid">
            {r.board.items.map((i) => (
              <figure key={i.id} className="gr-card" style={{ margin: 0 }}>
                {i.shown ? (
                  <div className="gr-pic" style={{ aspectRatio: i.shown.width && i.shown.height ? `${i.shown.width} / ${i.shown.height}` : '4 / 3' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img(i.shown.id)} alt={`${i.label}, Version ${i.shown.n}`} referrerPolicy="no-referrer" />
                  </div>
                ) : <div className="gr-pic gr-pic-none" style={{ aspectRatio: '4 / 3' }}>No Version yet</div>}
                <figcaption className="gr-card-label">{i.label}{i.shown ? ` · v${i.shown.n}` : ''}{i.picked ? ' · picked' : ''}</figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : (
        <>
          <h1>Run {r.run.id}</h1>
          <p className="gr-private">A working draft, shared by link for review. Not published. Invented for this edition of Snowmoon; pictures made with closed models or drawn in code.</p>
          <ol className="gr-refs">{r.run.changes.map((c, i) => <li key={i}>{c.change}</li>)}</ol>
          <div className="gr-grid">
            {r.run.versions.map((v) => (
              <figure key={v.id} className="gr-card" style={{ margin: 0 }}>
                <div className="gr-pic" style={{ aspectRatio: `${v.width} / ${v.height}` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img(v.id)} alt={`${v.label}, Version ${v.n}`} referrerPolicy="no-referrer" />
                </div>
                <figcaption className="gr-card-label">{v.label} · v{v.n}</figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
