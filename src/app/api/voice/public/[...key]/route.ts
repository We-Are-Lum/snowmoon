import { localPublic } from '~/lib/voice/public-store';

/**
 * The local test copy's public files (VOICE_TEST_ON only, never on Vercel): a published storyboard's audio, pictures and
 * closing card. On production they are in the public bucket instead, and this answers 404. It answers byte ranges as the
 * public bucket does (2026-12-11), so a page can seek in a take's audio here too (Part B's "Play this shot").
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const f = localPublic((await params).key.join('/'));
  if (!f) return new Response('Not found', { status: 404 });
  const bytes = new Uint8Array(f.bytes);
  const m = (request.headers.get('range') ?? '').match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const size = bytes.length;
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    return new Response(bytes.slice(start, end + 1), { status: 206, headers: { 'content-type': f.type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}` } });
  }
  // A video downloads as a file, as the public bucket sends it (2026-12-15).
  const headers: Record<string, string> = { 'content-type': f.type, 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
  if (f.type === 'video/mp4') headers['content-disposition'] = 'attachment; filename="snowmoon-video.mp4"';
  return new Response(bytes, { headers });
}
