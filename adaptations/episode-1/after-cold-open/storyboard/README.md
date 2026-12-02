# Episode 1 after the cold open: storyboard pass 1

**DRAFT.** Written by the coding agent (Claude, a closed model by Anthropic), 2026-12-01, for Nate's review.

The first image pass on the three scenes after the cold open: Scene A (after the wall, A01 to A08), Scene H (home, H01
to H04) and Scene Q (the quarterfinal, Q01 to Q12). The frames come from Nate's beats sheet ("Snowmoon Episode 1, after
the cold open: storyboard beats", made with Claude from his voice notes of 1 December; kept outside the repository).
The story beats are Nate's, the staging is invented, and book facts are cited by block. Designs marked "invented" are
this edition's: the book does not describe them.

## How it is made

The cold open's pipeline and style: GPT Image 2.5 Sunburst (OpenAI), a closed model, through
`scripts/lib/batch-model.ts`, with the cold open's `style.json` unchanged. The cold open's runner makes this pass's
jobs:

```sh
npx tsx --env-file-if-exists=.env.local adaptations/episode-1/cold-open-v3/storyboard/make.ts \
  --pass=adaptations/episode-1/after-cold-open/storyboard --round=1          # dry run; add --go to send
```

This pass has its own `plan.json`, `picks.json`, `ledger.json` (capped at $4) and `recipes/`. Its pictures go to
`images-out/ep1-after-cold-open/` (gitignored).

## Designs first

Nate picks one design for each before any scene frame is made:

| Design | What | Source |
|---|---|---|
| D5-min | Min, Zei's mother | invented (Nate: white, dark hair, related to Zei); drawn from Zei's Midjourney picture |
| D6-medics | the emergency medics, their masks and tools | invented (Nate's voice notes) |
| D7-vehicle | their vehicle | invented |
| D8-bai | Bai Jahen | g1: between Nate's two pictures. g2: his Midjourney Bai with only the skin a bit darker (his later note) |
| D9-hall | the quarterfinal hall | the book's size, crowd, dark and lit path (c4-b78 to b80); the holographic stage is this edition's |
| D10-station | a player's station | the book's console, chair and glasses on a cable (c4-b78, c4-b82); waits for Nate's answer: the beats sheet asked for sealed pods |

Reference pictures Nate sent: `sent/bai-at-the-workbench.png` (his Midjourney Bai, version a360632a, unchanged) is
committed. `sent/bai-with-zei-at-the-railing.jpg` (sent 2026-12-01, sha256 faa0ffa6…), used only by D8-bai g1, stays on
the Mac and out of the repository until its maker is recorded.

Nothing is deleted. A change is a new take, and the old one stays as an alternate.
