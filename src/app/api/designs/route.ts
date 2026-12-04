import { createHash } from 'node:crypto';
import { designPublishesPerDayFor } from '~/lib/images/limits';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { designPerson } from '~/lib/social/design-person';
import { getSocial, getWallet } from '~/lib/auth';
import { isSocialPerson } from '~/lib/people';
import { socialByline } from '~/lib/social/byline';
import { db } from '~/lib/db';
import { IMAGES } from '~/lib/config';
import { hasConsented } from '~/lib/consent';
import type { DesignBody, DesignPicture } from '~/lib/element-body';
import { SAMPLE_ASSIST, viewLinesFor } from '~/lib/images/design-rules';
import { placeFirstChapter, placeTitle, sheetPlace } from '~/lib/images/sheets';
import { bookCharacter, characterNameClash, CHARACTER_NAME_REFUSAL, designByVersion, designPublishesToday, makeDesign, MakeRefused, styleNameTaken, type DesignKind, type MakeMode } from '~/lib/images/designs';
import { blockedName } from '~/lib/images/rules';
import { mayGenerate } from '~/lib/images/gate';
import { openForChallenge } from '~/lib/challenge/open-sheets';
import { recordEligibility } from '~/lib/challenge/record';
import { publishStanding } from '~/lib/challenge/entries';
import { CHALLENGE_WORDING as CW } from '~/lib/challenge/wording';
import { checkWords } from '~/lib/images/paid';
import { IMAGE_WORDING } from '~/lib/images/wording';
import { putPublic, storageReady } from '~/lib/images/store';
import { readSampleTicket, type SampleTicket } from '~/lib/images/ticket';
import { bylineName } from '~/lib/names';
import { DEFAULT_SHEET_MODEL, isClosedModelId, oneChoice, sheetModel } from '~/lib/images/sheet-models';

/**
 * Publish a style or a character sheet (step 4): a new style, a sheet for one of the book's
 * characters, a fork of someone's design ("remixed from" it, for good), or a new version of your
 * own. Invited FIDs only, for now (owner, 2026-10-10), after consent and the
 * same gate as Generate, a few a day. The device sends back each sample or view with its
 * signed record; every one must be this person's and made with exactly the text being published, so
 * the text was checked when they were made, and the pictures show what the text does. Then the
 * pictures go to the public bucket and the design is written in one transaction.
 */
const no = (error: string, status: number) => NextResponse.json({ error }, { status });
type Pic = { ticket?: unknown; image?: unknown };

function picture(p: Pic | undefined, fid: number, text: string): { t: SampleTicket; bytes: Buffer } | string {
  const t = typeof p?.ticket === 'string' ? readSampleTicket(p.ticket) : null;
  const m = typeof p?.image === 'string' ? p.image.match(/^data:image\/jpeg;base64,(.+)$/) : null;
  if (!t || !m) return 'A picture has expired or was not made here. Make it again.';
  if (t.fid !== fid) return 'Only the person who made these pictures can publish them';
  if (t.text !== text.trim()) return 'The text changed since the pictures were made. Make them again with this text.';
  const bytes = Buffer.from(m[1], 'base64');
  if (createHash('sha256').update(bytes).digest('hex') !== t.sha256) return 'A picture is not the one its record describes';
  return { t, bytes };
}

const recipeOf = (t: SampleTicket): DesignPicture['recipe'] => ({
  prompt: t.prompt, model: t.model, endpoint: t.endpoint, host: t.host, settings: t.settings, seed: t.seed, request_id: t.requestId,
  cost_usd: Number(t.costUsd.toFixed(4)), made_at: t.at, width: t.width, height: t.height, ...(t.references ? { references: t.references } : {}),
  ...(t.style ? { style: { version_id: t.style.versionId, title: t.style.title, text: t.style.text } } : {}),
  // A closed model returns no safety checker result: its maker's filters run where we can't see them (recipe-lines.ts).
  checks: { prompt: t.guard, host_safety_checker: isClosedModelId(t.model) ? 'not run' : 'passed' }, assist: SAMPLE_ASSIST as unknown as DesignPicture['recipe']['assist'],
});

