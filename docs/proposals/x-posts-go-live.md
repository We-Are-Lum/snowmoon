# X posts from Discord: go-live checklist

**DRAFT.** Written by an AI coding agent (Claude, made by Anthropic) overnight on 2026-12-07, for go-live on Tuesday
2026-12-08; version 2 the same day, after the owner's changes (you redeploy from the dashboard; Register commands adds by
name; release 2 is built on its own branch). Plan: `docs/proposals/x-posts.md`. PRs: #246 (branch `x-posts`, release 1)
and the release 2 PR (branch `x-posts-post`).

**What goes live Tuesday (owner, 2026-12-07).** Release 1, `/xpost` and the cards in #x-posts with posting off,
then release 2, the team posting to X (the team's own posts only; no site suggestions). Release 2's switch is off in
its PR until you have reread its Privacy §7 line; then it goes on in the same PR, and the line and posting ship together
(Part D). Every line that needs your reread, in both PRs, is in one list in Drive: "Snowmoon: X posts, lines to reread".

You do every step marked **You**; I do the ones marked **Me**, and only on your word. Put values to paste into Vercel
only. Never put a token or key in chat.

## A. The merge

1. **You:** reread the lines in the Drive list "Snowmoon: X posts, lines to reread" (numbered; #246's are 2 to 69).
   Answer by number with what to change, or say they read right.
2. **You:** say "merge #246".
3. **Me:**
   - Give `NEXT_x_posts.sql` its number: the next free one after main's highest (0062 tonight), checked against
     origin/main at that moment. You applied it on 2026-11-25; the file only gets its name.
   - Merge with a merge commit.
   - Wait until `https://snowmoon.party/api/version` shows the merge commit.
4. **Me:** the live checks (section E, "after the merge"), then report before anything else.

The merge is safe before Discord exists. With no Discord settings in Vercel, the route refuses every request (401),
and nothing is sent anywhere.

## B. Discord, one step at a time

**B1. You: the app and its bot** (Discord Developer Portal, discord.com/developers/applications).
1. New Application, named `Snowmoon`. It is the one Discord app for the site: working groups (PR #297) will use the same
   app, endpoint and settings, never a second one.
2. **Installation:**
   - Installation Contexts: Guild Install on, User Install **off**.
   - Install Link: Discord Provided Link.
   - Default Install Settings, Guild Install: scopes `applications.commands` and `bot`. Bot permissions: **View
     Channels, Send Messages, Embed Links, Read Message History**, nothing else.
3. **Bot:**
   - Public Bot **off**.
   - Presence Intent, Server Members Intent and Message Content Intent: all **off**.
   - Reset Token, then keep the token somewhere safe for B3 only.
4. **General Information:** note the Application ID and the Public Key, for B3.
5. Open the install link and add the app to the Snowmoon server.

**B2. You: the role and the channel** (in the Snowmoon server).
1. **A role, `X posts team`.** It needs no server permissions. Give it to everyone who may propose and approve,
   Nate, Garance and Luis included: the site checks the role on every click, leads too.
2. **A channel, `#x-posts`, private.** Its permissions:
   - @everyone: View Channel off.
   - `X posts team`: View Channel, Send Messages, Use Application Commands on.
   - The app's own role (`Snowmoon`): View Channel, Send Messages, Embed Links, Read Message History on.
3. **The IDs:** turn on Developer Mode (User Settings, Advanced). Then, with right-click and Copy ID, copy:
   - the server's ID;
   - `#x-posts`'s ID;
   - the `X posts team` role's ID (Server Settings, Roles);
   - the user IDs of Nate, Garance and Luis.

**B3. You: Vercel settings** (project `snowmoon`, Settings, Environment Variables, **Production only**; not Preview, not
Development).

| Name | Value | Kind |
|---|---|---|
| `DISCORD_BOT_TOKEN` | the bot token from B1 | **Sensitive** |
| `DISCORD_APPLICATION_ID` | Application ID | plain |
| `DISCORD_PUBLIC_KEY` | Public Key (64 hex characters) | plain |
| `DISCORD_GUILD_ID` | the server's ID | plain |
| `DISCORD_X_CHANNEL_ID` | `#x-posts`'s ID | plain |
| `DISCORD_X_ROLE_ID` | `X posts team`'s ID | plain |
| `DISCORD_X_LEADS` | the three user IDs, commas between, no spaces | plain |

The plain ones aren't secret, but they stay out of the public repository so the team's Discord accounts aren't
listed there.

**B4. You: redeploy from the Vercel dashboard.** The settings reach the site only with a new deployment. Project
`snowmoon`, Deployments, the current Production deployment, the "…" menu, Redeploy (owner, 2026-12-07: agents deploy
only through merges). Tell me when it's Ready; I then run the checks in section E, "after the redeploy".

**B5. You: the Interactions Endpoint URL.** Developer Portal, General Information, Interactions Endpoint URL:
`https://snowmoon.party/api/discord/interactions`, then Save. Discord tests it when you save: it sends a signed PING
and a badly signed request, and saves only if the site answers the first and refuses the second.
- If Discord says it couldn't verify the URL, either the Public Key in Vercel isn't this app's or B4 didn't happen.
  Tell me; don't retry more than once.

**B6. You: register the command.**
1. On snowmoon.party, sign in with Farcaster as yourself (FID 6786; only your account has the button).
2. Open `https://snowmoon.party/admin/x-posts` and press **Register commands**. It should say "Registered: /xpost is
   in the server." It adds or updates `/xpost` by name and leaves every other command of the app as it is (the working
   groups' commands, once #297 is in), never replacing the list (owner, 2026-12-07; tested).
3. In Discord, Server Settings, Integrations, `Snowmoon`, `/xpost`: remove @everyone and allow `X posts team` only. The
   site checks the role anyway; this only hides the command from others.

**B7. You and two others: the first try.** In `#x-posts`:
1. `/xpost` with the text `Test card, not for X`. The card appears, with "1 of 3" and "Needs Nate, Garance or
   Luis".
2. Two others approve, one of them a lead. The card says "Would post now (posting is off)". Nothing goes to X.
3. Try Edit (the approvals start again) and Withdraw (the card stays, marked withdrawn).
4. Tell me when it's done. I'll read the log (section E).

## C. You: the X developer app (can be Tuesday; unused until posting is on)

Signed in to X **as @snowmoon_party**, in X's developer console (console.x.com). X may word these screens
differently; the settings are what matter.

1. Create an app named `snowmoon-party-posts`. Choose pay-per-use, buy **$25** of credits, set the spending limit to
   **$25**, and leave auto-recharge **off**.
2. User authentication settings:
   - App permissions: **Read and write** (no Direct Messages).
   - Type of app: Web App, Automated App or Bot.
   - Callback URL and Website: `https://snowmoon.party` (required by the form; the site doesn't use the callback).
3. Keys and tokens:
   - Copy the API Key and API Key Secret.
   - Then generate the Access Token and Secret. It must be **after** step 2: a token made before stays read-only.
   - Check it says "Read and Write" and is for @snowmoon_party.
4. Vercel, Production only, all four **Sensitive**: `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`,
   `X_ACCESS_TOKEN_SECRET`.
5. Don't send a test post from X's console: it would be public on @snowmoon_party.

While `X_POSTS.post` is off, the site never reads these four values, and nothing reaches X.

## D. Posting to X (release 2, branch `x-posts-post`)

Built on 2026-12-07, the smallest version (owner, 2026-12-07): the team's own posts only, no site suggestions, no
automatic delete on hide (nothing links a team post to a work). Its PR holds:
- `X_POSTS.post`, **off**;
- the Privacy §7 line, drafted for your reread;
- a check (`check:principles`) that refuses posting on unless Privacy §7 says what X receives.

1. **You:** reread the Privacy §7 line (item 1 in the Drive list). Say "reread" or what to change. The same item asks
   whether Privacy §10's announcement applies.
2. **Me, in the same PR:** record your reread (P6k), turn `X_POSTS.post` on, rerun the checks.
3. **You:** do Part C (the X app and its four values in Vercel) and redeploy from the dashboard, **before** saying
   "merge" for release 2. Once it merges, posting is on. Without the values, the first approved card would be sent to X
   and refused (the card would say "X refused this post", and nothing would be posted). Until then the values sit
   unused.
4. **You:** say "merge" for release 2.
5. **Me:** merge, wait for `/api/version`, then the live checks (section E, "after release 2").
6. **You and two others:** a first real post, then Delete from X. I read the log: one "posted" ($0.015 or $0.20) and
   one "deleted" ($0.01). Check that X's console shows the same.

## E. What I run, and when

Every check names its target (`--url=https://snowmoon.party`); none has a default.

**After the merge (A):**
1. `/api/version` shows the merge commit.
2. `check:shipped`, `check:principles` (P6d is the accepted open item), `check:ui` and `check:miniapp`. Not
   `check:snap-live`: this PR doesn't touch the snap's routes, rewrites, headers, middleware or pages.
3. `check:x-posts-live`:
   - the Discord route answers 401 to no signature, a forged one, a malformed one and an hour-old one, says only
     "invalid request signature", and is never cached;
   - `/admin/x-posts` and its API answer 404 signed out, never cached;
   - Register commands answers 401 signed out.
4. A read-only look at production as `studio_writer` (`begin read only; … rollback;`): the three tables are there,
   empty.

**After the redeploy (B4):** `/api/version` shows a new build of the same commit; then `check:x-posts-live` again.

**After B5:** nothing for me to run. Discord's own test when you saved is the check.

**After B6 and B7:** a read-only look at production:
- the test card's row, its approvals and its log ("proposed", "approved", "would_post", "edited", "withdrawn");
- **no "posted" event anywhere**, and `x_post_id` empty on every card.

Then I report.

**After C4 and its redeploy:** `check:x-posts-live` again, and the same read-only look: still no "posted" event
while posting is off.

**After release 2 is merged:** `/api/version`, the four live checks, `check:x-posts-live`, and a read-only look before
the first post (no "posted" event yet). After the first post and its delete: the two log rows, their costs, and the
card's state.

## F. If something goes wrong

- **To stop everything at once (you):** clear the Interactions Endpoint URL in the Developer Portal. Discord stops
  calling the site at once. A one-line PR turning `X_POSTS.cards` off makes the route answer 404 as well.
- **To stop posting only (you):** in X's console, regenerate the access token. The old one stops working, every post is
  then refused, and the card says "X refused this post". Then a one-line PR turns `X_POSTS.post` off.
- **"This interaction failed" in Discord:** the site didn't answer within Discord's 3 seconds, most likely on the
  first click after a quiet spell. Click once more. If it keeps happening, tell me: I'll read the deployment's logs.
- **Revert only for a real failure caused by this change.** A flaky check on a page this change doesn't touch isn't
  one: I re-run it and report it.

## Principles

- **P4:** pass. The Discord route is the checked exemption you approved on 2026-11-26. Nothing is published on the
  site, and nothing reaches X while posting is off.
- **P5:** concern, unchanged. When posting is on, sharing some works and not others is the team's choice; nothing on
  the site ranks by it.
- **P6:** pass. Only the server calls Discord.
- **P1, P2, P3, P7, P8:** not touched by release 1.
