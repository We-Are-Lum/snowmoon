# Working groups: a private studio for building with an agent (proposal, DRAFT)

**DRAFT, not approved.** Written by the coding agent (Claude, a closed model by Anthropic) on 3 December 2026, from Nate's request and from the Episode 1 storyboard session of 30 November – 3 December 2026 (branch `ep1-cold-open-storyboard`). Nothing here is built yet.

Nate, 3 December: "This back and forth we've been doing in this session, working on the storyboard for ep 1, but then doing detailed studies of what the arena could look like, or what dzego style could be, feels really interesting. How you do a run and give me new images to compare with the old. And we iterate and move forward not only with the scene but with foundational designs and references. I want to work on incorporating this in the snow moon site, just for working groups to build privately in this way."

Part 1 describes how the session actually worked, with its numbers, so the feature keeps what made it good. Part 2 proposes the feature. Part 3 maps it onto what the site already has. Parts 4–6 cover principles and legal, phases, and the questions only Nate can answer. Part 7 is a prompt for a second opinion.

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

- Characters: Min (seven takes, from "looks too young" to "this mom looks great"), Bai (between two looks, then darker and softer), Fin (older, less like Zei).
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

1. **Nothing is deleted.** Every change is a new take kept beside the old; comparing is one tap.
2. **The person's words travel with the picture.** Each new take shows the note that asked for it.
3. **Cost is known before spending,** and every pass has a cap the person set.
4. **The agent checks its own work** and owns its misses in the report.
5. **Foundations are first-class.** Designs are studied on their own, picked, and then used as references, so the scenes stay consistent.
6. **Code-made references where the model can't keep a layout:** schematics, 3D blocking renders, layout sentences. Lettering is always drawn in code, never by the model.
7. **Phone first.** Short reports, one slide per picture, full pictures.
8. **Private by default.** Notes, recordings and other people's pictures stay out of git and off the site; review pages are unlisted.

### What was painful (to design out)

