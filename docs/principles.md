# Principles

Eight principles this edition holds itself to. Each one is **our inference from
public writing**, mostly the author's. None is a statement by the author about
this project, and none implies the author endorses it. The project is
independent and not affiliated with him.

For each: the statement, the source it is inferred from, what it means in this
app, and how it is checked. Automated checks run with
`npm run check:principles` (`scripts/check-principles.ts`); every check is
proven to fail on a planted violation each time it runs. Review questions are
for a person to answer when the matching code or content changes.

The code that runs the site is private (owner, 2026-12-21), and so are these
checks and most of the other files named below. The public repository
(<https://github.com/We-Are-Lum/snowmoon>) holds what `README.md` there lists.

Status is as of Oct 5, 2026, after the owner's rulings on the first audit
(the seven decisions and the rulings that followed).

---

## 1. Every published generated asset has a public recipe, including its exact prompt. People know their words will be public before they write them.

**Source.** The book's index page: anyone adapting it is "required to
open-source the pipeline (AI prompts, scripts, task-specific harness, etc)".
<https://vitalik.eth.limo/snowmoon/>. *Inference, not endorsement.*

**In this app.** Every image, audio file and saved card that a model or script
produced has a recipe: model and revision, the exact prompt or text
sent, seed and settings, and the sha256 of the output. Recipes live in
`content/snowmoon/recipes/`, beside each scene in `adaptations/` and
`scenes-out/`, and in `studio.recipes`. A prompt file that a published recipe
names is in `docs/prompts/` or `config/prompts/` in the public repository; the
other prompt files are private (owner, 2026-12-21).

**Checked by.**
- `P1a`: every published image's render hash is in a committed image recipe,
  and every lettered image has a matching record in `lettering.json`. A chapter picture an admin redid and kept
  (owner, 2026-11-18; DRAFT, branch chapter-pictures-admin) has its recipe in the database instead: on the live
  database, its file's sha256, its record's and its recipe's agree, and the recipe holds its exact prompt.
- `P1b`: every published narration file (each block and each chapter) matches
  its committed narration recipe.
- `P1c`: in the database, every version of a published element has a recipe; a style or character sheet keeps one inside its body for each of its pictures instead, and passes only when it has pictures and every one names its prompt and model (owner, 2026-10-14)
  (reads the live database when `STUDIO_DATABASE_URL` is set).
  One narrow exception (owner, 2026-11-10, after three styles were published on 2026-11-09 with no pictures; element_versions
  is append-only, so those versions can't gain pictures): a published **style** version with no pictures at all passes only
  when a later published version of the same style element has samples, every one with its recipe, and a style that has
  such a version must have samples with recipes in its latest published version (the exception never excuses the
  latest). A style with no empty version is judged by the rule above alone, so an older style whose pictures are views,
  not samples, still passes. A version with pictures whose recipe is missing always fails; sheets are unchanged. Rule: `scripts/lib/p1c.ts`; tested both ways in
  `scripts/test-publish-style.ts` (S7).
- `P1d`: a signed-out visitor reaches the exact prompt of every published
  image and narration: the chapter page links the recipe (and the lettering
  record for lettered images), and the file at that link, fetched anonymously
  from the public repository, holds the prompt or spoken text for that very
  output. A chapter picture an admin redid and kept is marked on the page (`data-replaced`) and links its recipe on the
  site (`/api/chapter-pictures/<version>`, answered for kept versions only, signed out); that recipe must name the
  prompt, the model and its maker (open or closed), the style, the note and the admin who kept it, with the time
  (DRAFT, 2026-11-18).
- `P1e`: through the public database API, with only the public key, the
  spoken text of the house narration is readable.
- `P1f`: every text box whose contents may be published is a
  `PublishedTextField`, which shows the publication line under it. The boxes
  that are never published say so instead: the assistant's question
  (`PrivateTextField`), a report's note (`PrivateNoteField`) and the search of
  the book's text on "Make an image" (`SearchField`, 2026-10-10: searched on
  the reader's device over the text served whole by `/api/book/text`; the
  query is never sent anywhere, kept or published, and the page may fetch
  only that text).
- `P1h` (raw voice takes; reread by Nate 2026-11-21, replacing the Modal proof of 2026-10-23): the
  ElevenLabs conversion route keeps no recording. A static read of the route and its ElevenLabs client finds the
  request body passed only to ElevenLabs' speech-to-speech call and to sha256, and no database write, storage put, file
  write, log or error report that can hold it. A local run against a stub ElevenLabs (no spending) leaves no new file
  under the temp root, the working folder or HOME, no database row, and no log line or reply holding the take, its
  base64 or hex, including when the call fails, times out or is cancelled; the route then asks the stub to delete the
  history item; transcription receives the converted audio, never the take. Planted violations (a log of the body, a
  storage put, a transcription of the take, a skipped history delete) are each caught. Not covered: what ElevenLabs
  keeps on its side (`docs/proposals/ephelion-voice.md`). The Modal proof (`check:modal-vc`) still runs on its own.
  And (Nate, 2026-11-21: "confirm whether transcription requests leave a history item … If they do, delete those too";
  this sentence reread by him the same day): ElevenLabs keeps each transcript by its id (not in history), so the flow
  deletes it with the same retries, and a planted skipped transcript delete is caught too.
- `P2u` (reread by Nate 2026-11-23, as drafted): a storyboard picture the guide drafted keeps the person's request word for word, the
  guide's model, its draft and the prompt as sent, each reference with who chose it and why, and every edit; a planted
  recipe without the request must fail (`scripts/check-principles.ts`, `test:voice` section GU).
- `P1i` (reread by Nate 2026-11-21; v3 reread 2026-11-22; v4 reread 2026-11-24): the own-voice consent shown is `own-voice-v4`, and only by the voice pages and routes,
  only while `P1h` passes; `own-voice-v1` is used by nothing under `src/`; v2 stays on file, retired.
- `npm run test:db`: after 0005, a recipe is public only if it made a
  published element version or a segment of a narration that is not hidden;
  drafts, hidden work and abandoned attempts stay private.
- Review: does any new output path publish a file without writing its recipe
  first? Does any new way of storing a person's own words skip the consent
  screen or the preview?

**Prompts of published work are public; drafts are not.** Only prompts for
published elements are public. The prompts of people's drafts and abandoned
attempts in the app stay private. A proposal for the render queue is public:
submitting one is publishing it, so it goes through the consent screen and the
preview. (Owner decisions, Oct 5, 2026.)

From 21 December 2026 the project publishes recipes for its published work, and
many of the prompts and scripts behind them. Working group drafts and rejected versions stay private.
The rejected attempts that were already in the public repository on that day
stay there. The code that runs the site is private, including the code that
builds a prompt from someone's words; <https://snowmoon.party/about/prompts>
says what it does. (Owner decisions, Dec 21, 2026. They replace "The
maintainer's own pipeline, including rejected attempts, stays fully public in
the repository", Oct 5, 2026.)

**Recorded exception: raw voice takes (owner, 2026-10-13).** When a person
performs lines that are converted into a character's voice, their raw takes
are never published. The reason is privacy: a raw recording of a person's
voice is enough to clone it. The converted line is the published source of
that line, and its recipe gives the model and revision, the settings, the
character's reference clip and the sha256 of the raw take, but not the take.
**The rule (reread by Nate 2026-11-21, branch `ephelion-voice`; drafted by the coding agent, Claude, a
closed model by Anthropic, from Nate's words, adjusted to what ElevenLabs' own pages say: `docs/proposals/ephelion-voice.md`):**
"Raw recordings are never published or kept by the site. A performer's recording may be sent to ElevenLabs, only if
they agree for that recording, to convert it into a character's voice. ElevenLabs may keep it under its own privacy
policy, in the United States, and the performer is told so before recording. The site asks ElevenLabs to delete each
conversion from its history right after, and only the converted audio, never the recording, is sent to be transcribed."
In practice: the take stays on the performer's device, in the browser's storage, until they remove it or record again, and
leaves it only when they press Convert; the site's server passes it to ElevenLabs without writing it to the database,
storage, disk or a log, keeps only its sha256, and keeps the converted speech as the performer's private draft (owner,
2026-11-22, reread). This replaces
the earlier rule (owner, 2026-10-22: "Raw recordings are never published and never sent to any service that processes
them; they stay on my devices and my own encrypted storage") and its temporary Modal exception (owner, 2026-10-22).
The Modal conversion code (`modal/chatterbox_vc.py`) stays in the private workshop and its proof (`check:modal-vc`) still
runs, but no page uses it. Training: Nate turned off the account's "Improve the models for everyone" (2026-11-21), so
the consent's line that ElevenLabs doesn't train on them stands without brackets.
The performer agrees to `own-voice-v4` (`config/consent-own-voice.json`; reread 2026-11-24) first, for each recording sent. Every
performer gets the same terms. Anyone can still re-run the conversion with
their own voice or another reference clip; they cannot reproduce the exact
converted line from the recipe alone, which is why the converted line itself
is published.

**People know their words will be public.** Before a person's first
contribution that stores their own words (a prompt or a line), a blocking
screen says: "Public, permanent, GPL-3.0, shown with your Farcaster name."
Their agreement is recorded in `studio.contributor_consents` (kind
`own_words`) with who, when, and the sha256 of the exact wording
(`config/consent.json`). The same line appears under every text box whose
contents will be published, and a preview is shown before publishing
(`src/components/publish-words.tsx`). Hiding and erasure follow
`docs/removal.md` (approved as policy); "Hide this" is built with the first
form that stores a person's words, and only then does the consent wording
promise it.

**Status.** `P1d` fails on production until this change is deployed: the
narration had no recipe link on the page, and lettered images did not link
their lettering record. Every prompt itself was in the public
repository at the time. Found while testing 0004: under 0001's recipe policy, a draft's
prompt was public, because the policy checked for versions as the public
role, which cannot see draft versions; 0005 replaced it (applied Oct 5,
2026). No screen stores a
person's own words yet, so the consent screen and the preview are built but
not yet used.

Every committed recipe now records `assist`: which inputs a
model drafted (see 3). The 4,237 narration recipes already in
`studio.recipes` predate `assist`, and that table is append-only, so 0005 adds
an append-only side table, `studio.recipe_assist`, public exactly when its
recipe is; `scripts/backfill-recipe-assist.ts` copied each record from the
committed recipe file (all 4,237, written Oct 5, 2026). New rows carry `assist`
directly.

## 2. AI use is declared on every element. The book's text is never altered, and nothing generated is presented as the author's. The words of a piece are the author's or a signed-in person's.

> The words of a piece (narration, dialogue, and any description spoken or
> shown as part of it) are the author's or a signed-in person's.
> Model-drafted working notes and accessibility text may be shown only when
> labelled as model-drafted, and never inside the piece itself.
> *(Owner's wording, Oct 5, 2026.)*

**Source.** The book's own "AI usage declaration": "All words were written
directly by me", with AI assistance listed separately.
<https://vitalik.eth.limo/snowmoon/>. *Inference, not endorsement.*

**In this app.** Wherever a generated image, voice or text appears, it says so
there, not only on an About page. The book's text is shown exactly as fetched.
Generated material never sits where a reader could take it for the author's
words.

Models build structure and images; people write every published word. In an
adaptation script (`docs/adaptation-format.md`), a model may draft the
structure (who, wants, cost, context, image descriptions) and collect verbatim
candidate lines from the book; narration and dialogue stay empty until a
person writes them, and each line records its author: `book c<ch>-b<idx>` or
`by FID <n> on <date>`. An adaptation page shows the piece first (book lines,
people's lines, images) and puts the structure under a collapsed "How this was
built", labelled model-drafted. Image alt text is model-drafted accessibility
text and begins "AI-generated image:".

**Prompts in scenes (owner, 2026-10-13).** Voice descriptions, the sound line
for each place, and style texts are the owner's words; until the owner sends
them they are marked placeholders, and nothing is published with one.
Per-shot and per-cue prompts (image, motion, sound effect) may be drafted by a
model, and each recipe labels them model-drafted in `assist`, as image
prompts are. **DRAFT, for the owner (replaces "Published scene assets use
open-weight models only"):** Published scene assets may use closed models when
every recipe and label names the model, its maker, the date and that it is
closed (owner, 2026-10-18).

**Invented speeches (owner, 2026-11-22; reread by the owner 2026-11-22, with two changes).** A storyboard's spoken words
are either the book's, word for word at their block, or a speech written by people for this edition, placed word for word
from its source document at a recorded version. An invented speech is labelled "Invented, not from the book" everywhere
it is named, its writers are credited, and no agent or model on this site writes or edits its words. If AI helped write
a version, its credit says so; each version records that, set by Nate. A recording is checked against, and tied to, the
exact version it was made from. (The three speeches of 2026-11-22: `config/voice-speeches.json`, from the Google Doc
"Lord Ephelion: three speeches v2 (DRAFT)", each version's `aiHelp` set by Nate; checked by `test:voice`, section I.)

**Improvising (owner, 2026-11-24; reread by Nate 2026-11-24; branch `voice-improv`).** A performer may improvise around a
speech's theme. Their spoken words are their own, transcribed from their take and credited to them; they may correct the
transcript, and no agent or model writes or edits it. (`src/lib/voice/spoken.ts`, `src/lib/voice/correct-words.ts`;
checked by `test:voice`, section IM, and `check:principles` P2v, with a planted fault.)

**Storyboard pictures (owner, 2026-11-22; reread by the owner 2026-11-22).** Storyboard pictures: the person asks the
guide in their own words; the guide may write each picture's prompt and choose its reference pictures, never the
speech's words. The recipe keeps the person's request, the guide's model, the prompt it wrote, the references it chose,
and every edit. (Proposal: `docs/proposals/storyboard-scene.md`, v3, the guided dialogue; not built yet.)

**Recorded exception.** The house narration keeps 148 model-drafted spoken
descriptions of screens, figures and lyric cards. Each is preceded by a tone
and shown in Listen with the label "AI description ⓘ", which opens the details
(owner ruling, 2026-10-09).
They are listed in `content/snowmoon/read-aloud/exceptions.json`. The list
may only shrink: an entry is removed when a person rewrites that description
in 25 words or fewer and records `written_by { fid, date }`.

**Checked by.**
- `P2a`: every text block's sha256 is the hash of its content (the committed
  text is unaltered). `npm run check:ingest` additionally re-parses the fetched
  source and must reproduce the committed text byte for byte.
- `P2b`: on chapter pages, every seeded image's caption says "AI-generated";
  the player says the narration is synthetic; quote cards with an image label
  it as AI-generated. The glossary's "Hear it" clip (`/glossary/autobus` as
  served) carries the same voice label ("AI voice · by Snowmoon Party"), and its
  recipe sheet is checked like the chapter's. Pictures carry a short "AI ⓘ" label, the
  declaration on hover and in its accessible name (owner, 2026-10-15); on a chapter page, where
  pictures sit beside the book's text, "not by the author" is also shown, once, beside the first
  picture (owner, 2026-10-15). Away from the book's text it is not in sight: the share cards say
  "AI-generated · by {name}", and link previews, the challenge pages' words, alt texts, captions
  and the About page say "AI-generated" without it. The AI label's hidden declaration and the
  recipe sheet's "Who made it" still say "not by the author" (owner, 2026-11-12). The
  first-visit intro's images (its recipe and record cards) carry the same image label (owner, 2026-10-10). The home page's "Just made"
  (`src/components/home-feed.tsx`) shows each reader's image with the same
  label, or its empty state.
- `P2c`: every narration and dialogue line in an adaptation script carries a
  human author tag. `npm run check:adaptations` also checks every book line
  verbatim against its block and narration at 25 words or fewer per beat.
- `P2d`: every spoken description is either written by a person (with FID and
  date, 25 words or fewer) or on the exception list, and the list has not
  grown past 148.
- `P2e`: every quote in the glossary (`content/snowmoon/glossary.json`), both the
  explanations and each word's "First appears" sentence, is a sentence of the book,
  verbatim in its block (speaker-colour span tags removed), at a block id that exists;
  the first sentence is in the word's first block and names the word; terms carry no
  definition field. Nothing on a glossary
  page defines a word except those quotes. `npm run test:glossary` also rebuilds
  the file from its sources and must match it byte for byte.
- `P2i`: every "moment from the book" on the home page (`HOME_MOMENTS` in
  `src/lib/home.ts`) is one or more whole sentences of a paragraph or quote
  block, verbatim (speaker-colour span tags removed, no quote marks added or
  changed), at a block id that exists (`check:ui` follows "Read from here" and
  checks it lands on that block). The proof changes one word and adds Design's screen block c1-b18
  as if it were a sentence.
- `P2m` (branch challenge-moments, owner 2026-11-05, answer 2): the six character cards on /challenge
  (`src/lib/challenge/cards.ts`: one line, about three facts, a fuller description, "Where they appear") and the
  moments' titles and scene lines (`src/lib/challenge/moments.ts`) are drafted by the coding agent and go to the
  owner in one pass; /challenge may not go public (`CHALLENGE.public`) until he approves them
  (`CHALLENGE.cardsApproved`, `CHALLENGE.sceneLinesApproved`), and until then every card carries the "Draft wording"
  mark. Approved, with three changes (owner, 2026-11-06). The cards' and moments' quotes are the book's, word for word at their blocks (checked by `P8i`, `P9g` until 2026-11-17); the one line
  and the description are marked "This edition's summary"; every picture's ⓘ says "Look invented by this edition: the
  book doesn't describe it." The scene line is a prompt, not story words: each recipe labels it model-drafted in
  `assist`. The proof turns /challenge public with the cards unapproved.
- `P2g`: on every chapter page as served, each screen redrawn from a template
  (`data-source="template"`) carries one ⓘ label named "Redrawn": the ⓘ shown,
  the word and the declaration served with it as its accessible name, and a
  dialog with the details; screens drawn as in the book carry no marker. Owner
  ruling, 2026-10-10: "Icon only for all short labels", replacing that of
  2026-10-09 ("a short visible word, with ⓘ … An icon alone doesn't count");
  no word shows beside the ⓘ. The proof blanks the word.
- `P2h`: Listen shows the ⓘ named "AI description" while a model-drafted
  description plays; the label renders with the ⓘ, and its word and declaration
  ("not the author's words") as its accessible name. The proof blanks the word.
- Review: is anything generated (a caption, a summary, a spoken description of
  a screen) placed where it could be taken for the book's words?

**Status.** Pass, with the recorded exception above. Image captions say
"AI-generated image, a starting point"; image quote cards credit "IMAGE:
AI-GENERATED"; the player shows "AI-generated image" on its image.

## 3. The model allowlist records each model's license and whether its weights are open. Open-weight models are preferred. Report any closed model in use.

**Source.** The book's AI usage declaration names its tools, Kimi K3 and Qwen
3.8 Flash Next, both published as open weights by their makers
(<https://huggingface.co/moonshotai/Kimi-K3>,
<https://huggingface.co/Qwen/Qwen3.8-Flash-Next>);
<https://vitalik.eth.limo/snowmoon/>. Also "My techno-optimism", where the
author's fund "insisted that projects it funds must be open source"
(<https://vitalik.eth.limo/general/2023/11/27/techno_optimism.html>).
*Inference, not endorsement.* Note the limit: in "AI as the engine, humans as
the steering wheel" he treats "open models, closed models … all fair game" in
an open market
(<https://vitalik.eth.limo/general/2025/02/28/aihumans.html>). "Preferred" is
our choice, not his rule.

**In this app.** `config/models.json` lists every model allowed to make
published output, with its quoted license line and `open_weights`. A model
used anywhere in the pipeline is reported here if its weights are closed.

Hosted open-weight models may be listed too (`runs_on: hosted`): for a hosted render the recipe's model record is the endpoint, the date and the host's request id, because the host does not expose a weights revision. Local models stay preferred when they can do the job. (Owner decision, Oct 5, 2026: Z-Image Turbo and ERNIE-Image Turbo, Apache-2.0, on fal.ai.)

**Checked by.**
- `P3a`: every allowlisted model has `license_line` and a boolean
  `open_weights`.
- `P3b`: every model named in a recipe is on the allowlist, and every hosted
  endpoint used in an adaptation's recipe belongs to an allowlisted model;
  closed ones are printed as a note.
- Review: was any closed model used to make or shape published content, and is
  that reported below?

- `P3c`: every committed recipe file has an `assist` field: the drafting
  model and what it drafted, or null.
- `P3d`: on the live database, every recipe of the house narration (chapter 1
  sampled) has `assist` in the column or in `studio.recipe_assist`.
- `P3e` also checks (owner 2026-11-18; reread by the owner 2026-11-20) the admins' chapter pictures: in every kind of place
  (OpenAI's countries and others, an embargoed region, no country; closed models on and off), the Model row starts on
  GPT Image 2.5 Sunburst exactly where it is offered and on FLUX everywhere else, and FLUX is always offered. Planted:
  GPT where OpenAI doesn't serve, and Gemini where GPT is offered; each must fail. No other P3 check is loosened.
- `P3e` (branch remix-model-choice, 2026-11-04, DRAFT): the default is open. The remix form's model choice
  (`IMAGES.designs.modelChoice`, `src/lib/images/sheet-models.ts`) lists the site's open models first, as the default,
  with the switch on or off; every closed choice names its maker; every model a choice calls is on `config/models.json`
  with the same open or closed record.
  The challenge's Model row (branch challenge-models, 2026-11-08, DRAFT; `CHALLENGE.modelChoice`,
  `src/lib/challenge/models.ts`) is held to the same rule: FLUX.2 [klein] 4B edit first, then the closed models, each
  naming its maker ("a closed model by …"), with its maker's retention words, and each gateway call pinned to one
  provider (Gemini: `vertex` only); with the switch off, only FLUX. (Qwen-Image-Edit was dropped, owner, 2026-11-09.)
  FLUX is the default, with the one exception below; `P3e` checks every kind of visitor (signed in or out, a wallet
  account, countries in and out of OpenAI's regions and none, pictures left, closed models on or off, before and
  after the close) and fails on any closed default wider than the exception, or any other closed model as a default.

**Recorded exception (owner, 2026-11-09, the challenge only; ends when entries close, 29 Nov 2026 23:59 PT).** During
the remix challenge the Model row starts on GPT Image 2.5 Sunburst (a closed model by OpenAI) for someone who can use
it: signed in with Farcaster, Lens or Bluesky (not a wallet account), where OpenAI serves (its supported countries,
without the embargoed ones; not when the country header is missing), with closed models on and enough of today's
pictures left for one. FLUX stays first in the row and one tap away, and is the default for everyone else. The
OpenAI line shows under the row whenever GPT is selected, the default included, and the notice and 18+ box are asked
before the first closed picture on a device. At `CHALLENGE.dates.closes` the default goes back to FLUX for everyone
by itself (`challengeDefaultModel`, tied to the date; tested on both sides). Open-weight models stay preferred: this
is the owner's choice for the challenge's pictures, reported here.

**Admins' chapter pictures (owner, 2026-11-18; DRAFT, branch chapter-pictures-admin; its default, FLUX first, is
replaced by the paragraph below, reread 2026-11-20).** When an admin redoes one of
the edition's chapter pictures, the Model row offers the challenge's models (`challengeModelsFor`: FLUX.2 [klein] 4B
edit first and the default; GPT Image 2.5 Sunburst by OpenAI and Gemini 3.1 Flash Image by Google only where their
makers serve, after the maker's notice and the 18+ box, as for the challenge). Admins only: everyone else sees no
change. Every redo's recipe and the chapter's caption name the model and its maker, and say closed. The owner has
decided to retire "open model first"; until that change is on main, this section stands, and these pictures are
reported here.

**"Open model first" dropped for the admins' chapter pictures (owner, 2026-11-18, "GPT Image 2.5 Sunburst is the
default for admins, with FLUX and Gemini still offered"; reread by the owner 2026-11-20, PR #196).** When an admin redoes, changes or adds one of the edition's chapter pictures (on
/you/illustrations, or in the chapter reader), the Model row starts on GPT Image 2.5 Sunburst (a closed model by OpenAI)
where OpenAI serves the admin, and on FLUX.2 [klein] 4B edit elsewhere. FLUX and Gemini 3.1 Flash Image stay offered;
the maker's notice and the 18+ box are still asked; every recipe and caption still names the model and its maker and
says closed. The rest of this principle (the allowlist, its records, reporting every closed model) is unchanged, and so
are the remix form's and the challenge's defaults. `P3e` checks it (`src/lib/chapter-pictures/default-model.ts`).

**Status.** Pass. Both generation models record `open_weights: true`, their
license and their weights. The closed drafting model is listed under
`drafting` in `config/models.json`.

**Closed models in use, reported.** The coding agent that built this repo and
its helper agents run on a closed model (Claude, by Anthropic). Besides code,
they drafted published text and inputs: the spoken descriptions of screens and
figures, the pronunciation word lists, the character and location profiles,
and the image prompts (their instructions are in
`docs/prompts/008a-agent-prompts.md`). No closed model generated any image or
audio, except the one below.

**DRAFT, for the owner:** GPT Image 2.5 Sunburst (OpenAI), a closed model
(`config/models.json` `gpt-image-2.5-sunburst`, `open_weights: false`), drew
every model-drawn picture of Fifteen Days version 2, the GPT cut, on
2026-10-18, through the Vercel AI Gateway (owner, 2026-10-18: "Chat gpt
version is so much better. Let's go with that one and change the site to allow
closed models"). Inputs open, model closed: its prompts, the pictures sent and
every call's recipe are committed (`adaptations/fifteen-days/versions/2.json`);
its weights are not published. The version's AI label names it. Version 1, the
open-weight cut, stays at its own fixed link. `P3b` prints it as a note.

## 4. No model output is published without a signed-in person's action.

**Source.** "AI as the engine, humans as the steering wheel"
(<https://vitalik.eth.limo/general/2025/02/28/aihumans.html>).
*Inference, not endorsement.*

**In this app.** A person signed in with Farcaster takes the action that
publishes anything a model made. Server routes that write require a verified
Quick Auth FID. Anything published outside the app records whose action
published it.

**Allowed, recorded path: a signed-in wallet (owner, 2026-10-13).** Readers'
images may also be made and published by a person signed in with a wallet
(Sign-In with Ethereum, checked by our server; `src/lib/wallet/session.ts`).
Only the image routes and consent take a wallet sign-in (`getPerson`); every
other route still requires a Farcaster FID. In the image tables a wallet
account's person number is minus its account number, so it never reads as a
FID; its byline is its address, shortened. Wallet accounts don't get the free
daily allowance or the Neynar check: they pay in advance for each image.

**Allowed, recorded path: the maintainer via script.** Seeded images and
narration may be published by the maintainer (FID 6786) running a publish
script. The published index then records `published_by` with the FID, role
`maintainer`, the action, the script, the date, and an evidence file in the
repo (the prompt log of the request that asked for it).

**Checked by.**
- `P4a`: every API route that writes (POST, PUT, PATCH, DELETE) calls `getFid`
  (or `getPerson` / `getWallet` where a wallet sign-in is taken) and refuses
  without it (401), or hands the request to a shared wrapper that
  does (listed in the check; today only Minpentai Play's `play()`, read each run). `npm run check:shipped` also confirms on the
  live site that save and like refuse anonymous requests.
- `P4b`: the published image index and every narration index record
  `published_by` with an FID and the action; for the maintainer path, also
  the script, the date, and an evidence file that exists. On the live database (DRAFT, 2026-11-18): every keep or
  restore of a chapter picture names an admin (FID in `ADMINS`) and its time, and every picture it shows was made by an
  admin.
- Review: does any script or job publish model output without a recorded human
  action?

**Status.** Pass. The image and narration indexes record the maintainer path,
dated Oct 5, 2026, with `docs/prompts/008-narration-and-images.md` as
evidence. Saved cards need a signed-in FID.

## 5. Nothing is marked canon, official, or featured. An admin's pick is labelled as a pick, and every reader can switch away from it.

**Source.** "AI as the engine, humans as the steering wheel": the mechanism
"avoids enshrining any single model … instead, you get an open market of many
different participants"
(<https://vitalik.eth.limo/general/2025/02/28/aihumans.html>).
*Inference, not endorsement.* Brief rule 3 ("Nothing is official") is the
project's own rule from the same idea.

**In this app.** (Owner, reread 2026-10-29, the next-version plan: "option (a)", with the switch.) Admins (FIDs in
`ADMINS`: the owner and @garance) can hide content, and can pick one image per moment or glossary item to show
first. A pick is always shown as "Picked by @handle", never as canon, official or featured. Every place that shows a
pick also shows the switch "Picked by @handle · Most liked · Newest · Liked by me" ("Liked by me": the reader's own
likes, which only they see); the reader's choice is remembered on their device, and the admin's pick is only the
starting view. Where no one has picked, the starting view is "Most liked", then "Newest". Seeded material is still a
"starting point". Moderators (FIDs in `MODERATOR_FIDS`) who are not admins can hide and nothing else. Picks never
order the feed, search, anyone's own pages, the agent tools or the read API.

**Unhiding (reread by Nate 2026-11-23; branch voice-moderation).** "A moderator may unhide what was hidden; it puts back
exactly what its maker published, and never publishes anything else." In practice: in the one moderator queue
(/moderate), a hidden published storyboard can be unhidden; its own files come back, byte for byte, from their private
copies, and its page is as its maker published it (`src/lib/voice/moderation.ts`, `unhideStoryboard`; checked by
`P5b` and `test:voice` section M).

**Ruling: the edition's own chapter pictures (owner, 2026-11-18; reread by the owner 2026-11-19;
branch chapter-pictures-admin; widened by the ruling below, reread 2026-11-20).** "An admin may replace a picture in the site's own edition of a chapter. The change is
public at once, shows who made it and when, and can be undone. This covers only the edition's own pictures, never the
order or prominence of people's published work." In practice (DRAFT, coding agent): on /you/illustrations an admin
redoes one of the edition's chapter pictures (a private draft) and keeps it; the chapter then shows it with "Redone by
@handle · date" and the model with its maker, and its recipe names the admin, the model, the style and the note. Every
earlier picture, the committed file included, stays stored and can be shown again in one step
(`0042_chapter_picture_versions.sql`: new rows only, nothing updated or deleted).

**Ruling, wider wording (owner, 2026-11-19; reread by the owner 2026-11-20, PR #196).** "An admin
may add or replace a picture in the site's own edition of a chapter. The change is public at once, shows who made it and
when, and can be undone. This covers only the edition's own pictures, never the order or prominence of people's
published work." In practice: in the chapter reader an admin can also add a picture at a passage
(a private draft until kept); the chapter then shows it after its block with "Added by @handle · date" and the model
with its maker, and its recipe names the admin, the model, the style, the note and any characters' sheet pictures sent.
Undo is "take it off the chapter": the picture stays stored and can be shown again
(`0043_chapter_picture_additions.sql`: where each added picture sits; new rows only).
Where a kept added picture also shows (owner's request, 2026-11-21; drafted by the coding agent, branch added-everywhere;
reread by the owner 2026-11-21): a quote card that names it (the share page, the card image, saved cards), and the card sheet
starts with it for a passage that includes its block; a character's sheet when that character's sheet picture was sent
with it, and a place's sheet when its passage sits in a scene of that place; References' cards for those sheets' terms;
and the pick switch, at its block and for those terms. Never the introduction (its cards are fixed edition pictures).
A hide still wins everywhere, and with no database none shows (`npm run test:added-everywhere`).

**Checked by.**
- `P5a`: no migration adds a canon/official/featured/pinned field, and no UI
  string uses those words except to deny them. (The pick table is named for what it is, a pick.)
- `P5b`: code that checks `MODERATOR_FIDS` or `ADMINS` does not publish, order or sort, with one exception:
  admin code may write `studio.admin_picks`, and nothing else; and, from /admin/bounty only, its private review tables (studio.review_labels, studio.review_notes, studio.review_log), which no public page, feed or tool reads; and (owner, 2026-11-27) an admin can give back a person's free Ephelion picture (studio.reset_free_scene, from /admin/activity), which is logged (studio.ephelion_scene_resets) and never publishes or sorts anything. **Exception for admin-only pages (owner, 2026-11-05;
  approved by the owner 2026-11-05, coordinator-reviewed, with the narrowed "publishes" test below):** "P5 is about public steering." A page or route that only admins can open, gated by the
  existing admin check and answering 404 to everyone else (`if (!isAdmin(…)) return …404…` in the same file), may
  sort by time or by counts, because no one else sees what it sorts. It still may not publish. A public page that
  checks `isAdmin` and sorts still fails (the planted fault: a public page sorting by likes). The rule is in
  `scripts/lib/p5b.ts`; `npm run test:admin-activity` proves each of its faults. Only files under `src/lib/review/` may write the review tables (planted fault: a route writing `studio.review_labels`; `npm run test:bounty-review`). A read that filters on
  `status = 'published'` is not publishing; a status set in SQL, given in a row, or assigned in code is.
- `P5j` (the ruling above, reread by the owner 2026-11-19): admin publishing code touches only the edition's chapter
  pictures. Any file that writes a chapter-picture table (`studio.chapter_picture_versions`, `_decisions`, `_looks`,
  and `_additions`) must be `src/lib/chapter-pictures/admin.ts`, hold
  the admin check itself, write no other table, and only insert (never update or delete). Planted faults: that file also
  writing `studio.elements`, writing without the admin check, updating a decision in place, a second file writing the
  decisions; and for the additions, a second file writing them and an addition moved in place; each must fail
  (`scripts/lib/p5b.ts`, `npm run test:chapter-pictures`, `npm run test:chapter-additions`).
- `P5c`: a hidden image's file leaves the public bucket.
- `P5k` (branch voice-moderation, 2026-11-23): a hidden published storyboard's page shows only the notice ("This
  storyboard was hidden by a moderator."), names none of its files, and none of its files is still public; a planted
  public file must fail. Hiding is reversible (the unhiding line above); every step is logged, and the log stays when
  the storyboard is removed.
- `P5d`: every component that shows a pick shows its label ("Picked by @…") and the switch with "Most liked",
  "Newest" and "Liked by me"; the switch keeps the reader's choice on their device (localStorage) and never sends it.
- `P5e`: nothing outside the pick code reads `studio.admin_picks` (the feed, search, profiles, the agent tools and
  the read API stay unpicked).
- `P5f`: a seeded image an admin hid is gone everywhere it shows (the chapter and its player, References and the
  sheets, the introduction on home and About, quote cards and their share images): every file that reads seeded images
  passes them through the hide (owner, 2026-10-30).
- `P5g` (branch remix-challenge, 2026-10-31, pending the owner's yes): the remix challenge's entries, sheets to start
  from and "Posted on" are in time order only: every `.sort()` in its code is `newestFirst`, and no SQL order reads
  likes, built-on counts, scores, costs or payments. One narrow exception (owner, 2026-11-04; branch
  challenge-three-bases): "Bases to start from" may follow the bases' fixed style order (`CHALLENGE.baseStyles`), by
  `.sort(baseStyleOrder)` inside `startingSheets` only; entries and every other challenge list stay time order. Its
  planted violation is an entries list ordered by style, which must fail (scripts/lib/p5g.ts). A second narrow
  exception (owner, 2026-11-04; branch challenge-landing): /challenge's random selection, a fresh, unweighted shuffle on
  each visit, drawn from all published remixes of the six characters; no weighting, no counts, no featuring.
  Randomness in the challenge's code lives only in `shuffleFresh` (src/lib/challenge/shuffle.ts), which takes a list of
  an unconstrained type and reads nothing about an item, called only by the random selection, on the whole list. It
  runs in the browser on each visit, from the full list the cached page carries. Its planted violation is a weighted
  shuffle, which must fail. The same shuffle orders a character's several bases (owner, 2026-11-04: Deluin's and
  Gladias' three, their current default look and two recasts, in a fresh random order on each visit so none reads as
  the default), in `src/components/challenge-bases.tsx` only, on the character's whole list (`shuffleFresh(bases)`);
  shuffling only some of them, or putting them in a fixed order, must fail.
  Since the hub's cards (owner, 2026-11-05; branch challenge-moments) the random block is gone (answer 9) and the same
  shuffle orders, on each card only, its bases and a random three of its character's published remixes per visit,
  expandable (answer 8: `shuffleFresh(c.bases)` and `shuffleFresh(c.remixes)` in `src/components/challenge-card.tsx`,
  on the card's whole lists); shuffling only some of them must fail.
  **A fourth narrow exception (owner, 2026-11-05, answer 3; approved):** the curated moments
  (`src/lib/challenge/moments.ts`, all fifteen at launch, answer 4) are the owner's pick, labelled "Moments picked by
  @naaate" wherever they are listed, never "official" or "best"; they stay in the book's fixed order (chapter, then
  block), which is the book's, not a ranking, and nothing sorts them; "Surprise me" draws from that list only,
  unweighted, a fresh uniform draw each time from all fifteen but the one already chosen
  (`shuffleFresh(MOMENTS.filter((m) => m.id !== moment))` in `src/components/challenge-make.tsx` only), never weighted
  by popularity, use, spoiler depth or anything else. Its planted violations: a draw from outside the list, a weighted
  draw and a list out of book order, each of which must fail (`scripts/lib/p5g.ts`; `npm run test:challenge`).
  **The simpler challenge (owner, 2026-11-08; branch challenge-simple):** /challenge is a plain list (each character's
  name, one line and bases) and a character's page lists every published remix of it newest first, so on both only a
  character's bases are shuffled (`shuffleFresh(c.bases)` in `src/components/challenge-card.tsx`); shuffling the
  remixes again must fail. The owner's first remixes are no longer shown apart under "First remixes by @naaate": they sit
  among the character's remixes, newest first, and are still never entries. With the moments off nothing draws "Surprise me". **A fifth narrow exception (owner,
  2026-11-08; approved by the owner the same day):** the remix screen's Style row has "Random": the server draws one of the site's published styles,
  uniformly, when the picture is made (`drawStyle`, `shuffleFresh(published)[0]` in `src/lib/challenge/make.ts` only,
  on the whole list), and the recipe records both "Random" and the style drawn. Its planted violations, a draw from
  only some of the styles and a draw weighted toward one, must fail. The same exception covers the settings pool
  (owner, 2026-11-09): for a closed model's picture the server draws one of four settings evenly, at make time
  (`drawSetting`, `shuffleFresh(CHALLENGE_SETTINGS, random)[0]` in `src/lib/challenge/settings.ts` only, on the whole
  pool), and the recipe records the setting drawn (scripts/test-settings.ts T5).
  A third narrow exception (owner, 2026-11-04; branch challenge-landing; **pending the owner's yes**): below each
  character's bases, under the heading "First remixes by @naaate", /challenge shows the owner's first remixes of it
  (`CHALLENGE.firstRemixes`, at most two), in the order the owner sets in the config. Chosen by the owner, never by a
  count, a like or a payment; no sort reads them. They are not entries: no Entry badge, no count, never in an entry
  list. Empty slots until they exist.
- `P5h` (branch characters-by-mentions, 2026-11-04, the owner's decision: "list characters by how often they're named
  in the book, most first, everywhere characters are listed"): character lists take one order, from the book's text
  only: `content/snowmoon/characters-by-mentions.json` must match the text as it is now (regenerated in the check), be
  in its own order (mentions, then name), and be read by `src/lib/character-order.ts`, which reads nothing else; the
  challenge's characters (`CHALLENGE.characters`) must be in that order. Planted: the challenge's characters by
  entrants.
- `P5i` (branch challenge-landing, 2026-11-04, the owner's decision): while the challenge runs, its remix cards (the
  random selection and "See all") show no remix, like or built-on count, and the feed (/challenge/remixes) has no "most
  remixed" or other sort: newest first, filterable by character. A viewer's "most remixed" sort may come back after
  entries close, by the owner's decision then. Its planted violation is a like count on a card.
- Review: does any default, badge or ordering reflect a person's choice without saying whose?

**Status.** Pass. (Picks are built on branch phase2-admin and need 0030_admin_picks, applied 2026-10-31.)

## 6. Production pages make no third-party requests. Individual ratings and likes are not publicly readable. Only totals are.

**Source.** "Why I support privacy": "Privacy is an important guarantor of
decentralization: whoever has the information has the power"
(<https://vitalik.eth.limo/general/2025/04/14/privacy.html>). The book's own
devices disclose only what is needed: chapter 1's watch "had learned that the
drone was not a threat - and nothing else"
(<https://vitalik.eth.limo/snowmoon/html/chapter-1.html>).
*Inference, not endorsement.*

**In this app.** Pages load only from this site and its media subdomain
(`*.snowmoon.party`): fonts are self-hosted, there is no analytics, no third
party script. Who rated or liked what is private; the public sees totals
only, through `studio.rating_totals`, `studio.like_totals` and
`studio.take_like_totals` (migration 0004).

**Exception: /admin/bounty (owner, 2026-11-27, approved as drafted with "challenge entry" widened to "challenge entry or
poidh claim", and reread with "and the Farcaster profile of the address that made each claim" added).** "On /admin/bounty only, which answers "not found" to everyone but admins: when an admin opens it, the
server reads each challenge entry's or poidh claim's linked post and its writer's public profile, and the Farcaster
profile of the address that made each claim, from the post's own network (Neynar for Farcaster, Bluesky's public API, Lens's API), and the pictures they name, to show them to the admin.
The admin's browser still loads only from this site, and pictures come through the site. Nothing read is stored, and no
like, recast, reply or follower count is shown. Every other page still asks no network anything when it is viewed."
In practice: `src/lib/review/inline.ts` (5 minutes in memory), `/api/admin/bounty/inline` and `/api/admin/bounty/media`;
`npm run test:challenge` names it as the one exception to "viewing asks no one", with a planted fault (a public page
making the same lookup must fail).

**Checked by.**
- `P6a`: a real browser loads the production pages in its list (including a chapter,
  the cards gallery, an adaptation, a share page, the glossary and a glossary word) and fails on any request
  outside the site's own domain.
- `P6b`: in the committed migrations, no public read policy remains on
  `ratings`, `likes`, `take_likes`, `picks`, `contributor_consents`, `image_asks`,
  `removal_log`, `image_scores` (Neynar scores by FID, migration 0010) or `wallet_links` (which wallet is linked
  to which FID, migration 0026)
  (`npm run test:db` proves it on an in-memory database, totals views
  included).
- `P6c`: on the live database, through the public API with the public key,
  the individual tables refuse to answer and the totals views answer.
- `P6d`: the Vercel project holds no `SUPABASE_SERVICE_ROLE_KEY`,
  `SUPABASE_SECRET_KEY`, `SUPABASE_JWT_SECRET` or `POSTGRES_*` variable (read by name through the
  signed-in Vercel CLI; values are never read). The app reaches the database
  only as `studio_writer`.
- `P6e`: the reading assistant's notice ("What the assistant does",
  `src/lib/chat/notice.ts`) was reread after the last change to how the chat
  works. The check fingerprints the chat code and routes, the `chat-*` prompts
  and the `CHAT` settings, and fails until the notice's `reviewedFor` matches.
  The stamp records who reread it: the coding agent, or the owner. An
  agent's reread is enough only when the words are unchanged.
  A reader who ticked "Don't show this again" sees the notice once more
  whenever its words change.
- `P6f`: the notice's words, as readers see them now, are words the owner
  (FID 6786) has reread (`NOTICE_REVIEW.ownerReread`). Any change to the
  words fails until the owner rereads them; it is set only on the owner's word.
- `P6g`–`P6j` (owner, 2026-10-09): the Privacy page (`/privacy`), About, the
  assistant's notice (`currentNoticeItems`) and the image consent screen
  (`config/consent.json`, current version) name the same outside services. The
  vocabulary is the services the Privacy page names: Vercel, Vercel AI Gateway,
  Cloudflare, Supabase, Groq, fal.ai, Farcaster (its services, not a Farcaster
  ID or name), Neynar, GitHub, ntfy, OpenAI, Google, Spotify. The pages are read as served.
  A maker named only for provenance (Midjourney: some pictures the owner made with it outside
  the site, brought in with the recipe the owner reports) receives nothing and is not a
  service, so no Privacy line is asked for it (owner, 2026-11-04, choice 5.4).
  - `P6g`: the Privacy page names every service that About, the notice, the
    consent screen or a closed model's notice names, and those that receive
    something at Generate.
  - `P6h`: About names the same set as the Privacy page, no more and no fewer.
    If About names a provenance-only maker, it says the site sends nothing to it.
  - `P6i`: the notice names exactly the services the Privacy page says receive
    assistant questions (section 5, and section 7's "receive assistant questions").
  - `P6j`: the consent screen names exactly the services that receive the image
    prompt or the Farcaster ID at Generate: Groq, Vercel AI Gateway, fal.ai and
    Neynar, and, with model choice on, each closed model's maker. With model
    choice on, its text (own-words-v5, one consent version for everyone: owner,
    2026-11-04) also says what each maker receives (the prompt and the front
    view) and gives its one description (`CLOSED_PROVIDERS[maker].retentionWords`).
    The closed models' notice is a notice, not the consent.
- `P6k`, `P6l`: the Privacy and Terms pages' words are words the owner (FID 6786)
  has reread (`LEGAL.ownerReread` in `src/lib/legal.ts`), the notice's `P6f`
  rule: any change to the words fails until the owner rereads them; it is set
  only on the owner's word. Until then each page shows one "Draft wording"
  line; after it, "Reread by FID 6786" with the date. No per-sentence tags.
- `P6m`: the Terms and Privacy pages carry their effective date
  (`LEGAL.effective`, the day they go live), and no placeholder shows.
- `P6o`: while Privacy §3 says the frames and video tests your agent makes on approval are seen only by you
  ("only you can see them"), `AGENTS.public` stays off: a kept edit is marked published, and agents' public
  pages would show it to anyone. The owner's rule (2026-10-24).
- `P6q` (branch remix-challenge, 2026-10-31, pending the owner's yes): the remix challenge's entries
  (`CHALLENGE.entries`) and "Posted on" (`CHALLENGE.posts`) are on only while Privacy §4 describes them and §7 says
  Neynar receives makers' FIDs for it and, for posts, names Bluesky and Lens (docs/legal/remix-challenge-draft.md);
  and opening sheets to everyone (`CHALLENGE.openSheets`, on) takes effect only inside the entry window and once
  Privacy §4 describes the challenge.
- `P6aa` (branch admin-activity, owner 2026-11-05, approved by the owner 2026-11-05, coordinator-reviewed;
  docs/proposals/admin-activity.md): the admin activity page
  (`/admin/activity`, `GET /api/admin/activity`) answers 404 signed out and with a bad token, sends `no-store`, and
  holds none of its words in that answer (live); its gate comes before any read, it runs in one read-only transaction
  and has no write handler; and every count it returns is a total: its category names no person column and its number
  is an aggregate (static, with a planted per-FID count). `npm run test:admin-activity` adds the database half: 404 to
  a non-admin with nothing read, a write refused, and no private person value (an asker's FID, an address, a DID, a
  reporter or a note) anywhere in an admin's answer. The id is free on main and every branch (P6's single letters are
  all taken).
- `P6s` (branch challenge-three-bases, 2026-11-04, the owner's decision): bases and references may be made by closed
  models, labelled with their maker, but a closed-model base is refused until `CHALLENGE.closedBasesAllowed` is true,
  and that may be true only while a Privacy paragraph about the bases and references names OpenAI and Google
  (docs/legal/closed-model-bases-draft.md, branch closed-model-bases). The id is free on main and every branch
  (P6p is social-read's, P6r is deep-funding's and sheet-help's).
- `P6ac` (branch challenge-moments, owner 2026-11-05): entries as pictures (`CHALLENGE.pictureEntries`: one picture
  of a challenge character at one of the challenge's moments counts, and sheet remixes stop counting) are on only while
  Terms §6e and Privacy §4 describe them (`docs/legal/challenge-moments-draft.md`). On since the owner's reread
  (2026-11-06, "reviewed by the coordinator, approved by the owner"). The proof turns it on with today's words. The id was
  free on main and every remote branch (2026-11-05).
- `P6ab` (branch assistant-any-account, 2026-11-05, the owner's one rule): the assistant's switch
  (`ASSISTANT.anyAccount`: everyone who asks passes their own network's check, Neynar, Lens or Bluesky, and Lens and
  Bluesky accounts ask under their own number) is on only while Privacy §5 no longer counts questions only under a
  Farcaster ID, §7's Neynar, Lens-score and Bluesky-check sentences each name the assistant, and the assistant's notice
  no longer says "Farcaster ID" (docs/legal/assistant-any-account-step1.md). The id is free on main and every branch
  (P6z is contest-rehearsal's, P6aa another branch's).
- `P6t` (branch remix-model-choice, 2026-11-04, DRAFT): model choice for remixers (`IMAGES.designs.modelChoice`) is on
  only while Privacy §7 says each offered closed model's maker receives the prompt and pictures through Vercel AI
  Gateway, how they are kept and that they may not be trained on, Privacy §4 says a sheet's views may be made with a
  closed model, and the consent screen (own-words-v5) says what each maker receives and keeps (docs/legal/remix-model-choice-draft.md). OpenAI and Google
  are in the outside-services vocabulary of P6g to P6j. Branch challenge-models (2026-11-08) extends it to the
  challenge's Model row (`CHALLENGE.modelChoice`): Privacy §7's item "for a challenge picture", §4's closed-model line,
  and consent own-words-v6's sentence (the prompt and the picture you chose), checked the same way
  (docs/legal/challenge-models-draft.md). The id was free on main and on deep-funding, social-read,
  sheet-help, find-a-moment (P6v, P6w) and challenge-three-bases (P6s).
- `P6n`: image making is open beyond the invited list (the gate looks up a
  Neynar score) only when `src/app/terms/page.tsx` and `src/app/privacy/page.tsx`
  both exist, and the Privacy page names Neynar (which receives the FID at
  Generate). The owner's launch order (2026-10-09). At runtime the generate
  route also refuses everyone outside the invited list until `next.config.ts`
  has found both page files at build time (`APP_LEGAL_PAGES`) and
  `SNOWMOON_ALERT_URL` is set. It failed on branch `site-images-everyone` alone, by design, until
  the Terms and Privacy pages were merged into it.
- Review: does a new page, embed or script reach another domain? Does a new
  table expose who did what?

**Status.** Pass, with two open items, and the Terms and Privacy pages waiting
for the owner: `P6k`, `P6l` (the owner's reread) and `P6m` (the effective date,
set on the day they go live) fail until then, by design. 0004 is applied: the live database refuses individual
ratings and likes and serves the totals.

- `P6d` fails: `SUPABASE_SECRET_KEY` is still set on the Vercel project.
  Accepted as an open item by the owner (2026-10-08): left in place for
  now. The check keeps reporting it, and merges to main may proceed with
  only P6d failing.
- The reading assistant's direct route to Groq: zero data retention there is
  a setting in the owner's Groq console (Data Controls → global ZDR). Each
  request through the gateway asks for zero retention and the gateway enforces
  it; the direct route cannot ask, and nothing in Groq's replies shows the
  setting. Confirmed by the owner in the Groq console on 2026-10-08:
  organization "Lum", Global ZDR and Inference APIs ZDR enabled, Batch and
  Fine-tuning storage off. No automated check covers it; recheck by hand if
  the key or the Groq organization changes.
- The assistant's records: questions are counted under the FID
  (`studio.chat_calls`: FID, time, model); model-call costs are kept as daily
  totals with no FID, request id or time of day (`studio.chat_costs`,
  migration 0007), so none can be joined to a person. `npm run test:chat`
  fails if one can. Residual: on a day when only one person asks, that day's
  totals are theirs.
- Prepaid images (owner's exception, 2026-10-13, migration 0011): a wallet
  account's payments (`studio.wallet_payments`, with the transaction hash) and
  what each of its images cost it (`studio.wallet_debits`) are kept per account,
  because a balance can't be kept otherwise; onchain, the payment is public
  anyway. They are private (no public read; append-only for the app;
  `npm run test:wallet`). `studio.image_costs` still has no person in it: it now
  says only whether a day's costs were free or prepaid.
- Wallet ↔ Farcaster links (owner, 2026-10-22; migration 0026): which wallet account is linked to which FID, how
  ('verified' on Farcaster, or 'signed' with both sign-ins) and how a link ended ('person' or 'unverified') are kept
  privately (`studio.wallet_links`, append-only for the app except a link's one-time end). A linked wallet's work
  is then shown under the Farcaster name, which makes the link public for a 'signed' link (the person is told so
  before confirming; for a 'verified' one it is public on Farcaster already). The automatic link sends the wallet's
  address to Neynar, at most once a day per wallet; the Privacy page says so (section 7, reread by the owner on
  2026-10-22).

## 7. Payments never enter scoring or ordering. Apart from prepaid generations, anything sold is a fixed-price collectible, with no royalties and no promises. The 'not affiliated' line stays on the first screen.

**Source.** "Moving beyond coin voting governance", on why letting money buy
influence over outcomes fails, starting with "outright attacks through various
forms of (often obfuscated) vote buying"
(<https://vitalik.eth.limo/general/2021/08/16/voting3.html>). The
affiliation line follows from the book's AI declaration (only the author's
words are his): <https://vitalik.eth.limo/snowmoon/>.
*Inference, not endorsement.*

**In this app.** Donations and sponsorship can fund generation; they never
change a score, a sort or a default. Prepaid images (owner, 2026-10-13): a
wallet account buys images in advance with USDC or ETH on Base, at the
estimated cost plus 30%. Paying buys images and nothing else: no place in any
order, no score, no default. Payment is for the service (image generation) and
is final: no refunds; nothing is held for anyone to withdraw. Apart from prepaid generations, anything sold (owner, 2026-10-31) is a fixed-price
collectible, with no royalties and no promises: Snowmoon WIP, open editions on Ethereum mainnet from
`contracts/snowmoon-wip`, whose price and terms are fixed when each token is created; buying one changes nothing on
the site. The first screen says the edition is independent, "not affiliated with the author". (Reworded by the
owner: 2026-10-30, the site no longer says "no token"; 2026-10-31, this wording, ahead of the Snowmoon WIP mint.)

**Checked by.**
- `P7a`: no ordering (`order by`, `.sort`) or scoring code references
  donations, grants, amounts, costs or sponsors.
- `P7b`: the deployed first screen (the first words of the home page's
  `<main>`, its dark hero) contains "not affiliated with the author" (the
  owner-approved line "Independent adaptation · Not affiliated with the
  author", `config/intro.json`; the owner moved it from
  Design's footer into the hero, 2026-10-10). No ERC-20, ERC-721 or airdrop code exists in the site's
  code; the only contracts (outside their own libraries) are `contracts/snowmoon-wip`, with no royalty
  (ERC-2981) code, no function that sets a price, and a price written only in `createToken`; and
  `contracts/snowmoon-eth-pay` (owner, 2026-12-05: the ETH payment contract for prepaid generations), with no
  token or royalty code, no owner and no stored state, whose fixed recipient (in its deploy script and, once
  deployed, on Base at `IMAGES.prepaid.ethPay`) equals `IMAGES.prepaid.payTo`.
  `npm run check:ui` also checks the first screen at phone size.
- `npm run check:intro`: the first-visit intro's disclaimer (`config/intro.json`),
  shown on card 1 and at the top of /about, keeps "not affiliated with the
  author"; every card and feature marked "live" points at a
  page that exists.
- Review: does any payment change what anyone sees first?

**Status.** Pass.

## 8. Dzegoban, Minpentai, and in-world screens match the source.

**Source.** The book's AI usage declaration lists "verifying consistency of
the rules of Minpentai and Dzegoban" among the checks the author made
(<https://vitalik.eth.limo/snowmoon/>). *Inference, not endorsement.*

**In this app.** Screens and figures show exactly what the source shows,
either as drawn or through a template that keeps every word. Dzegoban is
quoted as written. Minpentai boards and maps come from the source's own SVGs.

**Lettering.** Text in an image must match its lettering record exactly. It may be drawn in code, or repainted by the image model from the code-drawn version, and it is checked either way. An in-world screen shown on a device in a
panel is the book's own screen block, as the reader's template draws it; a cut
is marked `…` and recorded. (Owner's wording, Oct 5, 2026. Applied first to
dog-dawn panel 7's versions; the check is extended to every lettered image
once the owner picks a version.)

**Checked by.**
- `P8a`: every screen drawn by a default template shows every word of the
  source screen.
- `P8b`: Dzegoban lettering on images uses lines that appear in that chapter's
  source.
- `P8c`: every book claim in the Minpentai Learn wording (`learn-text.ts`,
  including the rules note's quote of c4-b84) cites a block
  that exists, words it quotes are in that block, a file it cites exists, and
  the broadcast's countdown is chapter 4's Dzegoban (c4-b97–b98). P8 applies
  to what is presented as the book's (the recovered rule and c4-b5 board on
  `/minpentai/rule`, whose sources and quote P8c also checks, Under the hood,
  Dzegoban, claims about the book); the Learn game's (and Free play's)
  own rules are invented for this edition and are not checked against the
  book's rule (owner, 2026-10-09).
- `P8d`: every Learn screen with the game (watch, lessons, practice) carries
  "Rules invented for this edition" and a draft tag; Under the hood, the
  book's rule, does not; lessons 1 and 7 and practice quote c4-b84, "every
  game there's always some kind of new rule", and link to `/minpentai/rule`;
  the note and the source lines never say "the rule changes every match" (or a
  close variant) outside a quotation (owner, 2026-10-09). The rule page is the
  book's rule: tagged FROM THE BOOK and never RULES INVENTED, it cites c4-b5
  and c4-b7 in its text and sources, and runs `engine.ts` on the c4-b5 board.
- `P8f`: Minpentai's tags are the ⓘ named "Book", "Invented" (the rules, the
  broadcast, the lenses and the symbol's shape, folded into one label whose
  details list each) or "Draft", each opening its explanation (the ⓘ alone, the
  word as its accessible name; owner ruling 2026-10-10), on every
  Learn screen and the rule page. Play's tags (`play.tsx`, `play-live.tsx`, the rules page) are the
  same labels, with no old-style tag carrying a label's words, and nothing there paraphrases c4-b84 as
  "a new rule each match" (the ruling of 2026-10-09, which P8d checks in Learn; 2026-10-10). The proof
  blanks each of the three words and plants the old c4-b84 tag.
- `P8h`: the Minpentai snap (`src/lib/minpentai/snap/pages.ts`, a practice match inside a
  Farcaster cast): its first card, for the base game and every version, with or without Resume, and
  a challenge link's, carries Play's words "Invented" and "Draft" (from `labels.ts`) as badges,
  since a snap can't open the ⓘ's explanation, and says the rules are invented for this edition;
  no page of a match (first page, board, run, resign, result), nor the cast text its Share starts,
  paraphrases c4-b84 as "a new rule each match". The proof swaps the Draft badge out and plants that phrase on the run page (2026-10-21,
  branch `minpentai-snap`).
- `P8e`: every live voting screen (c1-b18, c1-b31, c7-b6) starts in the state
  the book shows: the slider's range, step and starting value are the source's
  `<input type="range">` with its HTML defaults, its marks and title are the
  source's, and the island's first render (its value, the drawn thumb, the
  marks, the reading under the screen) matches; every slider the book draws is
  live. The reading itself is this edition's (the book never shows one).
  The book's sliders are working range inputs (`<input type="range"
  style="width:100%">`, not disabled, in `content/snowmoon/source`); the
  grey, inert slider readers saw before came from our import, which disables
  every input and button it keeps (`scripts/lib/parse-chapter.ts`, `safeHtml`).
  `test:render` also checks that Reset returns to the source's value from
  anywhere and that the island neither stores nor sends; `check:ui` moves each
  slider and resets it in a browser with no request made.
- `P8g`: the Minpentai build-on kit's rules table (`src/lib/minpentai/kit-rules.ts`,
  served as `/minpentai/build` and `public/minpentai/rules.json`, DRAFT 2026-10-20):
  every rule from the book cites blocks that exist and are Minpentai passages,
  and every quote is word for word in its block; every invented rule names a
  place in the code that is in its file; the passages are 152; `rules.json`
  matches the table; the page is labelled Book, Invented and Draft, says it is
  not affiliated with the author, and shows every passage in one list, with no
  fold (owner, 2026-11-17, principle 9 retired; from 2026-10-20 to then it showed
  chapters 2–14 and kept chapters 15 on in a Spoilers section closed by default).
  `npm run test:minpentai-kit` checks the same and that the generated files are
  current. The proof changes one quoted word, leaves a chapter 15 passage unshown and folds the later passages away.
- `P8i` (owner, 2026-11-17): the remix challenge's cards and moments quote the book
  word for word, each at a block that exists; one card per challenge character, about
  three first-layer facts, "Where they appear" in book order. This is the part of the
  retired `P9g` that wasn't about spoilers. The proof changes one word in a moment's
  quote and gives a card's fact words its block doesn't hold.
- `P8j` (owner, 2026-11-22; lettering, part C, DRAFT until the owner's reread): words a closed model
  draws in a picture. Only words in double quotation marks are drawn (at most 3 phrases, 8 words, 48
  characters), only by a closed model, and the picture is padded to 16:9, never cropped. Each lettered
  picture (a challenge picture with `body.lettering` items `drawn_by: 'model'`, or a chapter picture's
  version) has a lettering record in its recipe: each phrase the book's, word for word at its block,
  or the person's own, with `by_fid`; the read-back by the picture's own maker, blind, on the file as
  published, with the verdict "match" (rule v1; a mismatch is never kept, option a); and a prompt that
  ends with the lettering line and never carries the no-text line. The proof plants one fault for
  each: no record, a book phrase not in its block, own words without `by_fid`, a "mismatch" verdict,
  a read-back of another file, a prompt without the lettering line, a prompt with the no-text line,
  a crop, and a body naming other words than the record (`scripts/lib/p8j.ts`; each alone in
  `npm run test:lettering`).
- `npm run check:ingest`: the committed text, screens and figures re-parse
  byte-identical from the fetched source. `npm run test:render`: template cases.
- Review: do generated images that depict boards, maps or screens (for example
  the chapter 22 tactical map or the chapter 25 circle game) claim to be the
  source's version? They are illustrations, and should not replace the
  source's drawing.

**Status.** Pass.

---

## 9. ~~Nothing past where a reader has read is shown, or sent to a model on their behalf, unless they choose it each time.~~ Retired.

**Retired by the owner on 2026-11-17: spoilers no longer matter anywhere on the site.** Nothing is hidden, folded,
covered or limited because of spoilers or where a reader has read: the glossary and References show every word, a
sheet's "What the book says" and "Where it appears" quote the whole book, a challenge character's "Learn more" shows
"Later in the book." as a plain part, a chapter's summary is open, the adaptations and the Minpentai kit show
everything. The reading progress ("Read to 6", "Read", "Reading") stays, as progress only. Its check `P9g` is gone; the
part of it that wasn't about spoilers (the challenge's quotes word for word at real blocks) is now `P8i`. Left out of
this change on purpose: the reading assistant (`src/lib/chat`, `src/components/assistant.tsx`, `/api/chat`), which
another piece of work is changing; it keeps its own chapter limit until that work says otherwise. The owner reread the
help and notice lines the same day: the sheets' "What the book says", the chapter summary's label, the adaptations'
notices and the Minpentai agent files no longer mention spoilers or "the chapters you've read", and Make an image no
longer marks chapters "past where you've read". Privacy §3 is unchanged (the furthest chapter is still kept, as
progress, and the assistant still sends it); the podcast's "full spoilers" stays, as it says what the episode holds.

The principle's history, as it stood when it was retired:

Adopted by the owner on 2026-11-04 (reread pack item 12.1). Its full text, P9a to P9f and its status table are on
branch `find-a-moment`, which hasn't merged into this branch yet; this section carries only the exception below and
its check, so that merge keeps both.

**Recorded exception: the remix challenge (owner, 2026-11-05, answer 1; approved).** While the challenge runs,
/challenge and its remix screens (`/challenge/make`, the preview, the published picture's page) show the six
challenge characters' cards and the curated moments (`CHALLENGE`'s moments, `src/lib/challenge/moments.ts`) from the
whole book, whatever the reader has read. The courtesies are exactly these, with no extra line at the top of the page
(the owner: "No extra courtesy line"):

- The **first layer** of each card (its one-line description, its facts and its moments list) is written without the
  book's major turns; its facts cite chapters 1 to 14 only (`FIRST_LAYER_MAX_CHAPTER`), and the moments' titles name
  no turn.
- The **deeper layers** ("More about …" and "Where … appears in the book") carry "May spoil later chapters." at their
  top, before anything in them; "Where … appears" is sent only when the reader opens it.
- **Every moment chip shows its chapter** ("Ch 29"), on the cards and on the remix screen, so a reader can avoid what
  is past them.

Nothing else is covered by this: the reader, the search, "Find a moment", the assistant, the sheets and every other
page keep principle 9, and nothing on the challenge's pages raises a limit anywhere else. Only the moment a person
picked for their picture is sent to a model, as its scene line, when they press Make it; its quote is shown, never
sent. The exception ends when entries close: after that the hub carries no deeper layer and no moments, and the
passages are not served.

**Changed (owner, 2026-11-09): on the challenge's pages people work on the whole story, so nothing is marked as a
spoiler.** No "May spoil later chapters." anywhere under /challenge, on its cards, character pages, rules, remix screens,
picture pages or backstories (a backstory has no spoiler tick). The reader's own chapter gating stays exactly as it is:
the reader, the search, "Find a moment", the assistant's limit and a sheet's "What the book says" (only chapters opened on
the device) are unchanged. `P9g` now fails on any spoiler mark in the challenge's code (planted: one put back) and on the
sheet page's gating removed; the assistant's limit is `test:chat`'s.

- `P9g`: every passage the challenge's pages can show is one of the six cards' facts and passages or a moment's
  quote, word for word at a block that exists; the first layer cites chapters 1 to 14 only; the deeper layers open with
  "May spoil later chapters."; every moment chip shows its chapter; nothing outside the challenge's pages and APIs
  imports the cards or the moments; and the exception ends exactly when entries close (`spoilerExceptionOn`). The
  proof changes one word in a moment's quote, puts a chapter 24 fact on a card's first layer and imports the cards on
  a sheet page (`scripts/lib/challenge-moments.ts`; `npm run test:challenge` proves each part on its own).
  **Narrowed (owner, 2026-11-08; branch challenge-simple):** /challenge and a character's page (/challenge/<slug>) show
  each card's one line only, no facts, deeper layers or "Where they appear"; the moments show nowhere while
  `CHALLENGE.moments` is off (off since then; their data and code stay), and on the remix screen only when it is on.
  `P9g` now checks that the cards' component and the pages' data carry nothing past the one line, that the remix
  screen's moments are sent only with the switch on, each chip with its chapter, and the rest as before; its proofs
  plant a card's description back on the page, a fetch of the passages, facts or the moments in the pages' data, and
  the moments sent whatever the switch says.
  **Widened (owner, 2026-11-12: "ADD"):** a character's page (/challenge/<slug>) shows its card's first-layer facts
  under "Read more about {name}": each fact's line (this edition's), the book's words word for word, its block and
  chapter, from chapters 1 to 14 only. Nothing else from the card: no description, second layer or "Where they appear".
  `P9g` now checks that the pages' data reads facts only through `firstLayerFacts` and that it reads a card's first-layer
  `facts` only, with the chapter 14 limit; its proofs plant the second layer's facts in the page's data, in
  `firstLayerFacts`, and the limit removed.
  **"Learn more" (owner, 2026-11-12: "Update P9g to allow these texts, spoilers included inside their labelled fold,
  with proofs"):** on a challenge character's page, one expander "Learn more about {name}" replaces "Read where {name}
  first appears" and "Read more". Its texts (`src/lib/challenge/learn-more.ts`), written for someone who knows nothing
  of the story, may include whole-book material only inside a nested fold labelled exactly "Later in the book
  (spoilers)", closed by default; nowhere else on the challenge. "Who he/she is.", "At the start.", "What drives
  him/her." and "Room to invent." cite chapters 1 to 14 only, and the glossary notes their ⓘ opens come from chapters 1
  to 14 too (inside the fold, any chapter). A character's texts are shown only when they keep that rule; until then the
  expander shows the first layer's facts. The owner's own texts must keep it. `P9g` checks the fold's exact label, that
  it isn't open by default, that "later" appears only inside it, that the label appears nowhere else in the challenge's
  code, the gate and the chapter limits; its proofs plant whole-book text outside the fold, a wrong label, the fold
  open by default, and a chapter 29 citation in "At the start.".

---

## Summary of current failures

None. All automated checks pass on production (Oct 5, 2026).

0005 is applied, and `scripts/backfill-recipe-assist.ts --write` recorded
`assist` for all 4,237 narration recipes in the database (Oct 5, 2026);
`P3d` passes. Recorded exception: 148 model-drafted spoken descriptions (2),
labelled, list may only shrink.
