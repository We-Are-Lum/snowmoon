import { createHash, randomUUID } from 'node:crypto';
import { challengeRecord, publishAnchor } from '~/lib/images/anchor';
import { socialByline } from '~/lib/social/byline';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getPerson, getWallet } from '~/lib/auth';
import { db } from '~/lib/db';
import { IMAGES, WORK_ID } from '~/lib/config';
import { isClosed } from '~/lib/images/recipe-lines';
import { hasConsented } from '~/lib/consent';
import { publishesLeft, publishesPerDayFor } from '~/lib/images/limits';
import { putPublic, storageReady } from '~/lib/images/store';
import { readTicket, recipeAssist } from '~/lib/images/ticket';
import { bylineName } from '~/lib/names';
import { shortAddress } from '~/lib/wallet/session';
import { recordEligibility } from '~/lib/challenge/record';
import { readBackstory } from '~/lib/challenge/backstory';
import { checkBackstory } from '~/lib/challenge/backstories';
import { bodyItems } from '~/lib/images/lettering';

/**
 * Publish a draft (section 5): the device sends back the image and its signed record. The
 * record must be the server's own and the signer's; the bytes must be the ones it describes;
 * the same image can't be published twice. Then, in one transaction: the recipe (the exact
 * prompt sent), the image element under the person's FID, its version with the public file,
 * the passage it belongs to, and any 'uses' or 'remixed_from' links (for style guides and
 * character sheets later; they must point at published work).
 */
const no = (error: string, status: number) => NextResponse.json({ error }, { status });
const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s);

