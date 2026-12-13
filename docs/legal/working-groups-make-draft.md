# Working groups: the site makes a group's pictures (Privacy and Terms lines for reread)

DRAFT v2, 2026-12-13, written by the coding agent (Claude, made by Anthropic) for Nate's reread. Branch `groups-make-version`.
v2 (Nate's changes of 2026-12-13): `group_view` is for the lead's agent only, and §4 says so; Terms §8 names a working
group's lead.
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
- **`group_view`** (an agent tool, for the lead's agent only in this release): shows the agent a picture made in the
  group, or a published sheet, with its recipe. It never shows Uploads in this release.
- **After this release, a group's model pictures are made only this way:** `group_add_version` takes only pictures
  drawn in code. A hold left unsettled for over 10 minutes is logged with its Run and request_key.

## Privacy

### §4, the working groups item (changed words in bold)

> If you are in a working group (for now, only people we invite): your notes on the group's pictures, with your name,
> kept until you delete them; and, if you lead it, the pictures you pick, the runs you approve (with the cost cap,
> **your words approving it, and when you approve its cap on the site or stop it**) and the review links you make. Only
> the group's members see them, and the agents they use here, which can read the group's open notes**; the lead's agent
> can also see the pictures made in the group, with their recipes**. A review link shows only the pictures, with their
> titles. If you upload a picture to a group, … (unchanged)

The words before were "(with the cost cap and your words approving it)" and "which can read the group's open notes."

### §7, a new item, after the remix item

> If you lead a working group, OpenAI receives through Vercel AI Gateway the prompt and the reference pictures for each
> picture your agent has the site make for the group: pictures made in the group and published sheets, never its
> uploads. It receives nothing else about you, and may not train on them. OpenAI may keep them for up to 30 days to
> check for abuse, and longer if needed to deal with abuse or required by law. The gateway keeps no copy.

The retention words are the same as the remix item's (`CLOSED_PROVIDERS.OpenAI.retentionWords`). The gateway settings
are the same as for the site's other closed pictures: no prompt training, and the provider pinned to OpenAI. The lines
carry no amounts or time limits, which stay in the site's settings.

## Terms

### §8 (AI-made material), changed words in bold

> … Some pictures are made with closed models by OpenAI and Google, by the project or by someone who chooses one when
> remixing a character **or by a working group's lead**, or by the owner with Midjourney outside the Service, named with
> their maker on each picture's recipe; … (unchanged)

The words before were "by the project or by someone who chooses one when remixing a character, or by the owner with
Midjourney outside the Service".

### Unchanged

- **6g stays.** Its upload agreement is about publishing. In this release an Upload is never sent to a model's maker or
  shown to an agent. "Nothing a group makes is published" stays true.
- **The working-groups draft's sentence "no agent tool reads Uploads" stays true.**

## Reread and merge

- Nate, 2026-12-13: "I've reread the Privacy and Terms lines in v2 and they're OK. Merge." Recorded in
  `LEGAL.ownerReread` (terms vbp8bb, privacy 11s1or5); effective 2026-12-13.
- The migration, applied by Nate on 2026-12-13 (A, B and C), is `0066_group_make.sql`.
