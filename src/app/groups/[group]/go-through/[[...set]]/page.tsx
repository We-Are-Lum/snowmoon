import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

/**
 * "Go through" in a working group (Nate, 2026-12-09; docs/proposals/working-groups-studio.md, phase 1): served to everyone as the site's usual "not
 * found" (status 404, nothing of the group in it, never cached); src/app/groups/not-found.tsx then draws the group in a
 * signed-in member's browser from the members-only routes under /api/groups.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function GroupPage() {
  notFound();
}
