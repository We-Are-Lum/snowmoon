# X posts, release 3: pictures and the post's preview

**DRAFT.** Written by an AI coding agent (Claude, made by Anthropic) on 2026-12-09, for the owner's reread. Branch
`x-posts-pictures`, stacked on #306 (the clearer replies), which is stacked on #305 (the two-leads rule). Plan:
`docs/proposals/x-posts.md`.

## What it does (owner, 2026-12-09)

- **`/xpost` takes an optional picture (one for now) and optional alt text.** The picture is read once, when the card
  is made, from Discord's own attachment hosts only (`cdn.discordapp.com`, `media.discordapp.net`), because Discord's
  attachment link expires in about a day.
  - JPEG, PNG or WebP; GIFs, animated pictures and anything else are refused, saying why.
  - Shrunk to fit X: at most 5 MB ("JPG, PNG, GIF or WEBP, up to 5 MB", docs.x.com/x-api/media/upload-media), and at
    most 4096 px on its longest side. Kept as a JPEG, with its sha256.
  - Kept in the **private bucket** (`R2_PRIVATE_BUCKET`, under `x-posts/<sha256>.jpg`): no public address, never
    pictures.snowmoon.party or the book's bucket.
  - Reading it takes longer than Discord's 3 seconds, so the proposer sees "thinking…" first, then "Your card is in
    #x-posts", or why the picture couldn't be used (nothing is made then).
- **The card shows a preview of the post as it may look on @snowmoon_party:** the account's name and handle, the
  words, the picture, or the link's card when there's no picture. It's titled as a preview and says X has the final
  say. No X logo.
  - The picture is shown through a **signed link to the site** (`/api/x-posts/picture/<card>?v=…&s=…`), signed with a
    key derived from the bot token, for the card's current picture only. Anything else gets 404. A new picture is a new
    link, and a reset bot token makes every old link stop working. No Discord permission is added (the bot has no
    Attach Files).
- **The link's card** is read from the page's own card tags (`twitter:*`, falling back to `og:*` and `<title>`), once
  when the card is made or its words or link change, through a guarded fetch:
  - https only, port 443, no user or password;
  - no addresses, localhost or internal names, and no private, loopback or link-local address, checked in the
    connection's own DNS lookup (DNS rebinding);
  - redirects checked, at most 3;
  - 512 KB at most, 4 seconds.

  If it can't be read, the preview says "X will make its own card for this link when the post goes out." The guarded
  fetch is a copy of the bounty review's (`src/lib/review/remote-image.ts`), which only the review's own files may
  import.
- **With a picture and a link,** the preview shows the picture and not the link's card, and says: "With a picture, X
  shows the picture; the link stays in the words as a link, and X may not show its card." (See "Not confirmed".)
- **Changing the picture resets the approvals,** like an edit. **`/xpicture card:<number>`** changes the picture
  (`picture:`, with optional `alt:`), or takes it off (`take-off:`). It's for the same people as Edit. The card's number
  is at the foot of the card. The alt text can also be changed in the edit box, which then has a third field; that
  resets the approvals too.
- **A posted card stays frozen, picture included.** The database's freeze covers every new column (picture, alt text,
  link card, X's media id), including on the change to "deleted", and the code never updates a posted row.
