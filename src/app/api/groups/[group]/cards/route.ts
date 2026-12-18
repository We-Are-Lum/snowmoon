import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { addCard, cardOf, type Target } from '~/lib/groups/cards';
import { body, failed, groupDb, idParam, json, noDb, notFound } from '~/lib/groups/http';

/**
 * A Design's or a Study's written card (src/lib/groups/cards.ts): every Version, newest first, with the notes on each
 * (GET ?design=<id> or ?study=<id>); a member writes the next Version in their own words (POST). Members only; nothing
 * here is published, spends anything or changes a picture.
 */
function targetOf(design: unknown, study: unknown): Target | null {
  const d = typeof design === 'number' ? design : typeof design === 'string' ? idParam(design) : null;
  const s = typeof study === 'number' ? study : typeof study === 'string' ? idParam(study) : null;
  if ((d === null) === (s === null)) return null;
  return d !== null ? { design: d } : { study: s! };
}

export async function GET(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const q = new URL(request.url).searchParams;
  const t = targetOf(q.get('design'), q.get('study'));
  if (!t) return json({ error: 'say which card: ?design=<id> or ?study=<id>' }, 400);
  const sql = groupDb();
  if (!sql) return noDb();
  try {
    return json({ ...(await cardOf(sql, group, t)), me: person });
  } catch (e) { return failed(e); }
}

export async function POST(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const sql = groupDb();
  if (!sql) return noDb();
  const b = await body(request);
  const t = targetOf(b.design, b.study);
  if (!t) return json({ error: 'say which card: design or study' }, 400);
  const basedOn = b.basedOn === undefined || b.basedOn === null ? null : typeof b.basedOn === 'number' && Number.isInteger(b.basedOn) && b.basedOn > 0 ? b.basedOn : -1;
  if (basedOn === -1) return json({ error: 'basedOn: the card Version it starts from' }, 400);
  try {
    const v = await addCard(sql, group, t, { origin: b.origin, passages: b.passages, plausible: b.plausible, plausibleLink: b.plausibleLink, story: b.story, storyLink: b.storyLink, summary: b.summary, summaryLink: b.summaryLink },
      { person }, basedOn);
    return json({ card: v.id, n: v.n });
  } catch (e) { return failed(e); }
}
