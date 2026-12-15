import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

/**
 * /storyboard/part-b: Ephelion Part B (DRAFT, 2026-12-10), set pictures to the words. Served as the site's usual "not
 * found"; ./not-found.tsx draws, in its place, Part B for everyone signed in (PART_B.open, 2026-12-13) and, to a
 * signed-out visitor, a sign-in prompt in the page (Nate, 2026-12-13).
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PartBPage() {
  notFound();
}
