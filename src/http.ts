export class HttpError extends Error {
  readonly status: number;
  constructor(url: string, status: number) {
    super(`${new URL(url).host} answered ${status}`);
    this.status = status;
  }
}

/** Waits, but not for work that has ended. */
const wait = (ms: number, ended: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      ended.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    ended.addEventListener('abort', done);
  });

let clock: AbortSignal | undefined;

/** Sets the signal that ends all requests of the current examination. Without one, no examination runs. */
export function startClock(signal: AbortSignal | undefined): void {
  clock = signal;
}

async function load<T>(
  url: string,
  init: RequestInit,
  retries: number,
  read: (response: Response) => Promise<T>,
): Promise<T | undefined> {
  const ended = AbortSignal.any([clock, init.signal].filter((signal) => signal instanceof AbortSignal));
  for (let attempt = 0; ; attempt++) {
    let pause = 400 * 2 ** attempt;
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.any([ended, AbortSignal.timeout(20_000)]) });
      if (response.ok) return await read(response);
      if (response.status === 404) return undefined;
      const busy = response.status === 429 || response.status >= 500;
      if (!busy || attempt >= retries) throw new HttpError(url, response.status);
      const retryAfter = Number(response.headers.get('retry-after'));
      if (retryAfter > 0) pause = Math.min(retryAfter * 1000, 5000);
    } catch (error) {
      if (error instanceof HttpError || attempt >= retries || ended.aborted) throw error;
    }
    await wait(pause, ended);
  }
}

/** Fetches JSON. Resolves to undefined for 404. Retries when the server is busy or unreachable. */
export const getJson = <T>(url: string, init: RequestInit = {}, retries = 2): Promise<T | undefined> =>
  load(url, init, retries, (response) => response.json() as Promise<T>);

/** Fetches text, with the same rules as `getJson`. */
export const getText = (url: string, signal?: AbortSignal): Promise<string | undefined> =>
  load(url, signal ? { signal } : {}, 2, (response) => response.text());

/** Runs `work` over all items, at most `limit` at a time, keeping their order. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  const queue = items.entries();
  const worker = async () => {
    for (const [index, item] of queue) results[index] = await work(item);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export const chunk = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
