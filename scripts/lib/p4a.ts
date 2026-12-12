/**
 * P4a ("No model output is published without a signed-in person's action"), as a pure function over
 * source text so scripts/test-agents.ts can prove it on planted routes. Used by scripts/check-principles.ts.
 *
 * A write route (POST, PUT, PATCH, DELETE under src/app/api or src/app/mcp) passes in one of these ways:
 *  1. It requires a signed-in person: getFid, getPerson or getWallet, answering 401 without one.
 *  2. It hands every request to a shared sign-in wrapper (P4A_WRAPPERS) that checks getFid and answers 401.
 *  3. A named sign-in exemption: the route is how a sign-in happens (website, wallet; and Lens and Bluesky, which
 *     are also checked: socialSignInProblems).
 *  4. The open read API at /api/mcp, while it stays read only.
 *  5. (owner, 2026-10-20: "routes that only create drafts pass; any route that can publish or keep still
 *     fails") An agent's route: it requires an agent's token (agentFromRequest, 401 without one) and
 *     every write it can reach only creates drafts. Checked from the code: the route's imports are an
 *     inspected list, the tool list has no publish, keep, spend or pay tool, the tool modules never
 *     publish or keep, and the piece writers they use (draftPiece, revise, addNote) write drafts only.
 *  6. (same decision, design.md §8b) An agent sign-in route (OAuth, wallet agent): it is how an agent's
 *     sign-in happens, imports only the sign-in modules, and those write only sign-in tables.
 * Any route an agent can reach that can publish or keep fails, whatever else it checks.
 */

export type Src = { file: string; src: string };

