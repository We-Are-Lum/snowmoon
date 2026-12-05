import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { challengePictures } from '~/lib/challenge/pictures';
import { madeAfterClose } from '~/lib/challenge/rules';
import { flowPaths } from '~/lib/character-remix';
import { APP_NAME, CHALLENGE, appUrl } from '~/lib/config';
import { db } from '~/lib/db';
import { pictureView } from '~/lib/challenge/picture-view';
import { ChallengePicture } from '~/components/challenge-picture';
import { PAPER } from '~/lib/tokens';

/**
 * A challenge picture's page, /challenge/p/<version> (branch challenge-moments, 2026-11-05; docs/proposals/
 * challenge-moments.md §1.3 S4–S5): the page people post. Its data comes from GET /api/challenge/picture. Once the
 * owner opens the challenge, its link preview shows the picture (Open Graph); until then it answers "not found", and
 * ./not-found.tsx shows admins the page in the browser.
 */
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!CHALLENGE.public) return { robots: { index: false, follow: false } };
  const { id } = await params;
  const sql = db();
  const v = sql && /^[0-9a-f-]{36}$/i.test(id) ? await pictureView(sql, id.toLowerCase()).catch(() => null) : null;
  if (!v) return { title: 'Not found', robots: { index: false } };
  const description = `${v.by}, on ${APP_NAME}. AI-generated picture.`;
  // Cast in Farcaster (pre-flight 2026-11-07): the picture's own card and a button that opens this page, with the remix pages' button ("Remix this") and an image's
  // page does (src/app/image/[id]/page.tsx); without it the cast showed the site's card and opened the home page.
  const embed = JSON.stringify({
    version: '1',
    imageUrl: `${appUrl()}/api/image-card/${v.versionId}`,
    button: { title: 'Remix this', action: { type: 'launch_frame', name: APP_NAME, url: `${appUrl()}/challenge/p/${v.versionId}`, splashImageUrl: `${appUrl()}/splash.png`, splashBackgroundColor: PAPER } },
  });
  return { title: v.title, description, robots: { index: false }, other: { 'fc:miniapp': embed, 'fc:frame': embed }, openGraph: { title: v.title, description, url: `${appUrl()}/challenge/p/${v.versionId}`, images: [{ url: v.url, alt: v.alt }] }, twitter: { card: 'summary_large_image', title: v.title, description, images: [v.url] } };
}

export default async function ChallengePicturePage({ params }: Props) {
  if (!CHALLENGE.public) notFound();
  const { id } = await params;
  // A picture made after the close, with "Remix a character" (owner, 2026-12-04), isn't one of the challenge's: its page is there.
  const sql = db();
  const [p] = sql && /^[0-9a-f-]{36}$/i.test(id) ? await challengePictures(sql, { versionId: id.toLowerCase() }).catch(() => []) : [];
  if (p && madeAfterClose(p.createdAt)) redirect(flowPaths('standing').picture(p.versionId));
  return (
    <div className="ch-page chp-wrap">
      <ChallengePicture id={id} />
    </div>
  );
}
