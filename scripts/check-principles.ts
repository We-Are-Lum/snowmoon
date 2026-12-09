/**
 * Checks for docs/principles.md. Each automated check is proven to fail on a
 * planted violation: for every check, a copy of its inputs gets one violation
 * injected, and the check must report it.
 *
 *   npm run check:principles -- --url=https://snowmoon.party   (exit 0: all ran and passed; 1: a failure or no --url; 2: none failed but some did not run)
 *   npm run check:principles -- --url=http://localhost:3000
 *   npm run check:principles -- --only=P6          one principle
 *
 * Exit 1 if any check fails or any proof does not fail. Database checks use an
 * in-memory Postgres (PGlite) with the migrations, plus the live database
 * (read-only) when STUDIO_DATABASE_URL is set. Page checks fetch the deployed
 * site; the third-party request check drives the local Chrome.
 */
import { p1cProblems } from './lib/p1c';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import postgres from 'postgres';
import { chromium } from 'playwright-core';
import * as cheerio from 'cheerio';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_TEMPLATES } from '../src/templates';
import { LiveScreen } from '../src/components/live-screen';
import { ADMINS, AGENTS, ASSISTANT, CHALLENGE, CHAT, CLOSED_PROVIDERS, IMAGES, REPO_URL, SIGN_IN_METHODS, SOCIAL_SIGN_IN, VOICE, imagesDailySpendCapUsd } from '../src/lib/config';
import { FLOW_FILE as VOICE_FLOW_FILE, ROUTE_FILE as VOICE_ROUTE_FILE, VOICE_PLANTS, voiceRun, voiceStatic } from './lib/voice-proof';
import { challengeOpenNow, entriesOpen } from '../src/lib/challenge/rules';
import { challengeVisibleTo } from '../src/lib/challenge/visibility';
import { rehearsalOn } from '../src/lib/challenge/rehearsal-switch';
import { NOTICE_REVIEW, currentNoticeItems, noticeKey } from '../src/lib/chat/notice';
import { LEGAL, MODEL_NOTICES, PRIVACY, TERMS, legalKey } from '../src/lib/legal';
import { LEARN_TEXT } from '../src/lib/minpentai/learn-text';
import { BOOK_TAG, NARRATION_MAX_WORDS, PERSON_TAG, parseBeats } from '../src/lib/script-beats';
import { MENTIONS_FILE, byMentionsThenName, mentionsFile } from './lib/character-mentions';
import { GLOSSARY_FILE, loadBlocks, verifyGlossary, type Glossary } from './lib/glossary';
import { LETTERING_POLICY_FILE, letteringLine, p8jProblems, type LetteredPicture, type LetteringRecord } from '../src/lib/images/lettering';
import { P8J_PLANTS, letteredPictures } from './lib/p8j';
import { p4aProblems } from './lib/p4a';
import { CHALLENGE_FILES as P5G_FILES, NOT_AN_ORDER, P5I_FILES, p5gProblems, p5iProblems } from './lib/p5g';
import { P5B_PLANTS, P5J_PLANTS, p5bProblems, p5jProblems } from './lib/p5b';
import { recipeProblems } from '../src/lib/chapter-pictures/shared';
import { chapterDefaultModel, chapterDefaultProblems } from '../src/lib/chapter-pictures/default-model';
import { requireTarget } from './lib/target';
import { p2mProblems, p6acProblems, p8iProblems } from './lib/challenge-moments';
import { CARDS } from '../src/lib/challenge/cards';
import { MOMENTS } from '../src/lib/challenge/moments';
import { DEFAULT_SHEET_MODEL, SHEET_MODELS, sheetModelProblems, sheetModelsOffered } from '../src/lib/images/sheet-models';
import { modelChoicesFor } from '../src/lib/images/model-choice-view';
import { consentClosedProblems, p6tProblems } from './lib/p6t';
import { CHALLENGE_MODELS, DEFAULT_CHALLENGE_MODEL, challengeDefaultModel, challengeDefaultProblems, challengeModelProblems, challengeModelsFor, defaultCases } from '../src/lib/challenge/models';

const ROOT = path.resolve(import.meta.dirname, '..');
const arg = (name: string) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const BASE = requireTarget('check:principles');
const ONLY = arg('only');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');
const json = <T = any>(rel: string): T => JSON.parse(read(rel)); // eslint-disable-line @typescript-eslint/no-explicit-any
const clone = <T>(v: T): T => structuredClone(v);
const sha256 = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const walk = (dir: string, re: RegExp): string[] =>
  existsSync(path.join(ROOT, dir))
    ? readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: false })
        .map(String)
        .filter((f) => re.test(f))
        .map((f) => path.join(dir, f))
    : [];

interface Check<C> {
  id: string;
  principle: number;
  name: string;
  load: () => Promise<C>;
  run: (c: C) => Promise<string[]> | string[];
  /** Inject one violation into a copy of the inputs; run() must then report it. */
  plant: (c: C) => void;
}
const checks: Check<any>[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
const add = <C>(c: Check<C>) => checks.push(c);

// Shared, loaded once.
const pageCache = new Map<string, string>();
async function page(p: string): Promise<string> {
  if (!pageCache.has(p)) {
    const r = await fetch(BASE + p, { headers: { 'cache-control': 'no-cache' } });
    pageCache.set(p, r.ok ? await r.text() : `HTTP ${r.status}`);
  }
  return pageCache.get(p)!;
}
async function pglite(extraSql = ''): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
  for (const f of readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(read(`supabase/migrations/${f}`));
  }
  if (extraSql) await db.exec(extraSql);
  return db;
}

// ---------------------------------------------------------------------------
// P1. Every published generated asset has a public recipe.
// ---------------------------------------------------------------------------
add({
  id: 'P1a',
  principle: 1,
  name: 'every published image matches a committed recipe (and lettered ones a lettering record)',
  load: async () => {
    const recipes: Record<string, string[]> = {};
    for (const f of walk('content/snowmoon/recipes/images', /chapter-\d+\.json$/)) {
      recipes[f] = json(f).images.map((i: { sha256: string }) => i.sha256);
    }
    // The edition's chapter pictures an admin redid and kept (owner, 2026-11-18, option B): their recipes are in the
    // database, not the repository. Read-only, when STUDIO_DATABASE_URL is set; before the migration, there are none.
    type Kept = { id: string; sha256: string; file_sha256: string; recipe_sha256: string | null; prompt: string; recipe_prompt: string | null };
    let kept: Kept[] = [];
    let keptNote: string | null = 'skipped (database): STUDIO_DATABASE_URL not set';
    if (process.env.STUDIO_DATABASE_URL) {
      const sql = postgres(process.env.STUDIO_DATABASE_URL, { prepare: false, max: 1 });
      try {
        const [t] = await sql`select to_regclass('studio.chapter_picture_decisions') is not null as ok`;
        kept = t.ok
          ? [...(await sql<Kept[]>`select v.id, v.sha256, encode(sha256(v.jpeg), 'hex') as file_sha256, v.recipe->>'sha256' as recipe_sha256, v.prompt, v.recipe->>'prompt' as recipe_prompt
              from studio.chapter_picture_versions v where exists (select 1 from studio.chapter_picture_decisions d where d.version_id = v.id)`)]
          : [];
        keptNote = null;
      } finally {
        await sql.end();
      }
    }
    return { published: json('content/snowmoon/illustrations/published.json').images, recipes, lettering: json('content/snowmoon/recipes/images/lettering.json').images, kept, keptNote };
  },
  run: ({ published, recipes, lettering, kept, keptNote }) => {
    const problems: string[] = [];
    if (keptNote) console.log(`  note: P1a ${keptNote}; the committed pictures are checked`);
    // A kept redo: its file is the one its recipe names, and the recipe holds the exact prompt.
    for (const k of kept ?? []) {
      if (k.file_sha256 !== k.sha256 || k.recipe_sha256 !== k.sha256) problems.push(`chapter picture ${k.id}: its file, its record and its recipe don't name the same sha256`);
      if (!k.prompt?.trim() || k.recipe_prompt !== k.prompt) problems.push(`chapter picture ${k.id}: its recipe doesn't hold its exact prompt`);
    }
    for (const im of published) {
      const clean = im.clean?.png_sha256 ?? im.png_sha256;
      if (!recipes[im.recipe]?.includes(clean)) problems.push(`${im.id}: no recipe in ${im.recipe} for the render ${clean.slice(0, 12)}`);
      if (im.lettered) {
        const r = lettering.find((x: { id: string }) => x.id === im.id);
        if (!r || r.input.sha256 !== clean || r.output.sha256 !== im.lettered.png_sha256) problems.push(`${im.id}: lettered file has no matching lettering record`);
      }
    }
    return problems;
  },
  plant: (c) => {
    c.kept = [...(c.kept ?? []), { id: 'planted', sha256: 'a'.repeat(64), file_sha256: 'b'.repeat(64), recipe_sha256: 'a'.repeat(64), prompt: 'p', recipe_prompt: 'p' }];
    c.published[0].png_sha256 = '0'.repeat(64);
    if (c.published[0].clean) c.published[0].clean.png_sha256 = '0'.repeat(64);
  },
});
add({
  id: 'P1b',
  principle: 1,
  name: 'every published narration file matches its committed recipe',
  load: async () => {
    const out: { chapter: number; index: any; recipe: any }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let n = 1; n <= 32; n++) {
      out.push({ chapter: n, index: json(`content/snowmoon/narration/kokoro-af_heart/chapter-${n}.json`), recipe: json(`content/snowmoon/recipes/narration/chapter-${n}.json`) });
    }
    return out;
  },
  run: (chs) => {
    const problems: string[] = [];
    for (const { chapter, index, recipe } of chs) {
      if (index.chapter_file.sha256 !== recipe.stitched.m4a_sha256) problems.push(`chapter ${chapter}: stitched file not in its recipe`);
      const wavs = new Set(recipe.blocks.map((b: { sha256?: string }) => b.sha256));
      for (const s of index.segments) if (!wavs.has(s.source_wav_sha256)) problems.push(`chapter ${chapter} b${s.idx}: no recipe block for its audio`);
    }
    return problems;
  },
  plant: (chs) => {
    chs[0].recipe.blocks = chs[0].recipe.blocks.filter((b: { idx: number }) => b.idx !== chs[0].index.segments[0].idx);
  },
});
add({
  id: 'P1c',
  principle: 1,
  name: 'in the database, every version of a published element has a recipe (a style or sheet: every one of its pictures; a style version with no pictures only when a later version has samples with recipes, and then the latest has them)',
  load: async () => {
    const url = process.env.STUDIO_DATABASE_URL;
    type Row = { id: string; recipe_id: string | null; element_type: string; body: unknown; element_id: string; version_no: number; kind: string | null };
    if (!url) return { rows: [] as Row[], skipped: true };
    const sql = postgres(url, { prepare: false, max: 1 });
    const rows = await sql<Row[]>`
      select v.id, v.recipe_id, e.element_type, v.body, e.id::text as element_id, v.version_no, en.kind
      from studio.element_versions v join studio.elements e on e.id = v.element_id left join studio.entities en on en.id = e.entity_id
      where e.status = 'published'`;
    await sql.end();
    return { rows: [...rows], skipped: false };
  },
  // The rule lives in scripts/lib/p1c.ts (shared with scripts/test-publish-style.ts): a style or sheet passes when it has
  // at least one picture and every picture's recipe names its prompt and model; anything else needs recipe_id. One narrow
  // exception (owner, 2026-11-10): a style version with no pictures, when a later version of it has samples with recipes;
  // a style that uses it must have them in its latest version. Other styles: the general rule (samples or views).
  run: ({ rows, skipped }) => {
    if (skipped) return ['skipped: STUDIO_DATABASE_URL not set'];
    return p1cProblems(rows as never);
  },
  plant: (c) => {
    c.skipped = false;
    // A version with neither kind of recipe, a style whose second sample has none, and (owner, 2026-11-10) a style whose
    // latest version is empty after one with samples: the exception never excuses the latest.
    c.rows.push({ id: 'planted', recipe_id: null, element_type: 'image', body: {}, element_id: 'p0', version_no: 1, kind: null });
    c.rows.push({ id: 'planted-style', recipe_id: null, element_type: 'design', body: { samples: [{ recipe: { prompt: 'p', model: 'm' } }, {}] }, element_id: 'p1', version_no: 1, kind: 'style' });
    c.rows.push({ id: 'planted-v1', recipe_id: null, element_type: 'design', body: { samples: [{ recipe: { prompt: 'p', model: 'm' } }] }, element_id: 'p2', version_no: 1, kind: 'style' });
    c.rows.push({ id: 'planted-v2-empty', recipe_id: null, element_type: 'design', body: { samples: [] }, element_id: 'p2', version_no: 2, kind: 'style' });
  },
});

