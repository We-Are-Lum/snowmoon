import { PART_B_BOUNTY as B, partBBountyOpen } from '~/lib/voice/part-b-words';

/**
 * "Enter Part B" (Nate, 2026-12-16), as Part A's box (src/components/part-a.tsx): the rule, the close and the poidh
 * bounty while it is open; after the close, one line saying so (`showClosed`), or nothing.
 */
export function PartBBountyBox({ showClosed = false, className = 'part-a' }: { showClosed?: boolean; className?: string }) {
  if (!partBBountyOpen())
    return showClosed ? (
      <p className="eph-under" data-slot="part-b-bounty-closed">
        {B.closed}
      </p>
    ) : null;
  return (
    <section className={className} data-slot="part-b-bounty" aria-label={B.head}>
      <h3>{B.head}</h3>
      <p>{B.rule}</p>
      <p>{B.republish}</p>
      <p className="eph-meta">{B.closes}</p>
      <p>
        <a href={B.url} target="_blank" rel="noopener noreferrer">
          {B.link}
        </a>
      </p>
    </section>
  );
}
