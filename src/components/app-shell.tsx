'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { readingPlace } from '~/lib/glossary-view';
import { sdk } from '@farcaster/miniapp-sdk';
import { inMiniApp, signOut, signOutSocial, signOutWallet, useAuth, useSocialSession, useWalletAlongside, useWalletSession, type AuthState } from '~/lib/client-auth';
import { lastChapter, openedChapters } from '~/lib/chat/device';
import { CHALLENGE_PANEL_KEY, CHALLENGE_RAIL_KEY, challengePanelOpen, challengeRailOpen, isChallengePath } from '~/lib/panel';
import { COMING, navItems, type NavItem } from '~/lib/nav';
import { CHARACTER_REMIX } from '~/lib/character-remix';
import type { Intro } from '~/lib/intro';
import { Assistant } from './assistant';
import { useGroupsItem } from '~/lib/groups/menu';
import { ReplayIntro } from './first-visit';
import { ExternalLinks } from './external-links';
import { LegalLine } from './legal-line';
import { SignInChoices } from './sign-in-choices';
import { ThemeSwitch } from './theme-switch';
import { ImageZoom } from './image-zoom';
import '../app/assistant/assistant.css';

/**
 * The app's frame, from the clickable prototype (structure, spacing, type), with real controls:
 * - under 768px (phones, the Farcaster frame): a top bar "Snowmoon ? ☰", the name on the left (owner, 2026-10-14;
 *   the Farcaster host has its own close control); ? is About, ☰ opens the menu sheet;
 * - 768–1199px: the rail collapsed to its expand control, opening over the page;
 * - 1200px and up: the rail open (wordmark, collapse, the destinations, the chapters with their
 *   state, theme, account) and the assistant beside the page, closed until the person opens it (remembered on this
 *   device; the audit, Nate 2026-12-17); on Minpentai's
 *   pages it starts closed, and opening or closing it there isn't remembered; on the remix challenge's pages it starts
 *   closed unless the person opened it on a challenge page before on this device (challengePanelOpen).
 *   Under 1200px there is no panel (the assistant is its own page), so nothing changes there.
 * Tells the Farcaster host the app is ready (once).
 */
/** Full screen, desktop only (Nate, 2026-11-26), remembered on this device. Words reread by Nate as listed in #256 (2026-11-27). */
export const FOCUS_KEY = 'snowmoon.focus';
export const FOCUS_WORDS = { on: 'Full screen', off: 'Leave full screen' } as const;