1. **Notes arrive as long voice-typed paragraphs** ("slide 17 of 22… I want them in the elevator") and had to be mapped to pictures by hand. Notes should be left on the picture itself.
2. **Takes, picks and "before" lists live in files** (`g1`…`g10`, `picks.json`, hand-curated page lists). They should be data.
3. **Ledgers per pass on one laptop;** two runs at once overwrote each other's ledger line once. Spend should be one ledger per group, safe under concurrent runs.
4. **Every review page is a new static upload with a new link,** and it can't take comments. The team pages were curated by hand.
5. **Some references exist only on one laptop** (the `images-out` folder, Garance's pictures, the Zoom stills).
6. **Decisions are scattered** across chat, notes files and the agent's memory.
7. **The same model failures recurred** (orientation, which hologram is whose, cropping, invented text) until a tool fixed them for good.

---

## Part 2. The feature (proposal)

### What a working group is

A **working group** is a private space on snowmoon.party where a few people (for example Nate and Garance), with their agents, build pieces before anything is public: a scene's storyboard, and the foundations it stands on.

### The pieces

| Piece | What it is | From this session |
|---|---|---|
| **Group** | members with roles (lead, member, viewer); a budget | Nate (lead), Garance |
| **Board** | a scene's storyboard, or a foundation study | the cold open; "the clothing of Dzego"; "the Minpentai arena" |
| **Slot** | one frame or one design on a board | Q08; the clothing sheet; the pod |
| **Take** | one version of a slot, with its recipe, its parent take and its round | X19 take 1 to take 10 |
| **Round** | a batch of takes made from a set of notes: the change list, the estimate, the approval, the actual cost | round 6, the overnight arena run |
| **Note** | a member's comment on a take (typed or voice-typed), kind: change, keep, question, answer | "That diversity of students looks great…" |
| **Pick** | a lead marks a take as current for its slot; a picked foundation becomes a reference | Min take 7; the pod sheet take 2 |
| **Reference** | a picked take, a member's credited upload, or a code-made reference (schematic, 3D blocking render, layout sentence) | Garance's sheet; the arena's blocking renders |
| **Share page** | a curated, unlisted view of a board for people outside the group | the two team pages |

### The loop on the site

1. A member starts a board (or the agent proposes boards from a script: "designs first").
2. Members leave notes on takes, from the phone, on the picture itself.
3. The agent turns the open notes into a **change list** (each change quotes its note), with an **estimate**; a member approves it, within the group's budget.
4. The agent runs the round. Takes appear beside the old ones; the agent checks them and flags its own misses.
5. Members compare (new version first, earlier ones one tap away, the note that asked for it shown with it), leave more notes, pick.
6. Picked foundations become references that later rounds use; the board records which references each take used.
7. A lead makes a **share page** for the team; anything public goes through the site's normal publishing, by a person, with its recipe.

### What the agent does, and doesn't

- **Does the work:** reads notes, drafts change lists and prompts, estimates, runs, checks, draws code-made references, writes the report.
- **Doesn't decide:** members approve spend, pick, publish. Story words stay human (the book's, or the members' own). Every take says what people did (notes, picks, uploads) and what AI did.

### Working in Discord (Nate, 3 December: "what would be even cooler is if this integrated with a discord bot, so we can actually do all of our teams private work in discord")

Discord becomes the place the team works day to day; the site stays the record (every take, recipe, note, pick and ledger line is stored on the site, and the site's board page shows the same thing).

- **Where:** one private channel (or category) per group, visible only to the group's Discord role and the app. A **forum channel per board**, with **one forum post per slot** ("Q08", "The clothing sheet"), so each picture's takes and notes stay in one thread.
- **A round, in Discord:**
  1. The bot posts the **change list** in the board's channel: each change quotes the note it answers, with the estimate (expected, at most) and the group's balance. Buttons: **Go**, **Edit**, **Not now**.
  2. On Go, the bot answers at once ("running, about 3 minutes") and posts each new take into its slot's thread when it's made: the picture in full, a line on what changed, and buttons **Compare** (earlier takes, shown only to the person who asked), **Pick** (leads only) and **Ask for a change** (a box for a note).
  3. It ends with a summary card: what was made, what went wrong, the actual cost, and the link to the board page.
- **Notes:** any message in a slot's thread is a note on its current take, kept with the member's name and time. Replies to a specific take's message attach to that take. **Voice messages** can be typed out (only with the group's agreement, by a named speech-to-text model on the allowlist), and the typed text is what's kept.
- **Commands:** `/board` (start a board or a study), `/round` (draft a change list from the open notes), `/budget`, `/share` (make an unlisted share page), `/pick` (the current picks).
- **Built on what exists:** the `x-posts` branch already has a Discord app with a signed interactions endpoint (`src/app/api/discord/interactions/route.ts`), signature checks, the team role checked by the site on every click, cards with buttons, private replies to the clicker, and the "answer Discord within 3 seconds, update the card later" pattern. Working groups would add their own commands to the same app.
- **Who runs the agent:** at first, as now: an agent working for a member (for example Claude Code) reads the open notes and approved rounds through the site's agent tools and writes takes back; the bot only carries messages. Later, rounds could run as jobs inside the site.
- **Privacy:** Discord is a third party. Pictures and notes posted there are kept by Discord under its own terms, so the group agrees to that when it turns Discord on, and the Privacy page names Discord. Recordings of people stay out, as now.

### Phone-first screens (sketch)

- **Board:** a grid of slots, each showing its current take, with a dot for new takes and open notes.
- **Slot:** the take full size; earlier takes as buttons; the notes thread; "Pick", "Ask for a change", and voice-typed notes.
- **Round:** the change list with quotes, the estimate, "Go", then the results.
- **References:** the group's picked designs and uploads, each with credit and where it's used.
- **Ledger:** spend by round, against the budget.

---

## Part 3. How it fits what the site already has

From a read-only survey of `main` (fd632855). The short version: **there is no group, team or collaborator concept anywhere**; every draft, note and pick belongs to one person. Almost everything else has a close relative to build on.

| Working groups needs | Closest thing that exists | Gap |
|---|---|---|
| **Group, members, roles** | allowlists in `src/lib/config.ts` (`ADMINS`, `AGENTS.people`, `IMAGES.invited`); person numbers in `src/lib/people.ts` | new tables `groups` and `group_members (person, role)`, with row security; every "only you" check becomes "only the group" |
| **Board** (a scene or a study) | scenes: `adaptations`, `adaptation_versions` (0012); design studies: `entities` of kind style, character, location with `elements(design)` (`src/lib/images/designs.ts`); agent `pieces` of kind storyboard, frames, character, image (0019) | a board that points at one scene version or one design entity and belongs to a group |
| **Slot** (a frame or a design) | shots live in files (`public/editor/<a>/v<n>/data.json`); remix `storyboards.items` per shot (0013) | slots as rows, so notes and picks can point at them |
| **Take** (a version, kept beside the old) | `piece_versions` (0019): numbered, `status` draft, published or discarded, private `image_key`, `made` (the recipe), `spent_usd`, `agent_id`, the stamp; `element_versions` for designs | reuse `piece_versions` (a take is a piece version on a slot) rather than a new table; **avoid the name `takes`**: the table `takes` (0001) is a reader's curated chapter, and voice takes are another thing again |
| **Round** | nothing in the database; this session's rounds were JSON files with a ledger and `cap_usd` (as in `adaptations/fifteen-days/preprod/pass3-*.json`); one-draft approval in `runApproved` (`src/lib/agents/approve.ts`) | a `rounds` table: the change list (each change pointing at its notes), estimate, who approved, status, actual cost; "Make all" (proposed in `docs/proposals/agents-paid-tools.md` §2.3–2.4) |
| **Note on a take** | `notes` (0019) are allowed **only on published versions** (`src/lib/agents/pieces.ts:290`); `requests` (0019, 0024) are a person's private notes to their own agent, with `target_version` and `target_moment`; `illustration_reviews` (0028): keep, regenerate with a note, or drop, per picture | group notes on draft takes, readable by the group and its agents: either a new `board_notes` or `requests` widened to a group |
| **Pick** | `picks (fid, entity_id, version_id)` (0002), private per person; `admin_picks` (0030), labelled as picks; personal picks already become references (`/references/picks`, `IMAGES.designs.maxCharacters` 3) | a group's pick per slot, labelled "the group's pick" (P5), feeding the group's references |
| **Reference** | design sheets and their versions; `links` of kind `uses` and `remixed_from` (0001); **`element_type = 'render'`** for code-drawn set pieces (0001); `bring_in_image` for outside pictures, closed while `AGENTS.scanner = 'none'` | the group's reference library; members' uploads (needs the scanner decision); code-made references (schematics, 3D blocking renders) stored as `render` elements |
| **Spend and approval** | estimates in `body.change.estimate_usd`; the /you "Make it (up to $x)" button (`src/components/agents/agents-you.tsx`) → `POST /api/drafts` → `runApproved` under an advisory lock, each draft made at most once; caps per person per day (20 frames, 5 videos, $2; `AGENTS.spend`); agent keys capped at $10 (0021); prepaid wallet balances (0011, 0022, 0027) | a group budget and a round-sized cap (a single round in this session cost $0.40 to $1.40, above the $2-a-day cap after two rounds); spend that can't double-count when two runs overlap (this session's ledger collision) |
| **Models** | allowlist `config/models.json`: Z-Image Turbo, FLUX.2 [klein] 4B edit (up to 3 references), and the closed GPT Image 2.5 Sunburst and Gemini 3.1 Flash Image listed; `CHALLENGE.closedBasesAllowed = false` | this session needed up to 5 references and a closed model (GPT Image 2.5 Sunburst) for consistency; working groups would need it enabled for groups, named in Terms and Privacy (the closed-model rule). `scripts/lib/batch-model.ts`, the gateway route CLAUDE.md names for batch calls, is on the storyboard branch, not yet on `main` |
| **Compare** | moment pages (one shot across every version, `src/lib/moments.ts`); piece versions with Keep / Try again / Say more and a "Revised from" chain (`src/components/agents/piece-version.tsx`); `/you/illustrations` (the closest to a per-picture review round); `was`/`from` → `to` on edit drafts | a slot view: the current take full size, earlier takes one tap away, the note that asked for each |
| **Share pages** | unlisted pages: `/storyboard/[id]` and `/remix/[id]` (public by link, `noindex`, not on profiles) | a share page for a board, revocable, clearly DRAFT; never counted as publishing (P4) |
| **Agent tools** | the MCP connector `src/app/mcp/route.ts` and REST `/api/agent/v1/[tool]`; write tools in `src/lib/agents/tools.ts` (`try_frame`, `swap_take`, `leave_note`, `read_requests`…); every agent request checked against `AGENTS.people`; agents never publish, spend or pay (check P4a, `scripts/lib/p4a.ts`) | group tools: list a board, read its open notes, propose a round (estimate), add takes to slots after approval; edits today work only on the person's **own published** versions (`ownShot`), so group drafts need their own rule |
| **Discord** | the unmerged `x-posts` branch: a signed interactions endpoint, the team role checked on every click, cards with buttons, private replies | working groups' commands and forum threads in the same app (Part 2) |
| **Legal** | Terms §6b "Agents" (`src/lib/legal.ts:173`), Privacy §4 agent line (:217); drafts in `docs/legal/` (`agents-owner-draft.md`, `picks-draft.md`, `privacy-you-page-draft.md`, `privacy-designs-gap.md`) | lines for groups, members' uploads, share links, group spend, Discord, and the closed image model |

