import { after, NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { groupsDiscordEnv } from '~/lib/groups/discord/env';
import { handleInteraction } from '~/lib/groups/discord/interactions';

/**
 * Discord's Interactions Endpoint, for working groups (Nate, 2026-12-07; docs/proposals/working-groups-discord.md).
 * The same endpoint and Discord app as X posts (branch x-posts); when both are on main, this route hands each request to
 * the one handler that knows it (see that doc, "Merging with X posts"). Not a sign-in on the site: every request must
 * carry Discord's Ed25519 signature for the app's public key (401 without it), then come from the Snowmoon server and a
 * working group member's Discord account (src/lib/groups/discord/interactions.ts). 404 while WORKING_GROUPS.discord is
 * off. Nothing it writes is published. Never cached.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  const raw = await request.text();
  const a = await handleInteraction(raw, request.headers, { sql: db(), env: groupsDiscordEnv() });
  if (a.later) after(a.later);
  return NextResponse.json(a.body, { status: a.status, headers: NO_STORE });
}
