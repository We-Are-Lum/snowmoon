# Attribution

*Snowmoon* was written by Vitalik Buterin and released under the GNU General
Public License v3. Source: https://vitalik.eth.limo/snowmoon/

This project is an independent adaptation. It is not affiliated with or
endorsed by the author.

Source: https://github.com/We-Are-Lum/snowmoon. The licence of each part is in `LICENSING.md`.

## Styles

The hand-device screen, dateline and lyric-card styles in `src/styles/device-view.css` are adapted from the source
edition's stylesheet (GPL v3).

## Fonts

The site is set in Crimson Pro, DM Mono and Instrument Sans, each under the SIL Open Font License 1.1. The files and
their licences are in `src/fonts/`.

## The author's reading of the license

The author has said that he reads GPL v3 to mean that anyone may adapt the
book, but must open-source the pipeline used to make the adaptation: AI
prompts, scripts, task-specific harness, and other non-commodity materials.
From the book's index page (https://vitalik.eth.limo/snowmoon/):

> Yes, I said GPL v3, not CC-BY-SA. My legal theory, which Kimi K3 says is
> plausible, is that you are free to go turn it into a movie or a vibe-coded
> anime or whatever, but if you do that, you are required to open-source the
> pipeline (AI prompts, scripts, task-specific harness, etc) and other
> non-commodity materials that you used to make it so that other people can
> build on top of your work.

That is his own stated reading, and it has not been tested.

## Narration

The narration of all 32 chapters is synthetic speech from Kokoro-82M
(https://huggingface.co/hexgrad/Kokoro-82M, revision `f3ff357`), using the
stock voice `af_heart`. No real person's voice was cloned or imitated.

- The model card's license line is `license: apache-2.0`. The `kokoro` and
  `misaki` libraries are also Apache-2.0.
- The audio is published under GPL-3.0.

The script is `scripts/narrate.py`. Pronunciations are in
`content/snowmoon/pronunciation.json`, including the rule used to read
Dzegoban, and the spoken descriptions of screens and figures are in
`content/snowmoon/read-aloud/`.

## Images

Illustrations were made with FLUX.2 [klein] 4B
(https://huggingface.co/black-forest-labs/FLUX.2-klein-4B, revision
`e7b7dc2`), whose model card's license line is `license: apache-2.0`, run
through mflux (MIT). A picture made with another model names it and its maker
in its recipe. Prompts, style guides and character profiles are in
`content/snowmoon/designs/` and `content/snowmoon/illustrations/`, and the
script is `scripts/illustrate.py`.
The book barely describes how its characters look, so every character
profile is an invention.
