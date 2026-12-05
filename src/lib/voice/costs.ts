import 'server-only';
import type postgres from 'postgres';
import { EPHELION_PAID, VOICE } from '../config';
import { ALLOWANCE_WORDING } from './allowance-wording';
import { voiceInsider } from './flag';

/**
 * Voice costs, as daily totals in studio.voice_costs (no person, no request id; 0044_ephelion_voice.sql), and the caps
 * (src/lib/config.ts VOICE.caps). A call reserves its worst case first, then settles at its real cost. The owner's
 * standing rule (2026-11-20): once a day's measured credits are more than 20% over its estimates, every call is refused
 * until the next UTC day.
 */
/** 'prepaid': a paid Ephelion entry's calls, paid from a balance (EPHELION_PAID; 0061_paid_generations.sql lets voice_costs hold it). */
export type Funded = 'free' | 'admin' | 'prepaid';
export type CostKind = 'convert' | 'transcribe' | 'reading';
/** Admins and testers (VOICE.testers) are paid for from the admins' pool. */
export const fundedFor = (fid: number): Funded => (voiceInsider(fid) ? 'admin' : 'free');
export const usdFor = (credits: number) => (credits * VOICE.rates.usdPer1000Credits) / 1000;
// Today as a UTC date. Timestamps are compared as UTC dates too ((at at time zone 'utc')::date): a bare date compared
// with a timestamptz is read in the session's time zone, which made today's rows "yesterday's" west of UTC.
const TODAY = "((now() at time zone 'utc')::date)";

export interface Today {
  credits: number;
  usd: number;
  estimated: number;
  measured: number;
  conversionsByPerson: number;
}

export async function today(sql: postgres.Sql, funded: Funded, fid: number): Promise<Today> {
  const [r] = await sql`
    select coalesce(sum(greatest(credits, estimated_credits)), 0)::float8 as credits, coalesce(sum(cost_usd), 0)::float8 as usd,
      coalesce(sum(estimated_credits) filter (where kind <> 'reserved' and credits > 0), 0)::float8 as estimated,
      coalesce(sum(credits) filter (where kind <> 'reserved' and estimated_credits > 0), 0)::float8 as measured
    from studio.voice_costs where day = ${sql.unsafe(TODAY)} and funded = ${funded}`;
  const [a] = await sql`select count(*)::int as n from studio.voice_asks where fid = ${fid} and (at at time zone 'utc')::date >= ${sql.unsafe(TODAY)}`;
  return { credits: r.credits, usd: r.usd, estimated: r.estimated, measured: r.measured, conversionsByPerson: a.n };
}

/**
 * voice_asks are kept for the day only (Privacy §4, DRAFT): rows from before today (UTC) are deleted, at most once an
 * hour per server instance, as Minpentai's daily counts are. studio_writer may delete only those rows (the table's
 * writer_purge policy).
 */
let lastPurge = -Infinity;
export async function purgeOldAsks(sql: postgres.Sql, now = Date.now()): Promise<number> {
  if (now - lastPurge < 3_600_000) return 0;
  lastPurge = now;
  return (await sql`delete from studio.voice_asks where (at at time zone 'utc')::date < ${sql.unsafe(TODAY)}`).count;
}
export const resetPurgeClock = () => void (lastPurge = -Infinity);

/**
 * Ready-made readings (Nate, 2026-11-23: "ready-made readings don't count"): the reading itself and its one timing are
 * paid from the admins' pool, whoever's first storyboard sets off the timing, so everyone's daily budget is for takes only.
 */
export const READINGS_FUNDED: Funded = 'admin';

/**
 * Why a call can't run now, or null. `whole`: a whole-take conversion, which counts against the person's daily number.
 * `funded`: the pool it is paid from, if not the person's own (a ready-made reading's calls: READINGS_FUNDED).
 */
