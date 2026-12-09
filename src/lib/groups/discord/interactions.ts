import 'server-only';
import type postgres from 'postgres';
import { WORKING_GROUPS } from '../../config';
import { groupsOf, isLead, isMember, UPLOAD_AGREEMENT, uploadsOpen } from '../access';
import { MAX_BYTES, readVersionImage, saveUpload } from '../files';
import { addNote, addUpload, NOTE_KIND, openNotes, type DiscordOrigin } from '../store';
import { UPLOAD_KINDS } from '../upload-recipe';
import { disconnectDiscord, personForDiscord, useConnectCode } from '../../discord/connections';
import { editOriginal, matchRoles, NO_PINGS, type DiscordMessage } from './api';
import { ASK, ASK_SAVE, KIND_OPTIONS, LOOKS_RIGHT, MAX_NOTE, NAMES, SITE, UPLOAD_SAVE, WORDS } from './commands';
import { verifyDiscord, type GroupsDiscordEnv } from './env';
import { clearHeldLink, holdPicture, itemHome, linkHeldPicture, linkThread, searchItems, shownVersion, threadItem, unlinkThread, useHeldPicture, versionItem, type ItemHome } from './store';

/**
 * Discord's requests to POST /api/discord/interactions for working groups (Nate, 2026-12-07; brief
 * docs/proposals/working-groups-studio.md, "Later: working in Discord"; docs/proposals/working-groups-discord.md).
 * Interactions only: no Gateway bot, no polling; ordinary messages never become notes by themselves. Every request is
 * checked first: the switch (404 while WORKING_GROUPS.discord is off), Discord's Ed25519 signature (401 without it,
 * before anything is read), then the server. /connect and /disconnect come next: they touch only the connection of the
 * Discord account that typed them (src/lib/discord/connections.ts; a code a member made on the site, single use, 10
 * minutes, wrong tries limited). Everything else requires that the Discord account is connected to a working group
 * member's account on the site (Nate, 2026-12-08: "The site is the record of who's who"; it replaced
 * DISCORD_GROUPS_MEMBERS). What a member can do: leave a note (/note, the "Ask for a change" box, "Add as note" on
 * their own message), read open notes (/notes), show a Shot's or Design's shown Version in its thread (/show); the lead
 * links and unlinks threads. Notes are the group's, kept on the site (never published); nothing here publishes. The
 * answer goes back within Discord's 3 seconds; /show's picture and the group roles follow in `later`.
 */
type Sql = postgres.Sql;
export type Deps = { sql: Sql | null; env: GroupsDiscordEnv; now?: number };
export type Answer = { status: number; body: unknown; later?: () => Promise<void> };

type Option = { name: string; value?: unknown; focused?: boolean };
type Attachment = { id?: string; filename?: string; content_type?: string; size?: number; url?: string };
type DiscordUser = { id?: string; username?: string; global_name?: string | null };
type Interaction = {
  id?: string;
  type: number;
  token?: string;
  guild_id?: string;
  channel_id?: string;
  member?: { user?: DiscordUser };
  data?: {
    name?: string;
    type?: number;
    custom_id?: string;
    target_id?: string;
    options?: Option[];
    components?: { type?: number; components?: { custom_id?: string; value?: string }[]; component?: unknown }[];
    resolved?: {
      messages?: Record<string, { id?: string; content?: string; author?: DiscordUser; timestamp?: string; channel_id?: string; attachments?: Attachment[] }>;
      attachments?: Record<string, Attachment>;
    };
  };
};

const json = (body: unknown, status = 200): Answer => ({ status, body });
/** A reply only the person who asked sees; never pings anyone. */
const only = (content: string): Answer => json({ type: 4, data: { content: content.slice(0, 2000), flags: 64, allowed_mentions: NO_PINGS } });
const itemUrl = (h: { group: string; itemId: number }) => `${SITE}/groups/${h.group}/item/${h.itemId}`;
const isId = (s: unknown): s is string => typeof s === 'string' && /^\d{17,20}$/.test(s);

