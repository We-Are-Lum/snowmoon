# Episode 1 cold open, draft 3: storyboard pass 1

**DRAFT.** Written by the coding agent (Claude, a closed model by Anthropic), 2026-11-30, for Nate's review.

The first storyboard pass of the Episode 1 cold open: the 27 frames of Nate's beats sheet
(`snowmoon-ep1-cold-open-v3-storyboard-beats.md`, made with Claude from his draft 3 screenplay of 30 November). Key
moments and transitions only. The story beats are Nate's. The shot descriptions in `plan.json` are invented staging,
and book facts are cited by block.

## How it is made

Fifteen Days v2's model and style. Every picture is made by **GPT Image 2.5 Sunburst (OpenAI), a closed model**, through
the shared route `scripts/lib/batch-model.ts`: the Vercel AI Gateway, OpenAI pinned, no prompt training, and the
gateway's endpoint list read before every call.

**Zei's base is Midjourney** (Nate, 2026-11-30: "Choose some of the cooler midjourney generated versions of the characters
as base images"). It is "Zei at the railing", Nate's Midjourney v7 picture of 2026-11-27 (Midjourney is a closed model;
its recipe was self-reported; published here as version 69026c8f), copied unchanged to `sent/zei-at-the-railing.png`
(sha256 bdafd4f0…). It was chosen over his other Midjourney Zei, "Zei with Mu in the snow", which has Mu in it and a winter
parka. Fifteen Days' Zei card is not used.

What differs from v2, and why:

- **Day, not night.** v2's style line is a night look, but every scene of the cold open is DAY. `style.json` keeps v2's
  sentences word for word, takes the night out, and each frame states its own light.
- **The poster's cartoon animals.** v2 forbids cartoon animals. The script puts them on the front wall, so the four
  poster frames (01, 02, 10, 23) allow the poster's animals and nothing that resembles a known character. The poster's
  look is the book's: "pictures of cute cartoon animals playing with electronic gadgets and chemistry lab equipment,
  with a backdrop of green trees and blue skies" (c2-b38).
- **Several references.** v2 sent cast cards and a plate together. `batch-model.ts` now takes a list of references.
  One reference is sent exactly as before.
- **Size.** The shared route asks for 1536 × 1024. `make.ts` crops frames and plates to the middle 1536 × 864 (16:9).
  Designs are kept whole.
- **Fin has no card and no Midjourney version.** D0-fin draws a three-view card from the invented starting point in
  `content/snowmoon/designs/characters/fin.json`, in the drawing style of the Midjourney Zei so the two boys match.

## Rounds

1. **Round 1** (9 pictures): Fin's card, one design frame each for the drone, the guard's mask, the Minpentai box and
   hologram, and the privacy foil; the two room plates (P-A dark, floor -2, which is also frame 01; P-B lit, floor -1,
   drawn from P-A so the layout matches); and frames 09 and 15, which need only Zei.
2. **Nate picks.** Each pick goes in `picks.json` as `{"picks": {"D1-drone": "g1", ...}}`. A frame that uses a design or
   plate is refused until that pick is there.
3. **Round 2** (23 frames).

```sh
npx tsx --env-file-if-exists=.env.local adaptations/episode-1/cold-open-v3/storyboard/make.ts --round=1        # dry run
npx tsx --env-file-if-exists=.env.local adaptations/episode-1/cold-open-v3/storyboard/make.ts --round=1 --go   # sends
```

Pictures go to `images-out/ep1-cold-open-v3/` (gitignored). Each one's recipe is committed in `recipes/` and labelled
DRAFT and "closed model". Every call's reported cost is in `ledger.json`, capped at $5.

## Lettering, made in code, never drawn by the model

- F02: "PRIVACY FOIL" (the script's words), in repeat in the foil's blank rectangles.
- F17: "ROOM CHANGE. ROOM NUMBER DECRYPTING..." (the script's words) on both watches.
- F13: the script gives the guard's watch no words, so it stays blank unless Nate writes some.
- F20 (optional): "-1" on the room plate.
- F27: the title card.

## Still open in the script

These affect F13 (who the guard gives the order to), F19 (whether the third drone shot stays) and F21 to F22 (whether
Zei's answer is trimmed).
