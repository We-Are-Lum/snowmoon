'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { authFetch } from '~/lib/client-auth';
import { GroupTextField } from './group-text-field';
import { isAsk, modelName, NOTE_WORDS, RecipeFields, send, VersionPicture, who, type ItemData, type Version } from './groups-app';
import { firstVersionAt, versionButtons, type ViewerSlot } from '~/lib/groups/viewer-set';
import { CardPanel } from './card-view';
export { findSlot, slotsOf, type ViewerSlot } from '~/lib/groups/viewer-set';

/**
 * The picture viewer (Nate, 2026-12-15: "On mobile I want to be able to swipe through all the images in a scene or study
 * and comment on them easily."): full screen, one Shot or Design at a time, in the order of its Scene or Study's page.
 * - Swipe left and right (or ← →) moves between Shots or Designs, inside the one Scene or Study, stopping at the ends. Each
 *   opens on its pick, if it has one, else its newest Version (Nate, 2026-12-17); the pick is marked. The Version buttons
 *   step through its Versions: ‹ to an older one, › to a newer one, greyed at v1 and at the newest; the label reads
 *   "v2 of 3" in that order (↓ older, ↑ newer on a keyboard).
 * - Always in view: the name, the Version, the place in the set ("5 of 14"), the Draft tag; the Recipe and the Shot or
 *   Design's own page are one tap away. Pinch (or Ctrl and the scroll wheel, or + and −) zooms; double-tap zooms in or out.
 * - A note box stays at the bottom while you swipe. Send saves the note against the Version on screen and keeps you there.
 *   Drafts are kept for each Version in this page's memory only (never stored, never sent until Send); closing the viewer
 *   or reloading the page drops them. The notes on the picture show under it, newest first.
 * - Gestures: a swipe that starts within 24 px of either side of the screen is left to the system (iPhone's edge swipe
 *   for Back), and Back closes the viewer and returns to the page (the viewer is a history entry). The picture handles the
 *   touches itself (touch-action: none), so the page under it doesn't scroll, zoom or pull to refresh. The Farcaster app's
 *   own gestures are left as they are: they are set once for the whole site when it opens.
 * - A Design's written card shows under its picture (Nate, 2026-12-15), with the notes on the card apart from the
 *   picture's notes and its own note box; writing a new card Version and its other Versions are on the Design's page.
 * - The shared swipe screen: "Go through" (branch group-go-through) is to adopt it, through `actions` (its Looks right,
 *   Ask for a change and Question) and `onShow` (its "last looked").
 * Members only, like every group page: it reads the members' routes and adds none. Nothing in it is published.
 */
type Cur = { slot: ViewerSlot; data: ItemData | null; version: Version | null };

