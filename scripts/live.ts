// Questions to live services that both the weekly check and the update of the borrowed list ask.
import { fetchHistory } from '../src/api/deps-dev.ts';
import { isOlderThanYears } from '../src/classify.ts';

/** Why nobody should be sent to this npm package, or nothing if it is fine. */
export async function troubleWith(name: string, now: Date): Promise<string | undefined> {
  const history = await fetchHistory(name).catch(() => 'failed' as const);
  if (history === 'failed') return 'could not be looked up';
  if (!history) return 'not found';
  if (history.deprecated) return 'suggested, but deprecated';
  if (!history.lastRelease || isOlderThanYears(history.lastRelease, 2, now)) {
    return `suggested, but last released ${history.lastRelease}`;
  }
  return undefined;
}

/** The status of a page that does not answer as it should, or nothing if it does. */
export async function brokenLink(url: string): Promise<string | undefined> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => undefined);
  await response?.body?.cancel();
  return response?.ok ? undefined : String(response?.status ?? 'no answer');
}

/** Pages without the part after `#`, which no server sees. */
export const pagesOf = (urls: Iterable<string>): string[] => [...new Set([...urls].map((url) => url.replace(/#.*/, '')))];
