/**
 * Paid generations on the prepaid balance (owner, 2026-11-25; PR A, EPHELION_PAID off on the site). No network, no
 * production database: an in-memory Postgres (PGlite) with main's migrations (0061_paid_generations.sql among them) applied,
 * reached as studio_writer, as the site does. Base and Neynar are stood in. Drafted by the coding agent (Claude, a
 * closed model by Anthropic).
 * - The account lock: lockAccount takes exactly the lock studio.record_wallet_refund takes (read from pg_locks in the
 *   same transaction); every charge path in src/ takes it before its balance check and charge (a source check; a
 *   planted path without it is caught).
 * - Refunds in the balance: balanceUsd and the admin page's "held" rows subtract refunds; a refunded charge leaves the
 *   balance and the held totals right, and a refund can't spend money a charge already spent (either order).
 * - Charges: what each bought (person, item, ref); the switch; no wallet; a short balance and what's missing; the
 *   per-person caps (5 entries, 10 pictures, net of charges added back); the site-wide cap; a Farcaster person
 *   spending a linked wallet's balance; Lens/Bluesky need a wallet first; a free retry after an add-back.
 * - Paying from a wallet verified on the Farcaster account; recording a refund (admins only); paid voice calls.
 */
import path from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import postgres from 'postgres';
import { encodeAbiParameters, keccak256, pad, toHex, type PublicClient } from 'viem';
import { EPHELION_PAID, IMAGES } from '../src/lib/config';

const ROOT = path.resolve(import.meta.dirname, '..');
const failures: string[] = [];
let passed = 0;
const check = (label: string, ok: boolean, detail = '') => (ok ? passed++ : failures.push(`${label}${detail ? `: ${detail}` : ''}`));
const proof = (label: string, caught: boolean) => check(`proof: ${label}`, caught);
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : /\.tsx?$/.test(d.name) ? [`${dir}/${d.name}`] : []));

