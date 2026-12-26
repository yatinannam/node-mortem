import { fetchHistory, fetchRepo } from './api/deps-dev.ts';
import { fetchRepoStates } from './api/github.ts';
import { existsOnNpm, fetchDownloads } from './api/npm.ts';
import { fetchAdvisories } from './api/osv.ts';
import { isOlderThanYears } from './classify.ts';
import { mapLimit, startClock } from './http.ts';
import type { Dependency, Facts } from './types.ts';

export interface Watcher {
  /** The release history of this package has been read, or could not be. */
  onRead(name: string): void;
  onStage(message: string): void;
}

const longestExamination = 60_000;
/** When this many lookups fail before a single one works, the network is down. */
const failuresBeforeGivingUp = 8;

const blank = ({ name, floor }: Dependency): Facts => ({
  name,
  floor,
  record: 'found',
  latest: undefined,
  firstRelease: undefined,
  lastRelease: undefined,
  deprecated: false,
  deprecationReason: undefined,
  weeklyDownloads: undefined,
  latestAdvisories: undefined,
  floorAdvisories: undefined,
  repo: undefined,
  archive: 'not-needed',
});

async function readHistory(dependency: Dependency): Promise<Facts> {
  const facts = blank(dependency);
  try {
    const history = await fetchHistory(dependency.name);
    if (history) return { ...facts, ...history };
    return { ...facts, record: (await existsOnNpm(dependency.name)) ? 'no-history' : 'missing' };
  } catch {
    return { ...facts, record: 'failed' };
  }
}

async function addDownloads(found: Facts[]): Promise<void> {
  const counts = await fetchDownloads(found.map((facts) => facts.name));
  for (const facts of found) facts.weeklyDownloads = counts.get(facts.name);
}

async function addAdvisories(found: Facts[]): Promise<void> {
  const pasted = found.filter((facts) => facts.floor);
  const advisories = await fetchAdvisories([
    ...found.map((facts) => ({ name: facts.name, version: facts.latest ?? '' })),
    ...pasted.map((facts) => ({ name: facts.name, version: facts.floor ?? '' })),
  ]);
  found.forEach((facts, i) => (facts.latestAdvisories = advisories[i]));
  pasted.forEach((facts, i) => (facts.floorAdvisories = advisories[found.length + i]));
}

/** Only packages without a release in a year are worth one of the 60 hourly GitHub requests. */
async function addArchiveStatus(found: Facts[], now: Date): Promise<void> {
  const suspects = found
    .filter((facts) => !facts.deprecated && facts.lastRelease && isOlderThanYears(facts.lastRelease, 1, now))
    .sort((a, b) => Date.parse(a.lastRelease ?? '') - Date.parse(b.lastRelease ?? ''));

  await mapLimit(suspects, 8, async (facts) => {
    try {
      facts.repo = await fetchRepo(facts.name, facts.latest ?? '');
      facts.archive = facts.repo ? 'unchecked' : 'no-repository';
    } catch {
      facts.archive = 'unchecked';
    }
  });

  const repos = [...new Set(suspects.flatMap((facts) => facts.repo ?? []))];
  const states = await fetchRepoStates(repos, now);
  for (const facts of suspects) {
    const state = facts.repo && states.get(facts.repo);
    if (state) facts.archive = state;
  }
}

async function collect(dependencies: Dependency[], now: Date, watcher: Watcher): Promise<Facts[]> {
  let failures = 0;
  let isOnline = false;
  const all = await mapLimit(dependencies, 8, async (dependency) => {
    if (!isOnline && failures >= failuresBeforeGivingUp) return { ...blank(dependency), record: 'failed' as const };
    const facts = await readHistory(dependency);
    if (facts.record === 'failed') failures++;
    else isOnline = true;
    watcher.onRead(dependency.name);
    return facts;
  });

  // Names nobody knows may be private, so they go no further than this.
  const found = all.filter((facts) => facts.record === 'found');
  if (found.length) {
    watcher.onStage('Checking downloads, vulnerabilities and archived repositories');
    await Promise.all([addDownloads(found), addAdvisories(found), addArchiveStatus(found, now)]);
  }
  return all;
}

/**
 * Collects the facts about every dependency. A failing service leaves gaps, never an exception.
 * `cancelled` ends it early. Wait for the result before starting another one.
 */
export async function holdInquest(
  dependencies: Dependency[],
  now: Date,
  watcher: Watcher,
  cancelled?: AbortSignal,
): Promise<Facts[]> {
  const limits = [AbortSignal.timeout(longestExamination), ...(cancelled ? [cancelled] : [])];
  startClock(AbortSignal.any(limits));
  try {
    return await collect(dependencies, now, watcher);
  } finally {
    startClock(undefined);
  }
}
