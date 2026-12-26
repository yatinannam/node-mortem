import { recordOf, type Records } from './classify.ts';
import type { Facts, Source, Verdict } from './types.ts';

export interface Note {
  text: string;
  links?: Source[];
}

export interface Epitaph {
  cause: string;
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
  const months = monthsBetween(date, now);
  if (months >= 12) return `${plural(Math.floor(months / 12), 'year')} ago`;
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

function causeOf(facts: Facts, verdict: Verdict, now: Date, records: Records): string {
  if (facts.record === 'missing') {
    return 'Not on the public npm registry. It may be private, renamed or misspelled.';
  }
  if (facts.record === 'failed') return 'The lookup failed. Try again in a minute.';
  if (facts.record === 'no-history' || !facts.lastRelease) return 'On npm, but no release history is available yet.';

  const quietFor = `No release for ${plural(Math.floor(monthsBetween(facts.lastRelease, now) / 12), 'year')}`;
  switch (verdict.causes[0]) {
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
      return 'Released within the last two years.';
  }
}

function notesOf(facts: Facts, verdict: Verdict, records: Records): Note[] {
  if (facts.record !== 'found') return [];
  const notes: Note[] = [];
  const record = recordOf(records, facts.name);
  const { latestAdvisories: latest, floorAdvisories: floor } = facts;

  if (verdict.causes[0] === 'retired' && record?.retired) {
    notes.push({ text: 'Announced by its maintainers.', links: [{ text: 'Source', url: record.retired.url }] });
  }
  if (record?.note) notes.push({ text: record.note.text, links: [{ text: 'Source', url: record.note.url }] });
  if (verdict.causes.indexOf('archived') > 0) notes.push({ text: 'Its GitHub repository is also archived.' });
  if (facts.archive === 'gone') notes.push({ text: 'GitHub cannot find the repository it names.' });
  if (latest?.length) {
    const text =
      verdict.causes[0] === 'vulnerable'
        ? 'Advisories:'
        : `The latest version has ${vulnerabilities(latest.length)}:`;
    notes.push({ text, links: advisoryLinks(latest) });
  }
  if (latest && floor && facts.floor && facts.latest) {
    const fixed = floor.filter((id) => !latest.includes(id));
    if (fixed.length) {
      const text = `Your range allows ${facts.floor}, which has ${vulnerabilities(fixed.length)} that ${facts.latest} does not.`;
      notes.push({ text });
    }
  }
  if (!latest) notes.push({ text: 'Known vulnerabilities not checked. OSV did not answer.' });
  if (facts.archive === 'unchecked') {
    notes.push({ text: 'Archive status not checked. GitHub allows 60 lookups an hour, so try later.' });
  }
  return notes;
}

/** Puts a verdict into words. Never states the result of a check that did not run. */
export function epitaph(facts: Facts, verdict: Verdict, now: Date, records: Records): Epitaph {
  return { cause: causeOf(facts, verdict, now, records), notes: notesOf(facts, verdict, records) };
}
