/**
 * Every new word on screen for the group's Home, the Scene and Study pages and the notes thread (Nate, 2026-12-08/09:
 * step 2 of docs/proposals/working-groups-group-page-and-discord.md). DRAFT wording, for Nate's reread; one place, so
 * the reread is one list. Plain data, safe in the browser. "Looks right" is a note to the lead: nothing here counts it.
 */
export const KIND_WORDS: Record<string, string> = { change: 'Ask for a change', question: 'Question', note: 'Note', answer: 'Reply', keep: 'Looks right' };

export const STATE_WORDS = {
  open: 'Open',
  in_run: 'In a Run',
  answered: (n: number | null) => (n ? `Answered in v${n}` : 'Answered'),
  asked_again: 'Asked again',
  resolved: 'Resolved',
  wont_do: 'Won’t do',
} as const;

export const CHIP_WORDS = {
  needsReview: 'Needs review',
  asksOpen: (k: number) => `Asks open (${k})`,
  inTheWorks: 'In the works',
  picked: 'Picked',
  earlierPick: 'Earlier pick',
} as const;

export const FILTER_WORDS = { all: 'All', needsReview: 'Needs review', asksOpen: 'Has open asks', picked: 'Picked', earlierPick: 'Made with an earlier pick' } as const;

export const HOME_WORDS = {
  needsYou: 'Needs you',
  newSince: (k: number) => `New since you last looked (${k})`,
  andMore: (k: number) => `and ${k} more`,
  markAllSeen: 'Mark all as seen',
  nothingNew: 'Nothing new since you last looked.',
  yourAnswered: (k: number) => `Your asks that were answered (${k})`,
  answeredHint: 'Resolve them, or ask again, on their pages.',
  questionsWaiting: (k: number) => `Questions waiting for an answer (${k})`,
  incompleteUploads: (k: number) => `Your Uploads with “Recipe incomplete” (${k})`,
  nothingNeedsYou: 'Nothing needs you right now.',
  inTheWorks: 'In the works',
  asksOpen: 'Asks open',
  asksOn: (k: number, run: boolean) => `${k} ask${k === 1 ? '' : 's'} open${run ? ', a Run is on it' : ''}`,
  noAsks: 'No asks open.',
  runsRunning: 'Runs running',
  runLine: (changes: number, cost: string, cap: string) => `${changes} change${changes === 1 ? '' : 's'} · spent ${cost} of the ${cap} cap`,
  noRuns: 'No Run is running.',
  current: 'Current',
  currentHint: 'The picks, by Scene and Study.',
  nothingPicked: 'Nothing picked yet.',
  lately: 'Lately',
  today: 'Today',
  yesterday: 'Yesterday',
  nothingLately: 'Nothing in the last 14 days.',
  openBoard: (kind: 'scene' | 'study') => `Open the ${kind === 'scene' ? 'Scene' : 'Study'}’s page`,
} as const;

/** One line of "Lately": who did what. Never a count per person, never a ranking. */
export const ACTIVITY_WORDS = {
  versions: (k: number, run: number | null) => (run ? `Run ${run} added ${k} Version${k === 1 ? '' : 's'}` : `added ${k} Version${k === 1 ? '' : 's'}`),
  note: { change: 'asked for a change on', question: 'asked a question on', note: 'left a note on', answer: 'replied on', keep: 'said this looks right:' } as Record<string, string>,
  pick: 'picked',
  resolution: { resolved: 'resolved an ask on', wont_do: 'marked an ask Won’t do on', reopened: 'reopened an ask on' } as Record<string, string>,
  upload: (id: number) => `added Upload ${id}`,
  runStarted: (id: number) => `approved Run ${id}`,
  runFinished: (id: number) => `Run ${id} ended`,
} as const;

export const THREAD_WORDS = {
  heading: 'Notes',
  none: 'No notes yet.',
  on: (n: number | null) => (n ? `on v${n}` : ''),
  fromDiscord: 'from Discord',
  followsAsk: 'Asks again after',
  thisEarlierAsk: 'an earlier ask',
  askedAgainAs: 'Asked again:',
  theNewAsk: 'the new ask',
  resolvedBy: (who: string) => `Resolved by ${who}`,
  wontDoBy: (who: string, reason: string) => `Won’t do (${who}): ${reason}`,
  reopenedBy: (who: string) => `Reopened by ${who}`,
  resolve: 'Resolve',
  wontDo: 'Won’t do',
  wontDoLabel: 'Why not? The group sees this.',
  reopen: 'Reopen',
  askAgain: 'Ask again',
  askAgainLabel: 'What still needs to change?',
  reply: 'Reply',
  replyLabel: 'Your reply',
  send: 'Send',
  cancel: 'Cancel',
  delete: 'Delete',
  formHeading: 'Leave a note',
  onVersion: 'On',
  version: (n: number) => `Version ${n}`,
  yourNote: 'Your note',
  looksRight: 'Looks right',
  looksRightBody: 'Looks right.',
  looksRightHint: (n: number) => `Tells the lead Version ${n} looks right to you. Never counted.`,
} as const;

