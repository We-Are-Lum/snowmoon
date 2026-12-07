import type { GroupsDiscordEnv } from './env';

/**
 * Discord's REST API, called only from the server: the reply to an interaction (with its picture), through the
 * interaction's own token (no bot token needed), and registering the commands, with the bot token. Nothing is sent to
 * Discord except as a reply to someone who asked in Discord, and nothing ever pings anyone.
 */
export const NO_PINGS = { parse: [] as string[] };
const TIMEOUT_MS = 8_000;

export type DiscordMessage = { content?: string; components?: unknown[]; flags?: number };

/** Replaces the interaction's own reply (sent first as "thinking"), within the 15 minutes its token lasts, with a picture if given. */
export async function editOriginal(env: GroupsDiscordEnv, token: string, msg: DiscordMessage, file?: { name: string; type: string; bytes: Buffer }): Promise<boolean> {
  const url = `${env.discordApi}/webhooks/${env.applicationId}/${token}/messages/@original`;
  const payload = { ...msg, allowed_mentions: NO_PINGS, ...(file ? { attachments: [{ id: 0, filename: file.name }] } : {}) };
  try {
    let r: Response;
    if (file) {
      const form = new FormData();
      form.append('payload_json', JSON.stringify(payload));
      form.append('files[0]', new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
      r = await fetch(url, { method: 'PATCH', body: form, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } else {
      r = await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(TIMEOUT_MS) });
    }
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Adds or updates each command in the server, one by one (Discord's create-or-update by name), so the X posts command
 * already there is left as it is. Never the bulk overwrite, which would remove it.
 */
export async function upsertCommands(env: GroupsDiscordEnv, commands: readonly { name: string }[]): Promise<{ ok: boolean; failed: string[] }> {
  const failed: string[] = [];
  for (const c of commands) {
    try {
      const r = await fetch(`${env.discordApi}/applications/${env.applicationId}/guilds/${env.guildId}/commands`, {
        method: 'POST',
        headers: { Authorization: `Bot ${env.botToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(c),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!r.ok) failed.push(`${c.name} (${r.status})`);
    } catch {
      failed.push(`${c.name} (no answer)`);
    }
  }
  return { ok: failed.length === 0, failed };
}
