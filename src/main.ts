import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { Crow } from './crow.ts';
import { Detail } from './detail.ts';
import { byId, el, openModal } from './dom.ts';
import { example } from './example.ts';
import { takeFiles } from './files.ts';
import { getText } from './http.ts';
import { holdInquest } from './inquest.ts';
import { gust, jumpTo, sink, smoothScrolling, surface } from './motion.ts';
import { parsePackageJson, type ParseResult } from './parse.ts';
import { firstYear, statusIn } from './past.ts';
import { records } from './records.ts';
import { stars, willow } from './scenery.ts';
import { setUpSharing, type Result } from './sharing.ts';
import { play } from './sound.ts';
import { parseRepoLink, query, rawUrl, shortLink, type RepoFolder } from './source.ts';
import { capImage, miniature, sides } from './stone.ts';
import { bury, countOf, headline, inWords, isPeaceful, sortGraves, statuses, statusNames, type Grave } from './summary.ts';
import { setUpSwitches } from './switches.ts';
import { Timeline } from './timeline.ts';
import type { Status } from './types.ts';
import { showWeather, weather } from './weather.ts';
import { Yard } from './yard.ts';

type Filter = Status | 'all';
type Parsed = Extract<ParseResult, { ok: true }>;

const announcer = byId('announcer', HTMLElement);
const intake = byId('intake', HTMLElement);
const slab = byId('slab', HTMLElement);
const heading = byId('title', HTMLElement);
const paste = byId('paste', HTMLTextAreaElement);
const examine = byId('examine', HTMLButtonElement);
const problem = byId('problem', HTMLElement);
const yardView = byId('yard', HTMLElement);
const origin = byId('origin', HTMLElement);
const summary = byId('summary', HTMLElement);
const progress = byId('progress', HTMLElement);
const filters = byId('filters', HTMLElement);
const yardProblem = byId('yard-problem', HTMLElement);
const said = byId('chosen', HTMLElement);
const rules = byId('rules', HTMLDialogElement);
const usualTitle = document.title;

let screen: 'intake' | 'yard' = 'intake';
let result: Result = { graves: [], examinedAt: new Date() };
/** The stones that the filter shows. */
let shown: Grave[] = [];
let filter: Filter = 'all';
/** The year that the yard shows. From the last one on, that is today. */
let year = Infinity;
const statusOf = (grave: Grave): Status | undefined => statusIn(year, grave, result.examinedAt);
let chosen: Grave | undefined;
/** What the line below the headline says about the result of today. */
let advice = '';

/** Numbers the examinations. Starts at the time, so that numbers in the history of a reloaded page never fit. */
let count = Date.now();
/** The examination that `result` belongs to, once it is complete. */
let finished = 0;
/** Ends the examination that is running. */
let stop = new AbortController();
let isBusy = false;
let queue = Promise.resolve();

const setSharing = setUpSharing(
  () => result,
  () => chosen,
);
const yard = new Yard(byId('plots', HTMLUListElement), (grave, isStep) => {
  // On narrow windows arrow keys only move. The sheet opens on Enter or a tap.
  if (isStep && !detail.isBeside) return;
  play('stone');
  choose(grave);
  detail.open();
});
const detail = new Detail({
  step(by) {
    const index = chosen ? shown.indexOf(chosen) : -1;
    const next = shown.at((index + by) % shown.length);
    if (!next) return;
    play('stone');
    choose(next);
    yard.follow(next);
  },
  closed() {
    if (chosen && screen === 'yard') yard.point(chosen, true);
  },
  moved() {
    if (finished && screen === 'yard') settle();
  },
});

const timeline = new Timeline(travel, () => (announcer.textContent = summary.textContent));

/** A large list, so it does not hold up the page. */
const borrowed = import('./borrowed.ts').then(
  ({ borrowedAdvice }) => borrowedAdvice,
  () => undefined,
);

/* The scenery */

