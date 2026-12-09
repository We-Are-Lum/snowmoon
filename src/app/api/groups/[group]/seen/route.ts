import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { body, failed, groupDb, json, noDb, notFound } from '~/lib/groups/http';
import { markAllSeen, markSeen } from '~/lib/groups/store';

/**
 * "Last looked" (Nate, 2026-12-09: kept on the server, with a Privacy line): a member opened a Shot or Design
 * ({ item }), or chose "Mark all as seen" ({ all: true }). Each member's own; shown only to them.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  try {
    if (b.all === true) return json({ seen: await markAllSeen(sql, group, person) });
    await markSeen(sql, group, b.item, person);
    return json({ seen: 1 });
  } catch (e) { return failed(e); }
}
