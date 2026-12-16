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
  take: (performer: string | null) => [performer ? `Take by ${performer}` : 'A take', 'Picture made with AI', 'snowmoon.party'],
};

export const VIDEO_WORDS = {
  download: 'Download the video',
  making: 'The video is being made. It’s ready in a minute or two.',
  note: 'For posting: the pictures you chose, over the take, with its words as subtitles and a credit at the end.',
  noteTake: 'For posting: your take over its picture, with its words as subtitles and a credit at the end.',
  failed: 'The video couldn’t be made. Try again in a moment.',
  retry: 'Make the video',
} as const;
