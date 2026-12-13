import 'server-only';
import type postgres from 'postgres';
import { WORKING_GROUPS, X_POSTS } from '../config';
import { isGroupsInteraction } from '../groups/discord/commands';
import { groupsDiscordEnv, verifyDiscord, type GroupsDiscordEnv } from '../groups/discord/env';
import { handleInteraction as groupsHandle } from '../groups/discord/interactions';
import { xEnv, type XEnv } from '../x-posts/apis';
import { handleInteraction as xPostsHandle } from '../x-posts/interactions';

/**
 * The one Interactions Endpoint of the Snowmoon Discord app (POST /api/discord/interactions), shared by X posts (owner,
 * 2026-11-25) and working groups (Nate, 2026-12-07): never a second app. Discord's Ed25519 signature is checked first,
 * before anything is read (401 without it); Discord's ping is answered; then each request goes to the handler that knows
 * it: the working groups' commands ("note", "notes", "show", "link", "unlink", "Add as note") and buttons and boxes
 * whose ids start "wg:" to src/lib/groups/discord/interactions.ts, everything else to src/lib/x-posts/interactions.ts.
 * Each handler checks the signature again, then its own switch, server and people. 404 while both switches are off.
 */
type Sql = postgres.Sql;
export type Answer = { status: number; body: unknown; later?: () => Promise<void> };
export type Deps = { sql: Sql | null; now?: number; groupsEnv?: GroupsDiscordEnv; xPostsEnv?: XEnv };

export async function handleInteraction(raw: string, headers: Headers, deps: Deps): Promise<Answer> {
  const groups = deps.groupsEnv ?? groupsDiscordEnv(), xposts = deps.xPostsEnv ?? xEnv();
  if (!WORKING_GROUPS.discord && !X_POSTS.cards) return { status: 404, body: { error: 'Not found' } };
  if (!verifyDiscord(groups.publicKey, headers.get('x-signature-ed25519'), headers.get('x-signature-timestamp'), raw, deps.now)) return { status: 401, body: { error: 'invalid request signature' } };
  let i: unknown;
  try {
    i = JSON.parse(raw);
  } catch {
    return { status: 400, body: { error: 'bad request' } };
  }
  if ((i as { type?: number }).type === 1) return { status: 200, body: { type: 1 } };
  return isGroupsInteraction(i)
    ? groupsHandle(raw, headers, { sql: deps.sql, env: groups, now: deps.now })
    : xPostsHandle(raw, headers, { sql: deps.sql, env: xposts, now: deps.now });
}
