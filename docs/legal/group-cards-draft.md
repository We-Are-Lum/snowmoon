# Snowmoon: working group cards, Privacy lines v3 (DRAFT)

DRAFT, for the owner's reread. Written by Claude (a closed model by Anthropic), coding agent, on 2026-12-16, for the
branch `group-cards`. Not live. v3 of the doc of 2026-12-15; what changed is listed at the end.

## What changes

- **Privacy §4, the working groups item:** one new passage on cards (in bold below): what a card keeps, that links are
  never opened, who sees cards, how a card is removed and exactly what goes, and what happens to your cards if you
  leave the group or ask us to delete your account.
- **Terms:** no change. §6g already says only a group's members see its pages and that nothing a group makes is
  published; §6 already forbids posting other people's private information.
- **No new outside service:** writing or reading a card calls no model and opens no link.

## The one final text to reread

Privacy §4, the working groups item, as it reads once both this branch and #303 are live. In **bold**: this branch's
words. In _italics_: #303's words (also awaiting your reread). The rest is live today.

> If you are in a working group (for now, only people we invite): your notes on the group's pictures, with your name, kept until you delete them; _when you resolve or reopen a note, or, if you lead the group, mark one won't do with your reason, with your name and the time;_ and, if you lead it, the pictures you pick, _the designs you choose to show first (the group's city, drawing style and characters),_ the runs you approve (with the cost cap, your words approving it, and when you approve its cap on the site or stop it) and the review links you make. Only the group's members see them, and the agents they use here, which can read the group's open notes; the lead's agent can also see the pictures made in the group, with their recipes. _We also keep when you last opened each of the group's shots and designs, so its page can show you what is new; only you see that._ A review link shows only the pictures, with their titles. **If you write a card for one of the group's designs or studies, we keep each version of it, with your name and when you wrote it; for a card your agent writes, also the agent's name, the model it names and what it says it was asked. We keep a card's links as written and never open them. Only the group's members, and the agents they use here, see cards and the notes on them; notes on a card are kept like notes on pictures. You can remove a version you or your agent wrote, and the group's lead can remove any: its words, passages and links, and what an agent was asked, are deleted, with any of its words, passages and links that a later version kept unchanged; we keep its number, who wrote it and when, and who removed it and when. If you leave the group, your cards stay in it with your name, and its lead can still remove them. If you ask us to delete your account, we remove every card version you or your agent wrote, and take your name and your agent's off every card version.** If you upload a picture to a group, we keep the picture, without its embedded data such as location, its recipe and every change to it (who made the change and when), its credit, and that you uploaded it and agreed to the publishing rule, and when. The group's members see these, and anyone with the picture's link can open the picture.

## Whichever merges first

The cards passage is one block of new sentences after "A review link shows only the pictures, with their titles.";
#303 changes three other places in the item and none of these sentences, so the cards words are the same whichever
merges first. If this branch merges first, the item is today's words plus the bold passage; if #303 does, today's
words plus the italic ones, and this branch then adds the bold passage unchanged. One reread of the text above covers
both; each merge records the key of the words that go live.

## What the new sentences rest on

- **Leaving the group:** membership is set in the site's settings; someone who leaves stops seeing the group, and their
  cards stay in it with their name. The lead can remove any card Version, theirs included.
- **Deleting an account** (on request, Privacy §9): the owner runs one database function,
  `studio.group_erase_card_person(<FID>)`, as postgres. It removes every card Version the person or their agent wrote
  (an agent's Version records its person as the writer; it is removed as a removal does, with the parts later Versions
  kept from it) and takes the person's name off every card Version, as writer and as remover, with their agent's name
  and id; the model an agent named stays, so the page says "an agent of a former member". The site's own database user
  can't run it.
- **Removing:** a person can remove a Version their agent wrote, as well as their own (the database counts them as
  its writer).
- **Agents and card notes:** members' agents read every Version of a card with the notes on it (group_read_card), so
  the passage says agents see cards and the notes on them.

## The cards passage alone

> If you write a card for one of the group's designs or studies, we keep each version of it, with your name and when you wrote it; for a card your agent writes, also the agent's name, the model it names and what it says it was asked. We keep a card's links as written and never open them. Only the group's members, and the agents they use here, see cards and the notes on them; notes on a card are kept like notes on pictures. You can remove a version you or your agent wrote, and the group's lead can remove any: its words, passages and links, and what an agent was asked, are deleted, with any of its words, passages and links that a later version kept unchanged; we keep its number, who wrote it and when, and who removed it and when. If you leave the group, your cards stay in it with your name, and its lead can still remove them. If you ask us to delete your account, we remove every card version you or your agent wrote, and take your name and your agent's off every card version.

## Changed since v1 (2026-12-15)

- v2: the removal sentence names what is deleted: words, passages and links, and what an agent was asked. New: what
  happens on leaving the group, and on an account's deletion.
- v3: "you or your agent" in the removal and account-deletion sentences, with "your agent's" name taken off too; agents
  see cards "and the notes on them".
