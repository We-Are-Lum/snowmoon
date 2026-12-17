import Link from 'next/link';
import type { MadeItem } from '~/lib/made';
import { MADE_WORDS as W } from '~/lib/made-words';
import { AiLabel } from './recipe-sheet';
import '~/styles/made.css';

/**
 * Everything made, as tiles (the audit's redesign, Nate 2026-12-17): each with its picture and AI label, its kind, title,
 * maker and date, opening its own page (where its recipe is). `rows` is the home page's compact list. No hooks, so it
 * draws on the server.
 */
export function MadeList({ items, rows = false, label }: { items: MadeItem[]; rows?: boolean; label: string }) {
  return (
    <ul className={rows ? 'made-rows' : 'made-grid'} aria-label={label} data-slot="made-list">
      {items.map((m) => (
        <li key={`${m.kind}-${m.id}`} className="made-item" data-kind={m.kind}>
          <Link href={m.href} className="made-pic" prefetch={false}>
            {m.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.picture} alt={m.alt} width={rows ? 64 : 480} height={rows ? 64 : 270} loading="lazy" />
            ) : (
              <span className="made-empty" aria-hidden="true" />
            )}
          </Link>
          <div className="made-body">
            <span className="made-kind">{W.kind[m.kind]}</span>
            <Link href={m.href} className="made-title" prefetch={false}>
              {m.title}
            </Link>
            <span className="made-meta">
              {W.by(m.by)} · <time dateTime={m.at}>{m.at.slice(0, 10)}</time>
            </span>
            <p className="block-caption made-caption">
              <AiLabel kind="image" text={m.label} view={m.view} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
