import { after, NextResponse } from 'next/server';
import { db } from '~/lib/db';
import { handleInteraction } from '~/lib/discord/interactions';

/**
 * Discord's Interactions Endpoint, the one for the Snowmoon Discord app: X posts (owner, 2026-11-25; plan
 * docs/proposals/x-posts.md) and working groups (Nate, 2026-12-07; docs/proposals/working-groups-discord.md). Not a
 * sign-in on the site: every request must carry Discord's Ed25519 signature for the app's public key (401 without it);
 * src/lib/discord/interactions.ts then hands it to the handler that knows it, which requires the Snowmoon server and, for
 * X posts, the team role, for working groups, a member's Discord account. 404 while both switches are off. Nothing it
 * writes is published on the site. Never cached.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  const raw = await request.text();
  const a = await handleInteraction(raw, request.headers, { sql: db() });
  if (a.later) after(a.later);
  return NextResponse.json(a.body, { status: a.status, headers: NO_STORE });
}