const tree = willow();
byId('tree', HTMLElement).append(tree);
tree.addEventListener('pointerenter', () => {
  if (gust(tree)) play('wind');
});
intake.prepend(stars());
if (weather === 'fog') intake.append(el('div', { class: 'mist', 'aria-hidden': 'true' }, el('i'), el('i')));
showWeather();
setUpSwitches();
const crow = new Crow();
byId('slab-cap', HTMLElement).append(capImage('dead'));
byId('slab-body', HTMLElement).prepend(sides());
for (const place of document.querySelectorAll<HTMLElement>('[data-stone]')) {
  place.prepend(miniature(place.dataset.stone as Status));
}
smoothScrolling();
gust(tree);

/* The yard: choosing and filtering */

function choose(grave: Grave, isSaid = true): void {
  chosen = grave;
  yard.select(grave);
  detail.show(grave, shown.indexOf(grave), shown.length, result.examinedAt);
  // A name that npm does not know may be a private one, which does not belong on an image.
  byId('share-one', HTMLButtonElement).hidden = grave.verdict.status === 'unmarked';
  const status = statusNames[grave.verdict.status].toLowerCase();
  // Inside the sheet, because everything outside an open dialog is silent.
  said.textContent = isSaid ? `${grave.facts.name}, ${status}. ${grave.epitaph.cause}` : '';
}

function show(next: Filter): void {
  filter = next;
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }
  shown = result.graves.filter((grave) => filter === 'all' || statusOf(grave) === filter);
}

/** Shows the yard as it was in another year, and says how many had died by then. */
function travel(to: number): string {
  year = to;
  const { graves, examinedAt } = result;
  const isToday = year >= examinedAt.getUTCFullYear();
  const words = headline(graves, statusOf);
  for (const button of filters.querySelectorAll('button')) {
    const kind = button.dataset.filter as Filter;
    const count = kind === 'all' ? graves.filter(statusOf).length : countOf(graves, kind, statusOf);
    button.disabled = count === 0;
    const number = button.querySelector('span');
    if (number) number.textContent = String(count);
  }
  if (filter !== 'all') {
    show('all');
    yard.show(shown, statusOf, false);
    settle();
  }
  const deaths = yard.look(statusOf, isPeaceful(graves, statusOf));
  if (deaths) play(isToday ? 'bell' : 'stone');
  summary.textContent = isToday ? words : `${year}: ${words.charAt(0).toLowerCase()}${words.slice(1)}`;
  progress.textContent = isToday ? advice : 'Seen from today: whatever is dead now counts as dead from its last release.';
  return `${year}: ${words}`;
}

/** Puts a stone on show after the list or the window changed: the one that was there, or the first. */
function settle(): void {
  const grave = chosen && shown.includes(chosen) ? chosen : shown[0];
  if (!grave) return;
  if (detail.isBeside) choose(grave, false);
  else yard.point(grave);
}

function filterButton(filter: Filter, name: string, count: number): HTMLButtonElement {
  const button = el(
    'button',
    { type: 'button', class: 'filter', 'data-filter': filter },
    filter !== 'all' && miniature(filter),
    `${name} `,
    el('span', {}, String(count)),
  );
  button.disabled = count === 0;
  button.addEventListener('click', () => {
    timeline.pause();
    show(filter);
    yard.show(shown, statusOf, isPeaceful(result.graves, statusOf));
    settle();
    const kind = filter === 'all' ? '' : `${name.toLowerCase()} `;
    announcer.textContent = `Showing ${shown.length} ${kind}${shown.length === 1 ? 'package' : 'packages'}`;
  });
  return button;
}

/* Moving between the two screens */

function closeDialogs(): void {
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close();
}

function showYard(): void {
  closeDialogs();
  problem.textContent = '';
  yardProblem.textContent = '';
  document.title = result.link ? `${result.link}: Node Mortem` : usualTitle;
  const enter = () => {
    intake.hidden = true;
    yardView.hidden = false;
    jumpTo(0);
    summary.focus({ preventScroll: true });
  };
  if (screen === 'yard') enter();
  else {
    play('earth');
    crow.leave();
    sink(slab, enter);
  }
  screen = 'yard';
}

