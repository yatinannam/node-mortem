import { allowsMalware, fullYears, isMalware, lacksAdvisories, recordOf, type Records } from './classify.ts';
import type { Facts, Source, Verdict } from './types.ts';
import { compareVersions } from './version.ts';

export interface Note {
  text: string;
  links?: Source[];
}

/** Advice to replace the lowest version the pasted range allows with the latest one. */
export interface Raise {
  to: string;
  major: boolean;
  /** The latest version can be the lower one, after a bad release was withdrawn. */
  isLower: boolean;
  reason: string;
}

export interface Epitaph {
  cause: string;
  raise?: Raise;
  notes: Note[];
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const vulnerabilities = (count: number) => plural(count, 'known vulnerability', 'known vulnerabilities');
const advisoryLinks = (ids: string[]): Source[] =>
  ids.map((id) => ({ text: id, url: `https://osv.dev/vulnerability/${encodeURIComponent(id)}` }));

function monthsBetween(date: string, now: Date): number {
  const then = new Date(date);
  const months = (now.getUTCFullYear() - then.getUTCFullYear()) * 12 + now.getUTCMonth() - then.getUTCMonth();
  return now.getUTCDate() < then.getUTCDate() ? months - 1 : months;
}

export function ago(date: string, now: Date): string {
  const years = fullYears(date, now);
  if (years >= 1) return `${plural(years, 'year')} ago`;
  const months = monthsBetween(date, now);
  if (months >= 1) return `${plural(months, 'month')} ago`;
  const days = Math.floor((now.getTime() - Date.parse(date)) / 86_400_000);
  return days < 1 ? 'today' : `${plural(days, 'day')} ago`;
}

const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const compact = (value: number): string => compactNumber.format(value);

function quote(message: string | undefined): string {
  const text = (message ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Deprecated by its maintainers.';
  const short = text.length > 200 ? `${text.slice(0, 197).trimEnd()}...` : text;
  return `Deprecated by its maintainers: \u201c${short}\u201d`;
}

const malwareInRange = ({ floor }: Facts): string =>
  `Your range allows ${floor}, which is reported as malware. Check any machine that installed it.`;

function causeOf(facts: Facts, verdict: Verdict, now: Date, records: Records): string {
  if (facts.record === 'missing') {
    return 'Not on the public npm registry. It may be private, renamed or misspelled.';
  }
  if (facts.record === 'failed') return 'The lookup failed. Try again in a minute.';
  if (facts.record === 'no-history') return 'On npm, but no release history is available yet.';

  // Without a date no rule about time can apply, so the wording below is not used either.
  const quietFor = `No release for ${plural(facts.lastRelease ? fullYears(facts.lastRelease, now) : 0, 'year')}`;
  if (allowsMalware(facts) && verdict.status !== 'dead') return malwareInRange(facts);
  switch (verdict.causes[0]) {
    case 'malware':
      return 'The latest version is reported as malware. Remove it, and check any machine that installed it.';
    case 'removed':
      return verdict.causes.includes('malware')
        ? 'Its latest version looks like the placeholder npm leaves when it removes a package, and there is a malware report under this name. Remove it, and check any machine that installed it.'
        : 'Its latest version looks like the placeholder npm leaves when it removes a package.';
    case 'deprecated':
      return quote(facts.deprecationReason);
    case 'retired':
      return recordOf(records, facts.name)?.retired?.text ?? '';
    case 'archived':
      return `${quietFor}, and its GitHub repository is archived.`;
    case 'vulnerable':
      return `${quietFor}, and the latest version has ${vulnerabilities(facts.latestAdvisories?.length ?? 0)}.`;
    case 'quiet':
      return facts.latestAdvisories
        ? `${quietFor} and no known vulnerabilities. It may simply be finished.`
        : `${quietFor}. It may simply be finished.`;
    default:
      return facts.lastRelease ? 'Released within the last two years.' : 'npm gives no release dates for it.';
  }
}

/** Problems of the lowest allowed version that the latest version does not have. */
function floorTrouble(facts: Facts): string | undefined {
  const { latest, floor, latestAdvisories, floorAdvisories } = facts;
  if (allowsMalware(facts)) return 'is reported as malware.';
  if (!latest || !floor || !latestAdvisories || !floorAdvisories || latestAdvisories.some(isMalware)) return undefined;
  const fixed = floorAdvisories.filter((id) => !latestAdvisories.includes(id));
  return fixed.length ? `has ${vulnerabilities(fixed.length)} that ${latest} does not.` : undefined;
}

function raiseOf(facts: Facts, verdict: Verdict): Raise | undefined {
  const trouble = floorTrouble(facts);
  // Nobody is sent to a version that was not checked itself.
  if (!trouble || !facts.floor || !facts.latest || !facts.latestAdvisories || verdict.status === 'dead') return undefined;
  const isLower = compareVersions(facts.latest, facts.floor) < 0;
  const major = !isLower && facts.floor.split('.')[0] !== facts.latest.split('.')[0];
  return { to: facts.latest, major, isLower, reason: `${facts.floor} ${trouble}` };
}

function notesOf(facts: Facts, verdict: Verdict, records: Records): Note[] {
  if (facts.record !== 'found') return [];
  const notes: Note[] = [];
  const record = recordOf(records, facts.name);
  const reports = [...(facts.latestAdvisories ?? []), ...(facts.floorAdvisories ?? [])].filter(isMalware);
  const malware = [...new Set(reports)];
  const vulnerable = facts.latestAdvisories?.filter((id) => !isMalware(id)) ?? [];
  const trouble = floorTrouble(facts);

  if (malware.length) notes.push({ text: 'Report:', links: advisoryLinks(malware) });
  if (verdict.causes[0] === 'retired' && record?.retired) {
    notes.push({ text: 'Announced by its maintainers.', links: [{ text: 'Source', url: record.retired.url }] });
  }
  if (record?.note) notes.push({ text: record.note.text, links: [{ text: 'Source', url: record.note.url }] });
  if (verdict.causes.indexOf('archived') > 0) notes.push({ text: 'Its GitHub repository is also archived.' });
  if (facts.archive === 'gone') notes.push({ text: 'GitHub cannot find the repository it names.' });
  if (vulnerable.length) {
    const text =
      verdict.causes[0] === 'vulnerable'
        ? 'Advisories:'
        : `The latest version has ${vulnerabilities(vulnerable.length)}:`;
    notes.push({ text, links: advisoryLinks(vulnerable) });
  }
  if (verdict.status === 'dead' && allowsMalware(facts)) notes.push({ text: malwareInRange(facts) });
  else if (trouble && verdict.status === 'dead') notes.push({ text: `Your range allows ${facts.floor}, which ${trouble}` });
  if (!facts.latestAdvisories) notes.push({ text: 'Known vulnerabilities not checked. OSV gave no full answer.' });
  else if (lacksAdvisories(facts)) {
    notes.push({ text: `Known vulnerabilities of ${facts.floor} not checked. OSV gave no full answer.` });
  }
  if (facts.archive === 'unchecked') {
    notes.push({ text: 'Archive status not checked. GitHub allows 60 lookups an hour, so it may work later.' });
  }
  return notes;
}

/** Puts a verdict into words. Never states the result of a check that did not run. */
export function epitaph(facts: Facts, verdict: Verdict, now: Date, records: Records): Epitaph {
  const raise = raiseOf(facts, verdict);
  return { cause: causeOf(facts, verdict, now, records), ...(raise && { raise }), notes: notesOf(facts, verdict, records) };
}