**Docs to read alongside this one:** `docs/agents/design.md` (stamps, Keep / Try again / Say more, guardrails, the owner's decisions 1–8), `docs/proposals/agents-paid-tools.md` (spending from a balance, caps, "Make all"), `docs/proposals/favourites.md` (pinned designs as default references), `docs/proposals/style-guides-and-sheets.md` (styles, sheets, forks and picks), `docs/proposals/storyboard-scene.md`.

---

## Part 4. Principles and legal

| Principle | What working groups must do |
|---|---|
| P1 recipes public on publish | every take keeps its full recipe; private while in the group; public when a person publishes it |
| P2 AI declared; book never altered; words are people's | every take shows who directed it and what AI did; the book quoted word for word with block ids; story words human |
| P3 model allowlist; closed models reported | only allowlisted models; closed ones named on every take |
| P4 no output published without a person | nothing leaves the group without a member's action; share pages are unlisted, revocable, and not "published" |
| P5 nothing canon or featured | a pick is "the group's pick", never canon |
| P6 no third-party requests on production pages | media served from the site's own storage |
| P7 payments | spend only from prepaid balances; no scoring by payment |
| P8 Minpentai and in-world screens match the source | design studies of in-world things keep the Book / Invented / Draft labels |

**Legal (drafted in the feature's own branch, shipped with it, reread by Nate first):** Terms and Privacy will need lines on private group content (who can see it, how long it is kept, how to delete it), members' uploads (rights to upload, credit), share links, the models and providers that see group content, and spend from a group's balance. Shortest true sentences, describing only what ships.

**Privacy specifically:** group content is private by default; members can delete their own notes and uploads; recordings of people (like the Zoom call) are never stored on the site unless everyone in them agrees; share links can be revoked.

---

## Part 5. Phases

- **Phase 0, now, no new tables:** turn this session's scripts into a reusable studio kit in the repo (runner, ledger, compare-page builder, code references, layout sentences), so any agent working for the owner can run the loop the same way.
- **Phase 1, owner-only:** groups, boards, slots, takes, notes and picks as tables; a private board page with compare and notes; agents write takes through the existing agent tools. Members: Nate and Garance. If Discord comes first (question 8), phase 1 also has the bot: the forum threads, notes from messages, Pick and Ask for a change; rounds still approved in chat.
- **Phase 2:** rounds with change lists, estimates and approval inside the site, spend from a group's balance; the agent reads notes from the board instead of from chat.
- **Phase 3:** the reference library (picked designs, uploads, code-made references) and share pages; publishing a board's results through the normal publishing path.
- **Phase 4:** open working groups to more people.

Each phase: its own branch and worktree, `NEXT_<topic>.sql` migrations confirmed by Nate before merge, legal lines in the same release, `check:principles` against a named target.

---

## Part 6. Questions only Nate can answer

1. **Who is in the first group?** Nate and Garance only, or others?
2. **Who pays?** A group balance topped up by its lead, each member's own balance, or the owner?
3. **How private?** Fully private, or private with unlisted share links like today's pages? May members invite others?
4. **Uploads:** may members upload pictures made elsewhere (Midjourney, their own drawings), and how are they credited?
5. **Voice notes:** keep only the typed text, or the audio too?
6. **Where does the agent run?** As now (an agent such as Claude Code working through the site's agent tools), or as a job inside the site?
7. **Publishing a foundation:** what does "publish" mean for a design study, for example a public page for the clothing of Dzego?
8. **Discord first or site first?** Build the Discord bot as the main way in from phase 1 (with a plain board page on the site as the record), or the site's board page first and Discord after?
9. **Discord details:** one forum channel per board with a post per slot, as proposed? Who may press Go (leads only, or any member within a per-round limit)? Type out voice messages, or text only?
10. **The `x-posts` branch:** merge it first, so working groups extend the same Discord app?

---

## Part 7. A prompt for a second opinion (Claude chat)

> Read the proposal below for "working groups" on snowmoon.party, a private studio where a small team iterates on storyboards and foundational designs with an AI agent. Critique it as a product designer and as an engineer: what is missing from the loop, what will be confusing on a phone, what would you cut from phase 1, what are the privacy and cost risks, and which of the open questions matter most. Keep the site's principles (part 4) as fixed constraints.
