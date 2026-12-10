/**
 * Every word the X posts cards show in Discord (plan docs/proposals/x-posts.md, section 3). This edition's own; reread by
 * the owner on 2026-12-07 ("My reread of the 69 lines in 'X posts: every line to reread' is OK"; items 2 to 69, this
 * file and the admin page). Drafted by the coding agent (Claude, a closed model by Anthropic). Nothing here is posted
 * to X: the post is the proposer's own text.
 */

export const LEADS_TEXT = 'Nate, Garance or Luis';
/** The leads as a group: "2 of Nate, Garance and Luis". */
export const LEADS_LIST = 'Nate, Garance and Luis';

export const COMMAND = {
  name: 'xpost',
  description: 'Propose a post for the Snowmoon X account',
  text: 'The post, as it will appear on X',
  link: 'A link to add at the end (a post with a link costs more)',
  confirm: 'Yes, I mean the @ mention (it tags that X account)',
  // Release 3 (owner, 2026-12-09), DRAFT for the owner's reread.
  picture: 'A picture to post with it (one for now)',
  alt: 'Alt text: what the picture shows, for people who can’t see it',
} as const;

/** /xpicture: change a card's picture, or take it off (release 3; DRAFT for the owner's reread). */
export const COMMAND_PICTURE = {
  name: 'xpicture',
  description: 'Change the picture on a card, or take it off',
  card: 'The card’s number (at the foot of the card)',
  picture: 'The new picture',
  alt: 'Its alt text: what the picture shows',
  takeOff: 'Take the picture off instead',
} as const;

/** The post's preview on the card (release 3; DRAFT for the owner's reread). */
export const PREVIEW = {
  title: 'Preview: how the post may look on X',
  footer: 'A preview. X has the final say on how the post looks.',
  noCard: 'X will make its own card for this link when the post goes out.',
  pictureAndLink: 'With a picture, X shows the picture; the link stays in the words as a link, and X may not show its card.',
} as const;

export const CARD = {
  teamTitle: 'Proposed post',
  siteTitle: 'Suggested by snowmoon.party',
  proposedBy: (name: string) => `Proposed by ${name}`,
  redraftOf: (link: string, name: string) => `Redraft of ${link}, by ${name}.`,
  approvedBy: (names: string[], n: number, of: number) => (names.length ? `Approved by ${names.join(', ')} · ${n} of ${of}` : `${n} of ${of} approvals`),
  needsLead: `Needs ${LEADS_TEXT}`,
  /**
   * What a card still needs, with one lead in (owner, 2026-12-09). With one lead and one other person, any approval makes
   * it ready: "Needs one more approval." (the owner's reread, 2026-12-09, item 1). With the lead alone: another lead, or 2
   * more people (reread ok, item 2).
   */
  needsLeadOrPeople: (people: number) => (people === 1 ? 'Needs one more approval.' : `Needs another of ${LEADS_LIST}, or ${people} more people`),
  length: (count: number, max: number, usd: number) => `${count} of ${max} characters · costs about $${usd < 0.1 ? usd.toFixed(3) : usd.toFixed(2)} to post`,
  footer: (account: string, of: number, leads: number) => `Posts to @${account} once ${of} people approve, one of them ${LEADS_TEXT}, or once ${leads} of ${LEADS_LIST} approve.`,
  wouldPost: 'Would post now (posting is off).',
  posting: 'Posting to X…',
  withdrawn: (name: string, date: string) => `Withdrawn by ${name}, ${date}.`,
  posted: (date: string, link: string, names: string[]) => `Posted on X, ${date}: ${link}. Approved by ${names.join(', ')}.`,
  deleted: (name: string, date: string) => `Deleted from X by ${name}, ${date}.`,
  redrafted: (name: string, date: string, link: string) => `Deleted from X by ${name}, ${date}, and redrafted: ${link}.`,
  deletedOnHide: (date: string) => `Deleted from X by snowmoon.party, ${date}: the work it links to was hidden on the site.`,
  failed: (reason: string) => `X refused this post: ${reason}. Nothing was posted.`,
  unknown: (account: string) => `X didn't answer. Check @${account} before trying again.`,
  held: (limit: number) => `Held: this month's X budget ($${limit}) is used up. ${LEADS_TEXT} can post it with Try again next month.`,
  heldDay: (perDay: number) => `Held: ${perDay} posts have gone out today. ${LEADS_TEXT} can post it with Try again tomorrow.`,
  edited: (name: string) => `Edited by ${name}. Approvals start again.`,
  pictureChanged: (name: string) => `Picture changed by ${name}. Approvals start again.`,
  pictureTakenOff: (name: string) => `Picture taken off by ${name}. Approvals start again.`,
  cardNumber: (id: number) => `Card ${id}`,
  /**
   * The picture's price, beside the post's, each with where it comes from (owner, 2026-12-09): the alt text's, the row
   * "Media Metadata", $0.005 per request, on docs.x.com/x-api/getting-started/pricing (read 2026-12-09); the upload's,
   * which that page doesn't list (not listed until the owner reads the Developer Console).
   */
  picturePrice: (altUsd: number | null, uploadUsd: number | null) =>
    [altUsd ? `the alt text adds $${altUsd.toFixed(3)} (“Media Metadata” on X’s pricing page)` : null, uploadUsd === null ? 'X’s pricing page doesn’t list the picture upload’s price' : `the picture upload adds $${uploadUsd.toFixed(3)}`].filter(Boolean).join('; '),
} as const;

