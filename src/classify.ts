import type { Cause, Facts, PackageRecord, Verdict } from './types.ts';

export type Records = Record<string, PackageRecord>;

export const recordOf = (records: Records, name: string): PackageRecord | undefined =>
  Object.hasOwn(records, name) ? records[name] : undefined;

export function isOlderThanYears(date: string, years: number, now: Date): boolean {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - years);
  return Date.parse(date) <= cutoff.getTime();
}

/** The rules from docs/design.md. The first matching rule wins. */
export function classify(facts: Facts, now: Date, records: Records): Verdict {
  if (facts.record !== 'found') return { status: 'unmarked', causes: [] };

  const quiet = facts.lastRelease !== undefined && isOlderThanYears(facts.lastRelease, 2, now);
  const causes: Cause[] = [];
  if (facts.deprecated) causes.push('deprecated');
  if (recordOf(records, facts.name)?.retired) causes.push('retired');
  if (facts.archive === 'archived') causes.push('archived');
  const dead = causes.length > 0;
  if (quiet && facts.latestAdvisories?.length) causes.push('vulnerable');
  if (quiet) causes.push('quiet');

  if (dead) return { status: 'dead', causes };
  if (facts.lastRelease === undefined) return { status: 'unmarked', causes: [] };
  if (causes.includes('vulnerable')) return { status: 'dying', causes };
  if (quiet) return { status: 'zombie', causes };
  return { status: 'alive', causes };
}