/** "Go through" (Review mode, named so on screen: Nate, 2026-12-09) and Compare. */
export const GO_WORDS = {
  title: 'Go through',
  setNew: 'New since you last looked',
  setRun: (id: number) => `Run ${id}`,
  of: (k: number, n: number) => `${k} of ${n}`,
  versionLine: (item: string, n: number) => `${item} · Version ${n}`,
  answers: (who: string, body: string) => `Answers ${who}: “${body}”`,
  before: (n: number) => `Before: Version ${n}`,
  showingBefore: (n: number) => `Showing Version ${n}, the one before`,
  hint: 'Swipe, or use the arrow keys.',
  looksRight: 'Looks right',
  askForChange: 'Ask for a change',
  question: 'Question',
  skip: 'Skip',
  previous: 'Previous',
  send: 'Send and go on',
  cancel: 'Cancel',
  askLabel: 'What should change?',
  questionLabel: 'Your question',
  summary: (looked: number, asks: number, questions: number) => `${looked} looked at, ${asks} ask${asks === 1 ? '' : 's'} for a change, ${questions} question${questions === 1 ? '' : 's'}.`,
  done: 'All done.',
  back: 'Back to the group',
  empty: 'Nothing to go through here.',
  goNew: 'Go through these',
  goBoard: (kind: string) => `Go through this ${kind === 'scene' ? 'Scene' : 'Study'}`,
  goRun: 'Go through this Run',
  open: 'Open its page',
} as const;

export const COMPARE_WORDS = {
  heading: 'Compare',
  first: 'First',
  second: 'Second',
  version: (n: number) => `Version ${n}`,
  show: (n: number) => `Show Version ${n}`,
  showing: (n: number) => `Showing Version ${n}`,
  same: 'Choose two different Versions.',
} as const;

/** "Chosen for this group" (Nate, 2026-12-09): the city, the drawing style and each character, with their current picks. */
export const CHOSEN_WORDS = {
  heading: 'Chosen for this group',
  hint: 'This group’s own picks. The site’s character pages don’t change.',
  as: { city: 'The city', style: 'The drawing style', character: 'A character' } as Record<string, string>,
  notPicked: 'Not picked yet',
  none: 'Nothing chosen yet. The lead marks the city, the drawing style and each character on their Designs.',
} as const;

/** The lead's "Arrange" on a Shot's or Design's page, and the picks' history (Nate, 2026-12-09). */
export const ARRANGE_WORDS = {
  summary: 'Arrange',
  chosenLabel: 'Show in “Chosen for this group” as',
  notShown: 'Not shown',
  save: 'Save',
  saved: 'Saved.',
  moveLabel: (kind: string) => `Move to another ${kind === 'scene' ? 'Scene' : 'Study'}`,
  nameLabel: 'Name',
  move: 'Move',
  moved: (title: string) => `Moved to ${title}.`,
  nowhere: (kind: string) => `This group has no other ${kind === 'scene' ? 'Scene' : 'Study'} yet.`,
  picked: (n: number, date: string) => `Picked: v${n}, since ${date}.`,
  before: (list: string) => `Picked before: ${list}.`,
} as const;

/** Rounds (Nate, 2026-12-09): who has gone through a Run, and whether it is ready for the next. */
export const ROUND_WORDS = {
  heading: 'Who has gone through it',
  /** Another member: only whether they went through it and left notes (Nate, 2026-12-09), never how many. */
  other: (who: string, through: boolean, noted: boolean) => `${who}: ${through ? 'went through it' : 'not yet'}, ${noted ? 'left notes' : 'no notes yet'}`,
  /** You: your own numbers too. */
  self: (who: string, through: boolean, looked: number, of: number, noted: boolean) =>
    `${who} (you): ${through ? 'went through it' : `looked at ${looked} of ${of}`}, ${noted ? 'left notes' : 'no notes yet'}`,
  ready: (k: number) => `Ready for the next Run: ${k} members have given feedback.`,
  notReady: (k: number, need: number) => `Not ready yet: ${k} of the ${need} needed have given feedback.`,
  leadOnly: 'The lead starts the next Run; nothing starts on its own.',
  chip: 'Ready for the next Run',
} as const;
