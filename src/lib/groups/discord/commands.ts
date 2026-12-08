/**
 * Working groups' Discord commands and every word they show (docs/proposals/working-groups-discord.md; DRAFT wording,
 * for Nate's reread). Registered in the server by the owner (src/app/api/groups/discord/commands/route.ts), one by one,
 * beside X posts' /xpost. Hidden by default (default_member_permissions "0": only the server's admins see them until
 * Nate lets the two members use them in Server Settings → Integrations); the site refuses anyone who isn't a member
 * anyway. Server channels only (contexts [0]).
 */
export const SITE = 'https://snowmoon.party';
export const NAMES = { note: 'note', notes: 'notes', show: 'show', link: 'link', unlink: 'unlink', addAsNote: 'Add as note' } as const;
/** Button and box ids: "wg:ask:<Version id>" opens the box; "wg:ask-save:<Version id>" saves it. */
export const ASK = 'wg:ask:';
export const ASK_SAVE = 'wg:ask-save:';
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
    options: [{ type: 3, name: 'text', description: 'Your note', required: true, max_length: MAX_NOTE }, shot(false, 'Which Shot or Design (not needed in its own thread)')] },
  { ...base, name: NAMES.notes, description: 'Read the open notes: this thread\'s Shot or Design, the one you choose, or all.',
    options: [shot(false, 'Which Shot or Design (default: this thread\'s, else all)')] },
  { ...base, name: NAMES.show, description: 'Show this thread\'s Shot or Design: its shown Version, with "Ask for a change".' },
  { ...base, name: NAMES.link, description: 'Lead: link this thread to a Shot or Design.', options: [shot(true, 'The Shot or Design')] },
  { ...base, name: NAMES.unlink, description: 'Lead: unlink this thread from its Shot or Design.' },
  { type: 3, name: NAMES.addAsNote, contexts: [0], default_member_permissions: '0' },
] as const;

export const WORDS = {
  off: 'Working groups in Discord are off.',
  wrongServer: 'This works only in the Snowmoon server.',
  notMember: 'This is for working group members.',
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
  noOpen: 'No open notes.',
  openHead: (where: string) => `Open notes, ${where}:`,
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
  openButton: 'Open on snowmoon.party',
  askBox: (label: string, n: number) => `A change for ${label} v${n}`.slice(0, 45),
  askField: 'What should change?',
  registerOff: 'Working groups in Discord are off.',
} as const;
