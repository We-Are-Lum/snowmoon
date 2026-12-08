/**
 * Working groups' pictures load a few at a time (Nate, 2026-12-08): at most MAX_AT_ONCE requests in flight, the rest
 * waiting their turn in the order they were asked for. A finished request hands its place straight to the next one, so
 * the limit holds even when new pictures ask at the same moment. Plain code, no React; tested by test:groups-thumbs.
 */
export const MAX_AT_ONCE = 4;

export function makeQueue(max = MAX_AT_ONCE) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active < max) active++;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}

export const queuePicture = makeQueue();
