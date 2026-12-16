import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The cards migration's part B (supabase/migrations/NEXT_group_cards.sql until it is numbered at merge, then
 * NNNN_group_cards.sql), for the test suites whose pages now read cards (the group's page and a Design's page) but load
 * only the migrations before their own. Safe to run twice.
 */
export function groupCardsMigration(root: string): string {
  const dir = path.join(root, 'supabase/migrations');
  const f = readdirSync(dir).find((x) => /^(NEXT_|\d{4}_)group_cards\.sql$/.test(x));
  if (!f) throw new Error('no group_cards migration');
  const text = readFileSync(path.join(dir, f), 'utf8');
  const b = text.indexOf('\n-- B. MIGRATION'), c = text.indexOf('\n-- C. READ-BACK');
  return text.slice(text.indexOf('\n', b + 1) + 1, c);
}
