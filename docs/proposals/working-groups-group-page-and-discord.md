# Working groups: the group page, budgets and Discord (exploration, DRAFT)

> Copied on 8 December 2026 from the Google Doc "Snowmoon: Working groups, the group page and Discord (exploration,
> DRAFT)" (https://docs.google.com/document/d/1EiIx-q0CxF2UuTq2niU-8ioMI-a0v8ErA__pHnAMa8U/edit), word for word except
> for Markdown formatting. **A draft for discussion; nothing is built from it until Nate says** (Nate, 8 December 2026).
>
> **Nate's decisions of 8 December 2026 are written in:** in full in the next section, and as "Decided" notes beside
> the passages they settle or change (section 9 has one under each question). Where a note and the exploration's own
> text disagree, the note wins. The exploration's text is otherwise unchanged.
>
> **Since it was written:** step 1, the loading fix, is live (#299, 8 December 2026).

## Nate's decisions (8 December 2026)

Word for word, in his order (his 10 is the exploration's question 6, his 5 is new, his 6 is question 5):

1. Permissions mirror on the site and in Discord. The site is the record of who's who; each person connects their Discord account to their site account (replacing DISCORD_GROUPS_MEMBERS). Anyone in a group can see its Discord channels and leave notes; makers can generate within their allowance on either side.
2. One allowance per maker, tied to their site account and shared by the site and Discord: 20 tries a week, at most 10 in one day. A group cap of $30 a month on top.
3. A change goes to the model as written; "rewrite with the agent" is an optional choice.
4. New Versions are posted into their Discord threads as pictures, with buttons: Discord should be highly interactive.
5. Uploads from Discord: attach one picture to your own message, then "Add as upload" opens the recipe form and the publishing agreement; the site copies it at once. One picture at a time for now; no file field in a form.
6. Forum posts: yes, try the bot creating them, starting with Studies.
7. A note is resolved by its author or the lead.
8. Leaving notes needs a connected account with note permission; review-link holders without one only look.
9. Paying for extra tries: later, not at the start.
10. Yes to a "Looks right" button: a note to the lead, never counted or ranked.

**DRAFT, 8 December 2026.** Written by Claude (a closed model by Anthropic) for Nate, from his request of 8 December: how the group page should work so the team can easily go through the work and leave comments, see what is current and what is being worked on, see what others have done and the comments raised; who can make new versions, with a daily budget per person, while Nate runs bigger passes answering the comments; and how all of that works with the Discord bot (review links, uploads by attaching a picture, the bot asking for the recipe, making pictures from Discord). Nothing here is decided. It is a proposal to react to; the open decisions are listed at the end.

## The short version

- **Make the page a review tool, not an archive.** Open on what needs you: new Versions since you last looked, answers to your asks, and Uploads of yours still missing a recipe. Then what is being worked on, then what is current (the picks).
- **Add a Review mode:** one picture at a time, before and after, with three quick buttons (Looks right, Ask for a change, Question) and Next. This is the fastest way to "go through and leave comments", on a phone or in Discord.
- **Give notes a life:** Open, In a run, Answered (by version n), Resolved. The person who asked resolves it, or asks again. Every Shot and Design then shows a clear status.
- **Three roles:** the lead (picks, approves runs and budgets), makers (leave notes and make quick "try again" versions within a daily allowance), members (notes only). Review-link holders only look.
- **Budgets in the database, checked before any call:** a small daily allowance per maker (for example 5 tries a day, about $0.30 at today's average of about $0.06 a picture), a monthly cap for the group, and the lead's runs each with an approved cap, as now.

  > **Decided (Nate, 2):** "One allowance per maker, tied to their site account and shared by the site and Discord: 20 tries a week, at most 10 in one day. A group cap of $30 a month on top."
- **Runs from notes:** the lead selects open asks, the agent drafts the change list and an estimate, the lead approves a cap, the new Versions land answering their notes.
- **Discord as a front door onto the same group,** interactions only (no reading of chat): new Versions posted into each Shot's thread with buttons, review links, uploads through a form with a file field and the recipe questions, and "Try again" from Discord within the same budgets.

  > **Decided (Nate, 5):** no file field in a form: "attach one picture to your own message, then "Add as upload" opens the recipe form and the publishing agreement; the site copies it at once. One picture at a time for now."
- **Order:** the loading fix now; then statuses, Review mode and note states; then budgets and "try again" on the site; then Discord posting, review links and uploads; then making pictures from Discord.

## 1. What the group has today

- **The group page** lists every Scene and Study, each with a grid of its Shots or Designs showing the current Version (the pick, else the newest), with "Picked" and "Made with an earlier pick" tags. It also lists Runs and Uploads.
- **A Shot or Design page** shows its Versions, the notes on each (kinds: Ask for a change, Note, Question), Pick for the lead, the recipe, and the earlier-pick mark.
- **Runs** are made off the site by the agent and the studio kit; Nate approves each cap in chat; every paid call is recorded against its Run.
- **Uploads** are on for the approved group, each with a recipe that can be left unfinished.
- **Review links** show one Scene, Study or Run to anyone holding the link, until the lead revokes it.
- **Discord (#297, off):** /note, /notes, /show, "Ask for a change", "Add as note" (your own message only), /link and /unlink, through the same app as X posts.
- **The pain today:** every picture loads at once, full size, uncached, so with 362 Versions the page sits on "Loading". A fix is in progress (thumbnails, loading what is on screen, caching, sections collapsed, "Show older").

## 2. What good review tools do (research)

- **Frame.io (Adobe, version 4):** comments anchored to a spot on the picture ("share feedback down to the pixel"), filtering comments, emoji reactions on comments, a link to every comment, and a keyboard flow that returns to the picture after each comment. The lesson: commenting has to be one tap from the picture, and each comment needs its own address.
- **Flow Production Tracking (Autodesk, formerly ShotGrid):** every shot has a status tracked "in real time"; reviews happen in playlists, with "previous notes, versions and statuses" in view while reviewing. The lesson: a status per shot, and a review session that is a set of things to get through.
- **Midjourney in Discord:** each result is posted in the channel with buttons under it (upscale, vary, reroll), so the next step is one tap. Spending is a monthly budget of fast time; when it runs out, jobs wait in a slower queue rather than stopping. The lesson: results arrive where people already are, with the next action attached, and the budget is visible and soft at the edges.

## 3. The group page, proposed

### 3.1 Home: what needs you first

Three strips, top to bottom:

1. **Needs you:** Versions that are new since you last looked; your asks that were answered (waiting for you to resolve or ask again); questions to you; your Uploads still missing a recipe. Each with a count and a "Review these" button that opens Review mode on exactly that set.
2. **In the works:** Shots and Designs with open asks (with the number), Runs planned or running (with the cap and what they answer).
3. **Current:** the picks, by Scene and Study, as thumbnails.

Below them, an activity list: who added what, newest first, grouped by day ("Garance asked for a change on Q08", "Run 'arena 3': 12 new Versions", "Nate picked Min version 7").

### 3.2 A Scene or Study

- A grid of thumbnails, one per Shot or Design, each with a status chip (3.5) and small counts (open asks, new Versions).
- Filter chips: Needs review, Has open asks, Picked, Made with an earlier pick.
- "Review this Scene" opens Review mode on the Scene's new Versions, in shot order.

### 3.3 A Shot or Design

- The current Version large. Older Versions behind "Show older (n)", as thumbnails.
- **Compare:** pick any two Versions; side by side on a wide screen, a slider or a tap-to-swap on a phone.
- The notes as one thread, each showing which Version it was left on, its state (3.4) and its answer ("Answered by version 8").
- Quick actions: Ask for a change, Question, Looks right; for makers, Try again with a change (section 5); for the lead, Pick, and Add to a run.
- Later: tap a spot on the picture to anchor an ask there, as Frame.io does ("this hologram", "her left hand").

### 3.4 Notes with a life

| State | Means | Who moves it |
| :-: | :-: | :-: |
| Open | asked, nobody has taken it yet | whoever writes it |
| In a run | a planned or running Run answers it | the lead, by adding it to a Run |
| Answered | a new Version says it answers this note | the Run, or a maker's "try again" |
| Resolved | the person who asked is happy | the note's author, or the lead |
| Won't do | decided against, with a reason | the lead |

"Ask again" on an answered note reopens it with the new words, so the thread keeps the history. "Looks right" is a note of its own kind: a signal to the lead, never counted or ranked anywhere (P5).

> **Decided (Nate, 7 and 10):** "A note is resolved by its author or the lead." "Yes to a "Looks right" button: a note to the lead, never counted or ranked."

### 3.5 Status of a Shot or Design

| Chip | When |
| :-: | :-: |
| Needs review | a Version newer than your last look, or an answered ask of yours |
| Asks open (n) | open asks and nothing running for them |
| In the works | a Run planned or running for it |
| Picked | the lead's current pick, with no open asks |
| Earlier pick | made with a reference that is no longer its Study's pick |

"Current" here means the group's pick. Nothing is public until a person publishes a work (a later phase).

### 3.6 Review mode

The heart of "easily go through and leave comments":

- One picture at a time, full width; the Version it came from one tap away (before and after).
- Under it: Looks right, Ask for a change (a box), Question, Skip. Then the next one. Swipe on a phone, arrow keys on a computer.
- The note it answers is shown above the picture ("Answers @garance: the pods should face out"), so the reviewer checks the right thing.
- Sets to review: new since you last looked; one Scene or Study; one Run; or a set the lead makes ("Tuesday review"), like a playlist.
- At the end: a summary ("12 looked at, 4 asks, 2 questions") and back to Home.

## 4. Who can do what

|   | Lead | Maker | Member | Review link |
| :-: | :-: | :-: | :-: | :-: |
| See the group, compare, read notes | yes | yes | yes | pictures and titles only |
| Leave notes, Looks right, resolve own asks | yes | yes | yes | no |
| Upload a picture (approved groups) | yes | yes | yes | no |
| Try again with a change (within allowance) | yes | yes | no | no |
| Plan a Run from notes, approve its cap | yes | no | no | no |
| Pick; Won't do; review links; budgets | yes | no | no | no |

Today the group is Nate (lead) and Garance (member). Making Garance a maker would let him try his own changes the same day, without waiting for a Run.

> **Decided (Nate, 1 and 8):** "Permissions mirror on the site and in Discord. The site is the record of who's who; each person connects their Discord account to their site account (replacing DISCORD_GROUPS_MEMBERS). Anyone in a group can see its Discord channels and leave notes; makers can generate within their allowance on either side." "Leaving notes needs a connected account with note permission; review-link holders without one only look."

## 5. Budgets and "try again"

### 5.1 Try again with a change (makers)

- On any Version: a box for the change in your own words, the estimate ("about $0.06; 2 of your 5 today"), Go.
- The model gets the Version itself as the reference and the change as the instruction (an edit of that picture). The recipe is recorded automatically: model and exact version, settings, the prompt as sent, the reference, the parent Version, and who asked.
- The new Version lands on the Shot, marked "Tried by @garance", answering that note, and shows in everyone's Needs review.
- Choice for later: let the agent write the prompt from the note and the recipe (better pictures, but an extra model call and a step that can misread the note). Start without it.

> **Decided (Nate, 3):** "A change goes to the model as written; "rewrite with the agent" is an optional choice."

### 5.2 The allowances

- **Per maker, per day:** a number of tries, shown as a number, not dollars (for example 5). The lead can add more for a day.
- **Per group, per month:** a cap the lead sets (for example $30). Tries and Runs both draw from it; when it is reached, tries stop and the lead decides.
- **Runs:** each with the cap the lead approves, as now.
- **Checked before spending:** each try reserves its estimate in the database first and settles to the real cost after, as the paid Ephelion flow already does, so two taps at once can't overspend. (Runs today record spending past their cap and mark it; tries should be refused instead.)
- **Who pays:** today Nate's gateway account, so budgets are permissions on his spending, not payments. A later option: a maker pays for tries beyond the allowance from their own balance (the site's prepaid USDC and ETH balance). That would be a payment, so P7 and the Terms apply.

> **Decided (Nate, 2 and 9):** "One allowance per maker, tied to their site account and shared by the site and Discord: 20 tries a week, at most 10 in one day. A group cap of $30 a month on top." "Paying for extra tries: later, not at the start."

### 5.3 Runs from notes (the lead)

1. Select open asks: by hand, or "all open asks in Scene A".
2. The agent drafts the change list (each change quoting its note and pointing at its Version) and an estimate (expected and worst case).
3. The lead approves with a cap, in his own words or with a Go button that records the cap and the time.
4. The Run makes the Versions; each lands answering its note; the notes move to Answered; everyone with an answered ask sees it in Needs review.

First step: keep the agent working off the site as now, and have the site show the plan, the estimate and Go. Drafting on the site (an agent call from the server) can come after.

## 6. Discord

### 6.1 What stays fixed

- **The site is the record.** Everything done in Discord lands on the site, and the site's rules apply (roles, budgets, recipes).
- **Interactions only:** slash commands, buttons, forms and message apps. The bot never reads ordinary chat, and needs no privileged intent. Discord's own docs say a message app receives "the full message object, including its content".
- **One app,** shared with X posts.

### 6.2 Layout

- A private forum channel per Scene or Study, a post (thread) per Shot or Design, linked to it.
- Option: the lead runs one command and the bot creates a post for every Shot in a Scene and links each one. Discord lets a bot create forum posts with only the Send Messages permission. (Today's #297 has the lead link posts by hand.)
- A #studio channel for Run summaries and a short daily digest ("12 new Versions, 5 asks, 2 Uploads without a recipe", with a link to Review mode).

> **Decided (Nate, 6):** "Forum posts: yes, try the bot creating them, starting with Studies."

### 6.3 New Versions in their threads

- When a Version is added, the bot posts it in its Shot's thread: a thumbnail, "version 8, answers @garance: ...", and buttons: Ask for a change, Looks right, Compare (a private before and after, using Discord's media gallery, up to 10 pictures), Try again (makers), Open.
- A Run's summary goes to #studio: what it answered, the cost against the cap, and a link to review it.

> **Decided (Nate, 4):** "New Versions are posted into their Discord threads as pictures, with buttons: Discord should be highly interactive."

### 6.4 Review links

- /review in a thread or channel posts a link to the site's Review mode for that Shot, Scene or Run (members are signed in on the site).
- For people outside the group, the lead's unlisted Review link, as now.

### 6.5 Uploads from Discord, with the bot asking for the recipe

- **/upload** opens one form: a file field (Discord's newer form component takes up to 10 files, at the person's own Discord upload size) and the recipe questions: who made it, what kind (an AI tool, by hand, a photo, code, other), the tool and prompt if known, anything else. Plus the publishing agreement, which must be accepted.
- **"Add as upload"** on your own message with a picture attached, for pictures already posted in a thread. Then the same recipe questions.
- The site copies the picture straight away: Discord's file links stop working after about 24 hours. It re-saves it without its metadata and stores it on pictures.snowmoon.party, as with site uploads.
- Skipping the recipe is allowed; the Upload is marked "No recipe yet", nothing using it can publish, and the bot's reply carries an "Add the recipe" button. The daily digest lists Uploads still missing one. No other nagging.
- Discord's docs note that files uploaded through a form aren't content-scanned by Discord until they're sent in a message, so the site's own check (Cloudflare's tool now, the D1 scanner before any wider group) is what counts.

> **Decided (Nate, 5):** "Uploads from Discord: attach one picture to your own message, then "Add as upload" opens the recipe form and the publishing agreement; the site copies it at once. One picture at a time for now; no file field in a form." (So there is no /upload form with a file field; the "Add as upload" path above is the only one.)

### 6.6 Making pictures from Discord

- **Try again** under a posted Version, or /redo in a Shot's thread: a form for the change; within 3 seconds the bot replies privately ("Working on it: 2 of your 5 today"); when the picture is ready it is posted in the thread with the same buttons, like Midjourney.
- **/run** (lead) in a Scene's channel: lists the open asks, the agent's plan and estimate, and a Go button only the lead can press, which records the cap. Versions post into their threads as they land, then a summary in #studio.
- Same allowances and caps as the site; a try over the allowance is refused with the reason.

### 6.7 Discord's limits that shape this

| Limit | What it means here |
| :-: | :-: |
| The first reply within 3 seconds; follow-ups by the interaction's token for 15 minutes | picture making always replies at once and posts the result later; a result after 15 minutes goes out through the bot's own token |
| A form can't open another form | an upload's form holds the file and the recipe together, or the recipe comes from a button on the reply |
| File links expire after about 24 hours | uploads are copied at once |
| Form file field: up to 10 files, at the person's upload limit (20 MB on a free account since August 2026) | enough for reference pictures; larger ones go through the site |
| Media gallery: up to 10 pictures a message | before and after, or a Run's set, in one message |
| No message content without the privileged intent | fine: commands, buttons, forms and message apps carry what's needed |

### 6.8 Privacy

Whatever is posted to Discord (thumbnails, note text, names) is kept by Discord under its own terms; #297's legal draft already names Discord. Posting thumbnails needs its own line. The alternative is links only: nothing but a link and the note's text goes to Discord, at the cost of an extra tap to see each picture.

> **Decided (Nate, 4):** pictures, not links only: "New Versions are posted into their Discord threads as pictures, with buttons." (So posting pictures needs its own Privacy line, in the release that starts it.)

## 7. Order of work

1. **Now:** the loading fix (thumbnails, on-screen loading, caching, sections, Show older). In progress.
2. **Next:** statuses, Home's three strips, note states, "Looks right", Compare, Review mode. Site only; no new spending.
3. **Then:** roles (makers), allowances and caps in the database, Try again on the site, and the lead's Run plan with Go.
4. **Then Discord (#297 merged with X posts):** Versions posted into threads with buttons, /review, the #studio summaries and digest, /upload and "Add as upload" with the recipe questions.
5. **Then:** Try again and /run from Discord.
6. **Later:** notes anchored to a spot on the picture; the agent drafting prompts and plans on the site; makers paying from their own balance.

Each step: its own branch, migrations tested before Nate applies them, legal lines in the same release, and check:principles.

## 8. Principles

- **P1 recipes:** every try and every Run records its full recipe automatically; Uploads from Discord ask for theirs.
- **P2 AI declared:** each Version says who asked ("Tried by @garance") and which model made it.
- **P3 models:** only allowlisted models, named with their makers.
- **P4 nothing publishes without a person:** nothing in the group publishes; Discord posts go to private channels only.
- **P5 no ranking:** "Looks right" is a note to the lead, never counted, sorted or shown as a score; a pick is the group's pick.
- **P6 site pages:** pages keep serving pictures from the site's own storage; Discord gets its own copies only if thumbnails are posted there (6.8).
- **P7 payments:** untouched while Nate pays; applies if makers ever pay from their own balance.

## 9. Open decisions for Nate

1. Who can make new Versions: the lead only, named makers (for example Garance), or every member?
   - **Decided (Nate, 1):** "Permissions mirror on the site and in Discord. The site is the record of who's who; each person connects their Discord account to their site account (replacing DISCORD_GROUPS_MEMBERS). Anyone in a group can see its Discord channels and leave notes; makers can generate within their allowance on either side."
2. The numbers: tries per maker per day, and the group's monthly cap.
   - **Decided (Nate, 2):** "One allowance per maker, tied to their site account and shared by the site and Discord: 20 tries a week, at most 10 in one day. A group cap of $30 a month on top."
3. Try again: the change goes to the model as written, or the agent rewrites it into a prompt first?
   - **Decided (Nate, 3):** "A change goes to the model as written; "rewrite with the agent" is an optional choice."
4. Pictures in Discord: thumbnails posted into private threads, or links only?
   - **Decided (Nate, 4):** "New Versions are posted into their Discord threads as pictures, with buttons: Discord should be highly interactive."
5. Should the bot create the forum posts for a Scene's Shots itself?
   - **Decided (Nate, 6):** "Forum posts: yes, try the bot creating them, starting with Studies."
6. Is a "Looks right" button fine, given it is never counted?
   - **Decided (Nate, 10):** "Yes to a "Looks right" button: a note to the lead, never counted or ranked."
7. Who can resolve a note: only its author, or the lead too?
   - **Decided (Nate, 7):** "A note is resolved by its author or the lead."
8. Review-link guests: view only (as now), or a way for them to leave notes later?
   - **Decided (Nate, 8):** "Leaving notes needs a connected account with note permission; review-link holders without one only look."
9. Later: may makers pay for extra tries from their own balance?
   - **Decided (Nate, 9):** "Paying for extra tries: later, not at the start."

One more decision answers a question this list didn't ask. **Decided (Nate, 5):** "Uploads from Discord: attach one picture to your own message, then "Add as upload" opens the recipe form and the publishing agreement; the site copies it at once. One picture at a time for now; no file field in a form."

## Sources

- Discord, component reference (File Upload in forms, Label, Media Gallery, text input limits): https://docs.discord.com/developers/components/reference
- Discord, receiving and responding to interactions (3 seconds, 15-minute tokens, deferred replies, no form after a form): https://docs.discord.com/developers/interactions/receiving-and-responding
- Discord, you might not need a privileged intent (message apps receive the full message): https://docs.discord.com/developers/gateway/you-might-not-need-a-privileged-intent
- Discord, threads (bots creating forum posts, permissions): https://docs.discord.com/developers/topics/threads
- gHacks, Discord file links expiring after 24 hours: https://www.ghacks.net/?p=203841
- Dexerto, Discord's free upload limit raised to 20 MB (13 August 2026): https://www.dexerto.com/entertainment/discord-raises-free-upload-limit-to-20mb-after-lowering-it-two-years-ago-3398251/
- Frame.io, version 4 player and commenting: https://blog.frame.io/2024/05/28/frame-io-v4-features-player-and-commenting/
- Autodesk, Flow Production Tracking features: https://www.autodesk.com/uk/products/flow-production-tracking/features
- Midjourney, Fast and Relax modes: https://docs.midjourney.com/docs/en/fast-relax
- The site: docs/proposals/working-groups-studio.md (v7, PR #290), docs/proposals/working-groups-discord.md (PR #297), src/components/groups/groups-app.tsx (main).
