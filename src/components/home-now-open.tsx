import Link from 'next/link';
import type { OpenNow } from '~/lib/now-open';
import { MADE_WORDS as W } from '~/lib/made-words';
import { AiLabel } from './recipe-sheet';
import '~/styles/made.css';

/** "Now open" on the home page (the audit's redesign, Nate 2026-12-17): one card per open thing; none open, nothing. */
export function HomeNowOpen({ open }: { open: OpenNow[] }) {
  if (!open.length) return null;
  return (
    <section className="home-card home-open" aria-labelledby="home-open-head" data-slot="now-open">
      <div className="home-card-head">
        <h2 id="home-open-head">
          {W.nowOpen} <span className="as-draft ic-draftline">{W.draft}</span>
        </h2>
      </div>
      {open.map((o) => (
        <div key={o.key} data-open={o.key}>
          <Link href={o.actions[0].href} className="home-open-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={o.picture.src} alt={o.picture.alt} width={o.picture.width} height={o.picture.height} />
          </Link>
          <p className="block-caption home-feed-caption">
            <AiLabel kind="image" text={o.picture.label} view={o.picture.view} />
          </p>
          <h3 className="home-open-title">{o.title}</h3>
          <p className="home-open-line">{o.line}</p>
          <p className="home-open-when">{o.when}</p>
          <div className="home-actions">
            {o.actions.map((a) => (
              <Link key={a.href} href={a.href} className={`home-btn ${a.solid ? 'home-btn-solid' : 'home-btn-line'}`}>
                {a.text}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
