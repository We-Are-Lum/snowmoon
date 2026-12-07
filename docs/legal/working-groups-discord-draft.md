# Working groups in Discord: the legal lines (DRAFT, for Nate's reread)

**DRAFT.** Written by the coding agent (Claude, a closed model by Anthropic), 2026-12-07, branch `groups-discord`.
Not in `src/lib/legal.ts`: legal texts describe today, and Discord stays off (`WORKING_GROUPS.discord`). These lines go
into the release that turns it on, after Nate's reread, in the same commit as the switch. Every wording is this
edition's own.

## Terms, §6g "Working groups." (one sentence added at its end)

> A group can also work in the Snowmoon Discord server: notes its members leave there come to the group's pages, and
> pictures a member shows there are kept by Discord under its own terms; members agree to this before the group starts.

## Privacy, §4 (what we keep): the working groups item, one sentence added

> If your group works in Discord: the notes you leave there, kept like your notes here, with the Discord thread they
> came from and when; and the Discord threads the lead linked to the group's pictures.

## Privacy, §7 (outside services): a new item

> If your working group works in Discord: Discord receives what you type there and, when a member asks to show one,
> a group picture with its name, and keeps them under its own terms and privacy policy. It receives nothing else about
> you from us.

## Notes for the reread

- What the site keeps from Discord is only what a member chose to make a note (with `/note`, "Ask for a change", or
  "Add as note" on their own message), with the thread's id, the command's or message's id, the time and who added it.
  It keeps no Discord user IDs or names: members are matched to their Discord accounts by a Vercel setting, not the
  database. Other people's messages never become notes.
- Pictures go to Discord only when a member uses `/show` in a thread the lead linked; they are kept by Discord (in the
  message and on its media servers) under Discord's terms, as any picture posted there.
- No new outside service beyond Discord; the X posts lines (branch `x-posts`) are separate and unchanged.
