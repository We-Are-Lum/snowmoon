import type { Metadata } from 'next';
import Link from 'next/link';
import { VOICE } from '~/lib/config';
import { phase, shortDateText, windowText } from '~/lib/challenge/rules';
import { submissionsClosed } from '~/lib/voice/closes';
import { PART_B } from '~/lib/voice/part-b';
import { PART_B_BOUNTY, PART_B_WORDS } from '~/lib/voice/part-b-words';

/**
 * Challenges (owner, 2026-12-04): the menu's challenge item becomes "Challenges" once Part A of the Ephelion challenge
 * closes (src/lib/nav.ts challengeItem), listing the past challenges, newest first, each linking to its page, which shows
 * its results. Dates come from the config (CHALLENGE.dates, VOICE.closes), never written by hand. Words: DRAFT, by the
 * coding agent (Claude, a closed model by Anthropic), for the owner's reread.
 */
export const revalidate = 300;
export const metadata: Metadata = { title: 'Challenges' };

const partBClose = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(PART_B_BOUNTY.closesAt));
const voiceClose = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(Date.parse(VOICE.closes) - 60_000));

export default function ChallengesPage() {
  // Part B (the audit, Nate 2026-12-17: "/challenges lists Part B"): first, as the newest; open until its close.
  const partBClosed = Date.now() > Date.parse(PART_B_BOUNTY.closesAt);
  const list = [
    ...(PART_B.open || partBClosed
      ? [
          {
            key: 'part-b',
            title: `${PART_B_WORDS.menuPartB} (Part B)`,
            href: '/storyboard/part-b',
            when: partBClosed ? `Entries closed ${partBClose()}` : `Open now · Entries close ${partBClose()}`,
          },
        ]
      : []),
    {
      key: 'ephelion',
      title: 'Voice Lord Ephelion (Part A)',
      href: '/ephelion',
      when: submissionsClosed() ? `Entries closed ${voiceClose()}` : `Entries close ${voiceClose()}`, // DRAFT
    },
    {
      key: 'remix',
      title: 'Remix challenge',
      href: '/challenge',
      when: phase() === 'closed' ? `${windowText()} · Entries closed ${shortDateText('closes')}` : windowText(), // DRAFT
    },
  ];
  return (
    <div className="page prose" data-page="challenges">
      <h1>Challenges</h1>
      <p>Challenges on Snowmoon Party, newest first.</p>
      <ul className="challenges-list">
        {list.map((c) => (
          <li key={c.key}>
            <Link href={c.href}>{c.title}</Link>
            <br />
            <span className="dz-muted">{c.when}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
