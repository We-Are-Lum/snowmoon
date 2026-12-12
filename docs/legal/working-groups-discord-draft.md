# Working groups in Discord: the legal lines (DRAFT, for Nate's reread)

**DRAFT v2.** Written by the coding agent (Claude, a closed model by Anthropic), 2026-12-07, branch `groups-discord`;
v2 2026-12-08 adds connected Discord accounts (Nate's decision 1, which replaced `DISCORD_GROUPS_MEMBERS`).
Not in `src/lib/legal.ts`: legal texts describe today, and Discord stays off (`WORKING_GROUPS.discord`). These lines go
into the release that turns it on, after Nate's reread, in the same commit as the switch. Every wording is this
edition's own.

## Terms, §6g "Working groups." (one sentence added at its end)

> A group can also work in the Snowmoon Discord server: notes its members leave there come to the group's pages, and
> pictures a member shows there are kept by Discord under its own terms; members agree to this before the group starts.

## Privacy, §4 (what we keep): the working groups item, one sentence added

> If your group works in Discord: the notes you leave there, kept like your notes here, with the Discord thread they
> came from and when; and the Discord threads the lead linked to the group's pictures. If you connect your Discord
> account: its Discord user ID, with your account, and when you connected and disconnected it; the one-time code you
> make to connect it, scrambled, for a day; and, for a day, each wrong code typed with /connect, with the Discord
> account that typed it. A picture you add from Discord as an Upload is kept like any Upload, with the Discord message
> it came from.

## Privacy, §7 (outside services): a new item

> If your working group works in Discord: Discord receives what you type there and, when a member asks to show one,
> a group picture with its name, and keeps them under its own terms and privacy policy. When you connect your Discord
> account, we ask Discord to give it your group's role in the Snowmoon server, and to take the role away when you
> disconnect or leave the group. When you add a picture from Discord as an Upload, we copy it from Discord's servers.
> It receives nothing else about you from us.

## Notes for the reread

- What the site keeps from Discord is only what a member chose to make a note (with `/note`, "Ask for a change", or
  "Add as note" on their own message), with the thread's id, the command's or message's id, the time and who added it.
  Other people's messages never become notes.
- v2 (2026-12-08): a member's Discord user ID is now kept with their account while it is connected, and the history of
  connecting and disconnecting stays (rows are never deleted). It keeps no Discord names. A one-time code is kept only
  as its sha256 ("scrambled"), and codes and wrong tries are deleted after a day. The v1 line "It keeps no Discord user
  IDs or names" is no longer true and is gone.
- v2 (2026-12-09): "Add as upload" copies the member's own picture from Discord's servers once they agree (the same
  agreement as on the site, in its exact words); the Discord link is held at most 15 minutes and cleared once copied
  (unused ones deleted after a day); the Upload keeps which Discord message it came from.
- Pictures go to Discord only when a member uses `/show` in a thread the lead linked; they are kept by Discord (in the
  message and on its media servers) under Discord's terms, as any picture posted there.
- No new outside service beyond Discord; the X posts lines (branch `x-posts`) are separate and unchanged.
