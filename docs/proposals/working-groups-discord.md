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

1. **Who is who:** members are matched to their Discord accounts by a Vercel setting, `DISCORD_GROUPS_MEMBERS`
   (`6786:<Nate's Discord user ID>,193912:<Garance's>`), not a linking screen: the brief keeps members in config with no
   invite screen, and Discord user IDs stay out of this public code. A Discord ID listed twice counts for nobody.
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
`DISCORD_GROUPS_MEMBERS`. The bot token is used only to register the commands; replies go through each interaction's
own token.

### Merging with X posts (`x-posts`, PR #246, unmerged)

This branch is off `main`, where X posts isn't yet. Whichever of the two merges second needs these changes in the same PR:

- **The route** hands each request to the handler that knows it: working groups' commands (`note`, `notes`, `show`,
  `link`, `unlink`, "Add as note") and ids starting `wg:` go to `src/lib/groups/discord/interactions.ts`; everything
  else to X posts' handler. Each handler checks Discord's signature itself. 404 only while both switches are off.
- **P4a:** one checked exemption for the route covering both handlers, each proven on planted faults as now.
- **Registering commands:** X posts' "Register commands" replaces the server's whole command list (Discord's bulk
  overwrite), which would remove the working groups' commands. It should add or update `/xpost` by name, as this
  branch does for its six.
- The Ed25519 check is the same code in both (`src/lib/x-posts/signatures.ts`, `src/lib/groups/discord/env.ts`); keep one.

## What Nate does (one step at a time when it's time; none of it needed while the switch is off)

**In the Discord Developer Portal** (discord.com/developers/applications):

1. Open the Snowmoon app that X posts uses. If it doesn't exist yet, it is made once, for both (X posts' setup steps).
   Never a second app.
2. **General Information:** the Application ID and Public Key (Vercel `DISCORD_APPLICATION_ID`, `DISCORD_PUBLIC_KEY`;
   skip if X posts' setup already added them).
3. **Bot:** the token (Vercel `DISCORD_BOT_TOKEN`; skip if already added). Leave all three privileged intents
   (Presence, Server Members, Message Content) **off**: nothing here needs them.
4. **Installation:** install to the Snowmoon server with the `applications.commands` scope (X posts adds `bot` for its
   cards; working groups need nothing more).
5. **Interactions Endpoint URL:** `https://snowmoon.party/api/discord/interactions`, saved only once a release with a
   switch on is live: Discord checks it with a signed ping when saving, and the endpoint answers only while a switch is on.

**In Discord itself:**

6. User Settings → Advanced → Developer Mode on; then right-click the server → Copy Server ID (Vercel
   `DISCORD_GUILD_ID`, if not already there), and right-click each member → Copy User ID (for `DISCORD_GROUPS_MEMBERS`).
7. After "Register the Discord commands": Server Settings → Integrations → Snowmoon → let only the group's members use
   `/note`, `/notes`, `/show`, `/link`, `/unlink` and "Add as note" (they are hidden from everyone else by default).
8. A private forum channel per Scene or Study, seen only by the group's members; a post per Shot or Design; in each
   post, `/link shot:` it (the lead).

**In Vercel** (Production; values never in chat): `DISCORD_GROUPS_MEMBERS`, plus any of `DISCORD_PUBLIC_KEY`,
`DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID` that X posts' setup hasn't added. Then a redeploy
(`vercel redeploy` on the current production deployment).

**The release that turns it on:** the legal lines (`docs/legal/working-groups-discord-draft.md`) after Nate's reread,
the members' agreement, and `WORKING_GROUPS.discord = true`, then "Register the Discord commands" on /groups.

## The database

`supabase/migrations/NEXT_groups_discord.sql` (not applied; it needs to be before this merges): the thread links, and
each note's `via` (site or Discord) and where a Discord note came from. Tested in PGlite by `npm run test:groups-discord`.

## Principles

- **P4a (sign-in for writes):** the endpoint can't require a site sign-in (Discord sends it). It is a checked exemption,
  as Nate approved for X posts on this route on 2026-11-26, and for working groups on 2026-12-07 ("My P4a answer is
  yes: the same exemption as X posts, for this route."): signature first (401), then the server, then a member's
  Discord account; it keeps only the group's notes and thread links, which only the group sees.
- **People do the creative acts:** every note is a member's own words; the site only files it.
- **Privacy:** only what a member chose to make a note reaches the site; pictures reach Discord only when a member
  shows one in a linked thread, and Discord keeps them under its own terms (the draft legal lines say so).
