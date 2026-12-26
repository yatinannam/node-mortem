import { recordOf, type Records } from './classify.ts';
import { el, externalLink, svg } from './dom.ts';
import { ago, compact, epitaph, type Note } from './epitaph.ts';
import { caps } from './shapes.ts';
import type { Facts, Source, Verdict } from './types.ts';
import { statusNames, years } from './summary.ts';

export const capImage = (status: Verdict['status'], className: string): SVGSVGElement => {
  const { height, outline, lines, solid } = caps[status];
  return svg(`0 0 300 ${height}`, className, { outline, lines, solid });
};

const npmPage = (name: string): Source => ({ text: name, url: `https://www.npmjs.com/package/${name}` });
const fullDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Puts separators between links: "a, b or c". */
function listed(links: HTMLElement[], word: string): (Node | string)[] {
  return links.flatMap((link, i) => (i === 0 ? [link] : [i === links.length - 1 ? ` ${word} ` : ', ', link]));
}

function noteItem(note: Note): HTMLElement {
  const links = note.links ?? [];
  const shown = links.slice(0, 4).map(externalLink);
  const rest = links.length - shown.length;
  return el('li', {}, note.text, ...(shown.length ? [' ', ...listed(shown, rest ? ',' : 'and')] : []), rest > 0 && ` and ${rest} more`);
}

const fact = (name: string, ...value: (Node | string)[]) => el('div', {}, el('dt', {}, name), el('dd', {}, ...value));

export function renderStone(facts: Facts, verdict: Verdict, now: Date, records: Records): HTMLLIElement {
  const { status } = verdict;
  const { cause, notes } = epitaph(facts, verdict, now, records);
  const known = facts.record !== 'missing' && facts.record !== 'failed';
  const alternatives = recordOf(records, facts.name)?.use ?? [];

  const details = el('dl', { class: 'facts' });
  if (facts.lastRelease) {
    const date = new Date(facts.lastRelease);
    const time = el('time', { datetime: facts.lastRelease }, fullDate.format(date));
    details.append(fact('Last release', time, `, ${ago(facts.lastRelease, now)}`));
  }
  if (facts.record === 'found') {
    const count = facts.weeklyDownloads;
    details.append(fact('Downloads last week', count === undefined ? 'Not available' : compact(count)));
  }
  if (alternatives.length) {
    const links = alternatives.map((option) => externalLink(typeof option === 'string' ? npmPage(option) : option));
    details.append(fact('Use instead', ...listed(links, 'or')));
  }

  const lifespan = years(facts, status);
  const body = el(
    'div',
    { class: 'stone-body' },
    el('h3', {}, known ? externalLink(npmPage(facts.name)) : facts.name),
    lifespan && el('p', { class: 'years' }, lifespan),
    el('p', { class: 'status' }, statusNames[status]),
    el('p', { class: 'cause' }, cause),
    details.childElementCount > 0 && details,
    notes.length > 0 && el('ul', { class: 'notes' }, ...notes.map(noteItem)),
  );
  return el('li', { class: `grave grave-${status}` }, el('div', { class: 'plot' }, el('div', { class: 'stone' }, capImage(status, 'stone-cap'), body)));
}