/** Shared sign-in wrappers routes may call instead of checking getFid themselves (P4a reads each one). */
export const P4A_WRAPPERS = [
  { module: '~/lib/minpentai/play-server/route', file: 'src/lib/minpentai/play-server/route.ts', call: 'play' },
  // The Ephelion voice routes (branch ephelion-voice, 2026-11-21; its 'record' scope for every sign-in, #276): voicePerson answers 401 signed out (getPerson), then
  // 404 to anyone the switch doesn't let in; each route returns its answer before doing anything else.
  { module: '~/lib/voice/server', file: 'src/lib/voice/server.ts', call: 'voicePerson' },
  // Part B (branch part-b, 2026-12-11): partBPerson answers 401 signed out (getPerson); while PART_B.open is off it is
  // voicePerson itself (404 to anyone the voice switch doesn't let in).
  { module: '~/lib/voice/part-b-server', file: 'src/lib/voice/part-b-server.ts', call: 'partBPerson' },
];
// Named exemption (owner instruction, 2026-10-08: website sign-in): the route that starts a sign-in
// cannot require one. It writes nothing of ours; it opens a channel on Farcaster's relay.
// Named exemption (owner, 2026-10-13: wallet sign-in): the wallet sign-in route is the sign-in; it
// writes only the account row, and only for a signature checked against the wallet.
// Named exemptions (branch signin-lens-bluesky, owner's item 5 of 2026-10-31; the owner's yes of 2026-11-04, item 14:
// "yes to the four P4a exemptions"): Lens and Bluesky sign-in. Unlike the two above, these are checked, not only named
// (socialSignInProblems): each answers 404 while its sign-in is off, imports only the sign-in modules, touches no
// database itself and can't publish or keep; the two starts (lens/challenge, bluesky/start) write nothing of ours; the
// two finishes (lens/verify, bluesky/callback) write only the account row (studio.social_accounts, through
// src/lib/social/sign-in.ts and socialAccountFor), and only for a proof Lens or the person's Bluesky authorization
// server accepted.
export const P4A_SOCIAL_SIGN_IN = new Set([
  'src/app/api/auth/lens/challenge/route.ts',
  'src/app/api/auth/lens/verify/route.ts',
  'src/app/api/auth/bluesky/start/route.ts',
  'src/app/api/auth/bluesky/callback/route.ts',
]);
// Checked exemption: Discord's Interactions Endpoint, the one for the Snowmoon Discord app, shared by X posts and working
// groups. The owner's yes for X posts (branch x-posts, 2026-11-26: "Yes to the P4a exemption for
// /api/discord/interactions, with the conditions as checked") and for working groups (branch groups-discord, 2026-12-07:
// "My P4a answer is yes: the same exemption as X posts, for this route."). Its requests come from Discord, not a
// signed-in browser, so it can't require a site sign-in. It passes only if: the route hands the raw body and headers
// straight to the shared dispatcher (src/lib/discord/interactions.ts) and imports nothing else of ours; the dispatcher
// refuses (401) any request without Discord's Ed25519 signature before it parses anything, never reads the database,
// and hands each request to one of the two handlers; and each handler refuses an unsigned request (401) before it
// parses or reads anything, then requires the server and, for X posts, the team role, for working groups, a Discord
// account connected to a working group member's account on the site. Amended 2026-12-08 for Nate's decision 1
// ("each person connects their Discord account to their site account (replacing DISCORD_GROUPS_MEMBERS)"), with his yes
// on 2026-12-09: "My yes to the amended P4a exemption: after the signature and server checks, the groups handler finds
// the person through their connected account; /connect and /disconnect act only on the caller's own connection."
// Checked: before the member check, the groups' handler reaches the
// database only to find the caller's own connection (personForDiscord) and, for /connect and /disconnect only, to
// connect or disconnect the caller's own Discord account (ownAccount: useConnectCode and disconnectDiscord, with the
// caller's Discord ID and nothing else). Nothing it reaches publishes (PUBLISH_OR_KEEP over the route, the dispatcher,
// both handlers and their stores): it keeps X posts' cards, the groups' notes and thread links, the Discord
// connections, and the Uploads members make from their own messages with "Add as upload" (private to the group, like
// every Upload); a post reaches X only with 3 people's approvals, one of them a lead.
export const P4A_DISCORD = new Set(['src/app/api/discord/interactions/route.ts']);
const DISCORD_ROUTE_IMPORTS = new Set(['next/server', '~/lib/db', '~/lib/discord/interactions']);
const DISCORD_DISPATCHER = 'src/lib/discord/interactions.ts';
const DISPATCHER_IMPORTS = new Set(['server-only', 'postgres', '../config', '../groups/discord/commands', '../groups/discord/env', '../groups/discord/interactions', '../x-posts/apis', '../x-posts/interactions']);
const XPOSTS_HANDLER = 'src/lib/x-posts/interactions.ts';
const GROUPS_HANDLER = 'src/lib/groups/discord/interactions.ts';
const DISCORD_MODULES = [DISCORD_DISPATCHER, XPOSTS_HANDLER, 'src/lib/x-posts/store.ts', GROUPS_HANDLER, 'src/lib/groups/discord/store.ts', 'src/lib/discord/connections.ts'];
const HANDLER_VERIFY = /if \(!verifyDiscord\(env\.publicKey, headers\.get\('x-signature-ed25519'\), headers\.get\('x-signature-timestamp'\), raw, deps\.now\)\) return json\(\{ error: 'invalid request signature' \}, 401\);/;

