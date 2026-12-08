/**
 * Makes the missing thumbnails (and, for originals over 4 MB, full WebP views) of a working group's Versions (Nate,
 * 2026-12-08): for the Versions stored before views existed, such as the 362 the Episode 1 import brought in. New Versions
 * get theirs when they are added (saveVersionImage); the image route also makes a missing one on its first request.
 * Reads the database (the Versions' picture keys) and the private bucket; writes only the views, next to each original
 * (never the original, never the database). Safe to run twice. Dry run unless --go.
 *
 *   npx tsx --env-file=<file with STUDIO_DATABASE_URL and the R2 settings> --conditions=react-server \
 *     scripts/groups-thumbs.ts --group=ep1 [--go]
 */
export {};
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const GROUP = arg('group');
const GO = process.argv.includes('--go');
if (!GROUP || !/^[a-z0-9][a-z0-9-]{1,39}$/.test(GROUP)) { console.log('Usage: --group=<key> [--go]. Nothing done.'); process.exit(2); }
const { db } = await import('../src/lib/db');
const F = await import('../src/lib/groups/files');
const sql = db();
if (!sql) { console.log('No database (STUDIO_DATABASE_URL). Nothing done.'); process.exit(2); }
const rows = await sql<{ id: string; image_key: string }[]>`select v.id, v.image_key from studio.group_versions v join studio.group_items i on i.id = v.item_id
  join studio.group_boards b on b.id = i.board_id where b.group_key = ${GROUP} order by v.id`;
const n = { versions: rows.length, thumbs_made: 0, thumbs_kept: 0, full_made: 0, full_kept: 0, full_not_needed: 0, failed: 0 };
let largest = 0;
for (const r of rows) {
  try {
    const e = await F.ensureViews(r.image_key, !GO);
    if (e.thumb === 'made') n.thumbs_made++; else n.thumbs_kept++;
    if (e.full === 'made') n.full_made++; else if (e.full === 'kept') n.full_kept++; else n.full_not_needed++;
    largest = Math.max(largest, e.original ?? 0);
  } catch (err) {
    n.failed++;
    console.log(`Version ${r.id}: ${(err as Error).message}`);
  }
}
console.log(`${GO ? 'MADE' : 'DRY RUN (nothing written; add --go)'} for ${GROUP}: ${JSON.stringify(n)}; largest original ${(largest / 1048576).toFixed(2)} MB`);
await sql.end({ timeout: 2 }).catch(() => {});
process.exit(n.failed ? 1 : 0);
