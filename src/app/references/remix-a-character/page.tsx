import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '~/lib/db';
import { CHARACTER_REMIX } from '~/lib/character-remix';
import { standingView } from '~/lib/challenge/standing-view';
import { CharacterBases } from '~/components/challenge-card';
import { InfoLabel } from '~/components/info-label';

/**
 * "Remix a character" (owner, 2026-12-04): the remix challenge's remix screen, reopened as a standing tool under
 * References. Each character with its starting pictures, in a fresh random order per visit (P5g's draw, as on the
 * challenge's pages); a picture opens the remix screen. No entry, submit step, dates or challenge wording; the remix's
 * limits and checks are the challenge's (src/app/api/challenge/make/route.ts). Its data and words:
 * src/lib/challenge/standing-view.ts.
 */
export const revalidate = 60;
export const metadata: Metadata = { title: CHARACTER_REMIX.label, description: 'Remix a picture of one of Snowmoon’s characters on Snowmoon Party.' };

export default async function RemixACharacterPage() {
  if (!CHARACTER_REMIX.open) notFound();
  const { characters, w } = await standingView(db());
  return (
    <div className="page prose pictures rac-page" data-page="remix-a-character">
      <p className="label pictures-label">
        <Link href="/references">← References</Link>
      </p>
      <h1>{w.title}</h1>
      <p>
        {w.line}{' '}
        <InfoLabel word="About" kind="about" declaration="About these pictures" title={w.title} body={[w.limits, 'Every picture here is AI-generated. Each one names its model, and closed models name their maker.']} />
      </p>
      {characters.map((c) => (
        <section key={c.slug} id={c.slug} className="rac-character" aria-labelledby={`rac-${c.slug}`}>
          <h2 id={`rac-${c.slug}`}>{c.name}</h2>
          {c.none ? <p className="dz-muted">{c.none}</p> : <CharacterBases c={c} alt={w.alt(c.name)} remixThis={w.remixThis} />}
          {!c.none && <p className="dz-muted rac-look">{w.look}</p>}
        </section>
      ))}
      <p className="dz-note">{w.notAffiliated}</p>
    </div>
  );
}
