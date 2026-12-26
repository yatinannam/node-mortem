import type { Facts, Status, Verdict } from './types.ts';

/** Worst first. This is the order of the page. */
export const statuses: Status[] = ['dead', 'dying', 'zombie', 'unmarked', 'alive'];

export const statusNames: Record<Status, string> = {
  dead: 'Dead',
  dying: 'Dying',
  zombie: 'Zombie',
  unmarked: 'Unmarked',
  alive: 'Alive',
};

export interface Grave {
  facts: Facts;
  verdict: Verdict;
}

export const countOf = (graves: Grave[], status: Status): number =>
  graves.filter((grave) => grave.verdict.status === status).length;

/** Worst status first, then the most downloaded, which are the best known. */
export function sortGraves(graves: Grave[]): Grave[] {
  return [...graves].sort(
    (a, b) =>
      statuses.indexOf(a.verdict.status) - statuses.indexOf(b.verdict.status) ||
      (b.facts.weeklyDownloads ?? 0) - (a.facts.weeklyDownloads ?? 0) ||
      (a.facts.name < b.facts.name ? -1 : 1),
  );
}

/**
 * Four stones for the share image: the first of each troubled status, then the worst of the rest.
 * Unmarked packages are left out, because their names may be private.
 */
export function chooseStones(sorted: Grave[]): Grave[] {
  const known = sorted.filter((grave) => grave.verdict.status !== 'unmarked');
  const firsts = (['dead', 'dying', 'zombie'] as Status[]).flatMap(
    (status) => known.find((grave) => grave.verdict.status === status) ?? [],
  );
  const chosen = new Set([...firsts, ...known]);
  return sortGraves([...chosen].slice(0, 4));
}

/** "11 dead, 1 dying, 2 zombies and 40 alive". Leaves out empty groups. */
export function tally(graves: Grave[]): string {
  const parts = statuses.flatMap((status) => {
    const count = countOf(graves, status);
    if (!count) return [];
    return [`${count} ${status === 'zombie' && count > 1 ? 'zombies' : statusNames[status].toLowerCase()}`];
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? '');
}

/** The years on the stone. Only the dead get a second one. */
export function years(facts: Facts, status: Status): string | undefined {
  if (!facts.firstRelease || !facts.lastRelease) return undefined;
  const from = new Date(facts.firstRelease).getUTCFullYear();
  if (status !== 'dead') return `Since ${from}`;
  const to = new Date(facts.lastRelease).getUTCFullYear();
  return from === to ? String(from) : `${from}\u2013${to}`;
}
