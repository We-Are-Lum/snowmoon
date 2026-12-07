import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { readVersionImage } from '~/lib/groups/files';
import { groupDb, idParam } from '~/lib/groups/http';
import { reviewShows, versionHome } from '~/lib/groups/store';

const nope = () => new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });

/**
 * A Version's picture: to the group's members (bearer token), or with ?review=<token> to anyone holding a live Review
 * link that shows it. Never cached by anyone but the viewer's browser.
 */
export async function GET(request: Request, { params }: { params: Promise<{ version: string }> }) {
  const id = idParam((await params).version);
  const sql = groupDb();
  if (id === null || !sql) return nope();
  const home = await versionHome(sql, id);
  if (!home) return nope();
  const review = new URL(request.url).searchParams.get('review');
  const ok = review ? await reviewShows(sql, review, id) : isMember(home.group, await getPerson(request));
  if (!ok) return nope();
  const img = await readVersionImage(home.imageKey);
  if (!img) return nope();
  return new NextResponse(new Uint8Array(img.bytes), { headers: { 'Content-Type': img.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } });
}