export async function refusal(sql: postgres.Sql, fid: number, estimatedCredits: number, whole: boolean, funded: Funded = fundedFor(fid)): Promise<string | null> {
  await purgeOldAsks(sql).catch(() => 0);
  const t = await today(sql, funded, fid);
  if (t.estimated > 0 && t.measured > VOICE.caps.overEstimate * t.estimated)
    return `Today's voice calls cost more than ${Math.round((VOICE.caps.overEstimate - 1) * 100)}% over their estimates (${t.measured} credits against ${t.estimated}). Calls are stopped until tomorrow (UTC) so an admin can look.`;
  // Paid calls: the site-wide paid cap in dollars, and its credits at the plan's rate; the person's paid entries have
  // their own cap (EPHELION_PAID.perPersonPerDay, counted at the charge), so the free daily number doesn't apply.
  const capCredits = funded === 'admin' ? VOICE.caps.adminDailyCredits : funded === 'prepaid' ? (EPHELION_PAID.dailyCapUsd * 1000) / VOICE.rates.usdPer1000Credits : VOICE.caps.dailyCredits;
  const capUsd = funded === 'admin' ? VOICE.caps.adminDailyUsd : funded === 'prepaid' ? EPHELION_PAID.dailyCapUsd : VOICE.caps.dailyUsd;
  if (t.credits + estimatedCredits > capCredits || t.usd + usdFor(estimatedCredits) > capUsd) return ALLOWANCE_WORDING.takesPool;
  if (whole && funded !== 'prepaid' && t.conversionsByPerson >= VOICE.caps.perPersonConversions) return ALLOWANCE_WORDING.takes;
  return null;
}

/**
 * A refusal's reason code and the instant it resets (00:00 UTC), for the answer (Nate, 2026-11-23): the page writes
 * {reset} in the person's own time. Nothing for the other refusals.
 */
const nextUtcMidnight = (now: Date = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
export function refusalExtra(no: string): { reason?: 'takes' | 'takes-pool'; resetAt?: string } {
  if (no === ALLOWANCE_WORDING.takes) return { reason: 'takes', resetAt: nextUtcMidnight() };
  if (no === ALLOWANCE_WORDING.takesPool) return { reason: 'takes-pool', resetAt: nextUtcMidnight() };
  return {};
}

const upsert = (sql: postgres.Sql, row: { kind: string; model: string; funded: Funded; verdict: string; calls: number; seconds: number; characters: number; credits: number; estimated: number; usd: number }) => sql`
  insert into studio.voice_costs (kind, model, funded, verdict, calls, seconds, characters, credits, estimated_credits, cost_usd)
  values (${row.kind}, ${row.model}, ${row.funded}, ${row.verdict}, ${row.calls}, ${row.seconds}, ${row.characters}, ${row.credits}, ${row.estimated}, ${row.usd})
  on conflict (day, funded, kind, model, verdict) do update set
    calls = studio.voice_costs.calls + excluded.calls, seconds = studio.voice_costs.seconds + excluded.seconds,
    characters = studio.voice_costs.characters + excluded.characters, credits = studio.voice_costs.credits + excluded.credits,
    estimated_credits = studio.voice_costs.estimated_credits + excluded.estimated_credits, cost_usd = studio.voice_costs.cost_usd + excluded.cost_usd`;

/** Hold a call's worst case. Returns the settle function, to be called once with the call's outcome. */
export async function reserve(sql: postgres.Sql, fid: number, model: string, estimatedCredits: number, whole: boolean, funded: Funded = fundedFor(fid)) {
  await upsert(sql, { kind: 'reserved', model, funded, verdict: '', calls: 1, seconds: 0, characters: 0, credits: 0, estimated: estimatedCredits, usd: usdFor(estimatedCredits) });
  if (whole) await sql`insert into studio.voice_asks (fid) values (${fid})`;
  let settled = false;
  /** Settle with the call's outcome, or with null when no call was made (refused before it): the hold is given back, nothing counted. */
  return async (e: { kind: CostKind; ok: boolean; seconds: number; characters?: number; estimatedCredits: number; credits: number | null; usd?: number } | null) => {
    if (!settled) {
      settled = true;
      await upsert(sql, { kind: 'reserved', model, funded, verdict: '', calls: -1, seconds: 0, characters: 0, credits: 0, estimated: -estimatedCredits, usd: -usdFor(estimatedCredits) });
    }
    if (!e) return;
    // An unknown real cost is counted at the estimate, and left out of the over-estimate rule (it has no measurement).
    const credits = e.credits ?? 0;
    const usd = e.usd ?? usdFor(e.credits ?? e.estimatedCredits);
    await upsert(sql, {
      kind: e.kind,
      model: e.kind === 'transcribe' ? VOICE.models.transcribe : model,
      funded,
      verdict: e.ok ? 'ok' : 'failed',
      calls: 1,
      seconds: e.seconds,
      characters: e.characters ?? 0,
      credits: e.credits === null ? e.estimatedCredits : credits,
      estimated: e.credits === null ? 0 : e.estimatedCredits,
      usd,
    });
  };
}
