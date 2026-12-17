import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '~/lib/db';
import { listMade } from '~/lib/made';
import { MADE_KINDS, MADE_WORDS as W, type MadeKind } from '~/lib/made-words';
import { MadeList } from '~/components/made-list';

/**
 * "Everything made", /made (the audit's redesign, Nate 2026-12-17): everything people made here that is already public on
 * its own page, newest first, with a filter by kind (links, so it works without JavaScript and each filter has its own
 * address). Only time orders it (P5); no counts. "Show older" goes on from the last one shown. DRAFT wording.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: W.title, description: W.lead };

const kindOf = (k: string | undefined): MadeKind | null => (MADE_KINDS as string[]).includes(k ?? '') ? (k as MadeKind) : null;
const hrefFor = (kind: MadeKind | null, before?: string) => {
  const q = new URLSearchParams();
  if (kind) q.set('kind', kind);
  if (before) q.set('before', before);
  const s = q.toString();
  return s ? `/made?${s}` : '/made';
};

export default async function MadePage({ searchParams }: { searchParams: Promise<{ kind?: string; before?: string }> }) {
  const q = await searchParams;
  const kind = kindOf(q.kind);
  const { items, more } = await listMade(db(), { kind, before: q.before ?? null, limit: 24 });
  const last = items[items.length - 1];
  return (
    <div className="page prose made-page" data-page="made">
      <h1>{W.title}</h1>
      <p className="made-lead">
        {W.lead} <span className="as-draft ic-draftline">{W.draft}</span>
      </p>
      <nav className="made-filter" aria-label={W.filterLabel}>
        <Link href={hrefFor(null)} className="made-chip" aria-current={kind === null ? 'page' : undefined} data-kind="all">
          {W.all}
        </Link>
        {MADE_KINDS.map((k) => (
          <Link key={k} href={hrefFor(k)} className="made-chip" aria-current={kind === k ? 'page' : undefined} data-kind={k}>
            {W.kinds[k]}
          </Link>
        ))}
      </nav>
      <p className="made-order">{W.newest}</p>
      {items.length ? <MadeList items={items} label={kind ? W.kinds[kind] : W.title} /> : <p className="made-none">{kind ? W.noneOf(W.kinds[kind]) : W.none}</p>}
      {more && last && (
        <p className="made-more">
          <Link href={hrefFor(kind, last.at)} data-slot="made-more">
            {W.more}
          </Link>
        </p>
      )}
    </div>
  );
}