function showIntake(): void {
  closeDialogs();
  problem.textContent = '';
  document.title = usualTitle;
  if (screen === 'intake') return;
  screen = 'intake';
  timeline.pause();
  crow.settle();
  yardView.hidden = true;
  intake.hidden = false;
  surface(slab);
  jumpTo(0);
  // A focused text box would open the keyboard on a phone.
  if (matchMedia('(hover: hover)').matches) {
    paste.focus({ preventScroll: true });
    // The next paste replaces what is there.
    paste.select();
  } else heading.focus({ preventScroll: true });
}

/** `run` is the number of the examination that an entry shows, or 0 for the first screen. */
function remember(run: number, address = '', isReplacing = false): void {
  history[isReplacing ? 'replaceState' : 'pushState']({ run }, '', address || location.pathname);
}

/** Follows the address and the history entry, after a link, Back or Forward. */
function restore(): void {
  cancel();
  const { run } = (history.state ?? {}) as { run?: number };
  if (run && run === finished) {
    showYard();
    settle();
    return;
  }
  showIntake();
  const link = new URLSearchParams(location.search).get('repo');
  if (link === null) return;
  paste.value = link;
  if (parseRepoLink(link)) start(link, '', true);
  else complain('This address does not name a GitHub repository. It should end like ?repo=expressjs/express.', true);
}

/* Examining */

/** Says what went wrong on the screen that is on show. What is there stays there. */
function complain(message: string, isInputWrong = false): void {
  (screen === 'yard' ? yardProblem : problem).textContent = message;
  if (screen === 'yard') return;
  paste.setAttribute('aria-invalid', String(isInputWrong));
  if (isInputWrong) paste.focus();
}

/** The button stays focusable while busy, so keyboard users keep their place. */
function setBusy(busy: boolean, label = 'Examining'): void {
  isBusy = busy;
  examine.textContent = busy ? label : 'Examine dependencies';
  examine.setAttribute('aria-disabled', String(busy));
}

function cancel(): void {
  stop.abort();
  setBusy(false);
}

async function inspect(run: number, parsed: Parsed, label: string, link: string | undefined, signal: AbortSignal) {
  const { dependencies, skipped } = parsed;
  const total = dependencies.length;
  const packages = `${inWords(total)} ${total === 1 ? 'package' : 'packages'}`;
  const examinedAt = new Date();
  let read = 0;

  finished = 0;
  result = { graves: [], examinedAt, link };
  chosen = undefined;
  setSharing(false);
  detail.clear();
  filters.replaceChildren();
  timeline.close();
  year = Infinity;
  origin.textContent = label;
  summary.textContent = `Examining ${packages}`;
  announcer.textContent = `Examining ${packages}`;
  progress.textContent = 'Reading release histories';
  yard.dig(total);
  showYard();

  const facts = await holdInquest(
    dependencies,
    examinedAt,
    {
      onRead: () => {
        if (signal.aborted) return;
        yard.markRead();
        progress.textContent = `Reading release histories: ${++read} of ${total}`;
      },
      onStage: (message) => {
        if (!signal.aborted) progress.textContent = message;
      },
    },
    signal,
  );
  if (signal.aborted) return;
  if (facts.every((one) => one.record === 'failed')) {
    remember(0, '', true);
    showIntake();
    complain('No package could be looked up. Check your connection or ad blocker, then try again.');
    return;
  }

  const borrow = await borrowed;
  if (signal.aborted) return;
  result.graves = sortGraves(facts.map((one) => bury(one, examinedAt, records, borrow)));
  finished = run;
  const { graves } = result;
  summary.textContent = headline(graves);
  announcer.textContent = headline(graves);
  advice =
    [
      skipped.length > 0 && `Skipped, because they do not come from the npm registry: ${skipped.join(', ')}.`,
      !borrow && 'Part of the replacement list did not load. Reload the page to get all advice.',
    ]
      .filter(Boolean)
      .join(' ') || (detail.isBeside ? '' : 'Choose a stone to read it.');
  progress.textContent = advice;
  filters.replaceChildren(
    filterButton('all', 'All', graves.length),
    ...statuses
      .filter((status) => status !== 'unmarked' || countOf(graves, status) > 0)
      .map((status) => filterButton(status, statusNames[status], countOf(graves, status))),
  );
  setSharing(true);
  show('all');
  yard.raise(shown, isPeaceful(graves));
  timeline.open(firstYear(graves), examinedAt.getUTCFullYear());
  settle();
  if (countOf(graves, 'dead')) play('bell');
  else if (isPeaceful(graves)) play('bird');
}