/** Discord's own servers for attached files: the only place a picture from Discord is fetched from. */
const DISCORD_FILES = new Set(['cdn.discordapp.com', 'media.discordapp.net']);
const PICTURE_TYPES: Record<string, string> = { 'image/png': 'image/png', 'image/jpeg': 'image/jpeg', 'image/jpg': 'image/jpeg', 'image/webp': 'image/webp' };
const BY_EXT: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

/** An attached file as a picture the site may take: on Discord's servers, PNG, JPEG or WebP, at most 8 MB; else why not. */
export function pictureOf(a: Attachment | undefined): { url: string; contentType: string; size: number } | { refused: string } {
  let host = '';
  try { host = a?.url ? new URL(a.url).hostname : ''; } catch { host = ''; }
  if (!a?.url || !DISCORD_FILES.has(host) || !a.url.startsWith('https://')) return { refused: WORDS.uploadNoPicture(WORKING_GROUPS.discordUploadCommand) };
  const type = PICTURE_TYPES[String(a.content_type ?? '').split(';')[0].trim().toLowerCase()] ?? BY_EXT[String(a.filename ?? '').split('.').pop()?.toLowerCase() ?? ''];
  if (!type) return { refused: WORDS.uploadNotPicture };
  const size = Number(a.size);
  if (!Number.isSafeInteger(size) || size <= 0) return { refused: WORDS.uploadNoPicture(WORKING_GROUPS.discordUploadCommand) };
  if (size > MAX_BYTES) return { refused: WORDS.uploadTooBig };
  return { url: a.url, contentType: type, size };
}

/** The recipe form and the publishing agreement (Discord's newer form parts: a text block, then labelled fields). */
export function uploadForm(heldId: number) {
  return { type: 9, data: { custom_id: `${UPLOAD_SAVE}${heldId}`, title: WORDS.uploadTitle, components: [
    { type: 10, content: WORDS.uploadIntro(UPLOAD_AGREEMENT) },
    { type: 18, label: WORDS.madeByLabel, component: { type: 4, custom_id: 'made_by', style: 1, required: true, max_length: 200 } },
    { type: 18, label: WORDS.kindLabel, component: { type: 3, custom_id: 'kind', required: true, options: KIND_OPTIONS } },
    { type: 18, label: WORDS.howLabel, description: WORDS.howDescription, component: { type: 4, custom_id: 'how', style: 2, required: false, max_length: 4000 } },
    { type: 18, label: WORDS.agreeLabel, component: { type: 22, custom_id: 'agree', required: true, min_values: 1, max_values: 1, options: [{ label: WORDS.agreeOption, value: 'agree' }] } },
  ] } };
}

/** What a sent-back form holds, by field: a text, or a list (a select or the agreement box). */
export function formValues(components: unknown): Map<string, string | string[]> {
  const out = new Map<string, string | string[]>();
  const walk = (c: unknown): void => {
    if (Array.isArray(c)) { c.forEach(walk); return; }
    if (!c || typeof c !== 'object') return;
    const o = c as { custom_id?: unknown; value?: unknown; values?: unknown; component?: unknown; components?: unknown };
    if (typeof o.custom_id === 'string') {
      if (Array.isArray(o.values)) out.set(o.custom_id, o.values.map(String));
      else if (typeof o.value === 'string') out.set(o.custom_id, o.value);
    }
    walk(o.component);
    walk(o.components);
  };
  walk(components);
  return out;
}

