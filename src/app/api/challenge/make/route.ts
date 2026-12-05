import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getFid, getPerson } from '~/lib/auth';
import { db } from '~/lib/db';
import { IMAGES } from '~/lib/config';
import { hasConsented } from '~/lib/consent';
import { mayGenerate } from '~/lib/images/gate';
import { paidPicture } from '~/lib/images/paid';
import { referencePicture } from '~/lib/images/reference-picture';
import { signTicket, type TicketDesign } from '~/lib/images/ticket';
import { bookCharacter } from '~/lib/images/designs';
import { designByline } from '~/lib/images/byline';
import { makeView, momentPrompt, othersIn, challengeStyles, readMake, remixPrompt, resolveStyle } from '~/lib/challenge/make';
import { MAKE_WORDING, styleLabel } from '~/lib/challenge/make-wording';
import { CHALLENGE_CLOSED_DEFAULT, challengeDefaultModel, challengeModel, closedUsableBy, DEFAULT_CHALLENGE_MODEL, reserveUsd, modelView, noticeProblem } from '~/lib/challenge/models';
import { oneCharacterProblem } from '~/lib/challenge/one-character';
import { challengeSpend, makeWith, recipeModel } from '~/lib/challenge/make-model';
import { MODEL_WORDING } from '~/lib/challenge/model-wording';
import { lookForBase } from '~/lib/challenge/looks';
import { drawSetting, settingLine, settingRecord } from '~/lib/challenge/settings';
import { whereFrom } from '~/lib/images/countries';
import { closedCapReached, generationsLeft } from '~/lib/images/limits';
import { IMAGE_WORDING } from '~/lib/images/wording';
import { nextUtcMidnight } from '~/lib/images/paid';
import { isWalletNumber } from '~/lib/images/remixes';
import { isSocialPerson } from '~/lib/people';
import { freeFor } from '~/lib/social/free';
import { baseFrontOf, defaultLook, sourceOf } from '~/lib/challenge/pictures';
import { phase } from '~/lib/challenge/rules';
import { CHARACTER_REMIX } from '~/lib/character-remix';
import { challengeVisibleTo } from '~/lib/challenge/visibility';
import { callNameOf } from '~/lib/challenge/names';
import { letteringWords } from '~/lib/challenge/make';
import { closingLine, LETTERING_WORDING, parseQuotes } from '~/lib/images/lettering';
import { letteringPolicy, letteringReady, readBack, sourcesOf } from '~/lib/images/readback';

/**
 * The remix screen's API (branch challenge-moments, 2026-11-05; docs/proposals/challenge-moments.md §1.3 S2).
 *
 * GET ?from=<version>: the screen's data (the picture tapped, the styles, the models, its words, and the fifteen moments
 * only while CHALLENGE.moments is on), for whoever may see the challenge (everyone once CHALLENGE.public is on, admins
 * before); 404 otherwise, and after entries close (P9g).
 *
 * POST { from, words, style, model } (and `moment` while the moments are on): one draft picture through the site's own image pipeline, exactly as "Make an image"
 * makes one: signed in, consent, the Generate gate (the site's check), the daily count and spend caps, the prompt
 * check (on the whole prompt, so the style's words, a person's own included, are checked with the change words), the
 * host's safety checker. The model must be one of challengeModels() (src/lib/challenge/models.ts); today the edit
 * model, with the tapped picture as reference image 1. With the moments off (owner, 2026-11-08) the prompt is
 * remixPrompt (the words, reference image 1, the style's text and KEEP_LINE, the no-lettering line) and the picture is
 * attached to no passage (owner, 2026-11-10: challenge pictures are never attached to a passage or moment; until then
 * the character's first passage); with them on, momentPrompt with the other characters' current default looks after it,
 * and still no passage and no moment in the record. Nothing about the draft
 * is kept here: the picture and its signed record go back to the device, and Publish (/api/images/publish) writes it.
 *
 * Models (branch challenge-models, owner, 2026-11-08): GET sends the Model row (src/lib/challenge/models.ts modelView),
 * the open default first, and for a wallet account the line saying why closed models aren't offered; POST's `model`
 * must be one of them, and anything not offered to this visitor is refused (a closed model only where its maker
 * serves: the country is read from Vercel's header for this request and never kept). A closed model also needs
 * `notice: { version, adult: true }`: its maker's notice shown and the 18+ box ticked on the device. Every model but
 * the open default gets the tapped picture as its single reference image. The recipe records the model's id,
 * endpoint, host and cost; a closed picture counts as CLOSED_IMAGES.countsAs of the day's free pictures.
 *
 * Owner, 2026-11-09: GET also sends `defaultModel`, the model the row starts on (GPT Image 2.5 Sunburst for someone who
 * can use it, until entries close: P3's one exception; FLUX otherwise). POST refuses change words naming another
 * challenge character first (one character per picture), and a FLUX picture fal's checker blocks answers the owner's
 * words and uses none of today's pictures.
 */
