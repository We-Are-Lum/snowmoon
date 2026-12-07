import { VOICE } from '../config';
import { FREE_TRY_LINES } from './free-try-wording';

/**
 * Voice submissions close (VOICE.closes, Nate 2026-12-04): from that instant nothing more is converted or entered, but
 * by admins and testers. Words: DRAFT, by the coding agent (Claude, a closed model by Anthropic), for Nate's reread.
 */
export const submissionsClosed = (now: Date = new Date()) => now.getTime() >= Date.parse(VOICE.closes);

export const CLOSED_WORDING = {
  closed: FREE_TRY_LINES.closed,
  until: FREE_TRY_LINES.until,
} as const;
