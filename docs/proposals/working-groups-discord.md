# Working groups in Discord (DRAFT)

**DRAFT, not approved.** (v2, 7 December: "Add as note" only on your own message; Nate's P4a yes.) Written by the coding agent (Claude, a closed model by Anthropic) on 7 December 2026, branch
`groups-discord`, from Nate's request of 6 December ("Build the Discord side of working groups as in the brief (v5/v6):
slash commands, members leaving Notes and 'Ask for a change' from Discord, reading open Notes. Use the same Discord app
the X posting work uses; never a second bot. Put it behind a switch that stays off.") and the brief,
`docs/proposals/working-groups-studio.md`, "Later: working in Discord".

## What it does

The site stays the record; Discord is a front door onto the same group. **Interactions only**: Discord sends the site
a signed request when someone uses a command, a button or the box it opens, or a message app. There is no Gateway bot,
no polling, and ordinary messages never become notes by themselves.

| In Discord | What happens | Who |
|---|---|---|
| `/note text:` (in a linked thread) | a note on that Shot's or Design's shown Version (its pick, else its newest) | members |
| `/note text: shot:` (anywhere) | the same, on the Shot or Design chosen (autocomplete lists only your groups') | members |
| `/notes` (`shot:` optional) | the open notes, privately: this thread's Shot or Design, the one chosen, or all your groups' | members |
| `/show` (in a linked thread) | posts the shown Version's picture there, with **Ask for a change** and **Open on snowmoon.party** | members |
| **Ask for a change** (button) | opens a box; what you write becomes a note of kind "change" on that Version | members |
| **Add as note** (message app: long-press a message, Apps) | your own message in a linked thread becomes your note, on the shown Version | members, on their own messages |
| `/link shot:` / `/unlink` | links this thread to a Shot or Design (linking again moves it) / unlinks it | the lead |

Every reply is private (only the person who asked sees it), except `/show`, which posts the picture in the thread.
Notes from Discord show "from Discord" on the Shot's page and keep where they came from (the thread, the command or
message, when, and who added it). Nothing publishes.

**Behind a switch that stays off:** `WORKING_GROUPS.discord` (`src/lib/config.ts`). While off, the endpoint answers 404
to everything and the owner's "Register the Discord commands" button doesn't show.

## Reasonable readings (where the request left room)

1. **Who is who** (changed 8 December 2026, Nate's decision 1: "The site is the record of who's who; each person
   connects their Discord account to their site account (replacing DISCORD_GROUPS_MEMBERS)"): each member connects
   their own Discord account. On /groups, "Connect Discord" shows a one-time code; typed with `/connect` in the Snowmoon
   server, it connects the Discord account that typed it (his answer 3: "at least 8 random characters, single use, 10
   minutes, and a limit on wrong tries per Discord user": 10 characters, kept only as their sha256; at most 5 wrong
   tries an hour per Discord account; at most 5 codes an hour per person). `/disconnect`, or Disconnect on /groups,
   ends it. Connecting another account ends the earlier one. The bot gives a connected member's account their group's
   role in the server (and takes it away on disconnect), so the group's channels show to its members only ("Anyone in
   a group can see its Discord channels"); the lead's "Match Discord roles" on the group's page redoes that after a
   change to the members. `src/lib/discord/connections.ts`, `NEXT_discord_connections.sql`.
2. **Threads:** the brief's layout (a private forum channel per Scene or Study, a post per Shot or Design) needs the
   site to know which post is which Shot: the lead says so with `/link`. The site never creates channels.
3. **Pictures go to Discord only by `/show`, only in a thread the lead linked**, so a picture can't land in a public
   channel by accident.
4. **"Add as note" takes only your own message** (Nate, 7 December: refused unless the message's author is the person
   using it), so nobody's words go in under someone else's name, and other people's words never reach the site.
5. **Attachments:** `/note` takes no picture yet. The brief says a picture attached to `/note` is an Upload; that comes
   with Uploads' recipes (#292) and the switch for Uploads, in a later step.
6. **One switch for all groups** (today there is one group). A per-group switch can come with the second group.
7. **Not in this step:** Runs in Discord (the change list, Go, new Versions posted by the site), Pick, Compare,
   `/board`, `/budget`, `/share`.

## The same app as X posts, never a second bot

Both use the app's one Interactions Endpoint, `/api/discord/interactions`, and the same settings:
`DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`. Working groups add one,
`DISCORD_GROUPS_ROLES` (each group's role in the server: `ep1:<role ID>`). The bot token is used to register the
commands and to give and take away the groups' roles; replies go through each interaction's own token.

### Merged with X posts (#246)

Done in this branch (8 December 2026): the one endpoint hands working groups' commands (`note`, `notes`, `show`,
`link`, `unlink`, "Add as note", `connect`, `disconnect`) and ids starting `wg:` to
`src/lib/groups/discord/interactions.ts`, everything else to X posts' handler (`src/lib/discord/interactions.ts`); one
P4a exemption covers both; both register their commands by name, never the bulk overwrite.

## What Nate does (one step at a time when it's time; none of it needed while the switch is off)

**In the Discord Developer Portal** (discord.com/developers/applications), the Snowmoon app X posts uses (never a
second app):

1. **Bot:** leave all three privileged intents (Presence, Server Members, Message Content) **off**: nothing here needs
   them.
2. **Interactions Endpoint URL:** `https://snowmoon.party/api/discord/interactions` (X posts' step B5), once a release
   with a switch on is live.

**In Discord itself** (Developer Mode on: User Settings → Advanced):

3. **The bot may give roles:** Server Settings → Roles → the Snowmoon bot's role → **Manage Roles** on.
4. **A role per group**, e.g. "Episode 1 group", with no permissions of its own; drag the Snowmoon bot's role **above**
   it (a bot can only give roles below its own). Right-click the role → Copy Role ID (for `DISCORD_GROUPS_ROLES`).
5. **The group's channels:** a private forum channel per Scene or Study, seen only by that role (and the bot); a post
   per Shot or Design; in each post, `/link shot:` it (the lead).
6. After "Register the Discord commands": Server Settings → Integrations → Snowmoon → let the group's role use
   `/note`, `/notes`, `/show`, `/link`, `/unlink` and "Add as note" (hidden from everyone else by default). `/connect`
   and `/disconnect` are for anyone in the server: a member connects before they have the role.

**In Vercel** (Production; values never in chat): `DISCORD_GROUPS_ROLES` = `ep1:<the role ID>`. Not
`DISCORD_GROUPS_MEMBERS` (it no longer exists). Then a redeploy (`vercel redeploy` on the current production
deployment).

**Each member** (Nate, Garance): on snowmoon.party/groups, "Connect Discord", then `/connect` with the code in the
Snowmoon server. Their group's channels then show.

**The release that turns it on:** the legal lines (`docs/legal/working-groups-discord-draft.md`) after Nate's reread,
the members' agreement, and `WORKING_GROUPS.discord = true`, then "Register the Discord commands" on /groups.

## The database

Two files, neither applied; both need to be before this merges, in this order, each tested in PGlite by
`npm run test:groups-discord`:

1. `supabase/migrations/NEXT_groups_discord.sql`: the thread links, and each note's `via` (site or Discord) and where
   a Discord note came from.
2. `supabase/migrations/NEXT_discord_connections.sql` (8 December): connected Discord accounts, one-time codes (as
   sha256) and wrong tries.

## Principles

- **P4a (sign-in for writes):** the endpoint can't require a site sign-in (Discord sends it). It is a checked exemption,
  as Nate approved for X posts on this route on 2026-11-26, and for working groups on 2026-12-07 ("My P4a answer is
  yes: the same exemption as X posts, for this route."): signature first (401), then the server, then a member's
  Discord account; it keeps only the group's notes and thread links, which only the group sees. **Amended 8 December
  for connected accounts, awaiting Nate's yes:** the member is now found through their own connected account (a
  database read), and `/connect` and `/disconnect` work before that check, touching only the caller's own connection
  (checked in `scripts/lib/p4a.ts`, with planted faults).
- **People do the creative acts:** every note is a member's own words; the site only files it.
- **Privacy:** only what a member chose to make a note reaches the site; pictures reach Discord only when a member
  shows one in a linked thread, and Discord keeps them under its own terms (the draft legal lines say so). Since 8
  December the site also keeps each member's connected Discord user ID (from connecting until disconnecting), a
  scrambled form of each one-time code and wrong tries for a day: new lines in the legal draft, for Nate's reread.