/** Fetches a held picture from Discord's servers (never anywhere else, never following a redirect), at most 8 MB. */
async function fetchPicture(url: string): Promise<Buffer> {
  if (!DISCORD_FILES.has(new URL(url).hostname)) throw new Error('not Discord');
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`status ${r.status}`);
  if (Number(r.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('too big');
  const bytes = Buffer.from(await r.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error('too big');
  return bytes;
}

/** The buttons under a shown Version: a box for a change, "Looks right" (a note to the lead), and a link to it on the site. */
export function versionButtons(versionId: number, url: string) {
  return [{ type: 1, components: [
    { type: 2, style: 1, label: WORDS.askButton, custom_id: `${ASK}${versionId}` },
    { type: 2, style: 2, label: WORDS.looksRightButton, custom_id: `${LOOKS_RIGHT}${versionId}` },
    { type: 2, style: 5, label: WORDS.openButton, url },
  ] }];
}

/** The asks waiting, as one message (Discord's 2,000 characters), oldest first, each with its Shot or Design, Version, author, kind and whether a Run is on it. */
export function notesMessage(rows: { item: string; versionN: number; person: number; body: string; kind: string; state?: string }[], where: string, siteUrl: string): string {
  if (!rows.length) return WORDS.noOpen;
  const name = (p: number) => `@${WORKING_GROUPS.handles[p] ?? p}`;
  const lines = [WORDS.openHead(where)];
  let shown = 0;
  for (const r of rows) {
    const body = r.body.replace(/\s+/g, ' ').trim();
    const line = `• ${r.item} v${r.versionN}, ${name(r.person)} (${WORDS.askKind[r.kind] ?? r.kind}${r.state === 'in_run' ? `, ${WORDS.inRun}` : ''}): ${body.length > 220 ? `${body.slice(0, 219)}…` : body}`;
    if ([...lines, line].join('\n').length > 1800) break;
    lines.push(line);
    shown++;
  }
  if (shown < rows.length) lines.push(WORDS.more(rows.length - shown));
  lines.push(siteUrl);
  return lines.join('\n');
}

export async function handleInteraction(raw: string, headers: Headers, deps: Deps): Promise<Answer> {
  const { sql, env } = deps;
  if (!WORKING_GROUPS.discord) return json({ error: 'Not found' }, 404);
  if (!verifyDiscord(env.publicKey, headers.get('x-signature-ed25519'), headers.get('x-signature-timestamp'), raw, deps.now)) return json({ error: 'invalid request signature' }, 401);
  let i: Interaction;
  try {
    i = JSON.parse(raw) as Interaction;
  } catch {
    return json({ error: 'bad request' }, 400);
  }
  if (i.type === 1) return json({ type: 1 });
  if (!env.guildId || i.guild_id !== env.guildId) return only(WORDS.wrongServer);
  const userId = i.member?.user?.id;
  const none = i.type === 4 ? json({ type: 8, data: { choices: [] } }) : null;
  if (!isId(userId)) return none ?? only(WORDS.notMember);
  if (!sql) return none ?? only(WORDS.noDatabase);
  try {
    // Connecting and disconnecting: only the Discord account that typed it, and only its own connection.
    if (i.type === 2 && (i.data?.name === NAMES.connect || i.data?.name === NAMES.disconnect)) return await ownAccount(i, sql, env, userId);
    const person = await personForDiscord(sql, userId);
    const mine = groupsOf(person).map((g) => g.group.key);
    if (person === null || !mine.length) return none ?? only(WORDS.notMember);
    return await answer(i, sql, deps, person, mine);
  } catch {
    return none ?? only(WORDS.failed);
  }
}

const handle = (person: number) => (WORKING_GROUPS.handles[person] ? `@${WORKING_GROUPS.handles[person]}` : 'your account');

/**
 * /connect <code> and /disconnect, for the Discord account that typed them. Connecting gives the account its person's
 * group roles (and takes them from the account the person had connected before); disconnecting takes them away.
 */
async function ownAccount(i: Interaction, sql: Sql, env: GroupsDiscordEnv, userId: string): Promise<Answer> {
  if (i.data?.name === NAMES.connect) {
    const typed = String(i.data?.options?.find((o) => o.name === 'code')?.value ?? '').trim();
    if (!typed) return only(WORDS.connectNoCode);
    const r = await useConnectCode(sql, userId, typed);
    if (!r.ok) return only(r.why === 'too-many-tries' ? WORDS.connectTooMany : WORDS.connectWrong);
    const groups = groupsOf(r.person).map((g) => g.group.key);
    return {
      ...only(WORDS.connected(handle(r.person))),
      later: async () => {
        await matchRoles(env, userId, groups);
        for (const d of r.endedDiscordIds) await matchRoles(env, d, []);
      },
    };
  }
  const person = await disconnectDiscord(sql, userId);
  if (person === null) return only(WORDS.notConnected);
  return { ...only(WORDS.disconnected), later: async () => { await matchRoles(env, userId, []); } };
}

/** A member's request, once the switch, the signature, the server and the membership are checked. */
async function answer(i: Interaction, sql: Sql, deps: Deps, person: number, mine: string[]): Promise<Answer> {
  const { env } = deps;
  const channel = isId(i.channel_id) ? i.channel_id : '';
  const at = new Date(deps.now ?? Date.now()).toISOString();
  const opt = (name: string) => i.data?.options?.find((o) => o.name === name)?.value;

  /** The Shot or Design a command is about: the one chosen with shot:, else the thread's; only a group of theirs. */
  const target = async (): Promise<ItemHome | null> => {
    const chosen = opt('shot');
    const h = chosen !== undefined && chosen !== '' ? await itemHome(sql, Number(chosen)) : channel ? await threadItem(sql, channel) : null;
    return h && isMember(h.group, person) ? h : null;
  };

  // Autocomplete for shot: the Shots and Designs of their own groups.
  if (i.type === 4) {
    const typed = String(i.data?.options?.find((o) => o.focused)?.value ?? '');
    const found = await searchItems(sql, mine, typed);
    const many = mine.length > 1;
    return json({ type: 8, data: { choices: found.map((h) => ({ name: `${h.label} · ${h.board}${many ? ` (${h.group})` : ''}`.slice(0, 100), value: String(h.itemId) })) } });
  }

  // "Add as upload" (Nate, 2026-12-08, decision 5): your own message with one picture attached opens the recipe form
  // and the publishing agreement. The fallback, /upload with the picture as an option, only while its switch is on.
  const startUpload = async (a: Attachment | undefined, messageId: string | null): Promise<Answer> => {
    const here = channel ? await threadItem(sql, channel) : null;
    const group = here && isMember(here.group, person) ? here.group : mine.length === 1 ? mine[0] : null;
    if (!group) return only(WORDS.uploadWhichGroup);
    const open = uploadsOpen(group);
    if (!open.open) return only(open.why);
    const pic = pictureOf(a);
    if ('refused' in pic) return only(pic.refused);
    if (!channel) return only(WORDS.uploadWhichGroup);
    const held = await holdPicture(sql, { group, person, channelId: channel, messageId, url: pic.url, contentType: pic.contentType, size: pic.size });
    return json(uploadForm(held));
  };
  if (i.type === 2 && i.data?.type === 3 && i.data?.name === NAMES.addAsUpload) {
    const m = i.data.target_id ? i.data.resolved?.messages?.[i.data.target_id] : undefined;
    const authorId = m?.author?.id;
    if (!m || !isId(authorId) || authorId !== i.member?.user?.id) return only(WORDS.uploadNotYours);
    const atts = m.attachments ?? [];
    if (atts.length > 1) return only(WORDS.uploadOnePicture);
    if (!atts.length) return only(WORDS.uploadNoPicture(WORKING_GROUPS.discordUploadCommand));
    return startUpload(atts[0], isId(m.id) ? m.id : null);
  }
  if (i.type === 2 && i.data?.name === NAMES.upload) {
    if (!WORKING_GROUPS.discordUploadCommand) return only(WORDS.gone);
    const id = String(opt('picture') ?? '');
    return startUpload(i.data.resolved?.attachments?.[id], null);
  }
  // The form, sent back: agreed and saying who made it, the held picture is copied to the site at once and becomes an
  // Upload with that recipe (unfinished is fine: "Recipe incomplete"). The answer is "thinking" first, then the result.
  if (i.type === 5 && (i.data?.custom_id ?? '').startsWith(UPLOAD_SAVE)) {
    const heldId = Number((i.data?.custom_id ?? '').slice(UPLOAD_SAVE.length));
    const v = formValues(i.data?.components);
    const agreed = v.get('agree');
    if (!Array.isArray(agreed) || !agreed.includes('agree')) return only(WORDS.uploadNeedsAgreement);
    const madeBy = String(v.get('made_by') ?? '').trim();
    if (!madeBy) return only(WORDS.uploadNeedsMaker);
    const kindRaw = v.get('kind');
    const kind = Array.isArray(kindRaw) && (UPLOAD_KINDS as readonly string[]).includes(kindRaw[0]) ? kindRaw[0] : null;
    const how = String(v.get('how') ?? '').trim();
    if (!/^\d{1,15}$/.test(String(heldId))) return only(WORDS.uploadGone);
    const held = await useHeldPicture(sql, heldId, person);
    if (!held || !isMember(held.group, person)) return only(WORDS.uploadGone);
    if (!uploadsOpen(held.group).open) { await clearHeldLink(sql, held.id); return only(WORDS.uploadGone); }
    const token = i.token ?? '';
    return {
      ...json({ type: 5, data: { flags: 64 } }),
      later: async () => {
        try {
          const saved = await saveUpload(held.group, await fetchPicture(held.url));
          const u = await addUpload(sql, held.group, person, saved, { v: 1, made_by: madeBy, kind, anything_else: how }, UPLOAD_AGREEMENT);
          await linkHeldPicture(sql, held.id, u.id);
          await editOriginal(env, token, { content: WORDS.uploaded(`${SITE}/groups/${held.group}/upload/${u.id}`, u.complete), components: [] });
        } catch {
          await clearHeldLink(sql, held.id).catch(() => {});
          await editOriginal(env, token, { content: WORDS.uploadFailed, components: [] });
        }
      },
    };
  }

  // Slash commands.
  if (i.type === 2 && i.data?.type !== 3) {
    switch (i.data?.name) {
      case NAMES.note: {
        const text = String(opt('text') ?? '').trim();
        if (!text) return only(WORDS.empty);
        if (text.length > MAX_NOTE) return only(WORDS.tooLong);
        const h = await target();
        if (!h) return only(WORDS.notLinked);
        const v = await shownVersion(sql, h.group, h.itemId);
        if (!v) return only(WORDS.noVersion(h.label));
        const origin: DiscordOrigin = { from: 'note', channel_id: channel, interaction_id: isId(i.id) ? i.id : undefined, at, added_by: person };
        const k = String(opt('kind') ?? 'note');
        await addNote(sql, h.group, v.id, person, text, ['note', 'change', 'question'].includes(k) ? k : 'note', origin);
        return only(WORDS.noted(h.label, v.n, itemUrl(h)));
      }
      case NAMES.notes: {
        const chosen = opt('shot');
        const h = chosen !== undefined && chosen !== '' || channel ? await target() : null;
        if (chosen !== undefined && chosen !== '' && !h) return only(WORDS.gone);
        const rows = (await Promise.all(mine.map((g) => openNotes(sql, g)))).flat().filter((r) => !h || r.itemId === h.itemId)
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        return only(notesMessage(rows.map((r) => ({ item: r.item, versionN: r.versionN, person: r.person, body: r.body, kind: r.kind, state: r.state })), h ? `${h.label} (${h.board})` : 'all your groups', h ? itemUrl(h) : `${SITE}/groups`));
      }
      case NAMES.show: {
        const h = channel ? await threadItem(sql, channel) : null;
        if (!h || !isMember(h.group, person)) return only(WORDS.notLinkedHere);
        const v = await shownVersion(sql, h.group, h.itemId);
        if (!v) return only(WORDS.noVersion(h.label));
        const token = i.token ?? '';
        return {
          ...json({ type: 5 }),
          later: async () => {
            const img = await readVersionImage(v.imageKey).catch(() => null);
            const msg: DiscordMessage = { content: WORDS.showing(h.label, v.n, h.board), components: versionButtons(v.id, itemUrl(h)) };
            const ext = v.imageKey.slice(v.imageKey.lastIndexOf('.') + 1);
            const ok = img ? await editOriginal(env, token, msg, { name: `${h.label.replace(/[^A-Za-z0-9-]+/g, '-').slice(0, 40) || 'version'}-v${v.n}.${ext}`, type: img.type, bytes: img.bytes }) : false;
            if (!ok) await editOriginal(env, token, { content: WORDS.showFailed, components: [] });
          },
        };
      }
      case NAMES.link: {
        const h = await itemHome(sql, Number(opt('shot')));
        if (!h || !isMember(h.group, person)) return only(WORDS.gone);
        if (!isLead(h.group, person)) return only(WORDS.notLead);
        if (!channel) return only(WORDS.notLinkedHere);
        await linkThread(sql, h.group, channel, h.itemId, person);
        return only(WORDS.linked(h.label, h.board));
      }
      case NAMES.unlink: {
        const h = channel ? await threadItem(sql, channel) : null;
        if (!h) return only(WORDS.notLinkedNothing);
        if (!isLead(h.group, person)) return only(WORDS.notLead);
        await unlinkThread(sql, h.group, channel);
        return only(WORDS.unlinked);
      }
      default:
        return only(WORDS.gone);
    }
  }

  // "Add as note" (a message app): your own message in a linked thread becomes your note on its shown Version.
  if (i.type === 2 && i.data?.type === 3 && i.data?.name === NAMES.addAsNote) {
    const h = channel ? await threadItem(sql, channel) : null;
    if (!h || !isMember(h.group, person)) return only(WORDS.notLinkedHere);
    const m = i.data.target_id ? i.data.resolved?.messages?.[i.data.target_id] : undefined;
    // Only the person who used it, on their own message (Nate, 2026-12-07): never one member's words under another's name.
    const authorId = m?.author?.id;
    if (!m || !isId(authorId) || authorId !== i.member?.user?.id) return only(WORDS.messageNotYours);
    const text = (m.content ?? '').trim();
    if (!text) return only(WORDS.messageNoText);
    if (text.length > MAX_NOTE) return only(WORDS.tooLong);
    const v = await shownVersion(sql, h.group, h.itemId);
    if (!v) return only(WORDS.noVersion(h.label));
    const written = typeof m.timestamp === 'string' && !Number.isNaN(Date.parse(m.timestamp)) ? new Date(m.timestamp).toISOString() : at;
    await addNote(sql, h.group, v.id, person, text, 'note', { from: 'message', channel_id: channel, message_id: isId(m.id) ? m.id : undefined, at: written, added_by: person });
    return only(WORDS.addedAsNote(h.label, v.n, itemUrl(h)));
  }

  // "Looks right" (Nate, 2026-12-08, decision 10): a note to the lead on that Version, never counted or ranked.
  if (i.type === 3 && (i.data?.custom_id ?? '').startsWith(LOOKS_RIGHT)) {
    const raw = (i.data?.custom_id ?? '').slice(LOOKS_RIGHT.length);
    const vi = /^\d{1,15}$/.test(raw) ? await versionItem(sql, Number(raw)) : null;
    if (!vi || !isMember(vi.group, person)) return only(WORDS.gone);
    await addNote(sql, vi.group, vi.versionId, person, WORDS.looksRightBody, NOTE_KIND.looksRight, { from: 'right', channel_id: channel, interaction_id: isId(i.id) ? i.id : undefined, at, added_by: person });
    return only(WORDS.looksRightNoted(vi.label, vi.n, itemUrl(vi)));
  }

  // "Ask for a change": the button opens a box; the box, saved, is a note (a change) on that Version.
  if (i.type === 3 || i.type === 5) {
    const cid = i.data?.custom_id ?? '';
    const prefix = i.type === 3 ? ASK : ASK_SAVE;
    if (!cid.startsWith(prefix) || !/^\d{1,15}$/.test(cid.slice(prefix.length))) return only(WORDS.gone);
    const vi = await versionItem(sql, Number(cid.slice(prefix.length)));
    if (!vi || !isMember(vi.group, person)) return only(WORDS.gone);
    if (i.type === 3) {
      return json({ type: 9, data: { custom_id: `${ASK_SAVE}${vi.versionId}`, title: WORDS.askBox(vi.label, vi.n), components: [
        { type: 1, components: [{ type: 4, custom_id: 'change', label: WORDS.askField, style: 2, required: true, max_length: MAX_NOTE }] },
      ] } });
    }
    const text = ((i.data?.components ?? []).flatMap((r) => r.components ?? []).find((f) => f.custom_id === 'change')?.value ?? '').trim();
    if (!text) return only(WORDS.empty);
    if (text.length > MAX_NOTE) return only(WORDS.tooLong);
    await addNote(sql, vi.group, vi.versionId, person, text, 'change', { from: 'ask', channel_id: channel, interaction_id: isId(i.id) ? i.id : undefined, at, added_by: person });
    return only(WORDS.asked(vi.label, vi.n, itemUrl(vi)));
  }

  return only(WORDS.gone);
}
