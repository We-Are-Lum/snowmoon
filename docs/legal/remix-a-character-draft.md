# Remix a character: Terms and Privacy lines (REREAD 2026-12-05)

Drafted by the coding agent (Claude, a closed model by Anthropic), 2026-12-04, branch `menu-ephelion-remix`, for the
owner's reread. Legal texts describe today: these ship with "Remix a character" in the same release, and the PR
doesn't merge until the owner says "reread".

## Why

The remix challenge's remix screen reopens after the challenge as "Remix a character", under References: the same
screen, models (the open default, and OpenAI's and Google's closed models where offered), limits and checks. Three
sentences tied that screen to "a challenge picture" or to the challenge's dates.

## Changes

1. **Terms §6e** ("The remix challenge."), a sentence added at the end:

   > After entries close, remixing its characters stays open under References, as set out above; those pictures aren't
   > entries.

2. **Terms §8** ("AI-made material."):

   > … by the project or by someone who chooses one ~~for a challenge picture~~ **when remixing a character**, …

3. **Privacy §7**, the closed-model item:

   > If you choose a closed model ~~for a challenge picture~~ **when you remix a character**, its maker, OpenAI or
   > Google, receives through Vercel AI Gateway your prompt and the picture you chose. …

Nothing else changes: what is sent, to whom, and what is kept are the same as for a challenge picture. After the close
no eligibility is recorded and no score is looked up for a remix (src/lib/challenge/record.ts), so Privacy §4's
challenge item and §7's Bluesky item ("publish a remix during the remix challenge") stay true as written.

## Keys

`LEGAL.ownerReread` keeps terms `zrm50x` and privacy `vhnern` until the reread, so P6k is red on the branch until then.
At the reread: set both keys to the new words' keys and `LEGAL.effective` to the merge day.

## Reread

2026-12-05, the owner, typed in his session: "Reread of #281: OK, the Terms §6e, §8 and Privacy §7 changes and the new
lines ("Entries closed …; remixing goes on under References.", "Remix a character", "My remix of …, on Snowmoon
Party"). Record the reread keys." Keys recorded: terms `1gkutv7`, privacy `pkc93m`; `LEGAL.effective` 2026-12-05.

At merge (2026-12-05), main had #273's reread changes (Terms §6g, a Privacy §4 item; keys o59eci / 17h4don). Merged
into this branch, the words differ from main's by exactly the three changes above (checked line by line), so the
combined words' keys are recorded: terms `pl5fc0`, privacy `14cgoye`.