/** Takes the text of a package.json or a link to one. A good one ends the examination that is running. */
function start(text: string, label: string, isLanding = false): void {
  const place = parseRepoLink(text);
  const parsed = place ? undefined : parsePackageJson(text);
  if (parsed && !parsed.ok) {
    const isOneLine = /^[^{}\n]+$/.test(text.trim());
    const hint = 'Paste a whole package.json, or a GitHub link such as github.com/expressjs/express.';
    return complain(isOneLine ? hint : parsed.error, true);
  }

  cancel();
  stop = new AbortController();
  const { signal } = stop;
  const run = ++count;
  problem.textContent = '';
  paste.setAttribute('aria-invalid', 'false');
  setBusy(true, place && 'Fetching the file');
  const work = async () => {
    if (signal.aborted) return;
    try {
      const source = place ? await fetchFile(place, signal) : parsed;
      if (!source) return;
      const link = place && shortLink(place);
      remember(run, link && query(link), isLanding);
      await inspect(run, source, link ?? label, link, signal);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };
  // One after the other. An unexpected error must not block the next one.
  queue = queue.catch(() => undefined).then(work);
}

/** The package.json at a place on GitHub. Says what is wrong and returns nothing if there is none. */
async function fetchFile(place: RepoFolder, signal: AbortSignal): Promise<Parsed | undefined> {
  let source: string | undefined;
  try {
    source = await getText(rawUrl(place), signal);
  } catch {
    if (!signal.aborted) complain('GitHub did not answer. Check your connection, then try again.');
    return undefined;
  }
  if (source === undefined) {
    const hint = 'It may be in another folder, or the repository is private.';
    complain(`There is no package.json at that address. ${hint}`, true);
    return undefined;
  }
  const parsed = parsePackageJson(source);
  if (parsed.ok) return parsed;
  complain(`${parsed.error} In a repository with many packages, link to the folder of one.`, true);
  return undefined;
}

/** A dropped or chosen file. A wrong one changes nothing but the message. */
function startFile(text: string, name: string): void {
  const parsed = parsePackageJson(text);
  if (!parsed.ok) return complain(`${name}: ${parsed.error}`);
  paste.value = text;
  start(text, name);
}

/* Controls */

byId('form', HTMLFormElement).addEventListener('submit', (event) => {
  event.preventDefault();
  if (!isBusy) start(paste.value, 'Your package.json');
});
paste.addEventListener('input', () => {
  // Whoever changes the text no longer waits for the old one.
  if (isBusy) cancel();
});
paste.addEventListener('keydown', (event) => {
  // A link is one line, so Enter means go. In a pasted file it stays a line break.
  if (event.key !== 'Enter' || event.isComposing || !parseRepoLink(paste.value)) return;
  event.preventDefault();
  if (!isBusy) start(paste.value, '');
});
byId('example', HTMLButtonElement).addEventListener('click', () => {
  paste.value = example;
  start(example, 'An old example app');
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-repo]')) {
  button.addEventListener('click', () => {
    paste.value = `github.com/${button.dataset.repo}`;
    start(paste.value, '');
  });
}
takeFiles(startFile, complain);

byId('another', HTMLButtonElement).addEventListener('click', () => {
  cancel();
  remember(0);
  showIntake();
});
addEventListener('popstate', restore);

for (const button of document.querySelectorAll('[data-rules]')) {
  button.addEventListener('click', () => openModal(rules));
}
byId('rules-close', HTMLButtonElement).addEventListener('click', () => rules.close());

if (location.search) restore();
