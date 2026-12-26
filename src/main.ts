import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { classify } from './classify.ts';
import { byId, el } from './dom.ts';
import { example } from './example.ts';
import { holdInquest } from './inquest.ts';
import { parsePackageJson } from './parse.ts';
import { records } from './records.ts';
import { willow } from './scenery.ts';
import { drawShareImage, toPng } from './share.ts';
import { capImage, renderStone } from './stone.ts';
import { chooseStones, countOf, sortGraves, statuses, statusNames, tally, type Grave } from './summary.ts';
import type { Status } from './types.ts';

const form = byId('form', HTMLFormElement);
const paste = byId('paste', HTMLTextAreaElement);
const examine = byId('examine', HTMLButtonElement);
const problem = byId('problem', HTMLElement);
const progress = byId('progress', HTMLElement);
const results = byId('results', HTMLElement);
const summary = byId('summary', HTMLElement);
const skippedNote = byId('skipped', HTMLElement);
const filters = byId('filters', HTMLElement);
const list = byId('graves', HTMLUListElement);
const share = byId('share', HTMLButtonElement);
const dialog = byId('share-dialog', HTMLDialogElement);
const canvas = byId('share-canvas', HTMLCanvasElement);
const shareProblem = byId('share-problem', HTMLElement);

let graves: Grave[] = [];
let examinedAt = new Date();

byId('tree', HTMLElement).append(willow());
byId('slab-cap', HTMLElement).append(capImage('dead', 'stone-cap'));

function showProblem(message: string): void {
  problem.textContent = message;
  paste.setAttribute('aria-invalid', String(Boolean(message)));
}

function show(filter: Status | 'all'): void {
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  }
  const shown = graves.filter((grave) => filter === 'all' || grave.verdict.status === filter);
  list.replaceChildren(...shown.map(({ facts, verdict }) => renderStone(facts, verdict, examinedAt, records)));
}

function filterButton(filter: Status | 'all', name: string, count: number): HTMLButtonElement {
  const button = el('button', { type: 'button', class: 'filter', 'data-filter': filter }, `${name} `, el('span', {}, String(count)));
  button.disabled = count === 0;
  button.addEventListener('click', () => show(filter));
  return button;
}

function showResults(skipped: string[]): void {
  summary.textContent = `${tally(graves)}, out of ${graves.length}`;
  skippedNote.textContent = skipped.length ? `Skipped, because they do not come from npm: ${skipped.join(', ')}.` : '';
  filters.replaceChildren(
    filterButton('all', 'All', graves.length),
    ...statuses
      .filter((status) => status !== 'unmarked' || countOf(graves, status) > 0)
      .map((status) => filterButton(status, statusNames[status], countOf(graves, status))),
  );
  share.disabled = chooseStones(graves).length === 0;
  results.hidden = false;
  list.classList.add('rising');
  show('all');
  setTimeout(() => list.classList.remove('rising'), 1200);
  summary.focus({ preventScroll: true });
  summary.scrollIntoView({ block: 'start' });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (examine.disabled) return;
  const parsed = parsePackageJson(paste.value);
  showProblem(parsed.ok ? '' : parsed.error);
  if (!parsed.ok) {
    paste.focus();
    return;
  }

  examine.disabled = true;
  results.hidden = true;
  examinedAt = new Date();
  try {
    const facts = await holdInquest(parsed.dependencies, examinedAt, (message) => (progress.textContent = message));
    if (facts.every((one) => one.record === 'failed')) {
      showProblem('No package could be looked up. Check your connection or ad blocker, then try again.');
      return;
    }
    graves = sortGraves(facts.map((one) => ({ facts: one, verdict: classify(one, examinedAt, records) })));
    showResults(parsed.skipped);
  } finally {
    progress.textContent = '';
    examine.disabled = false;
  }
});

byId('example', HTMLButtonElement).addEventListener('click', () => {
  paste.value = example;
  form.requestSubmit();
});

share.addEventListener('click', async () => {
  shareProblem.textContent = '';
  dialog.showModal();
  try {
    await drawShareImage(canvas, graves, examinedAt);
  } catch {
    shareProblem.textContent = 'The image could not be drawn in this browser.';
  }
});

byId('share-close', HTMLButtonElement).addEventListener('click', () => dialog.close());

byId('share-download', HTMLButtonElement).addEventListener('click', async () => {
  const url = URL.createObjectURL(await toPng(canvas));
  el('a', { href: url, download: 'node-mortem.png' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
});

byId('share-copy', HTMLButtonElement).addEventListener('click', async () => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(canvas) })]);
    shareProblem.textContent = 'Image copied.';
  } catch {
    shareProblem.textContent = 'This browser did not allow copying. Download the image instead.';
  }
});
