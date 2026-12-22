/**
 * Default templates for screen and figure blocks.
 *
 * Rendering rule: a screen or figure block that no take element covers renders
 * from its default template if one matches, otherwise exactly as the source drew
 * it. A take covers a block with a `render` element (body: template,
 * template_commit, state), which always wins over the default.
 *
 * Its id is "setting/name" (e.g. "veridia/vote").
 *
 * GPL-3.0-only (LICENSE-GPL-3.0): the templates redraw screens of *Snowmoon* by Vitalik Buterin (GPL-3.0).
 */
import type { BlockLike } from '~/lib/reading';
import type { LiveSlider } from './live';
import { veridiaVote } from './veridia-vote';
import { dzegoVote } from './dzego-vote';

export interface ScreenTemplate {
  id: string;
  /** True if this template is the default for the block. Reads block.data (setting, device, fields). */
  matches(block: BlockLike): boolean;
  /** HTML for the block. Must show the same content the source shows, in the source's state. */
  render(block: BlockLike): string;
  /**
   * A voting screen the reader can try: the source's slider. The HTML from render() marks the
   * track with `data-live-track`.
   */
  live?(block: BlockLike): LiveSlider;
}

export const DEFAULT_TEMPLATES: readonly ScreenTemplate[] = [veridiaVote, dzegoVote];
