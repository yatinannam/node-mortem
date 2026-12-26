import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { byId, el } from './dom.ts';
import { example } from './example.ts';
import { holdInquest } from './inquest.ts';
import { parsePackageJson } from './parse.ts';
import { Plan } from './plan.ts';
import { records } from './records.ts';
import { willow } from './scenery.ts';
import { drawShareImage, toPng } from './share.ts';
import { capImage, miniature, renderGrave, sides } from './stone.ts';
import {
  bury,
  chooseStones,
  countOf,
  headline,
  inWords,
  isHealthy,
  sortGraves,
  statuses,
  statusNames,
  type Grave,
} from './summary.ts';
import { toMarkdown } from './todo.ts';
import type { Status } from './types.ts';

type Filter = Status | 'all';

const announcer = byId('announcer', HTMLElement);
const paste = byId('paste', HTMLTextAreaElement);
const examine = byId('examine', HTMLButtonElement);
const exampleButton = byId('example', HTMLButtonElement);
const problem = byId('problem', HTMLElement);
const planSection = byId('plan', HTMLElement);
const planActions = byId('plan-actions', HTMLElement);
const summary = byId('summary', HTMLElement);
const results = byId('results', HTMLElement);
const skippedNote = byId('skipped', HTMLElement);
const filters = byId('filters', HTMLElement);
const graveList = byId('graves', HTMLUListElement);
const healthyTitle = byId('healthy-title', HTMLElement);
const footstoneList = byId('footstones', HTMLUListElement);
const share = byId('share', HTMLButtonElement);
const copyList = byId('copy-list', HTMLButtonElement);
const dialog = byId('share-dialog', HTMLDialogElement);
const canvas = byId('share-canvas', HTMLCanvasElement);
const shareNote = byId('share-note', HTMLElement);
const send = byId('share-send', HTMLButtonElement);
const download = byId('share-download', HTMLButtonElement);
const copyImage = byId('share-copy', HTMLButtonElement);

let graves: Grave[] = [];
let stones = new Map<Grave, HTMLLIElement>();
let examinedAt = new Date();
let isBusy = false;

const plan = new Plan(byId('plots', HTMLUListElement), byId('plan-line', HTMLElement), goTo);

/* The scenery */

byId('tree', HTMLElement).append(willow());
byId('slab-cap', HTMLElement).append(capImage('dead'));
byId('slab-body', HTMLElement).prepend(sides());
for (const place of document.querySelectorAll<HTMLElement>('[data-stone]')) {
  place.prepend(miniature(place.dataset.stone as Status));
}

/* Stones and filters */

function show(filter: Filter): void {
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }
  const shown = graves.filter((grave) => filter === 'all' || grave.verdict.status === filter);
  const healthy = shown.filter(isHealthy);
  stones = new Map(shown.map((grave) => [grave, renderGrave(grave, examinedAt)]));
  const stonesOf = (some: Grave[]) => some.flatMap((grave) => stones.get(grave) ?? []);
  graveList.replaceChildren(...stonesOf(shown.filter((grave) => !isHealthy(grave))));
  footstoneList.replaceChildren(...stonesOf(healthy));
  healthyTitle.hidden = healthy.length === 0;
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
    show(filter);
    announcer.textContent = `Showing ${count} ${filter === 'all' ? '' : `${name.toLowerCase()} `}${count === 1 ? 'package' : 'packages'}`;
    // The list gets shorter. Without this the reader could end up far below it.
    if (results.getBoundingClientRect().top < 0) results.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  return button;
}

function goTo(grave: Grave): void {
  if (!stones.has(grave)) show('all');
  const stone = stones.get(grave);
  if (!stone) return;
  stone.scrollIntoView({ block: 'start' });
  stone.focus({ preventScroll: true });
  stone.classList.add('found');
  setTimeout(() => stone.classList.remove('found'), 1600);
}

function showResults(skipped: string[]): void {
  summary.textContent = headline(graves);
  skippedNote.textContent = skipped.length
    ? `Skipped, because they do not come from the npm registry: ${skipped.join(', ')}.`
    : '';
  filters.replaceChildren(
    filterButton('all', 'All', graves.length),
    ...statuses
      .filter((status) => status !== 'unmarked' || countOf(graves, status) > 0)
      .map((status) => filterButton(status, statusNames[status], countOf(graves, status))),
  );
  share.disabled = chooseStones(graves).length === 0;
  planActions.hidden = false;
  results.hidden = false;
  show('all');
  plan.reveal(graves);
  summary.focus({ preventScroll: true });
}

/* Examining */

function showProblem(message: string, isInputWrong = false): void {
  problem.textContent = message;
  paste.setAttribute('aria-invalid', String(isInputWrong));
}

/** The buttons stay focusable while busy, so keyboard users keep their place. */
function setBusy(busy: boolean): void {
  isBusy = busy;
  examine.textContent = busy ? 'Examining' : 'Examine dependencies';
  for (const button of [examine, exampleButton]) button.setAttribute('aria-disabled', String(busy));
}