export async function POST(request: Request) {
  // A Farcaster sign-in; a Bluesky one too once its check is on (src/lib/social/design-person.ts).
  const fid = await designPerson(request);
  // A wallet or another sign-in that can't make sheets: 403, since a 401 would sign it out.
  if (fid === null && ((await getWallet(request)) || (await getSocial(request)))) return NextResponse.json({ error: 'Sign in with Farcaster to publish' }, { status: 403 });
  if (fid === null) return NextResponse.json({ error: 'Sign in with Farcaster to publish' }, { status: 401 });
  if (!IMAGES.enabled) return no('Publishing is switched off for now', 503);
  const sql = db();
  if (!sql || !process.env.IMAGES_TICKET_SECRET || !storageReady()) return no('Publishing styles and sheets is not set up on this deployment', 503);
  let body: { mode?: unknown; kind?: unknown; title?: unknown; text?: unknown; character?: unknown; place?: unknown; from?: unknown; samples?: unknown; views?: unknown; nameProof?: unknown };
  try {
    body = await request.json();
  } catch {
    return no('Bad request', 400);
  }
  const mode = (['create', 'fork', 'version'] as const).find((m) => m === body.mode) as MakeMode | undefined;
  const kind = (['style', 'character', 'location'] as const).find((k) => k === body.kind) as DesignKind | undefined;
  if (!mode || !kind) return no('Bad request', 400);
  // Invited FIDs only, except a challenge character's fork or version while the remix challenge opens them (CHALLENGE.openSheets).
  if (!IMAGES.invited.includes(fid) && !(await openForChallenge(sql, mode, kind, body.from))) return no(IMAGE_WORDING.designs.form.notInvited, 403);
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim().replace(/\s+/g, ' ') : '';
  if (!text || text.length > IMAGES.designs.textMaxChars) return no(`Write the text, up to ${IMAGES.designs.textMaxChars} characters`, 400);
  if (kind === 'style' && (!title || title.length > IMAGES.designs.nameMaxChars)) return no(`Give the style a name, up to ${IMAGES.designs.nameMaxChars} characters`, 400);
  if (title.length > IMAGES.designs.nameMaxChars) return no('That name is too long', 400);
  const named = blockedName(`${title} ${text}`);
  if (named) return no('No real people: the name or text names someone on the blocked list.', 422);
  const character = kind === 'character' && mode === 'create' ? bookCharacter(String(body.character ?? '')) : null;
  if (kind === 'character' && mode === 'create' && !character) return no('Choose one of the book’s characters', 400);
  // A place sheet (2026-10-14): one of the book's places, named as the project's place files name it.
  const placeSheet = kind === 'location' && mode === 'create' ? sheetPlace(String(body.place ?? '')) : null;
  if (kind === 'location' && mode === 'create' && !placeSheet) return no('Choose one of the book’s places', 400);
  const place = placeSheet ? { name: placeTitle(placeSheet.name), setting: placeSheet.setting, firstChapter: placeFirstChapter(placeSheet) } : null;
  if (!(await hasConsented(fid))) return no('Agree to how your words are published first', 403);
  // The name's model check is paid: the same gate as Generate first (invited FIDs pass it without a lookup).
  const gate = await mayGenerate(sql, fid);
  if (!gate.ok) return no(gate.error, gate.status);
  if ((await designPublishesToday(sql, fid)) >= designPublishesPerDayFor(fid)) return no(`You can publish ${designPublishesPerDayFor(fid)} styles or sheets a day. More tomorrow (00:00 UTC).`, 429);

  // The pictures: a style's samples (2 to 4), or a sheet's views (front needed; side and back optional).
  const samples: { t: SampleTicket; bytes: Buffer }[] = [];
  const views: Partial<Record<'front' | 'side' | 'back', { t: SampleTicket; bytes: Buffer }>> = {};
  if (kind === 'style') {
    const list = Array.isArray(body.samples) ? (body.samples as Pic[]).slice(0, IMAGES.designs.samplesMax) : [];
    for (const p of list) {
      const got = picture(p, fid, text);
      if (typeof got === 'string') return no(got, 400);
      if (got.t.slot !== 'sample') return no('Bad picture', 400);
      samples.push(got);
    }
    if (new Set(samples.map((s) => s.t.sha256)).size !== samples.length) return no('The same picture twice', 400);
    if (samples.length < IMAGES.designs.samplesMin) return no(`Make at least ${IMAGES.designs.samplesMin} sample pictures first`, 400);
  } else {
    const v = (body.views ?? {}) as Record<string, Pic | undefined>;
    for (const slot of ['front', 'side', 'back'] as const) {
      if (!v[slot]) continue;
      const got = picture(v[slot], fid, text);
      if (typeof got === 'string') return no(got, 400);
      if (got.t.slot !== slot) return no('Bad picture', 400);
      // Made with this kind's view line: a character's views on a character sheet, a place's on a place sheet.
      if (got.t.subject !== viewLinesFor(kind === 'location' ? 'location' : 'character')[slot]) return no('A view was made for another kind of sheet. Make it again here.', 400);
      views[slot] = got;
    }
    if (!views.front) return no('Make the front view first', 400);
    // One model per sheet (branch remix-model-choice): every view from the same choice, a closed one only on a remix
    // of a character sheet while IMAGES.designs.modelChoice is on, and each view made by that choice's own model.
    const choiceId = oneChoice(Object.values(views).map((x) => ({ choice: x!.t.choice })));
    if (!choiceId) return no(IMAGE_WORDING.designs.models.mixed, 400);
    const choice = sheetModel(choiceId);
    if (!choice || (choiceId !== DEFAULT_SHEET_MODEL && (mode !== 'fork' || kind !== 'character'))) return no(IMAGE_WORDING.designs.models.notOffered, 400);
    for (const [slot, x] of Object.entries(views)) if (x!.t.model !== (slot === 'front' ? choice.front : choice.views).id) return no(IMAGE_WORDING.designs.models.mixed, 400);
    // Every view in one published style, the front's (owner, 2026-10-14).
    const styleId = views.front.t.style?.versionId;
    if (!styleId) return no('The front view was made without a style. Choose a style and make it again.', 400);
    if (Object.values(views).some((x) => x!.t.style?.versionId !== styleId)) return no('The views were made in different styles. Make them again in one.', 400);
    if (!(await designByVersion(sql, styleId))) return no('That style is no longer published. Choose another and make the views again.', 409);
    for (const slot of ['side', 'back'] as const) {
      if (views[slot] && !views[slot]!.t.references?.some((r) => r.sha256 === views.front!.t.sha256)) return no('A view was made from another front view. Make it again.', 400);
    }
  }

  // Refusals that need no pictures come before any picture is put on the public bucket.
  if (mode === 'create' && kind === 'style' && (await styleNameTaken(sql, title))) return no('A style with this name already exists. Remix it, or choose another name.', 409);
  if (kind === 'style' && characterNameClash(title)) return no(CHARACTER_NAME_REFUSAL, 409);
  if (mode !== 'create') {
    const src = typeof body.from === 'string' ? await designByVersion(sql, body.from) : null;
    if (!src || src.kind !== kind) return no('No such design', 404);
    if (mode === 'version' && src.byFid !== fid) return no('Only its maker can add a version. Remix it to make your own.', 403);
    // A remix's front view starts from the source's front view, as a reference picture (owner, 2026-11-04: "the source
    // is always a reference picture"); its recipe records it. A source with no front view (text alone) has none to send.
    const srcFront = kind !== 'style' ? src.shown.body.views?.front : undefined;
    if (srcFront && views.front && !(views.front.t.source?.sha256 === srcFront.sha256 && views.front.t.references?.some((r) => r.sha256 === srcFront.sha256)))
      return no('The front view wasn’t made from the sheet you’re remixing. Make it again here.', 400);
  }

  // The name is published too: the model check reads it (decision 1); the text was checked with its pictures.
  const named2 = await checkWords(sql, request, title);
  if (!named2.ok) return no(named2.error, named2.status);

  // A Bluesky account is named by its handle, as checked at sign-in (src/lib/social/byline.ts).
  const by = isSocialPerson(fid) ? ((await socialByline(request, fid)) ?? { name: null, source: null }) : await bylineName(fid, body.nameProof);
  const put = async (p: { t: SampleTicket; bytes: Buffer }): Promise<DesignPicture> => ({ url: await putPublic(p.t.sha256, p.bytes, 'image/jpeg'), sha256: p.t.sha256, recipe: recipeOf(p.t) });
  const design: DesignBody = {
    title,
    text,
    samples: await Promise.all(samples.map(put)),
    views: Object.fromEntries(await Promise.all(Object.entries(views).map(async ([k, p]) => [k, await put(p!)]))),
    by_name: by.name,
    by_name_source: by.source,
    assist: null,
    ...(views.front ? { style: { version_id: views.front.t.style!.versionId, title: views.front.t.style!.title } } : {}),
  };
  try {
    const out = await makeDesign(sql, { fid, mode, kind, styleName: mode === 'create' && kind === 'style' ? title : undefined, character: character ?? undefined, place: place ?? undefined, fromVersionId: typeof body.from === 'string' ? body.from : undefined, body: design });
    // The remix challenge: whether this version can be an entry is decided now, once, and stored (never on page view).
    let challenge: { kind: 'candidate' | 'unchecked'; text: string } | null = null;
    if (kind === 'character' && mode !== 'create') {
      await recordEligibility(sql, out.versionId, fid);
      // Its count and entries list change now, as after a mark (launch rehearsal, 2026-11-02: /challenge lagged up to a minute).
      revalidatePath('/challenge');
      // The confirmation says it can be submitted as an entry, or that it can't because Neynar didn't answer (owner, 2026-11-03; Submit, 2026-11-04).
      const st = await publishStanding(sql, out.versionId);
      const full = st ? (bookCharacter(st.character)?.name ?? st.character) : '';
      const name = full.split(' ').find((w) => !/^(Lord|General|Senator)$/.test(w)) ?? full;
      // The words are written here, so the form's script carries none of the challenge's (owner, 2026-11-04).
      if (st) challenge = { kind: st.kind, text: st.kind === 'candidate' ? CW.publishedCandidate(name) : CW.publishedUnchecked(name) };
    }
    revalidatePath('/references/designs');
    return NextResponse.json({ versionId: out.versionId, page: `/references/designs/${out.versionId}`, challenge });
  } catch (e) {
    if (e instanceof MakeRefused) return no(e.message, e.status);
    throw e;
  }
}
