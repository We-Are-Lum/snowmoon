import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

/**
 * /storyboard/part-b: Ephelion Part B (DRAFT, 2026-12-10), set pictures to the words. Served to everyone as the site's
 * usual "not found"; ./not-found.tsx draws Part B for whom the voice pages are open (GET /api/voice/part-b answers 404
 * to everyone else).
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PartBPage() {
  notFound();
}
