import 'server-only';
import type postgres from 'postgres';
import { walletFrom } from '../auth';
import { isSocialPerson } from '../people';

/**
 * Paid extra generations for the Ephelion challenge (Nate, 2026-12-04; 0062_paid_voice.sql, on #245's paid core):
 * 'ephelion-entry' ($1.00) is one whole conversion and up to 3 redone sentences; 'ephelion-again' ($0.50) one more whole
 * conversion. Bought first (POST /api/voice/pay), then used by the conversions, oldest first; a part whose conversion
 * failed before anything was charged comes back. A charge added back to the balance is never used.
 */
type Sql = postgres.Sql;
export type Part = 'whole' | 'sentence';

/**
 * The wallet a Lens or Bluesky person pays from (Nate, 2026-12-04: "sign with a wallet while signed in"): the wallet
 * sign-in they made alongside, sent as `X-Wallet-Session`, checked like any wallet session. Null for everyone else
 * (a wallet account pays from itself; a Farcaster account from the wallets linked to it).
 */
export async function alongsideAccount(request: Request, person: number): Promise<number | null> {
  if (!isSocialPerson(person)) return null;
  const w = await walletFrom(request.headers.get('x-wallet-session'));
  return w ? w.account : null;
}

/** Record what a charge bought (this person's own voice charge). */
export async function recordPaid(sql: Sql, debitId: number, person: number): Promise<void> {
  await sql`select studio.record_paid_voice(${debitId}::bigint, ${person}::bigint)`;
}
/** Use one part of what this person paid for: the charge used, or null when nothing paid is left for it. */
export async function usePaid(sql: Sql, person: number, part: Part): Promise<number | null> {
  const [r] = await sql<{ id: string | null }[]>`select studio.use_paid_voice(${person}::bigint, ${part})::text as id`;
  return r?.id ? Number(r.id) : null;
}
export async function giveBackPaid(sql: Sql, debitId: number, part: Part): Promise<void> {
  await sql`select studio.give_back_paid_voice(${debitId}::bigint, ${part})`;
}
/** What this person has paid for and not used yet, for the page. */
export async function paidLeft(sql: Sql, person: number): Promise<{ wholes: number; sentences: number }> {
  const [r] = await sql<{ wholes: number; sentences: number }[]>`
    select coalesce(sum(1 - v.wholes), 0)::int as wholes, coalesce(sum(case when v.kind = 'generation' and v.wholes = 1 then 3 - v.sentences else 0 end), 0)::int as sentences
    from studio.voice_paid_generations v where v.person = ${person} and not exists (select 1 from studio.wallet_credits c where c.debit_id = v.debit_id)`.catch(() => [{ wholes: 0, sentences: 0 }]);
  return { wholes: r?.wholes ?? 0, sentences: r?.sentences ?? 0 };
}