export function AppShell({ chapters, adaptations, intro, children }: { chapters: number; adaptations: number; intro: Intro; children: React.ReactNode }) {
  const path = usePathname() ?? '/';
  const auth = useAuth();
  // "Working groups", last, for a member signed in on the website only (src/lib/groups/menu.ts).
  const showGroups = useGroupsItem(auth);
  const [menu, setMenu] = useState(false);
  const [railOpen, setRailOpen] = useState(false); // tablet overlay
  const [collapsed, setCollapsed] = useState(false); // desktop, remembered
  // Starts closed on a wide screen (the audit, Nate 2026-12-17); opening it is remembered on this device.
  const [panel, setPanel] = useState(false);
  // Minpentai pages start with the assistant closed (owner, 2026-10-20); opening it there lasts for this visit only.
  const [mpPanel, setMpPanel] = useState(false);
  // The remix challenge's pages start with the assistant closed (owner, 2026-11-10), unless the person opened it on a
  // challenge page before, on this device (remembered on the device only; closing it there forgets it).
  const [chPanel, setChPanel] = useState(false);
  // The rail on challenge pages (owner, 2026-11-11): collapsed unless opened there before on this device.
  const [chRail, setChRail] = useState(false);
  // Full screen (Nate, 2026-11-26), desktop only: the rail collapsed and the assistant closed, remembered on this device
  // like the closed panel (Privacy §3, "a few other settings of yours"). It doesn't touch the remembered rail and panel
  // choices, so turning it off brings both back as they were. The browser's own full screen comes with the click where it
  // is supported; Esc leaves the browser's full screen only, and the page stays as the viewer chose until they click again.
  const [focus, setFocus] = useState(false);
  const [last, setLast] = useState(1);
  const [opened, setOpened] = useState<Set<number>>(new Set());

  useEffect(() => {
    void inMiniApp().then((yes) => {
      if (yes) sdk.actions.ready().catch(() => {});
    });
    try {
      setCollapsed(localStorage.getItem('snowmoon.rail') === 'collapsed');
      setPanel(localStorage.getItem('snowmoon.panel') === 'open');
      setChPanel(challengePanelOpen(localStorage.getItem(CHALLENGE_PANEL_KEY)));
      setChRail(challengeRailOpen(localStorage.getItem(CHALLENGE_RAIL_KEY)));
      setFocus(localStorage.getItem(FOCUS_KEY) === 'on');
    } catch {
      /* defaults */
    }
  }, []);
  useEffect(() => {
    setLast(lastChapter());
    setOpened(openedChapters());
    setMenu(false);
    setRailOpen(false);
  }, [path]);

  // Tablet: the rail opens over the page as a dialog: focus in, Tab kept inside, Escape closes, focus back.
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!railOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    rail.current?.querySelector<HTMLElement>('.rail-body a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRailOpen(false);
      if (e.key !== 'Tab' || !rail.current) return;
      const els = Array.from(rail.current.querySelectorAll<HTMLElement>('a, button, input'));
      if (e.shiftKey && document.activeElement === els[0]) (e.preventDefault(), els[els.length - 1].focus());
      else if (!e.shiftKey && document.activeElement === els[els.length - 1]) (e.preventDefault(), els[0].focus());
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [railOpen]);

  const remember = (key: string, value: string | null) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* not remembered */
    }
  };
  const current = Number(path.match(/^\/chapter\/(\d+)/)?.[1] ?? 0);
  const items = navItems(last, adaptations, undefined, { groups: showGroups });
  const onMp = path === '/minpentai' || path.startsWith('/minpentai/');
  const onChallenge = isChallengePath(path);
  // The four-step recorder (Nate, 2026-11-26: "the site's side menus are hidden; a slim top bar has Exit"): no rail, top
  // bar or assistant panel on /ephelion/record; the page draws its own Exit bar.
  const bare = path === '/ephelion/record';
  const showPanel = (onMp ? mpPanel : onChallenge ? chPanel : panel) && !path.startsWith('/assistant') && !bare && !focus;
  const railCollapsed = focus || (onChallenge ? !chRail : collapsed);
  const toggleFocus = () => {
    const on = !focus;
    setFocus(on);
    remember(FOCUS_KEY, on ? 'on' : null);
    try {
      const d = document as Document & { fullscreenEnabled?: boolean };
      if (on && d.fullscreenEnabled && !d.fullscreenElement && typeof d.documentElement.requestFullscreen === 'function') void d.documentElement.requestFullscreen().catch(() => {});
      if (!on && d.fullscreenElement && typeof d.exitFullscreen === 'function') void d.exitFullscreen().catch(() => {});
    } catch {
      /* the browser has no full screen: the menus alone */
    }
  };
  const openPanel = () => (onMp ? setMpPanel(true) : onChallenge ? (setChPanel(true), remember(CHALLENGE_PANEL_KEY, 'open')) : (setPanel(true), remember('snowmoon.panel', 'open')));
  const closePanel = () => (onMp ? setMpPanel(false) : onChallenge ? (setChPanel(false), remember(CHALLENGE_PANEL_KEY, null)) : (setPanel(false), remember('snowmoon.panel', null)));

  return (
    <div className={`shell${railCollapsed ? ' rail-collapsed' : ''}${showPanel ? ' with-panel' : ''}${onChallenge ? ' on-challenge' : ''}${bare ? ' shell-bare' : ''}${focus ? ' is-focus' : ''}`}>
      <ImageZoom />
      {!bare && (
        <button type="button" className="focus-toggle" aria-pressed={focus} aria-label={focus ? FOCUS_WORDS.off : FOCUS_WORDS.on} title={focus ? FOCUS_WORDS.off : FOCUS_WORDS.on} onClick={toggleFocus}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
            {focus ? <path d="M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5" /> : <path d="M1 6V1h5M15 6V1h-5M1 10v5h5M15 10v5h-5" />}
          </svg>
        </button>
      )}
      <header className="topbar">
        {path.startsWith('/assistant') ? (
          <Link href={`/chapter/${last}`} className="topbar-icon" aria-label={`Back to Chapter ${last}`}>
            ←
          </Link>
        ) : null}
        {path.startsWith('/assistant') ? (
          <span className="topbar-title">Assistant</span>
        ) : (
          <Link href="/" className="topbar-title">
            Snowmoon
          </Link>
        )}
        <span className="topbar-end">
          <Link href="/about" className="topbar-icon topbar-about" aria-label="About" title="About" aria-current={path.startsWith('/about') ? 'page' : undefined}>
            ?
          </Link>
          <TopbarAvatar auth={auth} current={path.startsWith('/you')} />
          <button type="button" className="topbar-icon" aria-label="Menu" title="Menu" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}>
            <svg className="menu-glyph" width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
              <path d="M0 1h18M0 7h18M0 13h18" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
        </span>
      </header>

      <aside
        ref={rail}
        className={`rail${railOpen ? ' is-open' : ''}`}
        aria-label="Chapters and pages"
        {...(railOpen ? { role: 'dialog', 'aria-modal': true } : {})}
      >
        <div className="rail-head">
          <Link href="/" className="rail-wordmark">
            Snowmoon
          </Link>
          <button
            type="button"
            className="rail-collapse"
            aria-label={railCollapsed || !railOpen ? 'Expand the sidebar' : 'Collapse the sidebar'}
            onClick={() => {
              if (window.matchMedia('(min-width: 1200px)').matches) {
                if (onChallenge) {
                  setChRail(!chRail);
                  remember(CHALLENGE_RAIL_KEY, chRail ? null : 'open');
                } else {
                  setCollapsed(!collapsed);
                  remember('snowmoon.rail', collapsed ? null : 'collapsed');
                }
              } else setRailOpen(!railOpen);
            }}
          >
            <span className="rail-collapse-open" aria-hidden="true">
              «
            </span>
            <span className="rail-collapse-closed" aria-hidden="true">
              »
            </span>
          </button>
        </div>
        <div className="rail-body">
          <div className="rail-nav">
            <Nav items={items} path={path} current={current} />
          </div>
          <p className="rail-label">
            <span>Chapters</span>
            <span>Read to {Math.max(...opened, 1)}</span>
          </p>
          <ol className="rail-chapters">
            {Array.from({ length: chapters }, (_, i) => i + 1).map((n) => {
              const state = n === last ? 'Reading' : opened.has(n) ? 'Read' : null;
              return (
                <li key={n}>
                  {/* Not prefetched (owner, 2026-10-29): the rail's chapter list made 9 to 15 background fetches on every desktop
                      page; the main menu's items keep theirs. */}
                  <Link href={`/chapter/${n}`} prefetch={false} aria-current={n === current ? 'page' : undefined} className={state ? undefined : 'is-unread'}>
                    <span>Chapter {n}</span>
                    {state ? <span className="rail-mark">{state}</span> : <span className="as-visually-hidden">not opened yet</span>}
                  </Link>
                </li>
              );
            })}
          </ol>
          <div className="rail-extra">
            <ThemeSwitch name="theme-rail" />
            <ReplayIntro intro={intro} label="What is this?" className="quiet-action" />
            <Link href="/about" className="quiet-action" aria-current={path.startsWith('/about') ? 'page' : undefined}>
              About
            </Link>
          </div>
          <LegalLine />
        </div>
        <MenuAccount auth={auth} where="rail" />
      </aside>
      {railOpen && <div className="rail-scrim" onClick={() => setRailOpen(false)} />}

      <div className="shell-main">{children}</div>

      {showPanel ? (
        <aside className="panel" aria-label="Assistant">
          <div className="panel-head">
            <button type="button" className="panel-close" aria-label="Close the assistant" onClick={closePanel}>
              ×
            </button>
            <p className="panel-title">Assistant</p>
          </div>
          <div className="panel-body">
            <Assistant embedded />
          </div>
        </aside>
      ) : (
        !path.startsWith('/assistant') && !bare && (
          <button type="button" className="panel-reopen" onClick={openPanel}>
            Assistant ⟩
          </button>
        )
      )}

      <ExternalLinks />
      {menu && <MenuSheet items={items} path={path} current={current} auth={auth} intro={intro} onClose={() => setMenu(false)} />}
    </div>
  );
}

