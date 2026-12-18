import { NextResponse } from 'next/server';
import { getPerson } from '~/lib/auth';
import { isMember } from '~/lib/groups/access';
import { parsePassage, passageHref, passageQuote } from '~/lib/groups/cards';
import { json, notFound } from '~/lib/groups/http';

/** A passage's words, from the book's committed text, for the card form to show before it is saved (?cite=c4-b113). */
export async function GET(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const { group } = await params;
  const person = await getPerson(request);
  if (person === null) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  if (!isMember(group, person)) return notFound();
  const p = parsePassage(new URL(request.url).searchParams.get('cite') ?? '');
  if (typeof p === 'string') return json({ error: p }, 400);
  return json({ cite: p.cite, href: passageHref(p.cite), blocks: passageQuote(p.cite) });
}
