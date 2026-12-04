/**
 * A pass's ledger: every model call and its reported cost, against a cap the person set. Safe when two runs of the same
 * pass overlap: every change happens under a lock, re-reading the file first, and money for calls in flight is held as
 * a reservation in the file itself, so a second run sees it. (In the Episode 1 storyboard session, two runs at once each
 * rewrote ledger.json from their own copy, and two calls went missing until they were restored from their recipes.)
 *
 * The file keeps the shape the storyboard passes used: { about, cap_usd, spent_usd, calls: [...] }, plus `reservations`.
 * A reservation older than RESERVATION_TTL_MS (a run that died mid-call) no longer counts against the cap. One picture
 * has one maker: a reservation is refused for a picture that is already made or that another run is making.
 * Studio kit, phase 0 of docs/proposals/working-groups-studio.md. Coding agent (Claude, Anthropic), 2026-12-03.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';

export type Call = { id: string; endpoint: string; cost_usd: number; at: string; request_id: string | null; note?: string };
export type Reservation = { id: string; usd: number; at: string; pid: number };
export type LedgerData = { about: string; cap_usd: number; spent_usd: number; calls: Call[]; reservations?: Reservation[]; cap_note?: string };

export const RESERVATION_TTL_MS = 30 * 60 * 1000;
const LOCK_STALE_MS = 2 * 60 * 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs `fn` while holding `<file>.lock` (a directory: mkdir is atomic). A lock older than two minutes is taken over. */
export async function withLock<T>(file: string, fn: () => T): Promise<T> {
  const lock = `${file}.lock`;
  for (let i = 0; ; i++) {
    try { mkdirSync(lock); break; } catch {
      try { if (Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS) { rmSync(lock, { recursive: true, force: true }); continue; } } catch { continue; }
      if (i > 600) throw new Error(`ledger lock held too long: ${lock}`);
      await sleep(25 + Math.random() * 50);
    }
  }
  try { return fn(); } finally { rmSync(lock, { recursive: true, force: true }); }
}

export function read(file: string, fresh: () => LedgerData): LedgerData {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as LedgerData) : fresh();
}

function write(file: string, l: LedgerData) {
  l.spent_usd = Number(l.calls.reduce((n, c) => n + c.cost_usd, 0).toFixed(6));
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(l, null, 1) + '\n');
  renameSync(tmp, file); // atomic on one filesystem: a reader never sees half a file
}

const live = (l: LedgerData, now = Date.now()) => (l.reservations ?? []).filter((r) => now - Date.parse(r.at) < RESERVATION_TTL_MS);

/** What is spent plus what is held for calls in flight (by any run). */
export function committed(l: LedgerData) { return l.spent_usd + live(l).reduce((n, r) => n + r.usd, 0); }

export class Ledger {
  constructor(readonly file: string, private readonly fresh: () => LedgerData) {}

  snapshot(): LedgerData { return read(this.file, this.fresh); }

  /**
   * Holds `usd` for one call (`id` names the picture: <job>-<version>), or refuses: if that picture is already made (a
   * call with that id is recorded), if another run is making it right now (a live reservation with that id), or if the
   * money would pass the cap. So two runs can't both pay for one picture, and the second can't write over the first's.
   */
  async reserve(id: string, usd: number): Promise<{ ok: true } | { ok: false; why: string }> {
    return withLock(this.file, () => {
      const l = read(this.file, this.fresh);
      l.reservations = live(l);
      if (l.calls.some((c) => c.id === id)) return { ok: false as const, why: `${id} is already made (its call is in the ledger)` };
      if (l.reservations.some((r) => r.id === id)) return { ok: false as const, why: `another run is making ${id} right now` };
      if (committed(l) + usd > l.cap_usd + 1e-9) return { ok: false as const, why: `the $${l.cap_usd} cap ($${l.spent_usd.toFixed(4)} spent, $${(committed(l) - l.spent_usd).toFixed(2)} held for calls in flight)` };
      l.reservations.push({ id, usd, at: new Date().toISOString(), pid: process.pid });
      write(this.file, l);
      return { ok: true as const };
    });
  }

  /** Replaces the call's reservation with its real cost (or just drops the reservation if the call failed). */
  async settle(id: string, call: Call | null): Promise<LedgerData> {
    return withLock(this.file, () => {
      const l = read(this.file, this.fresh);
      const rs = live(l); const k = rs.findIndex((r) => r.id === id && r.pid === process.pid);
      if (k >= 0) rs.splice(k, 1);
      l.reservations = rs;
      if (call) l.calls.push(call);
      write(this.file, l);
      return l;
    });
  }
}
