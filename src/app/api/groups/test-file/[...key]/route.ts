import { NextResponse } from 'next/server';
import { testFile, UPLOAD_KEY } from '~/lib/groups/files';

/** The test store's Uploads (GROUPS_TEST_STORE, never on Vercel): local tests and screenshots only. 404 everywhere else. */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  const bytes = UPLOAD_KEY.test(key) ? testFile(key) : null;
  if (!bytes) return new NextResponse('Not found', { status: 404 });
  const type = key.endsWith('.png') ? 'image/png' : key.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  return new NextResponse(new Uint8Array(bytes), { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