const no = (error: string, status: number, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });
const hidden = () => NextResponse.json({ error: 'Not found' }, { status: 404 });

/**
 * The remix screen works until entries close, as before (it was principle 9's challenge exception, spoilerExceptionOn,
 * retired by the owner on 2026-11-17), and after them as "Remix a character" (owner, 2026-12-04: reopened as a standing
 * tool under References, with the same limits and checks; src/lib/character-remix.ts), while its switch is on.
 */
const makingOpen = (now: Date = new Date()) => phase(now) !== 'closed' || CHARACTER_REMIX.open;

export async function GET(request: Request) {
  const fid = await getFid(request);
  // Who is asking, for the Model row only: a wallet account sees why closed models aren't offered to it.
  const person = fid ?? (await getPerson(request).catch(() => null));
  if (!challengeVisibleTo(fid) || !makingOpen()) return hidden();
  const sql = db();
  const from = new URL(request.url).searchParams.get('from') ?? '';
  const src = sql ? await sourceOf(sql, from).catch(() => null) : null;
  if (!src) return hidden();
  // The country decides the Model row for this answer only; it isn't kept, logged or sent on.
  const where = whereFrom(request.headers);
  const wallet = person !== null && isWalletNumber(person);
  const row = modelView(where, { wallet });
  // Today's free pictures left, so the screen can say when a closed pick (3 of them) won't fit; null signed out or for a wallet.
  const picturesLeft = sql && person !== null && !isWalletNumber(person) ? await generationsLeft(sql, person).catch(() => null) : null;
  // A 0 that isn't the day's pictures used up (owner, 2026-11-16): a Lens or Bluesky account without the free count
  // (freeFor: link-needed, lens-not-open, …). Its own line (FREE_WORDING), not "More pictures at …": waiting won't help.
  // `lookUp: false`: never asks Lens or Bluesky here; no decision yet gives null.
  const free = sql && person !== null && isSocialPerson(person) ? await freeFor(sql, person, { lookUp: false }).catch(() => null) : null;
  const notFree = free && free.free === false ? free.error : null;
  // The model the row starts on: GPT Image 2.5 Sunburst for someone who can use it, until entries close (P3's one
  // exception, owner 2026-11-09; models.ts challengeDefaultModel); FLUX for everyone else and after the close.
  // When one more closed picture would pass today's closed caps: start on FLUX and say so under the Model row (owner,
  // 2026-11-09: never start on a model that will refuse). The line's {reset} is written by the browser.
  const closedOffered = row.models.some((m) => !m.open);
  const gpt = challengeModel(CHALLENGE_CLOSED_DEFAULT, where);
  const capReached = sql && closedOffered && gpt ? await closedCapReached(sql, reserveUsd(gpt, IMAGES.size)).catch(() => false) : false;
  const defaultModel = challengeDefaultModel({ where, signedIn: person !== null, wallet, picturesLeft, now: new Date(), closedCapReached: capReached });
  const capLine = capReached ? { text: IMAGE_WORDING.designs.models.closedSpend, resetAt: nextUtcMidnight() } : null;
  return NextResponse.json({ ...makeView(src, { styles: sql ? await challengeStyles(sql) : [], models: row.models }), modelsNote: row.note, picturesLeft, defaultModel: row.models.some((m) => m.id === defaultModel) ? defaultModel : DEFAULT_CHALLENGE_MODEL, capLine, notFree }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: Request) {
  const fid = await getPerson(request);
  if (fid === null) return NextResponse.json({ error: 'Sign in to make it' }, { status: 401 });
  if (!challengeVisibleTo(fid) || !makingOpen()) return hidden();
  if (!IMAGES.enabled) return no('Making images is switched off for now', 503);
  const sql = db();
  if (!sql || !process.env.FAL_KEY || !process.env.IMAGES_TICKET_SECRET) return no('Making images is not set up on this deployment', 503);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return no('Bad request', 400);
  }
  const r = readMake(body);
  if (!r.ok) return no(r.error, 400);
  const src = await sourceOf(sql, r.from);
  if (!src) return no(MAKE_WORDING.noSource, 400);
  // One character per picture for now (owner, 2026-11-09): change words naming another challenge character are refused
  // here, before any model or check runs, so the attempt uses none of today's pictures. Only the change box is read.
  const second = oneCharacterProblem(r.words, src.character);
  if (second) return no(second, 400, { reason: 'character' });
  // The model, before anything is counted: one offered to this visitor (the country, for this request only), with
  // its maker's notice and the 18+ box answered on the device for a closed one; never a wallet account's prepaid path.
  const where = whereFrom(request.headers);
  const chosen = challengeModel(r.model, where);
  if (!chosen) return no(MAKE_WORDING.noModel, 400, { reason: 'model' });
  if (!chosen.open && isWalletNumber(fid)) return no(MODEL_WORDING.walletOnly, 403, { reason: 'model' });
  // Lettering (part C; owner, 2026-11-22): only words in double quotation marks are drawn, up to the cap, and only by a
  // closed model. Quoted words with the open model are refused here, before anything is counted or spent, naming the
  // closed models offered to this visitor (or only the line, when none is).
  const quoted = parseQuotes(r.words);
  if (!quoted.ok) return no(quoted.error, 400, { reason: 'lettering' });
  const phrases = quoted.phrases;
  if (phrases.length && chosen.open) return no(letteringWords(modelView(where, { wallet: isWalletNumber(fid) }).models).openRefused, 400, { reason: 'lettering-open' });
  const notice = noticeProblem(chosen, (body as { notice?: unknown }).notice);
  if (notice) return no(notice === 'adult' ? MODEL_WORDING.adultFirst : MODEL_WORDING.noticeFirst, 403, { reason: notice });
  if (!(await hasConsented(fid))) return no('Agree to how your words are published first', 403, { reason: 'consent' });
  // The read-back's costs need 0047_challenge_lettering.sql (image_costs kind 'readback'); until then, no lettered picture.
  if (phrases.length && !(await letteringReady(sql))) return no(LETTERING_WORDING.notReady, 503, { reason: 'lettering-not-ready' });
  const gate = await mayGenerate(sql, fid);
  if (!gate.ok) return no(gate.error, gate.status, { reason: gate.reason });

  const callName = (slug: string) => callNameOf(bookCharacter(slug)?.name ?? slug);
  const name = callName(src.character);
  const moment = r.moment;
  // The Style row (moments off): a listed style, Random's draw from the published styles, or the person's own words.
  const style = moment ? null : resolveStyle(r.style, await challengeStyles(sql));
  if (!moment && !style) return no(MAKE_WORDING.noStyle, 400);
  // With the moments on: the other challenge characters in the moment, each by their current default look.
  // Only the open default takes the others' looks; every other model gets the tapped picture alone.
  const others = moment && chosen.id === DEFAULT_CHALLENGE_MODEL ? (await Promise.all(othersIn(moment, src.character).map(async (slug) => ({ slug, look: await defaultLook(sql, slug) })))).filter((o): o is { slug: string; look: NonNullable<typeof o.look> } => o.look !== null) : [];
  // A closed model (GPT, Gemini; never FLUX): one of the five settings, drawn evenly here, at make time (owner, 2026-11-09).
  const setting = !moment && !chosen.open ? drawSetting() : null;
  // The last line: the no-text line, or, for quoted words, the lettering line in its place (never both).
  const closing = closingLine(phrases, IMAGES.suffix);
  const prompt = moment ? momentPrompt({ words: r.words, name, scene: moment.scene, others: others.map((o) => callName(o.slug)), closing }) : remixPrompt({ words: r.words, name, look: lookForBase(src.character, await baseFrontOf(sql, src)), style: style!.text, ...(setting ? { setting: settingLine(setting) } : {}), closing });
  const looks = [src, ...others.map((o) => o.look)];
  const pictures: { bytes: Buffer; contentType: string; width: number; height: number }[] = [];
  for (const l of looks) {
    const bytes = await referencePicture(l.url, l.sha256);
    if (!bytes) return no('The picture could not be read. Try again in a moment.', 503);
    pictures.push({ bytes, contentType: 'image/jpeg', width: l.width, height: l.height });
  }

  // Counted from here, whatever happens next (blocked attempts count), as every picture is.
  // The prompt check reads the whole prompt: the change words and the style's words (a person's own style too, even
  // with no other words), so a named artist, studio, film or real person in either is refused before anything is made.
  // A lettered picture reserves its read-back too, and is padded, not cropped, so the read-back reads the file as published.
  const lettered = phrases.length > 0;
  const spend = challengeSpend(chosen, pictures, lettered);
  const paid = await paidPicture(sql, fid, request, {
    checkText: prompt,
    // The whole prompt (words, the style's text, the keep line) is long. Every check's budget is 2,000 since 2026-11-22
    // (PROMPT_CHECK_MAX_TOKENS; 1,200 here before). At 400 the style test of 2026-11-08 had 62 of 90 prompts answered "unclear".
    guardMaxTokens: IMAGES.designs.guardMaxTokens,
    spend,
    make: () => makeWith(chosen, prompt, pictures, request, spend.reserveUsd, lettered ? 'pad' : 'crop'),
    // Quoted words: the prompt check reads them against the lettering policy, and the picture is read back, blind, by its
    // maker; a mismatch keeps nothing (option a) and its cost counts against the closed cap.
    ...(lettered
      ? {
          guardPolicy: letteringPolicy(phrases),
          after: (m) => readBack({ ...m, sha256: createHash('sha256').update(m.bytes).digest('hex') }, chosen.maker, sourcesOf(phrases, fid), request),
        }
      : {}),
    // A FLUX picture fal's safety checker blocks (owner, 2026-11-09): its own words, the closed-model clause only for
    // someone who can use one here, and it uses none of today's pictures (its spend still counts against the caps).
    // fal's checker stays on. A closed model's refusal, and the prompt check's, count as before.
    ...(chosen.id === DEFAULT_CHALLENGE_MODEL ? { blocked: { error: MODEL_WORDING.openBlocked(closedUsableBy(where, isWalletNumber(fid))), giveBack: true } } : {}),
    // A closed model's maker (OpenAI, Google): a refusal by its own check names it (owner, 2026-11-18; wording reread by the owner 2026-11-22).
    ...(chosen.open ? {} : { maker: chosen.maker }),
  });
  if (!paid.ok) return no(paid.error, paid.status, paid.extra);
  const made = paid.made;
  const sha256 = createHash('sha256').update(made.bytes).digest('hex');
  // Started from a base sheet: published as a 'uses' link (through `designs`, with no text added). The others' looks
  // are 'uses' links too, so the recipe credits every picture sent.
  const asDesign = (l: (typeof looks)[number] & { kind: 'sheet' }): TicketDesign => ({ versionId: l.versionId, kind: 'character', entity: bookCharacter(l.character)?.name ?? l.character, title: l.title, by: designByline(l.by, l.byFid), versionNo: l.versionNo, text: '', assist: null });
  const designs: TicketDesign[] = looks.filter((l): l is (typeof looks)[number] & { kind: 'sheet' } => l.kind === 'sheet').map(asDesign);
  // A published style (picked, or Random's draw): a 'uses' link too, with the exact text added and who drafted it.
  const sd = style?.design;
  if (sd) designs.push({ versionId: sd.versionId, kind: 'style', entity: sd.entity, title: sd.title, by: designByline(sd.byName, sd.byFid), versionNo: sd.versionNo, text: sd.text, assist: sd.assist ?? null });
  // No passage and no moment, ever (owner, 2026-11-10: "challenge pictures must never be attached to a passage or
  // moment"); nothing is carried over from the picture it starts from either.
  const ticket = signTicket({
    v: 1, fid, chapter: null, start: null, end: null, userPrompt: r.words, style: null, prompt,
    model: recipeModel(chosen).id, endpoint: recipeModel(chosen).endpoint, host: recipeModel(chosen).host, settings: made.settings,
    seed: made.seed, requestId: made.requestId, sha256, width: IMAGES.size.width, height: IMAGES.size.height,
    costUsd: made.costUsd, guard: { model: IMAGES.guardModel, verdict: 'ok' }, at: new Date().toISOString(),
    ...(designs.length ? { designs } : {}),
    references: looks.map((l) => ({ url: l.url, sha256: l.sha256 })),
    sheets: { characters: [src.character, ...others.map((o) => o.slug)], place: null, added: [] },
    challenge: {
      character: src.character, from: src.versionId, fromKind: src.kind, model: chosen.id,
      ...(style ? { style: { choice: style.choice, id: style.id, elementId: style.design?.elementId ?? null, label: style.label, text: style.text } } : {}),
      ...(setting ? { setting: settingRecord(setting) } : {}),
    },
    // The lettering record (its phrases, book or own, the line, the pad, the read-back's "match"): published with it.
    ...(paid.lettering ? { lettering: paid.lettering } : {}),
  });
  return NextResponse.json(
    { ticket, image: `data:${made.contentType};base64,${made.bytes.toString('base64')}`, sha256, prompt, left: paid.left, style: style ? (style.choice === 'random' ? MAKE_WORDING.randomDrew(styleLabel(style.label ?? '')) : style.label === null ? null : styleLabel(style.label)) : null, setting: setting ? settingRecord(setting) : null, lettering: paid.lettering ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
