import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

/**
 * /admin/videos (Nate, 2026-12-16): make the videos that are missing (takes and storyboards published before videos, or
 * whose video failed). Served to everyone as the site's usual "not found", as /admin/bounty is; ./not-found.tsx shows a
 * signed-in admin the list in the browser, from GET /api/admin/videos (admins only).
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminVideosPage() {
  notFound();
}