- **Delete and redraft** carries the picture and its alt text to the new card.
- **The price on the card,** beside the post's: "the alt text adds $0.005" ("Media Metadata", $0.005 per request), and
  "X's pricing page doesn't list the picture upload's price". The budget counts the alt text, and the upload once its
  price is set (`X_POSTS.priceUsd.mediaUpload`, empty until you read it in X's Developer Console).
- **Posting (only while `X_POSTS.post` is on):** the stored picture goes up to X (`POST /2/media/upload`,
  `tweet_image`), then its alt text (`POST /2/media/metadata`), then the post with the picture attached
  (`media.media_ids`). The upload is logged (`media_uploaded`) with its cost as priced. If X refuses the picture,
  nothing is posted and the card says why.

## Not confirmed (2026-12-09)

- **What X charges for a picture upload.** X's pricing page (docs.x.com/x-api/getting-started/pricing) has no upload
  row and says "View current rates in the Developer Console". developer.x.com's pricing page answers "402 Payment
  Required". **Owner:** read it in the console, and I'll set `mediaUpload`.
- **Whether X drops the link card when a post has a picture.** X's cards documentation (developer.x.com, help.x.com)
  answers "402" or "403", and docs.x.com has no cards page. The preview assumes X shows the picture and may not show the
  card, and says so. The first real post with a picture and a link will show which.
- **Which call the "Media Metadata" row covers.** The page lists "Media Metadata" at $0.005 per request but doesn't
  name the endpoint. I take it to be the alt text's (`POST /2/media/metadata`). The console will confirm it.
- **Whether a post with a picture costs "Post: Create (with URL)".** The pricing page doesn't say. The card prices a
  post with a link at $0.20 and one without at $0.015, as before.

## Privacy

**No Privacy line changes, in my reading.**
- The pictures are the team's own, proposed in Discord.
- They're kept by Cloudflare (R2), which Privacy §7 already names for "the pictures and audio".
- X receives them as part of the post, which #298's §7 line covers: "X receives the posts our team approves…".
- Reading a link's card sends nothing about any reader.

If a team member proposes someone else's published picture, it's already public, under the licence.

## The migration

`supabase/migrations/NEXT_x_posts_pictures.sql`. **Not applied.** Per the owner, it goes to Claude to test before the
owner applies it. Tested on PGlite against main's migrations through 0064, in `npm run test:x-posts`:
- the dry run changes nothing; the migration applies twice;
- the read-back passes and keeps nothing;
- rights unchanged;
- five planted faults each make the read-back fail;
- the undo puts back 0064's exact shape, freeze included.

## Lines to reread (all DRAFT)

**`/xpost`, new options**
1. picture: "A picture to post with it (one for now)"
2. alt: "Alt text: what the picture shows, for people who can't see it"

**`/xpicture`**
3. "Change the picture on a card, or take it off"
4. card: "The card's number (at the foot of the card)"
5. picture: "The new picture"
6. alt: "Its alt text: what the picture shows"
7. take-off: "Take the picture off instead"

**The card**
8. At its foot: "… · Card {n}"
9. "Picture changed by {name}. Approvals start again." / "Picture taken off by {name}. Approvals start again."
10. Beside the price: "the alt text adds $0.005 ("Media Metadata" on X's pricing page)" and "X's pricing page doesn't
    list the picture upload's price" (owner, 2026-12-09: say where it comes from)

**The preview**
11. Title: "Preview: how the post may look on X"
12. Foot: "A preview. X has the final say on how the post looks."
13. "X will make its own card for this link when the post goes out."
14. "With a picture, X shows the picture; the link stays in the words as a link, and X may not show its card."

**The edit box**
15. "Alt text for the picture (optional)"

**Replies only the clicker sees**
16. "The picture couldn't be used: {reason}. Nothing was made." The reasons:
    - "GIFs aren't supported yet; use a JPEG, PNG or WebP"
    - "use a JPEG, PNG or WebP"
    - "animated pictures aren't supported yet"
    - "it isn't a picture the site can read"
    - "it can't be made small enough for X"
    - "it is over 25 MB"
    - "Discord's copy couldn't be read"
17. "The alt text is longer than X allows (1000 characters)." / "Alt text goes with a picture: attach one too."
18. "Picture changed. Approvals start again." / "Picture taken off. Approvals start again."
19. "Attach a picture, or choose take-off to take the picture off." / "There's no card {n}."
20. "Pictures can't be kept right now (the site's private storage isn't set up). Propose it without the picture, or tell
    Nate."
21. "Only {name} can change this card's picture: {name} proposed it. To suggest one, reply in the channel with it."

## Checks

- `npm run test:x-posts`: 236 passed, 0 failed. It covers:
  - **The picture:** shrinking a 6000 × 4000 picture to fit X, and refusing a GIF, an SVG and non-pictures.
  - **The fetch's guards:** http, addresses, localhost, internal names, other ports, the attachment-host allowlist,
    private addresses, DNS rebinding, a redirect to a private address, and the size cap.
  - **The link card:** its tags, an absolute image, decoded entities, a failure, and which link it's for.
  - **`/xpost` with a picture:** "thinking…" then the card; the private store; sha256 and size; read once; the log; the
    preview's title, author, words, signed picture and footer; the price line; the card number; nothing sent to X with
    posting off.
  - **The signed link:** the right picture byte for byte; 404 for a wrong signature, another card or none; a reset
    token; an old link after a change.
  - **Refused pictures:** a GIF, text, a host other than Discord, alt text too long or without a picture, and no
    storage. Nothing is made in each case.
  - **The preview's link card:** shown when there's no picture; "X will make its own" when the page can't be read; not
    drawn with a picture.
  - **`/xpicture`:** who may use it; the approvals reset; the card's note; the old link stops; take-off; the missing
    picture and missing card replies.
  - **Alt text in the edit box:** shown only with a picture, and saving it resets the approvals.
  - **Posting on, against a stand-in X:** the upload, then the alt text, then the post with the media id; the cost
    logged.
  - **The freeze:** a posted card's picture, in the code and in the database.
  - **Delete and redraft:** carries the picture.
  - **The network:** every interaction in the test reads pages and pictures through a stand-in; nothing is fetched from
    the network.
- `tsc --noEmit`: exit 0, under the heavy lock.
- Not run: `next build` and a local `check:principles`. The disk had 6 GB free, then 4 GB (below the 5 GB line); other
  sessions are using it.

## Principles

- **P4:** pass. Nothing reaches X without the approvals, and a posted card, picture included, can't change.
- **P6:** pass. The site's pages make no new outside requests: the server reads the link's page and Discord's
  attachment, and Discord loads the picture from the site.
- **P1, P2:** pass. The pictures are the team's own, not generated by the site, and the words are the proposer's.
- **P5:** concern, unchanged. The team shares what it chooses.
- **P3, P7, P8:** not touched.
