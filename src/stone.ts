import { allowsMalware } from './classify.ts';
import { breakable, el, externalLink, svg } from './dom.ts';
import { ago, compact, type Note } from './epitaph.ts';
import { hand, posy } from './scenery.ts';
import { caps, silhouette } from './shapes.ts';
import { statusNames, years, type Grave } from './summary.ts';
import type { Option, Source, Status } from './types.ts';
import { weather } from './weather.ts';

const snowOn = (status: Status): string => (weather === 'snow' ? caps[status].snow : '');

export const capImage = (status: Status): SVGSVGElement => {
  const { height, outline, lines, solid } = caps[status];
  return svg(`0 0 300 ${height}`, 'stone-cap', { outline, lines, solid, snow: snowOn(status) });
};

/** The long sides of a stone, drawn like the cap so that both meet exactly. */
export function sides(): SVGSVGElement {
  const image = svg('0 0 100 100', 'sides', { edge: 'M0 0V100M100 0V100' });
  image.setAttribute('preserveAspectRatio', 'none');
  return image;
}

/** A small whole stone without writing. */
export function miniature(status: Status): SVGSVGElement {
  const { width, height, path } = silhouette(status);
  return svg(`0 0 ${width} ${height}`, `miniature miniature-${status}`, { shape: path, snow: snowOn(status) });
}

const npmPage = (name: string): Source => ({ text: name, url: `https://www.npmjs.com/package/${name}` });
const optionLink = (option: Option) => externalLink(typeof option === 'string' ? npmPage(option) : option);
const monthAndYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Puts separators between links: "a, b or c". */
function listed(links: HTMLElement[], word: string): (Node | string)[] {
  return links.flatMap((link, i) => (i === 0 ? [link] : [i === links.length - 1 ? ` ${word} ` : ', ', link]));
}

function noteItem(note: Note): HTMLElement {
  const links = note.links ?? [];
  const shown = links.slice(0, 4).map(externalLink);
  const rest = links.length - shown.length;
  const list = rest ? [...listed(shown, 'and').map((part) => (part === ' and ' ? ', ' : part)), ` and ${rest} more`] : listed(shown, 'and');
  return el('li', {}, note.text, ...(shown.length ? [' ', ...list] : []));
}

const fact = (name: string, className: string, ...value: (Node | string)[]) =>
  el('div', { class: className }, el('dt', {}, name), el('dd', {}, ...value));

/** Text with code between backticks. */
const coded = (text: string): (Node | string)[] =>
  text.split('`').map((part, i) => (i % 2 ? el('code', {}, part) : part));

function released(date: string, now: Date): (Node | string)[] {
  return [el('time', { datetime: date }, monthAndYear.format(new Date(date))), `, ${ago(date, now)}`];
}

export function renderStone({ facts, verdict, epitaph, use, tip, guide }: Grave, now: Date): HTMLElement {
  const { status } = verdict;
  const { cause, raise, notes } = epitaph;
  const isKnown = facts.record !== 'missing' && facts.record !== 'failed';

  const details = el('dl', { class: 'facts' });
  if (use.length) {
    const isLost = status === 'dead' || status === 'dying';
    details.append(fact(isLost ? 'Use instead' : 'Consider', 'act', ...listed(use.map(optionLink), 'or')));
  }
  if (tip) {
    const { text, example } = tip;
    details.append(fact('Without it', 'act tip', ...coded(text), ...(example ? [el('pre', {}, el('code', {}, example))] : [])));
  }
  if (guide) details.append(fact('Guide', '', externalLink({ text: 'How to switch, by e18e', url: guide })));
  if (raise) {
    const target = el('strong', {}, `${raise.to}${raise.major ? ' (new major version)' : ''}`);
    details.append(fact(raise.isLower ? 'Change to' : 'Raise to', 'act', target, `. ${raise.reason}`));
  }
  if (facts.lastRelease) details.append(fact('Last release', '', ...released(facts.lastRelease, now)));
  if (facts.record === 'found') {
    const count = facts.weeklyDownloads;
    details.append(fact('Downloads', '', count === undefined ? 'Not available' : `${compact(count)} last week`));
  }

  const lifespan = years(facts, status);
  const body = el(
    'div',
    { class: 'stone-body' },
    sides(),
    el('h2', {}, isKnown ? externalLink(npmPage(facts.name)) : facts.name),
    lifespan && el('p', { class: 'years' }, lifespan),
    el('p', { class: 'status' }, statusNames[status]),
    el('p', { class: cause.length > 110 ? 'cause cause-long' : 'cause' }, ...breakable(cause)),
    details.childElementCount > 0 && details,
    notes.length > 0 && el('ul', { class: 'notes', role: 'list' }, ...notes.map(noteItem)),
  );
  const atFoot = status === 'zombie' ? hand() : status === 'alive' && !allowsMalware(facts) && posy();
  const plot = el('div', { class: 'soil' }, el('div', { class: 'stone' }, capImage(status), body), atFoot);
  return el('article', { class: `grave grave-${status}` }, plot);
}