// --- The account lock: every charge path takes it (source check, with a planted fault) -------------------------------
/** Each place in a file that charges a balance (debit( or an insert into wallet_debits) without lockAccount before it, since the start of its transaction. */
function unlocked(file: string, text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/await debit\(|insert into studio\.wallet_debits/g)) {
    const at = m.index ?? 0;
    const begin = text.lastIndexOf('.begin(', at);
    const span = text.slice(begin < 0 ? 0 : begin, at);
    if (!/lockAccounts?\(/.test(span)) out.push(`${file}: a charge at ${at} without the account lock`);
  }
  return out;
}
const SRC = walk('src').filter((f) => !/\/wallet\/credits\.ts$/.test(f)).map((f) => ({ file: f, text: read(f) }));
const charging = SRC.filter((f) => /await debit\(|insert into studio\.wallet_debits/.test(f.text)).map((f) => f.file).sort();
check('the charge paths found are images, remix and paid generations', JSON.stringify(charging) === JSON.stringify(['src/lib/images/limits.ts', 'src/lib/remix/limits.ts', 'src/lib/wallet/paid.ts']), JSON.stringify(charging));
const problems = SRC.flatMap((f) => unlocked(f.file, f.text));
check('every charge path takes the account lock before it charges', problems.length === 0, problems.join('; '));
{
  const img = SRC.find((f) => f.file === 'src/lib/images/limits.ts')!;
  proof('an images charge without the lock is caught', unlocked(img.file, img.text.replace(/await lockAccount\(t, -fid\);/, '')).length === 1);
  const paid = SRC.find((f) => f.file === 'src/lib/wallet/paid.ts')!;
  proof('a paid charge without the lock is caught', unlocked(paid.file, paid.text.replace(/await lockAccounts\(t, accounts\);/, '')).length === 1);
}

// --- The database ----------------------------------------------------------------------------------------------------
// TEST_PG_URL (2026-12-05, Nate: "run test:paid 20 times against a real local Postgres"): a local Postgres server's
// superuser URL without a database, e.g. postgres://me@127.0.0.1:55432. The run makes a fresh database there (the
// cluster must hold no studio roles yet: scripts/test-paid-postgres.sh makes a throwaway cluster), applies main's
// migrations with psql, and connects as studio_writer. Never a production or shared server: only 127.0.0.1 is accepted.
// Without it: in-memory PGlite behind its socket server, as before.
const PG = process.env.TEST_PG_URL;
if (PG && !/^postgres:\/\/[^@/]+@127\.0\.0\.1:\d+$/.test(PG)) throw new Error('TEST_PG_URL must be postgres://<user>@127.0.0.1:<port>');
const migrations = readdirSync(path.join(ROOT, 'supabase/migrations')).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
let db: { query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<{ rows: T[] }> };
let stopDb: () => Promise<void>;
let url: string;
if (PG) {
  const DBN = `paid_test_${process.pid}`;
  const admin = postgres(`${PG}/postgres`, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database ${DBN}`);
  await admin.end();
  const { execFileSync } = await import('node:child_process');
  const psql = process.env.PSQL ?? 'psql';
  const run = (args: string[]) => execFileSync(psql, ['-X', '-q', '-v', 'ON_ERROR_STOP=1', `${PG}/${DBN}`, ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
  run(['-c', 'create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;']);
  for (const f of migrations) run(['-f', path.join(ROOT, 'supabase/migrations', f)]);
  run(['-c', 'alter role studio_writer login;']);
  const su = postgres(`${PG}/${DBN}`, { max: 1, onnotice: () => {} });
  db = { query: async (text, params = []) => ({ rows: (await su.unsafe(text, params as never[])) as never[] }) };
  stopDb = async () => { await su.end(); };
  url = `${PG.replace(/\/\/[^@]+@/, '//studio_writer@')}/${DBN}`;
} else {
  const lite = new PGlite();
  await lite.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;`);
  for (const f of migrations) await lite.exec(read(`supabase/migrations/${f}`));
  const PORT = 54341;
  const server = new PGLiteSocketServer({ db: lite, port: PORT, host: '127.0.0.1' });
  await server.start();
  db = lite as unknown as typeof db;
  stopDb = () => server.stop();
  url = `postgres://studio_writer@127.0.0.1:${PORT}/postgres`;
}
const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
await sql`set role studio_writer`;
type Sql = postgres.Sql;
const S = sql as unknown as Sql;
const { accountFor, balanceUsd, credit, creditBack } = await import('../src/lib/wallet/credits');
const { lockAccount } = await import('../src/lib/wallet/lock');
const paidLib = await import('../src/lib/wallet/paid');
const { charge, quote, recordRefund: recordRefundOn, claimVerified, addBack, isPaidItem } = paidLib;
const { topUpPlan } = await import('../src/lib/wallet/top-up-plan');
const noFids = async () => [] as number[];
const fidsAre = (fids: number[] | null) => async () => fids;
// Base, stood in for the refunds' own transactions: a receipt with USDC (or another token's) Transfer logs.
const USDC = IMAGES.prepaid.usdc;
const transferTopic = keccak256(toHex('Transfer(address,address,uint256)'));
const tlog = (token: string, to: string, units: bigint) => ({ address: token, data: encodeAbiParameters([{ type: 'uint256' }], [units]), topics: [transferTopic, pad(hex('00', 40) as `0x${string}`), pad(to as `0x${string}`)] });
const baseStub = (o: { logs?: unknown[]; status?: string; head?: bigint; missing?: boolean }) =>
  ({
    getTransactionReceipt: async () => {
      if (o.missing) throw new Error('not found');
      return { status: o.status ?? 'success', blockNumber: 100n, logs: o.logs ?? [] };
    },
    getBlockNumber: async () => o.head ?? 110n,
  }) as unknown as PublicClient;
/** A refund sent: $amount in USDC to the charge's wallet. */
let refundTo = '';
let refundUnits = 0n;
// After a refusal the database raised, one plain query first: the in-memory database's socket server (pglite-socket)
// intermittently answers the query right after an error wrongly (2026-12-05: 5 of 12 runs, the step after a refused
// refund; never on Postgres). Without this the refund checks fail at random.
const recordRefund = async (s: Sql | null, fid: number | null, body: { debitId?: unknown; txHash?: unknown }, client?: PublicClient) => {
  const r = await recordRefundOn(s, fid, body, client ?? baseStub({ logs: [tlog(USDC, refundTo, refundUnits)] }));
  if (r.status !== 200) await sql`select 1`;
  return r;
};
const E = EPHELION_PAID as unknown as { enabled: boolean; dailyCapUsd: number };
const hex = (s: string, n: number) => '0x' + Array.from({ length: n }, (_, i) => s[i % s.length]).join('');
let txn = 0;
const newTx = () => hex((++txn).toString(16).padStart(4, '0') + 'a', 64);
const fund = async (account: number, usd: number) => credit(S, account, { txHash: newTx(), token: 'USDC', amount: BigInt(Math.round(usd * 1e6)), usd, blockNumber: 100n });

// The same lock as the refund function: read from pg_locks inside the same transaction.
const held = async (tx: Sql) => JSON.stringify((await tx`select classid::text, objid::text from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() order by 1, 2`).map((r) => [r.classid, r.objid]));
const lockAcct = await accountFor(S, hex('1a', 40));
await fund(lockAcct, 1);
const [ld] = await sql`insert into studio.wallet_debits (account_id, usd, person, item, ref) values (${lockAcct}, 1, ${-lockAcct}, 'ephelion-entry', 'doing-fine') returning id::int as id`;
const ours = await S.begin(async (tx) => {
  await lockAccount(tx as unknown as Sql, lockAcct);
  return held(tx as unknown as Sql);
});
const theirs = await S.begin(async (tx) => {
  await tx`select studio.record_wallet_refund(${ld.id}, ${hex('1a', 40)}, ${newTx()}, 6786)`.catch(() => null);
  return held(tx as unknown as Sql);
}).catch(() => 'refused');
// record_wallet_refund raises (the charge isn't added back) after taking the lock, so read its lock without the raise:
const theirs2 = await S.begin(async (tx) => {
  await tx`select pg_advisory_xact_lock(hashtext('snowmoon.wallet.account'), ${lockAcct}::int)`;
  return held(tx as unknown as Sql);
});
check('lockAccount takes exactly the lock the refund function names', ours !== '[]' && ours === theirs2, `${ours} vs ${theirs2} (${theirs})`);
const fnText = (await db.query<{ src: string }>(`select prosrc as src from pg_proc where proname = 'record_wallet_refund'`)).rows[0].src;
check("the refund function's own lock is hashtext('snowmoon.wallet.account') on the account", /pg_advisory_xact_lock\(hashtext\('snowmoon\.wallet\.account'\), d\.account_id::int\)/.test(fnText));

// --- Charges ---------------------------------------------------------------------------------------------------------
E.enabled = false;
const w1 = await accountFor(S, hex('2b', 40));
check('switch off: nothing is charged', (await charge(S, -w1, 'ephelion-entry', 'doing-fine')).ok === false && (await charge(S, -w1, 'ephelion-entry', 'doing-fine') as { refusal?: string }).refusal === 'off');
E.enabled = true;
const r0 = await charge(S, -w1, 'ephelion-entry', 'doing-fine');
check('an empty balance: refused, with what is missing', !r0.ok && r0.refusal === 'balance' && r0.shortUsd === 1, JSON.stringify(r0));
const q0 = await quote(S, -w1, 'ephelion-picture', hex('2b', 40), noFids);
check('the quote for the paying wallet: price, balance, and exactly what is missing (the smallest payment is $0.01)', q0.payable && q0.priceUsd === 0.2 && q0.balanceUsd === 0 && q0.shortUsd === 0.2 && q0.payUsd === 0.2 && IMAGES.prepaid.minUsd === 0.01, JSON.stringify(q0));
await fund(w1, 0.35);
const q1 = await quote(S, -w1, 'ephelion-entry', hex('2b', 40), noFids);
check('the quote after a top-up: $0.65 missing', Math.abs(q1.shortUsd - 0.65) < 1e-9 && q1.payUsd === 0.65, JSON.stringify(q1));
await fund(w1, 0.65);
const c1 = await charge(S, -w1, 'ephelion-entry', 'doing-fine');
check('topped up exactly: the entry is charged $1.00 and the balance is 0', c1.ok && c1.usd === 1 && (await balanceUsd(S, w1)) === 0, JSON.stringify(c1));
const [row] = await sql`select person::float8 as person, item, ref, usd::float8 as usd from studio.wallet_debits where id = ${c1.ok ? c1.debitId : 0}`;
check('the charge records who, what and for which speech', row.person === -w1 && row.item === 'ephelion-entry' && row.ref === 'doing-fine' && row.usd === 1, JSON.stringify(row));
// Not made: added back, and trying again is free.
await addBack(S, c1.ok ? c1.debitId : 0, 'failed');
check('not made: the charge is added back', (await balanceUsd(S, w1)) === 1);
const c2 = await charge(S, -w1, 'ephelion-entry', 'doing-fine');
check('the retry spends the added-back money, so nothing is charged twice', c2.ok && (await balanceUsd(S, w1)) === 0);

// Refunds in the balance, and in the admin page's held totals.
const { defs, countSql } = await import('../src/lib/admin-activity-defs');
const heldTotal = async (id: string) => {
  const d = defs('x').find((x) => x.id === id)!;
  const rows = await db.query<{ n: number; total: boolean }>(countSql(d), [30]);
  return Number(rows.rows.find((r) => r.total)?.n ?? 0);
};
const w2 = await accountFor(S, hex('3c', 40));
await fund(w2, 1);
const c3 = await charge(S, -w2, 'ephelion-entry', 'the-last-five-years');
refundTo = hex('3c', 40);
refundUnits = 1_000_000n;
const heldBefore = await heldTotal('wallet_owed');
const holdingBefore = await heldTotal('wallet_holding');
check('a refund is refused while the charge is spent', (await recordRefund(S, 6786, { debitId: c3.ok ? c3.debitId : 0, txHash: newTx() })).status === 409);
const cb3 = await creditBack(S, c3.ok ? c3.debitId : 0, 'failed');
const seen3 = async () => JSON.stringify({ c3, creditBack: cb3, debit: (await db.query(`select id, account_id, usd::text from studio.wallet_debits where id = $1`, [c3.ok ? c3.debitId : 0])).rows, credits: (await db.query(`select debit_id, reason from studio.wallet_credits order by debit_id`)).rows, role: (await db.query(`select current_user`)).rows });
check('added back: the balance holds it again', (await balanceUsd(S, w2)) === 1, await seen3());
const heldMid = await heldTotal('wallet_owed');
check('the held total rose by the added-back $1.00', Math.abs(heldMid - heldBefore - 1) < 1e-6, `${heldBefore} -> ${heldMid}`);
check('a refund by someone who is not an admin: not found', (await recordRefund(S, 12345, { debitId: c3.ok ? c3.debitId : 0, txHash: newTx() })).status === 404);
check('a refund without a good transaction hash: refused', (await recordRefund(S, 6786, { debitId: c3.ok ? c3.debitId : 0, txHash: '0x12' })).status === 400);
const rf = await recordRefund(S, 6786, { debitId: c3.ok ? c3.debitId : 0, txHash: newTx() });
check('the admin records the refund: the balance is 0 again, sent to the balance’s own wallet', rf.status === 200 && rf.body.balanceUsd === 0 && rf.body.to === hex('3c', 40) && (await balanceUsd(S, w2)) === 0, JSON.stringify(rf));
check('the held total subtracts the refund (back where it was)', Math.abs((await heldTotal('wallet_owed')) - heldBefore) < 1e-6);
check('the accounts holding a balance subtract it too', (await heldTotal('wallet_holding')) === holdingBefore);
check('the same charge can’t be refunded twice', (await recordRefund(S, 6786, { debitId: c3.ok ? c3.debitId : 0, txHash: newTx() })).status === 409);
check('after the refund, the money can’t be charged again', (await charge(S, -w2, 'ephelion-entry', 'the-last-five-years')).ok === false);
// The other order: a charge spends the added-back money first; the refund then finds nothing to refund.
const w3 = await accountFor(S, hex('4d', 40));
await fund(w3, 0.2);
const c4 = await charge(S, -w3, 'ephelion-picture', 'doing-fine');
refundTo = hex('4d', 40);
refundUnits = 200_000n;
await creditBack(S, c4.ok ? c4.debitId : 0, 'dropped');
const c5 = await charge(S, -w3, 'ephelion-picture', 'doing-fine');
const rf2 = await recordRefund(S, 6786, { debitId: c4.ok ? c4.debitId : 0, txHash: newTx() });
check('charged again first: the refund is refused, the balance stays at 0, never below', c5.ok && rf2.status === 409 && (await balanceUsd(S, w3)) === 0, JSON.stringify({ c4, c5, rf2 }));
const neg = await db.query<{ n: number }>(`select count(*)::int as n from (select account_id, sum(u) b from (select account_id, usd u from studio.wallet_payments union all select account_id, -usd from studio.wallet_debits union all select account_id, usd from studio.wallet_credits union all select account_id, -usd from studio.wallet_refunds) y group by account_id) x where b < -0.000001`);
check('no balance is below zero', neg.rows[0].n === 0);

// The caps: 5 entries a person a day (net of add-backs), 10 pictures, and $25 across the site.
const w4 = await accountFor(S, hex('5e', 40));
await fund(w4, 20);
const five: boolean[] = [];
for (let i = 0; i < 5; i++) five.push((await charge(S, -w4, 'ephelion-entry', 'doing-fine')).ok);
const sixth = await charge(S, -w4, 'ephelion-entry', 'doing-fine');
check('5 paid entries a day; the 6th is refused', five.every(Boolean) && !sixth.ok && sixth.refusal === 'person-cap', JSON.stringify(sixth));
const [last] = await sql`select max(id)::int as id from studio.wallet_debits where account_id = ${w4} and item = 'ephelion-entry'`;
await creditBack(S, last.id, 'failed');
check('one added back (not made): the retry fits under the cap', (await charge(S, -w4, 'ephelion-entry', 'doing-fine')).ok);
const pics: boolean[] = [];
for (let i = 0; i < 10; i++) pics.push((await charge(S, -w4, 'ephelion-picture', 'doing-fine')).ok);
const p11 = await charge(S, -w4, 'ephelion-picture', 'doing-fine');
check('10 paid pictures a day; the 11th is refused', pics.every(Boolean) && !p11.ok && p11.refusal === 'person-cap');
const [tot] = await sql`select coalesce(sum(d.usd), 0)::float8 as usd from studio.wallet_debits d where d.item is not null and not exists (select 1 from studio.wallet_credits c where c.debit_id = d.id)`;
E.dailyCapUsd = tot.usd + 0.5;
const w5 = await accountFor(S, hex('6f', 40));
await fund(w5, 5);
const siteFull = await charge(S, -w5, 'ephelion-entry', 'doing-fine');
check('the site-wide cap counts everyone’s paid charges that day', !siteFull.ok && siteFull.refusal === 'site-cap', JSON.stringify(siteFull));
E.dailyCapUsd = 25;
check('under the site-wide cap again, the same charge goes through', (await charge(S, -w5, 'ephelion-entry', 'doing-fine')).ok);

// A Farcaster person spends a linked wallet's balance; Lens/Bluesky need a wallet first.
const FID = 2147483646;
const w6 = await accountFor(S, hex('7a', 40));
await sql`insert into studio.wallet_links (account_id, fid, how) values (${w6}, ${FID}, 'verified')`;
await fund(w6, 0.2);
const c6 = await charge(S, FID, 'ephelion-picture', 'doing-fine');
const [r6] = await sql`select account_id::int as a, person::float8 as p from studio.wallet_debits where id = ${c6.ok ? c6.debitId : 0}`;
check('a Farcaster person pays from the wallet linked to their account, recorded as theirs', c6.ok && r6.a === w6 && r6.p === FID && (await balanceUsd(S, w6)) === 0, JSON.stringify(r6));
check('a Farcaster person with no linked wallet: connect one first', ((await charge(S, 2147483645, 'ephelion-picture', 'doing-fine')) as { refusal?: string }).refusal === 'no-wallet');
check('a Lens or Bluesky account: connect a wallet first', ((await charge(S, -1_000_000_007, 'ephelion-picture', 'doing-fine')) as { refusal?: string }).refusal === 'no-wallet');

// Paying from a wallet verified on the Farcaster account.
const usdcPaid = async () => ({ ok: true as const, token: 'USDC' as const, amount: 1_000_000n, usd: 1, blockNumber: 100n });
const linkedTo = (fid: number | null) => fidsAre(fid === null ? [] : [fid]);
const vAddr = hex('8b', 40);
const v1 = await claimVerified(S, FID, { txHash: newTx(), address: vAddr }, { read: usdcPaid, fidsFor: linkedTo(FID) });
const vAcct = await accountFor(S, vAddr);
check('a payment from a wallet verified on the account is added to that wallet’s balance', v1.status === 200 && v1.body.added === 1 && (await balanceUsd(S, vAcct)) === 1, JSON.stringify(v1));
const vTx = newTx();
await claimVerified(S, FID, { txHash: vTx, address: vAddr }, { read: usdcPaid, fidsFor: linkedTo(FID) });
{
  // In words, never the bare code (2026-12-05); "already" carries the balance, and the top-up goes on as paid.
  const twice = await claimVerified(S, FID, { txHash: vTx, address: vAddr }, { read: usdcPaid, fidsFor: linkedTo(FID) });
  check('the same payment twice: added once, said in words, with the balance', twice.status === 409 && twice.body.reason === 'already' && twice.body.error === 'That payment was already added.' && typeof twice.body.balanceUsd === 'number', JSON.stringify(twice));
  const notMine = await claimVerified(S, FID, { txHash: newTx(), address: vAddr }, { read: async () => ({ ok: false as const, why: 'not-from-you' as const }), fidsFor: linkedTo(FID) });
  check('a refused verified-wallet claim says why in words', notMine.status === 422 && notMine.body.error === 'That payment came from a different wallet than the one signed in.' && notMine.body.reason === 'not-from-you', JSON.stringify(notMine));
  const tu = read('src/components/top-up.tsx');
  const cl = read('src/lib/wallet/client.ts');
  check('"already added" after a lost answer goes on as paid, never offers paying again', /e\.reason === 'already'\) \{\s*setSent\(null\);\s*setNote\(voice \? W\.paidVoice : W\.paid\);\s*onPaid\(\);\s*return;/.test(tu) && (cl.match(/forgetsPending\(out\.reason\), out\.reason\)/g) ?? []).length === 2);
}
check('a wallet verified on someone else’s account: refused, nothing added', (await claimVerified(S, 2147483645, { txHash: newTx(), address: hex('9c', 40) }, { read: usdcPaid, fidsFor: linkedTo(42) })).status === 403);
check('signed out: 401', (await claimVerified(S, null, { txHash: newTx(), address: vAddr }, { read: usdcPaid, fidsFor: linkedTo(FID) })).status === 401);
E.enabled = false;
check('switch off: not found', (await claimVerified(S, FID, { txHash: newTx(), address: vAddr }, { read: usdcPaid, fidsFor: linkedTo(FID) })).status === 404);
E.enabled = true;

