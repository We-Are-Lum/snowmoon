import { PART_B } from './voice/part-b';
import { PART_B_BOUNTY, PART_B_WORDS, PUBLISHED_LIST, partBBountyOpen } from './voice/part-b-words';
import { PART_B_SHARE } from './voice/part-b-share';
import type { RecipeView } from './recipe-view';
import { EDITION_MAKER } from './ai-declared';

/**
 * The home page's "Now open" card (the audit's redesign, Nate 2026-12-17): whatever is open now, by date, the way the menu
 * switches; nothing open, no card. Today only Part B (open while PART_B.open and until its close, PART_B_BOUNTY.closesAt).
 * Its words are Part B's own, reread by Nate (PART_B_WORDS 2026-12-13, PART_B_BOUNTY 2026-12-16, PART_B_SHARE 2026-12-16),
 * except "Published storyboards" (PUBLISHED_LIST, reread 2026-12-16 with #334).
 */
export interface OpenNow {
  key: string;
  title: string;
  line: string;
  when: string;
  picture: { src: string; alt: string; width: number; height: number; label: string; view: RecipeView };
  actions: { href: string; text: string; solid?: boolean }[];
}

export function openNow(now: Date = new Date()): OpenNow[] {
  const out: OpenNow[] = [];
  if (PART_B.open && partBBountyOpen(now))
    out.push({
      key: 'part-b',
      title: PART_B_SHARE.title,
      line: PART_B_WORDS.line,
      when: PART_B_BOUNTY.closes,
      picture: { src: PART_B_SHARE.open.embed, alt: PART_B_SHARE.alt, width: PART_B_SHARE.size.embed.width, height: PART_B_SHARE.size.embed.height, label: `AI pictures · by ${EDITION_MAKER}`,
        view: {
          file: '',
          github: PART_B_SHARE.recipe,
          whose: 'AI-generated pictures, not by the author: six of Part B’s ready-made pictures of Lord Ephelion, set out as a storyboard sheet in code.',
          full: { href: PART_B_SHARE.recipe, text: 'Its recipe: the six pictures, the layout and the composer →' },
          what: 'Part B’s share picture, the storyboard sheet.',
          model: null,
          prompt: null,
          inputs: [],
          published: null,
        },
      },
      actions: [
        { href: '/storyboard/part-b', text: PART_B_WORDS.link, solid: true },
        { href: '/made?kind=storyboard', text: PUBLISHED_LIST.head },
      ],
    });
  return out;
}
