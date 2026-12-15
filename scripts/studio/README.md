# The studio kit

**DRAFT.** Phase 0 of [working groups](../../docs/proposals/working-groups-studio.md): the scripts behind the Episode 1 storyboard session (30 November – 3 December 2026), made reusable, so any agent working for the owner runs the loop the same way. Written by the coding agent (Claude, a closed model by Anthropic), 3 December 2026. Nothing here touches the site, its database or its pages.

## The loop

1. **Notes in.** Keep the person's words, lightly cleaned and in their order, in a private notes file **outside the repository** (never in git, never uploaded). A recorded call stays on the machine it was recorded on.
2. **Changes out.** Turn the notes into a short numbered list of changes, each pointing at one picture, quoting the note, and saying where the book and the note disagree.
3. **Estimate, then go.** Dry-run the runner (it prints the expected and the worst cost) and tell the person before anything is sent. Run only within the cap they set (the plan's `cap_usd`).
4. **Run.** `run.ts --go`. Each picture gets a recipe and a ledger line.
5. **Check before showing.** Look at every picture. Fix your own misses cheaply, as a new version, and say what went wrong and what it cost.
6. **Compare.** Build a page (`review-page.ts`): one slide per changed picture, the new version first, earlier versions on buttons, the note it answers. Upload it to an unlisted address (`upload-review.ts`).
7. **Pick.** Record the person's picks with their words (`picks.json`). Picked designs become the references for later pictures.
8. **Report.** Short: the link, what changed, what didn't work, the cost, what's open, and a Principles section. Commit and push.

**Words** (as on the site later): a **Scene** has Shots, a **Study** has Designs; each picture of one is a **Version** (`v1`, `v2`…; older passes said `g1`…); a batch of versions is a **Run**. Nothing is deleted: a change is a new version beside the old.

## The scripts

| Script | What it does |
|---|---|
| `run.ts` | makes a pass's pictures through `scripts/lib/batch-model.ts` (the AI Gateway, provider pinned, no prompt training). Dry run unless `--go`. Pictures kept whole; a job may ask for a 16:9 crop |
| `ledger.ts` | the pass's ledger: every call and its cost against the cap. Safe when two runs overlap (a lock, and a reservation for each call in flight) |
| `review-page.ts` | builds the compare page from an items file kept outside the repository |
| `upload-review.ts` | uploads a built page to `media.snowmoon.party/review/<random>/`; a new address each time; nothing deleted |
| `blocking.ts` | code-made references: a grey-box 3D renderer for blocking a set from a shot's camera, and words from its geometry (`where`, `facing`) |

## A pass

A folder (in the repository) with:

- `plan.json`: `{ about, purpose?, model?, images_out?, cap_usd, jobs: [...] }`. A job: `{ id, refs, prompt, assist?, notes?, book?, crop?, versions?: { v2: { prompt?, refs?, why? } } }`. A reference is `{ file, what }` (a path in the repository) or `{ job, version?, provisional?, what }` (another job's picture: a named version, else the pick, else, if provisional, the one this run is making or the newest).
- `picks.json` (optional): `{ picks: { <job>: <version> } }`.
- `ledger.json` and `recipes/`: written by `run.ts`; commit them. The pictures go to `images_out` (under `images-out/`, git-ignored).

```sh
npx tsx scripts/studio/run.ts --pass=adaptations/episode-1/my-pass --ids=X1,X2 --version=v2          # dry run: jobs, references, cost
npx tsx --env-file-if-exists=.env.local scripts/studio/run.ts --pass=… --ids=X1,X2 --version=v2 --go  # sends, within the cap
npx tsx scripts/studio/review-page.ts ~/notes/round-2.json /tmp/round-2                             # items file outside the repository
npx tsx --env-file-if-exists=.env.local scripts/studio/upload-review.ts /tmp/round-2                # prints the unlisted link
```

## Rules the kit keeps

- **A working group's pictures are made on the site, not with this kit** (Nate, 2026-12-13: "After this is live, group pictures are made only through group_make_version. No more group Runs through the Mac pipeline on recorded words."). The agent records the Run (`group_start_run`), gives the lead the Run's link, and the site makes each picture (`group_make_version`) only after the lead approves the cap there with one tap. `group_add_version` takes only pictures drawn in code. The kit stays for work outside the working groups.

- **Models:** only through `scripts/lib/batch-model.ts`, only allowlisted ones (`config/models.json`). Every recipe names the model and its maker and says "closed model" where it is.
- **Every recipe records the model's exact version and how close a re-run gets** (Nate, 2026-12-06): the exact model name sent (`model_sent`), the version as that name with the date of the call (`model_version`), the model the response names if any (`response_model`), and the seed, or, for a model that takes none, `rerun`: "a re-run gives a close match, not the same picture" (`seed_basis` says why: its maker's reference). Whether a model takes a seed is in `CLOSED_IMAGE_MODELS` (`takesSeed`, `seedSource`); the runner refuses a model whose answer isn't recorded. The site refuses a group Version without these.
- **Lettering** is drawn in code, never by the model. No artists, studios or films named in prompts; no real people.
- **Everything is DRAFT** until a person publishes it on the site; review pages are unlisted, `noindex`, and not publishing.
- **Private material stays private:** notes files, recordings, and other people's pictures (credited in the recipe) stay out of git; ask before putting someone else's picture on a review page.
- **Runs of one pass may overlap:** the ledger loses no line, a picture has one maker (a reservation is refused for a picture that is already made or that another run is making), and the runner never writes over a picture or a recipe. Still, check a run's pictures before the next run uses them.

## Lessons from the Episode 1 session

- **When the model can't keep a layout, stop describing it and draw it:** a plan in code, a blocking render from the shot's camera (`blocking.ts`), and the layout in words written from the geometry. Send the render as Picture 1 and few other pictures: an older picture with the wrong layout gets copied.
- **In a blocking render:** show which way things open or face (a lit inside and a coloured rim; eyes on heads); give each person and their things one colour; draw holograms and screens as simple flat shapes; leave crowds out and describe them in words.
- **Edits keep what's in Picture 1.** To change a shape the model keeps returning, start from a reference that doesn't have it.
- **Ask for one thing at a time** when an edit must be exact ("turn each pod around where it stands"), and say what must stay.
- **Full pictures.** Crop late, if ever.
