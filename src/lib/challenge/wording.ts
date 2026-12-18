import { CHALLENGE } from '../config';
import { dateText, windowText } from './rules';
import { SHARE_WORDING } from './share-wording';
import { callNameOfSlug } from './names';

/**
 * The remix challenge's words. DRAFT wording: the rules are the plan's draft copy (docs/proposals/remix-challenge-plan.md,
 * "Challenge rules (draft copy)"), with every date built from CHALLENGE.dates (owner, 2026-10-31: no date is written
 * into copy; scripts/test-challenge.ts fails if one is). The rest was drafted by the coding agent (Claude, a closed
 * model by Anthropic) for the owner's review.
 */
const d = (k: Parameters<typeof dateText>[0], time = false) => dateText(k, { time });
/** The characters' call names, most named in the book first, from CHALLENGE.characters (their files' slugs). */
const callNames = () => CHALLENGE.characters.map(callNameOfSlug);
/**
 * "29 November": the close's day in Pacific time, from CHALLENGE.dates (no date is written into copy). The close is
 * stored as midnight ending the last day, so it is dateText's day ("Sunday 29 November"), without the weekday.
 */
const closedOn = () => dateText('closes').replace(/^\S+ /, '');
const listed = (xs: string[], last = 'or') => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${last} ${xs[xs.length - 1]}`);

export const CHALLENGE_WORDING = {
  // The challenge's name (owner, 2026-11-06): "Remix challenge" (was "Remix the cast").
  title: 'Remix challenge',
  draft: 'Draft wording: drafted for the owner, not yet approved.',
  /** The short marker, where a page has only one new line (the home page's row). */
  draftShort: 'Draft wording',
  /** The home page's row for /challenge (owner, 2026-11-03: a link on the home page). Draft wording. */
  homeLine: () => `The remix challenge, ${windowText()}: remix a character and publish it`,
  /**
   * Who can enter, said up front: on /challenge and before the consent screen of a challenge fork (owner, 2026-11-03,
   * these exact words). The score is the one already looked up at Generate: no new Neynar lookup.
   */
  // Draft wording (owner, 2026-11-05 evening): Farcaster, Lens and Bluesky, as the Submit line and the sign-in release say.
  whoCanEnter: () => `Entering needs a Farcaster, Lens or Bluesky account that passes the site’s check; we check when you press ${CHALLENGE.pictureEntries ? 'Make it' : 'Generate'}.`,
  intro: () =>
    CHALLENGE.pictureEntries && !CHALLENGE.moments
      ? // The owner's words (2026-11-08, the simpler challenge), exactly; "12 to 29 November" and the names come from config
        // (windowText, CHALLENGE.characters), and scripts/test-challenge-moments.ts ties the whole line to his text.
        `From ${windowText()}, make your own picture of ${listed(callNames())}: start from one of their pictures, change what you like, pick a style and a model, and publish it. To enter, post it on Farcaster, Lens or Bluesky and submit the post. Your picture gets its own page, credited back to what you built on.`
      : CHALLENGE.pictureEntries
      ? // Approved by the owner (2026-11-06; "reviewed by the coordinator, approved by the owner"), the dates and names from config.
        `From ${windowText()}, make your own picture of ${listed(callNames())}: start from one of their pictures, set it at a moment from the book, change what you like, and publish it. To enter, post it on Farcaster, Lens or Bluesky and submit the post. Your picture gets its own page, credited back to what you built on.`
      : `From ${windowText()}, make your own version of ${listed(callNames())} on snowmoon.party: start from a published sheet, or from someone else’s remix, change it, and publish. Your version gets its own page, credited back to what you built on.`,
  nextHead: 'What happens next.',
  // Owner, 2026-11-12: "There is no prize for now" is dropped from the rules; the prize line waits for his rewards
  // decision. Matches Terms §6e's backstory sentences (2026-11-12); "the final version" dropped.
  next: () => 'How any other rewards are chosen is added to the rules before entries close.',
  rulesHead: 'The rules.',
  // Much shorter (owner, 2026-11-12): remixing; only remixes count; additions; Submit is a full entry, one a day, and
  // withdrawing; where to post; the poidh bounty is an optional extra; the Neynar score figure. DRAFT wording, except
  // the owner's line on additions (2026-11-11) and the withdraw and score sentences (approved before).
  rules: () => [
    'Make your own picture by remixing: start from one of a character’s pictures on the challenge pages, a base or any remix, including your own. Only remixes count. A picture made from scratch isn’t an entry.',
    // The owner's words (2026-11-11): bases and characters (Lord Ephelion) are added during the challenge.
    'New starting pictures and characters may be added during the challenge.',
    // Withdrawing kept (owner, 2026-11-12), in the words approved before.
    'Submitting your post is a full entry: press Submit on your picture’s page with the link to your post about it. You can submit one picture a day (Pacific time). Until entries close you can withdraw a submission; that day’s submission isn’t given back.',
    'Share your picture anywhere, including X. The post you submit must be on Farcaster, Lens or Bluesky, because that’s where the site can check it’s yours.',
    'The poidh bounty for backstories is an optional extra.',
    // The Neynar score figure kept (owner, 2026-11-12), in the words approved before.
    `A Farcaster account passes the site’s check with a Neynar score of at least ${CHALLENGE.neynarMinScore}, fixed for the whole challenge; Lens and Bluesky accounts pass their own checks, the same ones that let them make pictures.`,
  ],
  // DRAFT (owner, 2026-11-12): admins' pictures may be submitted as examples, never entries.
  adminsLine: 'Admins can share examples too, but theirs aren’t entries.',
  notAffiliated: 'An independent adaptation of Snowmoon by Vitalik Buterin (GPL-3.0), not affiliated with him.',
  deadline: () => `Entries close ${d('closes', true)}.`,
  opensOn: () => `Entries open ${d('opens', true)}.`,
  closed: () => `Entries closed ${d('closes', true)}.`,
  /**
   * After the close, in the past tense (the audit, Nate 2026-12-17: the closed remix challenge pages say "closed on 29
   * November" in the past tense, and "Remix this" goes to Remix a character). Coding agent's wording.
   */
  closedOn: () => `The remix challenge closed on ${closedOn()}.`,
  introClosed: () =>
    `From ${windowText()}, people made their own pictures of ${listed(callNames())}: they started from one of their pictures, changed what they liked, picked a style and a model, and published it. To enter, they posted it on Farcaster, Lens or Bluesky and submitted the post. Each picture has its own page, credited back to what it built on.`,
  rulesClosed: () => [
    'Pictures were made by remixing: starting from one of a character’s pictures on the challenge pages, a base or any remix, including your own. Only remixes counted; a picture made from scratch wasn’t an entry.',
    'New starting pictures and characters were added during the challenge.',
    'Submitting a post was a full entry: its maker pressed Submit on the picture’s page with the link to their post about it, one picture a day (Pacific time). Until entries closed, a submission could be withdrawn.',
    'Pictures could be shared anywhere, including X. The post submitted had to be on Farcaster, Lens or Bluesky, because that’s where the site could check it was its maker’s.',
    'The poidh bounty for backstories was an optional extra.',
    `A Farcaster account passed the site’s check with a Neynar score of at least ${CHALLENGE.neynarMinScore}, fixed for the whole challenge; Lens and Bluesky accounts passed their own checks.`,
  ],
  adminsLineClosed: 'Admins could share examples too, but theirs weren’t entries.',
  /** A character's page after the close: what replaces "Start from a picture, … then publish and post it." */
  makeLineClosed: () => `The remix challenge closed on ${closedOn()}. “Remix this” now opens Remix a character: start from a picture, describe what to change, then publish it.`,
  countsHeadClosed: 'Entrants',
  entriesHeadClosed: 'Entries',
  startFrom: 'Sheets to start from',
  /** Once a character's bases are picked (CHALLENGE.bases). Draft wording (owner, 2026-11-03). */
  startFromBases: 'Bases to start from',
  noSheetYet: (name: string) => `No sheet of ${name} is published yet.`,
  readBook: (name: string) => `What the book says about ${name}`,
  entriesHead: 'Entries so far',
  entriesOrder: 'Newest first.',
  entriesNone: 'No entries yet.',
  entriesOff: 'Entries will be listed here once the challenge starts.',
  entrants: (n: number) => `${n} ${n === 1 ? 'person has' : 'people have'} entered`,
  adminsHead: 'Made by admins (not entries)',
  badge: 'Entry',
  /** An entry's row: the character, then the sheet's name when it has one (launch rehearsal, 2026-11-02: an untitled sheet read "Bai: Bai"). */
  entryLabel: (name: string, title: string) => (title.trim() ? `${name}: ${title.trim()}` : name),
  /** Draft wording (owner, 2026-11-04: a person may have up to three entries, so "an entry", not "its maker's entry"). */
  badgeNote: (name: string) => `Submitted as an entry for ${name} in the remix challenge.`,
  /** On a challenge character's sheet that isn't an entry, while the window is open (launch rehearsal, 2026-11-02: no page but an entry linked to /challenge). */
  sheetInvite: (name: string) => `${name} is in the remix challenge: remix this sheet, change it and publish to enter.`,
  /** A remix that can be entered but isn't yet (owner, 2026-11-04: only Submit makes an entry). Draft wording. */
  candidateNote: (name: string) => `Made during the remix challenge. It isn’t an entry for ${name} unless its maker submits it.`,
  /** A candidate's note once entries are closed: Submit is refused then (launch rehearsal, 2026-11-02). Draft wording. */
  candidateClosedNote: (name: string) => `Made during the remix challenge. Entries are closed: it wasn’t submitted as an entry for ${name}.`,
  adminNote: 'Made by an admin during the remix challenge: admins’ pictures and versions aren’t entries.',
  // DRAFT (owner, 2026-11-12): an admin's picture submitted with its post is shown as an example, never an entry. The
  // label and its ⓘ are the owner's words; the Submit lines for admins are the coding agent's (Claude, a closed model by
  // Anthropic). The ⓘ changed on the owner's word (2026-11-16): he may still reward an admin's work another way.
  exampleLabel: 'Admin example',
  exampleInfo: 'Not an entry in the challenge.',
  exampleSubmitHead: 'Then submit it as an example',
  exampleSubmitted: 'Submitted as an example. It isn’t an entry.',
  /**
   * "Published, not entered yet" on /challenge/entries, below the entries (2026-11-27). Reread by the owner on
   * 2026-11-28 ("Reread: the heading "Published, not entered yet", "Enter it", and the line with one sentence added"):
   * the heading and "Enter it" are his words; the line was drafted by the coding agent (Claude, a closed model by
   * Anthropic), and its last sentence is his.
   */
  notEnteredHead: 'Published, not entered yet',
  notEnteredLine: 'These were published during the challenge but haven’t been submitted yet. Only submitted pictures are entries. Their makers can still enter them until entries close.',
  notEnteredDraft: false as boolean,
  enterIt: 'Enter it',
  // Submit (owner, 2026-11-04). Draft wording.
  submitHead: 'Submit as an entry',
  submitNote: () => 'A remix becomes an entry only when you submit it, with the link to your post about it on Farcaster, Bluesky or Lens; the post must be yours and link to this page. You can submit one remix a day (Pacific time).',
  submitLabel: 'Your post’s address (Farcaster, Bluesky or Lens)',
  submit: 'Submit',
  // "Post it first" on Submit (overnight run 2026-11-05, item 4): the head, the note, the button labels and the post's
  // words, approved as drafted (owner, 2026-11-05, "reviewed by the coordinator, approved by the owner"). Each button opens that network's own compose screen with the words and
  // this page's link filled in; nothing is posted or stored by us, and the person pastes the post's link below.
  submitPostHead: 'Post it first',
  submitPostNote: 'Each button opens that network with a short post and this page’s link filled in. Post it there, then paste your post’s address below.',
  submitPostOn: (network: string) => `Post on ${network}`,
  submitPostText: (name: string) => `My remix of ${name}, for the Snowmoon Party remix challenge`,
  submitted: 'Submitted: this is now one of your entries.',
  submissionsLeft: (n: number) => (n > 0 ? 'You can submit one remix today.' : 'You’ve submitted today. You can submit again tomorrow (Pacific time).'),
  withdraw: 'Withdraw',
  withdrawNote: 'Until entries close you can withdraw it. Withdrawing doesn’t give back today’s submission.',
  withdrawn: 'Withdrawn: it is no longer an entry.',
  /** Withdraw asks once (owner, 2026-11-07, these words): "Withdraw this entry?" with Withdraw and Cancel. */
  withdrawAsk: 'Withdraw this entry?',
  withdrawCancel: 'Cancel',
  /** Under the question (owner, 2026-11-07, approved). */
  withdrawAskNote: 'It still counts as today’s entry, so you can enter again tomorrow.',
  /**
   * A challenge picture's page, /challenge/p/<version> (owner, 2026-11-16). DRAFT wording until the owner's OK. "Share"
   * and "Remix" for everyone, its maker included (the rules let you remix your own); "Share" opens the list of "Post on
   * Farcaster", "Post on Bluesky", "Post on Lens" and "Copy link" (open right after publishing, closed on any later
   * visit); for its maker, "Submit your post" below them until it is submitted. Every word here is the owner's
   * (2026-11-16). Any word on these parts of the page the owner didn't give was written by the coding agent (Claude, a
   * closed model by Anthropic); this block adds none: "Link copied." and "one a day" are the page's existing words
   * (./picture-wording.ts).
   */
  picturePage: {
    remix: 'Remix',
    share: 'Share',
    postOn: { farcaster: 'Post on Farcaster', bluesky: 'Post on Bluesky', lens: 'Post on Lens' },
    copy: 'Copy link',
    submitHead: 'Submit your post',
  },
  // Share and "Posted on": the words that don't name the challenge are in ./share-wording.ts.
  ...SHARE_WORDING,
  /** While entries are open, on a challenge character's sheet (owner, 2026-11-03: the share text mentions the challenge). Draft wording. */
  // The share text (owner, 2026-11-06), exactly: "My remix of {name}, for the Snowmoon Party remix challenge".
  shareTextOpen: (name: string) => `My remix of ${name}, for the Snowmoon Party remix challenge`,
  /**
   * The same post for anyone but the sheet's maker: never "My remix" (owner, 2026-11-07, approved). `by` names everyone
   * the page credits as maker, joined with "and", written by the @ rule (src/lib/challenge/share-makers.ts).
   */
  shareTextOthers: (name: string, by: string) => `${name} by ${by}, in the Snowmoon Party remix challenge`,
  /**
   * The publish confirmation of a version that can be entered (owner, 2026-11-04: only Submit makes an entry; it
   * replaces the owner's 2026-11-03 line "This is your entry for …"). Draft wording.
   */
  publishedCandidate: (name: string) => `To enter it for ${name}, press Submit on its page, with the link to your post about it.`,
  /**
   * The publish confirmation when Neynar didn't answer at publish (decision 'unchecked'): the version is published but
   * doesn't count (owner, 2026-11-03: accept it, and say so on the spot). Draft wording.
   */
  publishedUnchecked: (name: string) =>
    `This version won’t count as your entry for ${name}: Neynar, which scores Farcaster accounts, didn’t answer when you published, so the site couldn’t check your account. Publish another version later and submit that one; an entry you already submitted still counts.`,
};

export const CHALLENGE_CHARACTERS = CHALLENGE.characters;
