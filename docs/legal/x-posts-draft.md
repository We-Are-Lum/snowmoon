# X posts, release 2: Privacy (reread 2026-12-07)

Written by a coding agent (Claude, made by Anthropic) on 2026-12-07 for Nate's reread. **Reread by Nate on 2026-12-07**
("My reread of the 69 lines … is OK, including item 1, the Privacy §7 line"); no §10 announcement ("no reader's data
goes to X"). Posting is on in the PR from then; it merges after the X values are in Vercel and the redeploy. Branch `x-posts-post`
(release 2, stacked on `x-posts`, PR #246). Plan: `docs/proposals/x-posts.md`; go-live: `docs/proposals/x-posts-go-live.md`.

The line under **Ships with release 2** is in `src/lib/legal.ts` on the branch, with Nate's reread recorded (P6k). Posting
(`X_POSTS.post`) is on in the same PR, so the line and posting go live together (legal texts describe today).
`check:principles` P6ad refuses posting on without the line.

## Ships with release 2

### Privacy §7, Outside services and what they receive: a new item, before the "report" or "share" item

> X receives the posts our team approves for the project's X account, @snowmoon_party, which are public there under
> its terms.

Why each part is true on the day it ships:
- *X receives the posts*: with `X_POSTS.post` on, the server sends X the text (and link) of a card once it is
  approved, through X's API (`src/lib/x-posts/apis.ts`), and asks X to delete a post on Delete from X. Nothing else of
  ours goes to X: no reader's account, no file, no picture (X fetches the linked page's card picture itself, as for any
  link).
- *our team approves*: a post goes out only after 3 people with the team role in Discord approve, one of them Nate,
  Garance or Luis (`src/lib/x-posts/store.ts`, tested).
- *the project's X account, @snowmoon_party*: the only account the four values in Vercel can post as.
- *public there under its terms*: X posts are public, and X's terms govern them.

Not said, and why:
- **Discord.** In release 2 the site sends Discord only the team's own words (the card shows what a team member typed)
  and the team's names. No reader's data goes to Discord, so Privacy needn't name it. The Discord line comes back only
  with site suggestions, which would send a reader's name and a link to their work.
- **Privacy §6** (sharing what people publish, and deleting it when hidden) belongs to site suggestions, which stay off
  (`X_POSTS.suggest`). A team post may name someone's work in its own words; that is the team writing, as it might on
  any other account.
- **The team's Discord IDs and names** in the log are the team's, not readers'.
- **Terms:** no change. Nothing a reader does changes.

Open question for Nate:
- **The §10 announcement.** Privacy §10 says "A change to what is collected or where it is sent will also be announced
  on the Service." My reading: release 2 changes nothing about readers' data, so no announcement is due. The §7 line
  describes the team's own posts. If you want one anyway, say where it goes.

## Held (not in `src/lib/legal.ts`)

With site suggestions (a later release, not built), the plan's two lines:
- Privacy §6: "Our team may share what you publish on the project's X account, with your name and a link to it. If it
  is hidden here, we delete that post."
- Privacy §7: "Discord, where our team chooses posts for the project's X account, receives the name and link of work
  the site suggests sharing."
