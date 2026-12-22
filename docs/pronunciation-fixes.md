# Fixing a mispronunciation

The house narration (Kokoro-82M, stock voice af_heart) gets some words wrong. This is how a
wrong word is reported, and how a fix is recorded.

## 1. A report

Anyone can report a word, with no account on this site and nothing stored here:

- **In the reader**, the chapter player shows "Report a mispronunciation" for the paragraph
  being read. Inside a Farcaster app it opens the cast composer in the /snowmoon channel,
  prefilled with the chapter, the ¶ number and a link to the paragraph. Elsewhere it opens a
  prefilled GitHub issue in the public repository, `We-Are-Lum/snowmoon`, with the same details and
  the `pronunciation` label.
- **From a podcast app**, each episode description links to that chapter's report page,
  `/chapter/N/pronunciation`, which offers the same two routes for the chapter.

## 2. The entry

The fix is one entry in `content/snowmoon/pronunciation.json`:

- `word`, `respelling`, `phonemes` (misaki's American English set) and `override: true`, so the
  speech model is forced to say it that way;
- `match_case: false` for ordinary words, so "Breathed" at the start of a sentence is fixed too;
- `reviewed: true`, `reviewed_by: "FID 6786"`, `reviewed_on`, and a `note` that says what the
  default said, where the report and approval are, and which blocks were re-spoken.

## 3. Only the affected blocks re-spoken

Find every block whose spoken text contains the word (book text and the read-aloud
descriptions in `content/snowmoon/read-aloud/`), then:

    .venv/bin/python scripts/narrate.py --respeak c1-b3,c4-b86 --because "pronunciation: breathed"

This re-speaks those blocks only, with the same model, revision, voice and settings; refuses a
block whose spoken text did not change (the entry is missing or does not match); re-encodes
each block's web file (AAC, 64 kbps, mono); restitches each affected chapter from its existing
block audio; and records `respoken_at` and `respoken_because` on each block in the chapter's
narration recipe. Every other block keeps its audio, byte for byte.
