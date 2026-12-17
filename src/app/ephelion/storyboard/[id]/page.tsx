import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '~/lib/db';
import { partBStoryboardMetadata } from '~/lib/voice/part-b-page';
import { publishedPartB } from '~/lib/voice/part-b-server';
import { PART_B_PUBLISH as W } from '~/lib/voice/part-b-words';
import { PartBPlayer } from '~/components/part-b-player';
import { CopyTakeLink } from '~/components/part-a';
import { VideoDownload } from '~/components/video-download';
import { VIDEO_WORDS } from '~/lib/voice/video-wording';
import '~/styles/part-b.css';
import '~/styles/ephelion.css';

/**
 * A published Part B storyboard (Nate, 2026-12-15): public to anyone with its link, never indexed. The team's take
 * plays and each picture shows from its start to its end; the maker's name, what people did and what AI did, every
 * picture with its labels and recipe; a link to make your own. Unpublished (or never published, or its take taken down):
 * the site's not-found. Its link preview and Farcaster card show its first picture. Words: PART_B_PUBLISH (DRAFT).
 */
export const dynamic = 'force-dynamic';
const robots = { index: false, follow: false };

async function load(id: string) {
  const sql = db();
  return sql ? await publishedPartB(sql, id).catch(() => null) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await load(id);
  if (!p) return { robots, title: 'Not found · Snowmoon' };
  return partBStoryboardMetadata(p);
}

export default async function PartBStoryboardPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await load((await params).id);
  if (!p) notFound();
  const date = new Date(p.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <main className="pb-page pbp-page" data-slot="part-b-published">
      <p className="pb-kicker">{W.kicker}</p>
      <h1>{p.title}</h1>
      <p className="pb-meta">{W.by(p.name)} · {date}</p>
      <PartBPlayer audio={p.take.audio} seconds={p.take.seconds} shots={p.shots} sentences={p.take.timeline.sentences} texts={p.take.sentences} />
      <p className="pb-small">{W.made(p.name)} {W.take(p.take.performer)} <Link href={p.take.href}>{W.takeLink}</Link></p>
      <p className="pb-small">{W.ai}</p>
      <h2>{W.pictures}</h2>
      <ol className="pbp-list" data-slot="part-b-pictures">
        {p.shots.map((s, i) => (
          <li key={`${s.id}-${i}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.url} alt="" loading="lazy" />
            <span>
              <strong>{i + 1}. {s.label}</strong>
              <br />
              <span className="pb-tag pb-tag-small">AI</span>
              {s.invented && <span className="pb-tag pb-tag-small">Invented</span>}
              <span className="pb-small"> {s.start.toFixed(1)}–{s.end.toFixed(1)} s</span>
              {s.recipe && (
                <a href={s.recipe} target="_blank" rel="noopener noreferrer">
                  {W.recipe}
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>
      {/* Its maker's video (Nate, 2026-12-16): shown only to them, signed in; everyone else sees nothing here. */}
      <VideoDownload kind="part-b" id={p.id} buttonClass="pb-btn" note={VIDEO_WORDS.note} ownerOnly />
      <CopyTakeLink path={`/ephelion/storyboard/${p.id}`} buttonClass="pb-btn pb-quiet" words={{ copy: W.share.copy, field: W.share.field }} />
      <p>
        <Link href="/storyboard/part-b">{W.make}</Link>
      </p>
    </main>
  );
}
