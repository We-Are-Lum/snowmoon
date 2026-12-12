import Link from 'next/link';
import { IMAGE_WORDING } from '~/lib/images/wording';
import { seededInImage } from '~/lib/images/sheet-images';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Fragment, type CSSProperties } from 'react';
import { blockId, chapterDateline, chapterNumbers, loadChapter } from '~/lib/book';
import { blockFacts, labelRange, type BlockFacts } from '~/lib/reading';
import { figureMinWidth, renderMarkdown, renderScreen, screenBasePx, type ScreenSource } from '~/lib/render';
import { DEFAULT_TEMPLATES } from '~/templates';
import { REPO_URL, WORK } from '~/lib/config';
import { loadNarration } from '~/lib/narration';
import { loadIllustrations } from '~/lib/illustrations';
import { hiddenSeeded } from '~/lib/admin-hidden';
import { shownAdditions, shownReplacements } from '~/lib/chapter-pictures/read';
import { AdminAddHere, AdminChangePicture } from '~/components/reader-picture-admin';
import { addedPictures, withReplacements, type AddedIllustration } from '~/lib/chapter-pictures/view';
import { recipePath } from '~/lib/chapter-pictures/shared';
import { LocalDate } from '~/components/local-date';
import { CHALLENGE_MODELS } from '~/lib/challenge/models';
import { AdminHide } from '~/components/admin-hide';
import { QuoteShare, type ShareImage } from '~/components/quote-share';
import { ChapterView } from '~/components/chapter-view';
import { AiLabel, RecipeLink } from '~/components/recipe-sheet';
import { AI_LABEL, NOT_AUTHOR_VISIBLE, REVIEWED_MARK } from '~/lib/ai-declared';
import { AddImageButton } from '~/components/reader-images';
import { InfoLabel } from '~/components/info-label';
import { LABELS } from '~/lib/labels';
import { ReadingRecord } from '~/components/reading-record';
import { ChapterSummary } from '~/components/chapter-summary';
import { LiveScreen } from '~/components/live-screen';
import { adaptationsCiting as citing } from '~/lib/adaptations';
import { ADAPTATIONS } from '~/lib/config';

// No "cited in" marks in the reader while ADAPTATIONS.inReader is off.
const adaptationsCiting: typeof citing = (...a) => (ADAPTATIONS.inReader ? citing(...a) : []);
import type { Block } from '~/lib/book';

type Props = { params: Promise<{ n: string }> };

