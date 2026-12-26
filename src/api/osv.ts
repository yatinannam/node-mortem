import { isMalware } from '../classify.ts';
import { chunk, getJson, mapLimit } from '../http.ts';

export interface Release {
  name: string;
  version: string;
}

interface BatchAnswer {
  results: { vulns?: { id: string }[]; next_page_token?: string }[];
}

const mostPages = 5;

/** OSV splits long answers. Each release that has more gets a token to ask for the rest. */
async function queryAll(releases: Release[]): Promise<(string[] | undefined)[]> {
  const found: string[][] = releases.map(() => []);
  let open: { index: number; token?: string | undefined }[] = releases.map((_, index) => ({ index }));
  try {
    for (let page = 0; open.length > 0 && page < mostPages; page++) {
      const queries = open.map(({ index, token }) => ({
        package: { name: releases[index]?.name, ecosystem: 'npm' },
        version: releases[index]?.version,
        ...(token && { page_token: token }),
      }));
      const answer = await getJson<BatchAnswer>('https://api.osv.dev/v1/querybatch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ queries }),
      });
      open = open.flatMap(({ index }, i) => {
        const result = answer?.results[i];
        found[index]?.push(...(result?.vulns ?? []).map((vulnerability) => vulnerability.id));
        return result && !result.next_page_token ? [] : [{ index, token: result?.next_page_token }];
      });
    }
  } catch {
    // Whatever is still open below was not answered in full.
  }
  const unfinished = new Set(open.map(({ index }) => index));
  return found.map((ids, index) => {
    if (!unfinished.has(index)) return ids;
    // Part of a list proves nothing about the rest, but a malware report in it still counts.
    const malware = ids.filter(isMalware);
    return malware.length ? malware : undefined;
  });
}

/** Advisory ids for each release, in order. Undefined where OSV gave no full answer. */
export async function fetchAdvisories(releases: Release[]): Promise<(string[] | undefined)[]> {
  return (await mapLimit(chunk(releases, 500), 2, queryAll)).flat();
}
