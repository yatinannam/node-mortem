import { chunk, getJson, mapLimit } from '../http.ts';

export interface Release {
  name: string;
  version: string;
}

interface BatchAnswer {
  results: { vulns?: { id: string }[]; next_page_token?: string }[];
}

/** Advisory ids for each release, in order. Undefined where OSV did not answer. */
export async function fetchAdvisories(releases: Release[]): Promise<(string[] | undefined)[]> {
  const answers = await mapLimit(chunk(releases, 500), 2, async (group) => {
    const queries = group.map(({ name, version }) => ({ package: { name, ecosystem: 'npm' }, version }));
    try {
      const answer = await getJson<BatchAnswer>('https://api.osv.dev/v1/querybatch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ queries }),
      });
      return group.map((_, i) => {
        const result = answer?.results[i];
        // A page token means there is more, so the list would be incomplete.
        if (!result || result.next_page_token) return undefined;
        return (result.vulns ?? []).map((vulnerability) => vulnerability.id);
      });
    } catch {
      return group.map(() => undefined);
    }
  });
  return answers.flat();
}
