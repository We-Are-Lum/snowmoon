/**
 * Working groups' Discord commands and every word they show (docs/proposals/working-groups-discord.md; DRAFT wording,
 * for Nate's reread). Registered in the server by the owner (src/app/api/groups/discord/commands/route.ts), one by one,
 * beside X posts' /xpost. The group commands are hidden by default (default_member_permissions "0": only the server's
 * admins see them until Nate lets the groups' roles use them in Server Settings → Integrations); /connect and
 * /disconnect are for anyone in the server, since a member connects before they have the group's role. The site refuses
 * anyone who isn't a member anyway. Server channels only (contexts [0]).
 */
import { WORKING_GROUPS } from '../../config';
import { KIND_LABEL, UPLOAD_KINDS } from '../upload-recipe';

export const SITE = 'https://snowmoon.party';
export const NAMES = { note: 'note', notes: 'notes', show: 'show', link: 'link', unlink: 'unlink', addAsNote: 'Add as note', connect: 'connect', disconnect: 'disconnect', addAsUpload: 'Add as upload', upload: 'upload' } as const;
/** Button and box ids: "wg:ask:<Version id>" opens the box; "wg:ask-save:<Version id>" saves it. */
export const ASK = 'wg:ask:';
export const ASK_SAVE = 'wg:ask-save:';
/** The upload form's id: "wg:upload:<held picture id>". */
export const UPLOAD_SAVE = 'wg:upload:';
/** The "Looks right" button under a shown Version: "wg:right:<Version id>". */
export const LOOKS_RIGHT = 'wg:right:';
export const MAX_NOTE = 2000;
/** Whether a Discord interaction is the working groups' (one of their commands, or a "wg:" button or box), for the shared endpoint. */
export function isGroupsInteraction(i: unknown): boolean {
  const x = (i ?? {}) as { type?: number; data?: { name?: unknown; custom_id?: unknown } };
  if (x.type === 2 || x.type === 4) return (Object.values(NAMES) as string[]).includes(String(x.data?.name ?? ''));
  if (x.type === 3 || x.type === 5) return String(x.data?.custom_id ?? '').startsWith('wg:');
  return false;
}

const shot = (required: boolean, description: string) => ({ type: 3, name: 'shot', description, required, autocomplete: true });
const base = { type: 1, contexts: [0], default_member_permissions: '0' };

export const COMMANDS = [
  { ...base, name: NAMES.note, description: 'Leave a note on a Shot or Design (its shown Version), for your working group.',
    options: [{ type: 3, name: 'text', description: 'Your note', required: true, max_length: MAX_NOTE }, shot(false, 'Which Shot or Design (not needed in its own thread)'),
      { type: 3, name: 'kind', description: 'A Note (the default), an Ask for a change, or a Question', required: false,
        choices: [{ name: 'Note', value: 'note' }, { name: 'Ask for a change', value: 'change' }, { name: 'Question', value: 'question' }] }] },
  { ...base, name: NAMES.notes, description: 'Read the asks still waiting: this thread\'s Shot or Design, the one you choose, or all.',
    options: [shot(false, 'Which Shot or Design (default: this thread\'s, else all)')] },
  { ...base, name: NAMES.show, description: 'Show this thread\'s Shot or Design: its shown Version, with "Ask for a change".' },
  { ...base, name: NAMES.link, description: 'Lead: link this thread to a Shot or Design.', options: [shot(true, 'The Shot or Design')] },
  { ...base, name: NAMES.unlink, description: 'Lead: unlink this thread from its Shot or Design.' },
  { type: 3, name: NAMES.addAsNote, contexts: [0], default_member_permissions: '0' },
  // Nate, 2026-12-08 (decision 5): your own message with one picture attached becomes an Upload, after the recipe form
  // and the publishing agreement.
  { type: 3, name: NAMES.addAsUpload, contexts: [0], default_member_permissions: '0' },
  // Anyone in the server: a member connects before the bot gives them the group's role. A wrong code counts against
  // the Discord account that typed it (src/lib/discord/connections.ts).
  { type: 1, contexts: [0], name: NAMES.connect, description: 'Connect your Discord account to snowmoon.party, with the code from snowmoon.party/groups.',
    options: [{ type: 3, name: 'code', description: 'The code shown on snowmoon.party/groups', required: true, max_length: 20 }] },
  { type: 1, contexts: [0], name: NAMES.disconnect, description: 'Disconnect your Discord account from snowmoon.party.' },
] as const;

/**
 * The fallback, kept ready (Nate, 2026-12-09): if "Add as upload" turns out not to receive the message's picture, /upload
 * takes the picture as an attachment option instead. Registered only while WORKING_GROUPS.discordUploadCommand is on.
 */
export const UPLOAD_COMMAND = { ...base, name: NAMES.upload, description: 'Add a picture as an Upload for your working group, with its recipe.',
  options: [{ type: 11, name: 'picture', description: 'One picture (PNG, JPEG or WebP, at most 8 MB)', required: true }] } as const;

/** What "Register the Discord commands" adds: the commands, and /upload only while its switch is on. */
export const commandsToRegister = (): readonly { name: string }[] => (WORKING_GROUPS.discordUploadCommand ? [...COMMANDS, UPLOAD_COMMAND] : COMMANDS);

