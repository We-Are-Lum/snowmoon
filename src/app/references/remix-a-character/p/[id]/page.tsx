import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { APP_NAME, appUrl } from '~/lib/config';
import { db } from '~/lib/db';
import { CHARACTER_REMIX, flowPaths } from '~/lib/character-remix';
import { pictureView } from '~/lib/challenge/picture-view';
import { ChallengePicture } from '~/components/challenge-picture';
import { PAPER } from '~/lib/tokens';

/**
 * A picture made with "Remix a character" (owner, 2026-12-04), /references/remix-a-character/p/<version>: the
 * challenge picture page's layout (share, "Remix this", how it was made) with no entry, Submit, posts or challenge
 * words. A picture made before the challenge closed has its challenge page, and is sent there.
 */
type Props = { params: Promise<{ id: string }> };

const view = async (id: string) => {
  const sql = db();
  return sql && /^[0-9a-f-]{36}$/i.test(id) ? await pictureView(sql, id.toLowerCase(), new Date(), { flow: 'standing' }).catch(() => null) : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!CHARACTER_REMIX.open) return { robots: { index: false, follow: false } };
  const v = await view((await params).id);
  if (!v || !v.after) return { title: 'Not found', robots: { index: false } };
  const description = `${v.by}, on ${APP_NAME}. AI-generated picture.`;
  const url = `${appUrl()}${flowPaths('standing').picture(v.versionId)}`;
  const embed = JSON.stringify({
    version: '1',
    imageUrl: `${appUrl()}/api/image-card/${v.versionId}`,
    button: { title: 'Remix this', action: { type: 'launch_frame', name: APP_NAME, url, splashImageUrl: `${appUrl()}/splash.png`, splashBackgroundColor: PAPER } },
  });
  return { title: v.title, description, robots: { index: false }, other: { 'fc:miniapp': embed, 'fc:frame': embed }, openGraph: { title: v.title, description, url, images: [{ url: v.url, alt: v.alt }] }, twitter: { card: 'summary_large_image', title: v.title, description, images: [v.url] } };
}

export default async function RemixACharacterPicture({ params }: Props) {
  if (!CHARACTER_REMIX.open) notFound();
  const { id } = await params;
  const v = await view(id);
  if (v && !v.after) redirect(flowPaths('challenge').picture(v.versionId));
  return (
    <div className="ch-page chp-wrap">
      <ChallengePicture id={id} flow="standing" />
    </div>
  );
}
