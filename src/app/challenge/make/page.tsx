import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { phase } from '~/lib/challenge/rules';
import { CHARACTER_REMIX, flowPaths } from '~/lib/character-remix';
import { CHALLENGE } from '~/lib/config';
import { ChallengeMake } from '~/components/challenge-make';

/**
 * The remix screen, /challenge/make?from=<version>&moment=<id> (branch challenge-moments, 2026-11-05;
 * docs/proposals/challenge-moments.md §1.3 S2). A shell: the screen asks GET /api/challenge/make for its picture,
 * moments and words. Until the owner opens the challenge (CHALLENGE.public) it answers "not found", and ./not-found.tsx
 * shows admins the screen in the browser.
 */
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ChallengeMakePage({ searchParams }: Props) {
  if (!CHALLENGE.public) notFound();
  // After entries close (owner, 2026-12-04): the remix screen is "Remix a character"'s, under References.
  if (phase() === 'closed' && CHARACTER_REMIX.open) {
    const from = (await searchParams).from;
    redirect(flowPaths('standing').make(encodeURIComponent(typeof from === 'string' ? from : '')));
  }
  return (
    <div className="page prose ch-page mk-wrap">
      <Suspense>
        <ChallengeMake />
      </Suspense>
    </div>
  );
}