function Nav({ items, path, current }: { items: ReturnType<typeof navItems>; path: string; current: number }) {
  const router = useRouter();
  // The glossary, opened from a chapter, remembers the block at the top of the screen so its "Back" returns there.
  const toGlossary = (e: React.MouseEvent) => {
    const from = current > 0 ? readingPlace() : null;
    if (!from) return;
    e.preventDefault();
    router.push(`/glossary?from=${from}`);
  };
  const isActive = (it: NavItem) =>
    it.key === 'read' ? current > 0 : it.key === 'listen' || it.key === 'mp-learn' || it.key === 'mp-play' ? false : it.key === 'references' ? path.startsWith('/references') && !path.startsWith(CHARACTER_REMIX.base) : path.startsWith(it.href.split('#')[0]);
  const link = (it: NavItem) => (
    <Link href={it.href} aria-current={isActive(it) ? 'page' : undefined} onClick={it.key === 'glossary' ? toGlossary : undefined}>
      <span>{it.label}</span>
      {it.meta && <span className="nav-meta">{it.meta}</span>}
    </Link>
  );
  return (
    <>
      <ul className="nav-list">
        {items.map((it) =>
          it.children ? (
            <li key={it.key} className="nav-group">
              <span className="nav-group-label" id={`nav-${it.key}`}>
                {it.label}
              </span>
              <ul className="nav-sub" aria-labelledby={`nav-${it.key}`}>
                {it.children.map((c) => (
                  <li key={c.key}>{link(c)}</li>
                ))}
              </ul>
            </li>
          ) : (
            <li key={it.key}>{link(it)}</li>
          ),
        )}
      </ul>
      {COMING.map((c) => (
        <p key={c.label} className="nav-coming">
          <span>{c.label}</span>
          <span className="nav-meta">{c.meta}</span>
        </p>
      ))}
    </>
  );
}

