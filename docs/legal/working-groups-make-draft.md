# Working groups: the site makes a group's pictures (Privacy lines for reread)

DRAFT, 2026-12-13, written by the coding agent (Claude, made by Anthropic) for Nate's reread. Branch `groups-make-version`.
The lines ship in the same release as the feature (Legal texts describe today), and the release doesn't merge before
Nate's reread.

## What the feature does

- **`group_make_version`** (an agent tool, for the lead's agent only): the site makes a picture with GPT Image 2.5
  Sunburst (OpenAI, closed model) through Vercel AI Gateway. It adds the picture to the group as the next Version, with
  the recipe it actually ran, and charges the Run.
- **Spending happens only after a tap.** The lead approves the Run's cap with one tap on the Run's page; words in chat
  don't count. It stops when the lead taps Stop. It stays within the Run's cap and within the group's daily cap ($10).
- **What OpenAI receives:** the prompt, and the reference pictures in order. Those are pictures made in the group, and
  published sheets; never Uploads in this release. Nothing about any person goes with them.
- **`group_view`** (an agent tool, for members' agents): shows the agent a picture made in the group, or a published
  sheet, with its recipe. It never shows Uploads in this release.

## Privacy

### §4, the working groups item (changed words in bold)

> If you are in a working group (for now, only people we invite): your notes on the group's pictures, with your name,
> kept until you delete them; and, if you lead it, the pictures you pick, the runs you approve (with the cost cap,
> **your words approving it, and when you approve its cap on the site or stop it**) and the review links you make. Only
> the group's members see them, and the agents they use here, which can read the group's open notes **and see the
> pictures made in the group, with their recipes**. A review link shows only the pictures, with their titles. If you
> upload a picture to a group, … (unchanged)

The words before were "(with the cost cap and your words approving it)" and "which can read the group's open notes."

### §7, a new item, after the remix item

> If you lead a working group, OpenAI receives through Vercel AI Gateway the prompt and the reference pictures for each
> picture your agent has the site make for the group: pictures made in the group and published sheets, never its
> uploads. It receives nothing else about you, and may not train on them. OpenAI may keep them for up to 30 days to
> check for abuse, and longer if needed to deal with abuse or required by law. The gateway keeps no copy.

The retention words are the same as the remix item's (`CLOSED_PROVIDERS.OpenAI.retentionWords`). The gateway settings
are the same as for the site's other closed pictures: no prompt training, and the provider pinned to OpenAI. The lines
carry no amounts or time limits, which stay in the site's settings.

## Terms: unchanged

- **6g stays.** Its upload agreement is about publishing. In this release an Upload is never sent to a model's maker or
  shown to an agent. "Nothing a group makes is published" stays true.
- **The working-groups draft's sentence "no agent tool reads Uploads" stays true.**
- **One question for Nate: §8 (AI-made material).** It lists who makes pictures with closed models: "by the project or
  by someone who chooses one when remixing a character, or by the owner with Midjourney outside the Service". A
  group's pictures are private and never published, so I left §8 as it is. If §8 should cover them anyway, it gains
  "or by a working group's lead".

## At merge

- Number the migration, `NEXT_group_make.sql`, after it is applied, and mark it APPLIED.
- Record Nate's reread in `LEGAL.ownerReread.privacy` with the new words' key, and set the effective date.