const EDGE = 24;
const MAX_ZOOM = 4;
const KIND_WORDS = NOTE_WORDS;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function PictureViewer({ group, title, slots, start, startVersion, onClose, onMove, onLeave, actions, onShow }: {
  group: string;
  /** The Scene or Study ("Items and tech"), for the screen reader's name of the dialog. */
  title: string;
  slots: ViewerSlot[];
  start: number;
  startVersion?: number | null;
  onClose: () => void;
  /** Where the viewer is now (for the page's address). */
  onMove?: (itemId: number, versionId: number | null) => void;
  /** A link inside the viewer (its page, the Run, a picture it used): close the viewer, then go there. */
  onLeave?: (href: string) => void;
  actions?: (cur: Cur) => ReactNode;
  onShow?: (cur: Cur) => void;
}) {
  const [at, setAt] = useState(() => clamp(start, 0, Math.max(0, slots.length - 1)));
  const [data, setData] = useState<Map<number, ItemData | 'failed'>>(new Map());
  const [versionAt, setVersionAt] = useState<Map<number, number>>(new Map());
  const [drafts, setDrafts] = useState<Map<number, string>>(new Map());
  const [kind, setKind] = useState<'note' | 'change' | 'question'>('note');
  const [recipe, setRecipe] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 });
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const firstVersion = useRef(startVersion ?? null);

  // Each Shot or Design's Versions, notes and recipe: the members' route the Design page reads. The one on screen and its
  // neighbours are loaded; each once.
  const load = useCallback(async (itemId: number, again = false) => {
    if (!again && data.has(itemId)) return;
    const r = await authFetch(`/api/groups/${group}/items/${itemId}`).catch(() => null);
    const d = r?.ok ? ((await r.json()) as ItemData) : 'failed';
    setData((m) => new Map(m).set(itemId, d));
  }, [data, group]);
  useEffect(() => {
    for (const i of [at, at - 1, at + 1]) if (slots[i]) void load(slots[i].itemId);
  }, [at, slots, load]);

  const slot = slots[at];
  const d = slot ? data.get(slot.itemId) : undefined;
  const itemData = d && d !== 'failed' ? d : null;
  const versions = itemData?.versions ?? [];
  // The Version first shown: the one asked for (from a Design's page or the address), else the pick, else the newest.
  useEffect(() => {
    if (!itemData || versionAt.has(itemData.item.id)) return;
    const i = firstVersionAt(itemData.versions, itemData.pick, firstVersion.current);
    firstVersion.current = null;
    setVersionAt((m) => new Map(m).set(itemData.item.id, i));
  }, [itemData, versionAt]);
  const vi = slot ? versionAt.get(slot.itemId) ?? 0 : 0;
  const version = versions[vi] ?? null;
  const vb = versionButtons(vi, versions.length);
  const cur: Cur | null = slot ? { slot, data: itemData, version } : null;

  useEffect(() => { if (slot) onMove?.(slot.itemId, version?.id ?? null); }, [slot, version, onMove]);
  useEffect(() => { if (cur && itemData) onShow?.(cur); }, [slot?.itemId, version?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = useCallback((dir: number) => {
    setAt((a) => clamp(a + dir, 0, slots.length - 1));
    setZoom({ s: 1, x: 0, y: 0 }); setRecipe(false); setStatus(null); setErr(null);
  }, [slots.length]);
  const step = useCallback((dir: number) => {
    if (!slot) return;
    setVersionAt((m) => new Map(m).set(slot.itemId, clamp((m.get(slot.itemId) ?? 0) + dir, 0, Math.max(0, versions.length - 1))));
    setZoom({ s: 1, x: 0, y: 0 }); setStatus(null); setErr(null);
  }, [slot, versions.length]);

  // The page under the viewer stays still; the viewer follows the visible area, so the note box sits above the keyboard.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const vv = window.visualViewport;
    const fit = () => setBox(vv ? { top: vv.offsetTop, height: vv.height } : null);
    fit();
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    return () => {
      document.body.style.overflow = was;
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      opener?.focus?.();
    };
  }, []);

  // Keys: ← → between pictures, ↑ ↓ newer and older Versions, + − 0 zoom, Esc closes (the Recipe first). Not while typing.
  // One listener for the viewer's life, reading this render's state, so a key pressed right after another acts on the
  // picture now on screen (a listener swapped after each render lagged one key behind).
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); if (recipe) setRecipe(false); else onClose(); return; }
    if ((e.target as HTMLElement | null)?.closest('textarea, input, select')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (e.key === '+' || e.key === '=') setZoom((z) => ({ ...z, s: clamp(z.s * 1.5, 1, MAX_ZOOM) }));
    else if (e.key === '-') setZoom((z) => (z.s / 1.5 <= 1 ? { s: 1, x: 0, y: 0 } : { ...z, s: z.s / 1.5 }));
    else if (e.key === '0') setZoom({ s: 1, x: 0, y: 0 });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Tab stays inside the viewer.
  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialog.current) return;
    const f = [...dialog.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea, input, [tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // Touch and mouse on the picture: swipe (not from the screen's edges), pinch, pan when zoomed, double-tap.
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ mode: 'none' | 'swipe' | 'pan' | 'pinch'; x0: number; y0: number; edge: boolean; s0: number; tx0: number; ty0: number; d0: number; mx0: number; my0: number; moved: boolean }>({ mode: 'none', x0: 0, y0: 0, edge: false, s0: 1, tx0: 0, ty0: 0, d0: 1, mx0: 0, my0: 0, moved: false });
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const centre = () => { const r = stage.current?.getBoundingClientRect(); return r ? { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height } : { cx: 0, cy: 0, w: 1, h: 1 }; };
  const bound = (s: number, x: number, y: number) => { const { w, h } = centre(); const mx = ((s - 1) * w) / 2, my = ((s - 1) * h) / 2; return { s, x: clamp(x, -mx, mx), y: clamp(y, -my, my) }; };
  const onDown = (e: React.PointerEvent) => {
    // Buttons, links and the Recipe keep their own taps and scrolling.
    if ((e.target as HTMLElement).closest('button, a, .gr-viewer-recipe')) return;
    try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* a pointer the browser won't capture still works */ }
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pts.current.values()];
    if (p.length === 1) {
      const edge = e.pointerType === 'touch' && (e.clientX < EDGE || e.clientX > window.innerWidth - EDGE);
      g.current = { ...g.current, mode: zoom.s > 1 ? 'pan' : 'swipe', x0: e.clientX, y0: e.clientY, edge, tx0: zoom.x, ty0: zoom.y, s0: zoom.s, moved: false };
    } else if (p.length === 2) {
      const [a, b] = p;
      g.current = { ...g.current, mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx0: (a.x + b.x) / 2, my0: (a.y + b.y) / 2, s0: zoom.s, tx0: zoom.x, ty0: zoom.y, moved: true };
    }
  };
  const onMovePtr = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current, p = [...pts.current.values()];
    if (Math.hypot(e.clientX - s.x0, e.clientY - s.y0) > 8) s.moved = true;
    if (s.mode === 'pinch' && p.length >= 2) {
      const [a, b] = p, { cx, cy } = centre();
      const ns = clamp((s.s0 * Math.hypot(a.x - b.x, a.y - b.y)) / s.d0, 1, MAX_ZOOM);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      // The point under the fingers stays under them.
      setZoom(bound(ns, mx - cx - (ns * (s.mx0 - cx - s.tx0)) / s.s0, my - cy - (ns * (s.my0 - cy - s.ty0)) / s.s0));
    } else if (s.mode === 'pan') {
      setZoom(bound(zoom.s, s.tx0 + e.clientX - s.x0, s.ty0 + e.clientY - s.y0));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const s = g.current;
    pts.current.delete(e.pointerId);
    if (s.mode === 'pinch') { if (pts.current.size === 0) { s.mode = 'none'; if (zoom.s < 1.05) setZoom({ s: 1, x: 0, y: 0 }); } return; }
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
    if (s.mode === 'swipe' && !s.edge && Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) { s.mode = 'none'; go(dx < 0 ? 1 : -1); return; }
    if (!s.moved) {
      const now = Date.now(), t = lastTap.current;
      if (t && now - t.t < 320 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 30) {
        lastTap.current = null;
        if (zoom.s > 1) setZoom({ s: 1, x: 0, y: 0 });
        else { const { cx, cy } = centre(); const ns = 2.5; setZoom(bound(ns, (e.clientX - cx) * (1 - ns), (e.clientY - cy) * (1 - ns))); }
      } else lastTap.current = { t: now, x: e.clientX, y: e.clientY };
    }
    s.mode = 'none';
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setZoom((z) => { const ns = clamp(z.s * Math.exp(-e.deltaY / 200), 1, MAX_ZOOM); return ns <= 1.01 ? { s: 1, x: 0, y: 0 } : bound(ns, z.x, z.y); });
  };

  const draft = version ? drafts.get(version.id) ?? '' : '';
  const setDraft = (t: string) => { if (version) setDrafts((m) => new Map(m).set(version.id, t)); };
  const sendNote = async () => {
    if (!version || !slot || !draft.trim()) return;
    setStatus('Sending…'); setErr(null);
    const r = await send(`/api/groups/${group}/notes`, 'POST', { version: version.id, body: draft, kind });
    if (!r.ok) { setStatus(null); setErr(String(r.body.error ?? 'Not sent.')); return; }
    setDrafts((m) => { const n = new Map(m); n.delete(version.id); return n; });
    setKind('note');
    (document.activeElement as HTMLElement | null)?.blur?.();
    await load(slot.itemId, true);
    setStatus(`Sent: your note is on ${slot.label} v${version.n}.`);
  };

  if (!slot) return null;
  const picked = !!itemData && itemData.pick === version?.id;
  const pickV = itemData?.pick ? versions.findIndex((v) => v.id === itemData.pick) : -1;
  const notes = [...(version?.notes ?? [])].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id));
  const made = version ? (version.source === 'model' ? `Made by ${version.agentName ?? 'an agent'} with ${modelName(version.recipe.model)}` : `Drawn in code${version.agentName ? ` by ${version.agentName}` : ''}`) : '';
  const place = `${at + 1} of ${slots.length}`;
  return (
    <div ref={dialog} className="gr-viewer" role="dialog" aria-modal="true" aria-label={`${title}: pictures`} tabIndex={-1} onKeyDown={trap}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null;
        if (!a || !onLeave || !a.getAttribute('href')?.startsWith('/')) return;
        e.preventDefault(); e.stopPropagation(); onLeave(a.getAttribute('href')!);
      }}
      style={box ? { top: box.top, height: box.height } : undefined}>
      <header className="gr-viewer-top">
        <div className="gr-viewer-row">
          <button className="gr-viewer-btn" onClick={onClose} aria-label="Close the viewer">✕</button>
          <h2 className="gr-viewer-name">{slot.label}</h2>
          <span className="gr-viewer-place" aria-live="polite">{place}</span>
        </div>
        <div className="gr-viewer-row gr-viewer-row2">
          {version ? (
            <span className="gr-viewer-versions">
              {/* Left: older; right: newer (Nate, 2026-12-17). The list is newest first, so older is the next index. */}
              <button className="gr-viewer-btn" onClick={() => step(1)} disabled={vb.olderDisabled} aria-label="Older Version">‹</button>
              <span>v{version.n}{versions.length > 1 ? ` of ${versions.length}` : ''}</span>
              <button className="gr-viewer-btn" onClick={() => step(-1)} disabled={vb.newerDisabled} aria-label="Newer Version">›</button>
            </span>
          ) : <span>{d === 'failed' ? 'Couldn’t load it' : slot.hasVersions ? 'Loading…' : 'No Version yet'}</span>}
          <span className="gr-tag" data-kind="draft">Draft</span>
          {picked && <span className="gr-tag" data-kind="pick">Picked</span>}
          {!picked && pickV >= 0 && <button className="gr-link-btn" onClick={() => { setVersionAt((m) => new Map(m).set(slot.itemId, pickV)); setZoom({ s: 1, x: 0, y: 0 }); }}>Picked: v{versions[pickV].n}</button>}
          {version && <button className="gr-link-btn" aria-expanded={recipe} onClick={() => setRecipe((r) => !r)}>Recipe</button>}
          <Link className="gr-link-btn" href={`/groups/${group}/item/${slot.itemId}`}>Its page</Link>
        </div>
      </header>

      <div className="gr-viewer-body">
        {/* The stage has the picture's own shape (up to 56% of the screen's height), so the notes start right under it. */}
        <div ref={stage} className="gr-viewer-stage" data-zoomed={zoom.s > 1} style={{ aspectRatio: version ? `${version.width} / ${version.height}` : '3 / 2' }}
          onPointerDown={onDown} onPointerMove={onMovePtr} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}>
          {version ? (
            <div className="gr-viewer-pic" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` }}>
              <VersionPicture key={version.id} id={version.id} width={version.width} height={version.height} alt={`${slot.label}, Version ${version.n}`} size="full" />
            </div>
          ) : (
            <div className="gr-viewer-empty"><p>{slot.label}</p><p className="gr-muted">{d === 'failed' ? 'Couldn’t load it.' : slot.hasVersions ? 'Loading…' : 'No Version yet.'}</p></div>
          )}
          <button className="gr-viewer-side" data-side="prev" onClick={() => go(-1)} disabled={at === 0} aria-label="Previous picture">‹</button>
          <button className="gr-viewer-side" data-side="next" onClick={() => go(1)} disabled={at >= slots.length - 1} aria-label="Next picture">›</button>
          {recipe && version && (
            <div className="gr-viewer-recipe" role="region" aria-label="Recipe">
              <div className="gr-viewer-row"><strong>Recipe</strong><button className="gr-viewer-btn" onClick={() => setRecipe(false)} aria-label="Close the recipe">✕</button></div>
              <p className="gr-stamp">{made}.{version.runId ? <> <Link href={`/groups/${group}/run/${version.runId}`}>Run {version.runId}</Link>.</> : null} Directed by {who(version.directedBy)}.</p>
              <RecipeFields group={group} v={version} />
            </div>
          )}
        </div>
        {cur && actions?.(cur)}
        {itemData?.card && (
          <div className="gr-viewer-card">
            <CardPanel group={group} target={{ design: itemData.item.id }} versions={itemData.card} me={itemData.me} lead={itemData.lead} viewer
              pageHref={`/groups/${group}/item/${itemData.item.id}`} onChange={() => void load(itemData.item.id, true)} />
          </div>
        )}
        <section className="gr-viewer-notes" aria-label={version ? `Notes on the picture, ${slot.label} v${version.n}` : 'Notes'}>
          {version && <h3 className="gr-viewer-notes-head">Notes on the picture, v{version.n}</h3>}
          {version && notes.length === 0 && <p className="gr-note gr-muted">No notes on v{version.n} yet.</p>}
          {notes.length > 0 && (
            <ul className="gr-notes">
              {notes.map((n) => (
                <li key={n.id}>
                  <p>{n.body}</p>
                  <span className="gr-note-by">{who(n.person)} · {KIND_WORDS[n.kind] ?? n.kind}{isAsk(n.kind) ? (n.answeredBy ? <> · answered in v{n.answeredBy}</> : <> · open</>) : null}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <form className="gr-viewer-bar" onSubmit={(e) => { e.preventDefault(); void sendNote(); }}>
        {version ? (
          <>
            <div className="gr-row gr-viewer-kinds" role="radiogroup" aria-label="What kind of note">
              {(['note', 'change', 'question'] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} className="gr-viewer-chip" onClick={() => setKind(k)}>{KIND_WORDS[k]}</button>
              ))}
            </div>
            <div className="gr-viewer-send">
              <GroupTextField id="viewer-note" label={`Note on the picture, ${slot.label} v${version.n}`} value={draft} onChange={setDraft} maxLength={2000} rows={2} />
              <button className="gr-btn" data-strong="true" disabled={!draft.trim() || status === 'Sending…'}>Send</button>
            </div>
          </>
        ) : <p className="gr-note gr-muted">No Version to leave a note on yet.</p>}
        {status && <p className="gr-note" role="status">{status}</p>}
        {err && <p className="gr-error" role="alert">{err}</p>}
      </form>
    </div>
  );
}

/**
 * The viewer's place in the page's address (?view=<Shot or Design>.<Version>): Back closes it (the iPhone's edge swipe
 * too) and a reload reopens it where you were. Opening adds one history entry; moving inside replaces it.
 */
export function useViewerPlace() {
  const router = useRouter();
  const [place, setPlace] = useState<{ itemId: number; versionId: number | null } | null>(null);
  const pushed = useRef(false);
  const read = useCallback(() => {
    const m = /^(\d{1,12})(?:\.(\d{1,12}))?$/.exec(new URLSearchParams(window.location.search).get('view') ?? '');
    setPlace(m ? { itemId: Number(m[1]), versionId: m[2] ? Number(m[2]) : null } : null);
  }, []);
  useEffect(() => {
    read();
    const onPop = () => { pushed.current = false; read(); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [read]);
  const url = (v: string | null) => { const u = new URL(window.location.href); if (v) u.searchParams.set('view', v); else u.searchParams.delete('view'); return `${u.pathname}${u.search}${u.hash}`; };
  const open = useCallback((itemId: number, versionId: number | null = null) => {
    window.history.pushState(window.history.state, '', url(`${itemId}${versionId ? `.${versionId}` : ''}`));
    pushed.current = true;
    setPlace({ itemId, versionId });
  }, []);
  const move = useCallback((itemId: number, versionId: number | null) => {
    window.history.replaceState(window.history.state, '', url(`${itemId}${versionId ? `.${versionId}` : ''}`));
  }, []);
  const close = useCallback(() => {
    if (pushed.current) { pushed.current = false; window.history.back(); return; }
    window.history.replaceState(window.history.state, '', url(null));
    setPlace(null);
  }, []);
  const leave = useCallback((href: string) => {
    window.history.replaceState(window.history.state, '', url(null));
    pushed.current = false;
    setPlace(null);
    router.push(href);
  }, [router]);
  return { place, open, move, close, leave };
}
