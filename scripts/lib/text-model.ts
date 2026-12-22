/**
 * Text-model calls for batch jobs (the summaries: scripts/summary.ts). They go only through Vercel AI Gateway, with the
 * runner's own AI_GATEWAY_API_KEY, pinned to one provider and asking for zero data retention on every request; never with
 * the site's own model key (owner, 2026-10-11). The key is read from the environment and never printed.
 *
 * It imports nothing from the site, so it runs from the public repository too. Tests: scripts/test-text-model.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const TEXT_ROUTE = {
  host: 'Vercel AI Gateway',
  endpoint: 'https://ai-gateway.vercel.sh/v1/chat/completions',
  /** The one provider behind the gateway (its slug), and its name. */
  provider: 'groq',
  providerName: 'Groq',
  keyEnv: 'AI_GATEWAY_API_KEY',
} as const;

/** USD per token on the pinned provider, from the gateway's published list (2026-10-07). The gateway's own figure is used when it gives one. */
export const TEXT_PRICES: Record<string, { input: number; output: number }> = {
  'openai/gpt-oss-120b': { input: 0.15e-6, output: 0.6e-6 },
};

export interface TextReply {
  text: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  requestId: string | null;
  provider: string | null;
  model: string;
  route: 'gateway';
}

export class ModelUnavailable extends Error {}

/** A committed prompt file, without its leading HTML comment. Sent exactly as the rest is written. */
export function promptFile(name: string, root: string = process.cwd()): string {
  return readFileSync(path.join(root, 'config', 'prompts', name), 'utf8').replace(/^<!--[\s\S]*?-->\s*/, '');
}

const BUSY = [429, 498, 503];
type Deps = { fetch?: typeof fetch; key?: string | null; wait?: (ms: number) => Promise<unknown> };

/** One reply from the pinned provider through the gateway; waits 1, 2 and 4 seconds while it is busy. */
export async function complete(model: string, messages: { role: 'system' | 'user' | 'assistant'; content: string }[], opts: { maxTokens: number; temperature: number }, deps: Deps = {}): Promise<TextReply> {
  const key = deps.key === undefined ? process.env[TEXT_ROUTE.keyEnv] : deps.key;
  if (!key) throw new ModelUnavailable(`set ${TEXT_ROUTE.keyEnv}: batch jobs call models only through ${TEXT_ROUTE.host}`);
  const price = TEXT_PRICES[model];
  if (!price) throw new ModelUnavailable(`no price recorded for ${model}`);
  const f = deps.fetch ?? fetch;
  const wait = deps.wait ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const send = () =>
    f(TEXT_ROUTE.endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, max_tokens: opts.maxTokens, temperature: opts.temperature, providerOptions: { gateway: { zeroDataRetention: true, only: [TEXT_ROUTE.provider] } } }),
    });
  let res = await send();
  for (const ms of [1000, 2000, 4000]) {
    if (!BUSY.includes(res.status)) break;
    await wait(ms);
    res = await send();
  }
  if (!res.ok) throw new ModelUnavailable(`gateway ${res.status}`);
  const j = (await res.json().catch(() => ({}))) as {
    id?: string;
    model?: string;
    choices?: { message?: { content?: string; provider_metadata?: { gateway?: { routing?: { finalProvider?: string; resolvedProvider?: string } } } } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  };
  const routing = j.choices?.[0]?.message?.provider_metadata?.gateway?.routing;
  const provider = routing?.finalProvider ?? routing?.resolvedProvider ?? null;
  if (provider !== TEXT_ROUTE.provider) throw new ModelUnavailable(`served by ${provider}, not the pinned provider`);
  const promptTokens = j.usage?.prompt_tokens ?? 0;
  const completionTokens = j.usage?.completion_tokens ?? 0;
  return {
    text: j.choices?.[0]?.message?.content ?? '',
    promptTokens,
    completionTokens,
    costUsd: typeof j.usage?.cost === 'number' ? j.usage.cost : promptTokens * price.input + completionTokens * price.output,
    requestId: j.id ?? res.headers.get('x-vercel-id'),
    provider,
    model: j.model ?? model,
    route: 'gateway',
  };
}
