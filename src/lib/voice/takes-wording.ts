/**
 * Entering a take and the free picture: the words on screen (PR 6, 2026-11-26). Nate's own lines are marked; the rest
 * are the entry step's drawings' lines (review afd14b05…, DRAFT for Nate's reread unless marked).
 */
export const TAKES_WORDING = {
  // The entry step (the drawings).
  heading: 'His picture',
  intro: 'Your take needs a picture of Lord Ephelion. Choose a ready one, or describe your own.',
  tabChoose: 'Choose a ready picture',
  tabDescribe: 'Describe your own',
  approved: 'Approved pictures of Lord Ephelion',
  scenes: 'Ready-made scenes',
  yours: 'Your pictures',
  noneYours: 'You have no published pictures of Lord Ephelion yet.',
  freeNote: 'Free and ready now. Only your published pictures of Lord Ephelion are listed.',
  // Without people's own pictures (Nate, 2026-12-04). DRAFT.
  freeNoteReady: 'Free and ready now.',
  placeholderNote: 'No ready pictures here yet.',
  // Each scene in a few framings (Nate, 2026-12-02). DRAFT.
  framingHead: 'How close?',
  framing: { wide: 'Wide', medium: 'Medium', close: 'Close-up' } as Record<'wide' | 'medium' | 'close', string>,
  describeHead: 'Describe your own · your 1 free one',
  describeLabel: 'Describe what he wears and where he is',
  describePlaceholder: 'For example: a grey overcoat, on a windy rooftop at night',
  makeButton: 'Make the picture · your 1 free one',
  making: 'Making the picture…',
  // The emblem's half of the last sentence: Nate's words, 2026-12-04 (the book has no emblem: marked as this edition's).
  checkedNote: 'Checked against the site’s rules; no real people, no words in quotation marks. His face comes from his character profile, and the emblem, invented for this edition, from @garance’s picture.',
  preview: 'Preview',
  // #250's preview, folded in (Nate, 2026-11-27). Reread by Nate as listed in #256 (2026-11-27).
  previewLine: 'Your take in his voice, with Lord Ephelion in the picture you chose.',
  previewPlay: 'Play your take over the picture',
  enter: 'Enter the challenge',
  entering: 'Entering…',
  enterNote: 'Your take becomes public, credited to you, with this picture and its credit. You can take it down at any time.',
  askReplace: 'You’ve entered a take of this speech. Enter this one instead? The other is taken down.',
  replaceYes: 'Enter this one instead',
  replaceNo: 'Keep the other',
  chooseFirst: 'Choose a picture first.',
  // Nate's lines (2026-11-26), exactly as sent.
  underButton: 'One free picture per account. If it’s refused or doesn’t come back, it isn’t used. If it comes out differently than you hoped, it is.',
  refusedQuotes: 'Take out the words in quotation marks: this picture can’t show writing. Describe what he wears and where he is instead. Your free picture isn’t used.',
  refusedRules: 'That description isn’t allowed by the site’s rules (no real people). Change it and try again. Your free picture isn’t used.',
  failed: 'The picture didn’t come back. Try again. Your free picture isn’t used.',
  madePhone: 'Made. It’s in the preview above. That was your free picture.',
  madeDesktop: 'Made. It’s in the preview. That was your free picture.',
  used: 'You’ve made your free picture.',
  // Entered (the drawings).
  entered: 'Entered',
  enteredTitle: (speech: string) => `Your take of "${speech}" is in the challenge.`,
  enteredNote: (voice: string) => `It shows on the challenge page under its speech, credited to you, in ${voice}, with its picture.`,
  shareIt: 'Share it',
  back: 'Back to the challenge',
  takeDown: 'Take it down',
  // Phase 2 (2026-12-10), DRAFT for Nate's reread: the take's maker opens a storyboard over it.
  storyboardIt: 'Storyboard this take',
  takeDownAsk: 'Take it down? It leaves the challenge and its page goes. Your draft stays.',
  // The take's page.
  kicker: 'Challenge · Lord Ephelion · a take',
  performedBy: (who: string | null, voice: string, label: string, date: string) => `${who ? `Performed by ${who}` : 'Performed by someone who asked not to be named'} · in ${voice} · ${label} · ${date}`,
  pictureLine: (title: string, labels: string[], by: string | null) => `The picture: ${title}${labels.length ? ` · ${labels.join(' · ')}` : ''}${by ? ` · by ${by}` : ''}`,
  madeLine: (who: string | null) => `${who ?? 'The performer'} performed it; AI made it his voice.`,
  recipe: 'Recipe',
  share: 'Share',
  recordOwn: 'Record your own',
  report: 'Report',
  words: (label: string) => `The words, as said · ${label}`,
  hidden: 'This take was hidden by a moderator.',
  hiddenOwn: (reason: string | null) => `The reason: ${reason ?? 'not given'}. Write to us if you think this is wrong.`,
  // The Share card.
  cardKicker: 'Snowmoon · Speak as Lord Ephelion',
  cardBy: (who: string | null) => `performed by ${who ?? 'someone'}, in his voice`,
  cardPicture: (labels: string[], by: string | null) => `Picture: ${labels.join(' · ')}${by ? ` · by ${by}` : ''}`,
  listen: 'Listen',
  // Labels and credit.
  labelAi: 'AI-generated',
  labelApproved: 'approved for the challenge',
  labelPlaceholderSet: 'placeholder until the approved set',
  labelScene: 'a ready-made scene',
  labelPlaceholder: 'placeholder card',
  labelYours: 'their picture',
  labelDescribed: 'described by the performer',
  ownTitle: 'Their picture of Lord Ephelion',
  ownSceneTitle: 'Their own scene',
  // Nate's line (2026-11-27), under the free picture: Privacy §3 lists it as kept on the device.
  keptHere: 'Kept on this device only until you enter it.',
  // DRAFT (the agent's), for Nate's reread: removing the free picture from this device (Privacy §3 "or remove it").
  removeHere: 'Remove from this device',
  // Reread by Nate as written, 2026-11-27.
  removeAsk: 'Remove your picture from this device? It can’t be made again: your free picture stays used.',
  removeYes: 'Remove it',
  removeNo: 'Keep it',
  // Refusals (routes).
  noSuchPicture: 'That picture isn’t one you can use here.',
  notOfHim: 'That picture isn’t a published picture of Lord Ephelion.',
  notYours: 'That picture isn’t one you made.',
  pictureUnread: 'The picture couldn’t be read just now. Try again in a moment.',
  sceneRecord: 'That picture isn’t the free picture you made. Make it again from this page.',
  alreadyEntered: 'This take is already in the challenge.',
  notChecked: 'Make it his voice first.',
  tooManyRedos: 'This take has too many redone sentences to enter. Record it again.',
  // Approved by Nate (2026-11-27): GPT Image isn't offered where the person is.
  notHere: 'The picture can’t be made where you are: its model isn’t available here.',
  notEntered: 'It couldn’t be entered; nothing was made public. Try again in a moment.',
} as const;
