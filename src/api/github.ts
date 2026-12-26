import { getJson, HttpError, mapLimit } from '../http.ts';

export type RepoState = 'archived' | 'active' | 'gone' | 'unchecked';

const cacheKey = 'node-mortem:archive';
const day = 86_400_000;
type Cache = Record<string, { archived: boolean; at: number }>;

function readCache(): Cache {
  try {
    // Spreading turns anything else that may be stored there into a plain object.
    return { ...(JSON.parse(localStorage.getItem(cacheKey) ?? '{}') as Cache) };
  } catch {
    return {};
  }
}

function writeCache(cache: Cache): void {
  try {
    localStorage.setItem(cacheKey, JSON.stringify(cache));
  } catch {
    // Storage can be full or blocked. The page works without it.
  }
}

/**
 * Asks GitHub whether repositories are archived, in the order given. Without a
 * login it answers 60 times an hour, so results are cached and reaching the limit
 * ends the round. Other failures only affect their own repository.
 */
export async function fetchRepoStates(repos: string[], now: Date): Promise<Map<string, RepoState>> {
  const cache = readCache();
  const states = new Map<string, RepoState>();
  let refused = false;

  await mapLimit(repos, 4, async (repo) => {
    const known = Object.hasOwn(cache, repo) ? cache[repo] : undefined;
    if (known && now.getTime() - known.at < (known.archived ? 30 : 1) * day) {
      states.set(repo, known.archived ? 'archived' : 'active');
      return;
    }
    if (refused) {
      states.set(repo, 'unchecked');
      return;
    }
    try {
      const answer = await getJson<{ archived: boolean }>(`https://api.github.com/repos/${repo}`, {}, 0);
      if (answer) cache[repo] = { archived: answer.archived, at: now.getTime() };
      states.set(repo, !answer ? 'gone' : answer.archived ? 'archived' : 'active');
    } catch (error) {
      if (error instanceof HttpError && (error.status === 403 || error.status === 429)) refused = true;
      states.set(repo, 'unchecked');
    }
  });

  writeCache(cache);
  return states;
}
