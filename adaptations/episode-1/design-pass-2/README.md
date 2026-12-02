# Episode 1 storyboard, design pass 2 (DRAFT)

**DRAFT.** Written by the coding agent (Claude, a closed model by Anthropic), 2026-12-02, after Nate's frame-by-frame notes
of 1 and 2 December and his go ("generate the images as instructed. $10 cap is ok … several options of everything to show
the team"). Not on the site.

- `build_plan.py` writes `plan.json`: 18 designs (X1–X18, round 1, takes g1 and g2) and 46 frames (round 2).
- `run-all.sh` ran everything through `cold-open-v3/storyboard/make.ts --pass=adaptations/episode-1/design-pass-2`:
  designs g1 and g2, then the frames twice, take g1 from the g1 designs and take g2 from the g2 designs
  (`picks.json` switched between the runs; it holds the agent's run setting, not Nate's picks). The team gets two
  consistent directions, A (g1) and B (g2).
- Every picture: GPT Image 2.5 Sunburst (OpenAI), a closed model, through the Vercel AI Gateway
  (`scripts/lib/batch-model.ts`). Recipes in `recipes/`, labelled DRAFT and closed model; costs in `ledger.json`
  ($10 cap; $8.07 spent). Pictures in `images-out/ep1-design-pass-2/` (gitignored).
- `build-review.ts` builds the review page: script order; each slot opens on the newest picture (direction A), then
  B, then the earlier passes' takes; unchanged frames keep their pictures; designs at the end.

## What changed and why

- **The style line.** Pass 1's asked for "sweeping organic and crystalline shapes", which gave the clean white look Nate
  read as the Arctic Empire. This pass's: a lived-in far future, built, patched and rebuilt, overgrown, used. Pafogai Du
  in the book: "The buildings were all one or two storeys tall, and many signs were on top of stairways leading
  underground." (c2-b3); signs "about half the time polished and professional and the other half the time improvised
  and hand-made from neon lights" (c18-b70); "a mix of concrete roofs and green trees" (c18-b78).
- **Background people** wear mended, coloured clothes of this world, not plain grey or today's Earth fashion (Nate:
  classmates' clothes looked like the modern world). Invented.
- **The Decentralized University** is a basement under an ordinary low building, reached by "an unmarked staircase
  leading to a basement" under a sign of cartoon animals (c18-b70, c18-b71); "two flights of somewhat dusty stairs"
  (c2-b34). The classroom: foil "thick, hastily organized" with cartoon animals on it and an inflated pig and hamster at
  the front (c2-b38); air filters (c2-b115). Its aged look is invented.
- **Minpentai.** The book's game is on hand devices and consoles; unseen ground "appeared completely black" (c4-b93).
  The portable case, its veil and the one-way hologram are invented (Nate: own side clear, part of the other side in
  cloud, some opponent pieces revealed; no hologram seen from behind).
- **The tournament.** The elevator tray for devices (c4-b77), the scanning drones (c4-b81), the hall with "over a
  thousand people watching" and a lit path to "a giant game console with a chair" (c4-b78), the players as
  "silhouettes … in the distance" (c4-b80), the glasses "attached to a long cable" (c4-b82), and "a large detailed map"
  for the audience (c4-b114). Bai is Zei's teammate (c4-b90); she puts her hand on his shoulder in the waiting room
  (c4-b73). The pat-down, the hall's dirt and the screen's look are invented. No water at the Pafogai pyramid
  (c4-b48).
- **Invented, not in the book:** the park (the book has courtyard tables), the guard (the book has a man who redirects
  them, c2-b35), the Arctic drone (the book's drone over Hun Min street is friendly, c2-b10), the medics, vans and
  splint, Zei's apartment block and the Minpentai case.
