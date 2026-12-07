# Working groups: Terms and Privacy (DRAFT)

DRAFT (v3, 2026-12-06), written by a coding agent (Claude, made by Anthropic) for Nate's reread. v3: Uploads go on for
approved groups, each with its recipe (branch `upload-recipes`; Nate, 2026-12-06). The phase 1 lines below went live with
#273 on 2026-12-05 after his reread. The **upload recipes** section shows every line this branch changes, before and
after. Nate's reread, 2026-12-07: "my reread of the Terms 6g and Privacy §4 additions (v3) is OK"; they go live with
#292. The Cloudflare line stays held until Cloudflare confirms.

Brief: `docs/proposals/working-groups-studio.md`. Code: `src/lib/groups/`, `src/app/api/groups/`, `src/app/groups/`,
`src/app/review/[token]/`, `src/lib/agents/groups.ts`, `src/components/groups/`, `supabase/migrations/0060_working_groups.sql`,
`supabase/migrations/0063_upload_recipes.sql` (applied 2026-12-07).

## Live since #273 (phase 1, reread 2026-12-05)

### Terms, new section 6g

> **6g. Working groups.** Working groups are open only to people we invite. Only a group's members see its pages,
> except a review page, which shows one of its scenes, studies or runs to anyone with its link until the group's lead
> revokes it. Nothing a group makes is published.

Why each part is true on the day it ships:
- *Open only to people we invite*: members are a list in `WORKING_GROUPS` (`src/lib/config.ts`); no invite screen.
- *Only members see its pages*: every `/groups` page is a 404 for everyone; a member's browser draws it from routes
  that answer 404 to anyone not in the group (`src/app/api/groups/…`, `isMember`).
- *A review page … until the lead revokes it*: `/review/<token>`; links are made and revoked by the lead only
  (`review-links` routes); only the token's hash is kept; a revoked link is refused at once (page and pictures).
- *Nothing a group makes is published*: there is no publish action in phase 1 (Nate: "Publishing a Study: later").

### Privacy, section 4, a new item

> If you are in a working group (for now, only people we invite): your notes on the group's pictures, with your name,
> kept until you delete them; and, if you lead it, the pictures you pick, the runs you approve (with the cost cap and
> your words approving it) and the review links you make. Only the group's members see them, and the agents they use
> here, which can read the group's open notes. A review link shows only the pictures, with their titles.

Why: `studio.group_notes` (person, body, kind, time; a member deletes their own), `group_picks`, `group_runs`
(`approved_by`, `approved_words`, `cap_usd`), `group_review_links`. `group_read_notes` returns a group's open notes,
with who wrote them, to a member's agent. The review page shows the pictures with their titles (the Scene's or
Study's title, each Shot's or Design's name, its version number); no notes, names, recipes, costs or a Run's change list,
which can quote members' notes (Nate, 2026-12-04).

Not added (already covered): the pictures a group's runs make are the project's own pictures, made through Vercel AI
Gateway by OpenAI or Google (Privacy section 7 already says "OpenAI and Google receive, through Vercel AI Gateway, the
prompt and the reference pictures for some of the pictures the project makes itself").

## Upload recipes (reread by Nate 2026-12-07; live with #292)

What the site does once this ships: Uploads are on for groups Nate has approved (today only ours). A member uploads a
picture with the publishing agreement (its exact words are kept with it) and a recipe: who made it, what kind (an AI
tool, by hand, a photo, code, other), and for each kind what's needed to closely recreate it, plus "anything else". A
recipe can be saved unfinished ("Recipe incomplete"); its uploader or the lead edits it until a published work uses the
picture, then it's frozen; every edit is kept with who and when. The picture is stored on the site's picture domain,
re-encoded without its embedded data, at a long random address: anyone with that address can open it. Nothing publishes
yet; the database refuses to call a work publishable while any Upload in its chain lacks its agreement or a complete
recipe.

### Terms §6g: three sentences added

Before (live):

> Working groups are open only to people we invite. Only a group's members see its pages, except a review page, which
> shows one of its scenes, studies or runs to anyone with its link until the group's lead revokes it. Nothing a group
> makes is published.

After (added at the end):

> … Nothing a group makes is published. Members of a group we have approved can upload pictures to it, each with a
> recipe saying who made it and how. If you upload a picture, you agree that if a work using it is published, the
> picture is published with it, with its credit, its recipe and the work's full recipe; upload only pictures you have the
> right to publish that way. A work can't be published while a picture it uses lacks that agreement or a complete recipe.

Why each part is true on the day it ships: approved groups only (`uploadsOpen`, `approved` in config); a recipe with
every Upload (`group_add_upload`); the agreement (refused without its exact words; kept with each Upload); the last
sentence (`group_version_publishable` returns false for any chain with an Upload lacking either; there is no publish
action yet, so nothing is published either way).

### Privacy §4, the working groups item: two sentences added

Before (live):

> If you are in a working group (for now, only people we invite): your notes on the group's pictures, with your name,
> kept until you delete them; and, if you lead it, the pictures you pick, the runs you approve (with the cost cap and
> your words approving it) and the review links you make. Only the group's members see them, and the agents they use
> here, which can read the group's open notes. A review link shows only the pictures, with their titles.

After (added at the end):

> … A review link shows only the pictures, with their titles. If you upload a picture to a group, we keep the picture,
> without its embedded data such as location, its recipe and every change to it (who made the change and when), its
> credit, and that you uploaded it and agreed to the publishing rule, and when. The group's members see these, and anyone
> with the picture's link can open the picture.

Why: `studio.group_uploads` (the picture's key, credit, recipe, `uploaded_by`, `agreement`, `publish_agreed_at`),
`studio.group_upload_recipe_edits` (every edit, `edited_by`, `edited_at`); pictures are re-encoded with sharp, which
drops EXIF, XMP and IPTC (tested); the picture is at an unlisted address on `pictures.snowmoon.party` (public bucket),
while the recipe and credit are shown only on the members' pages. Agents: no agent tool reads Uploads, so they aren't
named here.

Not changed: Privacy §7 already says Cloudflare stores and serves the pictures.

## Held

### Cloudflare's check (ships only once Cloudflare confirms; `WORKING_GROUPS.privacyCloudflareLine`)

Privacy, section 7, added to the Cloudflare item:

> Pictures uploaded to a working group are checked by Cloudflare against lists of known child sexual abuse material.

Held because Cloudflare's docs say the CSAM Scanning Tool scans content served through its cache but don't name R2
behind a custom domain. The question for Cloudflare support is in Nate's notes (`cloudflare-csam-question.md`).

## Decided: where Uploads are served (Nate, 2026-12-04)

Uploads are kept in the readers' bucket and served at `pictures.snowmoon.party` ("Uploads on pictures.snowmoon.party:
yes. Keep the book's bucket write-proof."). It is on the same Cloudflare zone as `media.snowmoon.party`, and the CSAM
Scanning Tool is turned on per zone. The site's key still can't write the book's bucket (`snowmoon-media`).