async function run(): Promise<void> {
  const parsed = parsePackageJson(paste.value);
  showProblem(parsed.ok ? '' : parsed.error, !parsed.ok);
  if (!parsed.ok) {
    paste.focus();
    return;
  }

  const names = parsed.dependencies.map((dependency) => dependency.name);
  const count = `${inWords(names.length)} ${names.length === 1 ? 'package' : 'packages'}`;
  setBusy(true);
  results.hidden = true;
  planActions.hidden = true;
  examinedAt = new Date();
  summary.textContent = `Examining ${count}`;
  announcer.textContent = `Examining ${count}`;
  plan.begin(names);
  plan.say('Reading release histories');
  planSection.hidden = false;
  planSection.scrollIntoView({ block: 'start' });

  try {
    const facts = await holdInquest(parsed.dependencies, examinedAt, {
      onRead: (name) => plan.markRead(name),
      onStage: (message) => plan.say(message),
    });
    announcer.textContent = '';
    if (facts.every((one) => one.record === 'failed')) {
      planSection.hidden = true;
      showProblem('No package could be looked up. Check your connection or ad blocker, then try again.');
      examine.scrollIntoView({ block: 'center' });
      return;
    }
    graves = sortGraves(facts.map((one) => bury(one, examinedAt, records)));
    showResults(parsed.skipped);
  } finally {
    setBusy(false);
  }
}

byId('form', HTMLFormElement).addEventListener('submit', (event) => {
  event.preventDefault();
  if (!isBusy) void run();
});

exampleButton.addEventListener('click', () => {
  if (isBusy) return;
  paste.value = example;
  void run();
});

/* Dropping a file anywhere on the page */

if (matchMedia('(hover: hover)').matches) paste.placeholder = 'Paste the file here, or drop it on the page';

const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

document.addEventListener('dragover', (event) => {
  if (!hasFile(event)) return;
  event.preventDefault();
  document.body.classList.add('dropping');
});
document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) document.body.classList.remove('dropping');
});
document.addEventListener('drop', async (event) => {
  if (!hasFile(event)) return;
  event.preventDefault();
  document.body.classList.remove('dropping');
  const file = event.dataTransfer?.files[0];
  if (!file || isBusy) return;
  if (file.size > 1_000_000) {
    showProblem('That file is too large to be a package.json.', true);
    return;
  }
  try {
    paste.value = await file.text();
  } catch {
    showProblem('That could not be read. Drop a single package.json file.', true);
    return;
  }
  showProblem('');
  announcer.textContent = `${file.name} is in the box. Nothing has been sent yet.`;
  paste.scrollIntoView({ block: 'center' });
  examine.focus({ preventScroll: true });
});

/* Copying and sharing */

const flashes = new Map<HTMLButtonElement, number>();

/** Shows the outcome on the button for a moment. */
function flash(button: HTMLButtonElement, text: string): void {
  clearTimeout(flashes.get(button));
  const usual = (button.dataset.usual ??= button.textContent ?? '');
  button.textContent = text;
  announcer.textContent = text;
  flashes.set(button, window.setTimeout(() => (button.textContent = usual), 2000));
}

copyList.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(toMarkdown(graves, examinedAt));
    flash(copyList, 'Copied');
  } catch {
    flash(copyList, 'Copying was blocked');
  }
});

const imageFile = async () => new File([await toPng(canvas)], 'node-mortem.png', { type: 'image/png' });

share.addEventListener('click', async () => {
  let isDrawn = true;
  try {
    await drawShareImage(canvas, graves, examinedAt);
  } catch {
    isDrawn = false;
  }
  for (const part of [canvas, download, copyImage]) part.hidden = !isDrawn;
  const probe = new File([], 'node-mortem.png', { type: 'image/png' });
  send.hidden = !isDrawn || !navigator.canShare?.({ files: [probe] });
  dialog.showModal();
  shareNote.textContent = isDrawn
    ? 'It names the packages on the four large stones. Nothing has been uploaded.'
    : 'This browser could not draw the image.';
});

byId('share-close', HTMLButtonElement).addEventListener('click', () => dialog.close());

send.addEventListener('click', async () => {
  try {
    await navigator.share({ files: [await imageFile()] });
  } catch {
    // The visitor closed the share sheet.
  }
});

download.addEventListener('click', async () => {
  const url = URL.createObjectURL(await imageFile());
  el('a', { href: url, download: 'node-mortem.png' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
});

copyImage.addEventListener('click', async () => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(canvas) })]);
    flash(copyImage, 'Copied');
    // The page behind an open dialog is silent, so this is said inside it.
    shareNote.textContent = 'The image is on your clipboard.';
  } catch {
    shareNote.textContent = 'This browser did not allow copying. Download the image instead.';
  }
});
