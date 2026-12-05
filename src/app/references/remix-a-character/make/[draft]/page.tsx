import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CHARACTER_REMIX } from '~/lib/character-remix';
import { ChallengePreview } from '~/components/challenge-preview';

/** "Remix a character"'s preview (owner, 2026-12-04): the draft lives only in the tab that made it, as on the challenge's. */
export const metadata: Metadata = { title: CHARACTER_REMIX.label, robots: { index: false, follow: false } };
type Props = { params: Promise<{ draft: string }> };

export default async function RemixACharacterPreview({ params }: Props) {
  if (!CHARACTER_REMIX.open) notFound();
  const { draft } = await params;
  return (
    <div className="page prose ch-page mk-wrap">
      <ChallengePreview id={draft} flow="standing" />
    </div>
  );
}
