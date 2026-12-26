import { chunk, getJson, mapLimit } from '../http.ts';

export async function existsOnNpm(name: string): Promise<boolean> {
  const url = `https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`;
  return (await getJson(url)) !== undefined;
}

interface Count {
  downloads?: number;
}

/** Downloads in the last week. Packages without an answer are left out. */
export async function fetchDownloads(names: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  // The API takes many plain names in one call, but scoped names only one by one.
  const scoped = names.filter((name) => name.startsWith('@')).map((name) => [name]);
  const plain = chunk(names.filter((name) => !name.startsWith('@')), 100);

  await mapLimit([...plain, ...scoped], 4, async (group) => {
    const url = `https://api.npmjs.org/downloads/point/last-week/${group.join(',')}`;
    const answer = await getJson<Count & Record<string, Count | null>>(url).catch(() => undefined);
    for (const name of group) {
      const count = group.length === 1 ? answer?.downloads : answer?.[name]?.downloads;
      if (typeof count === 'number') counts.set(name, count);
    }
  });
  return counts;
}
