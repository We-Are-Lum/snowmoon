import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { WORKING_GROUPS } from '~/lib/config';
import { liveConnections } from '~/lib/discord/connections';
import { isLead, isMember } from '~/lib/groups/access';
import { matchRoles } from '~/lib/groups/discord/api';
import { groupsDiscordEnv } from '~/lib/groups/discord/env';
import { groupDb, json, noDb, notFound } from '~/lib/groups/http';

/**
 * The lead's "Match Discord roles" (Nate, 2026-12-08: "Permissions mirror on the site and in Discord"): every connected
 * Discord account gets this group's role if its person is a member, and loses it if not (after a change to the
 * group's members). Only accounts connected on the site are touched: the bot can't list the server's members without
 * a privileged intent, so a role given by hand to someone unconnected stays until an admin takes it away.
 */
export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!WORKING_GROUPS.discord || !isMember(group, person)) return notFound();
  if (!isLead(group, person)) return json({ error: 'Only the group lead matches the roles.' }, 403);
  const env = groupsDiscordEnv();
  if (!env.roles.has(group)) return json({ error: 'This group has no Discord role set in Vercel (DISCORD_GROUPS_ROLES).' }, 503);
  const sql = groupDb();
  if (!sql) return noDb();
  const out = { given: 0, taken: 0, notInServer: 0, failed: 0 };
  for (const c of await liveConnections(sql)) {
    const r = await matchRoles(env, c.discordUserId, isMember(group, c.person) ? [group] : [], group);
    out.given += r.given; out.taken += r.taken; out.failed += r.failed;
    if (r.notInServer) out.notInServer++;
  }
  return json(out, out.failed ? 502 : 200);
}
