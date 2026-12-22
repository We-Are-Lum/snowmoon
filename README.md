# Snowmoon: the book, its recipes and the Minpentai kit

The GPL material behind [snowmoon.party](https://snowmoon.party), an independent adaptation of Vitalik Buterin's novel
[*Snowmoon*](https://vitalik.eth.limo/snowmoon/) (GPL-3.0). It isn't affiliated with or endorsed by the author.

| Here | Where |
|---|---|
| The book's text, as fetched and as this edition reads it | `content/snowmoon/source/`, `content/snowmoon/text/` |
| Recipes for the pictures, narration, podcast and summaries this edition published with the book | `content/snowmoon/recipes/` |
| The scene *Fifteen Days*: its script, timeline, cuts, pictures and recipes | `adaptations/fifteen-days/`, `scenes-out/fifteen-days/` |
| Ephelion's picture library for storyboards: how each picture was made | `adaptations/ephelion/part-b-libraries/` |
| Scripts and prompts these were made with | `scripts/`, `docs/prompts/`, `config/prompts/` |
| Minpentai, the game from the book: the engine, its rules and a guide to building on it | `src/lib/minpentai/`, `docs/minpentai/` |

The full-size narration and chapter pictures are at `media.snowmoon.party`; each recipe gives its file's sha256.

The code that runs the site is private. Some files here mention private files by path.

The book and everything published from it are GPL-3.0, the book's licence. The scripts and the Minpentai engine are
AGPL-3.0. See [LICENSING.md](LICENSING.md) and [ATTRIBUTION.md](ATTRIBUTION.md).

## Start here

- **Make a scene from the book:** [docs/make-a-scene.md](docs/make-a-scene.md). Its example runs with no keys.
- **Build on Minpentai:** [docs/minpentai/agents.md](docs/minpentai/agents.md), written for AI agents and served as plain
  text at https://snowmoon.party/minpentai/agents.md.
- **Send a change:** [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it

You need Node 22.11 or later. No keys are needed.

```sh
npm install
npm run typecheck
npm run ingest -- --offline   # parse the chapters in content/snowmoon/source/ into content/snowmoon/text/
npm run check:ingest          # 32 chapters, exact text coverage, byte-identical re-run
npm run test:minpentai-kit    # the Minpentai rules table against the book and the engine
```

`package.json` lists every command that works here. `npm run ingest` without `--offline` fetches the 32 chapters again
from the author's site and updates `content/snowmoon/source/` if anything changed.

The making scripts (`scripts/*.py` and some `.ts`) say at the top what they need: a local model, or a key and money.
Keys go in `.env.local`, which git ignores: `FAL_KEY` for fal.ai, `AI_GATEWAY_API_KEY` for text models.

## Data

`content/snowmoon/text/chapter-N.json`:

```json
{
  "work_id": "snowmoon",
  "chapter": 1,
  "source_url": "https://vitalik.eth.limo/snowmoon/html/chapter-1.html",
  "source_sha256": "…",
  "fetched_at": "2026-10-02",
  "license": "GPL-3.0",
  "blocks": [{ "idx": 0, "kind": "heading", "content": "# Chapter 1", "sha256": "…" }]
}
```

Block kinds: `heading`, `dateline`, `paragraph`, `quote`, `screen`, `figure`,
`break`. Content is Markdown. Some things are carried as inline HTML,
which is valid in Markdown:

- **Speaker colours** become `<span data-hue="…">`. The source colours each
  speaker's dialogue with an OKLCH hue.
- **`screen`** blocks (hand-device screens, messages) and **`figure`** blocks
  (SVG boards, maps, diagrams) keep the source HTML, with scripts and event
  handlers removed. So do the Dzegoban lyric cards, which are `quote` blocks.

`screen` and `figure` blocks also carry `data`:

```json
{
  "setting": "veridia",
  "setting_evidence": { "idx": 1, "quote": "Meldan, Veridia" },
  "device": "hand_device",
  "device_evidence": { "idx": 17, "quote": "Shortly after he began walking beside the soundproof barrier, his hand device buzzed." },
  "device_provisional": true,
  "frame": { "width": "narrow", "align": "center", "style": null },
  "fields": [{ "type": "table", "header": [["Vote on: Badra St #1103"]], "rows": [["Emerald AI summary: …"], [{ "text": "", "controls": [{ "type": "slider", "labels": ["-5", "0", "5"] }] }]] }]
}
```

`setting` comes from the most recent dateline. `device` is provisional: it is
found by keyword in the paragraphs just before the screen, is `null` when the
text doesn't say. Each comes with a block index and an exact quote, which the ingest check
verifies. Every source SVG is also exported standalone to
`docs/source-figures/c{chapter}-b{idx}.svg`.

Every block is addressable as `#c{chapter}-b{idx}`, e.g. `/chapter/1#c1-b18`.
`fetched_at` only changes when a chapter's source bytes change, so re-running
ingest is deterministic.

AI use is labelled. This edition's principles are in [docs/principles.md](docs/principles.md).