// 1. The top-up checks the connected wallet before sending anything (owner, 2026-11-25).
{
  const stranger = hex('ab', 40);
  const q = await quote(S, FID, 'ephelion-entry', stranger, fidsAre([42]));
  check('a wallet not verified on this Farcaster account: the quote says it can’t pay', q.payable === false && q.why === 'not-yours' && q.payUsd === 0, JSON.stringify(q));
  const plan = topUpPlan({ ...q, extraUsd: 5 }, 5);
  check('…and the panel sends nothing, with words saying so', !plan.send && /nothing was sent/.test(plan.note), JSON.stringify(plan));
  check('a wallet Neynar can’t check just now: nothing is sent either', topUpPlan({ ...(await quote(S, FID, 'ephelion-entry', stranger, fidsAre(null))), extraUsd: 0 }, 0).send === false);
  check('a wallet account paying from another wallet: refused', (await quote(S, -w1, 'ephelion-entry', stranger, noFids)).payable === false);
  check('a Lens or Bluesky account: refused', (await quote(S, -1_000_000_007, 'ephelion-entry', hex('2b', 40), noFids)).payable === false);
  const unlinkedYet = hex('cd', 40);
  const qv = await quote(S, FID, 'ephelion-picture', unlinkedYet, fidsAre([FID]));
  check('a wallet verified on the account but not yet linked: it can pay, and nothing is written yet', qv.payable && qv.payUsd === 0.2 && Number((await sql`select count(*)::int as n from studio.wallet_accounts where address = ${unlinkedYet}`)[0].n) === 0, JSON.stringify(qv));
  const client = read('src/lib/wallet/client.ts');
  const body = client.slice(client.indexOf('export async function payTopUp'));
  const plansFirst = (b: string) => /topUpQuote\(/.test(b) && b.indexOf('topUpPlan(') >= 0 && b.indexOf('topUpPlan(') < b.indexOf('sendOnBase(') && /if \(!plan\.send\) throw/.test(b);
  check('payTopUp asks about the connected wallet and plans before it sends', plansFirst(body));
  proof('a payTopUp that sends first and checks after is caught', !plansFirst("const hash = await sendOnBase(x); const plan = topUpPlan(await topUpQuote(i, a), 0); if (!plan.send) throw e;"));
}
// 2. The quote is for the wallet that will pay, not the best-balance wallet.
{
  const fid2 = 2147483640;
  const a = await accountFor(S, hex('e1', 40));
  const b = await accountFor(S, hex('e2', 40));
  await sql`insert into studio.wallet_links (account_id, fid, how) values (${a}, ${fid2}, 'verified'), (${b}, ${fid2}, 'verified')`;
  await fund(a, 0.9);
  await fund(b, 0.1);
  const qb = await quote(S, fid2, 'ephelion-entry', hex('e2', 40), noFids);
  check('the quote uses the connected wallet’s own balance: $0.10 held, $0.90 missing', qb.payable && qb.balanceUsd === 0.1 && Math.abs(qb.shortUsd - 0.9) < 1e-9 && Math.abs(qb.payUsd - 0.9) < 1e-9, JSON.stringify(qb));
  await fund(b, qb.payUsd);
  const cb = await charge(S, fid2, 'ephelion-entry', 'doing-fine');
  check('paying exactly that, the charge goes through', cb.ok, JSON.stringify(cb));
  check('what’s missing is rounded up to one USDC unit', paidLib.usdcUp(0.1234561) === 0.123457 && paidLib.usdcUp(0.65) === 0.65 && paidLib.usdcUp(-1) === 0);
  // The $0.01 minimum (Nate, 2026-12-05): a balance a micro-dollar short sends $0.01, never less; it then pays.
  const c = await accountFor(S, hex('e9', 40));
  await sql`insert into studio.wallet_links (account_id, fid, how) values (${c}, ${fid2}, 'verified')`;
  await fund(c, 0.999999);
  const qt = await quote(S, fid2, 'ephelion-entry', hex('e9', 40), noFids);
  check('a micro-dollar missing: the quote asks for $0.01 (the smallest payment added), not $0.000001', qt.payable && Math.abs(qt.shortUsd - 0.000001) < 1e-12 && qt.payUsd === 0.01, JSON.stringify(qt));
  check('the plan never sends less than $0.01', (topUpPlan({ ...qt, extraUsd: 0 }, 0) as { usd?: number }).usd === 0.01 && (topUpPlan({ ...qt, payUsd: 0.004, extraUsd: 0 }, 0) as { usd?: number }).usd === 0.01 && (topUpPlan({ ...qt, payUsd: 0.65, extraUsd: 0 }, 0) as { usd?: number }).usd === 0.65);
}
// 4. Only real items; no account row for a wallet that isn't the person's.
check('only the priced items are items ("constructor" is not)', isPaidItem('ephelion-entry') && isPaidItem('ephelion-picture') && !isPaidItem('constructor') && !isPaidItem('toString') && !isPaidItem('__proto__'));
proof('the old check let "constructor" through', 'constructor' in EPHELION_PAID.prices);
check('the quote route checks the item with isPaidItem', /isPaidItem\(item\)/.test(read('src/app/api/paid/quote/route.ts')) && !/in EPHELION_PAID\.prices/.test(read('src/app/api/paid/quote/route.ts')));
{
  const nobody = hex('fa', 40);
  const r = await claimVerified(S, FID, { txHash: newTx(), address: nobody }, { read: usdcPaid, fidsFor: fidsAre([42]) });
  const made = Number((await sql`select count(*)::int as n from studio.wallet_accounts where address = ${nobody}`)[0].n);
  check('a claim from a wallet that isn’t the person’s: refused, and no wallet account is made for it', r.status === 403 && made === 0, `${r.status} ${made}`);
}
// The refund's own transaction, read on Base: a confirmed USDC transfer to the balance's wallet for at least the charge.
{
  const wr = await accountFor(S, hex('5f', 40));
  await fund(wr, 1);
  const cr = await charge(S, -wr, 'ephelion-entry', 'doing-fine');
  await creditBack(S, cr.ok ? cr.debitId : 0, 'failed');
  const to = hex('5f', 40);
  const tryRefund = (client: PublicClient) => recordRefundOn(S, 6786, { debitId: cr.ok ? cr.debitId : 0, txHash: newTx() }, client);
  const wrong = await tryRefund(baseStub({ logs: [tlog(USDC, hex('99', 40), 1_000_000n)] }));
  check('refund: USDC sent to another wallet is refused', wrong.status === 422 && wrong.body.reason === 'not-to-wallet', JSON.stringify(wrong));
  const little = await tryRefund(baseStub({ logs: [tlog(USDC, to, 999_999n)] }));
  check('refund: less than the charge is refused', little.status === 422 && little.body.reason === 'too-little', JSON.stringify(little));
  const pending = await tryRefund(baseStub({ logs: [tlog(USDC, to, 1_000_000n)], head: 101n }));
  check('refund: not yet confirmed is refused', pending.status === 409 && pending.body.reason === 'pending', JSON.stringify(pending));
  const failed = await tryRefund(baseStub({ logs: [tlog(USDC, to, 1_000_000n)], status: 'reverted' }));
  check('refund: a failed transaction is refused', failed.status === 422 && failed.body.reason === 'failed', JSON.stringify(failed));
  const notUsdc = await tryRefund(baseStub({ logs: [tlog(hex('77', 40), to, 1_000_000n)] }));
  check('refund: another token is refused', notUsdc.status === 422 && notUsdc.body.reason === 'not-usdc', JSON.stringify(notUsdc));
  const missing = await tryRefund(baseStub({ missing: true }));
  check('refund: a transaction not on Base is refused', missing.status === 409 && missing.body.reason === 'not-found', JSON.stringify(missing));
  check('none of those was recorded', Number((await sql`select count(*)::int as n from studio.wallet_refunds where debit_id = ${cr.ok ? cr.debitId : 0}`)[0].n) === 0);
  const split = await tryRefund(baseStub({ logs: [tlog(USDC, to, 600_000n), tlog(USDC, to, 400_000n)] }));
  check('refund: a confirmed USDC transfer to the wallet for at least the charge (two logs adding up) is recorded', split.status === 200 && (await balanceUsd(S, wr)) === 0, JSON.stringify(split));
}

// Paid voice calls: their own pool; the free daily number of conversions doesn't stop a paid entry.
const { refusal } = await import('../src/lib/voice/costs');
await sql`insert into studio.voice_asks (fid) values (${FID}), (${FID}), (${FID})`;
check('free: a third whole take today is refused', (await refusal(S, FID, 100, true, 'free')) !== null);
check('paid: the same take is allowed (the paid entry cap counts it)', (await refusal(S, FID, 100, true, 'prepaid')) === null);
await sql`insert into studio.voice_costs (kind, model, funded, verdict, calls, seconds, credits, estimated_credits, cost_usd) values ('convert', 'eleven_multilingual_sts_v2', 'prepaid', 'ok', 1, 64, 704, 710, 0.128)`;
check('paid voice costs are kept apart', Number((await sql`select count(*)::int as n from studio.voice_costs where funded = 'prepaid'`)[0].n) === 1);

// P7: nothing orders or scores by payment in the new code.
for (const f of ['src/lib/wallet/paid.ts', 'src/components/admin-payments.tsx', 'src/components/top-up.tsx']) {
  const t = read(f);
  check(`${f}: no ordering or scoring by amount`, ![...t.matchAll(/order by[^`'"]{0,200}|\.sort\([^)]{0,200}\)/gi)].some((m) => /\b(amount|usd|cost_usd|price)\b/i.test(m[0])));
}

// After the payment left the wallet (Nate, 2026-12-05): the panel re-checks that same transaction, never a new payment;
// "Our error" says not to pay again.
{
  const { PAID_WORDING } = await import('../src/lib/wallet/paid-wording');
  const tu = read('src/components/top-up.tsx');
  const recheck = tu.slice(tu.indexOf('const recheck = async'), tu.indexOf('};', tu.indexOf('const recheck = async')));
  check('top-up: the sent transaction is kept (onSent), and once sent only "Check again" shows, never the pay buttons', /payTopUp\(\{[^}]*onSent: setSent/.test(tu) && tu.indexOf('{sent ? (') >= 0 && tu.indexOf('{sent ? (') < tu.indexOf('W.payMissing(') && /onClick=\{\(\) => void recheck\(sent\)\}/.test(tu));
  check('top-up: "Check again" asks about the same transaction (claim or claimVerifiedPayment with its hash), and never pays', /claimVerifiedPayment\(hash, address\) : claim\(hash\)/.test(recheck) && !/payTopUp|sendOnBase/.test(recheck));
  check('top-up: a payment Base says failed, or a final answer, lets the person pay again', /e\.why === 'pay-failed' \|\| e\.final\)\) setSent\(null\)/.test(tu));
  check('#285 reread (Nate, 2026-12-05): his changes, and the voice challenge says "ready", not "made"', PAID_WORDING.payMore(5, 5.5) === 'Pay $5.50 ($5.00 stays in your balance)' && PAID_WORDING.siteCap === 'Paid generations have reached today’s limit for everyone. They come back at 00:00 UTC.' && PAID_WORDING.howVoice === 'Paid in USDC on Base from your wallet. Then your generation is ready straight away.' && PAID_WORDING.paidVoice === 'Paid. Your generation is ready.' && /voice \? W\.howVoice : W\.how/.test(tu) && (tu.match(/voice \? W\.paidVoice : W\.paid\)/g) ?? []).length === 3 && /const voice = item === 'ephelion-entry' \|\| item === 'ephelion-again';/.test(tu));
  check('"Our error" says not to pay again (Nate\'s words, 2026-12-05)', PAID_WORDING.wallet.server === 'Something went wrong on our side. If your wallet shows the payment as sent, don’t pay again: reload to check your balance, or write to us.');
}
// ETH (Nate, 2026-12-05): sent only through SnowmoonEthPay's pay(), never straight to payTo; priced, and the price's
// age checked, before the wallet is asked for anything.
{
  const cl = read('src/lib/wallet/client.ts');
  const send = cl.slice(cl.indexOf('async function sendOnBase'), cl.indexOf('\n}\n', cl.indexOf('async function sendOnBase')));
  check('ETH goes through the payment contract\'s pay(), never a plain send to the address', /writeContract\(\{ account, address: ethPay, abi: ETH_PAY, functionName: 'pay', value \}\)/.test(send) && !/sendTransaction/.test(send));
  check('ETH is priced (fresh, at most an hour old) with the headroom before the wallet is asked', send.indexOf('priceFresh(') >= 0 && send.indexOf('weiFor(opts.usd, feed[1], IMAGES.prepaid.ethHeadroom)') >= 0 && send.indexOf('priceFresh(') < send.indexOf('wallet.writeContract('));
  const tu = read('src/components/top-up.tsx');
  check('the top-up offers USDC or ETH only when the payment contract is set, and sends the chosen one', /const ethOn = Boolean\(IMAGES\.prepaid\.ethPay\)/.test(tu) && /\{ethOn && \(/.test(tu) && /payTopUp\(\{ item, extraUsd, token,/.test(tu));
}
// Never a blank top-up (2026-12-06, Nate's phone: a wallet-only sign-in tapped Buy and saw nothing). The browser
// states themselves are checked at phone width by scripts/ephelion-screens.ts --only=topup.
{
  const ca = read('src/lib/client-auth.ts');
  const routes = ca.slice(ca.indexOf('const WALLET_ROUTES = ['), ca.indexOf('];', ca.indexOf('const WALLET_ROUTES = [')));
  check('a wallet sign-in\'s token goes to /api/paid/ (the quote was sent signed out, answered 401, and the panel stayed blank)', routes.includes("'/api/paid/'"));
  const { PAID_WORDING: PW2 } = await import('../src/lib/wallet/paid-wording');
  const tu = read('src/components/top-up.tsx');
  check('the top-up says what it waits for (the wallet, then the price) and why it stopped, never nothing', /phase\.at === 'wallet' \? W\.waiting : phase\.at === 'quote' \? W\.gettingPrice : phase\.at === 'stopped' \? phase\.why/.test(tu) && !/return note \? <p role="status" className="ic-note">\{note\}<\/p> : null;/.test(tu));
  check('the wallet has 45 seconds; then "didn\'t answer", with Try again that asks again', /export const WALLET_WAIT_MS = 45_000;/.test(tu) && /setPhase\(\{ at: 'stopped', why: W\.walletTimeout \}\)/.test(tu) && /onClick=\{\(\) => setAttempt\(\(n\) => n \+ 1\)\}/.test(tu) && /\[item, attempt\]/.test(tu));
  check('a refused quote shows the server\'s sentence, else "isn\'t available right now"; no payTo says so too', /why: answer\.error \?\? W\.unavailable/.test(tu) && /if \(!got\.payTo\) return setPhase\(\{ at: 'stopped', why: W\.unavailable \}\)/.test(tu));
  const qr = read('src/app/api/paid/quote/route.ts');
  check('the quote route refuses in sentences (no "Sign in", "Not found", "No database")', !/error: '(Sign in|Not found|Bad request|No database)'/.test(qr) && (qr.match(/W\.unavailable/g) ?? []).length === 3 && /W\.signInAgain/.test(qr));
  const ep = read('src/components/ephelion-pay.tsx');
  check('the Pay panel: its status and the top-up directly under the button; a fresh top-up on every tap', ep.indexOf('data-slot="pay-status"') < ep.lastIndexOf('data-slot="pay-needs"') && ep.indexOf('<TopUp key={topUpRun}') < ep.lastIndexOf('data-slot="pay-needs"') && ep.indexOf('data-slot="pay-status"') > ep.indexOf('data-slot="pay"') && /setTopUpRun\(\(n\) => n \+ 1\)/.test(ep));
  const rec = read('src/components/ephelion-recorder.tsx');
  check('a Farcaster payer\'s top-up is added through claim-verified (claim takes only a wallet sign-in)', (rec.match(/<EphelionPay /g) ?? []).length === (rec.match(/verified=\{via === 'farcaster'\}/g) ?? []).length && (rec.match(/verified=\{via === 'farcaster'\}/g) ?? []).length >= 2 && /verified=\{verified\}/.test(ep));
  check('the new lines (DRAFT for Nate\'s reread)', PW2.gettingPrice === 'Getting the price…' && PW2.walletTimeout === 'Your wallet didn’t answer. Open it, then try again.' && PW2.unavailable === 'Paying isn’t available right now. Try again in a moment.' && PW2.signInAgain === 'Sign in again to pay.');
}

// Nate's phone test (2026-12-06): "to Lum" out of the voice line; the pay button on screen; and the wallet's balances
// on Base checked before it is asked to send. The browser cases (enough, short on USDC, short on ETH for the fee, the
// check failing; the button on screen at 390 px) run in scripts/ephelion-screens.ts --only=topup.
{
  const { judgeFit, feeFor, usdcText, ethAmountText } = await import('../src/lib/wallet/fits');
  const { PAID_WORDING: PW3 } = await import('../src/lib/wallet/paid-wording');
  const fee = feeFor(50_000n, 121_000_000n, 1_000_000_000n);
  check('fits: the fee is the gas plus a fifth at the max fee per gas, plus the L1 data fee', fee === 60_000n * 121_000_000n + 1_000_000_000n, String(fee));
  check('fits: enough USDC and ETH for the fee', judgeFit({ token: 'USDC', amount: 1_000_000n, usdcBalance: 5_000_000n, ethBalance: 10n ** 15n, feeWei: fee }).ok);
  const u = judgeFit({ token: 'USDC', amount: 1_000_000n, usdcBalance: 400_000n, ethBalance: 10n ** 15n, feeWei: fee });
  check('fits: short on USDC, with what it has and needs', !u.ok && u.short === 'usdc' && u.have === 400_000n && u.need === 1_000_000n);
  const g = judgeFit({ token: 'USDC', amount: 1_000_000n, usdcBalance: 5_000_000n, ethBalance: 10n ** 12n, feeWei: fee });
  check('fits: enough USDC but short on ETH for the fee (not just "more than zero")', !g.ok && g.short === 'gas' && g.have === 10n ** 12n && g.need === fee);
  check('fits: exactly enough is enough (USDC and fee)', judgeFit({ token: 'USDC', amount: 1_000_000n, usdcBalance: 1_000_000n, ethBalance: fee, feeWei: fee }).ok);
  const e = judgeFit({ token: 'ETH', amount: 4n * 10n ** 14n, usdcBalance: 0n, ethBalance: 4n * 10n ** 14n, feeWei: fee });
  check('fits: ETH (for when it is offered) needs the amount plus the fee', !e.ok && e.short === 'eth' && e.need === 4n * 10n ** 14n + fee);
  check('fits: amounts on screen: a balance rounded down, a need rounded up', usdcText(400_000n) === '0.40' && usdcText(999_999n, true) === '1.00' && usdcText(1_000_001n, true) === '1.01' && ethAmountText(10n ** 12n) === '0.000001' && ethAmountText(7_261_000_000_000n, true) === '0.000008' && ethAmountText(1n, true) === '0.000001');
  check('the lines (DRAFT for Nate\'s reread)', PW3.usdcShort('0.40', '1.00') === 'This wallet has 0.40 USDC on Base; this payment needs 1.00 USDC. Nothing was sent.' && PW3.gasShort('0.000001', '0.000008') === 'This wallet has 0.000001 ETH on Base for the network fee; it needs about 0.000008 ETH. Nothing was sent.' && PW3.unchecked === 'We couldn’t check this wallet’s balance on Base. You can try anyway.' && PW3.tryAnyway === 'Try anyway' && PW3.howVoice === 'Paid in USDC on Base from your wallet. Then your generation is ready straight away.');
  const cl = read('src/lib/wallet/client.ts');
  const send = cl.slice(cl.indexOf('async function sendOnBase'), cl.indexOf('\n}\n', cl.indexOf('async function sendOnBase')));
  check('the order: balances first; USDC short said without estimating; the fee estimated only when the USDC covers it, with a fixed gas limit if that fails', (() => {
    const i = send.indexOf('const [usdcBalance, ethBalance] = await Promise.all(');
    const short = send.indexOf('if (usdcBalance < amount) return judgeFit(');
    const est = send.indexOf('reader.estimateContractGas(');
    return i > 0 && short > i && est > short && /\.catch\(\(\) => USDC_TRANSFER_GAS\)/.test(send) && !/Promise\.all\(\[[^\]]*estimateContractGas/.test(send);
  })());
  check('the check runs on Base before the wallet is asked to send, and stops it when short or unchecked', send.indexOf('judgeFit(') > 0 && send.indexOf('judgeFit(') < send.indexOf('wallet.writeContract(') && /if \(Number\(await p\.request\(\{ method: 'eth_chainId' \}\)\) !== base\.id\) return null;/.test(send) && /throw new WalletError\('server', PAID_WORDING\.unchecked, false, 'unchecked'\)/.test(send));
  check('the top-up asks for the check; "Try anyway" sends the same choice without it', /check: true, skipCheck: opts\.skipCheck/.test(cl) && /onClick=\{\(\) => void go\(unchecked, true\)\}/.test(read('src/components/top-up.tsx')));
  const tu = read('src/components/top-up.tsx');
  check('once the price is in, the first pay button is scrolled into view and focus moves to the panel', /firstPayRef\.current\?\.scrollIntoView\(\{ block: 'center' \}\)/.test(tu) && /panelRef\.current\?\.focus\(\{ preventScroll: true \}\)/.test(tu) && /ref=\{firstPayRef\}/.test(tu) && /ref=\{panelRef\} tabIndex=\{-1\}/.test(tu));
}

// Recording needs a way to convert it (Nate, 2026-12-06): one rule (convertWay) for the Record step, the Listen line and
// "Make it his voice"; the free try's refusals point to buying while paying is open. Browser cases at 390 px:
// scripts/ephelion-screens.ts --only=gate.
{
  const rec = read('src/components/ephelion-recorder.tsx');
  check('convertWay: admins and testers (no eligibility), then the free try only if it qualifies and is unused, then a paid generation, then "unknown", else none', /const convertWay: 'insider' \| 'unknown' \| 'free' \| 'paid' \| 'none' = !s\.eligibility\s*\? 'insider'\s*: s\.eligibility\.eligible === true && s\.eligibility\.whole\s*\? 'free'\s*: s\.paid\?\.open && \(s\.paid\.left\?\.wholes \?\? 0\) > 0\s*\? 'paid'\s*: s\.eligibility\.eligible === 'unknown'\s*\? 'unknown'\s*: 'none';/.test(rec));
  check('on Record and Listen with no way to convert, the top card gives way to the pay step (one Buy, where it is used)', /\{step >= 3 && convertWay === 'none' \? null : eligibilityCard\}/.test(rec));
  check('the Record step: the pay step in place of the record button when none (and no recording in progress or kept)', /convertWay === 'none' && state === 'ready' \? \(\s*<div className="er-card er-record-pay" data-slot="record-pay">/.test(rec) && (rec.match(/\{recordOrPay\}/g) ?? []).length === 2 && !/\{recButton\}/.test(rec));
  check('the Listen line: free only if it qualifies and is unused, paid with its count, none with Buy right there; "Make it his voice" waits when none', /convertWay === 'free' \? \(\s*<p className="er-kicker" data-slot="free-try" data-way="free">\{FT\.line\}<\/p>/.test(rec) && /data-way="paid">\{PAY\.ready\(s\.paid!\.left!\.wholes\)\}/.test(rec) && /data-way="none">\s*<p className="er-kicker">\{PAY\.convertNeeds\}<\/p>\s*\{buyGeneration\}/.test(rec) && /\(convertWay === 'none' && again !== 'yes'\)/.test(rec) && !/s\.freeTry\.whole \? FT\.line/.test(rec));
  const FTm = await import('../src/lib/voice/free-try');
  const { FREE_TRY_LINES } = await import('../src/lib/voice/free-try-wording');
  check('the free try\'s refusals point to buying while paying is open, never "open soon"', FTm.usedRefusal('whole', true, true) === FREE_TRY_LINES.wholeUsedPaid && FTm.usedRefusal('sentence', true, true) === 'You’ve redone the 3 sentences your free try includes. Buy an extra generation to redo more.' && !/open soon/.test(FTm.usedRefusal('whole', true, true) + FTm.usedRefusal('sentence', true, true)) && /open soon/.test(FTm.usedRefusal('sentence', true, false)));
  const { PAY_LINES } = await import('../src/lib/voice/pay-wording');
  check('the new lines (DRAFT for Nate\'s reread)', PAY_LINES.recordNeeds === 'This account has no free try and no paid generation, so a recording can’t be turned into his voice yet. Buy an extra generation to record, or use another account.' && PAY_LINES.convertNeeds === 'Turning this recording into his voice needs an extra generation.');
}

// ETH, in the same order as USDC (Nate, 2026-12-06): the balance first, the gas for pay() estimated only when the
// balance covers the amount (else, or on failure, a fixed limit), then the amount plus the fee; "to Lum" out.
{
  const cl = read('src/lib/wallet/client.ts');
  const send = cl.slice(cl.indexOf('async function sendOnBase'), cl.indexOf('\n}\n', cl.indexOf('async function sendOnBase')));
  const eth = send.slice(send.indexOf("opts.token === 'ETH' && ethPay) {"));
  check('ETH: the balance first; the gas estimated only when it covers the amount, else a fixed limit; then the amount plus the fee; before the wallet is asked', eth.indexOf('reader.getBalance({ address: account })') > 0 && /ethBalance >= value \? await reader\.estimateContractGas\(\{ account, address: ethPay, abi: ETH_PAY, functionName: 'pay', value \}\)\.catch\(\(\) => ETH_PAY_GAS\) : ETH_PAY_GAS/.test(eth) && /judgeFit\(\{ token: 'ETH', amount: value/.test(eth) && send.indexOf("opts.token === 'ETH' && ethPay) {") < send.indexOf('wallet.writeContract('));
  const { PAID_WORDING: PW4 } = await import('../src/lib/wallet/paid-wording');
  check('#287 lines: the ETH pay line without "to Lum"; ETH short (DRAFT)', PW4.howEth === 'Paid in ETH on Base from your wallet, through our payment contract.' && PW4.ethShort('0.0001', '0.000412') === 'This wallet has 0.0001 ETH on Base; this payment and its network fee need about 0.000412 ETH. Nothing was sent.' && !/to Lum/.test(PW4.howEth + PW4.howVoice));
}

// The top-up panel says what the wallet said in words, never its code (2026-12-05: "no-wallet" on screen).
{
  const { PAID_WORDING } = await import('../src/lib/wallet/paid-wording');
  const whys = [...read('src/lib/wallet/client.ts').matchAll(/why: ('[^)]+?)\)?, message/g)][0]?.[1].split('|').map((x) => x.trim().replace(/'/g, '')) ?? [];
  const tu = read('src/components/top-up.tsx');
  check('top-up: every wallet error code has its own line, and the panel never shows a bare code', whys.length >= 5 && whys.every((w) => typeof (PAID_WORDING.wallet as Record<string, string>)[w] === 'string' && (PAID_WORDING.wallet as Record<string, string>)[w].length > 10) && !/setNote\([^)]*\.message\)/.test(tu) && (tu.match(/setNote\(walletErrorText\(e\)\)/g) ?? []).length === 2 && /setPhase\(\{ at: 'stopped', why: walletErrorText\(e\) \}\)/.test(tu), whys.join(','));
}

await sql.end();
await stopDb();
if (failures.length) {
  console.error(`paid tests FAILED (${failures.length}):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`paid tests passed: ${passed} checks (the account lock, refunds in the balance, charges and caps, verified wallets, refunds by admins, paid voice)`);
process.exit(0);
