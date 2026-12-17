'use client';

import { SignInChoices } from '~/components/sign-in-choices';
import { useAuth } from '~/lib/client-auth';
import Link from 'next/link';
import { EPHELION_PART_A_CLOSED, EPHELION_SIGN_IN_LINE } from '~/lib/voice/ephelion-sign-in-line';
import { PART_B_WORDS } from '~/lib/voice/part-b-words';
import { PublishedStoryboards } from '~/components/published-storyboards';
import { PART_B } from '~/lib/voice/part-b';

/**
 * A signed-out visitor to /ephelion: one line and the site's sign-in, in the page, so signing in leaves them on
 * /ephelion, which then shows the challenge to those the switch lets in (and the usual not-found to anyone else).
 */
export function EphelionSignIn() {
  const auth = useAuth();
  return (
    <main className="vr vr-signin">
      {/* What is open now (the audit, Nate 2026-12-17): Part A closed; Part B's line and its link while it is open. */}
      <p className="vr-note" data-slot="part-a-closed">{EPHELION_PART_A_CLOSED}</p>
      {PART_B.open && (
        <p className="vr-note" data-slot="part-b-line">
          {PART_B_WORDS.line} <Link href="/storyboard/part-b">{PART_B_WORDS.link} →</Link>
        </p>
      )}
      <p className="vr-note">{EPHELION_SIGN_IN_LINE}</p>
      <SignInChoices note={false} wallet={auth.kind === 'signed-out' && !auth.inApp} />
      {/* Everyone's published storyboards (Nate, 2026-12-17), signed out too. */}
      {PART_B.open && <PublishedStoryboards />}
    </main>
  );
}