/** Problems with the Discord route (P4A_DISCORD), its dispatcher, or either handler it hands requests to. */
export function discordRouteProblems(r: Src, read: (rel: string) => string): string[] {
  const out: string[] = [];
  const code = stripComments(r.src);
  for (const imp of importsOf(r.src)) if (!DISCORD_ROUTE_IMPORTS.has(imp.from)) out.push(`${r.file}: imports ${imp.from}, not the shared Discord dispatcher`);
  if (!/const raw = await request\.text\(\);\s*const a = await handleInteraction\(raw, request\.headers,/.test(code)) out.push(`${r.file}: doesn't hand the raw request straight to handleInteraction`);
  if (/\bsql`|getFid|getPerson/.test(code)) out.push(`${r.file}: does more than hand the request on`);
  if (PUBLISH_OR_KEEP.test(code)) out.push(`${r.file}: can publish or keep`);
  // The dispatcher: the signature first, no database, then one of the two handlers.
  const dsrc = read(DISCORD_DISPATCHER);
  for (const imp of importsOf(dsrc)) if (!DISPATCHER_IMPORTS.has(imp.from)) out.push(`${DISCORD_DISPATCHER}: imports ${imp.from}, not one of the two handlers`);
  const d = stripComments(dsrc), dbody = d.slice(d.indexOf('export async function handleInteraction('));
  const dverify = dbody.search(/if \(!verifyDiscord\(groups\.publicKey, headers\.get\('x-signature-ed25519'\), headers\.get\('x-signature-timestamp'\), raw, deps\.now\)\) return \{ status: 401,/);
  const dparse = dbody.indexOf('JSON.parse(');
  if (dverify < 0) out.push(`${DISCORD_DISPATCHER}: does not refuse an unsigned request with 401`);
  else if (dparse >= 0 && dparse < dverify) out.push(`${DISCORD_DISPATCHER}: reads the request before checking its signature`);
  if (/deps\.sql|\bsql!?`|\(sql[,)]/.test(dbody.replace(/sql: deps\.sql/g, ''))) out.push(`${DISCORD_DISPATCHER}: reads the database itself`);
  if (!/groupsHandle\(raw, headers,/.test(dbody) || !/xPostsHandle\(raw, headers,/.test(dbody)) out.push(`${DISCORD_DISPATCHER}: doesn't hand the raw request to the handlers`);
  // X posts' handler: the signature, then the team role.
  const xh = stripComments(read(XPOSTS_HANDLER)), xbody = xh.slice(xh.indexOf('export async function handleInteraction('));
  const xverify = xbody.search(HANDLER_VERIFY), xparse = xbody.indexOf('JSON.parse(');
  const xsql = xbody.search(/\b(propose|toggleApproval|edit|withdraw|getProposal|checkDelete|approvalsOf)\(sql/);
  if (xverify < 0) out.push(`${XPOSTS_HANDLER}: handleInteraction does not refuse an unsigned request with 401`);
  else if ((xparse >= 0 && xparse < xverify) || (xsql >= 0 && xsql < xverify)) out.push(`${XPOSTS_HANDLER}: handleInteraction reads the request before checking its signature`);
  if (!/\.includes\(env\.roleId\)\) return only\(REPLY\.notTeam\)/.test(xbody)) out.push(`${XPOSTS_HANDLER}: handleInteraction does not require the team role`);
  // The working groups' handler: the signature, then a member's Discord account.
  const gh = stripComments(read(GROUPS_HANDLER)), gbody = gh.slice(gh.indexOf('export async function handleInteraction('));
  const gverify = gbody.search(HANDLER_VERIFY), gparse = gbody.indexOf('JSON.parse('), gsql = gbody.search(/\(sql[,)]|\bsql`/);
  if (gverify < 0) out.push(`${GROUPS_HANDLER}: handleInteraction does not refuse an unsigned request with 401`);
  else if ((gparse >= 0 && gparse < gverify) || (gsql >= 0 && gsql < gverify)) out.push(`${GROUPS_HANDLER}: handleInteraction reads the request before checking its signature`);
  const member = gbody.search(/if \(person === null \|\| !mine\.length\) return /);
  if (member < 0 || !/const person = await personForDiscord\(sql, userId\);/.test(gbody) || !/const mine = groupsOf\(person\)/.test(gbody)) out.push(`${GROUPS_HANDLER}: handleInteraction does not require a working group member's connected Discord account`);
  else {
    // Before the member check: only the caller's own connection, and /connect or /disconnect for the caller's own account.
    const pre = gbody.slice(0, member).replace('personForDiscord(sql, userId)', '')
      .replace(/if \(i\.type === 2 && \(i\.data\?\.name === NAMES\.connect \|\| i\.data\?\.name === NAMES\.disconnect\)\) return await ownAccount\(i, sql, env, userId\);/, '');
    if (/[(,]\s*sql\s*[,)]|\bsql`/.test(pre)) out.push(`${GROUPS_HANDLER}: handleInteraction reads the database before checking the member`);
    const own = gh.match(/async function ownAccount\([\s\S]*?\n\}\n/)?.[0] ?? '';
    const ownRest = own.replace('sql: Sql', '').replace('useConnectCode(sql, userId, typed)', '').replace('disconnectDiscord(sql, userId)', '');
    if (!own || /\bsql\b/.test(ownRest)) out.push(`${GROUPS_HANDLER}: /connect or /disconnect reaches more than the caller's own connection`);
  }
  for (const f of DISCORD_MODULES) if (PUBLISH_OR_KEEP.test(stripComments(read(f)))) out.push(`${f}: can publish or keep`);
  return [...new Set(out)];
}
export const P4A_EXEMPT = new Set(['src/app/api/auth/web/start/route.ts', 'src/app/api/wallet/sign-in/route.ts']);
const SOCIAL_ROUTE_IMPORTS = new Set(['next/server', '~/lib/config', '~/lib/social/lens', '~/lib/social/atproto', '~/lib/social/session', '~/lib/social/sign-in']);
/** The sign-in modules those routes reach, which must not touch the database (sign-in.ts is read separately). */
const SOCIAL_PURE_MODULES = ['src/lib/social/lens.ts', 'src/lib/social/atproto.ts', 'src/lib/social/session.ts'];

/** Problems with one Lens or Bluesky sign-in route (P4A_SOCIAL_SIGN_IN), or with the modules it uses. */
export function socialSignInProblems(r: Src, read: (rel: string) => string): string[] {
  const out: string[] = [];
  const code = stripComments(r.src);
  if (!/if \(!signInOpen\('(lens|bluesky)'\)\) return new NextResponse\('Not found', \{ status: 404 \}\);/.test(code)) out.push(`${r.file}: a sign-in route that doesn't answer 404 while its sign-in is off`);
  for (const imp of importsOf(r.src)) if (!SOCIAL_ROUTE_IMPORTS.has(imp.from)) out.push(`${r.file}: sign-in route imports ${imp.from}, not a sign-in module`);
  if (/\bdb\(|sql`/.test(code)) out.push(`${r.file}: sign-in route touches the database itself`);
  if (PUBLISH_OR_KEEP.test(code)) out.push(`${r.file}: sign-in route can publish or keep`);
  for (const f of SOCIAL_PURE_MODULES) {
    const m = stripComments(read(f));
    if (/from '\.\.\/db'|from '~\/lib\/db'|\bsql`|(?:insert into|update|delete from)\s+studio\./.test(m)) out.push(`${r.file}: its sign-in module ${f} touches the database`);
    for (const imp of importsOf(m)) if (imp.from.startsWith('.') && !['../config', './session'].includes(imp.from)) out.push(`${r.file}: its sign-in module ${f} imports ${imp.from}`);
  }
  const signIn = stripComments(read('src/lib/social/sign-in.ts'));
  for (const imp of importsOf(signIn)) {
    if (imp.from === './accounts' && imp.names.some((n) => n !== 'socialAccountFor')) out.push(`${r.file}: src/lib/social/sign-in.ts takes ${imp.names.join(', ')} from accounts, not only socialAccountFor`);
    if (imp.from.startsWith('.') && !['../db', './accounts', './session'].includes(imp.from)) out.push(`${r.file}: src/lib/social/sign-in.ts imports ${imp.from}`);
  }
  if (/(?:insert into|update|delete from)\s+studio\./.test(signIn)) out.push(`${r.file}: src/lib/social/sign-in.ts writes the database itself`);
  const accounts = stripComments(read('src/lib/social/accounts.ts'));
  const fn = accounts.match(/export async function socialAccountFor\([\s\S]*?\n\}/)?.[0] ?? '';
  if (!fn) out.push(`${r.file}: socialAccountFor not found in src/lib/social/accounts.ts`);
  for (const m of fn.matchAll(/(?:insert into|update|delete from)\s+studio\.(\w+)/g)) if (m[1] !== 'social_accounts') out.push(`${r.file}: socialAccountFor writes studio.${m[1]}, not the account row`);
  if (/\bupdate\s+set\b/.test(fn) && !/on conflict \(kind, subject\) do update set handle = excluded\.handle, last_sign_in_at = now\(\)/.test(fn)) out.push(`${r.file}: socialAccountFor changes more than the handle and the time`);
  return [...new Set(out)];
}
// Named exemption (owner, 2026-10-19: "read API open without sign-in at a low rate"): MCP sends every message,
// reads included, as a POST. The MCP route is exempt only while it stays read only: it must not touch the database
// itself (its one write is the rate counter, inside src/lib/agent/rate.ts) and every tool it serves is read only.
export const P4A_READ_ONLY = new Set(['src/app/api/mcp/route.ts']);

/** Agent sign-in routes (owner, 2026-10-20, design.md §8b): the OAuth endpoints and the wallet agent's link and sign-in. */
export const P4A_AGENT_SIGN_IN = new Set([
  'src/app/api/oauth/register/route.ts',
  'src/app/api/oauth/token/route.ts',
  'src/app/api/oauth/revoke/route.ts',
  'src/app/api/agents/wallet/link/route.ts',
  'src/app/api/agents/wallet/token/route.ts',
]);
const SIGN_IN_IMPORTS = new Set(['next/server', '~/lib/agents/core', '~/lib/agents/oauth', '~/lib/agents/accounts', '~/lib/agent/rate', '~/lib/auth']);
const SIGN_IN_MODULES = ['src/lib/agents/core.ts', 'src/lib/agents/oauth.ts', 'src/lib/agents/accounts.ts'];
/** The only tables the agent sign-in modules may write: clients, codes, the agent, its tokens, its counts. */
const SIGN_IN_TABLES = new Set(['oauth_clients', 'oauth_codes', 'agents', 'agent_tokens', 'agent_counts']);

/** Modules an agent's route may import (inspected: none of them publishes or keeps; the tools are checked below). */
const AGENT_ROUTE_IMPORTS = new Set(['next/server', '~/lib/agents/core', '~/lib/agents/tools', '~/lib/agent/tools', '~/lib/agent/rate', '~/lib/agent/reader', '~/lib/try-again']);
const TOOLS = 'src/lib/agents/tools.ts';
const PIECES = 'src/lib/agents/pieces.ts';
const READ_TOOLS = 'src/lib/agent/tools.ts';
/** Modules the agent tools import from ./ (each scanned for publish and keep). */
const TOOL_MODULES = new Set(['core', 'accounts', 'filter', 'images', 'pieces', 'requests', 'edits', 'direction', 'suggestions', 'groups']);
// Working groups' tools (Nate, 2026-12-03, phase 1): read a group's open notes, record a Run, add a Version; all private
// to the group, never published. ./groups is scanned for publish and keep like the others (Nate's yes, 2026-12-04).
// Direction notes and line rewrites (owner, 2026-10-20) are private to their person and never published; ./direction is
// scanned for publish and keep like the others. Added to the inspected list by the coding agent; the owner's yes pending.
// Suggestions (owner, 2026-10-22) go to the owner only and are never published; ./suggestions is scanned like the
// others. Added to the inspected list by the coding agent; the owner's yes pending.
// The edit tools (owner, 2026-10-20) draft only; spending on an approved edit lives in ./approve, which no tool may
// import (it isn't in this list, so importing it from tools.ts fails the check).
/** What tools.ts may take from pieces.ts: the three draft writers (each read below) and readers. Never decide. */
const PIECE_WRITERS = ['draftPiece', 'revise', 'addNote'];
const PIECE_READERS = new Set(['feedbackFor', 'notesOn', 'pieceVersions', 'piecesOf', 'versionById', 'visibleTo', 'type Answering', 'type Kind', 'Answering', 'Kind']);

/** Code that publishes or keeps: the person's decide (Keep is publish), a 'keep' or 'publish' action, or a published write. */
export const PUBLISH_OR_KEEP = /\bdecide\s*\(|['"`](keep|publish)['"`]|set\s+status\s*=\s*'published'|\bpublished_by\s*=|\bpublished_at\s*=\s*now\(\)|status\s*=\s*\$\{[^}]*'published'/i;
const TOOL_NAME_BAD = /publish|keep|spend|pay|buy|charge|purchase/i;

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const importsOf = (src: string) => [...src.matchAll(/^import\s+(?:type\s+)?(?:\{([^}]*)\}|[\w*\s,]+)?\s*(?:from\s+)?['"]([^'"]+)['"]/gm)].map((m) => ({ names: (m[1] ?? '').split(',').map((x) => x.trim()).filter(Boolean), from: m[2] }));
const isWrite = (src: string) => /export async function (POST|PUT|PATCH|DELETE)\b/.test(src);
const agentReachable = (src: string) => /\bagentFromRequest\s*\(/.test(src) || /from '~\/lib\/agents\/tools'/.test(src);

/** The body of `export async function name(` up to the next top-level `export`. */
function fnBody(src: string, name: string): string | null {
  const i = src.indexOf(`export async function ${name}(`);
  if (i < 0) return null;
  const j = src.indexOf('\nexport ', i + 1);
  return src.slice(i, j < 0 ? undefined : j);
}

/** Problems with the agent tools: why they might not be draft-only. Empty when they are. */
export function agentToolProblems(read: (rel: string) => string): string[] {
  const out: string[] = [];
  const tools = stripComments(read(TOOLS));
  // Tool names, here and in the open read tools it serves too.
  for (const f of [TOOLS, READ_TOOLS])
    for (const m of stripComments(read(f)).matchAll(/\bname:\s*'([a-z_]+)'/g)) if (TOOL_NAME_BAD.test(m[1])) out.push(`${f}: tool "${m[1]}" publishes, keeps or spends`);
  if (PUBLISH_OR_KEEP.test(tools)) out.push(`${TOOLS}: publishes or keeps (${tools.match(PUBLISH_OR_KEEP)![0]})`);
  for (const imp of importsOf(tools)) {
    if (!imp.from.startsWith('./')) continue;
    const mod = imp.from.slice(2);
    if (!TOOL_MODULES.has(mod)) out.push(`${TOOLS}: imports ./${mod}, not inspected as draft-only`);
    if (mod === 'pieces') for (const n of imp.names) if (!PIECE_WRITERS.includes(n) && !PIECE_READERS.has(n)) out.push(`${TOOLS}: takes ${n} from ./pieces (only ${PIECE_WRITERS.join(', ')} write, and only drafts)`);
  }
  for (const mod of TOOL_MODULES) {
    if (mod === 'pieces') continue;
    const s = stripComments(read(`src/lib/agents/${mod}.ts`));
    if (PUBLISH_OR_KEEP.test(s)) out.push(`src/lib/agents/${mod}.ts: publishes or keeps (${s.match(PUBLISH_OR_KEEP)![0]})`);
  }
  const pieces = stripComments(read(PIECES));
  for (const n of PIECE_WRITERS) {
    const body = fnBody(pieces, n);
    if (body === null) { out.push(`${PIECES}: ${n} not found`); continue; }
    if (n === 'addNote') {
      // A person's note is public at once; an agent's is a draft. The only 'published' written here must be that branch.
      const branch = "${agent ? 'draft' : 'published'}";
      const rest = body.replace(branch, '').replace("v.status !== 'published'", '');
      if (!body.includes(branch) || /'published'/.test(rest)) out.push(`${PIECES}: addNote may publish an agent's note`);
    } else if (PUBLISH_OR_KEEP.test(body) || /'published'/.test(body) || /insert into studio\.\w+ \([^)]*\b(status|published_at|published_by)\b/.test(body)) {
      out.push(`${PIECES}: ${n} may write something published`);
    }
  }
  return out;
}

/** Problems with one agent sign-in route, or with the modules it uses. */
function signInProblems(r: Src, read: (rel: string) => string): string[] {
  const out: string[] = [];
  for (const imp of importsOf(r.src)) if (!SIGN_IN_IMPORTS.has(imp.from)) out.push(`${r.file}: agent sign-in route imports ${imp.from}, not a sign-in module`);
  if (PUBLISH_OR_KEEP.test(stripComments(r.src))) out.push(`${r.file}: agent sign-in route can publish or keep`);
  for (const f of SIGN_IN_MODULES) {
    for (const m of stripComments(read(f)).matchAll(/(?:insert into|update|delete from)\s+studio\.(\w+)/g))
      if (!SIGN_IN_TABLES.has(m[1])) out.push(`${r.file}: its sign-in module ${f} writes studio.${m[1]}, not a sign-in table`);
  }
  return [...new Set(out)];
}

/** Problems with one route an agent can reach. Empty when it requires an agent's token and only creates drafts. */
function agentRouteProblems(r: Src, read: (rel: string) => string): string[] {
  const out: string[] = [];
  const code = stripComments(r.src);
  if (!(/\bagentFromRequest\s*\(/.test(code) && /if \(!agent\) return\b/.test(code) && /\b401\b/.test(code))) out.push(`${r.file}: an agent can reach it without an agent's token (agentFromRequest, 401)`);
  if (PUBLISH_OR_KEEP.test(code)) out.push(`${r.file}: an agent's route can publish or keep (${code.match(PUBLISH_OR_KEEP)![0]})`);
  for (const imp of importsOf(r.src)) if (!AGENT_ROUTE_IMPORTS.has(imp.from)) out.push(`${r.file}: an agent's route imports ${imp.from}, not inspected as draft-only`);
  if (/from '~\/lib\/agents\/tools'/.test(r.src)) out.push(...agentToolProblems(read));
  return out;
}

export function p4aProblems(routes: Src[], read: (rel: string) => string): string[] {
  const problems: string[] = [];
  for (const r of routes) {
    if (!isWrite(r.src)) continue;
    if (P4A_EXEMPT.has(r.file)) continue;
    if (P4A_SOCIAL_SIGN_IN.has(r.file)) { problems.push(...socialSignInProblems(r, read)); continue; }
    if (P4A_READ_ONLY.has(r.file) && !/\bdb\(|sql`|from '~\/lib\/db'/.test(r.src) && !/readOnlyHint: false/.test(r.src)) continue;
    if (P4A_AGENT_SIGN_IN.has(r.file)) { problems.push(...signInProblems(r, read)); continue; }
    if (P4A_DISCORD.has(r.file)) { problems.push(...discordRouteProblems(r, read)); continue; }
    // Any route an agent can reach is judged as an agent's route, even if it also checks a person.
    if (agentReachable(r.src)) { problems.push(...agentRouteProblems(r, read)); continue; }
    if (/(getFid|getPerson|getWallet)\(/.test(r.src) && /status: 401/.test(r.src)) continue;
    if (P4A_WRAPPERS.some((w) => r.src.includes(`from '${w.module}'`) && new RegExp(`\\b${w.call}\\(request,`).test(r.src) && /getFid\(/.test(read(w.file)) && /\b401\)/.test(read(w.file)))) continue;
    // A wrapper that hands back its 401/404 answer: the route must return it before anything else (`if (x instanceof
    // NextResponse) return x;` right after the call), and the wrapper must answer 401 when getPerson finds nobody.
    if (P4A_WRAPPERS.some((w) => r.src.includes(`from '${w.module}'`) && new RegExp(`const (\\w+) = await ${w.call}\\(request(?:, '(?:record|all)')?\\);\\s*if \\(\\1 instanceof NextResponse\\) return \\1;`).test(stripComments(r.src)) && /if \(fid === null\) return NextResponse\.json\([^)]*\{ status: 401 \}\)/.test(stripComments(read(w.file))) && /getPerson\(/.test(read(w.file)))) continue;
    problems.push(`${r.file}: writes without requiring sign-in`);
  }
  return [...new Set(problems)];
}
