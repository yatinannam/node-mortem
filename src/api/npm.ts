import { chunk, getJson, mapLimit } from '../http.ts';

export async function existsOnNpm(name: string): Promise<boolean> {
  const url = `https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`;
  return (await getJson(url)) !== undefined;
}

interface Count {
  downloads?: number;
}

interface SearchAnswer {
  objects?: { package: { name: string }; downloads?: { weekly?: number } }[];
}

/** The search API counts against a different limit, so it can stand in for the downloads API. */
async function searchDownloads(name: string): Promise<number | undefined> {
  const url = `https://registry.npmjs.org/-/v1/search?size=1&text=${encodeURIComponent(name)}`;
  const first = (await getJson<SearchAnswer>(url, {}, 1).catch(() => undefined))?.objects?.[0];
  return first?.package.name === name ? first.downloads?.weekly : undefined;
}

/** Downloads in the last week. Packages without an answer are left out. */
export async function fetchDownloads(names: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  // The API takes many plain names in one call, but scoped names only one by one, about 40 in a row.
  const scoped = names.filter((name) => name.startsWith('@')).map((name) => [name]);
  const plain = chunk(names.filter((name) => !name.startsWith('@')), 100);

  await mapLimit([...plain, ...scoped], 4, async (group) => {
    const url = `https://api.npmjs.org/downloads/point/last-week/${group.join(',')}`;
    const isScoped = group[0]?.startsWith('@');
    const answer = await getJson<Count & Record<string, Count | null>>(url, {}, isScoped ? 0 : 2).catch(() => undefined);
    for (const name of group) {
      let count = group.length === 1 ? answer?.downloads : answer?.[name]?.downloads;
      if (isScoped) count ??= await searchDownloads(name);
      if (typeof count === 'number') counts.set(name, count);
    }
  });
  return counts;
}
