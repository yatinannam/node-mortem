import type { Cause, Facts, PackageRecord, Verdict } from './types.ts';

export type Records = Record<string, PackageRecord>;

export const recordOf = (records: Records, name: string): PackageRecord | undefined =>
  Object.hasOwn(records, name) ? records[name] : undefined;

export function isOlderThanYears(date: string, years: number, now: Date): boolean {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - years);
  return Date.parse(date) <= cutoff.getTime();
}

/** Whole years since a date, counted the same way as the rules count them. */
export function fullYears(date: string, now: Date): number {
  let years = Math.max(0, now.getUTCFullYear() - new Date(date).getUTCFullYear());
  while (years > 0 && !isOlderThanYears(date, years, now)) years--;
  return years;
}

export const isMalware = (advisory: string): boolean => advisory.startsWith('MAL-');

/** True when OSV gave no full answer for the latest version or for the lowest one the range allows. */
export const lacksAdvisories = ({ latestAdvisories, floor, floorAdvisories }: Facts): boolean =>
  !latestAdvisories || (floor !== undefined && !floorAdvisories);

/** True when the lowest version the range allows is reported as malware, unless the verdict already says so. */
export const allowsMalware = ({ latest, floor, latestAdvisories, floorAdvisories }: Facts): boolean => {
  const isCovered = floor === latest && latestAdvisories?.some(isMalware);
  return !isCovered && (floorAdvisories?.some(isMalware) ?? false);
};

/**
 * npm replaces packages it takes down with versions such as 0.0.1-security. Anyone could
 * publish such a version, so this alone never hides a malware report.
 */
const isPlaceholder = (version: string | undefined): boolean => /^0\.0\.\d+-security(\.\d+)?$/.test(version ?? '');

/** The rules from docs/design.md. The first matching rule wins. */
export function classify(facts: Facts, now: Date, records: Records): Verdict {
  if (facts.record !== 'found') return { status: 'unmarked', causes: [] };

  const quiet = facts.lastRelease !== undefined && isOlderThanYears(facts.lastRelease, 2, now);
  const causes: Cause[] = [];
  if (isPlaceholder(facts.latest)) causes.push('removed');
  if (facts.latestAdvisories?.some(isMalware)) causes.push('malware');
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