export async function POST(request: Request) {
  // A Farcaster FID, or minus a wallet account's number (owner, 2026-10-13).
  const fid = await getPerson(request);
  if (fid === null) return NextResponse.json({ error: 'Sign in to publish' }, { status: 401 });
  if (!IMAGES.enabled) return no('Publishing images is switched off for now', 503);
  const sql = db();
  if (!sql || !process.env.IMAGES_TICKET_SECRET || !storageReady()) return no('Publishing images is not set up on this deployment', 503);
  let body: { ticket?: unknown; image?: unknown; uses?: unknown; remixedFrom?: unknown; nameProof?: unknown; backstory?: unknown };
  try {
    body = await request.json();
  } catch {
    return no('Bad request', 400);
  }
  const t = typeof body.ticket === 'string' ? readTicket(body.ticket) : null;
  if (!t) return no('This draft has expired or was not made here. Generate it again.', 400);
  if (t.fid !== fid) return no('Only the person who made this draft can publish it', 403);
  const m = typeof body.image === 'string' ? body.image.match(/^data:(image\/jpeg);base64,(.+)$/) : null;
  if (!m) return no('Bad image', 400);
  const bytes = Buffer.from(m[2], 'base64');
  if (createHash('sha256').update(bytes).digest('hex') !== t.sha256) return no('The image is not the one this draft describes', 400);
  // A lettered draft: its read-back read this very file and matched (it is signed; checked again here, as P8j does).
  if (t.lettering && (t.lettering.readback?.verdict !== 'match' || t.lettering.readback.sha256 !== t.sha256)) return no('This draft’s words weren’t read back. Make it again.', 400);
  // 'uses': the picked styles and sheets the signed record says were added (step 4), and any sent.
  const uses = [...new Set([...(t.designs ?? []).map((d) => d.versionId), ...(Array.isArray(body.uses) ? body.uses.filter(isId) : [])])].slice(0, 8);
  // A remix challenge picture (branch challenge-moments): what it was remixed from is the signed record's, not the body's.
  const remixedFrom = t.challenge ? (t.challenge.fromKind === 'picture' ? [t.challenge.from] : []) : Array.isArray(body.remixedFrom) ? body.remixedFrom.filter(isId).slice(0, 4) : [];
  if (!(await hasConsented(fid))) return no('Agree to how your words are published first', 403);
  // A challenge picture's optional backstory (owner, 2026-11-09): the maker's typed words, checked like a prompt (the
  // same guard, PROMPT_CHECK_MAX_TOKENS: 2,000 tokens since 2026-11-22). A refusal publishes nothing: the maker edits it, or publishes without it.
  const bs = t.challenge ? readBackstory(body.backstory) : { ok: true as const, backstory: null };
  if (!bs.ok) return NextResponse.json({ error: bs.error, reason: 'backstory' }, { status: 400 });
  if (bs.backstory) {
    const c = await checkBackstory(sql, request, bs.backstory.text);
    if (!c.ok) return NextResponse.json({ error: c.error, reason: 'backstory' }, { status: c.status });
  }
  if ((await publishesLeft(sql, fid)) <= 0) return no(`You can publish ${publishesPerDayFor(fid)} images a day. More tomorrow (00:00 UTC).`, 429);
  const [dup] = await sql`select 1 from studio.element_versions where asset_sha256 = ${t.sha256} limit 1`;
  if (dup) return no('This image is already published', 409);
  // Links must point at published work: 'uses' at design versions, 'remixed_from' at images.
  if (uses.length || remixedFrom.length) {
    const ok = await sql`select v.id, e.element_type from studio.element_versions v join studio.elements e on e.id = v.element_id
      where e.status = 'published' and v.id in ${sql([...uses, ...remixedFrom])}`;
    const type = new Map(ok.map((r) => [String(r.id), String(r.element_type)]));
    if (uses.some((u) => type.get(u) !== 'design') || remixedFrom.some((u) => type.get(u) !== 'image')) return no('A linked work is not published', 400);
  }

  // The byline (decision 12): the relay's name signed at website sign-in, else Farcaster's public API.
  // A wallet account's byline is its address, shortened (owner, 2026-10-13).
  const wallet = fid < 0 ? await getWallet(request) : null;
  const by = wallet ? { name: shortAddress(wallet.address), source: 'wallet' as const } : ((await socialByline(request, fid)) ?? (await bylineName(fid, body.nameProof)));
  // The passage: every reader's image has one, a remix challenge picture never (owner, 2026-11-10).
  const anchor = publishAnchor(t);
  if (!t.challenge && !anchor) return no('This draft has no passage. Generate it again.', 400);
  const url = await putPublic(t.sha256, bytes, 'image/jpeg');
  const recipeId = randomUUID(), elementId = randomUUID(), versionId = randomUUID();
  await sql.begin(async (tx) => {
    await tx`insert into studio.recipes ${tx({
      id: recipeId,
      source: 'in_app',
      provider: t.host,
      model: t.model,
      model_version: t.endpoint,
      prompt: t.prompt,
      params: tx.json({
        user_prompt: t.userPrompt,
        style: t.style,
        endpoint: t.endpoint,
        settings: t.settings,
        request_id: t.requestId,
        made_at: t.at,
        // A remix challenge picture has no passage (owner, 2026-11-10): no anchor, whatever its ticket says.
        ...(anchor ? { anchor } : {}),
        output_sha256: t.sha256,
        size: { width: t.width, height: t.height },
        // A closed model's picture (branch challenge-models): no host safety checker ran; its maker's own filters aren't recorded.
        checks: { prompt: t.guard, host_safety_checker: isClosed(t.model) ? null : 'passed' },
        by_name: by.name,
        by_name_source: by.source,
        // Step 4: the picked styles and sheets added, each with the exact text added, and any reference pictures.
        ...(t.designs?.length ? { designs: t.designs } : {}),
        ...(t.references?.length ? { references: t.references } : {}),
        // Sheets as text (2026-10-10): who is in the image and where, and the shorthand text added.
        ...(t.sheets ? { sheets: t.sheets } : {}),
        // A remix challenge picture: the character remixed, the moment and its scene line, and what it started from.
        // (never a moment or its scene: owner, 2026-11-10)
        ...(t.challenge ? { challenge: challengeRecord(t.challenge) } : {}),
        // Words a closed model drew (lettering, part C): the whole record, the read-back's verdict included (P8j).
        ...(t.lettering ? { lettering: t.lettering } : {}),
      } as never),
      seed: t.seed,
      // The style text was drafted by the coding agent (content/snowmoon/designs/styles), so it says so.
      // A picked design whose text a model drafted (the project's starting style, published as a design) says so too.
      // The project's shorthand for characters and places (their descriptors) was drafted by the coding agent too.
      assist: (() => { const a = recipeAssist(t); return a ? tx.json(a as never) : null; })(),
      cost_usd: Number(t.costUsd.toFixed(4)),
      created_by_fid: fid,
    })}`;
    await tx`insert into studio.elements ${tx({ id: elementId, work_id: WORK_ID, element_type: 'image', created_by_fid: fid })}`;
    await tx`insert into studio.element_versions ${tx({ id: versionId, element_id: elementId, version_no: 1, body: tx.json({ lettering: t.lettering ? bodyItems(t.lettering) : [], ...(bs.backstory ? { backstory: { ...bs.backstory, at: new Date().toISOString() } } : {}) } as never), asset_url: url, asset_sha256: t.sha256, recipe_id: recipeId })}`;
    if (anchor) await tx`insert into studio.anchors ${tx({ version_id: versionId, work_id: WORK_ID, chapter: anchor.chapter, start_idx: anchor.start, end_idx: anchor.end })}`;
    for (const to of uses) await tx`insert into studio.links ${tx({ from_version_id: versionId, to_version_id: to, kind: 'uses' })}`;
    for (const to of remixedFrom) await tx`insert into studio.links ${tx({ from_version_id: versionId, to_version_id: to, kind: 'remixed_from' })}`;
  });
  revalidatePath('/images');
  revalidatePath(`/image/${versionId}`);
  if (t.challenge) {
    // Whether it can count as an entry, decided once, now (stored; never on page view). Only while pictures are the
    // entries (CHALLENGE.pictureEntries); otherwise it is 'not-a-candidate' and nothing is asked or kept.
    await recordEligibility(sql, versionId, fid);
    revalidatePath('/challenge');
    return NextResponse.json({ versionId, url, page: `/challenge/p/${versionId}` });
  }
  return NextResponse.json({ versionId, url, page: `/image/${versionId}` });
}
