import 'server-only';
import { lookup } from 'node:dns/promises';
import { get as httpsGet } from 'node:https';
import type { IncomingMessage } from 'node:http';
import type { LookupFunction } from 'node:net';
import { isIP } from 'node:net';

/**
 * The server's fetch of a stranger's URL, for X posts (release 3, owner 2026-12-09): a link's own card tags and a
 * Discord attachment. Copied, with its guards, from src/lib/review/remote-image.ts (the bounty review's fetch, which only
 * the review's own files may import: scripts/test-bounty-review.ts), with the limits passed in per call:
 * - https only, to a host name, never an address, localhost or an internal name; port 443 only; no user or password;
 * - the address the connection actually uses must not be private, loopback or link-local, checked in the connection's
 *   own DNS lookup on every hop (DNS rebinding);
 * - redirects followed by hand, at most MAX_HOPS, each checked the same way;
 * - the body read as a stream and dropped past the cap (content-length isn't trusted), within a short timeout;
 * - optionally, only hosts on an allowlist (a Discord attachment: Discord's own CDN).
 */
export const MAX_HOPS = 3;

/** Null if the URL may not be fetched. */
export function allowedUrl(raw: string, base?: string, hosts?: readonly string[]): URL | null {
  let u: URL;
  try {
    u = new URL(raw, base);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return null;
  const host = u.hostname.toLowerCase();
  if (!host.includes('.') || host === 'localhost' || /\.(localhost|local|internal|lan|home|arpa)$/.test(host)) return null;
  if (isIP(host.replace(/^\[|\]$/g, '')) || host.startsWith('[')) return null;
  if (hosts && !hosts.includes(host)) return null;
  return u;
}

/** Whether an address is one a stranger's URL must never reach. */
export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return privateAddress(v.slice(7));
  return isIP(v) !== 6 || v === '::' || v === '::1' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff');
}

export type Resolve = (host: string) => Promise<string[]>;
const resolveHost: Resolve = async (host) => (await lookup(host, { all: true, verbatim: true })).map((a) => a.address);

/** The connection's own DNS lookup: refused if any address is private. */
export function guardedLookup(resolve: Resolve = resolveHost): LookupFunction {
  return ((hostname: string, options: { all?: boolean } | number | undefined, cb: (...a: unknown[]) => void) => {
    const all = typeof options === 'object' && options !== null && options.all === true;
    resolve(hostname).then(
      (addrs) => {
        if (!addrs.length || addrs.some(privateAddress)) return cb(Object.assign(new Error('host not allowed'), { code: 'EHOSTNOTALLOWED' }));
        const list = addrs.map((address) => ({ address, family: isIP(address) }));
        return all ? cb(null, list) : cb(null, list[0].address, list[0].family);
      },
      (e) => cb(e),
    );
  }) as unknown as LookupFunction;
}

export type Getter = (url: URL, signal: AbortSignal) => Promise<{ status: number; location: string | null; contentType: string; body: AsyncIterable<Uint8Array>; cancel: () => void }>;
export function httpsGetter(resolve: Resolve = resolveHost): Getter {
  const lookupFn = guardedLookup(resolve);
  return (url, signal) =>
    new Promise((ok, fail) => {
      const req = httpsGet(url, { lookup: lookupFn, agent: false, signal, headers: { 'user-agent': 'snowmoon.party (X posts preview)', accept: 'text/html,application/xhtml+xml,image/avif,image/webp,image/png,image/jpeg;q=0.9' } }, (res: IncomingMessage) =>
        ok({ status: res.statusCode ?? 0, location: typeof res.headers.location === 'string' ? res.headers.location : null, contentType: String(res.headers['content-type'] ?? ''), body: res, cancel: () => res.destroy() }),
      );
      req.on('error', fail);
    });
}

export type FetchLimits = { maxBytes: number; timeoutMs: number; hosts?: readonly string[] };
/** The fetch a caller may swap for a stand-in in the tests. */
export type Fetcher = (raw: string, limits: FetchLimits) => Promise<{ url: string; contentType: string; body: Buffer }>;

/** GET with checked, hand-followed redirects, a streamed byte cap and a timeout. Throws on any breach. */
export function guardedFetcher(opts: { resolve?: Resolve; getter?: Getter } = {}): Fetcher {
  const getter = opts.getter ?? httpsGetter(opts.resolve);
  return async (raw, limits) => {
    const signal = AbortSignal.timeout(limits.timeoutMs);
    let url = allowedUrl(raw, undefined, limits.hosts);
    for (let hop = 0; ; hop++) {
      if (!url) throw new Error('address not allowed');
      const res = await getter(url, signal);
      if (res.status >= 300 && res.status < 400) {
        res.cancel();
        if (!res.location || hop >= MAX_HOPS) throw new Error('redirect not followed');
        url = allowedUrl(res.location, url.href, limits.hosts);
        continue;
      }
      if (res.status < 200 || res.status >= 300) {
        res.cancel();
        throw new Error(`answered ${res.status}`);
      }
      const chunks: Uint8Array[] = [];
      let n = 0;
      for await (const value of res.body) {
        n += value.byteLength;
        if (n > limits.maxBytes) {
          res.cancel();
          throw new Error('too large');
        }
        chunks.push(value);
      }
      return { url: url.href, contentType: res.contentType, body: Buffer.concat(chunks) };
    }
  };
}
