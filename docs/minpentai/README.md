# Minpentai build-on kit

> DRAFT, 2026-10-20. Written by the coding agent (Anthropic's Claude, a closed model); for the owner to rewrite or approve. Rules invented for this edition · not affiliated with the author.

> **Spoilers.** `rules.md` quotes the matches of chapters 2–14; `passages.md` quotes every Minpentai passage in the book, through chapter 31.

What you need to build on this edition's Minpentai: what the book says, what this edition invented, and where it lives in the code.

| File | What it is |
|---|---|
| [`code-map.md`](code-map.md) | Step 1: what exists. The three engines, the pages, the tests. |
| [`rules.md`](rules.md) | Step 2: every rule, marked **from the book** (with the block and its words) or **invented** (with where in the code), and whether the site follows it. Generated. |
| [`passages.md`](passages.md) | All 152 passages about Minpentai, word for word, by chapter. Generated. |
| `public/minpentai/rules.json` | The table as a file, served at `/minpentai/rules.json`: the rules, Play's numbers, and the passages by block id. Generated. |
| `/minpentai/build` | The same as one page on the site. It shows every passage, by chapter. |

## How it is made and checked

- The table is written by hand in `src/lib/minpentai/kit-rules.ts`. `npx tsx scripts/build-minpentai-kit.ts` writes `rules.md`, `passages.md` and `rules.json` from it, from the book (`content/snowmoon/text`) and from the code.
- `npm run test:minpentai-kit` fails if: the passages are not 152; a cited block does not exist or is not a passage; a quote is not word for word in its block; a rule from the book cites nothing; an invented rule names no place in the code; a place in the code is not in its file; a generated file is stale.

## Which blocks are passages

A block is a passage if it names Minpentai, is cited in `docs/minpentai-rules.md` (the reading of the book's rules), or is cited by Learn's words (`src/lib/minpentai/learn-text.ts`). A cited range counts every block in it. That gives 152 (52 name Minpentai; the rest are cited). A **rule passage** is one the table cites: 69, all in chapters 2–14. The page shows all 152.
