# Working groups: a private studio for building with an agent (proposal, DRAFT)

**DRAFT, not approved.** Written by the coding agent (Claude, a closed model by Anthropic) on 3 December 2026, from Nate's request and from the Episode 1 storyboard session of 30 November – 3 December 2026 (branch `ep1-cold-open-storyboard`).

**Version 6 (4 December):** publishing decided (Part 2, "Publishing a work"): notes and change lists stay private; what publishes with a work is the full recipe of every step in its chain, enough to recreate it closely, with each reference picture published and linked; members agree to this when they join. No open questions remain on publishing.

**Version 5 (4 December):** the publishing phase, as Nate set it (Part 2, "Publishing a work"): a group's Versions stay private while we work; publishing a work makes every picture in its chain public at its own unlisted address, linked from the published recipe; members agree to this when they join. Open: whether the notes behind each change are published. Also folded in: Nate's answers since v4 (Part 6, 18–23). Phase 0 is merged (#272); phase 1 is PR #273, unmerged.

**Version 4 (3 December):** Nate's answers for phase 1 are folded in (Part 6 lists them): the publishing rule for Uploads, Discord Notes through interactions only, and Uploads open for groups he approves, scanned for now by Cloudflare's CSAM Scanning Tool, with D1 before any other group. Phase 0 is in PR #272 (merge waits for his word); phase 1 has started.

Nate, 3 December: "This back and forth we've been doing in this session, working on the storyboard for ep 1, but then doing detailed studies of what the arena could look like, or what dzego style could be, feels really interesting. How you do a run and give me new images to compare with the old. And we iterate and move forward not only with the scene but with foundational designs and references. I want to work on incorporating this in the snow moon site, just for working groups to build privately in this way."

Part 1 describes how the session actually worked, with its numbers, so the feature keeps what made it good. Part 2 proposes the feature, with phase 1 as Nate set it. Part 3 maps it onto what the site already has. Parts 4–6 cover principles and legal, phases, and Nate's answers with what's still open. Part 7 is a prompt for a second opinion.

---

## Part 1. How we worked (30 November – 3 December 2026)

### The inputs

- Nate's script (the cold open, fountain draft 3) and beats sheets, written by him.
- The book's text, quoted word for word with block ids (`c4-b82`).
- Pictures people brought in: Nate's Midjourney picture of Zei, Garance's character sheets, later Garance's "Dzego look 2" clothing sheet and her picture of the four players.
- Nate's notes, almost always voice-typed on his phone, slide by slide ("6 of 22…"), sometimes long and thinking aloud; one 50-minute Zoom review with Garance.

### The loop

Each round went the same way:

1. **Notes in.** Nate's message, recorded lightly cleaned and in his order, in a private notes file (never in git, never sent anywhere). The Zoom review was turned into frame-by-frame notes with speaker and timestamp, an UNSURE list of comments that couldn't be placed, and stills matched to slides by image comparison; Nate answered the UNSURE list item by item. The recording (Garance's face and voice) stayed on the laptop.
2. **Changes out.** The agent turned the notes into a short numbered list of changes, each pointing to a picture, keeping Nate's words, and noting where the book and the note disagree.
3. **Estimate, then go.** Every run was costed before it was sent (expected and worst case); Nate approved it or set a cap ("go, $12 cap is ok", "I'm fine with going up to 20", "up to $10 overnight").
4. **Run.** Pictures made in batches, each with a recipe (model, maker, exact prompt, every reference picture, cost, request id) and a line in the ledger.
5. **Check before showing.** The agent looked at every picture before reporting, fixed its own misses cheaply (a pod facing the wrong way, a head cropped off, animals drawn on the floor instead of as patches), and said plainly what went wrong and what it cost.
6. **Compare.** A phone-friendly page for each round: one slide per changed picture, the new version first, earlier versions on buttons, and the note it answers (who said it, when). Full pictures, never cropped.
7. **Pick.** Nate's picks were recorded with his words ("let's leave mom at this for now"), and the picked designs became references for later pictures.
8. **Report.** A short message: the link, what changed, what didn't work, the cost, what's open, and a "Principles" section. Everything committed and pushed.

### Scenes and foundations, side by side

The scene work kept branching into **foundational studies**, and the studies fed back into the scenes:

- Characters: Min (seven versions, from "looks too young" to "this mom looks great"), Bai (between two looks, then darker and softer), Fin (older, less like Zei).
- Things and places: the drone, the guard, the medics and their van, the game case, the lit classroom, the pyramid.
- **The clothing of Dzego:** a sheet of eight ordinary people, taken through skin tones, neat hair, shoe variety, a street touch, the book's own Dzego aesthetic ("cute cartoon animals playing with electronic gadgets and chemistry lab equipment", c2-b38), Nate's rule for the animal patches, and three iterations on Garance's "Dzego look 2".
- **The Minpentai arena:** the hardest one. Pods kept opening the wrong way, holograms floated over the wrong pods, and Zei ended up in the crowd. The fix was to stop asking the model to imagine the layout:
  - a plan and side view drawn in code;
  - a 3D blocking model in code, rendered from each shot's camera;
  - the layout of each shot written from that geometry ("At the left of the picture: Bai's pod; its opening faces to the left…");
  - the finished picture drawn over the render.
  After that, every pod opened the right way in every shot.

### The numbers

- 358 model calls in four passes, $22.48 in all (the cold open $3.99, the next scenes $2.67, the design pass $14.18, the arena $1.64), each against a cap Nate set.
- 26 commits; about 30 review pages; two curated pages for the team (the arena, pods, holograms and board; the clothing of Dzego).

### What made it work

1. **Nothing is deleted.** Every change is a new version kept beside the old; comparing is one tap.
2. **The person's words travel with the picture.** Each new version shows the note that asked for it.
3. **Cost is known before spending,** and every pass has a cap the person set.
4. **The agent checks its own work** and owns its misses in the report.
5. **Foundations are first-class.** Designs are studied on their own, picked, and then used as references, so the scenes stay consistent.
6. **Code-made references where the model can't keep a layout:** schematics, 3D blocking renders, layout sentences. Lettering is always drawn in code, never by the model.
7. **Phone first.** Short reports, one slide per picture, full pictures.
8. **Private by default.** Notes, recordings and other people's pictures stay out of git and off the site; review pages are unlisted.

### What was painful (to design out)

1. **Notes arrive as long voice-typed paragraphs** ("slide 17 of 22… I want them in the elevator") and had to be mapped to pictures by hand. Notes should be left on the picture itself.
2. **Versions, picks and "before" lists live in files** (`g1`…`g10`, `picks.json`, hand-curated page lists). They should be data.
3. **Ledgers per pass on one laptop;** two runs at once overwrote each other's ledger line once. Spend should be one ledger per group, safe under concurrent runs.
4. **Every review page is a new static upload with a new link,** and it can't take comments. The team pages were curated by hand.
5. **Some references exist only on one laptop** (the `images-out` folder, Garance's pictures, the Zoom stills).
6. **Decisions are scattered** across chat, notes files and the agent's memory.
7. **The same model failures recurred** (orientation, which hologram is whose, cropping, invented text) until a tool fixed them for good.

---

## Part 2. The feature (proposal)

### What a working group is

A **working group** is a private space on snowmoon.party where a few people, with their agents, build pieces before anything is public: a scene's storyboard, and the studies it stands on. In phase 1 there is one group: Nate (lead) and Garance (member), named in config like `IMAGES.invited`; no invite screen.

### The words on screen

| Word | What it is | From this session |
|---|---|---|
| **Group** | its members (lead or member) | Nate, Garance |
| **Scene** | a scene's storyboard, made of Shots | the cold open; the next scenes |
| **Study** | a foundation, made of Designs | "the clothing of Dzego"; "the Minpentai arena" |
| **Shot** / **Design** | one frame of a Scene / one design in a Study | Q08 / the clothing sheet, the pod |
| **Version** | one picture of a Shot or Design: its recipe, who directed it, the Version it came from, the Run that made it, the references it used | the clothing sheet's versions 1 to 10 |
| **Run** | a batch of Versions made from a set of notes: the change list, the cap Nate approved, the actual cost | the overnight arena run |
| **Note** | a member's comment on a Version | "That diversity of students looks great…" |
| **Pick** | the lead marks a Version as current for its Shot or Design; a picked Design becomes a reference | Min version 7; the pod sheet version 2 |
| **Reference** | a picked Design, an Upload, or a code-made reference (schematic, 3D blocking render, layout sentence) | the arena's blocking renders |
| **Upload** | a picture made elsewhere, brought in by a member, private to the group, credited, saying how it was made | Garance's "Dzego look 2" |
| **Review page** | an unlisted link to a Scene, a Study or a Run for people outside the group | the two team pages |

**Made with an earlier pick.** Each Version records the Versions it used as references. When a Study's pick moves on (Min version 2 → version 7), every Version made with the earlier pick shows a mark: "made with an earlier pick of Min", with a link to the current one. Nothing is redrawn by itself; the mark says what may need redoing.

### The loop on the site (phase 1)

1. Members leave Notes on Versions, from the phone, on the picture itself.
2. The agent (working for Nate, off the site, as in this session) reads the open notes, writes the change list, and asks Nate in chat for a cap; he approves the Run there.
3. The agent makes the Run with the studio kit (phase 0) through the AI Gateway, on Nate's account as now, checks every picture, and adds the Versions to the group with their recipes, the Run, and the notes each answers.
4. Members compare (the current Version full size, earlier ones one tap away, the note that asked for each), leave more Notes, and the lead Picks.
5. Picked Designs become references for later Runs; Versions made with an earlier pick get the mark.
6. The lead makes Review pages for people outside the group. Anything public goes through the site's normal publishing, by a person, with its recipe.

### Uploads (phase 1: open for groups Nate approves, scanned by Cloudflare's tool)

Members add pictures made elsewhere: unlisted, shown only on the group's pages, credited to the member, each saying how it was made ("Midjourney", "drawn by hand", "made with …").

**The publishing rule.** Every picture a work uses is stored, because a published recipe must be complete: when a work is published, every reference picture is published with it. So uploading carries an agreement: whoever uploads a picture agrees that if a work using it is published, the picture is published with the work, with its credit and the full recipe, and uploads only what they have the right to publish that way. Publishing a work is refused, in the database, if any of its references lacks that agreement. (A Terms line for this is drafted with phase 1, for Nate's reread.) Site pictures (group Versions and Picks, published sheets) are already stored and need no agreement; pictures from outside are always Uploads.

**The scanner, for now (Nate's decision, 3 December).** Cloudflare's CSAM Scanning Tool is the scanner while Nate approves every group by hand (today, just ours). **Before any group opens to people he hasn't approved, a scanner that checks before storing is required (decision D1: Arachnid Shield and/or PhotoDNA, on the bytes before anything is stored, failing closed, as `src/lib/agents/images.ts` is built for).** The agents' `bring_in_image` stays closed (`AGENTS.scanner = 'none'`) until then.

- **Phase 1 opens Uploads for approved groups only:** a group is approved in config, by Nate; nothing else can open them.
- **Every uploaded picture is served only through `pictures.snowmoon.party`,** never the bucket's `r2.dev` address and never a private route, so that Cloudflare's tool sees it. Right after storing a picture, the site requests it once through `pictures.snowmoon.party`, so it passes through Cloudflare's cache even if nobody opens it. Files keep picture extensions (`.jpg`, `.png`, `.webp`), which Cloudflare caches by default.
- **What Cloudflare's docs say, and don't (read 3 December 2026):**
  - The tool compares "content served for your website through the Cloudflare cache to known lists of CSAM" (developers.cloudflare.com/cache/reference/csam-scanning/). R2 serves through the cache only behind a custom domain: "To use features like … caching … you must configure your bucket behind a custom domain" (developers.cloudflare.com/r2/buckets/public-buckets/). So pictures served from `pictures.snowmoon.party` should be covered, but **the docs never name R2 or custom domains**: coverage is likely, not confirmed. A written confirmation from Cloudflare (a support ticket) is the way to settle it; the site can't test it.
  - It scans when content is served, so **after storing**, not before. The docs don't say whether a picture nobody requests is ever scanned, hence the one request right after storing.
  - The docs don't list which file formats are scanned.
  - On a match, Cloudflare blocks further serving "if possible" and sends an email **once a day** with the matched paths, to the address entered when the tool is turned on (per zone, under Caching > Configuration). Reporting is left to the site: "You likely have an obligation to report apparent CSAM to the appropriate authorities."
- **What "unlisted" means here.** `pictures.snowmoon.party` is public. An Upload's address is long and random and appears only on the group's pages (and on a Review page the lead makes), but anyone holding the address can open it. That is what "unlisted" means, here and on the Privacy page; Uploads are not access-controlled the way the group's own pages are.

**If the tool finds a match** (a procedure, written now; reporting stays counsel question 3):
1. **Block.** The daily email goes to Nate. He marks the Upload blocked on the site, an admin action. A blocked Upload is shown nowhere, can't be used as a reference, and blocks publishing of any work that used it. The uploader's Uploads, and the group's, are paused until he decides. Cloudflare's own block already stops `pictures.snowmoon.party` serving the file, if it could place one.
2. **Keep what's needed, and nothing more.** The file stays stored but is moved out of the public bucket into the private, access-restricted store, never deleted, never viewed, forwarded or copied, together with the Upload's record: who uploaded it, when, to which group, its hash, and the Cloudflare email. Only Nate can reach it. How long it is kept, and whether anyone should look at it, is for counsel (the research points to one year, 18 U.S.C. §2258A, and to the open question of viewing before reporting).
3. **Report.** Cloudflare doesn't report for us. Whether, how and when the site reports to NCMEC's CyberTipline, and the provider registration that goes with it, is **counsel question 3**, to be settled before the first group outside Nate's own opens. The research says a provider with actual knowledge must report as soon as reasonably possible.
4. **Lift a block only for a false positive,** through Cloudflare's Blocked Content review, with the representation Cloudflare asks for; never by moving the file back by hand.

**A tension for Nate.** The D1 note in `docs/agents/design.md` (decision 2) said NCMEC registration and a written reporting procedure, made with counsel, come "before uploads open". Phase 1 opens Uploads for our own group with the procedure above, while the reporting part waits for counsel. That is a change to that decision, so it is recorded there too.

**Versions made by Runs are not Uploads.** They are the site's own model outputs: allowlisted models through the AI Gateway on Nate's account, each with its recipe and the gateway's request id, like the Fifteen Days pre-production pictures. Phase 1 brings them in through a group-only agent tool for Nate's agent keys. (Question for Nate: confirm this line between Runs and Uploads.)

### Review pages (phase 1)

An unlisted link to a Scene, a Study or a Run, for people outside the group: marked DRAFT, view only (no notes, no picks), `noindex`, revocable by the lead at any time (the link then shows "no longer shared"), and **never counted as publishing** (P4): nothing on a Review page reaches the site's public lists, profiles or recipes pages. It shows who did what (directions, uploads with their credit, the model and the agent) like today's review pages.

### Publishing a work (a later phase; Nate, 4 December)

Not in phase 1 (#273 publishes nothing). Nate's direction for the phase that publishes:

- **While we work, it stays private.** A group's Versions, notes, picks and Runs are seen only by its members; a Review link shows pictures to whoever holds it and is never publishing.
- **Publishing a work publishes its whole chain.** When a person publishes a work, every picture it used becomes public, all the way down its chain:
  - each Version it used, and the Versions those used, and so on;
  - each Upload anywhere in the chain;
  - each published sheet (already public).
- **Each at its own unlisted address.** A Version's picture is copied from the private bucket to the readers' bucket (`pictures.snowmoon.party`) at a new random address; an Upload already has one. The published recipe links to each picture, so anyone can follow how the work was made, step by step, with each picture's own recipe or credit.
- **What publishes is the full recipe of every step (Nate, 4 December),** so the whole work can be closely recreated. For each step in the chain:
  - **a model's picture:**
    - the model and its exact version;
    - the endpoint, and every setting sent (size, quality, and any others);
    - the exact prompt, word for word;
    - every reference picture in order (Picture 1 first), each published and linked, with what it was for;
    - the parent step (the Version it changed), linked;
  - **a code-drawn picture:** the script, the commit it ran at, and its inputs (the parameters and any files it read), so the same code at the same commit makes the same picture;
  - **an Upload:** its credit and how it was made, as the uploader said (its own recipe, if any, is the uploader's to give);
  - **a published sheet:** a link to it (its recipe is already public).
- **Seeds and how close a re-run gets.** Where the model takes a seed, the recipe gives it. Where it takes none (the closed image models today), the recipe says so: "a re-run gives a close match, not the same picture." A code-drawn picture is exact.
- **What stays private:** notes, the change lists a Run was made from, the lead's approving words, picks and their history, costs, and who in the group asked for what. The kit's recipe files carry some of these (`why`, `notes`); the published recipe is a fixed list of fields, the ones above, and nothing else.
- **Members agree when they join, not only uploaders.** Joining a group means agreeing that anything of yours in it (the Versions you directed, the pictures you uploaded) is published this way, with its full recipe, when a work using it is published. Uploaders still agree per picture (Part 6, 12). Today members are in config with no join screen, so this phase needs a join step first, and Nate and Garance agree to it too, before anything is published.
- **Refused if anything in the chain can't go.** Publishing is refused if any picture in the chain is a blocked Upload or lacks its agreement, or if a member whose work is in it hasn't agreed. Phase 1's `group_version_publishable` already walks the chain for Uploads; this phase extends it to members' agreements, in the database.
- **What the recipes need from today.** For a work to publish, every step must already carry these fields. The kit records the model and maker, the endpoint, every setting sent, the prompt, each reference (file, hash, what it was for, in order), the request id and the response's metadata. Still to add: the model's exact version as its own field, the seed or the "close match" line, and for code-drawn pictures the commit and inputs. A Version added without them can't be published until they are filled in, so they are worth requiring when Versions are added.

### What the agent does, and doesn't

- **Does the work:** reads notes, drafts change lists and prompts, estimates, runs, checks, draws code-made references, writes the report.
- **Doesn't decide:** Nate approves every Run's cap; the lead picks; people publish. Story words stay human (the book's, or the members' own). Every Version says what people did (notes, picks, uploads) and what AI did.

### Phone-first screens (sketch)

- **Group:** its Scenes and Studies.
- **Scene / Study:** a grid of Shots or Designs, each showing its current Version, with a dot for new Versions, open notes, and the "earlier pick" mark.
- **Shot / Design:** the current Version full size; earlier Versions as buttons; the Notes; "Pick" (lead); the recipe behind "Recipe".
- **Run:** what it changed and why (each change with its note), the cap, the cost, its Versions.
- **References:** the picked Designs, Uploads and code-made references, each with credit and where it's used.

### Later: working in Discord (not phase 1)

Nate, 3 December: "what would be even cooler is if this integrated with a discord bot, so we can actually do all of our teams private work in discord." Site first; Discord later, as a front door onto the same group, with the site as the record.

- **Where:** a private forum channel per Scene or Study, one forum post per Shot or Design, so each picture's Versions and Notes stay in one thread.
- **A Run in Discord:** the change list with each note quoted, the cap, Go; then each new Version posted into its thread with Compare (shown only to whoever asked), Pick (lead) and "Ask for a change" (a box for a Note); then a summary with the cost and the link.
- **Notes come only through interactions (Nate, 3 December): no polling and no Gateway bot.** The `x-posts` branch's Discord app (`src/app/api/discord/interactions/route.ts`) receives interactions only (slash commands, buttons, the boxes they open, and message apps), and that is all Discord working groups use. Ordinary messages in a thread are conversation between people; they never become Notes by themselves. A Note comes in one of three ways:
  - **`/note`**: typed in a Shot's or Design's thread, it becomes a Note on that picture's current Version (elsewhere, the command asks which Shot or Design).
  - **"Ask for a change"**: the button under each Version the bot posts; it opens a text box, and the text becomes a Note on that Version.
  - **"Add as note"**: a message app (long-press a message, then Apps). It attaches that message's text to a Shot or Design, the one whose thread it's in or one the person picks, with its author and time. Discord sends the chosen message's text with the interaction itself, so no privileged intent is needed.
- **Attachments are Uploads.** A picture attached to `/note` is an Upload like any other: credited, saying how it was made, taken in only for an approved group, stored and served through `pictures.snowmoon.party` for Cloudflare's tool, and under the uploader's publishing agreement.
- **The rest, as planned:** Pick (lead), Go (a Run's cap), `/board`, `/budget` and `/share`. The bot posts the pictures and cards itself through Discord's API. Posting needs no Gateway connection; the site sends each message when there is something to show.
- **Privacy:** Discord is a third party; pictures and notes posted there are kept by Discord under its own terms, so the group agrees when it turns Discord on, and the Privacy page names Discord.

---

## Part 3. How it fits what the site already has

From a read-only survey of the code (the main checkout at fd632855, which is behind `origin/main` at 9842f4b4; re-checked on `origin/main` where it mattered). The short version: **there is no group, team or collaborator concept anywhere**; every draft, note and pick belongs to one person. Almost everything else has a close relative to build on.

| Working groups needs | Closest thing that exists | Phase 1 |
|---|---|---|
| **Group and members** | allowlists in `src/lib/config.ts` (`ADMINS`, `AGENTS.people`, `IMAGES.invited`); person numbers in `src/lib/people.ts` | one group in config: Nate (lead), Garance (member), by person number; no invite screen |
| **Scene / Study** | scenes: `adaptations`, `adaptation_versions` (0012); design studies: `entities` of kind style, character, location with `elements(design)` (`src/lib/images/designs.ts`); agent `pieces` (0019) | new group tables (below); a Scene may point at an adaptation version, a Study at nothing yet |
| **Shot / Design** | shots live in files (`public/editor/<a>/v<n>/data.json`); remix `storyboards.items` per shot (0013) | rows in a group table, so Notes and Picks can point at them |
| **Version** | `piece_versions` (0019): numbered, draft / published / discarded, private `image_key`, `made` (the recipe), `spent_usd`, `agent_id`, the stamp | **a new group table**, not wider `piece_versions` (below); same recipe shape as `made`, so the recipe view can show both |
| **Run** | nothing in the database; this session's runs were JSON files with a ledger and a cap; one-draft approval in `runApproved` (`src/lib/agents/approve.ts`) | a record of each Run made off the site: its change list (each change pointing at its notes), the cap Nate approved in chat, the actual cost, its Versions. No runs or estimates on the site yet |
| **Note** | `notes` (0019), allowed only on published versions (`src/lib/agents/pieces.ts:290`); `requests` (0019, 0024), a person's private notes to their own agent; `illustration_reviews` (0028) | a group table: Notes on any Version, readable by the group and Nate's agent |
| **Pick** | `picks (fid, entity_id, version_id)` (0002), private per person; `admin_picks` (0030), labelled as picks | a group table: the lead's pick per Shot or Design, labelled "the group's pick" (P5), with its history (for the "earlier pick" mark) |
| **Reference** | design sheets; `links` of kind `uses` (0001); **`element_type = 'render'`** for code-drawn pieces (0001); `bring_in_image`, closed while `AGENTS.scanner = 'none'` | each Version lists the Versions, Uploads and code-made references it used; Uploads behind the scanner gate (Part 2) |
| **Spend** | estimates and the /you "Make it" button → `runApproved`; caps per person per day (20 frames, 5 videos, $2); agent keys capped at $10; prepaid balances | none on the site in phase 1: Nate pays through the gateway, with a cap per Run approved in chat; no group balances |
| **Models** | allowlist `config/models.json`, including the closed GPT Image 2.5 Sunburst (OpenAI) and Gemini 3.1 Flash Image (Google); `scripts/lib/batch-model.ts` on `main`, the one route for batch model calls | the storyboard branch's change to `batch-model.ts` (several reference pictures per call) comes to `main` with phase 0; Terms and Privacy name the provider before any group Version made with a closed model is shown to people outside the group |
| **Compare** | moment pages (`src/lib/moments.ts`); piece versions with Keep / Try again / Say more and a "Revised from" chain (`src/components/agents/piece-version.tsx`); `/you/illustrations` | a Shot / Design view built from these patterns |
| **Review pages** | unlisted `/storyboard/[id]` and `/remix/[id]` (public by link, `noindex`, not on profiles) | `/review/[token]` for a Scene, Study or Run: DRAFT, view only, revocable, never publishing |
| **Agent tools** | MCP `src/app/mcp/route.ts`, REST `/api/agent/v1/[tool]`; write tools in `src/lib/agents/tools.ts`; agents never publish, spend or pay (check P4a, `scripts/lib/p4a.ts`) | group-only tools for Nate's agent keys: read the group, read open Notes, add a Run with its Versions; no tool picks, shares or publishes |
| **Discord** | the unmerged `x-posts` branch: an interactions endpoint (commands and buttons only) | later (Part 2) |
| **Legal** | Terms §6b "Agents" (`src/lib/legal.ts:173`), Privacy §4 (:217); drafts in `docs/legal/` | lines for the group's content, Uploads (the publishing agreement; the check against known child sexual abuse material), Review pages, and the closed image models, in the phase 1 branch, reread by Nate before merge |

### New group tables, not wider `piece_versions` (Nate's preference): what it costs

**Widening `piece_versions`** (a group owner on `pieces`) would mean fewer new tables but touching every path that today assumes one owner. Each of these would need a group rule and a test that a non-member can't see a group's draft:
- the /you pages and the agent's `list_my_work`, `get_piece`, `read_requests`;
- the private image route `/api/pieces/image/[version]` and `/p/[id]`;
- the notes rule (`pieces.ts:290`);
- `ownShot`, check P4a, and hiding.

One missed check leaks a draft.

**New group tables** (Scenes and Studies, Shots and Designs, Versions, Runs, Notes, Picks, Uploads, Review links) leave all of that untouched. The extra cost is:
- one larger migration, with row security, grants, a dry run, and a read-back that inserts and deletes a realistic row in each table;
- a group image route mirroring `/api/pieces/image` (member check, private storage);
- a small adapter so the existing recipe and compare components can show a group Version.

My estimate: about a day more of work than widening, in exchange for zero changes to today's "only you" paths. **Not much more; recommended.**

**Docs to read alongside this one:** `docs/agents/design.md` (stamps, Keep / Try again / Say more, guardrails, the owner's decisions 1–8), `docs/proposals/agents-paid-tools.md` (spending from a balance, caps, "Make all"), `docs/proposals/favourites.md` (pinned designs as default references), `docs/proposals/style-guides-and-sheets.md` (styles, sheets, forks and picks), `docs/proposals/storyboard-scene.md`.

---

## Part 4. Principles and legal

| Principle | What working groups must do |
|---|---|
| P1 recipes public on publish | every Version keeps its full recipe; private while in the group (Review pages show only pictures and titles); when a person publishes a work, the full recipe of every step in its chain is published (model and exact version, endpoint, settings, prompt, references in order, parent; script, commit and inputs for code), with every picture public at its own unlisted address; notes and change lists stay private |
| P2 AI declared; book never altered; words are people's | every Version shows who directed it and what AI did; Uploads say how they were made; the book quoted word for word with block ids; story words human |
| P3 model allowlist; closed models reported | only allowlisted models, through `batch-model.ts`; closed ones named on every Version |
| P4 no output published without a person | nothing leaves the group without a member's action; Review pages are unlisted, view only, revocable, and never publishing |
| P5 nothing canon or featured | a Pick is "the group's pick", never canon |
| P6 no third-party requests on production pages | group pages and Review pages serve media from the site's own storage |
| P7 payments | no payments in phase 1 (Nate pays the gateway directly) |
| P8 Minpentai and in-world screens match the source | Studies of in-world things keep the Book / Invented / Draft labels |

**Legal (drafted in the phase 1 branch, shipped with it, reread by Nate first):** Terms and Privacy lines for the group's content (who can see it, how long it's kept, how to delete it), Review pages (unlisted, revocable), the closed image models that make group Versions, and Uploads (the publishing agreement, credit, the check). Shortest true sentences, describing only what ships. Two drafts, for the reread:

> **Privacy, §7 (Outside services), after the Cloudflare line (draft):** Pictures uploaded to a working group are checked by Cloudflare against lists of known child sexual abuse material.

> **Terms, working groups (draft):** If a work that uses a picture you uploaded is published, the picture is published with it, with your credit and the work's full recipe. Upload only pictures you have the right to publish this way.

The Privacy draft names Cloudflare because its tool does the check, and it says "known": the tool matches lists of known material, not anything new.

**Privacy specifically:** group content is private by default; members can delete their own Notes; Review pages can be revoked; recordings of people (like the Zoom call) are never stored on the site unless everyone in them agrees.

---

## Part 5. Phases

- **Phase 0 (started 3 December): the studio kit.** This session's scripts become a reusable kit in the repo (`scripts/studio/`): the runner, a ledger that's safe when two runs overlap, the compare-page builder (full pictures, versions on buttons, the notes they answer), the Review-page uploader, and the code-reference tools (the 3D blocking renderer and the layout sentences written from its geometry). The storyboard branch's change to `scripts/lib/batch-model.ts` (several reference pictures per call) comes to `main` with it. No new tables, no site pages.
- **Phase 1 (waits for Nate's go): the private group on the site.**
  - One group in config: Nate (lead) and Garance (member).
  - New group tables: Scenes, Studies, Shots, Designs, Versions, Runs, Notes, Picks, Uploads and Review links.
  - The Scene / Study / Shot / Design / Version screens: compare, Notes, Pick, and the "made with an earlier pick" mark.
  - Group-only agent tools for Nate's agent: read open Notes, add a Run with its Versions.
  - Uploads, open for groups Nate approves (today, ours), served through `pictures.snowmoon.party` for Cloudflare's CSAM Scanning Tool, with the match procedure (Part 2); D1 before any unapproved group.
  - Review pages for a Scene, Study or Run.
  - The Terms and Privacy lines.
  - Runs are still made off the site by the kit, each with a cap Nate approves in chat.
- **Later, each when Nate asks:**
  - publishing a work with the full recipe of every step in its chain, and the join agreement for members (Part 2, "Publishing a work");
  - runs and estimates on the site;
  - group budgets;
  - Discord (Notes only through interactions: `/note`, "Ask for a change", the "Add as note" message app; no polling, no Gateway bot; attachments are Uploads);
  - voice notes typed out;
  - roles beyond lead and member;
  - more groups.

Each phase: its own branch and worktree, `NEXT_<topic>.sql` migrations confirmed by Nate before merge, legal lines in the same release, `check:principles` against a named target.

---

## Part 6. Nate's answers (3 December) and what's still open

**Answered:**
1. Start phase 0 now: the studio kit, with `scripts/lib/batch-model.ts` brought to `main`.
2. Site first, Discord later. In Discord, Notes come only through interactions (`/note`, "Ask for a change", the "Add as note" message app); no polling and no Gateway bot; a picture attached to `/note` is an Upload (Part 2).
3. Nate pays, through the gateway as now, with a cap per Run he approves in chat; no group balances in phase 1.
4. Members: Nate and Garance, in config like `IMAGES.invited`; no invite screen.
5. Phase 1 includes Uploads (credited, saying how they were made; see 17 for the scanner) and Review pages (unlisted, DRAFT, view only, revocable, never publishing).
6. Not in phase 1: runs and estimates on the site, group budgets, Discord, voice transcription, roles beyond lead and member.
7. Words on screen: Scene and Study, Shot and Design, Version, Run; not "take".
8. A "made with an earlier pick" mark on Versions whose reference is no longer a Study's current pick.
9. New group tables rather than widening `piece_versions`: yes, worth the extra day.

**Answered later the same day:**

10. **Every reference picture is stored.** A published recipe must be complete, so every picture a work used is published with it.
11. **References split in two:**
    - **site pictures** (group Versions and Picks, and published sheets) are already stored and can be used now;
    - **pictures from outside** (Midjourney, drawings, Garance's) are Uploads, and go through the scanner like any Upload (17).
12. **The publishing rule (a Terms line, drafted for Nate's reread):** whoever uploads a picture agrees that if a work using it is published, the picture is published with the work, with its credit and the full recipe. Only upload what you have the right to publish that way. Publishing a work is refused if any of its references lacks that agreement (enforced in the database, not only on the screen).
13. ~~Phase 1 ships with Uploads built but closed until the scanner (D1) and counsel question 3 are settled.~~ Replaced by 17.
14. Publishing a Study: later.
15. Garance's person number is 193912: her Farcaster ID; the config also maps her wallet (garance.eth) to it (read from `src/lib/people.ts` and `src/lib/config.ts`).
16. Discord, later: Notes only through interactions, as above.
17. **The scanner, for now (Nate, 3 December):** Cloudflare's CSAM Scanning Tool, while Nate approves every group by hand (today, just ours). Phase 1 opens Uploads for approved groups. Every uploaded picture is served through `media.snowmoon.party`, so the tool sees it (replaced by 22: `pictures.snowmoon.party`). A Privacy line says pictures are checked against lists of known child sexual abuse material (drafted in Part 4, for his reread). The match procedure is in Part 2: block, keep what's needed, report, with reporting still counsel question 3. **Before any group opens to people he hasn't approved: D1, a scanner that checks before storing.**

**Answered 3–4 December (after v4):**

18. **Runs make Versions.** A picture an allowlisted model makes in a Run is a Version, not an Upload; its outside references are Uploads. (Closes v4's open question.)
19. **Uploads ship behind a switch, off,** until Nate registers with NCMEC or has counsel's answer.
20. **The Cloudflare Privacy line ships only once Cloudflare confirms** its tool covers R2 behind a custom domain (a support question drafted for Nate).
21. **Review links and Uploads are unlisted, not access-controlled:** fine for phase 1.
22. **Uploads are served at `pictures.snowmoon.party`** (the readers' bucket, on the same Cloudflare zone), not `media.snowmoon.party`: the book's bucket stays write-proof.
23. **From Nate's SQL test on a production-like copy (fixed in #273):**
    - spending past a Run's cap is recorded and marked, never refused;
    - every paid call is recorded against its Run, whether or not it became a Version;
    - the security-definer functions refuse anything from another group;
    - a Run's Review page shows only pictures with their titles.
24. **Publishing (a later phase):** as Part 2, "Publishing a work".
25. **What publishes (Nate, 4 December):** notes and change lists stay private. What publishes with a work is the full recipe of every step in its chain, so the whole thing can be closely recreated:
    - model and exact version, endpoint and every setting, the exact prompt;
    - every reference picture in order, each published and linked;
    - the parent step;
    - for code-drawn pictures, the script, its commit and its inputs;
    - where the model takes no seed, the recipe says a re-run gives a close match, not the same picture.

    Members agree to this when they join.

**Still open:** nothing on publishing. One question follows from 25: whether #273 should require the exact model version, the seed or "close match" line, and a code picture's commit and inputs when a Version is added, so that every Version made from now on can be published later (Part 2, "What the recipes need from today").

---

## Part 7. A prompt for a second opinion (Claude chat)

> Read the proposal below for "working groups" on snowmoon.party, a private studio where a small team iterates on storyboards and foundational designs with an AI agent. Critique it as a product designer and as an engineer: what is missing from the loop, what will be confusing on a phone, what would you cut from phase 1, what are the privacy and cost risks, and which of the open questions matter most. Keep the site's principles (part 4) as fixed constraints.
