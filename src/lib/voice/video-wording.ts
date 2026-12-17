/**
 * A published take's or Part B storyboard's video (Nate, 2026-12-15): its end credit and the buttons that download it.
 * Words by the coding agent (Claude, a closed model by Anthropic), reread by Nate on 2026-12-16 with one change of his
 * (the note: "For posting: the pictures you chose, over the take, …"); the frame label and the end credit as written. The label on every frame is
 * the older browser-made video's own (VIDEO_LABEL in src/lib/voice/video.ts, browser
 * only), the same words; test-voice checks they stay the same.
 */
export const VIDEO_LABEL = 'snowmoon.party · AI pictures · AI voice conversion';

export const VIDEO_CREDIT = {
  partB: (maker: string | null, performer: string | null) => [
    maker ? `Storyboard by ${maker}` : 'A storyboard',
    performer ? `Take by ${performer}` : 'A take chosen by the team',
    'Pictures made with AI',
    'snowmoon.party',
  ],
};

export const VIDEO_WORDS = {
  download: 'Download the video',
  making: 'The video is being made. It’s ready in a minute or two.',
  // The big button (Nate, 2026-12-16): reread by Nate on 2026-12-16 ("the texts are fine as written").
  makingButton: 'Making your video…',
  wait: 'Usually under a minute. You can stay here or come back.',
  share: 'Save or share the video',
  file: 'Download the file instead',
  openInBrowser: 'Open the video',
  openNote: 'It opens in your phone’s browser, where you can save it.',
  failedShort: 'The video couldn’t be made.',
  tryAgain: 'Try again',
  ready: (v: number) => `Version ${v} is published. Its video:`,
  note: 'For posting: the pictures you chose, over the take, with its words as subtitles and a credit at the end.',
  failed: 'The video couldn’t be made. Try again in a moment.',
  retry: 'Make the video',
} as const;
