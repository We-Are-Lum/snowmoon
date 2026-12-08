import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { readVersionView } from '~/lib/groups/files';
import { groupDb, idParam } from '~/lib/groups/http';
import { reviewShows, versionHome } from '~/lib/groups/store';

const nope = () => new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
/**
 * A member's browser keeps a Version's picture for a year: it never changes (its key is random). Nate, 2026-12-08.
 * Keyed on the sign-in (Vary: Authorization), so on a shared device one person's kept pictures never answer another's.
 */
const MEMBER_CACHE = 'private, max-age=31536000, immutable';

/**
 * A Version's picture: to the group's members (bearer token), or with ?review=<token> to anyone holding a live Review
 * link that shows it. ?size=thumb gives the thumbnail (lists and grids); otherwise the full view (src/lib/groups/files.ts).
 * No shared cache keeps any of it; a Review link's pictures are never kept, so a revoked link stops showing them at once.
 */
export async function GET(request: Request, { params }: { params: Promise<{ version: string }> }) {
  const id = idParam((await params).version);
  const sql = groupDb();
  if (id === null || !sql) return nope();
  const home = await versionHome(sql, id);
  if (!home) return nope();
  const q = new URL(request.url).searchParams;
  const review = q.get('review');
  const ok = review ? await reviewShows(sql, review, id) : isMember(home.group, await getPerson(request));
  if (!ok) return nope();
  const img = await readVersionView(home.imageKey, q.get('size') === 'thumb' ? 'thumb' : 'full');
  if (!img) return nope();
  return new NextResponse(new Uint8Array(img.bytes), {
    headers: { 'Content-Type': img.type, 'Cache-Control': review ? 'private, no-store' : MEMBER_CACHE, Vary: 'Authorization', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' },
  });
}