/**
 * The avatar in the top bar, between ? and the menu, opening the You page (owner, 2026-10-18: "as my pfp
 * between the ? and the menu hamburger"). Farcaster: the profile picture, served from this site
 * (/api/pfp/<fid>, so no third party is asked from the browser), or the name's first letter if there is
 * none. A wallet session only: a pattern drawn from the address. Signed out: nothing (sign-in stays in the menu).
 */
function TopbarAvatar({ auth, current }: { auth: AuthState; current: boolean }) {
  const wallet = useWalletAlongside();
  const [broken, setBroken] = useState(false);
  const farcaster = auth.kind === 'signed-in' ? auth : null;
  if (!farcaster && !wallet) return null;
  const name = farcaster ? (farcaster.username ? `@${farcaster.username}` : `FID ${farcaster.fid}`) : wallet!.short;
  const hue = (h: string, i: number) => (parseInt(h.slice(2 + i * 6, 8 + i * 6), 16) % 360);
  return (
    <Link href="/you" className="topbar-icon topbar-avatar" aria-label={`You: ${name}`} title={YOU_TITLE} aria-current={current ? 'page' : undefined}>
      {farcaster && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/pfp/${farcaster.fid}`} alt="" width={28} height={28} onError={() => setBroken(true)} />
      ) : farcaster ? (
        <span className="avatar-letter" aria-hidden="true">
          {(farcaster.username ?? String(farcaster.fid)).charAt(0).toUpperCase()}
        </span>
      ) : (
        <span
          className="avatar-wallet"
          aria-hidden="true"
          style={{ background: `conic-gradient(hsl(${hue(wallet!.address, 0)} 55% 55%), hsl(${hue(wallet!.address, 1)} 55% 45%), hsl(${hue(wallet!.address, 2)} 55% 55%), hsl(${hue(wallet!.address, 0)} 55% 55%))` }}
        />
      )}
    </Link>
  );
}

/** The name in the account area opens the You page (owner, 2026-10-18: "reached by tapping your name in the menu"). DRAFT wording for the owner. */
const YOU_TITLE = 'You: your account, wallet and work';

/**
 * Who is signed in, at the foot of the rail and the menu sheet. The name links to /you. Signed out, it offers Farcaster and
 * a wallet as equals (owner, 2026-10-30; before, 2026-10-18, Farcaster first and filled). A wallet
 * session (no Farcaster one) shows its shortened address and a Sign out that ends it. Farcaster-only
 * features keep their own sign-in prompts. Inside a Farcaster app there is no wallet option.
 */
/**
 * The account, at the top of the phone menu and at the foot of the wide-screen rail (owner, 2026-10-19). Signed out: the ways to sign in as equal
 * full-width buttons, a line under each, and the owner's line under all. Signed in: a row with a monogram and the name (or the shortened address), then Sign out as a row.
 * The monogram is drawn here, not a profile picture: a picture would be fetched from a host Privacy doesn't name.
 */
/** Signed out on the website: one "Sign in" button; pressed, the ways to sign in (SignInChoices) in its place. */
function SignInOpener() {
  const [open, setOpen] = useState(false);
  if (open) return <SignInChoices wallet />;
  return (
    <button type="button" className="menu-signin signin-open" aria-expanded={false} onClick={() => setOpen(true)}>
      {SIGN_IN_OPEN}
    </button>
  );
}
/** The one button's word (2026-11-06). */
const SIGN_IN_OPEN = 'Sign in';

function MenuAccount({ auth, where = 'menu' }: { auth: AuthState; where?: 'menu' | 'rail' }) {
  const at = where === 'rail' ? ' rail-account' : '';
  const wallet = useWalletSession();
  // A wallet linked to a Farcaster account is signed in as that account: its name, not the address (2026-11-04).
  // A Lens or Bluesky sign-in (branch signin-lens-bluesky), when there is no Farcaster or wallet one.
  const social = useSocialSession();
  const name = auth.kind === 'signed-in' ? (auth.username ? `@${auth.username}` : `FID ${auth.fid}`) : wallet ? (wallet.linked?.name ?? wallet.short) : social ? social.name : null;
  // On the You page, signed out, the page itself offers the ways to sign in: the rail and the menu don't repeat them,
  // so each button (and any error it shows) is on the screen once (2026-11-05, the owner's localhost sign-ins).
  // The same on Bluesky's return page (2026-11-06): when a sign-in fails there, the page offers the ways to sign in under
  // its error, so the rail and the menu don't repeat them.
  const path = usePathname();
  const onYou = path === '/you' || path === '/sign-in/bluesky';
  if (auth.kind === 'loading') return <div className={`menu-account${at}`} aria-busy="true" />;
  if (name === null && onYou) return null;
  if (name === null)
    return (
      <div className={`menu-account menu-account-out${at}`}>
        {/* Farcaster and a wallet as equals (owner, 2026-10-30), from SIGN_IN_METHODS; inside a Farcaster app, no wallet.
            On the website, one "Sign in" button opens the choice (2026-11-06, Garance: the four stacked took a quarter of
            the screen); inside a Farcaster app there is only Farcaster, shown as it is. */}
        {auth.kind === 'signed-out' && !auth.inApp ? <SignInOpener /> : <SignInChoices wallet={false} />}
      </div>
    );
  const out = auth.kind === 'signed-in' ? (auth.via === 'website' ? signOut : null) : wallet ? signOutWallet : signOutSocial;
  const letter = auth.kind === 'signed-in' ? (auth.username?.[0] ?? '#') : wallet?.linked ? (wallet.linked.name.replace(/^@/, '')[0] ?? '#') : wallet ? (wallet.address[2] ?? '0') : (social?.name.replace(/^lens\//, '')[0] ?? '#');
  return (
    <div className={`menu-account${at}`}>
      <p className="menu-account-row">
        <span className="menu-avatar" aria-hidden="true">
          {letter.toUpperCase()}
        </span>
        <Link href="/you" className="menu-account-name" title={YOU_TITLE}>{name}</Link>
      </p>
      {out && (
        <button type="button" className="menu-account-row menu-signout" onClick={out}>
          Sign out
        </button>
      )}
    </div>
  );
}

function MenuSheet({ items, path, current, auth, intro, onClose }: { items: ReturnType<typeof navItems>; path: string; current: number; auth: AuthState; intro: Intro; onClose: () => void }) {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useCallback(onClose, [onClose]);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    sheet.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab' || !sheet.current) return;
      const els = Array.from(sheet.current.querySelectorAll<HTMLElement>('a, button, input'));
      if (e.shiftKey && document.activeElement === els[0]) (e.preventDefault(), els[els.length - 1].focus());
      else if (!e.shiftKey && document.activeElement === els[els.length - 1]) (e.preventDefault(), els[0].focus());
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [close]);
  return (
    <div className="sheet-overlay" onClick={(e) => e.target === e.currentTarget && close()}>
      <div ref={sheet} className="menu-sheet" role="dialog" aria-modal="true" aria-labelledby="menu-title">
        <p id="menu-title" className="menu-eyebrow">
          Snowmoon
        </p>
        <button type="button" className="sheet-x menu-close" aria-label="Close the menu" onClick={close}>
          ×
        </button>
        <MenuAccount auth={auth} />
        <Nav items={items} path={path} current={current} />
        <div className="menu-extra">
          <ThemeSwitch name="theme-menu" />
          <ReplayIntro intro={intro} label="What is this?" className="quiet-action" />
          <LegalLine />
        </div>
      </div>
    </div>
  );
}
