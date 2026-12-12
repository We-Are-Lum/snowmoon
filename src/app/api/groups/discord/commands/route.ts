import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { WORKING_GROUPS } from '~/lib/config';
import { upsertCommands } from '~/lib/groups/discord/api';
import { commandsToRegister } from '~/lib/groups/discord/commands';
import { groupsDiscordEnv } from '~/lib/groups/discord/env';
import { json } from '~/lib/groups/http';

/**
 * Registers the working groups' Discord commands in the Snowmoon server (Nate, 2026-12-07), one by one, beside X posts'
 * /xpost (never the bulk overwrite, which would remove it). Only WORKING_GROUPS.discordRegisterBy (the owner): it uses
 * the bot token, which stays in Vercel and no agent handles. Signed out, 401; anyone else, or while the switch is off, 404.
 */
export async function POST(request: Request) {
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!WORKING_GROUPS.discord || !WORKING_GROUPS.discordRegisterBy.includes(person)) return json({ error: 'Not found' }, 404);
  const env = groupsDiscordEnv();
  if (!env.applicationId || !env.guildId || !env.botToken) return json({ error: 'The Discord settings are missing in Vercel.' }, 503);
  const commands = commandsToRegister();
  const r = await upsertCommands(env, commands);
  return r.ok ? json({ ok: true, registered: commands.map((c) => c.name) }) : json({ ok: false, error: `Discord refused: ${r.failed.join(', ')}` }, 502);
}