// P1d-f: prompts are public, and people know their words will be (owner
// decision, Oct 5, 2026). A signed-out visitor must reach the exact prompt of
// every published generated asset: the page links the recipe, and the file at
// that link (fetched anonymously from the public repo) holds the prompt.
// Where "public" recipes are read from: GitHub main (the check of record, after a merge), or with
// --ref=local this checkout's files, so a branch can be checked before it is merged (owner, 2026-10-08).
const REF = arg('ref') ?? 'main';
const RAW = REPO_URL.replace('https://github.com/', 'https://raw.githubusercontent.com/') + `/${REF}/`;
const rawCache = new Map<string, any>(); // eslint-disable-line @typescript-eslint/no-explicit-any
async function rawJson(rel: string) {
  if (!rawCache.has(rel)) {
    if (REF === 'local') rawCache.set(rel, existsSync(path.join(ROOT, rel)) ? json(rel) : { http: 404 });
    else {
      const r = await fetch(RAW + rel);
      rawCache.set(rel, r.ok ? await r.json() : { http: r.status });
    }
  }
  return rawCache.get(rel);
}
const PAGE_CHAPTERS = [1, 30];
add({
  id: 'P1d',
  principle: 1,
  name: 'a signed-out visitor reaches the exact prompt of every published image and narration',
  load: async () => {
    const images = json('content/snowmoon/illustrations/published.json').images as {
      id: string; chapter: number; recipe: string; png_sha256?: string; clean?: { png_sha256: string }; lettered?: { record: string };
    }[];
    const narration = Array.from({ length: 32 }, (_, i) => json(`content/snowmoon/narration/kokoro-af_heart/chapter-${i + 1}.json`)) as {
      chapter: number; recipe: string; segments: { idx: number; text: string }[];
    }[];
    const files: Record<string, any> = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const rel of new Set([...images.flatMap((i) => [i.recipe, i.lettered?.record].filter(Boolean) as string[]), ...narration.map((n) => n.recipe)])) {
      files[rel] = clone(await rawJson(rel));
    }
    const pages: Record<number, string> = {};
    for (const n of PAGE_CHAPTERS) pages[n] = await page(`/chapter/${n}`);
    // A chapter picture an admin redid and kept (owner, 2026-11-18): the page marks it (data-replaced) and links its
    // recipe on the site (data-recipe-url, /api/chapter-pictures/<id>), which is fetched here signed out.
    // Keyed by the picture's full name (its recipe's job, e.g. c30-b036-blue-before-dawn), not the page's short data-for
    // (c30-b36), so the published picture it stands in for is found (2026-12-08).
    const replaced: Record<string, { chapter: number; href: string; recipe: any; shortId: string }> = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (const n of PAGE_CHAPTERS) {
      const $ = cheerio.load(pages[n]);
      for (const el of $('figure.seed-image[data-replaced]').toArray()) {
        const shortId = String($(el).attr('data-for') ?? '');
        const href = String($(el).attr('data-recipe-url') ?? '');
        const r = href.startsWith('/api/chapter-pictures/') ? await fetch(BASE + href).then((x) => (x.ok ? x.json() : { http: x.status }), () => ({ http: 0 })) : { http: 'no link' };
        replaced[typeof r?.job === 'string' && r.job ? r.job : shortId] = { chapter: n, href, recipe: r, shortId };
      }
    }
    // The project's pictures an admin has hidden (studio.seeded_hidden): not on the page, so not asked of it. Read only,
    // when STUDIO_DATABASE_URL is set; otherwise none are known, and a hidden picture still counts as missing.
    let hidden: string[] | null = null;
    if (process.env.STUDIO_DATABASE_URL) {
      const sql = postgres(process.env.STUDIO_DATABASE_URL, { prepare: false, max: 1 });
      try {
        await sql.begin('read only', async (t) => {
          hidden = (await t<{ image_id: string }[]>`select image_id from studio.seeded_hidden`.catch(() => [])).map((x) => x.image_id);
          throw Object.assign(new Error('rollback'), { rollback: true });
        }).catch((e) => { if (!e.rollback) throw e; });
      } finally { await sql.end({ timeout: 2 }); }
    }
    return { images, narration, files, pages, replaced, hidden: hidden as string[] | null };
  },
  run: ({ images, narration, files, pages, replaced, hidden }) => {
    const problems: string[] = [];
    const href = (rel: string) => `${REPO_URL}/blob/main/${rel}`;
    const hiddenSet = new Set<string>(hidden ?? []);
    for (const [job, r] of Object.entries(replaced ?? {})) {
      if (r.recipe?.http !== undefined) { problems.push(`${job}: chapter ${r.chapter} shows a redo whose recipe (${r.href || 'no link'}) isn't public (HTTP ${r.recipe.http})`); continue; }
      const missing = recipeProblems({ recipe: r.recipe?.recipe, publishedBy: r.recipe?.published_by });
      if (missing.length) problems.push(`${job}: the redo's public recipe is incomplete: ${missing.join(', ')}`);
      if (!pages[r.chapter].includes(r.href)) problems.push(`${job}: chapter ${r.chapter} page does not link the redo's recipe`);
    }
    for (const im of images) {
      const f = files[im.recipe];
      if (!f || f.http) { problems.push(`${im.id}: recipe ${im.recipe} not public (HTTP ${f?.http})`); continue; }
      const want = im.clean?.png_sha256 ?? im.png_sha256;
      const entry = (f.images ?? []).find((e: { id: string; sha256: string }) => e.id === im.id && (!want || e.sha256 === want));
      if (!entry || !String(entry.prompt ?? '').trim()) problems.push(`${im.id}: no prompt for this render in the public recipe`);
      if (im.lettered) {
        const l = files[im.lettered.record];
        if (!l || l.http || !(l.images ?? []).some((e: { id: string }) => e.id === im.id)) problems.push(`${im.id}: lettering record not public`);
      }
      // On its chapter's page: a picture an admin hid isn't shown, so isn't asked for. A redo links its own recipe (checked
      // above), and the original's too when the redo was made from the original (its reference is the original's file).
      const redo = (replaced ?? {})[im.id];
      const usedOriginal = !!redo && (redo.recipe?.recipe?.reference?.sha256 === (im as { sha256?: string }).sha256 || redo.recipe?.recipe?.reference?.url === (im as { url?: string }).url);
      if (PAGE_CHAPTERS.includes(im.chapter) && !hiddenSet.has(im.id) && (!redo || usedOriginal)) {
        const why = redo ? ' (the redo shown was made from it)' : '';
        if (!pages[im.chapter].includes(href(im.recipe))) problems.push(`${im.id}: chapter ${im.chapter} page does not link its recipe${why}`);
        if (im.lettered && !pages[im.chapter].includes(href(im.lettered.record))) problems.push(`${im.id}: chapter ${im.chapter} page does not link its lettering record${why}`);
      }
    }
    for (const n of narration) {
      const f = files[n.recipe];
      if (!f || f.http) { problems.push(`narration ${n.chapter}: recipe not public (HTTP ${f?.http})`); continue; }
      const spoken = new Map((f.blocks ?? []).map((b: { idx: number; text: string }) => [b.idx, b.text]));
      const missing = n.segments.filter((s) => !String(spoken.get(s.idx) ?? '').trim() || spoken.get(s.idx) !== s.text);
      if (missing.length) problems.push(`narration ${n.chapter}: ${missing.length} segments have no matching spoken text in the public recipe`);
      if (PAGE_CHAPTERS.includes(n.chapter) && !pages[n.chapter].includes(href(n.recipe))) problems.push(`narration ${n.chapter}: the page does not link its recipe`);
    }
    return problems;
  },
  plant: (c) => {
    const first = c.images[0];
    c.files[first.recipe].images.find((e: { id: string }) => e.id === first.id).prompt = '';
    c.pages[1] = c.pages[1].split(`${REPO_URL}/blob/main/${c.narration[0].recipe}`).join('');
    // A redo shown with a recipe that names no model, style or note, and no admin.
    c.replaced = { ...(c.replaced ?? {}), 'c1-b005-planted': { chapter: 1, href: '/api/chapter-pictures/planted', recipe: { recipe: { prompt: 'p' }, published_by: null }, shortId: 'c1-b5' } };
    // A redo made from the original, on a page that links neither recipe (and the original not hidden).
    const orig = c.images.find((im: { chapter: number; id: string }) => PAGE_CHAPTERS.includes(im.chapter) && !(im.id in c.replaced)) as { chapter: number; id: string; recipe: string; url?: string; sha256?: string };
    c.replaced[orig.id] = { chapter: orig.chapter, href: '/api/chapter-pictures/planted-2', recipe: { job: orig.id, recipe: { reference: { url: orig.url, sha256: orig.sha256 } }, published_by: null }, shortId: 'planted' };
    c.pages[orig.chapter] = c.pages[orig.chapter].split(`${REPO_URL}/blob/main/${orig.recipe}`).join('');
    c.hidden = (c.hidden ?? []).filter((x: string) => x !== orig.id);
  },
});
add({
  id: 'P1e',
  principle: 1,
  name: 'live database: the public API serves the spoken text of the house narration',
  load: async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return { skipped: true, segments: 0, prompts: [] as (string | null)[] };
    const get = async (q: string) =>
      (await fetch(`${url}/rest/v1/${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'studio' } })).json();
    const [house] = await get('house_narrations?select=narration_id&work_id=eq.snowmoon&chapter=eq.1');
    const segs = house ? await get(`narration_segments?select=recipe_id&narration_id=eq.${house.narration_id}&order=idx&limit=10`) : [];
    const ids = (segs as { recipe_id: string }[]).map((s) => s.recipe_id);
    const recipes = ids.length ? await get(`recipes?select=id,prompt&id=in.(${ids.join(',')})`) : [];
    return { skipped: false, segments: ids.length, prompts: ids.map((id) => (recipes as { id: string; prompt: string | null }[]).find((r) => r.id === id)?.prompt ?? null) };
  },
  run: ({ skipped, segments, prompts }) => {
    if (skipped) return ['skipped: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY not set'];
    if (!segments) return ['chapter 1 house narration segments are not publicly readable'];
    const hidden = prompts.filter((p) => !p?.trim()).length;
    return hidden ? [`${hidden} of ${segments} chapter 1 narration recipes are missing or private`] : [];
  },
  plant: (c) => {
    c.skipped = false;
    c.segments = Math.max(1, c.segments);
    c.prompts = [null];
  },
});
add({
  id: 'P1f',
  principle: 1,
  name: 'every text box whose contents may be published shows the publication line (PublishedTextField)',
  load: async () => walk('src', /\.tsx$/).map((f) => ({ file: f, text: read(f) })),
  run: (files) => {
    const problems: string[] = [];
    const line = json('config/consent.json');
    if (!line.versions?.[line.current]?.line) problems.push('config/consent.json: no current publication line');
    for (const { file, text } of files) {
      // The two components that may hold a text box: one shows the publication line, the
      // other (questions kept on the device, never published) says it is never published.
      if (file.endsWith('components/publish-words.tsx')) continue;
      // A report's note (readers' images, 2026-10-08): read only by moderators, never published, and it says so.
      if (file.endsWith('components/private-note-field.tsx')) {
        for (const [what, re] of [['private', /Private:/], ['read only by moderators', /only moderators read it/], ['never published', /Never published/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the note box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the note box must not send its text anywhere itself`);
        continue;
      }
      // A private draft's box ("Make your own", owner's long run 2, 2026-10-19): saved in the person's own drafts, never
      // published, sent to the model only with a message to the coach, and it says so.
      // An admin's private note on a bounty claim or a challenge entry (/admin/bounty, owner 2026-11-23): read only by
      // admins, never published, and it says so.
      if (file.endsWith('components/admin-note-field.tsx')) {
        for (const [what, re] of [['private', /Private:/], ['read only by admins', /only admins read it/], ['never published', /Never published/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the note box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the note box must not send its text anywhere itself`);
        continue;
      }
      // Working groups' text boxes (Nate, 2026-12-03, phase 1; docs/proposals/working-groups-studio.md): notes, titles and
      // a block's reason are read only by the group and never published; an Upload's credit and its recipe (2026-12-06) go
      // with its picture if a work using it is published (the publishing rule), and the box says so.
      if (file.endsWith('components/groups/group-text-field.tsx')) {
        for (const [what, re] of [['private', /Private:/], ['read only by the group', /only this group reads it/], ['never published', /Never published/], ['published with the picture as its credit', /published with it, as its credit/], ['published with the picture as part of its recipe', /published with it, as part of its recipe/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the group's text box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the group's text box must not send its text anywhere itself`);
        continue;
      }
      if (file.endsWith('components/private-draft-field.tsx')) {
        for (const [what, re] of [['private', /Private:/], ['only theirs', /only you can open/], ['never published', /Never published/], ['sent only with a message to the coach', /only with a message to the coach/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the draft box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the draft box must not send its text anywhere itself`);
        continue;
      }
      if (file.endsWith('components/private-text-field.tsx')) {
        // Owner (2026-10-07): saved only on this device, sent to Vercel and Groq to be answered, never published; labelled draft.
        // 2026-10-08: Groq directly, the gateway only when Groq is busy, and both named while the fallback is on.
        // 2026-10-08 (docs/prompts/011-wording-decisions.md, row 29): the owner's own words, so tagged as theirs, not draft.
        for (const [what, re] of [
          ['saved only on this device', /Saved only on this device/],
          ['sent to the provider (CHAT.providerName) to be answered', /Sent to \{CHAT\.providerName\} to be answered/],
          ['naming the gateway while it is the fallback', /CHAT\.gatewayFallback \? ` \(through \$\{CHAT\.host\}/],
          ['never published', /Never published/],
          ['labelled draft, or marked as the owner\'s words', /as-draft|The owner's words \(FID 6786/],
          ['described to screen readers', /aria-describedby/],
        ] as const)
          if (!re.test(text)) problems.push(`${file}: the private box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the private box must not send its text anywhere itself`);
        continue;
      }
      if (file.endsWith('components/local-text-field.tsx')) {
        // The live shot editor (2026-10-17): the prompt and a line, kept in this browser only (the fork file
        // was removed, owner 2026-10-18); never saved, sent or published by the site.
        for (const [what, re] of [['kept in this browser only', /Kept in this browser only/], ['never saved, sent or published', /Never saved, sent or published by this site/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the editor's box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the editor's box must not send its text anywhere itself`);
        continue;
      }
      if (file.endsWith('components/amount-field.tsx')) {
        // "Support this site" (owner, 2026-10-30): an amount in dollars for the wallet in this browser to send; never sent
        // to us, kept or published.
        for (const [what, re] of [['only an amount, for your wallet', /Only an amount, for your wallet\./], ['never sent to us or published', /Never sent to us or published\./], ['a number box', /type="number"/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the amount box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the amount box must not send anything itself`);
        continue;
      }
      if (file.endsWith('components/search-field.tsx')) {
        // "Make an image" (2026-10-10): a search of the book's own text, run on the reader's device over the text
        // served whole by GET /api/book/text; the query is never sent anywhere, kept or published.
        for (const [what, re] of [['searched on your device', /Searched on your device/], ['not sent anywhere', /Your search is not sent anywhere\./], ['never published', /Never published/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the search box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text.replace(/GET \/api\/book\/text/, ''))) problems.push(`${file}: the search box must not send its text anywhere itself`);
        // The page that uses it fetches only the whole text, with no query, and searches it on the device.
        const create = read('src/components/image-create.tsx');
        const fetches = [...create.matchAll(/fetch\(([^)]*)\)/g)].map((m) => m[1].trim());
        if (fetches.some((f) => f !== "'/api/book/text'")) problems.push(`src/components/image-create.tsx: fetches ${fetches.join(', ')}; the search must fetch only '/api/book/text' and never send the query`);
        if (!/searchCorpus\(/.test(create)) problems.push('src/components/image-create.tsx: does not search on the device (searchCorpus)');
        if (/<textarea\b/.test(text)) problems.push(`${file}: the search box must be a single-line search input`);
        continue;
      }
      if (file.endsWith('components/agents/agent-key-field.tsx')) {
        // A personal agent key's name and spend cap on /you (owner, 2026-10-20): kept with the key, never published by us.
        for (const [what, re] of [['kept with the key', /Kept with the key/], ['never published', /Never published by us/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the agent key boxes must say they are ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the agent key boxes must not send their text anywhere themselves`);
        continue;
      }
      if (file.endsWith('components/agents/direction-field.tsx')) {
        // The script page's note or rewritten line (owner, 2026-10-20): kept with the person's version, private, never published by us.
        for (const [what, re] of [['kept with the version', /Kept with your version/], ['seen only by them and their agents', /seen only by you and your agents/], ['never published', /Never published by us/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the direction box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the direction box must not send its text anywhere itself`);
        continue;
      }
      if (file.endsWith('components/agents/agent-address-field.tsx')) {
        // A wallet agent's address on /you (owner, 2026-10-20): kept with the link, never published by us.
        for (const [what, re] of [['kept with the link', /kept with the link/], ['never published', /Never published by us/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the agent address box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the agent address box must not send its text anywhere itself`);
        continue;
      }
      if (file.endsWith('components/handle-field.tsx')) {
        // The Bluesky handle at sign-in (branch signin-lens-bluesky): sent to our server to start the sign-in, never published.
        for (const [what, re] of [['sent to us to sign you in', /Sent to us to find your Bluesky server and sign you in/], ['never published', /Never published by us/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the handle box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the handle box must not send its text anywhere itself`);
        if (/<textarea\b/.test(text)) problems.push(`${file}: the handle box must be a single-line input`);
        continue;
      }
      if (file.endsWith('components/post-link-field.tsx')) {
        // "Add where you posted it" (the remix challenge, 2026-10-31): a post's address, sent to us, read (never fetched),
        // and shown on the version's page as the network, the writer's handle, the date and a link.
        for (const [what, re] of [['sent to us', /Sent to us\./], ['read from the network, never from the address', /never from this address/], ['shown with the network, handle and date, as a link', /network, the writer’s handle and the date, as a link/], ['described to screen readers', /aria-describedby/], ['a single-line address box', /type="url"/]] as const)
          if (!re.test(text)) problems.push(`${file}: the post address box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the post address box must not send its text anywhere itself`);
        if (/<textarea\b/.test(text)) problems.push(`${file}: the post address box must be a single-line input`);
        continue;
      }
      if (file.endsWith('components/ref-search-field.tsx')) {
        // The chapter-picture reference picker's search and link boxes (admins only; 2026-11-21): sent to our server to
        // find a published picture, never published or kept.
        for (const [what, re] of [['sent to us to find a published picture', /Sent to us to find a published picture/], ['never published or kept', /Never published or kept/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the reference search box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the reference search box must not send its text anywhere itself`);
        if (/<textarea\b/.test(text)) problems.push(`${file}: the reference search box must be a single-line input`);
        continue;
      }
      if (file.endsWith('components/person-number-field.tsx')) {
        // An admin's box for a person's number (the Ephelion free picture's reset, Nate 2026-11-27): sent to our server,
        // kept in the reset's log, never published.
        for (const [what, re] of [['sent to us to reset their free picture', /Sent to us to reset their free picture/], ['kept in the log', /kept in the reset&rsquo;s log with who did it/], ['never published', /Never published\./], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the person number box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the person number box must not send its text anywhere itself`);
        if (/<textarea\b/.test(text)) problems.push(`${file}: the person number box must be a single-line input`);
        continue;
      }
      if (file.endsWith('components/tx-hash-field.tsx')) {
        // The balance screen's payment hash (owner, 2026-10-15): sent to our server to look up on Base, never published by us.
        for (const [what, re] of [['sent to us to look up on Base', /Sent to us to look up on Base/], ['never published', /Never published by us/], ['described to screen readers', /aria-describedby/]] as const)
          if (!re.test(text)) problems.push(`${file}: the payment hash box must say it is ${what}`);
        if (/fetch\(|supabase|\/api\//.test(text)) problems.push(`${file}: the payment hash box must not send its text anywhere itself`);
        if (/<textarea\b/.test(text)) problems.push(`${file}: the payment hash box must be a single-line input`);
        continue;
      }
      for (const m of text.matchAll(/<textarea\b|<input\b(?![^>]*type=["'](?:hidden|checkbox|radio|range|submit|button|file)["'])[^>]*>/g)) {
        problems.push(`${file}: a bare text box; use PublishedTextField so the publication line shows (${m[0].slice(0, 40)})`);
      }
    }
    return problems;
  },
  plant: (c) => {
    c.push({ file: 'src/app/planted/page.tsx', text: '<textarea name="prompt" />' });
  },
});

// Readers' images (slice 1, 2026-10-08): the exact prompt of every published one is on its page,
// readable signed out. Checked live: each image's page is fetched anonymously.
async function readerImages(status: 'published' | 'hidden') {
  const url = process.env.STUDIO_DATABASE_URL;
  if (!url) return null;
  const sql = postgres(url, { prepare: false, max: 1 });
  const rows = await sql<{ id: string; prompt: string | null; user_prompt: string | null; asset_url: string | null }[]>`
    select v.id, r.prompt, r.params->>'user_prompt' as user_prompt, v.asset_url
    from studio.elements e join studio.element_versions v on v.element_id = e.id left join studio.recipes r on r.id = v.recipe_id
    where e.element_type = 'image' and e.status = ${status} and r.source = 'in_app'`;
  await sql.end();
  return [...rows];
}
const htmlText = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
add({
  id: 'P1g',
  principle: 1,
  name: "a signed-out visitor reads the exact prompt of every reader's published image on its page",
  load: async () => {
    const rows = await readerImages('published');
    if (!rows) return { skipped: true, pages: [] as { id: string; prompt: string; html: string }[] };
    const pages = [];
    for (const r of rows) {
      const res = await fetch(`${BASE}/image/${r.id}`);
      pages.push({ id: r.id, prompt: r.prompt ?? '', html: res.ok ? await res.text() : '' });
    }
    return { skipped: false, pages };
  },
  run: ({ skipped, pages }) => {
    if (skipped) return ['skipped: STUDIO_DATABASE_URL not set'];
    const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
    return (pages as { id: string; prompt: string; html: string }[])
      .filter((p) => !p.prompt || !htmlText(p.html).includes(norm(p.prompt)))
      .map((p) => `image ${p.id}: its page does not show the exact prompt to a signed-out visitor`);
  },
  plant: (c) => {
    c.skipped = false;
    c.pages.push({ id: 'planted', prompt: 'a prompt nobody can read', html: '<p>no prompt here</p>' });
  },
});

add({
  id: 'P1h',
  principle: 1,
  name: 'the voice slice keeps no recording: the take goes only to ElevenLabs and sha256, is zeroed, its history item deleted, never transcribed, logged or written (raw voice takes, DRAFT 2026-11-20)',
  load: async () => ({ flow: read(VOICE_FLOW_FILE), route: read(VOICE_ROUTE_FILE) }),
  run: async ({ flow, route }) => {
    // npm run check:voice-proof also proves each violation in VOICE_PLANTS is caught (8, by the run and statically).
    // The Modal proof of 2026-10-23 still runs on its own (npm run check:modal-vc); no page uses Modal.
    return [...voiceStatic(flow, route), ...(await voiceRun(ROOT, flow))];
  },
  plant: (c) => {
    c.flow = VOICE_PLANTS.find((p) => p.name === 'a transcription of the take')!.plant(c.flow);
  },
});

add({
  id: 'P1i',
  principle: 1,
  name: 'the own-voice consent shown is own-voice-v4 (current; reread 2026-11-24), only by the voice slice, only while P1h passes; own-voice-v1 is used by nothing',
  load: async () => ({
    users: walk('src', /\.(ts|tsx)$/).filter((f) => /consent-own-voice/.test(read(f))),
    file: json('config/consent-own-voice.json') as { draft?: string; current: string; versions: Record<string, unknown> },
    v1Users: walk('src', /\.(ts|tsx)$/).filter((f) => /own-voice-v1/.test(read(f))),
    proof: [] as string[],
  }),
  run: async ({ users, file, v1Users, proof }) => {
    const p: string[] = [];
    for (const f of users as string[]) if (f !== 'src/lib/voice/consent.ts') p.push(`${f} reads the own-voice consent; only src/lib/voice/consent.ts may`);
    if (file.draft || file.current !== 'own-voice-v4' || !file.versions['own-voice-v4']) p.push('the voice pages would not show own-voice-v4, the reread current');
    for (const f of v1Users as string[]) p.push(`${f} uses own-voice-v1`);
    const fails = (proof as string[]).length ? (proof as string[]) : [...voiceStatic(read(VOICE_FLOW_FILE), read(VOICE_ROUTE_FILE)), ...(await voiceRun(ROOT))];
    if ((VOICE.adminTrial || VOICE.open) && fails.length) p.push(...fails.map((x) => `the voice slice is switched on while P1h fails: ${x}`));
    return p;
  },
  plant: (c) => {
    c.users.push('src/app/planted/page.tsx');
    c.v1Users.push('src/app/planted/old.tsx');
  },
});

// ---------------------------------------------------------------------------
// P2. AI use declared on every element; the book's text never altered; nothing
//     generated presented as the author's.
// ---------------------------------------------------------------------------
add({
  id: 'P2a',
  principle: 2,
  name: "the book's text is unaltered (every block's sha256 is the hash of its content)",
  load: async () => Array.from({ length: 32 }, (_, i) => json(`content/snowmoon/text/chapter-${i + 1}.json`)),
  run: (chs) =>
    chs.flatMap((c: { chapter: number; blocks: { idx: number; content: string; sha256: string }[] }) =>
      c.blocks.filter((b) => sha256(b.content) !== b.sha256).map((b) => `chapter ${c.chapter} b${b.idx}: text differs from its recorded hash`),
    ),
  plant: (chs) => {
    chs[0].blocks[2].content += ' (edited)';
  },
});
// P2b (owner, 2026-10-09): under an image and on the narration, a compact visible label that says
// "AI", which is a button opening the recipe sheet; the whole declaration ("AI-generated",
// "not by the author") is in the page as served, inside that button (visually hidden, part of its
// accessible name), and in the sheet's "Who made it" row.
const AI_GENERATED = /\bAI[- ]generated\b/i;
const NOT_AUTHOR = /not by the author/i;
const SAYS_AI = /\bAI\b/;
type AiLabelTag = { open: string; visible: string; hidden: string; recipe: string | null; item: string | null };
/** Every AI label button in served HTML: its opening tag, its visible text, and its visually hidden text. */
function aiLabels(html: string): AiLabelTag[] {
  return [...html.matchAll(/(<button\b[^>]*\bclass="ai-label"[^>]*>)([\s\S]*?)<\/button>/g)].map(([, open, inner]) => {
    const hidden = [...inner.matchAll(/<span class="sr-only">([\s\S]*?)<\/span>/g)].map((m) => htmlText(m[1])).join(' ');
    const attr = (name: string) => open.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]?.replace(/&amp;/g, '&') ?? null;
    return { open, visible: htmlText(inner.replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '')).trim(), hidden, recipe: attr('data-recipe'), item: attr('data-item') };
  });
}
function aiLabelProblems(where: string, html: string, kind: 'image' | 'voice'): string[] {
  const labels = aiLabels(html).filter((l) => l.open.includes(`data-ai="${kind}"`));
  if (!labels.length) return [`${where}: no AI label (a button with "AI" in its visible text) in the page as served`];
  const problems: string[] = [];
  for (const l of labels) {
    if (!SAYS_AI.test(l.visible)) problems.push(`${where}: the visible label does not say "AI": "${l.visible.slice(0, 40)}"`);
    if (!/\baria-haspopup="dialog"/.test(l.open)) problems.push(`${where}: the AI label does not open a dialog (aria-haspopup="dialog")`);
    if (!AI_GENERATED.test(l.hidden)) problems.push(`${where}: "AI-generated" is not served with the label`);
    if (!NOT_AUTHOR.test(l.hidden)) problems.push(`${where}: "not by the author" is not served with the label`);
  }
  return problems;
}
/** A source file without its comments, so a comment cannot stand in for what the code draws. */
const code = (rel: string) =>
  read(rel)
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
/** A glossary word whose first narrated clip is in chapter 1 (c1-b87), so it is in the served HTML. */
const GLOSSARY_CLIP_PAGE = '/glossary/autobus';
const READER_IMAGE_FILES = [
  'src/components/reader-images.tsx',
  'src/components/image-feed.tsx',
  'src/components/home-feed.tsx',
  'src/app/image/[id]/page.tsx',
  'src/components/image-composer.tsx',
  'src/components/moderate-queue.tsx',
  // The first-visit intro's recipe and record cards show a seeded image (owner, 2026-10-10).
  'src/components/first-visit.tsx',
];
/**
 * Step 4: styles' samples and sheets' views, wherever they are shown (thumbnails too). They declare
 * AI in words ("AI-generated"), not yet with the AI label (owner to decide). "Not by the author" is not
 * in sight there: it is shown only beside the book's text, and the AI tag's hidden declaration carries it (owner, 2026-11-12).
 */
const DESIGN_IMAGE_FILES = [
  'src/components/design-index.tsx',
  'src/components/pictures-latest.tsx',
  'src/app/references/designs/[id]/page.tsx',
  // A character's or a place's sheet rows (2026-10-14: moved out of the character page).
  'src/components/sheet-list.tsx',
  'src/components/design-form.tsx',
  'src/components/my-picks.tsx',
  'src/components/moderate-queue.tsx',
  // The remix screen's "See examples" panel: each published style's samples (owner, 2026-11-12).
  'src/components/style-examples.tsx',
];
/**
 * Where people see a picture away from the book's text (owner, 2026-11-12): link previews, the challenge pages'
 * words and pictures' alt texts, the references lead, an agent's piece, About. None of them says "not by the author"
 * any more; it is shown only on chapter pages beside the first picture, and in the AI label's hidden declaration.
 */
const NOT_AUTHOR_DROPPED_FILES = [
  ...DESIGN_IMAGE_FILES,
  'src/lib/challenge/landing.ts',
  'src/lib/challenge/landing-wording.ts',
  'src/lib/challenge/rules-view.ts',
  'src/components/challenge-preview.tsx',
  'src/components/challenge-remix-landing.tsx',
  'src/app/challenge/p/[id]/page.tsx',
  'src/app/image/[id]/page.tsx',
  'src/app/references/page.tsx',
  'src/components/agents/piece-version.tsx',
  'src/app/about/page.tsx',
  // A shot's remix page: the remixer's own words, not the book's (owner, 2026-11-12). The adaptation editor's captions
  // keep it: a shot's lines come from the book.
  'src/app/remix/[id]/page.tsx',
];
add({
  id: 'P2b',
  principle: 2,
  name: 'generated images and narration carry an AI label, with "AI-generated, not by the author" served and in the recipe sheet; "not by the author" is in sight only beside the book\'s text',
  load: async () => {
    const { AI_LABEL, AI_DECLARED, WHOSE } = await import('../src/lib/ai-declared');
    const ch1 = await page('/chapter/1');
    // A glossary word whose clip is in chapter 1, so the server's HTML (limit: chapter 1) draws it.
    const glossary = await page(GLOSSARY_CLIP_PAGE);
    // The recipe sheet as served: GET /api/recipe for each label on chapter 1 (and the glossary clip) that names a recipe file.
    const sheets: { what: string; whose: string }[] = [];
    for (const l of [...aiLabels(ch1), ...aiLabels(glossary)].filter((l) => l.recipe)) {
      const q = new URLSearchParams({ file: l.recipe!, ...(l.item ? { item: l.item } : {}) });
      const r = await fetch(`${BASE}/api/recipe?${q}`);
      sheets.push({ what: `${l.recipe}${l.item ? ` (${l.item})` : ''}`, whose: r.ok ? String(((await r.json()) as { whose?: unknown }).whose ?? '') : `HTTP ${r.status}` });
    }
    // A reader's image page, as served (when the live database is reachable), and the feed.
    const rows = await readerImages('published');
    const imagePage = rows?.length ? { id: rows[0].id, html: await page(`/image/${rows[0].id}`) } : null;
    return {
      ch1,
      glossary,
      sheets,
      feed: await page('/references'),
      home: await page('/'),
      imagePage,
      wording: {
        labels: [AI_LABEL.image, AI_LABEL.voice, AI_LABEL.imageBy('@someone')],
        declared: [AI_DECLARED.image, AI_DECLARED.voice],
        whose: Object.values(WHOSE).map((w) => (typeof w === 'function' ? w('@someone') : w)),
      },
      sheetSource: code('src/components/recipe-sheet.tsx'),
      card: code('src/app/api/card/[n]/[range]/route.tsx'),
      imageCard: code('src/app/api/image-card/[id]/route.tsx'),
      designCard: code('src/app/api/design-card/[id]/route.tsx'),
      landing: code('src/lib/challenge/landing.ts'),
      dropped: NOT_AUTHOR_DROPPED_FILES.map((f) => ({ file: f, text: code(f) })),
      // Readers' images drawn after load (the chapter strip, the composer, the moderators' queue): each uses the label.
      readers: READER_IMAGE_FILES.map((f) => ({ file: f, text: code(f) })),
      designs: DESIGN_IMAGE_FILES.map((f) => ({ file: f, text: code(f) })),
      player: code('src/components/chapter-player.tsx'),
    };
  },
  run: ({ ch1, glossary, sheets, feed, home, imagePage, wording, sheetSource, card, imageCard, designCard, landing, dropped, readers, designs, player }) => {
    const problems: string[] = [];
    // Chapter 1 as served: every seeded image's caption, and the narration credit.
    const figures = [...ch1.matchAll(/<figure class="seed-image"[\s\S]*?<\/figure>/g)].map((m) => m[0]);
    if (!figures.length) problems.push('chapter 1: no seeded images found to check');
    figures.forEach((f, i) => problems.push(...aiLabelProblems(`chapter 1 image ${i + 1}`, f, 'image')));
    // Beside the book's text, "not by the author" is shown, not only hidden, once per page (owner, 2026-10-15).
    const shown = [...ch1.matchAll(/<span class="ai-not-author">([\s\S]*?)<\/span>/g)].map((m) => htmlText(m[1]));
    if (shown.length !== 1 || !NOT_AUTHOR.test(shown[0] ?? '')) problems.push(`chapter 1: "not by the author" is shown ${shown.length} times beside the pictures, want once`);
    if (shown.length && !figures[0]?.includes('class="ai-not-author"')) problems.push('chapter 1: "not by the author" is not beside the first picture');
    const credit = ch1.match(/<p class="[^"]*\bnarration-credit\b[^"]*">[\s\S]*?<\/p>/)?.[0] ?? '';
    problems.push(...aiLabelProblems('chapter 1 narration credit', credit, 'voice'));
    if (!/Synthetic narration/.test(aiLabels(credit).map((l) => l.hidden).join(' '))) problems.push('chapter 1: the narration credit does not say "Synthetic narration"');
    // The glossary's "Hear it" clip: the same voice label, beside its "no word timings" note.
    const clip = glossary.match(/<div class="gl-clip">[\s\S]*?<\/p><\/div>/)?.[0] ?? '';
    problems.push(...aiLabelProblems(`${GLOSSARY_CLIP_PAGE} clip`, clip, 'voice'));
    if (clip && !/no word timings/.test(clip)) problems.push(`${GLOSSARY_CLIP_PAGE}: the clip does not say it plays the whole paragraph (no word timings)`);
    // The sheet, as served for those labels.
    if (!sheets.length) problems.push('chapter 1: no label names a recipe file, so the sheet could not be checked');
    for (const s of sheets as { what: string; whose: string }[]) {
      if (!AI_GENERATED.test(s.whose) || !NOT_AUTHOR.test(s.whose)) problems.push(`recipe sheet for ${s.what}: "Who made it" does not say AI-generated and not by the author: "${s.whose.slice(0, 60)}"`);
    }
    if (!/\{view\.whose\}/.test(sheetSource)) problems.push('src/components/recipe-sheet.tsx: the sheet does not show "Who made it" (view.whose)');
    // The feed and a reader's image page, as served.
    const captions = [...feed.matchAll(/<p class="block-caption pictures-caption">[\s\S]*?<\/p>/g)].map((m) => m[0]);
    captions.forEach((c, i) => problems.push(...aiLabelProblems(`/references caption ${i + 1}`, c, 'image')));
    // The home page's "Just made" (src/components/home-feed.tsx): each reader's image with its label, or the empty state.
    const homeCaptions = [...home.matchAll(/<p class="block-caption home-feed-caption">[\s\S]*?<\/p>/g)].map((m) => m[0]);
    homeCaptions.forEach((c, i) => problems.push(...aiLabelProblems(`/ "Just made" ${i + 1}`, c, 'image')));
    const homeRows = (home.match(/<ul class="home-feed-list"[\s\S]*?<\/ul>/)?.[0].match(/<li\b/g) ?? []).length;
    if (homeRows !== homeCaptions.length) problems.push(`/ "Just made": ${homeRows} images but ${homeCaptions.length} labels`);
    if (!homeRows && !/class="home-feed-empty"/.test(home)) problems.push('/ "Just made": neither images nor the empty state');
    // The challenge poster above it while entries are open (owner, 2026-11-12): labelled like every other picture.
    const posterCaption = home.match(/<figure class="home-poster">[\s\S]*?<\/figure>/)?.[0];
    if (posterCaption) problems.push(...aiLabelProblems('/ the challenge poster', posterCaption.match(/<figcaption[\s\S]*?<\/figcaption>/)?.[0] ?? '', 'image'));
    if (imagePage) problems.push(...aiLabelProblems(`/image/${imagePage.id}`, imagePage.html.match(/<figcaption class="ip-caption">[\s\S]*?<\/figcaption>/)?.[0] ?? '', 'image'));
    // The wording itself (src/lib/ai-declared.ts).
    for (const l of wording.labels as string[]) if (!SAYS_AI.test(l)) problems.push(`src/lib/ai-declared.ts: label "${l}" does not say "AI"`);
    // Every label names who made it (owner, 2026-10-09).
    for (const l of wording.labels as string[]) if (!/ · by \S/.test(l)) problems.push(`src/lib/ai-declared.ts: label "${l}" does not name who made it (" · by …")`);
    for (const d of [...wording.declared, ...wording.whose] as string[]) if (!NOT_AUTHOR.test(d)) problems.push(`src/lib/ai-declared.ts: "${d.slice(0, 60)}" does not say "not by the author"`);
    for (const d of wording.declared as string[]) if (!AI_GENERATED.test(d)) problems.push(`src/lib/ai-declared.ts: "${d}" does not say "AI-generated"`);
    // Where readers' images and the listen view are drawn after load: the label is used.
    for (const r of readers as { file: string; text: string }[]) {
      if (!/<AiLabel\b[\s\S]*?\bkind="image"[\s\S]*?\btext=\{AI_LABEL\.(image|imageBy)\b/.test(r.text)) problems.push(`${r.file}: a reader's image is shown without the AI label`);
    }
    // A design screen says it in words, or uses AiTag ("AI ⓘ", owner 2026-10-15), whose own words are checked here.
    const tag = code('src/components/ai-tag.tsx');
    if (!AI_GENERATED.test(tag) || !NOT_AUTHOR.test(tag)) problems.push('src/components/ai-tag.tsx: the AI tag does not say "AI-generated" and "not by the author"');
    for (const r of designs as { file: string; text: string }[]) {
      if (/<AiTag\b/.test(r.text)) continue;
      if (!AI_GENERATED.test(r.text)) problems.push(`${r.file}: a style's sample or a sheet's view is shown without "AI-generated"`);
    }
    // Away from the book's text, "not by the author" is not in sight (owner, 2026-11-12).
    for (const r of dropped as { file: string; text: string }[]) {
      if (NOT_AUTHOR.test(r.text)) problems.push(`${r.file}: says "not by the author" where people see it, away from the book's text (owner, 2026-11-12: only beside the book's text)`);
    }
    if (!/<AiLabel\s+kind="voice"/.test(player)) problems.push('src/components/chapter-player.tsx: the player shows the narration without the AI label');
    if (!/<AiLabel\s+kind="image"/.test(player)) problems.push('src/components/chapter-player.tsx: the listen view shows an image without the AI label');
    // Pictures shared off the site carry the whole declaration in the picture: there is no sheet to open there.
    if (!AI_GENERATED.test(card)) problems.push('quote cards with an image do not label the image as AI-generated');
    // The share cards say AI-generated · by {name}; "not by the author" is left to the book's text (owner, 2026-11-12).
    if (!AI_GENERATED.test(imageCard) || !/ · BY \$\{byline\(/.test(imageCard)) problems.push('the image share card does not say AI-generated and by whom');
    if (NOT_AUTHOR.test(imageCard)) problems.push('the image share card says "not by the author" (owner, 2026-11-12: AI-generated · by {name} only)');
    const cardAi = landing.match(/\bcardAi:\s*\(by: string\)\s*=>\s*`([^`]*)`/)?.[1] ?? '';
    if (!AI_GENERATED.test(cardAi) || !/ · BY \$\{by\b/.test(cardAi) || !/\{L\.cardAi\(by\)\}/.test(designCard)) problems.push('the remix share card (design-card, LANDING_WORDING.cardAi) does not say AI-generated and by whom');
    if (NOT_AUTHOR.test(cardAi) || NOT_AUTHOR.test(designCard)) problems.push('the remix share card says "not by the author" (owner, 2026-11-12: AI-generated · by {name} only)');
    return problems;
  },
  plant: (c) => {
    c.ch1 = c.ch1.replace(/not by the author/gi, '');
    c.glossary = c.glossary.replace(/class="ai-label"/g, 'class="clip-credit"');
    c.sheets.push({ what: 'planted', whose: 'The project made it.' });
    c.readers[0].text = c.readers[0].text.replace(/<AiLabel\b/g, '<Caption');
    c.card = c.card.replace(/AI[- ]generated/gi, 'picture');
    c.imageCard = c.imageCard.replace(/`\}<\/div>/, ' · NOT BY THE AUTHOR`}</div>');
    c.landing = c.landing.replace(/AI-GENERATED PICTURE/, 'PICTURE');
    c.dropped[0].text += ' alt="AI-generated sample, not by the author"';
    c.ch1 = c.ch1.replace(/<span class="ai-not-author">[\s\S]*?<\/span>/g, '');
    c.home = c.home.replace(/class="home-feed-empty"/g, 'class="home-feed-x"').replace(/class="ai-label"/g, 'class="by-line"');
  },
});

add({
  id: 'P2c',
  principle: 2,
  name: 'every narration and dialogue line in an adaptation script has a human author recorded',
  load: async () => ({
    scripts: walk('adaptations', /(^|\/)script\.md$/).map((f) => ({ file: f, text: read(f) })),
  }),
  run: ({ scripts }) => {
    const problems: string[] = [];
    for (const { file, text } of scripts) {
      for (const beat of parseBeats(text)) {
        for (const l of beat.inline) problems.push(`${file}:${l.line}: beat ${beat.n} ${l.field} written on the field line, with no author tag`);
        for (const l of [...beat.narration, ...beat.dialogue]) {
          const t = l.tag ?? '';
          if (!BOOK_TAG.test(t) && !PERSON_TAG.test(t))
            problems.push(`${file}:${l.line}: beat ${beat.n} line has no human author (\`book c<ch>-b<idx>\` or \`by FID <n> on <date>\`): ${l.text.slice(0, 60)}`);
        }
      }
    }
    return problems;
  },
  plant: (c) => {
    c.scripts.push({
      file: 'adaptations/planted/script.md',
      text: '## Beat 1 · Planted\n\n- **narration:**\n  - `new` A line a model wrote.\n- **dialogue:**\n  - Zei: An untagged line.\n',
    });
  },
});

// The recorded exception (owner ruling, Oct 5, 2026): 148 model-drafted spoken
// descriptions stay in the house narration, labelled. The list may only shrink.
const DESCRIPTION_EXCEPTIONS_MAX = 148;
const plainSpoken = (t: string) => t.replace(/\[([^\]]+)\]\(\/[^)]*\/\)/g, '$1');
add({
  id: 'P2d',
  principle: 2,
  name: 'spoken descriptions are written by a person or on the shrinking exception list',
  load: async () => ({
    exceptions: json('content/snowmoon/read-aloud/exceptions.json'),
    chapters: Array.from({ length: 32 }, (_, i) => json(`content/snowmoon/read-aloud/chapter-${i + 1}.json`)),
  }),
  run: ({ exceptions, chapters }) => {
    type Entry = { chapter: number; idx: number; read_aloud_sha256: string };
    type Override = { idx: number; read_aloud: string; written_by?: { fid?: unknown; date?: string } };
    const problems: string[] = [];
    const entries = exceptions.entries as Entry[];
    if (entries.length > DESCRIPTION_EXCEPTIONS_MAX)
      problems.push(`exceptions.json has ${entries.length} entries; the list may only shrink (max ${DESCRIPTION_EXCEPTIONS_MAX})`);
    const listed = new Map(entries.map((e) => [`${e.chapter}-${e.idx}`, e.read_aloud_sha256]));
    const used = new Set<string>();
    chapters.forEach((ch: { overrides: Override[] }, i: number) => {
      for (const o of ch.overrides) {
        const key = `${i + 1}-${o.idx}`;
        const by = o.written_by;
        if (by) {
          if (typeof by.fid !== 'number' || !/^\d{4}-\d{2}-\d{2}$/.test(by.date ?? '')) problems.push(`c${key}: written_by needs { fid, date }`);
          const n = plainSpoken(o.read_aloud).split(/\s+/).filter(Boolean).length;
          if (n > NARRATION_MAX_WORDS) problems.push(`c${key}: person-written description is ${n} words (max ${NARRATION_MAX_WORDS})`);
          if (listed.has(key)) problems.push(`c${key}: written by a person; remove it from exceptions.json`);
        } else if (listed.get(key) !== sha256(o.read_aloud)) {
          problems.push(`c${key}: model-drafted description is not on the exception list (or its text changed)`);
        } else used.add(key);
      }
    });
    for (const key of listed.keys()) if (!used.has(key) && !problems.some((p) => p.startsWith(`c${key}:`))) problems.push(`exceptions.json lists c${key}, which no longer has a description; remove it`);
    return problems;
  },
  plant: (c) => {
    c.chapters[0].overrides.push({ idx: 9999, read_aloud: 'A new description a model drafted.' });
    c.exceptions.entries.push({ chapter: 1, idx: 9999, read_aloud_sha256: sha256('A new description a model drafted.') });
  },
});
add({
  id: 'P2e',
  principle: 2,
  name: "the glossary's quotes (explanations and each word's first sentence) are the book's sentences, verbatim, at real block ids; no written definitions",
  load: async () => ({ glossary: json<Glossary>(GLOSSARY_FILE), blocks: Object.fromEntries(loadBlocks(ROOT)) }),
  run: ({ glossary, blocks }) => verifyGlossary(glossary, new Map(Object.entries(blocks))),
  plant: (c) => {
    // A model-style definition passed off as a quote, at a real block.
    c.glossary.terms[0].explanations.push({ block: 'c1-b9', chapter: 1, idx: 9, text: 'An invented word for a kind of bus.' });
    // And a first sentence that is not the book's (one word changed). test:glossary proves each kind alone.
    c.glossary.terms[1].first_sentence.text = c.glossary.terms[1].first_sentence.text.replace(/\w+/, 'Plainly');
  },
});

// P2i: the home page's "A moment from the book" (src/lib/home.ts) quotes the book, verbatim, at its block.
add({
  id: 'P2i',
  principle: 2,
  name: 'each "moment from the book" on the home page is whole sentences of its block, verbatim, at a real paragraph',
  load: async () => {
    const { HOME_MOMENTS } = await import('../src/lib/home');
    return { moments: clone(HOME_MOMENTS), blocks: Object.fromEntries(loadBlocks(ROOT)) };
  },
  run: async ({ moments, blocks }) => {
    const { momentProblems } = await import('../src/lib/home');
    const problems = momentProblems(moments, new Map(Object.entries(blocks)));
    if (!moments.length) problems.push('src/lib/home.ts: no moments');
    return problems;
  },
  plant: (c) => {
    // One word changed in a real sentence, and Design's screen block c1-b18 quoted as if a sentence.
    c.moments[0].text = c.moments[0].text.replace(/\w+/, 'Quietly');
    c.moments.push({ chapter: 1, block: 'c1-b18', text: 'Vote on: Badra St #1103.' });
  },
});

// P2j: character and place sheets as text (owner, 2026-10-10). The book's words on a sheet are the
// book's, verbatim, at their blocks; this edition's shorthand (descriptor) is shown only through
// <Shorthand>, which labels it "Invented ⓘ" and says the coding agent drafted it; the scene→place
// map (content/snowmoon/designs/scenes.json) is what npm run designs:scenes derives, and each
// assignment's evidence block exists, is inside its part, and is that place's fact or seeded image.
type SheetFile = { file: string; slug: string; facts: { chapter: number; idx: number; quote: string }[] };
/** The quote is in the text, and doesn't start or end in the middle of a word (owner, 2026-10-29: "word for word in its block"). */
const wholeWords = (text: string, q: string) => {
  for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + 1)) {
    const before = text[i - 1] ?? ' ', after = text[i + q.length] ?? ' ';
    const cutStart = /[\p{L}\p{N}]/u.test(q[0]) && /[\p{L}\p{N}]/u.test(before);
    const cutEnd = /[\p{L}\p{N}]/u.test(q[q.length - 1]) && /[\p{L}\p{N}]/u.test(after);
    if (!cutStart && !cutEnd) return true;
  }
  return false;
};
/** Every { chapter, idx, quote } anywhere in a design file (characters, places, props, styles, scenes). */
const quotesIn = (v: unknown): { chapter: number; idx: number; quote: string }[] =>
  Array.isArray(v) ? v.flatMap(quotesIn)
  : v && typeof v === 'object' ? [...(typeof (v as { quote?: unknown }).quote === 'string' && typeof (v as { chapter?: unknown }).chapter === 'number' && typeof (v as { idx?: unknown }).idx === 'number' ? [v as { chapter: number; idx: number; quote: string }] : []), ...Object.values(v).flatMap(quotesIn)]
  : [];
add({
  id: 'P2j',
  principle: 2,
  name: 'sheets: every quote in designs/** is word for word at its block (never cut mid-word), each shown shorthand is labelled Invented and model-drafted, scenes.json is up to date with its evidence in place',
  load: async () => {
    const { buildScenes } = await import('./designs-scenes');
    // Every quote in content/snowmoon/designs/** (owner, 2026-10-29), not only the characters' and places' facts.
    const sheets: SheetFile[] = walk('content/snowmoon/designs', /\.json$/).map((file) => {
        const j = json<{ slug?: string }>(file);
        return { file, slug: j.slug ?? path.basename(file, '.json'), facts: quotesIn(j) };
      });
    const sources = walk('src', /\.tsx$/).map((f) => ({ file: f, text: read(f) }));
    return {
      sheets,
      blocks: Object.fromEntries(loadBlocks(ROOT)),
      committed: read('content/snowmoon/designs/scenes.json'),
      derived: JSON.stringify(buildScenes(), null, 1) + '\n',
      seeded: json<{ images: { id: string; chapter: number; idx: number; location: string | null }[] }>('content/snowmoon/illustrations/published.json').images,
      sources,
    };
  },
  run: ({ sheets, blocks, committed, derived, seeded, sources }) => {
    const problems: string[] = [];
    const plain = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\*\*|__|\*|_/g, '').replace(/\\(.)/g, '$1');
    for (const sh of sheets as SheetFile[]) for (const f of sh.facts) {
      const b = blocks[`c${f.chapter}-b${f.idx}`] as { content: string } | undefined;
      if (!b) problems.push(`${sh.file}: c${f.chapter}-b${f.idx} is not a block of the book`);
      else if (!wholeWords(b.content, f.quote) && !wholeWords(plain(b.content), f.quote))
        problems.push(`${sh.file}: "${f.quote.slice(0, 50)}" is not word for word at c${f.chapter}-b${f.idx}${b.content.includes(f.quote) || plain(b.content).includes(f.quote) ? ' (it starts or ends mid-word)' : ''}`);
    }
    // The shorthand component: "Invented" in .info-word with the ⓘ (InfoLabel), and the drafted note.
    const comp = (sources as { file: string; text: string }[]).find((x) => x.file === 'src/components/design-sheets.tsx')?.text ?? '';
    const shorthand = comp.slice(comp.indexOf('export function Shorthand'), comp.indexOf('export type SheetImage'));
    if (!/<InventedLabel \/>/.test(shorthand) || !/word="Invented" kind="invented"/.test(comp)) problems.push('src/components/design-sheets.tsx: the shorthand is not labelled "Invented ⓘ" (InfoLabel, kind invented)');
    if (!/SH\.shorthandNote/.test(shorthand) || !/data-drafted="claude-coding-agent"/.test(shorthand)) problems.push('src/components/design-sheets.tsx: the shorthand does not say the coding agent drafted it');
    // Every screen that shows a sheet's descriptor does it through <Shorthand>.
    for (const x of sources as { file: string; text: string }[]) {
      if (x.file === 'src/components/design-sheets.tsx') continue;
      const shows = /\.descriptor\b/.test(x.text);
      if (shows && !/<Shorthand\b[^>]*descriptor=/.test(x.text)) problems.push(`${x.file}: shows a sheet's descriptor without <Shorthand> (Invented ⓘ, model-drafted)`);
      for (const m of x.text.matchAll(/\.descriptor\b/g)) {
        const line = x.text.slice(x.text.lastIndexOf('\n', m.index) + 1, x.text.indexOf('\n', m.index));
        if (!/<Shorthand\b|sheet\?\.descriptor &&|p\.descriptor &&/.test(line)) problems.push(`${x.file}: a descriptor shown outside <Shorthand>: ${line.trim().slice(0, 80)}`);
      }
    }
    // scenes.json: up to date, and each assignment's evidence in place.
    if (committed !== derived) problems.push('content/snowmoon/designs/scenes.json is out of date (npm run designs:scenes)');
    let parts: { chapter: number; start: number; end: number; place: string | null; evidence: string | null }[] = [];
    try {
      parts = JSON.parse(committed).parts;
    } catch {
      problems.push('content/snowmoon/designs/scenes.json does not parse');
    }
    const places = new Map((sheets as SheetFile[]).filter((x) => x.file.includes('/locations/')).map((x) => [x.slug, x]));
    for (const p of parts) {
      if (!p.place) continue;
      const where = `scenes.json c${p.chapter} ${p.start}–${p.end} (${p.place})`;
      const m = p.evidence?.match(/^c(\d+)-b(\d+)$/);
      if (!m || !blocks[p.evidence!]) {
        problems.push(`${where}: evidence ${p.evidence} is not a block of the book`);
        continue;
      }
      const [ch, idx] = [Number(m[1]), Number(m[2])];
      if (ch !== p.chapter || idx < p.start || idx > p.end) problems.push(`${where}: evidence ${p.evidence} is outside the part`);
      const loc = places.get(p.place);
      if (!loc) problems.push(`${where}: no such place sheet`);
      const isFact = loc?.facts.some((f) => f.chapter === ch && f.idx === idx);
      const isImage = (seeded as { chapter: number; idx: number; location: string | null }[]).some((s) => s.chapter === ch && s.idx === idx && s.location?.endsWith(`/${p.place}.json`));
      if (!isFact && !isImage) problems.push(`${where}: ${p.evidence} is neither a fact of this place nor a seeded image of it`);
    }
    return problems;
  },
  plant: (c) => {
    // One word of a quote changed; a descriptor shown bare; an assignment moved off its evidence.
    const sh = (c.sheets as SheetFile[]).find((x) => x.facts.length)!;
    sh.facts[0].quote = sh.facts[0].quote.replace(/\w+/, 'Plainly');
    // And a quote cut mid-word (bai.json had "…the Pafogai Du Minpe"): the words are in the block, the cut isn't allowed.
    const cut = (c.sheets as SheetFile[]).flatMap((x) => x.facts).find((f) => f !== sh.facts[0] && /\w{4}$/.test(f.quote))!;
    cut.quote = cut.quote.slice(0, -2);
    c.sources.push({ file: 'src/app/planted.tsx', text: '<p>{place.descriptor}</p>' });
    const j = JSON.parse(c.committed);
    const p = j.parts.find((x: { place: string | null }) => x.place);
    p.evidence = `c${p.chapter}-b${p.end + 1}`;
    c.committed = JSON.stringify(j, null, 1) + '\n';
  },
});

// Short labels (owner ruling, 2026-10-10, replacing 2026-10-09's): the ⓘ alone, opening the details.
// Each InfoLabel is a button showing only the ⓘ; its word and declaration are served visually hidden
// inside it, so they are its accessible name. P2g, P2h and P8f require the word there, the ⓘ, the
// declaration and the dialog, and plant a missing word.
type InfoLabelTag = { kind: string; word: string; shown: string; hidden: string; dialog: boolean; icon: boolean };
function infoLabels(html: string): InfoLabelTag[] {
  const $ = cheerio.load(html);
  return $('button.info-label').map((_, el) => {
    const b = $(el);
    const shown = b.clone();
    shown.find('.sr-only, svg').remove();
    return {
      kind: b.attr('data-label') ?? '',
      word: b.find('.info-word').text().trim(),
      shown: shown.text().trim(),
      hidden: b.find('.sr-only').text().trim(),
      dialog: b.attr('aria-haspopup') === 'dialog',
      icon: b.find('svg.info-i').length === 1,
    };
  }).get();
}
function infoLabelProblems(where: string, l: InfoLabelTag, word: string): string[] {
  const problems: string[] = [];
  if (l.word !== word) problems.push(`${where}: the label's word, read with it, is "${l.word}", not "${word}"`);
  if (!l.icon) problems.push(`${where}: the "${word}" label has no ⓘ`);
  if (l.shown) problems.push(`${where}: the "${word}" label shows "${l.shown}" beside the ⓘ (the ⓘ alone, owner ruling 2026-10-10)`);
  if (!l.dialog) problems.push(`${where}: the "${word}" label does not open its details (aria-haspopup="dialog")`);
  if (l.hidden.replace(/[()\s]/g, '').length < 10) problems.push(`${where}: the "${word}" label serves no declaration`);
  return problems;
}
const WORD_SPAN = (word: string) => `<span class="info-word sr-only">${word}</span>`;
const blankWord = (html: string, word: string) => html.replace(WORD_SPAN(word), '<span class="info-word sr-only"></span>');

add({
  id: 'P2g',
  principle: 2,
  name: 'on every chapter page as served, each screen redrawn from a template carries the ⓘ named "Redrawn"; screens drawn as in the book get no marker',
  load: async () => {
    const { LABELS } = await import('../src/lib/labels');
    return { word: LABELS.redrawn.word as string, pages: await Promise.all(Array.from({ length: 32 }, async (_, i) => ({ n: i + 1, html: await page(`/chapter/${i + 1}`) }))) };
  },
  run: ({ word, pages }) => {
    const problems: string[] = [];
    let redrawn = 0;
    for (const { n, html } of pages as { n: number; html: string }[]) {
      const $ = cheerio.load(html);
      const figures = $('figure.block[data-source]');
      if (!figures.length && /<figure class="block (screen|figure)/.test(html)) problems.push(`chapter ${n}: screens carry no data-source, so their markers cannot be checked`);
      figures.each((_, el) => {
        const f = $(el);
        const id = f.attr('id') ?? '?';
        const labels = infoLabels($.html(f)).filter((l) => l.kind === 'redrawn');
        if (f.attr('data-source') === 'template') {
          redrawn++;
          if (labels.length !== 1) problems.push(`${id}: redrawn from a template, but has ${labels.length} "Redrawn" labels`);
          for (const l of labels) problems.push(...infoLabelProblems(id, l, word));
        } else if (labels.length) problems.push(`${id}: drawn as in the book, but marked "Redrawn"`);
      });
    }
    if (!redrawn) problems.push('no screen redrawn from a template found to check');
    return problems;
  },
  plant: (c) => {
    const p = c.pages.find((x: { html: string }) => x.html.includes(WORD_SPAN(c.word)));
    if (p) p.html = blankWord(p.html, c.word);
  },
});
add({
  id: 'P2h',
  principle: 2,
  name: 'Listen shows the ⓘ named "AI description" while a model-drafted description plays',
  load: async () => {
    const { LABELS } = await import('../src/lib/labels');
    const L = LABELS.aiDescription;
    return { word: L.word as string, props: { word: L.word as string, kind: 'ai-description' as const, declaration: L.declaration, title: L.title, body: [...L.body] }, player: code('src/components/chapter-player.tsx') };
  },
  run: async ({ word, props, player }) => {
    const { InfoLabel } = await import('../src/components/info-label');
    const problems: string[] = [];
    if (!/\bAI\b/.test(word) || !/description/i.test(word)) problems.push(`src/lib/labels.ts: the word "${word}" does not say "AI description"`);
    if (!/not the author/i.test(props.declaration)) problems.push('src/lib/labels.ts: the AI description declaration does not say it is not the author\'s words');
    const labels = infoLabels(renderToStaticMarkup(createElement(InfoLabel, props)));
    if (labels.length !== 1) problems.push('the AI description label does not render as one label');
    for (const l of labels) problems.push(...infoLabelProblems('Listen', l, word));
    // Drawn in the player wherever the current line is a description.
    const branch = player.match(/current\?\.description \?([\s\S]*?)\{current\.description\}/)?.[1] ?? '';
    if (!/<InfoLabel\b[\s\S]*?word=\{LABELS\.aiDescription\.word\}[\s\S]*?kind="ai-description"/.test(branch)) problems.push('src/components/chapter-player.tsx: a spoken description plays without the "AI description" label');
    return problems;
  },
  plant: (c) => {
    c.props.word = '';
  },
});

add({
  id: 'P2u',
  principle: 2,
  name: "a storyboard picture the guide drafted keeps the person's request word for word, the guide's model, its draft, every reference with why, and every edit (Nate's ruling, 2026-11-22)",
  load: async () => {
    const { guideRecipe } = await import('../src/lib/voice/guide');
    // The real recipe builder (shot-picture.ts calls it), on a guide draft the person edited.
    const recipe = guideRecipe({
      guide: { model: CHAT.model, host: CHAT.route, open: true },
      request: { text: 'Make him lean in on shot 4.', id: '00000000-0000-4000-8000-000000000001', madeAt: '2026-11-23T00:00:00.000Z' },
      drafted: { prompt: 'Lord Ephelion leans over the lectern.', references: [{ role: 'anchor-scene', ref: 'scene', why: 'the place and the light' }] },
      sent: { prompt: 'Lord Ephelion leans over the lectern, closer.', references: [{ role: 'anchor-scene', ref: 'scene' }] },
    });
    return { recipe: JSON.parse(JSON.stringify(recipe)) as Record<string, unknown> };
  },
  run: async ({ recipe }) => {
    const { guideRecipeProblems } = await import('../src/lib/voice/guide');
    return guideRecipeProblems(recipe as never).map((x) => `a guided picture's recipe: ${x}`);
  },
  plant: (c) => {
    delete (c.recipe as { request?: unknown }).request;
  },
});

add({
  id: 'P2v',
  principle: 2,
  name: "an improvised take's words are its performer's: transcribed from their take, corrected only by them (kept with the words before), and never written or edited by a model or the guide (DRAFT, for Nate's reread, 2026-11-24)",
  load: async () => ({
    correct: read('src/lib/voice/correct-words.ts'),
    route: read('src/app/api/voice/drafts/[id]/words/route.ts'),
    guide: read('src/lib/voice/guide.ts'),
    guideServer: read('src/lib/voice/guide-server.ts'),
  }),
  run: (c) => {
    const p: string[] = [];
    const model = /from '[^']*(elevenlabs|chat\/|images\/fal|challenge\/models|guide-server|ai-gateway|batch-model)[^']*'|\bcomplete\(|speechToText\(|fetch\(/;
    if (model.test(c.correct) || model.test(c.route)) p.push('correcting the words reaches a model or a service: only the person changes them');
    if (!/corrections: \[\.\.\.spoken\.corrections, correction\]/.test(c.correct) || !/byFid: fid, sentences: spoken\.sentences/.test(c.correct)) p.push('a correction is not kept with the words before it and who made it');
    if (!/speechWordsIn\(s, \[\.\.\.c\.sentences, \.\.\.\(c\.otherWords \?\? \[\]\)\]\)/.test(c.guide)) p.push("the guide's drafts aren't checked against the spoken words");
    if (!/sentences: spokenSentences\(draft\.recipe/.test(c.guideServer)) p.push('the guide is not given the spoken words as the board\'s sentences');
    return p;
  },
  plant: (c) => {
    c.correct = `import { complete } from '../chat/model';\n${c.correct}`;
  },
});

// ---------------------------------------------------------------------------
// P3. The allowlist records each model's license and whether its weights are
//     open; every model in use is on it; closed models in use are reported.
// ---------------------------------------------------------------------------
add({
  id: 'P3a',
  principle: 3,
  name: 'every allowlisted model records its license line and open_weights',
  load: async () => json('config/models.json').models,
  run: (models) =>
    models.flatMap((m: { id: string; license_line?: string; open_weights?: unknown }) => [
      ...(m.license_line ? [] : [`${m.id}: no license_line`]),
      ...(typeof m.open_weights === 'boolean' ? [] : [`${m.id}: open_weights is not recorded`]),
    ]),
  plant: (models) => {
    delete models[0].license_line;
  },
});
add({
  id: 'P3b',
  principle: 3,
  name: 'every model named in a recipe is on the allowlist; closed ones are reported',
  load: async () => {
    const used = new Map<string, string>();
    for (const f of walk('content/snowmoon/recipes/narration', /\.json$/)) used.set(json(f).model.repo, f);
    for (const f of walk('content/snowmoon/recipes/images', /chapter-\d+\.json$|cast|locations|test|style/)) {
      const m = json(f).model;
      if (m?.repo) used.set(m.repo, f);
    }
    // Hosted renders (adaptation trials and picks): every endpoint must belong to an allowlisted model.
    const endpoints = new Map<string, string>();
    for (const f of walk('adaptations', /(^|\/)recipe\.json$/)) {
      for (const im of (json(f).images ?? []) as { endpoint?: string }[]) if (im.endpoint) endpoints.set(im.endpoint, f);
    }
    // Closed models (owner, 2026-10-18: allowed when every recipe and label names them): a version's recipe
    // file (adaptations/<seed>/versions/<n>.json, closed_model.endpoint) and each per-picture recipe marked
    // closed_model: true (adaptations/**/<id>.recipe.json, model).
    for (const f of walk('adaptations', /\/versions\/\d+\.json$/)) {
      const e = (json(f).closed_model as { endpoint?: string } | undefined)?.endpoint;
      if (e) endpoints.set(e, f);
    }
    for (const f of walk('adaptations', /\.recipe\.json$/)) {
      const r = json(f) as { closed_model?: unknown; model?: unknown };
      if (r.closed_model === true && typeof r.model === 'string') endpoints.set(r.model, f);
    }
    // Readers' images (slice 1): the image model's endpoint and the prompt check, as configured.
    endpoints.set(IMAGES.model.endpoint, 'src/lib/config.ts IMAGES.model');
    endpoints.set(IMAGES.guardModel, 'src/lib/config.ts IMAGES.guardModel');
    // Step 4: reference pictures (a sheet's side and back views; images made with a sheet's views).
    endpoints.set(IMAGES.editModel.endpoint, 'src/lib/config.ts IMAGES.editModel');
    // Model choice (IMAGES.designs.modelChoice): every model a sheet's views can be made with, offered or not.
    for (const m of SHEET_MODELS) for (const c of [m.front, m.views]) endpoints.set(c.endpoint, `src/lib/images/sheet-models.ts ${m.id}`);
    for (const [k, id] of Object.entries(VOICE.models)) endpoints.set(id, `src/lib/config.ts VOICE.models.${k}`);
    return { models: json('config/models.json').models, used: [...used.entries()], endpoints: [...endpoints.entries()] };
  },
  run: ({ models, used, endpoints }) => {
    const problems: string[] = [];
    for (const [endpoint, file] of endpoints) {
      const m = models.find((x: { hosted?: { endpoints?: Record<string, number | null> } }) => x.hosted?.endpoints && endpoint in x.hosted.endpoints);
      if (!m) problems.push(`hosted endpoint ${endpoint} (used in ${file}) is not on the allowlist`);
      else if (m.open_weights === false) console.log(`  note: closed model in use: ${m.name ?? m.id} (${m.maker ?? 'maker not recorded'}), ${endpoint}, in ${file}`);
    }
    for (const [repo, file] of used) {
      const m = models.find((x: { repo: string }) => x.repo === repo);
      if (!m) problems.push(`${repo} (used in ${file}) is not on the allowlist`);
      else if (m.open_weights === false) console.log(`  note: closed model in use: ${repo}`);
    }
    return problems;
  },
  plant: (c) => {
    c.used.push(['example/closed-model', 'planted']);
    c.endpoints.push(['fal-ai/not-allowlisted', 'planted']);
  },
});

add({
  id: 'P3c',
  principle: 3,
  name: 'every committed recipe file declares assist: which inputs a model drafted (null if none)',
  load: async () => ({
    models: json('config/models.json'),
    recipes: walk('content/snowmoon/recipes', /\.json$/).map((f) => ({ file: f, data: json(f) })),
  }),
  run: ({ models, recipes }) => {
    const drafting = new Set(((models.drafting ?? []) as { id: string }[]).map((m) => m.id));
    const problems: string[] = [];
    for (const { file, data } of recipes) {
      if (!('assist' in data)) problems.push(`${file}: no assist field`);
      else if (data.assist !== null && !drafting.has(data.assist.model)) problems.push(`${file}: assist.model ${data.assist.model} is not in config/models.json drafting`);
    }
    return problems;
  },
  plant: (c) => {
    delete c.recipes[0].data.assist;
  },
});

add({
  id: 'P3d',
  principle: 3,
  name: 'live database: house narration recipes declare assist (recipes.assist or recipe_assist)',
  load: async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const empty = { skipped: '', ids: [] as string[], withColumn: [] as string[], withSide: [] as string[] };
    if (!url || !key) return { ...empty, skipped: 'NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY not set' };
    const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'studio' };
    const get = async (q: string) => fetch(`${url}/rest/v1/${q}`, { headers });
    const side = await get('recipe_assist?select=recipe_id&limit=1');
    if (side.status === 404) return { ...empty, skipped: 'studio.recipe_assist does not exist yet (migration 0005 not applied)' };
    const [house] = await (await get('house_narrations?select=narration_id&work_id=eq.snowmoon&chapter=eq.1')).json();
    const segs = (await (await get(`narration_segments?select=recipe_id&narration_id=eq.${house.narration_id}`)).json()) as { recipe_id: string }[];
    const ids = segs.map((x) => x.recipe_id);
    const inList = `(${ids.join(',')})`;
    const recipes = (await (await get(`recipes?select=id,assist&id=in.${inList}`)).json()) as { id: string; assist: unknown }[];
    const sides = (await (await get(`recipe_assist?select=recipe_id&recipe_id=in.${inList}`)).json()) as { recipe_id: string }[];
    return { skipped: '', ids, withColumn: recipes.filter((r) => r.assist).map((r) => r.id), withSide: sides.map((r) => r.recipe_id) };
  },
  run: ({ skipped, ids, withColumn, withSide }) => {
    if (skipped) return [`skipped: ${skipped}`];
    const have = new Set([...withColumn, ...withSide]);
    const missing = ids.filter((id) => !have.has(id)).length;
    return missing ? [`${missing} of ${ids.length} chapter 1 narration recipes have no assist record (run scripts/backfill-recipe-assist.ts)`] : [];
  },
  plant: (c) => {
    c.skipped = '';
    c.ids = [...c.ids, '00000000-0000-0000-0000-00000000dead'];
  },
});

// P3e (branch remix-model-choice): the remix form's model picker keeps the open models the default and first in the
// list, whether the switch is on or off; every closed choice names its maker; every model it calls is on the allowlist.
add({
  id: 'P3e',
  principle: 3,
  name: 'the default is open: the remix form\'s and the challenge\'s model choice list the open models first, as the default (one exception: GPT Image 2.5 Sunburst for the challenge, for those who can use it, until entries close); the admins\' chapter pictures start on GPT Image 2.5 Sunburst where it is offered (DRAFT, owner 2026-11-18, pending his reread), with FLUX still offered; closed ones name their maker and are allowlisted',
  load: async () => ({
    all: clone(SHEET_MODELS) as unknown as (typeof SHEET_MODELS)[number][],
    offeredOn: sheetModelsOffered(true, true).map((m) => m.id) as string[],
    offeredOff: sheetModelsOffered(false).map((m) => m.id) as string[],
    form: (modelChoicesFor('fork', 'character', true) ?? []).map((m) => ({ id: m.id, open: m.open })),
    allowlist: (json('config/models.json').models as { id: string; open_weights: boolean; maker?: string }[]),
    // The challenge's Model row (branch challenge-models): the same rule, for a visitor where every model is offered.
    challenge: clone(CHALLENGE_MODELS) as unknown as (typeof CHALLENGE_MODELS)[number][],
    challengeOn: challengeModelsFor({ country: 'FR', region: null }, true, true).map((m) => ({ id: m.id, open: m.open })),
    challengeOff: challengeModelsFor({ country: 'FR', region: null }, false).map((m) => m.id) as string[],
    // The row's starting model for every kind of visitor (owner, 2026-11-09: P3's one exception, the challenge only).
    defaults: defaultCases().map((c) => ({ c, id: challengeDefaultModel(c) as string })),
    // The admins' chapter pictures (owner, 2026-11-18, DRAFT pending his reread): GPT where offered, else FLUX; FLUX offered.
    chapter: ([{ country: 'US', region: null }, { country: 'FR', region: null }, { country: 'CN', region: null }, { country: 'UA', region: '43' }, { country: null, region: null }] as const).flatMap((where) =>
      [true, false].map((on) => ({ where, on, id: chapterDefaultModel(where, on), offered: challengeModelsFor(where, on).map((m) => m.id as string) })),
    ),
  }),
  run: (c) => {
    const p = sheetModelProblems(c.all);
    p.push(...challengeModelProblems(c.challenge).map((x) => `challenge: ${x}`));
    p.push(...challengeDefaultProblems(c.defaults).slice(0, 5).map((x) => `challenge: ${x}`));
    p.push(...chapterDefaultProblems(c.chapter));
    if (!c.challengeOn.length || c.challengeOn[0].id !== DEFAULT_CHALLENGE_MODEL || !c.challengeOn[0].open) p.push('challenge: the Model row does not offer the open default first');
    if (c.challengeOff.length !== 1 || c.challengeOff[0] !== DEFAULT_CHALLENGE_MODEL) p.push(`challenge: with CHALLENGE.modelChoice off, more than the open default is offered: ${c.challengeOff.join(', ')}`);
    for (const m of c.challenge) {
      const a = c.allowlist.find((x) => x.id === m.allowlistId || x.id === m.allowlistId.replace(/-edit$/, ''));
      if (!a) { p.push(`challenge: ${m.id}: ${m.allowlistId} is not on config/models.json`); continue; }
      if (a.open_weights !== m.open) p.push(`challenge: ${m.id}: says ${m.open ? 'open' : 'closed'}, config/models.json says open_weights ${a.open_weights}`);
      if (!m.open && a.maker !== m.maker) p.push(`challenge: ${m.id}: maker ${m.maker} differs from config/models.json (${a.maker})`);
    }
    if (c.offeredOn[0] !== DEFAULT_SHEET_MODEL) p.push(`with the switch on, the first choice offered is ${c.offeredOn[0]}`);
    if (c.offeredOff.length !== 1 || c.offeredOff[0] !== DEFAULT_SHEET_MODEL) p.push(`with the switch off, more than the open default is offered: ${c.offeredOff.join(', ')}`);
    if (!c.form.length || c.form[0].id !== DEFAULT_SHEET_MODEL || !c.form[0].open) p.push('the remix form does not show the open default first');
    for (const m of c.all) {
      for (const id of [m.front.id, m.views.id]) {
        const a = c.allowlist.find((x) => x.id === id || x.id === id.replace(/-edit$/, ''));
        if (!a) { p.push(`${m.id}: ${id} is not on config/models.json`); continue; }
        if (a.open_weights !== m.open) p.push(`${m.id}: says ${m.open ? 'open' : 'closed'}, config/models.json says open_weights ${a.open_weights}`);
        if (!m.open && a.maker !== m.maker) p.push(`${m.id}: maker ${m.maker} differs from config/models.json (${a.maker})`);
      }
    }
    return p;
  },
  plant: (c) => {
    c.all = [...c.all].reverse();
    c.form = [...c.form].reverse();
    c.challenge = [...c.challenge].reverse();
    // A wider default: GPT for a wallet account too.
    c.defaults = c.defaults.map((d) => (d.c.wallet ? { ...d, id: 'gpt-image-2.5-sunburst' } : d));
    // The admins' chapter pictures starting on GPT where OpenAI doesn't serve, and on Gemini elsewhere.
    c.chapter = c.chapter.map((x) => ({ ...x, id: x.offered.includes('gpt-image-2.5-sunburst') ? 'gemini-3.1-flash-image' : 'gpt-image-2.5-sunburst' }));
  },
});

// ---------------------------------------------------------------------------
// P4. No model output is published without a signed-in person's action.
// ---------------------------------------------------------------------------
// The rules, the named exemptions and the agents' draft-only form (owner, 2026-10-20) live in scripts/lib/p4a.ts,
// so scripts/test-agents.ts can prove them on planted routes (a draft-only route passes; one that can publish,
// or keep, fails).
add({
  id: 'P4a',
  principle: 4,
  name: 'every write route requires a signed-in FID or wallet (or, where named, is a sign-in); an agent\'s route only creates drafts',
  load: async () => [...walk('src/app/api', /route\.tsx?$/), ...walk('src/app/mcp', /route\.tsx?$/)].map((f) => ({ file: f, src: read(f) })),
  run: (routes) => p4aProblems(routes, read),
  plant: (routes) => {
    routes.push({ file: 'src/app/api/planted/route.ts', src: 'export async function POST() { return new Response("ok"); }' });
  },
});
add({
  id: 'P4b',
  principle: 4,
  name: 'published generated assets record whose action published them',
  load: async () => {
    // The edition's chapter pictures an admin kept (owner, 2026-11-18): each decision in the database names the admin
    // (FID, handle as it was then) and the time; each version names the admin who made it. Read-only, when
    // STUDIO_DATABASE_URL is set.
    type Dec = { id: string; by_fid: string; decided_at: Date | null; action: string; made_by_fid: string | null };
    let decisions: Dec[] = [];
    if (process.env.STUDIO_DATABASE_URL) {
      const sql = postgres(process.env.STUDIO_DATABASE_URL, { prepare: false, max: 1 });
      try {
        const [t] = await sql`select to_regclass('studio.chapter_picture_decisions') is not null as ok`;
        if (t.ok) decisions = [...(await sql<Dec[]>`select d.id::text, d.by_fid::text, d.decided_at, d.action, v.made_by_fid::text from studio.chapter_picture_decisions d left join studio.chapter_picture_versions v on v.id = d.version_id`)];
      } finally {
        await sql.end();
      }
    }
    return {
      images: json('content/snowmoon/illustrations/published.json'),
      narration: Array.from({ length: 32 }, (_, i) => json(`content/snowmoon/narration/kokoro-af_heart/chapter-${i + 1}.json`)),
      decisions,
      admins: ADMINS as readonly number[],
    };
  },
  run: ({ images, narration, decisions, admins }) => {
    // Allowed paths: an in-app action by a signed-in FID, or the maintainer
    // publishing via a script, with the date and an evidence file in the repo.
    type By = { fid?: unknown; action?: string; role?: string; script?: string; date?: string; evidence?: string };
    const ok = (p: By | undefined) => {
      if (!p || typeof p.fid !== 'number' || !p.action) return false;
      if (p.role !== 'maintainer') return true;
      return !!p.script && existsSync(p.script) && /^\d{4}-\d{2}-\d{2}$/.test(p.date ?? '') && !!p.evidence && existsSync(p.evidence);
    };
    const problems: string[] = [];
    const want = '{ fid, action } (maintainer: + script, date, evidence file)';
    if (!ok(images.published_by)) problems.push(`illustrations/published.json: no valid published_by ${want}`);
    const missing = narration.filter((x: { published_by?: By }) => !ok(x.published_by)).length;
    if (missing) problems.push(`narration: ${missing} of 32 chapter indexes have no valid published_by ${want}`);
    for (const d of decisions ?? []) {
      if (!admins.includes(Number(d.by_fid)) || !d.decided_at || !d.action) problems.push(`chapter picture decision ${d.id}: doesn't name an admin and a time (FID ${d.by_fid})`);
      if (d.made_by_fid !== null && !admins.includes(Number(d.made_by_fid))) problems.push(`chapter picture decision ${d.id}: shows a picture made by FID ${d.made_by_fid}, not an admin`);
    }
    return problems;
  },
  plant: (c) => {
    c.decisions = [...(c.decisions ?? []), { id: 'planted', by_fid: '4242', decided_at: new Date(), action: 'keep', made_by_fid: '4242' }];
    delete c.images.published_by;
    c.narration[0].published_by = { ...c.narration[0].published_by, evidence: 'docs/prompts/does-not-exist.md' };
  },
});

// ---------------------------------------------------------------------------
// P5. Nothing is marked canon, official, or featured. Moderators can only hide.
// ---------------------------------------------------------------------------
const MARK = /\b(canon|canonical|official|featured|pinned|editor'?s pick|staff pick)\b/i;
// Sentences that deny a mark are allowed ("not canon", "Nothing in this edition is official").
const DENIAL = /\b(not|no|never|nothing|isn't|aren't|without)\b[^.]{0,60}\b(canon|canonical|official|featured)\b|\b(canon|official)\b[^.]{0,20}\b(not|never)\b/i;
add({
  id: 'P5a',
  principle: 5,
  name: 'no schema field and no UI text marks anything canon, official, or featured',
  load: async () => ({
    sql: walk('supabase/migrations', /\.sql$/).map((f) => ({ file: f, text: read(f) })),
    ui: walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  }),
  run: ({ sql, ui }) => {
    const problems: string[] = [];
    for (const { file, text } of sql) {
      for (const line of text.split('\n')) {
        const code = line.replace(/--.*$/, '');
        if (MARK.test(code)) problems.push(`${file}: ${code.trim().slice(0, 80)}`);
      }
    }
    for (const { file, text } of ui) {
      // UI-visible strings: JSX text and string literals.
      for (const m of text.matchAll(/(?:>([^<>{}]{3,})<|'([^'\n]{3,})'|"([^"\n]{3,})"|`([^`]{3,})`)/g)) {
        const s = m[1] ?? m[2] ?? m[3] ?? m[4];
        if (MARK.test(s) && !DENIAL.test(s)) problems.push(`${file}: "${s.trim().slice(0, 80)}"`);
      }
    }
    return problems;
  },
  plant: (c) => {
    c.sql.push({ file: 'planted.sql', text: 'alter table studio.elements add column featured boolean;' });
  },
});
add({
  id: 'P5b',
  principle: 5,
  name: 'moderator and admin powers: hide, and write a labelled pick; only an admin-only page (404 to everyone else) may sort',
  load: async () => walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  // The rule and its one exception (owner, 2026-11-05) live in scripts/lib/p5b.ts; test:admin-activity proves each fault.
  run: (files) => p5bProblems(files),
  plant: (files) => {
    // A PUBLIC page that checks isAdmin and sorts by counts must still fail.
    files.push(P5B_PLANTS.publicSort);
  },
});
add({
  id: 'P5b-review',
  principle: 5,
  name: 'the admins\' private review tables (owner\'s P5b line, reread 2026-11-23): only src/lib/review writes them, and no other file reads them',
  load: async () => walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  // The same rule as P5b (scripts/lib/p5b.ts); test:bounty-review and test:admin-activity prove each planted fault.
  run: (files) => p5bProblems(files).filter((p) => /private review tables/.test(p)),
  plant: (files) => {
    // A route outside src/lib/review that writes a review label must fail.
    files.push(P5B_PLANTS.reviewWriteElsewhere);
  },
});
add({
  id: 'P5j',
  principle: 5,
  name: 'admin publishing code (the owner\'s ruling of 2026-11-18, reread 2026-11-19) touches only the edition\'s chapter pictures: one file, gated by the admin check, new rows only',
  load: async () => walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  // The rule is in scripts/lib/p5b.ts (p5jProblems); test:chapter-pictures proves each of its planted faults.
  run: (files) => p5jProblems(files),
  plant: (files) => {
    // Admin publishing code that also writes another table (here, people's published work) must fail.
    files.push(P5J_PLANTS.otherTable);
  },
});
// A pick is always labelled and switchable, and the reader's choice stays on their device (owner, reread 2026-10-29).
// Admin picks only (studio.picks is each person's own design picks, a different thing).
const PICK_RENDER = /\badminPick\b|<AdminPick\b|admin_picks/;
add({
  id: 'P5d',
  principle: 5,
  name: 'every pick shows "Picked by @…" and the switch (Most liked, Newest, Liked by me); the choice stays on the device',
  load: async () => walk('src', /\.tsx$/).map((f) => ({ file: f, text: read(f) })),
  run: (files) => {
    const problems: string[] = [];
    const sw = files.find((f: { file: string }) => f.file.endsWith('pick-switch.tsx'));
    for (const f of files.filter((x: { file: string; text: string }) => PICK_RENDER.test(x.text) && x !== sw)) {
      if (!/Picked by @|PICK_LABEL/.test(f.text)) problems.push(`${f.file}: shows a pick without "Picked by @…"`);
      if (!/<PickSwitch\b/.test(f.text)) problems.push(`${f.file}: shows a pick without the switch`);
    }
    if (problems.length && !sw) problems.push('src/components/pick-switch.tsx: missing');
    if (sw) {
      for (const v of ['Most liked', 'Newest', 'Liked by me']) if (!sw.text.includes(v)) problems.push(`${sw.file}: no "${v}"`);
      if (!/localStorage/.test(sw.text)) problems.push(`${sw.file}: the choice isn't kept on the device`);
      if (/method:\s*['"](POST|PUT|PATCH)['"]/i.test(sw.text)) problems.push(`${sw.file}: sends something; the choice must stay on the device`);
    }
    return problems;
  },
  plant: (files) => {
    files.push({ file: 'src/components/planted-pick.tsx', text: 'export const X = ({ adminPick }: { adminPick: string }) => <img alt={adminPick} />;' });
  },
});
add({
  id: 'P5e',
  principle: 5,
  name: 'picks order nothing outside the pick code (not the feed, search, profiles, the agent tools or the read API)',
  load: async () => walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  run: (files) =>
    files
      .filter((f: { file: string; text: string }) => /\badmin_picks\b/.test(f.text))
      .filter((f: { file: string }) => !/^src\/lib\/picks\.ts$|pick-switch\.tsx$|^src\/app\/api\/admin\/picks\//.test(f.file))
      .map((f: { file: string }) => `${f.file}: reads picks outside the pick code (src/lib/picks.ts, the pick switch, /api/admin/picks)`),
  plant: (files) => {
    files.push({ file: 'src/lib/images/data.ts', text: 'select e.* from studio.elements e left join studio.admin_picks p on p.element_id = e.id order by p.at' });
  },
});
// The remix challenge (owner, 2026-10-31: "No ordering by engagement or payment"): entries, sheets to start from and
// "Posted on" are in time order and nothing else (scripts/lib/p5g.ts). One narrow exception (owner, 2026-11-04): "Bases
// to start from" may follow the bases' fixed style order (CHALLENGE.baseStyles), there only; entries stay time order.
// A second (owner, 2026-11-04): /challenge's random selection, a fresh unweighted shuffle of every remix on each visit.
add({
  id: 'P5g',
  principle: 5,
  name: 'the remix challenge orders entries, sheets and "Posted on" by time only (never by likes, built-on, scores or payments); only "Bases to start from" may follow the bases\' fixed style order; only a character\'s whole list of bases, the entries\' "Shuffled" order, "Surprise me" (the curated moments, in book order) and the Style row\'s "Random" (every published style) may shuffle, unweighted',
  load: async () => walk('src', /\.tsx?$/).filter((f) => P5G_FILES.test(f)).map((f) => ({ file: f, text: read(f) })),
  run: (files) => p5gProblems(files),
  plant: (files) => {
    // A weighted shuffle (owner, 2026-11-04): the random selection's exception must not let one through. (The bases'
    // planted violation, an entries list ordered by style, is proven in scripts/test-challenge.ts.)
    const i = files.findIndex((f: { file: string }) => f.file === 'src/lib/challenge/shuffle.ts');
    files[i] = { ...files[i], text: files[i].text.replace('export function shuffleFresh<T>(items: readonly T[]', 'export function shuffleFresh<T extends { likes: number }>(items: readonly T[]').replace('const j = below(i + 1, random);', 'const j = below(Math.min(i + 1, 1 + out[i].likes), random);') };
  },
});
// While the challenge runs (owner, 2026-11-04): no remix, like or built-on count on its remix cards, and no "most
// remixed" sort on the feed: newest first, by character, and nothing else (scripts/lib/p5g.ts, p5iProblems).
add({
  id: 'P5i',
  principle: 5,
  name: 'the challenge\'s remix cards and feed show no remix, like or built-on count, and the feed has no "most remixed" sort (newest first only)',
  load: async () => P5I_FILES.map((f) => ({ file: f, text: read(f) })),
  run: (files) => p5iProblems(files),
  plant: (files) => {
    // A like count on the card.
    const i = files.findIndex((f: { file: string }) => f.file === 'src/components/challenge-remix-card.tsx');
    files[i] = { ...files[i], text: files[i].text.replace('<span className="ch-card-by">', '<span className="ch-card-likes">{r.likes} likes</span><span className="ch-card-by">') };
  },
});
// P2m (branch challenge-moments, owner 2026-11-05, answer 2): the six character cards and the moments' titles and scene
// lines are drafted by the coding agent; /challenge doesn't go public until the owner approves them (CHALLENGE.cardsApproved,
// CHALLENGE.sceneLinesApproved), and until then every card carries the "Draft wording" mark.
add({
  id: 'P2m',
  principle: 2,
  name: 'the challenge\'s agent-drafted cards and scene lines are approved by the owner before /challenge goes public, and marked "Draft wording" until then',
  load: async () => ({ c: { public: CHALLENGE.public as boolean, cardsApproved: CHALLENGE.cardsApproved as boolean, sceneLinesApproved: CHALLENGE.sceneLinesApproved as boolean }, files: [{ file: 'src/lib/challenge/view.ts', text: read('src/lib/challenge/view.ts') }] }),
  run: ({ c, files }) => p2mProblems(c, files),
  plant: (x) => {
    x.c.public = true;
    x.c.cardsApproved = false;
  },
});
// P8i (owner, 2026-11-17): principle 9 is retired, and with it P9g's spoiler rules (the first layer from chapters 1-14,
// the "Later in the book (spoilers)" fold, no spoiler mark, chapters on moment chips, the reader's chapter gating, the
// cards nowhere else, the exception's end). What wasn't about spoilers stays: the challenge's cards and moments quote
// the book word for word at blocks that exist, one card per challenge character.
add({
  id: 'P8i',
  principle: 8,
  name: "the remix challenge's cards and moments quote the book word for word, each at a block that exists; one card per challenge character, its \"Where they appear\" in book order (the part of the retired P9g that wasn't about spoilers)",
  load: async () => ({
    cards: clone(CARDS),
    moments: clone(MOMENTS),
    characters: [...CHALLENGE.characters],
    blocks: Object.fromEntries(loadBlocks(ROOT)),
  }),
  run: (c) => p8iProblems({ ...c, blocks: new Map(Object.entries(c.blocks)) }),
  plant: (c) => {
    // One word changed in a moment's quote, and a card's fact quoting words its block doesn't hold.
    c.moments[2].quotes[0].text = c.moments[2].quotes[0].text.replace('shine', 'win');
    c.cards[2].facts[0] = { ...c.cards[2].facts[0], quote: 'Words that are nowhere in the book' };
  },
});
// P8j (owner, 2026-11-22; lettering, part C): words a closed model draws. Each lettered picture (a challenge picture
// whose body has items drawn_by 'model' or whose recipe has a lettering record; a chapter-picture version with one) has
// its record; book phrases are word for word at their blocks; own phrases name their person (by_fid); the read-back
// read the published file and said "match"; the prompt ends with the lettering line and never the no-text line. The rule
// is src/lib/images/lettering.ts p8jProblems; scripts/lib/p8j.ts reads the database (read-only) and holds the planted
// faults, each proved alone by scripts/test-lettering.ts and planted together here.
add({
  id: 'P8j',
  principle: 8,
  name: 'every picture whose words a model drew has its lettering record: book phrases at their blocks, own phrases with by_fid, the read-back "match" on the published file, the prompt with the lettering line and no no-text line',
  load: async () => {
    const url = process.env.STUDIO_DATABASE_URL;
    if (!url) return { skipped: true, pictures: [] as LetteredPicture[] };
    const sql = postgres(url, { prepare: false, max: 1 });
    const pictures = await letteredPictures(sql);
    await sql.end();
    return { skipped: false, pictures };
  },
  run: ({ skipped, pictures }) => (skipped ? ['skipped: STUDIO_DATABASE_URL not set'] : p8jProblems(pictures, loadBlocks(ROOT), IMAGES.suffix)),
  plant: (c) => {
    c.skipped = false;
    const record: LetteringRecord = {
      v: 1, phrases: [{ text: 'Embrace the competition', source: 'book', block: 'c13-b64', also_in: 0 }], line: letteringLine(['Embrace the competition']), policy: LETTERING_POLICY_FILE, fit: 'pad',
      readback: { reader: 'openai/gpt-6.1-sol', name: 'GPT-6.1 Sol', maker: 'OpenAI', provider: 'openai', sha256: 'a'.repeat(64), read: ['Embrace the competition'], verdict: 'match', rule: 'v1', costUsd: 0, requestId: null, at: '2026-11-22T00:00:00Z' },
    };
    const book = { where: 'planted book', sha256: 'a'.repeat(64), prompt: `A banner\n\n${record.line}`, body: [{ text: 'Embrace the competition', drawn_by: 'model' }], record };
    const own = { ...book, where: 'planted own', record: { ...record, phrases: [{ text: 'Night Market', source: 'own' as const, by_fid: 6786 }], line: letteringLine(['Night Market']) }, prompt: `A sign\n\n${letteringLine(['Night Market'])}`, body: [{ text: 'Night Market', drawn_by: 'model' }] };
    c.pictures.push(...Object.values(P8J_PLANTS).flatMap((f) => f(book, own)));
  },
});
// Character lists (owner, 2026-11-04: "list characters by how often they're named in the book, most first, everywhere
// characters are listed"). An order by the book's text is allowed; nothing else may order the characters. The order file
// must match the text as it is now, be in its own order, and be read by code that reads nothing else; the challenge's
// characters (CHALLENGE.characters, a fixed list in the config) must be in that order.
add({
  id: 'P5h',
  principle: 5,
  name: "character lists are in the book's order (how often the book names them, then name), never by engagement: the order file matches the text, and the challenge's characters follow it",
  load: async () => ({
    file: existsSync(path.join(ROOT, MENTIONS_FILE)) ? read(MENTIONS_FILE) : '',
    fresh: mentionsFile(ROOT),
    reader: read('src/lib/character-order.ts'),
    challenge: [...CHALLENGE.characters],
  }),
  run: ({ file, fresh, reader, challenge }: { file: string; fresh: string; reader: string; challenge: string[] }) => {
    const problems: string[] = [];
    if (file !== fresh) problems.push(`${MENTIONS_FILE}: out of date with the book text or the character files (npm run characters:mentions -- --write)`);
    const rows = file ? (JSON.parse(file) as { characters: { slug: string; name: string; mentions: number }[] }).characters : [];
    rows.forEach((r, i) => {
      if (i > 0 && byMentionsThenName(rows[i - 1], r) > 0) problems.push(`${MENTIONS_FILE}: ${r.slug} is after ${rows[i - 1].slug} but not in the order (mentions, then name)`);
    });
    const code = reader.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    const imports = [...code.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
    if (imports.join() !== '../../content/snowmoon/characters-by-mentions.json') problems.push(`src/lib/character-order.ts: reads more than the order file: ${imports.join(', ')}`);
    if (NOT_AN_ORDER.test(code)) problems.push(`src/lib/character-order.ts: orders by "${code.match(NOT_AN_ORDER)![0]}"`);
    const order = rows.map((r) => r.slug).filter((s) => challenge.includes(s));
    if (order.join() !== challenge.join()) problems.push(`src/lib/config.ts: CHALLENGE.characters is ${challenge.join(', ')}; the book's order is ${order.join(', ')}`);
    return problems;
  },
  plant: (c: { challenge: string[] }) => {
    // The challenge's characters by entrants, most first: an order by engagement.
    c.challenge = ['mu', 'deluin', 'seila', 'bai', 'gladias', 'zei'];
  },
});
// A hide on a seeded image reaches everywhere it shows (owner, 2026-10-30: "home, About, quote cards, the player,
// share images. Add a check."). Every file that reads the seeded images (or the introduction or a quote card, which
// carry them) must pass them through the hide filter, except the readers themselves and the admin Hide that writes it.
const SEEDED_READ = /\b(loadIllustrations|seededImages|loadIntro|resolveQuote|loadIllustrationById|resolveIntroImage)\(/;
const SEEDED_FILTER = /\b(hiddenSeeded|quoteShown|introShown)\(/;
const SEEDED_SOURCES = new Set(['src/lib/illustrations.ts', 'src/lib/intro.ts', 'src/lib/quote.ts', 'src/lib/images/sheets.ts', 'src/lib/seeded-shown.ts']);
// The admin Hide looks the image up to hide it.
const SEEDED_EXEMPT = new Set(['src/app/api/admin/hide/route.ts']);
add({
  id: 'P5f',
  principle: 5,
  name: 'a hidden seeded image is gone everywhere it shows: every reader of seeded images (the chapter and player, References and sheets, the introduction on home and About, quote cards and share images) goes through the hide',
  load: async () => walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  run: (files) =>
    files
      .filter((f: { file: string; text: string }) => SEEDED_READ.test(f.text) && !SEEDED_SOURCES.has(f.file) && !SEEDED_EXEMPT.has(f.file))
      .filter((f: { text: string }) => !SEEDED_FILTER.test(f.text))
      .map((f: { file: string; text: string }) => `${f.file}: shows seeded images (${f.text.match(SEEDED_READ)![1]}) without the hide (hiddenSeeded, introShown or quoteShown)`),
  plant: (files) => {
    files.push({ file: 'src/app/planted/page.tsx', text: "import { loadIntro } from '~/lib/intro';\nexport default function P() { return <div>{loadIntro().cards.length}</div>; }" });
  },
});
add({
  id: 'P5c',
  principle: 5,
  name: "a hidden reader's image is gone from public pages and from the public bucket",
  load: async () => {
    const rows = await readerImages('hidden');
    if (!rows) return { skipped: true, items: [] as { id: string; page: number; file: number }[] };
    const items = [];
    for (const r of rows) {
      const page = (await fetch(`${BASE}/image/${r.id}`)).status;
      const file = r.asset_url ? (await fetch(r.asset_url, { method: 'HEAD' })).status : 404;
      items.push({ id: r.id, page, file });
    }
    return { skipped: false, items };
  },
  run: ({ skipped, items }) => {
    if (skipped) return ['skipped: STUDIO_DATABASE_URL not set'];
    return (items as { id: string; page: number; file: number }[]).flatMap((i) => [
      ...(i.page === 404 ? [] : [`hidden image ${i.id}: its page still answers (${i.page})`]),
      ...(i.file === 404 || i.file === 403 ? [] : [`hidden image ${i.id}: its file is still public (${i.file})`]),
    ]);
  },
  plant: (c) => {
    c.skipped = false;
    c.items.push({ id: 'planted', page: 200, file: 200 });
  },
});

add({
  id: 'P5k',
  principle: 5,
  name: "a hidden storyboard's page shows only the notice, and its files are not public (moderation, 2026-11-23)",
  load: async () => {
    const url = process.env.STUDIO_DATABASE_URL;
    if (!url) return { skipped: true, items: [] as { id: string; page: number; notice: boolean; keysInPage: number; filesPublic: number }[] };
    const sql = postgres(url, { prepare: false, max: 1 });
    try {
      const [col] = await sql`select 1 from information_schema.columns where table_schema = 'studio' and table_name = 'voice_publications' and column_name = 'hidden_at'`;
      if (!col) return { skipped: true, items: [] };
      const rows = await sql<{ id: string; files: { key: string }[] }[]>`select id, files from studio.voice_publications where hidden_at is not null and taken_down_at is null limit 20`;
      // The public bucket's address: production's, or the local test copy's route.
      const local = /^http:\/\/(localhost|127\.0\.0\.1)/.test(BASE);
      const base = (process.env.R2_IMAGES_PUBLIC_URL ?? (local ? `${BASE}/api/voice/public` : 'https://pictures.snowmoon.party')).replace(/\/$/, '');
      const items = [];
      for (const r of rows) {
        const res = await fetch(`${BASE}/storyboard/spoken/${r.id}`);
        const html = await res.text();
        let filesPublic = 0;
        for (const f of r.files) if ((await fetch(`${base}/${f.key}`, { method: 'HEAD' })).status === 200) filesPublic++;
        items.push({ id: r.id, page: res.status, notice: /This storyboard was hidden by a moderator\./.test(html), keysInPage: r.files.filter((f) => html.includes(f.key)).length, filesPublic });
      }
      return { skipped: false, items };
    } finally {
      await sql.end();
    }
  },
  run: ({ skipped, items }) => {
    if (skipped) return ['skipped: no database, or the moderation migration is not applied there'];
    return (items as { id: string; page: number; notice: boolean; keysInPage: number; filesPublic: number }[]).flatMap((i) => [
      ...(i.page === 200 && i.notice ? [] : [`hidden storyboard ${i.id}: its page doesn't show the notice (${i.page})`]),
      ...(i.keysInPage === 0 ? [] : [`hidden storyboard ${i.id}: its page still names ${i.keysInPage} of its files`]),
      ...(i.filesPublic === 0 ? [] : [`hidden storyboard ${i.id}: ${i.filesPublic} of its files are still public`]),
    ]);
  },
  plant: (c) => {
    c.skipped = false;
    c.items.push({ id: 'planted', page: 200, notice: true, keysInPage: 0, filesPublic: 1 });
  },
});

add({
  id: 'P5l',
  principle: 5,
  name: 'working groups\' "Looks right" is a note to the lead (Nate, 2026-12-08, decision 10: "never counted or ranked"): it has no state, the asks waiting are counted by state, and no code counts, sorts or scores it',
  load: async () => {
    const files = [...walk('src/lib/groups', /\.tsx?$/), ...walk('src/components/groups', /\.tsx?$/), ...walk('src/app/api/groups', /\.tsx?$/), 'src/lib/agents/groups.ts'].filter((f) => existsSync(path.join(ROOT, f)));
    const views = walk('supabase/migrations', /\.sql$/).map(read).filter((t) => /create or replace view studio\.group_note_states/.test(t));
    return { skipped: false, items: files.map((f) => ({ file: f, src: read(f) })), views };
  },
  run: ({ items, views }) => {
    const out: string[] = [];
    // Its state: none (only asks have one), in the view every count reads.
    if (views.length === 0) out.push('no migration defines studio.group_note_states (each note\'s state)');
    for (const v of views as string[]) if (!/when nt\.kind not in \('change', 'question'\) then null/.test(v)) out.push('studio.group_note_states gives a kind other than an ask (such as "Looks right") a state');
    const store = (items as { file: string; src: string }[]).find((i) => i.file === 'src/lib/groups/store.ts')?.src ?? '';
    if (!/st\.state in \('open', 'in_run'\)\) as open_asks/.test(store)) out.push('src/lib/groups/store.ts: the asks waiting are not counted by state');
    // No line that names the kind counts, sorts, ranks or scores it.
    const COUNTS = /\.length\b|\bcount\s*\(|\.sort\s*\(|order by|\.reduce\s*\(|\bscore|\brank/i;
    for (const { file, src } of items as { file: string; src: string }[]) {
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      code.split('\n').forEach((line, k) => {
        if (/looksRight|['"`]keep['"`]/.test(line) && COUNTS.test(line)) out.push(`${file}:${k + 1}: counts, sorts or scores "Looks right": ${line.trim().slice(0, 120)}`);
      });
    }
    return out;
  },
  plant: (c) => {
    c.items.push({ file: 'src/lib/groups/planted.ts', src: 'const looksRightCount = notes.filter((x) => x.kind === NOTE_KIND.looksRight).length;' });
  },
});

// ---------------------------------------------------------------------------
// P6. No third-party requests; individual ratings not publicly readable.
// ---------------------------------------------------------------------------
const PAGES = ['/', '/chapter/1', '/chapter/30', '/about', '/support', '/cards', '/adaptations', '/adaptations/dog-dawn', '/share/1/4?img=c1-b005-toy-drone', '/references', '/moderate', '/glossary', '/glossary/zei', '/terms', '/privacy', '/references?show=moments',
  // Step 4: styles and character sheets.
  '/references/designs', '/references/designs?tab=characters', '/references/designs/character/gladias', '/references/picks',
  // The You page and a public profile (owner, 2026-10-18).
  '/you', '/@naaate'];
add({
  id: 'P6a',
  principle: 6,
  name: 'production pages make no third-party requests',
  load: async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    // Every request, with its full URL and type (owner, 2026-10-29: "print every third-party URL it sees"). A page that
    // is slow to go quiet (one with dozens of first-party images) gets 60 s, and what it requested by then is still
    // checked; a page that never loads is reported as that, not as a third-party request.
    const seen: { page: string; host: string; url: string; type: string }[] = [];
    const slow: string[] = [];
    for (const p of PAGES) {
      const tab = await browser.newPage({ viewport: { width: 390, height: 844 } });
      tab.on('request', (r) => seen.push({ page: p, host: new URL(r.url()).host, url: r.url(), type: r.resourceType() }));
      const loaded = await tab.goto(BASE + p, { waitUntil: 'networkidle', timeout: 60_000 }).then(() => true, () => false);
      if (!loaded) slow.push(p);
      await tab.mouse.wheel(0, 20000);
      await tab.waitForTimeout(1200);
      await tab.close();
    }
    await browser.close();
    if (slow.length) console.log(`  P6a note: ${slow.join(', ')} didn't go quiet within 60 s; the requests it made were checked`);
    return seen;
  },
  run: (seen) => {
    const site = new URL(BASE).hostname.replace(/^www\./, '');
    const firstParty = (h: string) => {
      const host = h.split(':')[0];
      return host === site || host.endsWith(`.${site}`) || host === 'localhost' || host === '127.0.0.1';
    };
    return [...new Set(seen.filter((s: { host: string }) => !firstParty(s.host)).map((s: { page: string; url: string; type?: string }) => `${s.url} (${s.type ?? 'request'}, from ${s.page})`))];
  },
  plant: (seen) => {
    seen.push({ page: '/chapter/1', host: 'fonts.googleapis.com', url: 'https://fonts.googleapis.com/css2?family=Inter', type: 'stylesheet' });
  },
});
// Working groups (0060_working_groups.sql, phase 1): a member's notes and uploads, and the group's versions, are the group's only.
const PRIVATE_FID_TABLES = ['ratings', 'likes', 'take_likes', 'picks', 'contributor_consents', 'image_asks', 'removal_log', 'image_scores', 'wallet_links', 'challenge_marks', 'version_posts', 'challenge_eligibility', 'check_decisions', 'sheet_remix_asks', 'social_links', 'group_notes', 'group_uploads', 'group_versions', 'group_picks', 'group_upload_recipe_edits'];
/** How each private table names the person: a FID, except check_decisions (the account, as text) and the group tables. */
const GROUP_PERSON: Record<string, string> = { group_notes: 'person = 42', group_uploads: 'uploaded_by = 42', group_versions: 'directed_by = 42', group_picks: 'picked_by = 42', group_upload_recipe_edits: 'edited_by = 42' };
const personIs42 = (t: string) => (t === 'check_decisions' ? `account = '42'` : GROUP_PERSON[t] ?? 'fid = 42');
add({
  id: 'P6b',
  principle: 6,
  name: 'migrations: individual ratings, likes and other per-person rows are not publicly readable',
  load: async () => ({ extra: '' }),
  run: async ({ extra }) => {
    const db = await pglite(extra);
    await db.exec(`
      insert into studio.works values ('snowmoon','Snowmoon','GPL-3.0','x');
      insert into studio.entities (id, work_id, kind, name) values ('00000000-0000-0000-0000-00000000e001','snowmoon','character','x');
      insert into studio.elements (id, work_id, element_type, created_by_fid, entity_id) values
        ('00000000-0000-0000-0000-0000000000b1','snowmoon','design',1,'00000000-0000-0000-0000-00000000e001');
      insert into studio.element_versions (id, element_id, version_no) values ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000b1',1);
      insert into studio.ratings (version_id, fid, value) values ('00000000-0000-0000-0000-0000000000f1', 42, 3);
      insert into studio.likes (version_id, fid) values ('00000000-0000-0000-0000-0000000000f1', 42);
      insert into studio.takes (id, work_id, chapter, title, created_by_fid) values ('00000000-0000-0000-0000-00000000aa01','snowmoon',1,'t',1);
      insert into studio.take_likes (take_id, fid) values ('00000000-0000-0000-0000-00000000aa01', 42);
      insert into studio.picks (fid, entity_id, version_id) values (42,'00000000-0000-0000-0000-00000000e001','00000000-0000-0000-0000-0000000000f1');
      insert into studio.contributor_consents (fid, kind, consent_text_sha256) values (42,'handmade_upload','${'a'.repeat(64)}');
      insert into studio.image_asks (fid) values (42);
      insert into studio.image_scores (fid, score) values (42, 0.8);
      insert into studio.removal_log (element_id, step, by_fid, role, reason) values ('00000000-0000-0000-0000-0000000000b1','reported',42,'reader','spam');
      insert into studio.wallet_accounts (address) values ('0x${'4'.repeat(40)}');
      insert into studio.wallet_links (account_id, fid, how) select id, 42, 'signed' from studio.wallet_accounts where address = '0x${'4'.repeat(40)}';
      insert into studio.social_accounts (kind, subject, handle) values ('bluesky', 'did:plc:${'a'.repeat(24)}', 'someone.bsky.social');
      insert into studio.social_links (account_id, fid) select id, 42 from studio.social_accounts where subject = 'did:plc:${'a'.repeat(24)}';
      -- The remix challenge (0033_remix_challenge.sql): a mark, a listed post and an eligibility decision, by FID 42.
      do $$ begin if to_regclass('studio.challenge_marks') is not null then
        insert into studio.challenge_marks (challenge, fid, character, version_id) values ('remix-2026-11', 42, 'bai', '00000000-0000-0000-0000-0000000000f1');
        insert into studio.version_posts (version_id, network, post_id, handle, posted_at, url, fid) values ('00000000-0000-0000-0000-0000000000f1', 'lens', '1', 'someone', now(), 'https://hey.xyz/posts/abc', 42);
        insert into studio.challenge_eligibility (version_id, challenge, fid, decision, eligible) values ('00000000-0000-0000-0000-0000000000f1', 'remix-2026-11', 42, 'passed', true);
      end if; end $$;
      -- Check decisions (0034_check_decisions): FID 42 passed.
      do $$ begin if to_regclass('studio.check_decisions') is not null then
        insert into studio.check_decisions (network, account, threshold, passed) values ('farcaster', '42', 'neynar-score>=0.7', true);
      end if; end $$;
      -- Free remixes (0037_remix_count.sql, branch remix-submit): one view of a remix, by FID 42.
      do $$ begin if to_regclass('studio.sheet_remix_asks') is not null then
        insert into studio.sheet_remix_asks (remix, fid, units, slot) values ('00000000-0000-4000-8000-0000000000a1', 42, 1, 'front');
      end if; end $$;
      -- Working groups (0060_working_groups.sql): a Study with a Design, a Run, a Version, a note, a pick and an Upload by person 42.
      do $$ declare b bigint; i bigint; r bigint; v bigint; begin if to_regclass('studio.group_notes') is not null then
        insert into studio.group_boards (group_key, kind, title, created_by) values ('ep1', 'study', 'Arena', 42) returning id into b;
        insert into studio.group_items (board_id, board_kind, kind, label, created_by) values (b, 'study', 'design', 'Pod', 42) returning id into i;
        insert into studio.group_runs (group_key, changes, cap_usd, approved_by, approved_words) values ('ep1', '[]', 1, 42, 'go, up to a dollar') returning id into r;
        select id into v from studio.group_add_version(i, r, null, 'model', 'groups/versions/ep1/${'a'.repeat(32)}.png', '${'b'.repeat(64)}', 10, 10,
          '{"model":"openai/gpt-image-2.5-sunburst","prompt":"a pod"}', 0.05, 42, null, null, '[]', '{}');
        insert into studio.group_notes (version_id, person, body) values (v, 42, 'the knee wall is too high');
        insert into studio.group_picks (item_id, version_id, picked_by) values (i, v, 42);
        insert into studio.group_uploads (group_key, uploaded_by, media_key, sha256, width, height, credit, made_how, publish_agreed_at, agreement)
          values ('ep1', 42, 'groups/uploads/ep1/${'c'.repeat(32)}.png', '${'d'.repeat(64)}', 10, 10, 'someone', 'a drawing', now(), '${'I agree to the publishing rule. '.repeat(2)}');
      end if; end $$;
      -- Upload recipes (0063_upload_recipes.sql): one edit of a recipe, by person 42.
      do $$ begin if to_regclass('studio.group_upload_recipe_edits') is not null then
        insert into studio.group_upload_recipe_edits (upload_id, recipe, complete, edited_by)
          select id, '{"v": 1, "made_by": "someone", "kind": "hand", "made_with": "pencil"}', true, 42 from studio.group_uploads where uploaded_by = 42 limit 1;
      end if; end $$;`);
    const problems: string[] = [];
    for (const role of ['anon', 'authenticated']) {
      for (const t of PRIVATE_FID_TABLES) {
        await db.exec(`set role ${role}`);
        try {
          const r = await db.query<{ n: number }>(`select count(*)::int as n from studio.${t} where ${personIs42(t)}`);
          if (r.rows[0].n > 0) problems.push(`${role} can read individual rows of studio.${t}`);
        } catch {
          // permission denied: private, as intended
        }
        await db.exec('reset role');
      }
    }
    await db.close();
    return problems;
  },
  plant: (c) => {
    c.extra = `grant select on studio.picks to anon; create policy planted on studio.picks for select using (true);`;
  },
});

add({
  id: 'P6c',
  principle: 6,
  name: 'live database: the public API refuses individual ratings and likes, and serves totals',
  load: async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return { skipped: true, results: [] as { table: string; status: number; body: string }[] };
    const results = [];
    for (const table of ['ratings', 'likes', 'take_likes', 'rating_totals', 'like_totals', 'take_like_totals']) {
      const r = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'studio' },
      });
      results.push({ table, status: r.status, body: (await r.text()).slice(0, 200) });
    }
    return { skipped: false, results };
  },
  run: ({ skipped, results }) => {
    if (skipped) return ['skipped: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY not set'];
    const problems: string[] = [];
    for (const r of results as { table: string; status: number; body: string }[]) {
      const isTotal = r.table.endsWith('_totals');
      if (isTotal && r.status !== 200) problems.push(`${r.table}: public cannot read totals (HTTP ${r.status})`);
      if (!isTotal && r.status === 200) problems.push(`${r.table}: public can read individual rows`);
    }
    return problems;
  },
  plant: (c) => {
    c.skipped = false;
    c.results = [{ table: 'likes', status: 200, body: '[]' }];
  },
});

// Image making for everyone (owner, 2026-10-09) does not go live before the Terms and Privacy pages
// do, and the Privacy page must say that Neynar receives the FID. At runtime the generate route
// also refuses everyone outside the invited list until next.config.ts has found both page files at
// build time (APP_LEGAL_PAGES) and SNOWMOON_ALERT_URL is set (src/lib/images/gate.ts).
add({
  id: 'P6n',
  principle: 6,
  name: 'image making is open beyond the invited list only with Terms and Privacy pages, the Privacy page naming Neynar',
  load: async () => {
    const page = (p: string) => (existsSync(path.join(ROOT, p)) ? read(p) : null);
    const gate = page('src/lib/images/gate.ts') ?? '';
    return {
      enabled: IMAGES.enabled,
      // Open beyond the invited list: the gate decides by score, not by the list alone.
      openBeyondInvited: /checkNeynar\(/.test(gate),
      terms: page('src/app/terms/page.tsx'),
      // The page renders the words kept in src/lib/legal.ts; read both.
      privacy: page('src/app/privacy/page.tsx') === null ? null : `${page('src/app/privacy/page.tsx')}\n${page('src/lib/legal.ts') ?? ''}`,
    };
  },
  run: ({ enabled, openBeyondInvited, terms, privacy }) => {
    if (!enabled || !openBeyondInvited) return [];
    const problems: string[] = [];
    if (terms === null) problems.push('image making is open beyond the invited list, but src/app/terms/page.tsx is missing');
    if (privacy === null) problems.push('image making is open beyond the invited list, but src/app/privacy/page.tsx is missing');
    else if (!/Neynar/.test(privacy)) problems.push('the Privacy page does not say that Neynar receives the Farcaster ID at Generate');
    return problems;
  },
  plant: (c) => {
    c.enabled = true;
    c.openBeyondInvited = true;
    c.terms = null;
  },
});

// The app reaches the database only as studio_writer (STUDIO_DATABASE_URL).
// Keys that bypass row-level security, or connect as the database owner, must
// not sit on the Vercel project at all (owner decision, Oct 5, 2026).
const FORBIDDEN_VARS = /^(SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|SUPABASE_JWT_SECRET|POSTGRES_[A-Z0-9_]*)$/;
// The rehearsal switch (branch contest, 2026-11-04): CHALLENGE_REHEARSAL=on runs the challenge as if opened, with admins
// eligible and test stand-ins, on this machine only. Production must ignore it, and so must any Vercel deployment and
// any database that isn't on this machine; the config must read it only through rehearsalOn, and the target must not
// be running it (its /api/rehearsal/file answers 404 there, and /challenge stays as CHALLENGE.public says).
add({
  id: 'P6w',
  principle: 6,
  name: 'the rehearsal switch (CHALLENGE_REHEARSAL=on) is ignored on production, on any Vercel deployment and with a database elsewhere, and the site has no test sign-in',
  load: async () => {
    const local = 'postgres://postgres@127.0.0.1:54329/postgres';
    const on = { CHALLENGE_REHEARSAL: 'on', STUDIO_DATABASE_URL: local };
    const cases: [string, Record<string, string>][] = [
      ['VERCEL_ENV=production', { ...on, VERCEL_ENV: 'production' }],
      ['VERCEL_ENV=production without VERCEL', { ...on, VERCEL_ENV: 'production', VERCEL: '' }],
      ['VERCEL=1 (any Vercel deployment)', { ...on, VERCEL: '1' }],
      ['VERCEL_ENV=preview', { ...on, VERCEL_ENV: 'preview' }],
      ['NEXT_PUBLIC_VERCEL_ENV=production', { ...on, NEXT_PUBLIC_VERCEL_ENV: 'production' }],
      ['the production pooler as the database', { ...on, STUDIO_DATABASE_URL: 'postgres://studio_writer.x:y@aws-0-us-west-1.pooler.supabase.com:6543/postgres' }],
    ];
    return {
      // Which switch to run: the real one, or the plant's (functions can't be in the loaded data, which is cloned).
      fn: 'real' as 'real' | 'planted',
      cases,
      local: on,
      config: read('src/lib/config.ts'),
      auth: read('src/lib/auth.ts'),
      file: await fetch(`${BASE}/api/rehearsal/file/images/readers/${'0'.repeat(32)}.jpg`, { redirect: 'manual' }).then((r) => r.status, () => 0),
    };
  },
  run: (c) => {
    const problems: string[] = [];
    // The plant: a switch that reads only CHALLENGE_REHEARSAL, ignoring VERCEL_ENV and the database.
    const on = c.fn === 'planted' ? (env: Record<string, string | undefined>) => env.CHALLENGE_REHEARSAL === 'on' : rehearsalOn;
    const fn = { rehearsalOn: on };
    for (const [what, env] of c.cases) {
      if (fn.rehearsalOn(env)) problems.push(`the rehearsal switch is on with ${what}`);
    }
    // It must still work where it is meant to (else this check proves nothing about the cases above).
    if (!fn.rehearsalOn(c.local)) problems.push('the rehearsal switch is off on this machine with a local database: the check above proves nothing');
    if (!/typeof window === 'undefined'\s*\? rehearsalOn\(process\.env\)/.test(c.config) || /process\.env\.CHALLENGE_REHEARSAL\b/.test(c.config.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''))) problems.push('src/lib/config.ts reads CHALLENGE_REHEARSAL other than through rehearsalOn');
    // The dress run's test sign-in lives only on branch contest-rehearsal, which never merges (owner, 2026-11-04).
    if (/rehearsal-test-|rehearsalTestFid|REHEARSAL_TEST_SIGNIN/.test(c.auth)) problems.push('src/lib/auth.ts has the dress run\'s test sign-in: it belongs only on branch contest-rehearsal');
    if (c.file !== 404) problems.push(`${BASE}/api/rehearsal/file answers ${c.file}, not 404: the target is running the rehearsal`);
    return problems;
  },
  plant: (c) => {
    c.fn = 'planted';
  },
});
// Sign-in checks keep the decision, never the score (owner, 2026-11-04): no table the site can write holds a score
// column, the decision store holds no number at all, and no site code writes a score.
add({
  id: 'P6x',
  principle: 6,
  name: 'sign-in checks store the decision (passed, when, the rule), never a score or the numbers behind it',
  load: async () => ({
    extra: '',
    code: walk('src', /\.tsx?$/).map((f) => ({ f, t: read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '') })),
  }),
  run: async ({ extra, code }) => {
    const problems: string[] = [];
    const db = await pglite(extra);
    const writable = await db.query<{ t: string; c: string }>(`
      select c.table_name as t, c.column_name as c from information_schema.columns c
      where c.table_schema = 'studio' and c.column_name ~ '(^|_)scores?($|_)'
        -- A table about a person or account (a version's ranking score, e.g. living_snapshots, is not a check).
        and exists (select 1 from information_schema.columns p where p.table_schema = 'studio' and p.table_name = c.table_name and p.column_name ~ '(^|_)(fid|account)$')
        and (has_table_privilege('studio_writer', format('studio.%I', c.table_name), 'INSERT') or has_table_privilege('studio_writer', format('studio.%I', c.table_name), 'UPDATE'))`);
    for (const r of writable.rows) problems.push(`studio.${r.t}.${r.c}: the site (studio_writer) can store a score`);
    const store = await db.query<{ c: string; d: string }>(`select column_name as c, data_type as d from information_schema.columns where table_schema = 'studio' and table_name = 'check_decisions'`);
    if (store.rows.length === 0) problems.push('studio.check_decisions is missing (0034_check_decisions)');
    for (const r of store.rows) if (/numeric|real|double|integer|bigint|smallint|json/.test(r.d)) problems.push(`studio.check_decisions.${r.c} (${r.d}) can hold a number`);
    await db.close();
    for (const { f, t } of code as { f: string; t: string }[]) {
      if (/\b(insert\s+into|update)\s+studio\.image_scores\b/i.test(t)) problems.push(`${f} writes a Neynar score to studio.image_scores`);
      if (/studio\.check_decisions[^`]*\bscore\b/i.test(t)) problems.push(`${f} writes a score into studio.check_decisions`);
    }
    return problems;
  },
  plant: (c) => {
    c.extra = `alter table studio.check_decisions add column score numeric; grant insert on studio.image_scores to studio_writer;`;
    (c.code as { f: string; t: string }[]).push({ f: 'src/lib/images/planted.ts', t: 'await sql`insert into studio.image_scores (fid, score) values (1, 0.9)`;' });
  },
});

// The admin activity page (owner, 2026-11-05; docs/proposals/admin-activity.md): admins only, never cached, totals
// for everything private. P6's single letters are all taken on main or a branch, hence P6aa.
add({
  id: 'P6aa',
  principle: 6,
  name: 'the admin activity page answers 404 to anyone but an admin, is never cached, and returns no per-person private count',
  load: async () => {
    const live = async (p: string, headers: Record<string, string> = {}) => {
      const r = await fetch(BASE + p, { headers: { 'cache-control': 'no-cache', ...headers }, redirect: 'manual' });
      return { p, status: r.status, cache: r.headers.get('cache-control') ?? '', body: await r.text() };
    };
    const { defs, PRIVATE_WORDS } = await import('../src/lib/admin-activity-defs');
    const { CHALLENGE } = await import('../src/lib/config');
    return {
      lib: read('src/lib/admin-activity.ts'),
      route: read('src/app/api/admin/activity/route.ts'),
      defs: defs(CHALLENGE.id),
      words: PRIVATE_WORDS,
      live: [await live('/admin/activity'), await live('/api/admin/activity'), await live('/api/admin/activity', { authorization: 'Bearer not-a-token' })],
    };
  },
  run: async (c) => {
    const { defProblems } = await import('../src/lib/admin-activity-defs');
    const problems: string[] = [];
    // The gate comes first: nothing is read before isAdmin says yes.
    const fn = c.lib.slice(c.lib.indexOf('export async function adminActivity('));
    const gate = fn.search(/if \(!isAdmin\(fid\)\) return \{ status: 404/);
    const firstRead = fn.search(/\bsql\.begin\(|\bsql`|\btx`/);
    if (gate < 0 || (firstRead >= 0 && firstRead < gate)) problems.push('src/lib/admin-activity.ts: adminActivity reads before (or without) the isAdmin 404 gate');
    if (!/sql\.begin\('read only'/.test(c.lib)) problems.push('src/lib/admin-activity.ts: not one read-only transaction');
    if (/\b(insert\s+into|update\s+studio\.|delete\s+from)\b/i.test(c.lib)) problems.push('src/lib/admin-activity.ts: writes');
    if (/export\s+(async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/.test(c.route)) problems.push('src/app/api/admin/activity/route.ts: has a write handler');
    if (!/'Cache-Control': 'private, no-store'/.test(c.route) || !/headers: NO_STORE/.test(c.route)) problems.push('src/app/api/admin/activity/route.ts: not every answer is private, no-store');
    if (!/adminActivity\(db\(\), fid/.test(c.route)) problems.push('src/app/api/admin/activity/route.ts: does not answer through adminActivity (the gate)');
    // Every count is a total: its key names only category columns (never a person) and its number is an aggregate.
    for (const d of c.defs) problems.push(...defProblems(d));
    // Live, signed out and with a bad token: 404, never cached, and none of the page's words.
    for (const l of c.live) {
      if (l.status !== 404) problems.push(`${l.p}: answers ${l.status} signed out, not 404`);
      if (!/no-store/.test(l.cache)) problems.push(`${l.p}: Cache-Control is "${l.cache}", without no-store`);
      for (const w of c.words) if (l.body.includes(w)) problems.push(`${l.p}: the signed-out answer holds "${w}"`);
    }
    return problems;
  },
  plant: (c) => {
    // A per-person count: the number of pictures each FID asked for.
    c.defs.push({ id: 'planted', section: 'making', unit: 'count', key: 'fid::text', n: 'count(*)', from: 'studio.image_asks where true', ts: 'at' });
  },
});
add({
  id: 'P6d',
  principle: 6,
  name: 'the Vercel project holds no service-role or secret key, JWT secret or POSTGRES_* variable (names only)',
  load: async () => {
    // Names only: `vercel env ls` prints names and masks values; nothing else is read.
    try {
      const out = execFileSync('npx', ['-y', 'vercel', 'env', 'ls'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 });
      const names = [...out.matchAll(/^ ([A-Z][A-Z0-9_]*)\s/gm)].map((m) => m[1]);
      return { skipped: names.length ? '' : 'vercel env ls listed no variables (not linked or not signed in?)', names };
    } catch (e) {
      return { skipped: `vercel CLI unavailable: ${(e as Error).message.split('\n')[0]}`, names: [] as string[] };
    }
  },
  run: ({ skipped, names }) => {
    if (skipped) return [`skipped: ${skipped}`];
    return names.filter((n) => FORBIDDEN_VARS.test(n)).map((n) => n === 'SUPABASE_SECRET_KEY'
        ? `${n} is set on the Vercel project (accepted open item, owner 2026-10-08: left for now; see docs/principles.md §6)`
        : `${n} is set on the Vercel project; remove it (the app uses only STUDIO_DATABASE_URL)`);
  },
  plant: (c) => {
    c.skipped = '';
    c.names = [...c.names, 'POSTGRES_URL'];
  },
});

add({
  id: 'P6e',
  principle: 6,
  name: 'the assistant\'s notice ("What the assistant does") was reread after the last change to how the chat works',
  load: async () => {
    // Everything that decides where a question goes, what is kept and what the
    // assistant will do: the chat code and routes, its prompts, and its settings.
    const files = [
      ...readdirSync(path.join(ROOT, 'src/lib/chat')).filter((f) => f.endsWith('.ts') && f !== 'notice.ts').map((f) => `src/lib/chat/${f}`),
      ...readdirSync(path.join(ROOT, 'src/app/api/chat'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => `src/app/api/chat/${f}`),
      ...readdirSync(path.join(ROOT, 'config/prompts')).filter((f) => f.startsWith('chat-')).map((f) => `config/prompts/${f}`),
    ].sort();
    const parts = files.map((f) => `${f}\n${readFileSync(path.join(ROOT, f), 'utf8')}`);
    parts.push(`CHAT\n${JSON.stringify(CHAT)}`);
    return { parts, reviewedFor: NOTICE_REVIEW.reviewedFor };
  },
  run: ({ parts, reviewedFor }) => {
    const now = createHash('sha256').update(parts.join('\n\0\n')).digest('hex').slice(0, 16);
    return now === reviewedFor
      ? []
      : [
          `how the chat works changed since the notice was last reread. Reread noticeItems in src/lib/chat/notice.ts (and the chat lines on /about and in the private box), ` +
            `fix anything no longer true, then set NOTICE_REVIEW.reviewedFor to '${now}' and record who reread it`,
        ];
  },
  plant: (c) => {
    c.parts = [...c.parts.slice(0, -1), c.parts[c.parts.length - 1].replace('"gatewayFallback":true', '"gatewayFallback":false') + ' '];
  },
});

add({
  id: 'P6f',
  principle: 6,
  name: 'the assistant\'s notice shows words the owner (FID 6786) has reread',
  load: async () => ({ words: noticeKey(currentNoticeItems()), ownerReread: NOTICE_REVIEW.ownerReread }),
  run: ({ words, ownerReread }) => {
    if (!ownerReread) return [`the owner has not reread the notice's current words (key ${words}); after the owner rereads them, set NOTICE_REVIEW.ownerReread to { words: '${words}', on: <date> }`];
    if (ownerReread.words !== words)
      return [`the notice's words changed since the owner reread them on ${ownerReread.on}; an agent's reread is not enough. After the owner rereads them, set ownerReread.words to '${words}'`];
    return [];
  },
  plant: (c) => {
    c.ownerReread = { words: 'not-these-words', on: '2026-01-01' };
  },
});

// P6g–P6j (owner, 2026-10-09): the Privacy page, About, the assistant's notice and the image
// consent screen name the same outside services. The vocabulary is the services the Privacy page
// names (src/lib/legal.ts, section 7). "Vercel" is the host, apart from "Vercel AI Gateway";
// "Farcaster" is its services (sign-in, relay, public API, a report there), not a Farcaster ID,
// name, username or app. Pages are read as served (--url); the notice and the consent screen
// from their source, as readers are shown them.
const SERVICES: [string, RegExp][] = [
  ['Vercel AI Gateway', /\bVercel AI Gateway\b/g],
  ['Vercel', /\bVercel\b(?! AI Gateway)/g],
  ['Cloudflare', /\bCloudflare\b/g],
  ['Supabase', /\bSupabase\b/g],
  ['Groq', /\bGroq\b/g],
  ['fal.ai', /\bfal\.ai\b/g],
  ['Farcaster', /\bFarcaster\b(?!(?:['’]s)? (?:ID|name|username|app|mini app)\b)/g],
  ['Neynar', /\bNeynar\b/g],
  ['GitHub', /\bGitHub\b/g],
  // Owner's Privacy wording of 2026-10-10 names these two as well.
  ['ntfy', /\bntfy\b/g],
  // Closed models' makers, as providers that receive prompts and pictures through Vercel AI Gateway (branches
  // closed-model-bases and remix-model-choice, 2026-11-04). "gpt-oss" names a model, not the provider receiving anything.
  ['OpenAI', /\bOpenAI\b/g],
  ['Google', /\bGoogle\b(?! Fonts)/g],
  ['Spotify', /\bSpotify\b/g],
  // The Ephelion voice (branch ephelion-voice, 2026-11-21): ElevenLabs converts and transcribes a recorded speech.
  ['ElevenLabs', /\bElevenLabs\b/g],
];
/** Makers named for provenance only: some pictures the owner made with them outside the site are brought in with the
 *  recipe the owner reports, and nothing is sent to them. They are not services, so P6g and P6h never ask the Privacy
 *  page to name them (owner, 2026-11-04, choice 5.4: Midjourney). P6h does check that About, if it names one, says the
 *  site sends nothing to it. */
const PROVENANCE_ONLY = ['Midjourney'];
/** At Generate, the image prompt goes to Groq (the check; through Vercel AI Gateway when Groq is busy) and
 *  fal.ai (the image), the FID to Neynar (the gate). The gateway is named on the consent screen too (owner, 2026-10-10). */
/** Each closed model's maker, as a remixer can pick it once model choice is on. */
const CLOSED_MAKERS = [...new Set([...sheetModelsOffered(true).filter((m) => !m.open).map((m) => m.provider.name), ...CHALLENGE_MODELS.filter((m) => !m.open).map((m) => m.maker)])];
/** Is any model choice on (the challenge's Model row, branch challenge-models, or the sheet form's picker)? */
const MODEL_CHOICE_ON = (CHALLENGE.modelChoice as boolean) || (IMAGES.designs.modelChoice as boolean);
const AT_GENERATE = [
  'Groq', 'Vercel AI Gateway', 'fal.ai', 'Neynar',
  // With model choice on (IMAGES.designs.modelChoice), each offered closed model's maker receives the prompt too.
  ...(MODEL_CHOICE_ON ? CLOSED_MAKERS : []),
];
const named = (text: string) => new Set(SERVICES.filter(([, re]) => text.match(re)).map(([n]) => n));
const diff = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));
const pageText = (html: string, sel: string) => {
  // A space before every tag, so a heading's last word and the next paragraph's first don't run together.
  const $ = cheerio.load(html.replace(/</g, ' <'));
  $('script, style, noscript').remove();
  return $(sel).first().text().replace(/\s+/g, ' ');
};
interface Named {
  /** The Privacy page as served: its paragraphs and list items, one per unit. */
  privacy: string[];
  about: string;
  notice: string;
  consent: string;
  /** The closed models' notices (src/lib/legal.ts MODEL_NOTICES), by maker: label, title and text. A notice, not the
   *  consent (owner, 2026-11-04: own-words-v5 carries the closed-model sentence). */
  modelNotices: Record<string, string>;
}
let namedCache: Named | null = null;
async function loadNamed(): Promise<Named> {
  if (!namedCache) {
    const $ = cheerio.load(await page('/privacy'));
    const privacy = $('.legal p, .legal li').map((_, el) => $(el).text().replace(/\s+/g, ' ')).get();
    const c = json('config/consent.json');
    const w = c.versions[c.current];
    namedCache = {
      privacy,
      about: pageText(await page('/about'), '.shell-main .page, main .page, .page'),
      notice: currentNoticeItems().flat().join('\n'),
      consent: [w.line, w.title, ...w.text].join('\n'),
      modelNotices: Object.fromEntries(Object.entries(MODEL_NOTICES).map(([k, n]) => [k, [n.label, n.title, ...n.text].join('\n')])),
    };
  }
  return clone(namedCache);
}
const privacyAll = (c: Named) => named(c.privacy.join('\n'));
add({
  id: 'P6g',
  principle: 6,
  name: 'the Privacy page names every outside service that About, the assistant\'s notice or the image consent screen names',
  load: loadNamed,
  run: (c: Named) => {
    if (!c.privacy.length) return ['/privacy: no policy text served (.legal p, .legal li)'];
    const p = privacyAll(c);
    const problems: string[] = [];
    const sources: [string, string][] = [['About', c.about], ['the assistant\'s notice', c.notice], ['the image consent screen', c.consent], ...Object.entries(c.modelNotices).map(([k, t]) => [`${k}'s closed-model notice`, t] as [string, string])];
    for (const [where, text] of sources)
      for (const s of diff(named(text), p)) problems.push(`${where} names ${s}; the Privacy page does not`);
    for (const s of AT_GENERATE) if (!p.has(s)) problems.push(`the Privacy page does not name ${s}, which receives the prompt or the Farcaster ID at Generate`);
    return problems;
  },
  plant: (c: Named) => {
    c.privacy = c.privacy.map((u) => u.replace(/Neynar/g, 'A scoring service'));
  },
});
add({
  id: 'P6h',
  principle: 6,
  name: 'About names the same outside services as the Privacy page',
  load: loadNamed,
  run: (c: Named) => {
    const p = privacyAll(c), a = named(c.about);
    if (!c.about.trim()) return ['/about: no page text served'];
    // A maker named for provenance only (PROVENANCE_ONLY) needs no Privacy line, but About must say nothing goes to it.
    const sentences = c.about.split(/(?<=[.;])\s+/);
    const provenance = PROVENANCE_ONLY.filter((m) => sentences.some((u) => new RegExp(`\\b${m}\\b`).test(u)))
      .filter((m) => !sentences.some((u) => new RegExp(`\\bnothing to ${m}\\b`).test(u)))
      .map((m) => `About names ${m} (provenance only) but doesn't say the site sends nothing to ${m}`);
    return [
      ...diff(p, a).map((s) => `the Privacy page names ${s}; About does not`),
      ...diff(a, p).map((s) => `About names ${s}; the Privacy page does not`),
      ...provenance,
    ];
  },
  plant: (c: Named) => {
    c.about = c.about.replace(/Neynar/g, 'A scoring service');
  },
});
add({
  id: 'P6i',
  principle: 6,
  name: 'the assistant\'s notice names exactly the services the Privacy page says receive assistant questions',
  load: loadNamed,
  run: (c: Named) => {
    // Privacy, section 5 ("Your question is sent to…") and section 7 ("…receive assistant questions").
    const units = c.privacy.filter((u) => /\bYour question is sent\b|\breceive assistant questions\b/.test(u));
    if (!units.length) return ['the Privacy page no longer says where assistant questions go'];
    const want = named(units.join('\n')), got = named(c.notice);
    return [
      ...diff(want, got).map((s) => `the Privacy page says ${s} receives assistant questions; the notice does not name it`),
      ...diff(got, want).map((s) => `the notice names ${s}; the Privacy page does not say it receives assistant questions`),
    ];
  },
  plant: (c: Named) => {
    c.notice = c.notice.replace(/Vercel AI Gateway/g, 'a gateway');
  },
});
add({
  id: 'P6j',
  principle: 6,
  name: 'the image consent screen (config/consent.json, current) names exactly the services that receive the prompt or the FID at Generate; with model choice on, it says what each closed model\'s maker receives and keeps',
  load: loadNamed,
  run: (c: Named) => {
    const got = named(c.consent), want = new Set(AT_GENERATE);
    return [
      ...diff(want, got).map((s) => `the consent screen does not name ${s}, which receives the prompt or the Farcaster ID at Generate`),
      ...diff(got, want).map((s) => `the consent screen names ${s}, which receives nothing at Generate`),
      // With model choice on, the consent screen (own-words-v5, for everyone; owner, 2026-11-04) says what each closed
      // model's maker receives and keeps. The closed models' notice is only a notice.
      ...(MODEL_CHOICE_ON
        ? consentClosedProblems(c.consent, CLOSED_MAKERS, Object.fromEntries(Object.entries(CLOSED_PROVIDERS).map(([k, v]) => [k, v.retentionWords as string])))
        : []),
    ];
  },
  plant: (c: Named) => {
    c.consent = c.consent.replace(/, and your Farcaster ID to Neynar[^.]*/, '');
  },
});

// P6k, P6l: the words of /privacy and /terms are words the owner (FID 6786) has reread, the
// notice's P6f rule. LEGAL.ownerReread is set only on the owner's word, never by an agent.
for (const [id, which, doc] of [['P6k', 'privacy', PRIVACY], ['P6l', 'terms', TERMS]] as const) {
  add({
    id,
    principle: 6,
    name: `the ${which === 'privacy' ? 'Privacy' : 'Terms'} page shows words the owner (FID 6786) has reread`,
    load: async () => ({ words: legalKey(doc), ownerReread: LEGAL.ownerReread[which] }),
    run: ({ words, ownerReread }) => {
      if (!ownerReread) return [`the owner has not reread the ${which} page's current words (key ${words}); after the owner says "reread", set LEGAL.ownerReread.${which} to { words: '${words}', on: <date>, by: 'FID 6786' } (src/lib/legal.ts)`];
      if (ownerReread.words !== words) return [`the ${which} page's words changed since the owner reread them on ${ownerReread.on}; an agent's reread is not enough. After the owner rereads them, set LEGAL.ownerReread.${which}.words to '${words}'`];
      return [];
    },
    plant: (c) => {
      c.ownerReread = { words: 'not-these-words', on: '2026-01-01', by: 'FID 6786' };
    },
  });
}
add({
  id: 'P6m',
  principle: 6,
  name: 'the Terms and Privacy pages carry their effective date (LEGAL.effective is set; no placeholder ships)',
  load: async () => ({ effective: LEGAL.effective, served: [await page('/terms'), await page('/privacy')].map((h) => pageText(h, '.legal')) }),
  run: ({ effective, served }) => {
    if (!effective) return ['LEGAL.effective (src/lib/legal.ts) is null: set it to the day the pages go live (YYYY-MM-DD) when the owner merges'];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effective)) return [`LEGAL.effective is "${effective}", not YYYY-MM-DD`];
    const problems: string[] = [];
    served.forEach((t: string, i: number) => {
      const p = i ? '/privacy' : '/terms';
      if (!t.includes(`Effective: ${effective}`)) problems.push(`${p}: does not show "Effective: ${effective}" (deployed before the date was set?)`);
      if (/\{\{|EFFECTIVE_DATE/.test(t)) problems.push(`${p}: a placeholder is showing`);
    });
    return problems;
  },
  plant: (c) => {
    c.effective = null;
  },
});
// P6o: Privacy §3 says what an agent makes on approval is seen only by its person (owner, 2026-10-24). That holds while
// agents' public pages are off (AGENTS.public): a kept edit is 'published', and public pages would show it to anyone.
add({
  id: 'P6o',
  principle: 6,
  name: 'Privacy §3 says agent-made frames and video tests are seen only by you only while AGENTS.public is off',
  load: async () => ({ public: AGENTS.public as boolean, s3: (PRIVACY.sections.find((s) => s.n === 3)?.body ?? []).flat().join(' ') }),
  run: (c) =>
    c.public && c.s3.includes('only you can see them')
      ? ['AGENTS.public (src/lib/config.ts) is on, but Privacy §3 still says what your agent makes is private ("only you can see them"): kept agent work would be public. Change §3 with the owner first, or keep AGENTS.public off']
      : [],
  plant: (c) => {
    c.public = true;
  },
});

// P6p (branch signin-lens-bluesky): a way to sign in is shown only when Privacy names the outside service it goes
// through (§7) and what we keep for it (§4): Lens (the Lens API) and Bluesky (the person's Bluesky server). Turning one on
// in SIGN_IN_METHODS before the owner has reread those lines (docs/legal/signin-lens-bluesky-draft.md) fails here.
add({
  id: 'P6p',
  principle: 6,
  name: 'Lens and Bluesky sign-in are on only when Privacy §4 and §7 describe them',
  load: async () => ({
    on: SIGN_IN_METHODS.filter((m) => m.on).map((m) => m.id as string),
    s4: (PRIVACY.sections.find((s) => s.n === 4)?.body ?? []).flat().join(' '),
    s7: (PRIVACY.sections.find((s) => s.n === 7)?.body ?? []).flat().join(' '),
  }),
  run: (c) => {
    const problems: string[] = [];
    const need: Record<string, [string, RegExp, RegExp]> = {
      // Since the remix challenge (main, 2026-10-31) Privacy §7 already names Bluesky and Lens (they receive a post's
      // details) and "our server" in the same sentence, so the patterns name the sign-in lines themselves: "Lens
      // account" / "Bluesky account" in §4, Lens's API (api.lens.xyz) and the Bluesky server, "your PDS", in §7.
      lens: ['Lens', /\bLens account\b/, /\bLens(?:'s|’s)? API\b|\bapi\.lens\.xyz\b/],
      bluesky: ['Bluesky', /\bBluesky account\b/, /\bBluesky\b[^.]*\bPDS\b/],
    };
    for (const id of c.on) {
      const n = need[id];
      if (!n) continue;
      if (!n[1].test(c.s4)) problems.push(`${n[0]} sign-in is on (SIGN_IN_METHODS), but Privacy §4 doesn't say what is kept for a ${n[0]} account: the owner's reread of docs/legal/signin-lens-bluesky-draft.md first`);
      if (!n[2].test(c.s7)) problems.push(`${n[0]} sign-in is on (SIGN_IN_METHODS), but Privacy §7 doesn't name the outside service it goes through: the owner's reread of docs/legal/signin-lens-bluesky-draft.md first`);
    }
    return problems;
  },
  plant: (c) => {
    // Bluesky on, with §4's Bluesky line gone (now that the lines are in, turning it on alone would pass).
    c.on = [...c.on, 'bluesky'];
    c.s4 = c.s4.replace(/\bBluesky account\b/g, 'account');
  },
});

// P6y (branch bluesky-check, owner 2026-11-04; was P6v, which find-a-moment, remix-model-choice and shortlist-vote use): the Bluesky check (SOCIAL_SIGN_IN.bluesky.check) is on only once Privacy
// §7 names Bluesky's AppView (public.api.bsky.app), says the DID is what it receives, and that only the outcome is
// kept (docs/legal/bluesky-check-draft.md, the owner's reread). Legal texts describe today.
add({
  id: 'P6y',
  principle: 6,
  name: 'the Bluesky check is on only when Privacy §7 names the AppView, the DID it receives, and that only the outcome is kept',
  load: async () => ({ on: SOCIAL_SIGN_IN.bluesky.check.on as boolean, s7: (PRIVACY.sections.find((s) => s.n === 7)?.body ?? []).flat().join(' ') }),
  run: (c) => {
    if (!c.on) return [];
    const problems: string[] = [];
    if (!/public\.api\.bsky\.app/.test(c.s7) || !/\bDID\b/.test(c.s7)) problems.push('the Bluesky check is on (SOCIAL_SIGN_IN.bluesky.check.on), but Privacy §7 doesn\'t name Bluesky\'s AppView (public.api.bsky.app) and the DID it receives: the owner\'s reread of docs/legal/bluesky-check-draft.md first');
    if (!/keep only whether your account passed/.test(c.s7)) problems.push('the Bluesky check is on, but Privacy §7 doesn\'t say only its outcome is kept');
    return problems;
  },
  plant: (c) => {
    c.on = true;
    c.s7 = c.s7.replace(/public\.api\.bsky\.app/g, 'the AppView');
  },
});

// P6ab (branch assistant-any-account, owner 2026-11-05): the assistant's one rule (ASSISTANT.anyAccount: everyone who
// asks passes their own network's check; Lens and Bluesky accounts ask under their own number) is on only once the
// owner's reread words say so (docs/legal/assistant-any-account-step1.md): Privacy §5 no longer counts questions only
// under a Farcaster ID; §7 says Neynar, Lens and Bluesky are asked when someone asks the assistant; the notice no longer
// says "under your Farcaster ID". Legal texts describe today (pattern of P6p).
add({
  id: 'P6ab',
  principle: 6,
  name: 'the assistant opens to Lens and Bluesky (and checks Neynar) only when Privacy §5, §7 and the notice say so',
  load: async () => ({
    on: ASSISTANT.anyAccount as boolean,
    s5: (PRIVACY.sections.find((s) => s.n === 5)?.body ?? []).flat().join(' '),
    s7: (PRIVACY.sections.find((s) => s.n === 7)?.body ?? []).flat().join(' '),
    notice: currentNoticeItems().flat().join(' '),
  }),
  run: (c) => {
    if (!c.on) return [];
    const problems: string[] = [];
    const sentences = c.s7.split(/(?<=[.!?])\s+(?=[A-Z])/);
    const says = (what: RegExp) => sentences.some((x) => what.test(x) && /\bassistant\b/.test(x));
    const why = "the owner's reread of docs/legal/assistant-any-account-step1.md first";
    if (/Under your Farcaster ID/i.test(c.s5)) problems.push(`ASSISTANT.anyAccount is on, but Privacy §5 still counts questions under your Farcaster ID only: ${why}`);
    if (!says(/\bNeynar receives your Farcaster ID\b/)) problems.push(`ASSISTANT.anyAccount is on (Farcaster accounts pass Neynar to ask), but Privacy §7's Neynar sentence doesn't name the assistant: ${why}`);
    if (!says(/\bLens score\b/)) problems.push(`ASSISTANT.anyAccount is on, but Privacy §7's Lens score sentence doesn't name the assistant: ${why}`);
    if (!says(/public\.api\.bsky\.app/)) problems.push(`ASSISTANT.anyAccount is on, but Privacy §7's Bluesky check sentence doesn't name the assistant: ${why}`);
    if (/\bFarcaster ID\b/.test(c.notice)) problems.push(`ASSISTANT.anyAccount is on, but the assistant's notice still says questions are recorded under your Farcaster ID: ${why}`);
    return problems;
  },
  plant: (c) => {
    // The switch on with today's words (all of which name only the Farcaster ID, or images only).
    c.on = true;
    c.s5 = c.s5 + ' Under your Farcaster ID we record only how many questions you ask.';
  },
});

// P6q: the remix challenge (branch remix-challenge, owner 2026-10-31). Its entries (CHALLENGE.entries: marks kept, Neynar
// asked about makers, entries shown) and "Posted on" (CHALLENGE.posts: posts kept, Neynar, Bluesky and Lens asked) are
// on only once the owner's Privacy words say so (docs/legal/remix-challenge-draft.md). Legal texts describe today.
add({
  id: 'P6q',
  principle: 6,
  name: 'the remix challenge\'s entries and "Posted on" are on only while the Privacy page says what they keep and send; open sheets wait for the window and those words',
  load: async () => ({
    entries: CHALLENGE.entries as boolean,
    posts: CHALLENGE.posts as boolean,
    openSheets: read('src/lib/challenge/open-sheets.ts'),
    s4: (PRIVACY.sections.find((s) => s.n === 4)?.body ?? []).flat().join(' '),
    s7: (PRIVACY.sections.find((s) => s.n === 7)?.body ?? []).flat().join(' '),
  }),
  run: (c) => {
    const problems: string[] = [];
    if (c.entries && !/remix challenge/i.test(c.s4)) problems.push('CHALLENGE.entries (src/lib/config.ts) is on, but Privacy §4 does not describe the remix challenge\'s entries; reread docs/legal/remix-challenge-draft.md with the owner first, or keep it off');
    if (c.entries && !/remix challenge/i.test(c.s7)) problems.push('CHALLENGE.entries is on, but Privacy §7 does not say Neynar receives makers\' FIDs for the remix challenge');
    if (c.posts && !/remix challenge|posted/i.test(c.s4)) problems.push('CHALLENGE.posts is on, but Privacy §4 does not describe the posts people add');
    for (const n of ['Bluesky', 'Lens']) if (c.posts && !new RegExp(`\\b${n}\\b`).test(c.s7)) problems.push(`CHALLENGE.posts is on, but Privacy §7 does not name ${n}`);
    // CHALLENGE.openSheets is on (owner, 2026-10-31); it may take effect only inside the window and once Privacy describes the challenge.
    if (!/export const challengeSheetsOpen = [^\n]*phase\(now\) === 'open' && privacyDescribesChallenge\(/.test(c.openSheets)) problems.push('src/lib/challenge/open-sheets.ts: opening sheets to everyone does not wait for the window and the Privacy words');
    return problems;
  },
  plant: (c) => {
    c.entries = true;
    c.posts = true;
    c.s4 = 'Quote cards you save, and your likes.';
    c.s7 = 'Neynar receives your Farcaster ID.';
    c.openSheets = 'export const challengeSheetsOpen = () => CHALLENGE.openSheets;';
  },
});

// P6ac (branch challenge-moments, owner 2026-11-05): entries as pictures (CHALLENGE.pictureEntries) only while Terms §6e
// and Privacy §4 describe them (docs/legal/challenge-moments-draft.md). Legal texts describe today. The id was free on
// main and every remote branch (2026-11-05).
add({
  id: 'P6ac',
  principle: 6,
  name: 'entries as pictures of the challenge\'s characters (CHALLENGE.pictureEntries) are on only while Terms §6e and Privacy §4 say so',
  load: async () => ({ on: CHALLENGE.pictureEntries as boolean, terms: clone(TERMS.sections), privacy: clone(PRIVACY.sections) }),
  run: (c) => p6acProblems(c.on, c.terms, c.privacy),
  plant: (c) => {
    // On, with the words from before the owner's reread (2026-11-06): sheets, not pictures.
    c.on = true;
    for (const sec of c.terms) if (String(sec.n) === '6e') sec.body = ['During the challenge, anyone signed in may remix its characters\' sheets.'];
    for (const sec of c.privacy) if (String(sec.n) === '4') sec.body = ['If you take part in the remix challenge: for each version of a challenge character you publish, whether it can count as an entry.'];
  },
});

// P6u: the remix challenge is admin-only until the owner opens it (owner, 2026-11-04: "/challenge is admin-only for
// now"; nothing opens by date alone). While CHALLENGE.public is off, with the clock past the open date (dates.opens):
// entries are not taken (no eligibility stored at publish, so Neynar isn't asked; no marking), sheets stay
// invited-only, the free image cap stays IMAGES.dailySpendCapUsd (not the $15), only admins may see the challenge, and
// the target answers /challenge with 404 to a signed-out visitor, with neither it nor the home page naming the
// challenge. Once the owner turns CHALLENGE.public on, this check has nothing to hold.
add({
  id: 'P6u',
  principle: 6,
  name: 'while CHALLENGE.public is off, the dates open nothing (entries, open sheets, the challenge\'s cap) and /challenge answers 404 to a non-admin',
  load: async () => {
    const at = new Date(Date.parse(CHALLENGE.dates.opens) + 3600_000);
    const r = await fetch(`${BASE}/challenge`, { headers: { 'cache-control': 'no-cache' }, redirect: 'manual' }).catch(() => null);
    return {
      pub: CHALLENGE.public as boolean,
      at: at.toISOString(),
      cap: imagesDailySpendCapUsd(at),
      entries: entriesOpen(at),
      open: challengeOpenNow(at),
      // Signed out, a stand-in FID and an invited one who isn't an admin (6852).
      visibleToNonAdmin: [null, 501, ...IMAGES.invited.filter((f) => !challengeVisibleTo(f, false))].some((f) => challengeVisibleTo(f)),
      sheets: read('src/lib/challenge/open-sheets.ts'),
      record: read('src/lib/challenge/record.ts'),
      status: r?.status ?? 0,
      html: r ? await r.text() : '',
      home: await page('/'),
    };
  },
  run: (c) => {
    if (c.pub) return [];
    const problems: string[] = [];
    if (c.cap !== IMAGES.dailySpendCapUsd) problems.push(`the free image cap at ${c.at} is $${c.cap}, not IMAGES.dailySpendCapUsd ($${IMAGES.dailySpendCapUsd}): it rose by date alone (imagesDailySpendCapUsd in src/lib/config.ts must read CHALLENGE.public)`);
    if (c.entries || c.open) problems.push(`entries are open at ${c.at} with CHALLENGE.public off (entriesOpen / challengeOpenNow in src/lib/challenge/rules.ts must read CHALLENGE.public)`);
    if (!/export const challengeSheetsOpen = \([^\n]*pub: boolean = CHALLENGE\.public\) => pub && CHALLENGE\.openSheets && phase\(now\) === 'open'/.test(c.sheets)) problems.push('src/lib/challenge/open-sheets.ts: open sheet-making does not wait for CHALLENGE.public');
    if (!/if \(!entriesOpen\(now\)\) return 'not-a-candidate';/.test(c.record)) problems.push('src/lib/challenge/record.ts: eligibility is recorded (and Neynar asked) without CHALLENGE.public');
    if (c.visibleToNonAdmin) problems.push('challengeVisibleTo lets a non-admin see the challenge while CHALLENGE.public is off');
    if (c.status !== 404) problems.push(`${BASE}/challenge answers ${c.status} to a signed-out visitor, not 404`);
    // The whole HTML, its inline page data included; a link to /challenge in the markup itself.
    for (const [where, html] of [['/challenge', c.html], ['/', c.home]] as const) {
      const m = /Remix the cast|Remix challenge|remix challenge/i.exec(String(html)) ?? /href="\/challenge"/.exec(String(html).replace(/<script[\s\S]*?<\/script>/gi, ''));
      if (m) problems.push(`${BASE}${where}: its HTML names the challenge ("${m[0]}")`);
    }
    return problems;
  },
  plant: (c) => {
    // The planted state is the switch off with the dates opening things anyway (so the proof holds once it is on too).
    c.pub = false;
    c.cap = CHALLENGE.dailySpendCapUsd;
    c.entries = true;
    c.sheets = 'export const challengeSheetsOpen = (now = new Date()) => CHALLENGE.openSheets && phase(now) === \'open\';';
    c.status = 200;
  },
});

// P6v: Submit (branch remix-submit, owner 2026-11-04). A remix becomes an entry only when its maker presses Submit,
// which keeps the submission and the post link (studio.challenge_marks, studio.version_posts). Legal texts describe
// today: while entries are on, Privacy §4 must say what Submit keeps, and the code must keep marks only through Submit
// (no "latest version counts" path left). P6v was free on main and every remote branch (2026-11-04); it was P6u until main took P6u for admin-only.
add({
  id: 'P6v',
  principle: 6,
  name: 'Submit: while entries are on, Privacy §4 says what Submit keeps (the submission and the link to your own post); only Submit writes a submission, and it checks the post is the submitter\'s',
  load: async () => ({
    entries: CHALLENGE.entries as boolean,
    s4: (PRIVACY.sections.find((s) => s.n === 4)?.body ?? []).flat().join(' '),
    writers: walk('src', /\.tsx?$/).filter((f) => /insert into studio\.challenge_marks/.test(read(f))),
    route: read('src/app/api/challenge/submit/route.ts'),
  }),
  run: (c) => {
    const problems: string[] = [];
    if (c.entries && !/you submit as an entry/i.test(c.s4)) problems.push('CHALLENGE.entries is on, but Privacy §4 does not say what Submit keeps (docs/legal/remix-submit-draft.md)');
    if (c.entries && !/link to your own post/i.test(c.s4)) problems.push('CHALLENGE.entries is on, but Privacy §4 does not say Submit keeps the link to your own post');
    if (c.entries && !/checks with its network that you wrote it/i.test(c.s4)) problems.push('CHALLENGE.entries is on, but Privacy §4 does not say Submit checks that you wrote the post');
    // Answer 9.4 (owner, 2026-11-04): the post must be the submitter's own. The route checks it; §4 says "your own post".
    if (!/const mine = writerCheck\(got\.post, \{[\s\S]{0,300}?\}\);\s*if \(mine === 'not-yours'\) return no\(SUBMIT_WORDING\.notYourPost, 403\);\s*if \(mine === 'unknown'\) return no\([^;]*SUBMIT_WORDING\.blueskyUnknown, 403\);/.test(c.route))
      problems.push('src/app/api/challenge/submit/route.ts: Submit does not check that the post is the submitter\'s own (writerCheck)');
    if (c.writers.join() !== 'src/lib/challenge/entries.ts') problems.push(`submissions are written outside Submit (src/lib/challenge/entries.ts, submitEntry): ${c.writers.join(', ') || 'nowhere'}`);
    return problems;
  },
  plant: (c) => {
    c.entries = true;
    c.s4 = 'If you take part in the remix challenge: which of your versions you mark as your entry for each character, and when.';
    c.writers = ['src/lib/challenge/entries.ts', 'src/app/api/challenge/mark/route.ts'];
    c.route = c.route.replace('const mine = writerCheck(', 'const mine = (() => \'ok\')(');
  },
});

// P6s: bases made by closed models (owner, 2026-11-04). Bases and references may be made by several models, closed
// ones included; a closed-model base is refused until CHALLENGE.closedBasesAllowed (src/lib/challenge/bases.ts), and
// that may be true only once the Privacy page names the providers that receive the base's prompt and pictures, OpenAI
// and Google, for the bases (docs/legal/closed-model-bases-draft.md, branch closed-model-bases). Legal texts describe today.
const CLOSED_BASE_PROVIDERS = ['OpenAI', 'Google'] as const;
add({
  id: 'P6s',
  principle: 6,
  name: 'closed-model bases (CHALLENGE.closedBasesAllowed) are allowed only while the Privacy page names OpenAI and Google for the bases and references',
  load: async () => ({ allowed: CHALLENGE.closedBasesAllowed as boolean, units: PRIVACY.sections.flatMap((sec) => sec.body.map((u) => (Array.isArray(u) ? u.join(' ') : u))) }),
  run: (c) => {
    if (!c.allowed) return [];
    const forBases = c.units.filter((u: string) => /\b(bases?|references?|starting sheets?)\b/i.test(u));
    return CLOSED_BASE_PROVIDERS.filter((n) => !forBases.some((u: string) => new RegExp(`\\b${n}\\b`).test(u))).map(
      (n) => `CHALLENGE.closedBasesAllowed (src/lib/config.ts) is true, but no Privacy paragraph names ${n} for the challenge's bases and references; reread docs/legal/closed-model-bases-draft.md with the owner first, or keep it false`,
    );
  },
  plant: (c) => {
    c.allowed = true;
    c.units = c.units.map((u: string) => u.replace(/\bOpenAI\b/g, 'a model maker'));
  },
});

// P6t (branch remix-model-choice, 2026-11-04): model choice (IMAGES.designs.modelChoice) sends a remixer's prompt and
// front view to each offered closed model's maker through Vercel AI Gateway. The switch may be on only while Privacy
// names each of them there, with what it receives and how it is kept, and the consent screen (own-words-v5, for
// everyone; owner, 2026-11-04, choice 6.1 reversed) says what each receives and keeps (legal texts describe today). P6t was free on main and on deep-funding, social-read (P6p), sheet-help, find-a-moment (P6v, P6w) and
// challenge-three-bases (P6s, its closed-model bases) when picked; P6r is taken on three of them.
add({
  id: 'P6t',
  principle: 6,
  name: 'model choice is on only while Privacy §4 and §7 (with each maker\'s retention) and the consent screen name each offered closed model\'s maker, through Vercel AI Gateway',
  load: async () => {
    const c = json('config/consent.json');
    const w = c.versions[c.current];
    return {
      on: MODEL_CHOICE_ON,
      providers: CLOSED_MAKERS as string[],
      retention: Object.fromEntries(Object.entries(CLOSED_PROVIDERS).map(([k, v]) => [k, v.retentionWords as string])),
      s4: (PRIVACY.sections.find((s) => s.n === 4)?.body ?? []).flat().join(' '),
      s7: (PRIVACY.sections.find((s) => s.n === 7)?.body ?? []).flat() as string[],
      consent: [w.line, w.title, ...w.text].join('\n'),
    };
  },
  run: (c) => p6tProblems(c),
  plant: (c) => {
    c.on = true;
    c.providers = ['OpenAI'];
    // Privacy §7 names OpenAI, but not how long it may keep them.
    c.s7 = ['OpenAI receives, through Vercel AI Gateway, the prompt for each view. It may keep them, and does not train on them.'];
    c.consent = 'Your prompt goes to fal.ai.';
    c.s4 = 'Character sheets you publish.';
  },
});

// ---------------------------------------------------------------------------
// P7. Payments never enter scoring or ordering. Apart from prepaid generations, anything sold is a fixed-price collectible. "Not affiliated" on
//     the first screen.
// ---------------------------------------------------------------------------
const PAYMENT = /\b(donations?|credit_grants?|funded_by_grant_id|amount|usd_at_time|cost_usd|sponsor)/i;
add({
  id: 'P7a',
  principle: 7,
  name: 'no scoring or ordering code reads payments',
  load: async () => walk('src', /\.tsx?$/).map((f) => ({ file: f, text: read(f) })),
  run: (files) => {
    const problems: string[] = [];
    for (const { file, text } of files) {
      for (const m of text.matchAll(/order by[^`'"]{0,200}|\.sort\([^)]{0,200}\)|score[^\n]{0,120}/gi)) {
        if (PAYMENT.test(m[0])) problems.push(`${file}: ordering or scoring uses payments: ${m[0].slice(0, 80)}`);
      }
    }
    return problems;
  },
  plant: (files) => {
    files.push({ file: 'src/planted.ts', text: 'select * from cards order by d.amount desc' });
  },
});
add({
  id: 'P7b',
  principle: 7,
  name: 'the first screen says "not affiliated"; no ERC-20, ERC-721 or airdrop code; the only contracts are contracts/snowmoon-wip (no royalties, no way to change a price) and contracts/snowmoon-eth-pay (no token, royalty, owner or stored state; its recipient is payTo)',
  load: async () => ({
    home: await page('/'),
    code: [...walk('src', /\.tsx?$/), ...walk('supabase/migrations', /\.sql$/), ...walk('scripts', /\.(ts|py)$/)]
      .filter((f) => !f.endsWith('check-principles.ts'))
      .map((f) => ({ file: f, text: read(f) })),
    // Every Solidity file in the repository, outside the contract's own libraries and build output.
    sol: [...walk('contracts', /\.sol$/), ...walk('src', /\.sol$/), ...walk('scripts', /\.sol$/)]
      .filter((f) => !/(^|\/)(lib|node_modules|out|cache)\//.test(f))
      .map((f) => ({ file: f, text: read(f) })),
    // SnowmoonEthPay as deployed (owner, 2026-12-05): its code and fixed recipient read on Base, at IMAGES.prepaid.ethPay.
    ethPay: await ethPayOnBase(),
    payTo: IMAGES.prepaid.payTo,
  }),
  run: ({ home, code, sol, ethPay, payTo }) => {
    const problems: string[] = [];
    // The page's own first words (inside <main>; the rail and the menu come before it in the HTML).
    // The home hero carries the owner-approved line "Independent adaptation · Not affiliated with the author" (config/intro.json).
    const main = home.slice(Math.max(0, home.indexOf('<main')));
    const firstScreen = main.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 700);
    if (!/not affiliated with the author/i.test(firstScreen)) problems.push('first screen: "not affiliated with the author" is missing');
    // Owner, 2026-10-31: anything sold is a fixed-price collectible, with no royalties and no promises.
    const coin = /\b(erc-?20|erc-?721|airdrop|tokenomics|token sale)\b/i;
    const royalty = /\b(erc-?2981|royalt\w*)\b/i;
    for (const { file, text } of code) {
      if (coin.test(text)) problems.push(`${file}: ERC-20, ERC-721 or airdrop code`);
      if (royalty.test(text)) problems.push(`${file}: royalty code`);
    }
    for (const { file, text } of sol) {
      // The ETH payment contract (owner, 2026-12-05: "allow contracts/snowmoon-eth-pay, with checks that it has no token
      // or royalty code, no owner and no stored state, and that its fixed recipient equals IMAGES.prepaid.payTo").
      if (file.startsWith('contracts/snowmoon-eth-pay/')) {
        problems.push(...ethPayProblems(file, text, payTo));
        continue;
      }
      if (!file.startsWith('contracts/snowmoon-wip/')) { problems.push(`${file}: a contract outside contracts/snowmoon-wip and contracts/snowmoon-eth-pay`); continue; }
      if (!file.startsWith('contracts/snowmoon-wip/src/')) continue; // its tests and helpers
      const body = text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, ' ');
      if (coin.test(body)) problems.push(`${file}: ERC-20, ERC-721 or airdrop code`);
      if (royalty.test(body)) problems.push(`${file}: royalty code`);
      // No way to change a price: no function named for setting one, and a price is written only in createToken.
      for (const m of body.matchAll(/function\s+(\w+)\s*\(/g)) if (/^_?set\w*price/i.test(m[1])) problems.push(`${file}: ${m[1]} changes a price`);
      const parts = body.split(/(?=\bfunction\s+\w+\s*\()/);
      for (const part of parts) {
        const name = /^function\s+(\w+)/.exec(part)?.[1] ?? '(outside any function)';
        if (name !== 'createToken' && /\bprice\s*(\+|-|\*|\/)?=(?!=)/i.test(part)) problems.push(`${file}: ${name} writes a price`);
      }
    }
    // Deployed: the contract at IMAGES.prepaid.ethPay has code and pays payTo. Set but not deployed fails: the site
    // must never offer ETH to an address with nothing there.
    if (ethPay.address) {
      if (ethPay.error) problems.push(`IMAGES.prepaid.ethPay ${ethPay.address}: couldn't read it on Base (${ethPay.error})`);
      else if (!ethPay.hasCode) problems.push(`IMAGES.prepaid.ethPay ${ethPay.address}: no contract there on Base yet`);
      else if (!payTo || ethPay.recipient?.toLowerCase() !== payTo.toLowerCase()) problems.push(`IMAGES.prepaid.ethPay ${ethPay.address}: its recipient ${ethPay.recipient} isn't IMAGES.prepaid.payTo ${payTo}`);
    }
    return problems;
  },
  plant: (c) => {
    c.home = c.home.replace(/not affiliated with the author/gi, 'a fan edition');
    c.sol.push({ file: 'contracts/snowmoon-eth-pay/src/Planted.sol', text: 'contract Q { address public owner; mapping(address => uint256) internal held; function withdraw() external {} }' });
    c.sol.push({ file: 'contracts/snowmoon-eth-pay/script/SafeDeployTx.s.sol', text: 'address payable internal constant SPLITS = payable(0x000000000000000000000000000000000000dEaD);' });
    c.ethPay = { address: '0xF541b4dA715371670162cd4DF6a32EE9338847A2', hasCode: true, recipient: '0x000000000000000000000000000000000000dEaD' };
    c.sol.push({ file: 'contracts/other/Coin.sol', text: 'contract Coin is ERC20 {}' });
    c.sol.push({ file: 'contracts/snowmoon-wip/src/Planted.sol', text: 'contract P is ERC2981 { function setPrice(uint256 id, uint256 p) external { tokens[id].price = p; } }' });
  },
});

/** SnowmoonEthPay's code and recipient on Base (P7b), read through Base's public endpoint; no key. */
async function ethPayOnBase(): Promise<{ address: string | null; hasCode?: boolean; recipient?: string; error?: string }> {
  const address = IMAGES.prepaid.ethPay;
  if (!address) return { address: null };
  try {
    const { createPublicClient, http, parseAbi } = await import('viem');
    const { base } = await import('viem/chains');
    const client = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL || IMAGES.prepaid.rpcUrl, { timeout: 15_000 }) });
    const code = await client.getCode({ address });
    if (!code || code === '0x') return { address, hasCode: false };
    const recipient = await client.readContract({ address, abi: parseAbi(['function recipient() view returns (address)']), functionName: 'recipient' });
    return { address, hasCode: true, recipient };
  } catch (e) {
    return { address, error: (e as Error).message.slice(0, 120) };
  }
}

/**
 * contracts/snowmoon-eth-pay (owner, 2026-12-05): only src/SnowmoonEthPay.sol in its source; no token or royalty code;
 * no owner (no owner, Ownable, onlyOwner, admin, upgrade, delegatecall or selfdestruct); no stored state (every
 * contract-level variable immutable or constant, no mapping or array); and the deploy script's fixed recipient is
 * IMAGES.prepaid.payTo. Its tests and scripts are checked for the recipient only.
 */
function ethPayProblems(file: string, text: string, payTo: string | null): string[] {
  const problems: string[] = [];
  const body = text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, ' ');
  if (file.endsWith('/script/SafeDeployTx.s.sol')) {
    const m = /SPLITS\s*=\s*payable\((0x[0-9a-fA-F]{40})\)/.exec(body);
    if (!m || !payTo || m[1].toLowerCase() !== payTo.toLowerCase()) problems.push(`${file}: the deployed recipient ${m?.[1] ?? '(none)'} isn't IMAGES.prepaid.payTo ${payTo}`);
    return problems;
  }
  if (!file.startsWith('contracts/snowmoon-eth-pay/src/')) return problems; // its tests and other scripts
  if (file !== 'contracts/snowmoon-eth-pay/src/SnowmoonEthPay.sol') return [`${file}: only src/SnowmoonEthPay.sol belongs in contracts/snowmoon-eth-pay/src`];
  if (/\b(erc-?20|erc-?721|erc-?1155|airdrop|tokenomics|token sale)\b/i.test(body)) problems.push(`${file}: token code`);
  if (/\b(erc-?2981|royalt\w*)\b/i.test(body)) problems.push(`${file}: royalty code`);
  if (/\b(owner|Ownable|onlyOwner|admin|upgrade\w*|delegatecall|selfdestruct)\b/i.test(body)) problems.push(`${file}: an owner or a way to change it`);
  if (/\bmapping\s*\(|\[\]\s+(public|internal|private)?\s*\w+\s*;/.test(body)) problems.push(`${file}: stored state (a mapping or array)`);
  // Contract-level declarations: every line at the contract's top level that declares a variable must be immutable or constant.
  let depth = 0;
  for (const line of body.split('\n')) {
    const t = line.trim();
    if (depth === 1 && t && !/^(function|constructor|receive|fallback|modifier|event|error|struct|enum|using|\}|\{)/.test(t) && /;\s*$/.test(t) && !/\b(immutable|constant)\b/.test(t))
      problems.push(`${file}: stored state (${t.slice(0, 60)})`);
    depth += (line.match(/\{/g) ?? []).length - (line.match(/\}/g) ?? []).length;
  }
  return problems;
}

// ---------------------------------------------------------------------------
// P8. Dzegoban, Minpentai, and in-world screens match the source.
// ---------------------------------------------------------------------------
add({
  id: 'P8a',
  principle: 8,
  name: 'templated screens show every word of the source screen',
  load: async () => {
    const blocks: { chapter: number; idx: number; block: any; html: string }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let n = 1; n <= 32; n++) {
      for (const b of json(`content/snowmoon/text/chapter-${n}.json`).blocks) {
        const t = DEFAULT_TEMPLATES.find((t) => (b.kind === 'screen' || b.kind === 'figure') && t.matches(b));
        if (t) blocks.push({ chapter: n, idx: b.idx, block: b, html: t.render(b) });
      }
    }
    return blocks;
  },
  run: (blocks) => {
    const problems: string[] = [];
    const words = (s: string) => (s.match(/[A-Za-z0-9#.%:-]+/g) ?? []).map((w) => w.toLowerCase());
    for (const { chapter, idx, block, html } of blocks) {
      const shown = new Set(words(html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')));
      const source = words(block.content.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' '));
      const missing = [...new Set(source)].filter((w) => !shown.has(w));
      if (missing.length) problems.push(`chapter ${chapter} b${idx}: template drops ${missing.slice(0, 5).join(', ')}`);
    }
    if (!blocks.length) problems.push('no templated screens found');
    return problems;
  },
  plant: (blocks) => {
    blocks[0].html = blocks[0].html.replace(/Badra/g, 'Bodra');
  },
});
add({
  id: 'P8b',
  principle: 8,
  name: 'Dzegoban lettering on images uses the words of the source',
  load: async () => {
    const items: { id: string; chapter: number; text: string }[] = [];
    for (const f of walk('content/snowmoon/illustrations', /chapter-\d+\.json$/)) {
      for (const j of json(f).jobs) for (const l of j.lettering ?? []) if (l.lang === 'dz') items.push({ id: j.id, chapter: j.chapter, text: l.text });
    }
    const dz: Record<number, string> = {};
    for (const n of new Set(items.map((i) => i.chapter))) {
      dz[n] = json(`content/snowmoon/text/chapter-${n}.json`)
        .blocks.map((b: { content: string }) => b.content.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '))
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();
    }
    return { items, dz };
  },
  run: ({ items, dz }) =>
    items.flatMap((i: { id: string; chapter: number; text: string }) =>
      i.text
        .split('\n')
        .filter((l) => l.trim())
        .filter((l) => !dz[i.chapter].includes(l.trim().toLowerCase().replace(/\s+/g, ' ')))
        .map((l) => `${i.id}: "${l.trim()}" is not in chapter ${i.chapter}'s Dzegoban`),
    ),
  plant: (c) => {
    c.items[0].text = c.items[0].text.replace('pa jan', 'pa jen');
  },
});

add({
  id: 'P8c',
  principle: 8,
  name: 'what Learn says about the book cites a real block, and its Dzegoban is the source\'s (its own game is not checked against the book)',
  load: async () => {
    const text: Record<number, Record<number, string>> = {};
    const plain = (c: string) => c.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ');
    for (let n = 1; n <= 32; n++) {
      text[n] = {};
      for (const b of json(`content/snowmoon/text/chapter-${n}.json`).blocks) text[n][b.idx] = plain(b.content);
    }
    // Statements about the book: every screen's sources, and the note that quotes the book on new rules
    // (c4-b84). The Learn game's own rules (learn-game/*.ts) are invented for this edition and are
    // deliberately not compared with the book's rule (owner, 2026-10-09; P8d checks the label instead).
    // The rule page (/minpentai/rule) is the book's rule and is checked the same way: its sources, and its text's quote.
    const screens = [...LEARN_TEXT.watch, ...Object.values(LEARN_TEXT.lessons), LEARN_TEXT.rulePage]
      .map((s) => ({ title: s.title, tags: [...s.tags] as string[], sources: s.sources.map(([a, b]) => [a, b] as [string, string]) }));
    const sources = screens.flatMap((s) => s.sources.map(([what, where]) => ({ screen: s.title, what, where })));
    const ids = (s: string) => (s.match(/c\d+-b\d+(?:–b\d+)?/g) ?? []).join(' · ');
    sources.push({ screen: 'the rules note', what: LEARN_TEXT.rulesNote.text, where: ids(LEARN_TEXT.rulesNote.text) });
    sources.push({ screen: 'the rule page', what: LEARN_TEXT.rulePage.text, where: ids(LEARN_TEXT.rulePage.text) });
    const files = Object.fromEntries(sources.filter((s) => /^(src|docs)\//.test(s.where)).map((s) => [s.where, existsSync(path.join(ROOT, s.where.split(' ')[0]))]));
    const countdown = { dz: LEARN_TEXT.hud.dz, english: LEARN_TEXT.hud.dzEnglish, page: read('src/app/minpentai/learn.tsx') };
    return { text, sources, screens, files, countdown };
  },
  run: ({ text, sources, screens, files, countdown }) => {
    const problems: string[] = [];
    const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    for (const { screen, what, where } of sources) {
      // A source is a block id (or a range or list of them), something marked invented, or a file of ours that exists.
      if (/^invented\b/.test(where)) continue;
      if (/^(src|docs)\//.test(where)) { if (!files[where]) problems.push(`${screen}: "${what}" cites ${where}, which does not exist`); continue; }
      const ids = [...where.matchAll(/c(\d+)-b(\d+)(?:–b(\d+))?/g)];
      if (!ids.length) { problems.push(`${screen}: "${what}" cites "${where}", which is not a block id and not marked invented`); continue; }
      let body = '';
      for (const [, ch, a, b] of ids) {
        for (let i = Number(a); i <= Number(b ?? a); i++) {
          if (text[Number(ch)]?.[i] === undefined) problems.push(`${screen}: c${ch}-b${i} does not exist`);
          else body += ' ' + text[Number(ch)][i];
        }
      }
      // Quoted words must be in the cited blocks.
      for (const q of what.matchAll(/"([^"]+)"/g)) if (!norm(body).includes(norm(q[1]))) problems.push(`${screen}: "${q[1]}" is not in ${where}`);
    }
    // Every screen with a "From the book" tag lists at least one block.
    for (const s of screens) if ((s.tags as string[]).includes('book') && !s.sources.some(([, w]: [string, string]) => /c\d+-b\d+/.test(w))) problems.push(`${s.title}: tagged From the book but cites no block`);
    // The broadcast's countdown is the book's Dzegoban (c4-b97, as written) and its English (c4-b98), and the page shows those words.
    if (!text[4][97]?.includes(`"${countdown.dz}"`) && !text[4][97]?.includes(countdown.dz)) problems.push(`countdown: "${countdown.dz}" is not c4-b97's Dzegoban`);
    if (text[4][98]?.trim() !== countdown.english) problems.push(`countdown: "${countdown.english}" is not c4-b98`);
    if (!/T\.hud\.dz\}/.test(countdown.page) || !/T\.hud\.dzEnglish\}/.test(countdown.page)) problems.push('countdown: learn.tsx does not show the countdown from learn-text.ts');
    if (!sources.length) problems.push('no Minpentai sources found');
    return problems;
  },
  plant: (c) => {
    c.sources[0].where = 'c4-b9999';
    c.countdown.dz = 'MU GU GEI TAO FA';
  },
});

add({
  id: 'P8d',
  principle: 8,
  name: 'the Learn game is labelled as rules invented for this edition, quotes c4-b84 on new rules, and links to the book\'s rule on /minpentai/rule, which is labelled as the book\'s',
  load: async () => ({
    tags: LEARN_TEXT.tags,
    note: LEARN_TEXT.rulesNote,
    screens: [
      ...LEARN_TEXT.watch.map((s, i) => ({ id: `watch ${i + 1}`, tags: [...s.tags] as string[], sources: s.sources.map(([a, b]) => [a, b]), rulesNote: false })),
      ...Object.entries(LEARN_TEXT.lessons).map(([id, s]) => ({ id, tags: [...s.tags] as string[], sources: s.sources.map(([a, b]) => [a, b]), rulesNote: 'rulesNote' in s && !!s.rulesNote })),
    ],
    page: read('src/app/minpentai/learn.tsx'),
    // The rule page: the book's rule (c4-b5, c4-b7) on engine.ts. Its words, its page, and its view.
    rulePage: {
      tags: [...LEARN_TEXT.rulePage.tags] as string[],
      sources: LEARN_TEXT.rulePage.sources.map(([a, b]) => [a, b]),
      text: LEARN_TEXT.rulePage.text,
      route: existsSync(path.join(ROOT, 'src/app/minpentai/rule/page.tsx')) ? read('src/app/minpentai/rule/page.tsx') : '',
      view: existsSync(path.join(ROOT, 'src/app/minpentai/rule/rule-view.tsx')) ? read('src/app/minpentai/rule/rule-view.tsx') : '',
    },
  }),
  run: ({ tags, note, screens, page, rulePage }) => {
    const problems: string[] = [];
    if (!/invented for this edition/i.test(tags.rules)) problems.push(`the "rules" tag reads "${tags.rules}", not "invented for this edition"`);
    for (const s of screens) {
      // Under the hood runs the rule recovered from the book: it is the book's, so it must not carry the
      // invented label, and it must cite the figure.
      if (s.id === 'hood') {
        if (s.tags.includes('rules')) problems.push('hood: the book\'s rule is labelled as invented');
        if (!s.sources.some(([, w]: string[]) => /c4-b5\b/.test(w))) problems.push('hood: does not cite the figure c4-b5');
        continue;
      }
      if (!s.tags.includes('rules')) problems.push(`${s.id}: no "${tags.rules}" tag`);
      if (!s.tags.includes('draft')) problems.push(`${s.id}: no "Draft wording" tag`);
    }
    // The note: invented for this edition, the book's own words on new rules (quoted, with its block), and the link
    // to the rule page. The book says "every game there's always some kind of new rule" (c4-b84), not that the rule
    // changes every match: the note and the sources quote it and never paraphrase it so (owner, 2026-10-09).
    if (!/invented for this edition/i.test(note.text)) problems.push('rules note: does not say the rules are invented for this edition');
    if (!/"every game there[’']s always some kind of new rule"/i.test(note.text) || !/c4-b84/.test(note.text)) problems.push('rules note: does not quote c4-b84, "every game there\'s always some kind of new rule"');
    const unquoted = (s: string) => s.replace(/"[^"]*"/g, ' ');
    const CHANGES = /\b(?:the\s+)?rules?\s+(?:change|changes|changed|changing|is\s+changed|are\s+changed)\s+(?:(?:with|for|in)\s+)?(?:every|each)\s+(?:match|game)\b|\b(?:new|different)\s+rules?\s+(?:every|each)\s+(?:match|game)\b/i;
    for (const [where, s] of [['rules note', note.text], ['rules note link', note.link], ...screens.flatMap((x: { id: string; sources: string[][] }) => x.sources.map(([w]) => [`${x.id} source`, w]))] as [string, string][]) {
      if (CHANGES.test(unquoted(s))) problems.push(`${where}: "${s}" says the rule changes every match; quote c4-b84 instead`);
    }
    if (note.href !== '/minpentai/rule' || !/c4-b5/.test(note.text) || !/rule recovered from the book.s figure/i.test(note.link)) problems.push('rules note: does not link to /minpentai/rule for the rule recovered from c4-b5');
    for (const id of ['goal', 'rule', 'practice']) if (!screens.find((s: { id: string }) => s.id === id)?.rulesNote) problems.push(`${id}: does not show the rules note`);
    // The page draws every tag and the note, and the note's link opens the rule page.
    if (!/<MinpentaiTags tags=\{v\.tags\}/.test(page)) problems.push('learn.tsx does not show the screens\' tags');
    if (!/T\.rulesNote\.text/.test(page) || !/<Link href=\{T\.rulesNote\.href\}[^>]*>\{T\.rulesNote\.link\}<\/Link>/.test(page)) problems.push('learn.tsx does not show the rules note with its link to the rule page');
    // The rule page is the book's rule: labelled FROM THE BOOK, never as invented; cites the figure (c4-b5) and the
    // rule's name (c4-b7); exists; shows its tags; runs engine.ts on the figure's board.
    const R = rulePage;
    if (!R.tags.includes('book') || R.tags.includes('rules')) problems.push(`rule page: tagged ${R.tags.join(', ')}; the book's rule must be FROM THE BOOK and not RULES INVENTED`);
    for (const id of ['c4-b5', 'c4-b7']) if (!R.sources.some(([, w]: string[]) => new RegExp(`${id}\\b`).test(w)) || !R.text.includes(id)) problems.push(`rule page: does not cite ${id} in its text and its sources`);
    if (!/<RuleView\b/.test(R.route)) problems.push('rule page: src/app/minpentai/rule/page.tsx is missing or does not render the rule view');
    if (!/<MinpentaiTags tags=\{R\.tags\}/.test(R.view)) problems.push('rule page: the view does not show its tags');
    if (!/from '~\/lib\/minpentai\/engine'/.test(R.view) || !/c4b5Preset/.test(R.view)) problems.push('rule page: the view does not run engine.ts on the c4-b5 board');
    return problems;
  },
  plant: (c) => {
    c.screens[4].tags = c.screens[4].tags.filter((t: string) => t !== 'rules');
  },
});

add({
  id: 'P8e',
  principle: 8,
  name: 'every live voting screen starts in the state the book shows (slider, reading, marks, title), and every slider in the book is one',
  load: async () => {
    const items: {
      id: string;
      source: { title: string; min: number; max: number; step: number; value: number; labels: string[] };
      spec: { name: string; min: number; max: number; step: number; start: number; labels: string[] } | null;
      ssr: string;
    }[] = [];
    for (let n = 1; n <= 32; n++) {
      for (const b of json(`content/snowmoon/text/chapter-${n}.json`).blocks) {
        if (b.kind !== 'screen' && b.kind !== 'figure') continue;
        const $ = cheerio.load(b.content);
        const input = $('input[type="range"]');
        const t = DEFAULT_TEMPLATES.find((t) => t.matches(b));
        if (!input.length && !t?.live) continue;
        // The source's slider, read from its HTML with the HTML defaults for a range input.
        const attr = (k: string, d: number) => (input.attr(k) !== undefined ? Number(input.attr(k)) : d);
        const min = attr('min', 0);
        const max = attr('max', 100);
        const step = attr('step', 1);
        const value = input.attr('value') !== undefined ? Number(input.attr('value')) : max < min ? min : min + Math.round((max - min) / 2 / step) * step;
        const labels = input.next('div').children('span').map((_, s) => $(s).text().replace(/\s+/g, '')).get();
        const title = $('th').first().text().trim();
        const spec = t?.live ? t.live(b) : null;
        const ssr = spec ? renderToStaticMarkup(createElement(LiveScreen, { html: t!.render(b), slider: spec, draftLine: false })) : '';
        items.push({ id: `c${n}-b${b.idx}`, source: { title, min, max, step, value, labels }, spec, ssr });
      }
    }
    return items;
  },
  run: (items) => {
    const problems: string[] = [];
    if (!items.length) problems.push('no voting screens found');
    for (const { id, source: s, spec, ssr } of items) {
      if (!spec) {
        problems.push(`${id}: the book draws a slider here, but the screen is not live`);
        continue;
      }
      const same = (what: string, got: unknown, want: unknown) => {
        if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${id}: ${what} is ${JSON.stringify(got)}, the source's is ${JSON.stringify(want)}`);
      };
      same('the slider\'s range', [spec.min, spec.max, spec.step], [s.min, s.max, s.step]);
      same('the slider\'s starting value', spec.start, s.value);
      same('the slider\'s marks', spec.labels, s.labels);
      same('the slider\'s name', spec.name, s.title);
      // What the island renders first: its value, the drawn thumb, the marks, the reading.
      const $ = cheerio.load(ssr);
      same('the island\'s starting value', Number($('[data-value]').attr('data-value')), s.value);
      const f = /--f:\s*([\d.]+)/.exec($('[data-live-track]').attr('style') ?? '')?.[1];
      same('the drawn thumb', f === undefined ? null : Number(f), (s.value - s.min) / (s.max - s.min));
      same('the marks drawn', $('.vv-labels > span, .dv-labels > span').map((_, e) => $(e).text().replace(/\s+/g, '')).get(), s.labels);
      // The reading starts as the mark under the source's thumb (the marks are spread evenly).
      const at = ((s.value - s.min) / (s.max - s.min)) * (s.labels.length - 1);
      const under = Number.isInteger(at) ? s.labels[at] : null;
      if (under === null) problems.push(`${id}: the source's thumb is between marks; no reading to check`);
      else same('the starting reading', $('.live-value').text().replace(/\s+/g, ''), under);
      if (!$('.live-reset').length) problems.push(`${id}: no Reset`);
    }
    return problems;
  },
  plant: (items) => {
    items[0].ssr = items[0].ssr.replace(/--f:\s*[\d.]+/, '--f:0.6');
  },
});

/** A paraphrase of c4-b84 as a rule for each match (P8d's ruling of 2026-10-09). */
const CHANGES = /\b(?:the\s+)?rules?\s+(?:change|changes|changed|changing)\s+(?:(?:with|for|in)\s+)?(?:every|each)\s+(?:match|game)\b|\b(?:a\s+)?(?:new|different)\s+rules?\s+(?:every|each)\s+(?:match|game)\b/i;

const PLAY_TAG_FILES = ['src/app/minpentai/play.tsx', 'src/app/minpentai/play-live.tsx', 'src/app/minpentai/rules/page.tsx'];
add({
  id: 'P8f',
  principle: 8,
  name: 'Minpentai\'s tags are the ⓘ named "Book", "Invented" or "Draft", each opening its explanation',
  load: async () => {
    const { MinpentaiTags } = await import('../src/app/minpentai/mp-tags');
    const { LABELS } = await import('../src/lib/labels');
    const screens = [
      ...LEARN_TEXT.watch.map((s, i) => ({ id: `watch ${i + 1}`, tags: [...s.tags] as string[] })),
      ...Object.entries(LEARN_TEXT.lessons).map(([id, s]) => ({ id, tags: [...s.tags] as string[] })),
      { id: 'rule page', tags: [...LEARN_TEXT.rulePage.tags] as string[] },
    ];
    return {
      words: { book: LABELS.minpentai.book.word, invented: LABELS.minpentai.invented.word, draft: LABELS.minpentai.draft.word } as Record<string, string>,
      screens: screens.map((s) => ({ ...s, html: renderToStaticMarkup(createElement(MinpentaiTags, { tags: s.tags as never })) })),
      // Play (2026-10-10): its tags are the same short labels, and none of its words paraphrases c4-b84 as
      // "a new rule each match" (P8d's ruling of 2026-10-09, which reads Learn only).
      play: PLAY_TAG_FILES.map((f) => ({ file: f, text: code(f) })),
    };
  },
  run: ({ words, screens, play }) => {
    const problems: string[] = [];
    const INVENTED = ['rules', 'imag', 'lens', 'inv'];
    if (words.book !== 'Book' || words.invented !== 'Invented' || words.draft !== 'Draft') problems.push(`src/lib/labels.ts: the words are ${JSON.stringify(words)}, not Book, Invented and Draft`);
    for (const s of screens as { id: string; tags: string[]; html: string }[]) {
      const want = [
        ...(s.tags.includes('book') ? ['book'] : []),
        ...(s.tags.some((t) => INVENTED.includes(t)) ? ['invented'] : []),
        ...(s.tags.includes('draft') ? ['draft'] : []),
      ];
      const labels = infoLabels(s.html);
      if (JSON.stringify(labels.map((l) => l.kind)) !== JSON.stringify(want)) problems.push(`${s.id}: labels ${labels.map((l) => l.kind).join(', ') || 'none'}, expected ${want.join(', ')}`);
      for (const l of labels) if (words[l.kind]) problems.push(...infoLabelProblems(s.id, l, words[l.kind]));
    }
    for (const { file, text } of play as { file: string; text: string }[]) {
      // An old-style tag: a span or link styled mp-tag that carries a label's words instead of the label.
      for (const m of text.matchAll(/className="mp-tag[^"]*"[^>]*>([^<]*)</g)) {
        if (/RULES INVENTED|DRAFT WORDING|FROM THE BOOK|·\s*c\d+-b\d+/i.test(m[1])) problems.push(`${file}: a tag "${m[1].trim()}" in place of the short label (Book ⓘ, Invented ⓘ, Draft ⓘ)`);
      }
      if (!/<MinpentaiTags\b/.test(text)) problems.push(`${file}: no short labels (MinpentaiTags)`);
      const unquoted = text.replace(/"[^"\n]*"/g, ' ').replace(/“[^”]*”/g, ' ');
      const hit = unquoted.match(CHANGES);
      if (hit) problems.push(`${file}: "${hit[0]}" paraphrases c4-b84 as a rule for each match; quote the book instead`);
    }
    return problems;
  },
  plant: (c) => {
    c.play[0].text += '\n<div className="mp-tags"><span className="mp-tag">A NEW RULE EACH MATCH · c4-b84</span></div>';
    // A missing word for each of the three.
    for (const k of ['book', 'invented', 'draft']) {
      const s = c.screens.find((x: { html: string }) => x.html.includes(WORD_SPAN(c.words[k])));
      if (s) s.html = blankWord(s.html, c.words[k]);
    }
  },
});

add({
  id: 'P8g',
  principle: 8,
  name: 'the Minpentai kit\'s rules table (/minpentai/build, rules.json) cites real blocks with their words verbatim, marks every other rule invented with where it is in the code, lists all 152 passages and shows every one (owner, 2026-11-17: principle 9 retired; until then chapters 15 on were in a closed Spoilers section)',
  load: async () => {
    const { KIT_RULES } = await import('../src/lib/minpentai/kit-rules');
    const { findPassages } = await import('../src/lib/minpentai/kit');
    const book: Record<number, { idx: number; kind: string; content: string }[]> = {};
    for (let n = 1; n <= 32; n++) book[n] = json(`content/snowmoon/text/chapter-${n}.json`).blocks;
    const passages = findPassages(book, read('docs/minpentai-rules.md'), JSON.stringify(LEARN_TEXT));
    const files: Record<string, string | undefined> = {};
    for (const r of KIT_RULES) for (const c of r.code ?? []) files[c.file] = existsSync(path.join(ROOT, c.file)) ? read(c.file) : undefined;
    const published = json('public/minpentai/rules.json');
    return { rules: JSON.parse(JSON.stringify(KIT_RULES)), book, passages, files, published, page: code('src/app/minpentai/build/page.tsx') };
  },
  run: async ({ rules, book, passages, files, published, page }) => {
    const { tableProblems, passageProblems } = await import('../src/lib/minpentai/kit');
    const problems = [...passageProblems(passages), ...tableProblems(rules, book, passages, files)];
    // The published file says the same as the table and the passage list.
    if (JSON.stringify(published.rules.map((r: { id: string; source: string; cites: unknown }) => [r.id, r.source, r.cites])) !== JSON.stringify(rules.map((r: { id: string; source: string; cites?: unknown }) => [r.id, r.source, r.cites ?? []])))
      problems.push('public/minpentai/rules.json is stale: run npx tsx scripts/build-minpentai-kit.ts');
    if (JSON.stringify(published.passages.map((p: { block: string; shownOnPage: boolean }) => [p.block, p.shownOnPage])) !== JSON.stringify(passages.map((p: { block: string; shown: boolean }) => [p.block, p.shown])))
      problems.push('public/minpentai/rules.json lists other passages than the book gives');
    // Shown: every passage (owner, 2026-11-17: principle 9 retired; from 2026-10-20 chapters 15 on were under Spoilers).
    for (const p of passages as { block: string; chapter: number; shown: boolean }[]) if (!p.shown) problems.push(`${p.block}: not shown, but every passage is shown`);
    // The page: Book, Invented and Draft labels, the not-affiliated line, every passage in one list, and no fold.
    if (!/<MinpentaiTags[\s\S]*?tags=\{\['book', 'rules', 'draft'\]\}/.test(page)) problems.push('/minpentai/build: not labelled Book, Invented and Draft');
    if (!/NOT AFFILIATED WITH THE AUTHOR/.test(page)) problems.push('/minpentai/build: no "not affiliated with the author" line');
    if (/mp-kit-spoilers|<details/.test(page)) problems.push('/minpentai/build: a passage is folded away (no fold since 2026-11-17)');
    if (!/<Chapters list=\{kit\.passages\} \/>/.test(page)) problems.push('/minpentai/build: the passages aren\'t shown as one list of all of them');
    return problems;
  },
  plant: (c) => {
    const r = c.rules.find((x: { cites?: { quote?: string }[] }) => x.cites?.some((q) => q.quote));
    const q = r.cites.find((x: { quote?: string }) => x.quote);
    q.quote = q.quote.replace(/\b(\w+)\b/, '$1s');
    c.passages.find((p: { chapter: number }) => p.chapter >= 15)!.shown = false;
    c.page = c.page.replace('<Chapters list={kit.passages} />', '<Chapters list={shown} /><details className="mp-kit-spoilers"><Chapters list={rest} /></details>');
  },
});

add({
  id: 'P8h',
  principle: 8,
  name: 'the Minpentai snap\'s first card (a challenge\'s too) carries Play\'s labels "Invented" and "Draft" (as badges: a snap can\'t open the ⓘ) and says the rules are invented for this edition; none of its pages, nor the cast its Share starts, paraphrases c4-b84 as "a new rule each match"',
  load: async () => {
    const { intro, act } = await import('../src/lib/minpentai/snap/pages');
    const { VERSIONS } = await import('../src/lib/minpentai/snap/versions');
    const { LABELS } = await import('../src/lib/labels');
    type Page = { ui: { root: string; elements: Record<string, { type: string; props?: Record<string, unknown>; children?: string[] }> } };
    const h = { base: 'https://snowmoon.party', keep: [] as [string, string][] };
    const firsts: { id: string; page: Page }[] = [];
    for (const ver of ['', ...Object.keys(VERSIONS)]) for (const resume of ['yes', 'no', 'maybe'] as const) {
      firsts.push({ id: `first page${ver ? ` (${ver})` : ''}, resume ${resume}`, page: intro(h, ver, resume) as Page });
    }
    // A challenge link's first page (owner, 2026-10-22).
    const challenge = { seed: 777, lvl: 3, rule: 'diag' as const, ver: '', rs: 2 as const, res: { win: 'C' as const, resigned: false, step: 41, c: 3, a: 0, taps: 38 } };
    firsts.push({ id: 'first page of a challenge', page: intro(h, '', 'no', { c: challenge, seg: 'x' }) as Page });
    // The other pages of a short match: the board, a run, resign, the result.
    const others: { id: string; page: Page }[] = [];
    let r = act(h, 'start', null, 1, {}, { ver: '' });
    others.push({ id: 'board', page: r.page as Page });
    const stOf = (pg: Page) => {
      for (const el of Object.values(pg.ui.elements)) {
        const t = (el as { on?: { press?: { params?: { target?: string } } } }).on?.press?.params?.target;
        if (t && t.includes('s=')) { const u = new URL(t); return { s: u.searchParams.get('s')! }; }
      }
      return null;
    };
    const { parse } = await import('../src/lib/minpentai/snap/state');
    r = act(h, 'end', parse(stOf(r.page as Page)!.s), 1, {}, { ver: '' });
    others.push({ id: 'run', page: r.page as Page });
    r = act(h, 'resign', parse(stOf(r.page as Page)!.s), 1, {}, { ver: '' });
    others.push({ id: 'resign', page: r.page as Page });
    r = act(h, 'resign-yes', parse(stOf(r.page as Page)!.s), 1, {}, { ver: '' });
    others.push({ id: 'result', page: r.page as Page });
    // The words its Share starts the cast with.
    const cast = (r.page as { ui: { elements: Record<string, { on?: { press?: { params?: { text?: string } } } }> } }).ui.elements.share?.on?.press?.params?.text ?? '';
    others.push({ id: 'the share\'s cast text', page: { ui: { root: 'cast', elements: { cast: { type: 'text', props: { content: cast } } } } } });
    return { words: { invented: LABELS.minpentai.invented.word, draft: LABELS.minpentai.draft.word }, firsts, others };
  },
  run: ({ words, firsts, others }) => {
    const problems: string[] = [];
    type Page = { ui: { root: string; elements: Record<string, { type: string; props?: Record<string, unknown>; children?: string[] }> } };
    /** The elements under one element, in order. */
    const under = (pg: Page, id: string): string[] => [id, ...(pg.ui.elements[id]?.children ?? []).flatMap((c) => under(pg, c))];
    const texts = (pg: Page, ids: string[]) => ids.map((i) => pg.ui.elements[i]).filter((e) => e?.type === 'text').map((e) => String(e.props?.content ?? ''));
    for (const { id, page } of firsts as { id: string; page: Page }[]) {
      const pager = Object.values(page.ui.elements).find((e) => e.type === 'paginator');
      const first = pager?.children?.[0];
      if (!first) { problems.push(`${id}: no first card`); continue; }
      const ids = under(page, first);
      const badges = ids.map((i) => page.ui.elements[i]).filter((e) => e?.type === 'badge').map((e) => String(e.props?.label ?? ''));
      for (const w of [words.invented, words.draft]) if (!badges.includes(w)) problems.push(`${id}: the first card has no "${w}" badge (badges: ${badges.join(', ') || 'none'})`);
      if (!texts(page, ids).some((t) => /invented for this edition/i.test(t))) problems.push(`${id}: the first card doesn't say the rules are invented for this edition`);
    }
    for (const { id, page } of [...firsts, ...others] as { id: string; page: Page }[]) {
      for (const t of texts(page, Object.keys(page.ui.elements))) {
        const hit = t.replace(/"[^"\n]*"/g, ' ').replace(/“[^”]*”/g, ' ').match(CHANGES);
        if (hit) problems.push(`${id}: "${hit[0]}" paraphrases c4-b84 as a rule for each match; quote the book instead`);
      }
    }
    return problems;
  },
  plant: (c) => {
    const pg = c.firsts[0].page;
    for (const e of Object.values(pg.ui.elements) as { type: string; props?: Record<string, unknown> }[]) if (e.type === 'badge' && e.props?.label === c.words.draft) e.props.label = 'Practice';
    const run = c.others.find((o: { id: string }) => o.id === 'run')!.page;
    run.ui.elements.planted = { type: 'text', props: { content: 'A new rule each match keeps it fresh.' } };
  },
});

// ---------------------------------------------------------------------------

const selected =checks.filter((c) => !ONLY || c.id.startsWith(ONLY));
let failed = 0;
let unproven = 0;
/** Checks that could not run here (no database URL, no Vercel CLI…): never counted as passing. */
const notRun: { id: string; why: string }[] = [];
console.log(`principles: ${selected.length} automated checks against ${BASE}\n`);
for (const c of selected) {
  let inputs: unknown;
  try {
    inputs = await c.load();
  } catch (e) {
    console.log(`FAIL ${c.id} ${c.name}\n  could not load: ${(e as Error).message}`);
    failed++;
    continue;
  }
  const problems = await c.run(inputs);
  const skipped = problems.length === 1 && problems[0].startsWith('skipped');
  if (skipped) {
    notRun.push({ id: c.id, why: problems[0].replace(/^skipped:\s*/, '') });
    console.log(`NOT RUN ${c.id} ${c.name}: ${problems[0].replace(/^skipped:\s*/, '')}`);
  }
  else if (problems.length) {
    failed++;
    console.log(`FAIL ${c.id} ${c.name}`);
    for (const p of problems.slice(0, 8)) console.log(`  - ${p}`);
    if (problems.length > 8) console.log(`  … and ${problems.length - 8} more`);
  } else console.log(`ok   ${c.id} ${c.name}`);

  const planted = clone(inputs);
  c.plant(planted);
  const caught = (await c.run(planted)).filter((p) => !p.startsWith('skipped'));
  if (!caught.length) {
    unproven++;
    console.log(`  PROOF FAILED: a planted violation was not caught by ${c.id}`);
  }
}
const passed = selected.length - failed - notRun.length;
console.log(`\n${passed} pass, ${failed} fail, ${notRun.length} not run, of ${selected.length}; ${selected.length - unproven} of ${selected.length} proven to fail on a planted violation`);
for (const n of notRun) console.log(`  not run: ${n.id} (${n.why})`);
if (!failed && !unproven && notRun.length) console.log(`NOT A FULL PASS: ${notRun.length} check(s) did not run here.`);
// 0 only when every check ran and passed; 1 on a failure; 2 when nothing failed but some did not run.
process.exit(failed || unproven ? 1 : notRun.length ? 2 : 0);
