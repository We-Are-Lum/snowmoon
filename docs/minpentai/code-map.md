# Minpentai: what exists (kit step 1)

> DRAFT, 2026-10-20. Written by the coding agent (Anthropic's Claude, a closed model) from reading the code on `main` at 8d45275; for the owner to rewrite or approve. Rules invented for this edition · not affiliated with the author.

There are three game engines, not one. Each is pure (no DOM, no clock) and has its own tests.

| Engine | Where | What it is | Where it shows |
|---|---|---|---|
| **Play** | `src/lib/minpentai/versions/engine.ts` (Play is its base settings: `versions/schema.ts`, `versions/solo-v1.ts`) | Pieces on a 15 × 10 board: towers, gliders, squares, rocks. Rules invented for this edition, ported line for line from Claude Design's mockup and set by Design's rules page. | `/minpentai?mode=play`: practice, the computer ladder, free play, one-on-one |
| **Learn** | `src/lib/minpentai/learn-game/` | The same kind of game in its earlier version (Design's v3). | `/minpentai?lesson=1…`, the home page's board |
| **The book's cell rule** | `src/lib/minpentai/engine.ts` | The rule recovered from the animated figure c4-b5 ("rotate one eighty if three", c4-b7): 2×2 blocks, alternating partition, reversible, cell-conserving. | `/minpentai/rule`; Learn's Under the hood |

## Play (`src/lib/minpentai/play-game/`, `play-server/`)

- `versions/engine.ts`: the one engine, for Play, versions and replays. `engine(layout)` gives `world()` (two towers each, mirrored), `step()` (all gliders at once: edges turn them back, opposing gliders that meet or swap break, rocks bounce, squares crack then break, an opponent's tower is destroyed, your own bounces), `apply()` (both sides' placements appear at once; two on one square cancel), `lit()` (sight, Chebyshev radius), `updLS()` (where each side last saw the other's towers) and `botPlan()` (the five computer players; the bot always plays Amber). Every number comes from a version's settings.
- `versions/schema.ts`: every setting, with Play's value as the base (board 15 × 10, 120 steps, 8 points, costs 4/1/4, sight 3, a turn every 12 steps, squares take 2 hits), and `BASE_DRAWN`, Play's four drawn rules (`diag`, `cost3`, `sight2`, `every8`). `versions/solo-v1.ts`: Play as the version with no changes.
- `play-game/game.ts`: the old names (`W`, `H`, `MAXS`, `ROCKS`, `RULES`, `RUNGS`, `botPlan`…) kept as a thin adapter over the engine, for code that still imports them.
- `controller.ts`: practice, the ladder and free play in the browser. A match draws one rule from `RULES` at random (`R` 3 or 2, `every` 12 or 8, glider `cost` 4 or 3); 8 points a turn; placing only in the lit area of the towers that stood when the turn began; take back a piece placed this turn; the end (`checkEnd`: no towers, or most towers at step 120). Free play: any board, an eraser, two rule switches, `#fp=` links.
- `board.ts`: draws a `World` as cells (rocks always shown; the dark; last-seen outlines).
- `play-server/match.ts`: one-on-one on the server. `SETUP_MS` 90 s, `TURN_MS` 45 s, `PAUSE_MS` 15 s, `GONE_MS` 60 s, `POINTS` 8, `drawRule(seed)`, `checkEnd`, `resign`, `leave`, rematch.

## Learn (`src/lib/minpentai/learn-game/`)

- `pieces.ts`: v3's game, `pStep()`: gliders move one at a time in list order (Play moves them all at once), the same costs (glider 4, square 1, tower 4) and the same four drawn rules (`RULES`: diag, cost, fog, every).
- `bot.ts`: v3's practice bot (it reads the whole board, ignoring the dark).
- Words: `src/lib/minpentai/learn-text.ts` (every claim about the book cites a block).

## The book's cell rule and the older sandbox (`engine.ts` and friends)

- `engine.ts`: `blockRule`, `step`, `stepBack`, `liveCount`. Invented here: the board size (48 × 32, wrapping) and rocks (a block with a rock is left unchanged, which keeps the rule reversible).
- `figure.ts` reads the frames of `docs/source-figures/c4-b5.svg`; `presets.ts` has the figure's first frame and an invented right-hand side that makes the crop replay all 120 frames.
- Kept in the repo, out of the menus since 2026-10-09: the sandbox's links (`url.ts`), its symbol (`symbol.ts`, a skew tetromino, invented), glider detection (`glider.ts`), and a full match engine on the book's rule with owned cells (`match.ts`, `ai.ts`, `matches.ts`, `watch-moves.ts`). Where the book runs the rules backward: `docs/minpentai-backward.md`.
- Tests: `scripts/test-minpentai.ts`, `scripts/test-minpentai-match.ts` (no npm script; run with `npx tsx`).

### Invented in the older code

The rule and the opening frame of c4-b5 are the book's. The rest is this edition's:

| Part | Choice | Why |
|---|---|---|
| Board | 48 × 32, wrapping on all edges | The book gives no size or edges. The sides are even so the 2×2 blocks wrap cleanly. |
| Rocks | A rock is a fixed cell. A 2×2 block containing a rock is left unchanged that turn. | This keeps each turn's map one-to-one, so the rules still run backward exactly. The book's rocks are also a resource that gliders break up (c4-b108, c14-b38); these are not. |
| Symbol | The skew tetromino `#..` / `.##` / `.#.`, in one fixed orientation | The book gives no shape. It forms from every rock shape tried and rarely forms by chance (`scripts/search-minpentai-symbol.ts`). |
| Symbol counting | A symbol is counted wherever the live cells inside one of its cycle states' bounding box match that state exactly, with no live cells in the one-cell margin | Every state counts because a drawn symbol is then recognised on 100% of turns, and on only 31% when just the connected states count. Chance matches stay rare (`scripts/measure-minpentai-symbol.ts`). |
| c4-b5 preset, right half | Columns 24–47, found by a SAT solver | The figure is cropped. This is one of many right-hand sides with which the crop replays all 120 frames exactly. |
| Glider-and-rock preset | One glider moving up, at (21, 27), and one rock at (24, 16) | Chosen so the symbol forms on impact. |
| Matches (`match.ts`, `matches.ts`) | Every number and procedure: owners, sight of 10 cells, a turn to act every 24 turns, 8 squares within 7 cells of a site, the end at turn 480 | The book describes how a match goes but gives no numbers or exact procedure. |
| Computer players (`ai.ts`) | Easy and normal; each knows the rocks and only the cells it can see | This edition's. |

## The rules pages

- `/minpentai/rules`: Claude Design's rules page, word for word. It marks each of Play's rules BOOK (with a block), INVENTED or OPEN, and lists what changes from v3 (§11). Its header says "RULES, DRAFT 1 · ALL WORDING IS DRAFT".
- `/minpentai/rule`: the book's cell rule (above).
- `/minpentai/build`: this kit (the rules table and the passages).

## The reading of the book

- `docs/minpentai-rules.md`: what the book says about the rules, stated or implied, with every quote and block id; the recovery of the c4-b5 rule; the hex rule tested; what the book leaves open.
