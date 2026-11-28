/**
 * Expected refusals in the PGlite-backed tests (written by an agent, Claude by Anthropic).
 *
 * The tests serve one PGlite session to postgres.js through PGLiteSocketServer. After a Postgres error on that socket
 * (a refusal the test expects), the first parameterised query can come back with an empty answer, and only later ones
 * are right (seen 2026-10-31 in test:challenge, and 2026-11-28 in test:voice's TH, where it made a "nothing changed"
 * check read nothing). Real Postgres answers each statement with its own result; this is the stand-in's quirk, not the
 * site's.
 *
 * So every expected refusal goes through expectRefusal(), which settles the connection afterwards and checks it is back
 * in step before the test's next check reads anything. If it isn't, the run fails loudly instead of a later check
 * passing on a wrong (empty) answer.
 */

/** Any postgres.js tagged-template client (the tests type theirs differently). */
type Tagged = (strings: TemplateStringsArray, ...values: number[]) => PromiseLike<readonly unknown[]>;

export const OUT_OF_STEP = 'PGlite connection out of step after a refusal';

const nOf = (rows: readonly unknown[]): unknown => (rows[0] as { n?: unknown } | undefined)?.n;

/**
 * Two parameterised queries (the extended protocol, as the tests' own reads use; a bare `select 1` doesn't take the
 * stray answer). The first may get the stray empty answer: it must be empty or its own 0. The second must answer its
 * own 1. A shifted connection (each query getting the one before's answer) fails the second, since the first's answer
 * is 0.
 */
export async function settleAfterRefusal(sql: Tagged): Promise<void> {
  const first = await sql`select ${0}::int as n`;
  if (first.length !== 0 && nOf(first) !== 0) throw new Error(`${OUT_OF_STEP}: the settling query got ${JSON.stringify(first)}`);
  const second = await sql`select ${1}::int as n`;
  if (second.length !== 1 || nOf(second) !== 1) throw new Error(`${OUT_OF_STEP}: select $1::int as n with 1 got ${JSON.stringify(second)}`);
}

/**
 * Runs something the test expects to be refused, then settles the connection (whether or not it was refused).
 * Returns whether it threw, and what.
 */
export async function expectRefusal(sql: Tagged, run: () => Promise<unknown>): Promise<{ refused: boolean; error: unknown }> {
  let refused = false;
  let error: unknown = null;
  try {
    await run();
  } catch (e) {
    refused = true;
    error = e;
  }
  await settleAfterRefusal(sql);
  return { refused, error };
}

type Handler = (r: Request, c?: unknown) => Promise<Response>;

/**
 * A route module whose handlers settle the test's connection after any refusal (a 4xx or 5xx answer). The route's own
 * refusal can come from a Postgres error on the same PGlite session, and the test's next read then got an empty answer
 * (test:voice TK, a 409 then `count(*)` read nothing, 2026-11-28).
 */
export function settlingRoutes<M extends Record<string, unknown>>(sql: Tagged, mod: M): M {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(mod)) {
    out[k] = typeof v !== 'function' ? v : async (r: Request, c?: unknown) => {
      const res = await (v as Handler)(r, c);
      if (res.status >= 400) await settleAfterRefusal(sql);
      return res;
    };
  }
  return out as M;
}
