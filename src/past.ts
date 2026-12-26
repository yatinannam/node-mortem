import { isOlderThanYears } from './classify.ts';
import type { Grave } from './summary.ts';
import type { Status } from './types.ts';

const yearOf = (date: string): number => new Date(date).getUTCFullYear();

/** The year in which the first of these packages was published. */
export function firstYear(graves: Grave[]): number | undefined {
  const years = graves.flatMap(({ facts }) => (facts.firstRelease ? [yearOf(facts.firstRelease)] : []));
  return years.length ? years.reduce((a, b) => Math.min(a, b)) : undefined;
}

/**
 * How a package stood at the end of a year, with what is known today. `undefined`: not published yet.
 * Nobody records when a package was deprecated or a vulnerability was found. So the dead are dead from
 * the year of their last release, as on their stone, and the dying from two years after it.
 */
export function statusIn(year: number, { facts, verdict }: Grave, now: Date): Status | undefined {
  if (year >= now.getUTCFullYear()) return verdict.status;
  const { firstRelease, lastRelease } = facts;
  if (!firstRelease || !lastRelease) return 'unmarked';
  if (yearOf(firstRelease) > year) return undefined;
  const wasLast = yearOf(lastRelease) <= year;
  if (wasLast && verdict.status === 'dead') return 'dead';
  const latest = (facts.releases ?? [lastRelease]).filter((date) => yearOf(date) <= year).at(-1) ?? firstRelease;
  if (!isOlderThanYears(latest, 2, new Date(Date.UTC(year + 1, 0) - 1))) return 'alive';
  return wasLast && verdict.status === 'dying' ? 'dying' : 'zombie';
}
