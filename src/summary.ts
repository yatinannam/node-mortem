import { allowsMalware, classify, lacksAdvisories, recordOf, type Records } from './classify.ts';
import { epitaph, type Epitaph } from './epitaph.ts';
import type { Advice, Facts, Status, Verdict } from './types.ts';

/** Worst first. This is the order of the page. */
export const statuses: Status[] = ['dead', 'dying', 'zombie', 'unmarked', 'alive'];

export const statusNames: Record<Status, string> = {
  dead: 'Dead',
  dying: 'Dying',
  zombie: 'Zombie',
  unmarked: 'Unmarked',
  alive: 'Alive',
};

export interface Grave extends Advice {
  facts: Facts;
  verdict: Verdict;
  epitaph: Epitaph;
}

const isTroubled = ({ status }: Verdict): boolean => status === 'dead' || status === 'dying' || status === 'zombie';

/**
 * Judges a package and writes its stone. Advice from `borrow` only counts for packages in
 * trouble, because that list also suggests smaller packages in place of healthy ones.
 */
export function bury(facts: Facts, now: Date, records: Records, borrow?: (name: string) => Advice | undefined): Grave {
  const verdict = classify(facts, now, records);
  const own = recordOf(records, facts.name)?.use;
  const borrowed = isTroubled(verdict) ? borrow?.(facts.name) : undefined;
  return {
    facts,
    verdict,
    epitaph: epitaph(facts, verdict, now, records),
    use: own ?? borrowed?.use ?? [],
    tip: own ? undefined : borrowed?.tip,
    guide: borrowed?.guide,
  };
}

/** Alive, and nothing on its stone to act on. */
export const isHealthy = ({ verdict, epitaph: { raise, notes }, use }: Grave): boolean =>
  verdict.status === 'alive' && !raise && notes.length === 0 && use.length === 0;

/** Malware needs action today, also in the pasted range only. A package npm took down comes next. */
const urgency = ({ facts, verdict: { causes } }: Grave): number =>
  causes.includes('malware') || allowsMalware(facts) ? 2 : causes[0] === 'removed' ? 1 : 0;

/** The status of a package at some time. `undefined`: not published yet. */
export type StatusOf = (grave: Grave) => Status | undefined;
export const today: StatusOf = ({ verdict }) => verdict.status;

export const countOf = (graves: Grave[], status: Status, statusOf = today): number =>
  graves.filter((grave) => statusOf(grave) === status).length;

/** A check that did not run may hide a death. Packages that are not on npm have nothing to check. */
const isInDoubt = ({ facts }: Grave): boolean =>
  facts.record === 'failed' || facts.archive === 'unchecked' || (facts.record === 'found' && lacksAdvisories(facts));

/** Something lives and nobody is dead or dying, as far as every check can tell. Malware in reach spoils it. */
export const isPeaceful = (graves: Grave[], statusOf = today): boolean =>
  countOf(graves, 'alive', statusOf) > 0 &&
  countOf(graves, 'dead', statusOf) + countOf(graves, 'dying', statusOf) === 0 &&
  !graves.some((grave) => isInDoubt(grave) || allowsMalware(grave.facts));

/** Malware before all, then the worst status first. Then stones with something to act on, then the best known. */
export function sortGraves(graves: Grave[]): Grave[] {
  return [...graves].sort(
    (a, b) =>
      urgency(b) - urgency(a) ||
      statuses.indexOf(a.verdict.status) - statuses.indexOf(b.verdict.status) ||
      Number(isHealthy(a)) - Number(isHealthy(b)) ||
      (b.facts.weeklyDownloads ?? 0) - (a.facts.weeklyDownloads ?? 0) ||
      (a.facts.name < b.facts.name ? -1 : 1),
  );
}

/**
 * Four stones for the share image: the first of each troubled status, then the worst of the rest.
 * Without burials, the best known of the living.
 * Unmarked packages are left out, because their names may be private.
 */
export function chooseStones(sorted: Grave[]): Grave[] {
  const known = sorted.filter((grave) => grave.verdict.status !== 'unmarked');
  if (isPeaceful(sorted)) {
    const living = known.filter((grave) => grave.verdict.status === 'alive');
    living.sort((a, b) => (b.facts.weeklyDownloads ?? 0) - (a.facts.weeklyDownloads ?? 0));
    return [...new Set([...living, ...known])].slice(0, 4);
  }
  const firsts = (['dead', 'dying', 'zombie'] as Status[]).flatMap(
    (status) => known.find((grave) => grave.verdict.status === status) ?? [],
  );
  const chosen = new Set([...firsts, ...known]);
  return sortGraves([...chosen].slice(0, 4));
}

const small =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

/** "seventy-two". From a hundred on, digits. */
export function inWords(count: number): string {
  if (count > 99) return String(count);
  if (count < 20) return small[count] ?? '';
  const ten = tens[Math.floor(count / 10) - 2] ?? '';
  return count % 10 ? `${ten}-${small[count % 10]}` : ten;
}

/** "11 dead, 1 dying, 2 zombies and 40 alive". Leaves out empty groups. */
export function tally(graves: Grave[], write: (count: number) => string = String, statusOf = today): string {
  const parts = statuses.flatMap((status) => {
    const count = countOf(graves, status, statusOf);
    if (!count) return [];
    return [`${write(count)} ${status === 'zombie' && count > 1 ? 'zombies' : statusNames[status].toLowerCase()}`];
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? '');
}

/** The headline, in words because the old numeral one looks like a letter. */
export function headline(graves: Grave[], statusOf = today): string {
  const sentence = tally(graves, inWords, statusOf);
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/** The years on the stone. Only the dead get a second one. */
export function years(facts: Facts, status: Status): string | undefined {
  if (!facts.firstRelease || !facts.lastRelease) return undefined;
  const from = new Date(facts.firstRelease).getUTCFullYear();
  if (status !== 'dead') return `Since ${from}`;
  const to = new Date(facts.lastRelease).getUTCFullYear();
  return from === to ? String(from) : `${from}\u2013${to}`;
}
