export class HttpError extends Error {
  readonly status: number;
  constructor(url: string, status: number) {
    super(`${new URL(url).host} answered ${status}`);
    this.status = status;
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let clock: AbortSignal | undefined;

/** Sets the signal that ends all requests of the current examination, however many are left. */
export function startClock(signal: AbortSignal | undefined): void {
  clock = signal;
}

/** Fetches JSON. Resolves to undefined for 404. Retries when the server is busy or unreachable. */
export async function getJson<T>(url: string, init: RequestInit = {}, retries = 2): Promise<T | undefined> {
  for (let attempt = 0; ; attempt++) {
    let pause = 400 * 2 ** attempt;
    try {
      const limits = [AbortSignal.timeout(20_000), ...(clock ? [clock] : [])];
      const response = await fetch(url, { ...init, signal: AbortSignal.any(limits) });
      if (response.ok) return (await response.json()) as T;
      if (response.status === 404) return undefined;
      const busy = response.status === 429 || response.status >= 500;
      if (!busy || attempt >= retries) throw new HttpError(url, response.status);
      const retryAfter = Number(response.headers.get('retry-after'));
      if (retryAfter > 0) pause = Math.min(retryAfter * 1000, 5000);
    } catch (error) {
      if (error instanceof HttpError || attempt >= retries || clock?.aborted) throw error;
    }
    await wait(pause);
  }
}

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