/** Block indexes in display order: an opening heading + dateline pair shows the dateline first. */
function displayOrder(blocks: Block[]): number[] {
  const order = blocks.map((_, i) => i);
  if (blocks[0]?.kind === 'heading' && blocks[1]?.kind === 'dateline') [order[0], order[1]] = [1, 0];
  return order;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return chapterNumbers().map((n) => ({ n: String(n) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Chapter ${(await params).n}` };
}

/** "Scene 2 · ¶ 9–31", shown at the end of each scene. */
function sceneLabels(blocks: Block[], facts: BlockFacts[]): Map<number, { label: string; start: number; end: number }> {
  const out = new Map<number, { label: string; start: number; end: number }>();
  let first: number | null = null;
  let last: number | null = null;
  let lastIdx = -1;
  // The scene's first eight labelled blocks: what "+ Add an image" opens on (decision 5: up to 8).
  let span: number[] = [];
  const close = (scene: number) => {
    if (first !== null && last !== null) out.set(lastIdx, { label: `Scene ${scene} · ${labelRange(first, last)}`, start: span[0], end: span[Math.min(span.length, 8) - 1] });
    first = last = null;
    span = [];
  };
  blocks.forEach((b, i) => {
    const f = facts[i];
    if (b.kind === 'break') close(f.scene - 1);
    if (f.label !== null) {
      first ??= f.label;
      last = f.label;
      lastIdx = b.idx;
      span.push(b.idx);
    }
  });
  close(facts[facts.length - 1]?.scene ?? 1);
  return out;
}

/** The share sheet's pictures: the edition's, then any added after the same block, in the chapter's order. */
function shareImages(images: { id: string; idx: number; url: string; alt: string }[], added: AddedIllustration[]): ShareImage[] {
  const all: ShareImage[] = [...images.map(({ id, idx, url, alt }) => ({ id, idx, url, alt })), ...added.map(({ id, idx, url, alt }) => ({ id, idx, url, alt, added: true as const }))];
  return all.sort((a, b) => a.idx - b.idx || Number(!!a.added) - Number(!!b.added));
}

export default async function ChapterPage({ params }: Props) {
  const n = Number((await params).n);
  const chapter = loadChapter(n);
  if (!chapter) notFound();
  const facts = blockFacts(chapter.blocks);
  const scenes = sceneLabels(chapter.blocks, facts);
  const narration = loadNarration(n);
  // Seeded images an admin hid (owner, 2026-10-29) aren't shown.
  const hidden = await hiddenSeeded();
  // A picture an admin redid and kept (owner, 2026-11-18, option B) shows in place of the committed file, with who and
  // when; without one (or before 0042_chapter_picture_versions is applied) the committed file shows, as before.
  const replaced = await shownReplacements();
  const modelName = (id: string) => CHALLENGE_MODELS.find((m) => m.allowlistId === id)?.name ?? id;
  const images = withReplacements(loadIllustrations(n).filter((im) => !hidden.has(im.id)), replaced, modelName);
  const imageAt = new Map(images.map((im) => [im.idx, im]));
  // Pictures admins added while reading (owner, 2026-11-19), each after its block; before the additions migration, none.
  const added = addedPictures(n, await shownAdditions(), replaced, hidden, modelName);
  const addedAt = new Map<number, AddedIllustration[]>();
  for (const a of added) addedAt.set(a.idx, [...(addedAt.get(a.idx) ?? []), a]);
  // The first picture on the page says "not by the author" where it can be seen (owner, 2026-10-15); readers' strips then don't.
  const firstImageIdx = displayOrder(chapter.blocks).map((i) => chapter.blocks[i]).find((b) => imageAt.has(b.idx))?.idx ?? null;
  // Figures the site can play: the c4-b5 board runs the rule recovered from it on /minpentai/rule.
  const PLAYABLE: Record<string, string> = { 'c4-b5': '/minpentai/rule' };
  // Voting screens the reader can try (src/templates/live.ts). One "Draft wording" line per
  // page: on the first of them.
  const liveSlider = (b: Block, source: ScreenSource) =>
    source.from === 'template' ? (DEFAULT_TEMPLATES.find((t) => t.id === source.templateId)?.live?.(b) ?? null) : null;
  const firstLive = chapter.blocks.find((b) => (b.kind === 'screen' || b.kind === 'figure') && liveSlider(b, renderScreen(b, DEFAULT_TEMPLATES).source))?.idx;

  return (
    <ChapterView
      chapter={n}
      dateline={chapterDateline(chapter)}
      chapters={chapterNumbers().map((k) => ({ n: k, dateline: chapterDateline(loadChapter(k)!) }))}
      narration={
        narration
          ? { label: narration.label, recipe: narration.recipe, url: narration.url, duration: narration.duration, cues: narration.cues }
          : null
      }
      images={[...images.map(({ id, idx, url, alt, recipe, reviewed }) => ({ id, idx, url, alt, recipe, ...(reviewed ? { reviewed } : {}) })), ...added.map(({ id, idx, url, alt, recipe }) => ({ id, idx, url, alt, recipe }))].sort((a, b) => a.idx - b.idx)}
      labels={Object.fromEntries(chapter.blocks.map((b, i) => [b.idx, facts[i].label]).filter(([, l]) => l !== null))}
    >
    <article className="page chapter" data-chapter={n} data-setting={facts.find((f) => f.setting)?.setting ?? undefined}>
      {/* The prototype sets the dateline above the chapter heading; the book's order (heading, then
          dateline) is unchanged in the text and the narration. Only that opening pair is swapped. */}
      {displayOrder(chapter.blocks).map((i) => {
        const b = chapter.blocks[i];
        const id = blockId(n, b.idx);
        const f = facts[i];
        const common = {
          id,
          'data-setting': f.setting ?? undefined,
          'data-label': f.label ?? undefined,
        };
        let el;
        if (b.kind === 'break') {
          el = <hr {...common} className="block break" />;
        } else if (b.kind === 'screen' || b.kind === 'figure') {
          const { html, source } = renderScreen(b, DEFAULT_TEMPLATES);
          const live = liveSlider(b, source);
          const minWidth = b.kind === 'figure' ? figureMinWidth(b) : null;
          const style = { '--screen-base': `${screenBasePx(b)}px`, ...(minWidth ? { '--fig-min': `${minWidth}px` } : {}) } as CSSProperties;
          el = (
            <figure {...common} className={`block ${b.kind}`} style={style} data-source={source.from}>
              {live ? (
                <LiveScreen html={html} slider={live} draftLine={b.idx === firstLive} />
              ) : (
                <div dangerouslySetInnerHTML={{ __html: html }} />
              )}
              {/* Owner ruling, 2026-10-09: the book's own drawing gets no marker; a template's gets "Redrawn ⓘ". */}
              {source.from === 'template' && (
                <figcaption className="block-caption">
                  <InfoLabel
                    word={LABELS.redrawn.word}
                    kind="redrawn"
                    declaration={LABELS.redrawn.declaration}
                    title={LABELS.redrawn.title}
                    body={LABELS.redrawn.body(source.templateId)}
                    links={[{ href: `https://vitalik.eth.limo/snowmoon/html/chapter-${n}.html`, label: LABELS.redrawn.original, external: true }]}
                  />
                </figcaption>
              )}
              {PLAYABLE[id] && (
                <Link className="play-figure" href={PLAYABLE[id]}>
                  Play this figure
                </Link>
              )}
            </figure>
          );
        } else {
          const Tag = b.kind === 'paragraph' ? 'p' : 'div';
          // A paragraph an adaptation cites ends with a small mark linking to it.
          const marks =
            b.kind === 'paragraph'
              ? adaptationsCiting(n, b.idx)
                  .map((s) => ` <a class="cite-mark" href="/adaptations/${s.slug}" title="Cited in ${s.title}" aria-label="Cited in ${s.title}">◆</a>`)
                  .join('')
              : '';
          el = <Tag {...common} className={`block ${b.kind}`} dangerouslySetInnerHTML={{ __html: renderMarkdown(b) + marks }} />;
        }
        const scene = scenes.get(b.idx);
        const image = imageAt.get(b.idx);
        // Blocks that can't carry an inline mark (quotes, screens, figures) get a line instead.
        const citedBy = b.kind === 'paragraph' ? [] : adaptationsCiting(n, b.idx);
        return (
          <Fragment key={id}>
            {el}
            {citedBy.length > 0 && (
              <p className="cited-by">
                ↳ cited in{' '}
                {citedBy.map((seed, i) => (
                  <Fragment key={seed.slug}>
                    {i > 0 && ', '}
                    <Link href={`/adaptations/${seed.slug}`}>{seed.title}</Link>
                  </Fragment>
                ))}
              </p>
            )}
            {image && (
              <figure className="seed-image" data-for={id} {...(image.replaced ? { 'data-replaced': image.replaced.versionId, 'data-recipe-url': recipePath(image.replaced.versionId) } : {})}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={image.alt} width={image.width} height={image.height} loading="lazy" data-zoom="" tabIndex={0} />
                <figcaption className="block-caption">
                  ¶ {f.label} · {image.replaced ? <AiLabel kind="image" text={AI_LABEL.image} view={image.replaced.view} /> : <AiLabel kind="image" text={AI_LABEL.image} file={image.recipe} item={image.id} />}
                  {/* A redo an admin kept: who and when, and the model with its maker (principles 3 and 5). DRAFT wording. */}
                  {image.replaced && (
                    <span className="seed-replaced">
                      {' · '}
                      {image.replaced.by} · <LocalDate iso={image.replaced.at} /> · {image.replaced.model}
                      {/* A redo made from the original: the original's recipe too (Nate, 2026-12-08). DRAFT wording. */}
                      {image.replaced.original && (
                        <>
                          {' · '}Made from <RecipeLink file={image.replaced.original.recipe} item={image.id}>the original</RecipeLink>
                          {image.replaced.original.lettering && <> (<RecipeLink file={image.replaced.original.lettering} item={image.id}>its lettering</RecipeLink>)</>}
                        </>
                      )}
                    </span>
                  )}
                  {b.idx === firstImageIdx && <span className="ai-not-author"> · {NOT_AUTHOR_VISIBLE}</span>}
                  {/* The owner's image review (2026-10-23): shown only once the owner allows it (ILLUSTRATION_CHECK.reviewMarkPublic). */}
                  {image.reviewed && <span className="seed-reviewed"> · {REVIEWED_MARK}</span>}
                  <AdminHide kind="seeded" id={image.id} />
                  <AdminChangePicture chapter={n} jobId={image.id} />
                  {image.lettering && (
                    <>
                      {' · '}
                      <RecipeLink file={image.lettering} item={image.id}>
                        Lettering
                      </RecipeLink>
                    </>
                  )}
                  {/* Sheets as text (2026-10-10): who and where, from published.json, each linking to its sheet. */}
                  {(() => {
                    const inImage = seededInImage(image.id);
                    return inImage.length > 0 ? (
                      <span className="seed-in-image" data-in-image="">
                        {' · '}
                        {IMAGE_WORDING.designs.sheets.inThisImage}:{' '}
                        {inImage.map((x, k) => (
                          <Fragment key={x.href}>
                            {k > 0 && ' · '}
                            <Link href={x.href}>{x.name}</Link>
                          </Fragment>
                        ))}
                      </span>
                    ) : null;
                  })()}
                </figcaption>
              </figure>
            )}
            {(addedAt.get(b.idx) ?? []).map((a) => (
              <figure key={a.id} className="seed-image added-image" data-for={id} data-added={a.id} data-replaced={a.replaced.versionId} data-recipe-url={recipePath(a.replaced.versionId)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt={a.alt} width={a.width} height={a.height} loading="lazy" data-zoom="" tabIndex={0} />
                <figcaption className="block-caption">
                  ¶ {f.label} · <AiLabel kind="image" text={AI_LABEL.image} view={a.replaced.view} />
                  {/* A picture an admin added: who and when, and the model with its maker. DRAFT wording. */}
                  <span className="seed-replaced">
                    {' · '}
                    {a.replaced.by} · <LocalDate iso={a.replaced.at} /> · {a.replaced.model}
                  </span>
                  <AdminHide kind="seeded" id={a.id} />
                  <AdminChangePicture chapter={n} jobId={a.id} />
                </figcaption>
              </figure>
            ))}
            {/* Admins only: add a picture after this block (owner, 2026-11-19). Nothing for anyone else. */}
            {(b.kind === 'paragraph' || b.kind === 'quote') && <AdminAddHere chapter={n} after={b.idx} label={f.label} />}
            {/* Scene lines are hidden (owner, 2026-10-09); only the add-image button stays, where it shows. */}
            {scene && (
              <div className="scene-label" data-scene={scene.label}>
                <AddImageButton chapter={n} start={scene.start} end={scene.end} />
              </div>
            )}
          </Fragment>
        );
      })}
      <ReadingRecord chapter={n} />
      {/* Open by default (owner, 2026-11-17: spoilers no longer matter; principle 9 retired). */}
      <ChapterSummary chapter={n} />
      {/* Board 1b (there is no chapter menu yet): a private thread about this chapter. */}
      <Link className="ask-chapter" href={`/assistant?chapter=${n}`}>
        Ask about this chapter
      </Link>
      <nav className="chapter-nav" aria-label="Chapters">
        {n > 1 ? <Link href={`/chapter/${n - 1}`}>← Chapter {n - 1}</Link> : <span />}
        <Link href="/">Contents</Link>
        {n < WORK.chapters ? <Link href={`/chapter/${n + 1}`}>Chapter {n + 1} →</Link> : <span />}
      </nav>
      <a className="provenance" href={chapter.source_url}>
        Text from the source edition, fetched {chapter.fetched_at} · GPL v3
      </a>
      {/* The narration's credit and recipe, in the page as served (principle 1; check:principles P1d). One short line. */}
      {narration && (
        <p className="provenance narration-credit">
          <AiLabel kind="voice" text={AI_LABEL.voice} file={narration.recipe} />
        </p>
      )}
      {/* The share sheet offers the chapter's pictures, the ones admins added included (owner, 2026-11-21), in the chapter's order. */}
      <QuoteShare chapter={n} images={shareImages(images, added)} />
    </article>
    </ChapterView>
  );
}
