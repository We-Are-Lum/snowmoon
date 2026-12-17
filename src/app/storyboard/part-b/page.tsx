import type { Metadata } from 'next';
import NotFound from 'next/dist/client/components/builtin/not-found';
import { PartBBoard } from '~/components/part-b-board';
import { partBShareMetadata } from '~/lib/voice/part-b-share';

/**
 * /storyboard/part-b: Ephelion Part B (DRAFT, 2026-12-10), set pictures to the words. Since 2026-12-16 it answers 200
 * with the board, so its link preview loads (as /ephelion did, 2026-11-25): Part B's share image (Open Graph, X, the
 * Farcaster embed), switching to the version without the close after it. The board draws, in the browser, Part B for
 * everyone signed in (PART_B.open) and a sign-in prompt to a signed-out visitor; the site's usual "not found" in its
 * place if the routes answer 404. Never indexed.
 */
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return partBShareMetadata();
}

export default function PartBPage() {
  return <PartBBoard fallback={<NotFound />} />;
}