export const BUTTON = {
  approve: 'Approve',
  edit: 'Edit',
  withdraw: 'Withdraw',
  delete: 'Delete from X',
  redraft: 'Delete and redraft',
  retry: 'Try again',
} as const;

export const CONFIRM = {
  withdraw: "Withdraw this proposal? It can't be undone.",
  delete: "Delete this post from X? It can't be undone.",
  redraft: 'Delete this post from X and start a new card with its text? The new card needs approving again, like any new card.',
} as const;

export const EDIT_BOX = { title: 'Edit the post', post: 'Post', link: 'Link (optional)', alt: 'Alt text for the picture (optional)' } as const;

/** Replies only the clicker sees. */
export const REPLY = {
  notTeam: `Only the X posts team can do this. Ask ${LEADS_TEXT} for the role.`,
  approved: (n: number, of: number) => `Approved: ${n} of ${of}.`,
  approvedReady: 'Approved: ready to post.',
  unapproved: 'Your approval is taken back.',
  // Who can, and what to do instead (owner, 2026-12-09, after Garance found "Only the person who proposed this can do that"
  // unclear). Reread by the owner on 2026-12-10 (items 7 to 9: "ok as written"). The proposer's name, never a pronoun.
  notProposerEdit: (name: string) => `Only ${name} can edit this card: ${name} proposed it. To suggest a change, reply in the channel, or start your own card with /xpost.`,
  notProposerWithdraw: (name: string) => `Only ${name} can withdraw this card: ${name} proposed it. To ask for it to come down, reply in the channel.`,
  notLead: `Only ${LEADS_TEXT} can withdraw a suggestion from snowmoon.party. To ask for it to come down, reply in the channel.`,
  notDeleter: `Only someone who approved this post, or ${LEADS_TEXT}, can delete it.`,
  notRetrier: `Only someone who approved this post, or ${LEADS_TEXT}, can try again.`,
  tooLong: (count: number, max: number) => `This is ${count} characters on X; the most is ${max}.`,
  empty: 'The post is empty.',
  badLink: 'The link must start with https:// and have no spaces.',
  mention: (name: string) => `This mentions @${name}, which tags that X account. Propose it again with confirm set if you mean it.`,
  proposed: 'Your card is in #x-posts.',
  savedEdit: 'Saved. Approvals start again.',
  withdrawnDone: 'Withdrawn.',
  deletedDone: 'Deleted from X.',
  redraftedDone: 'Deleted from X. The new card is in #x-posts, ready to edit.',
  deleteFailed: (reason: string) => `X didn't delete this post: ${reason}. Nothing changed.`,
  tryingAgain: 'Trying again.',
  // A late click on a card whose state has moved on: said plainly, and nothing is changed (owner, 2026-11-25).
  already: {
    posting: 'This is being posted to X right now, so it can’t change.',
    posted: 'This is already posted on X, so it can’t change. Use Delete from X or Delete and redraft.',
    deleted: 'This post was deleted from X, so it can’t change.',
    withdrawn: 'This proposal was withdrawn, so it can’t change.',
    failed: 'X refused this post. Use Try again or Withdraw.',
    unknown: 'X didn’t answer for this post. Check the account, then use Try again.',
    open: 'This post isn’t on X, so there is nothing to delete.',
  },
  notRedraftable: 'Only a post that is on X can be deleted and redrafted.',
  gone: 'This card isn’t in the site’s records.',
  off: 'X posts are switched off on the site.',
  postOff: 'Posting is off on the site, so nothing goes to X yet.',
  deleting: 'Deleting from X…',
  notReady: `This needs 3 approvals, one of them from ${LEADS_TEXT}, or 2 from ${LEADS_LIST}, before it can post.`,
  wrongServer: 'This only works in the Snowmoon server.',
  // Release 3 (owner, 2026-12-09), DRAFT for the owner's reread.
  pictureProblem: (reason: string) => `The picture couldn’t be used: ${reason}. Nothing was made.`,
  altTooLong: (max: number) => `The alt text is longer than X allows (${max} characters).`,
  altWithoutPicture: 'Alt text goes with a picture: attach one too.',
  pictureChangedDone: 'Picture changed. Approvals start again.',
  pictureTakenOffDone: 'Picture taken off. Approvals start again.',
  noPictureGiven: 'Attach a picture, or choose take-off to take the picture off.',
  noSuchCard: (n: number) => `There’s no card ${n}.`,
  pictureStoreOff: 'Pictures can’t be kept right now (the site’s private storage isn’t set up). Propose it without the picture, or tell Nate.',
  picturesOff: 'Pictures are switched off on the site.',
  notProposerPicture: (name: string) => `Only ${name} can change this card’s picture: ${name} proposed it. To suggest one, reply in the channel with it.`,
} as const;
