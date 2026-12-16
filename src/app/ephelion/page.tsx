import type { Metadata } from 'next';
import NotFound from 'next/dist/client/components/builtin/not-found';
import { EphelionSignIn } from '~/components/ephelion-sign-in';
import { EphelionLanding } from '~/components/ephelion-landing';
import { learnMoreView } from '~/lib/challenge/learn-more-view';
import { EPHELION_LEARN_MORE } from '~/lib/voice/learn-more';
import { PART_B } from '~/lib/voice/part-b';
import { partBShareMetadata } from '~/lib/voice/part-b-share';
import { EPHELION_SHARE } from '~/lib/voice/ephelion-share';
import { appUrl } from '~/lib/config';

/**
 * /ephelion: the Ephelion challenge's landing (Nate, 2026-11-25: recording only; plan v3, PR 1). It answers 200 (Nate,
 * 2026-11-25: so link previews and Farcaster casts load), and draws, in the browser:
 * - signed out: one line and the sign-in (EphelionSignIn);
 * - signed in and let in by the switch (admins and the testers; GET /api/voice/status answers 404 to everyone else):
 *   the landing, whose "Record your own" opens /ephelion/record;
 * - signed in and not let in: the site's usual "not found" screen.
 * Its metadata (the miniapp embed, never indexed) is in ./layout.tsx.
 */
export const dynamic = 'force-dynamic';
// While Part B is open (Nate, 2026-12-16): Part B's share image and embed (src/lib/voice/part-b-share.ts), with
// /ephelion's own title and words; otherwise its layout's (the poster). Its record and take pages keep their own.
export function generateMetadata(): Metadata {
  if (!PART_B.open) return { robots: { index: false, follow: false } };
  return partBShareMetadata({ title: EPHELION_SHARE.title, description: EPHELION_SHARE.description, url: `${appUrl()}/ephelion` });
}

export default function EphelionPage() {
  // "Learn more about Lord Ephelion" (Nate, 2026-11-22): his own texts, unchanged.
  const learn = learnMoreView('ephelion', 'Lord Ephelion', EPHELION_LEARN_MORE);
  return <EphelionLanding fallback={<NotFound />} signedOut={<EphelionSignIn />} learn={learn} />;
}
