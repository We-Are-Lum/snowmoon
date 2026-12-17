import Link from 'next/link';
import { HomeMakeImageRow } from '~/components/make-image-link';
import { chapterDateline, chapterNumbers, loadChapter } from '~/lib/book';
import { blockFacts } from '~/lib/reading';
import { db } from '~/lib/db';
import { introShown } from '~/lib/seeded-shown';
import { HOME_MOMENTS, HOME_TEXT as H } from '~/lib/home';
import { IntroOnce } from '~/components/first-visit';
import { HomeSky } from '~/components/home-sky';
import { HomeStart } from '~/components/home-start';
import { HomeMomentCard } from '~/components/home-moment';
import { HomeMinpentai } from '~/components/home-minpentai';
import { SceneCard } from '~/components/scene-card';
import { listMade } from '~/lib/made';
import { MADE_WORDS as MW } from '~/lib/made-words';
import { MadeList } from '~/components/made-list';
import { openNow } from '~/lib/now-open';
import { HomeNowOpen } from '~/components/home-now-open';
import '../styles/home.css';

// Rendered per request, like /images: "Just made" is the newest images now. (With ISR, revalidate = 60,
// a stale home's prefetch from other pages never finished in Chrome, so pages linking home never went idle.)
export const dynamic = 'force-dynamic';

/**
 * Home, from Claude Design's HomeWindow (docs/design/home/HomeWindow.dc.html; the site's own top bar,
 * menu and rail stand in for Design's header and menu). The dark hero says, on the first screen, that
 * this is an independent adaptation, not affiliated with the author (principle 7; the
 * owner's ruling moved Design's footer line here, 2026-10-10). Then a moment from the book, the
 * newest readers' images, Minpentai playing itself, everything you can do here, and every chapter.
 */
export default async function Home() {
  const intro = await introShown();
  const chapters = chapterNumbers().map((n) => {
    const ch = loadChapter(n)!;
    return { n, dateline: chapterDateline(ch), setting: blockFacts(ch.blocks).find((f) => f.setting)?.setting ?? null };
  });
  const sql = db();
  // "Just made" (the audit's redesign, Nate 2026-12-17): every kind of public work, newest first, each labelled with its
  // kind and opening its own page; "Everything made →" goes to /made. At most 2 s: the home page never waits on the
  // database (one connection per server instance is shared by every request); past that, "Nothing to show right now."
  const made = sql ? await Promise.race([listMade(sql, { limit: 6 }), new Promise<null>((r) => setTimeout(() => r(null), 2000))]).catch(() => null) : null;
  const feedCard = (
    <section className="home-card home-feed home-made" aria-labelledby="home-feed-head" data-slot="just-made">
      <div className="home-card-head">
        <h2 id="home-feed-head">
          <span className="home-dot" aria-hidden="true" />
          {MW.justMade} <span className="as-draft ic-draftline">{MW.draft}</span>
        </h2>
      </div>
      {made === null ? (
        <p className="home-feed-empty">{H.feed.unavailable}</p>
      ) : made.items.length ? (
        <MadeList items={made.items} rows label={MW.justMade} />
      ) : (
        <p className="home-feed-empty">{H.feed.empty}</p>
      )}
      <Link href="/made" className="home-more" data-slot="everything-made">
        {MW.everything}
      </Link>
    </section>
  );
  // "Now open" (the audit's redesign): whatever is open now, by date; nothing open, no card.
  const open = openNow();

  // Model-drafted wording (Claude Design, adapted by the coding agent): the descriptions below.
  const book = [
    { href: '/chapter/1', name: 'Read', what: 'The book, with readers’ images beside it', meta: 'Ch 1 →' },
    { href: '/chapter/1?view=listen', name: 'Listen', what: 'The narrated chapters, and the podcast', meta: '→' },
    { href: '/glossary', name: 'Glossary', what: 'The book’s invented words', meta: '→' },
  ];
  // The same order as the menu (owner, 2026-10-29): Adaptations, References, Minpentai, the Assistant.
  const more = [
    // The audit's redesign (Nate, 2026-12-17): the closed remix challenge's row gives way to "Everything made" and
    // "Challenges" (what's open now, and past ones). DRAFT wording.
    { href: '/made', name: MW.title, what: 'Storyboards, takes, pictures, remixes and scenes, newest first', meta: '→', draft: true },
    { href: '/challenges', name: 'Challenges', what: 'What’s open now, and past ones', meta: '→', draft: true },
    // Model-drafted (coding agent, 2026-10-18), for the owner.
    { href: '/adaptations', name: 'Adaptations', what: 'Scenes made from the book: watch them, and remix a shot', meta: 'Watch · remix →' },
    { href: '/references', name: 'References', what: 'Images readers made for passages, each with how it was made', meta: '→' },
    { href: '/minpentai?mode=learn', name: 'Minpentai', what: 'The game from the book', meta: 'Learn · play →' },
    { href: '/assistant', name: 'Assistant', what: 'Ask about the book, privately', meta: '→' },
  ];
  const row = (r: (typeof book)[number] & { draft?: boolean }) => (
    <li key={r.name}>
      <Link href={r.href}>
        <span className="home-do-text">
          <span className="home-do-name">{r.name}</span>
          <span className="home-do-what">{r.what}</span>
          {r.draft && <span className="as-draft ic-draftline">{MW.draft}</span>}
        </span>
        <span className="home-do-meta">{r.meta}</span>
      </Link>
    </li>
  );

  return (
    <div className="home">
      {/* First visit only, home page only (config/intro.json). */}
      <IntroOnce intro={intro} />
      <section className="home-hero" aria-labelledby="home-title">
        <HomeSky />
        <div className="home-hero-inner">
          <div className="home-hero-text">
            <p className="home-kicker">{H.kicker}</p>
            <h1 id="home-title" className="home-title">
              {H.title}
            </h1>
            <ul className="home-lines">
              {H.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <HomeStart intro={intro} />
            {/* Principle 7: on the first screen. The owner-approved line from config/intro.json. */}
            <p className="home-disclaimer">
              {intro.disclaimer}
              {' · '}
              <Link href="/about">{H.about}</Link>
            </p>
          </div>
        </div>
      </section>

      <div className="home-body">
        <div className="home-cards">
          <HomeNowOpen open={open} />
          {feedCard}
          <SceneCard />
          <HomeMomentCard moments={HOME_MOMENTS} />
          <HomeMinpentai />
        </div>

        <section className="home-do" aria-labelledby="home-do-head">
          <h2 id="home-do-head" className="home-section-head">
            {H.everything}
          </h2>
          <div className="home-do-cols">
            <div>
              <p className="home-do-group">Book</p>
              <ul className="home-do-list home-do-sub">{book.map(row)}</ul>
            </div>
            <ul className="home-do-list">
              {more.map(row)}
              <HomeMakeImageRow />
            </ul>
          </div>
        </section>

        <section className="home-chapters" aria-labelledby="home-chapters-head">
          <h2 id="home-chapters-head" className="home-section-head">
            {H.chapters}
          </h2>
          <ol className="chapter-list">
            {chapters.map(({ n, dateline, setting }) => (
              <li key={n} data-setting={setting ?? undefined}>
                <Link href={`/chapter/${n}`}>
                  <span className="ch-num">Chapter {n}</span>
                  <span className="ch-dateline">{dateline}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <p className="home-foot">
          {H.footer} <Link href="/about">About this edition, its licence and sources</Link>
        </p>
      </div>
    </div>
  );
}
