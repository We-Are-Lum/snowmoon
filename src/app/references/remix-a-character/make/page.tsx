import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CHARACTER_REMIX } from '~/lib/character-remix';
import { ChallengeMake } from '~/components/challenge-make';

/**
 * "Remix a character"'s remix screen, /references/remix-a-character/make?from=<version> (owner, 2026-12-04): the
 * challenge's screen and API (GET/POST /api/challenge/make), with this tool's addresses.
 */
export const metadata: Metadata = { title: CHARACTER_REMIX.label, robots: { index: false, follow: false } };

export default function RemixACharacterMake() {
  if (!CHARACTER_REMIX.open) notFound();
  return (
    <div className="page prose ch-page mk-wrap">
      <Suspense>
        <ChallengeMake flow="standing" />
      </Suspense>
    </div>
  );
}