export const WORDS = {
  off: 'Working groups in Discord are off.',
  wrongServer: 'This works only in the Snowmoon server.',
  notMember: 'This is for working group members. If you are one, connect your Discord account first: on snowmoon.party/groups choose "Connect Discord", then type /connect here with the code.',
  gone: 'That isn\'t available any more.',
  noDatabase: 'The site can\'t reach its records just now. Try again later.',
  failed: 'Something went wrong on the site. Try again later.',
  notLinked: 'This thread isn\'t linked to a Shot or Design. Choose one with `shot:`, or ask the lead to `/link` this thread.',
  notLinkedHere: 'This works in a thread linked to a Shot or Design (the lead links it with `/link`).',
  noVersion: (label: string) => `${label} has no Versions yet.`,
  empty: 'Write the note first.',
  tooLong: `A note is at most ${MAX_NOTE.toLocaleString('en-US')} characters.`,
  noted: (label: string, n: number, url: string) => `Noted on ${label} v${n}. It's on the site: ${url}`,
  asked: (label: string, n: number, url: string) => `Your change for ${label} v${n} is noted. It's on the site: ${url}`,
  noOpen: 'No asks waiting.',
  openHead: (where: string) => `Asks waiting, ${where}:`,
  more: (k: number) => `…and ${k} more on the site.`,
  notLead: 'Only the group\'s lead can do this.',
  linked: (label: string, board: string) => `This thread is now ${label} (${board}). \`/note\` here adds to its shown Version; \`/show\` shows it.`,
  unlinked: 'This thread is no longer linked.',
  notLinkedNothing: 'This thread wasn\'t linked.',
  showing: (label: string, n: number, board: string) => `${label} v${n} (${board})`,
  showFailed: 'The picture couldn\'t be shown just now.',
  messageNotYours: 'Only your own message can become your note.',
  messageNoText: 'That message has no text to add.',
  addedAsNote: (label: string, n: number, url: string) => `Added as a note on ${label} v${n}. It's on the site: ${url}`,
  askButton: 'Ask for a change',
  looksRightButton: 'Looks right',
  looksRightBody: 'Looks right.',
  looksRightNoted: (label: string, n: number, url: string) => `Noted for the lead: ${label} v${n} looks right to you. It's on the site: ${url}`,
  askKind: { change: 'Ask for a change', question: 'Question' } as Record<string, string>,
  inRun: 'a Run is on it',
  openButton: 'Open on snowmoon.party',
  askBox: (label: string, n: number) => `A change for ${label} v${n}`.slice(0, 45),
  askField: 'What should change?',
  registerOff: 'Working groups in Discord are off.',
  connectNoCode: 'Type the code from snowmoon.party/groups after /connect.',
  connected: (handle: string) => `Connected: this Discord account is now ${handle} on snowmoon.party. You can use the working group commands here, and your group's channels appear in a moment.`,
  connectWrong: 'That code isn\'t right, or it has expired or been used. Make a new one on snowmoon.party/groups.',
  connectTooMany: 'Too many wrong codes from this Discord account. Try again in an hour.',
  disconnected: 'Disconnected: this Discord account is no longer connected to snowmoon.party, and your group\'s roles here are taken away.',
  notConnected: 'This Discord account isn\'t connected to snowmoon.party.',
  uploadNotYours: 'Only your own message can become your Upload.',
  uploadNoPicture: (fallback: boolean) => `That message has no picture the site can see.${fallback ? ' Use /upload with the picture instead.' : ''}`,
  uploadOnePicture: 'One picture at a time for now: attach just one to the message.',
  uploadNotPicture: 'Only a PNG, JPEG or WebP picture can be an Upload.',
  uploadTooBig: 'A picture must be at most 8 MB.',
  uploadWhichGroup: 'Use it in a thread linked to one of your group\'s Shots or Designs.',
  uploadTitle: 'Add as upload',
  uploadIntro: (agreement: string) => `To add this picture, agree to how it would be published: "${agreement}" Anything you leave out of the recipe can be added on the site.`,
  madeByLabel: 'Who made it',
  kindLabel: 'What kind',
  howLabel: 'How it was made, if known',
  howDescription: 'The tool, the prompt, the settings…',
  agreeLabel: 'The agreement above',
  agreeOption: 'I agree',
  uploadNeedsAgreement: 'Agree to the publishing agreement first.',
  uploadNeedsMaker: 'Say who made it.',
  uploadGone: 'That form has expired. Use "Add as upload" again.',
  uploaded: (url: string, complete: boolean) => `Added as an Upload: ${url}${complete ? '' : ' Recipe incomplete: add the rest on the site.'}`,
  uploadFailed: 'The picture couldn\'t be copied just now. Use "Add as upload" again.',
} as const;

export const KIND_OPTIONS = UPLOAD_KINDS.map((k) => ({ label: KIND_LABEL[k], value: k }));

/** The site's words for connecting a Discord account (the groups page; DRAFT, for Nate's reread). */
export const CONNECT_WORDS = {
  heading: 'Discord',
  notConnected: 'Your Discord account isn\'t connected. Connect it to use your group\'s channels and commands in the Snowmoon Discord server.',
  connectButton: 'Connect Discord',
  codeIntro: 'In the Snowmoon Discord server, type /connect and this code. It works once, for 10 minutes.',
  copy: 'Copy',
  copied: 'Copied',
  waiting: 'Waiting for /connect…',
  expired: 'This code has expired. Make a new one.',
  tooMany: 'You\'ve made 5 codes in the last hour. Try again later.',
  connected: (since: string) => `Connected to your Discord account since ${since}.`,
  disconnectButton: 'Disconnect',
  disconnectedNote: 'Disconnected. Your group\'s roles in the Discord server are taken away.',
  matchButton: 'Match Discord roles',
  matched: (given: number, taken: number, notInServer: number) => `Discord roles matched: ${given} given, ${taken} taken away${notInServer ? `; ${notInServer} connected account${notInServer === 1 ? ' isn\'t' : 's aren\'t'} in the server` : ''}.`,
} as const;
