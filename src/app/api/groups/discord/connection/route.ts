import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { WORKING_GROUPS } from '~/lib/config';
import { connectionOf, disconnectPerson, makeConnectCode, showCode } from '~/lib/discord/connections';
import { groupsOf } from '~/lib/groups/access';
import { matchRoles } from '~/lib/groups/discord/api';
import { groupsDiscordEnv } from '~/lib/groups/discord/env';
import { groupDb, json, noDb, notFound } from '~/lib/groups/http';

/**
 * A working group member's Discord account (Nate, 2026-12-08: "each person connects their Discord account to their
 * site account"; src/lib/discord/connections.ts). GET: whether it is connected, and since when. POST: a one-time code
 * to type with /connect in the Snowmoon server (shown once; kept only as its sha256). DELETE: disconnect, and the
 * group's roles in the server are taken away. Signed out, 401; not in a working group, or while working groups in
 * Discord are off, 404. The Discord user ID itself is never sent to the page.
 */
type Who = { ok: false; res: Response } | { ok: true; person: number; sql: NonNullable<ReturnType<typeof groupDb>> };
async function who(request: Request): Promise<Who> {
  const person = await getPerson(request);
  if (person === null) return { ok: false, res: NextResponse.json({ error: 'Sign in first' }, { status: 401 }) };
  if (!WORKING_GROUPS.discord || !groupsOf(person).length) return { ok: false, res: notFound() };
  const sql = groupDb();
  if (!sql) return { ok: false, res: noDb() };
  return { ok: true, person, sql };
}

export async function GET(request: Request) {
  const w = await who(request);
  if (!w.ok) return w.res;
  const c = await connectionOf(w.sql, w.person);
  return json({ connected: c ? { since: c.since } : null });
}

export async function POST(request: Request) {
  const w = await who(request);
  if (!w.ok) return w.res;
  const r = await makeConnectCode(w.sql, w.person);
  if (!r.ok) return json({ error: 'too-many' }, 429);
  return json({ code: showCode(r.code), expiresAt: r.expiresAt });
}

export async function DELETE(request: Request) {
  const w = await who(request);
  if (!w.ok) return w.res;
  const ended = await disconnectPerson(w.sql, w.person);
  if (ended) await matchRoles(groupsDiscordEnv(), ended, []);
  return json({ disconnected: !!ended });
}
