// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The whole page, from input to stones, with every service replaced.

const requests: string[] = [];
/** Files by address. A missing one answers 404. */
const files: Record<string, string> = {};
let isWide = true;
let isOffline = false;
/** While set, release histories wait for it. */
let gate: Promise<void> | undefined;
/** While set, GitHub files wait for it. */
let fileGate: Promise<void> | undefined;
/** What the page does when the window gets wider or narrower. */
const resized: (() => void)[] = [];

const waitFor = (gate: Promise<void> | undefined, signal: AbortSignal | null | undefined) =>
  Promise.race([gate, new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason)))]);

const json = (data: unknown) => new Response(JSON.stringify(data));
/** Two releases, the last one in the year after the first. */
const oldHistory = (year: number, deprecated: boolean) => ({
  versions: [year, year + 1].map((at, i) => ({
    versionKey: { version: `1.${i}.0` },
    publishedAt: `${at}-03-01T00:00:00Z`,
    isDefault: i === 1,
    isDeprecated: deprecated,
  })),
});
const history = (deprecated: boolean) => ({
  versions: [
    {
      versionKey: { version: '1.0.0' },
      publishedAt: new Date().toISOString(),
      isDefault: true,
      isDeprecated: deprecated,
      deprecatedReason: deprecated ? 'gone' : '',
    },
  ],
});

async function answer(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = String(input);
  requests.push(url);
  if (isOffline) throw new TypeError('offline');
  if (url.startsWith('https://raw.githubusercontent.com/')) {
    if (fileGate) await waitFor(fileGate, init?.signal);
    const file = files[url.slice('https://raw.githubusercontent.com/'.length)];
    return file === undefined ? new Response('', { status: 404 }) : new Response(file);
  }
  if (url.startsWith('https://api.deps.dev/')) {
    if (gate) await waitFor(gate, init?.signal);
    if (url.includes('unknown')) return new Response('', { status: 404 });
    const since = /since-(\d+)/.exec(url)?.[1];
    if (since) return json(oldHistory(Number(since), url.includes('dead')));
    return json(history(/dead|is-odd/.test(url)));
  }
  if (url.startsWith('https://api.osv.dev/')) {
    const { queries } = JSON.parse(String(init?.body)) as { queries: unknown[] };
    return json({ results: queries.map(() => ({})) });
  }
  if (url.startsWith('https://api.npmjs.org/')) return json({ downloads: 5 });
  return json({ version: '1.0.0' });
}

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const text = (selector: string) => $(selector).textContent?.trim();
const pack = (...names: string[]) => JSON.stringify({ dependencies: Object.fromEntries(names.map((name) => [name, '*'])) });
const names = () => [...document.querySelectorAll('.plot-name')].map((name) => name.textContent);
const settled = () => vi.waitFor(() => expect(document.querySelector('#plots button')).not.toBeNull());
const box = () => $<HTMLTextAreaElement>('#paste');

function drop(...dropped: [name: string, content: string][]): Promise<void> {
  const event = new Event('drop', { cancelable: true });
  const list = dropped.map(([name, content]) => new File([content], name));
  Object.assign(event, { dataTransfer: { types: ['Files'], files: list } });
  document.dispatchEvent(event);
  return new Promise((resolve) => setTimeout(resolve, 20));
}

/** Copies text, files or both, and pastes them. Returns whether the browser would still insert the text. */
function pasteInto(target: EventTarget, text: string, ...copied: File[]): boolean {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.assign(event, { clipboardData: { files: copied, getData: () => text } });
  return target.dispatchEvent(event);
}

function type(content: string): void {
  box().value = content;
  box().dispatchEvent(new Event('input'));
}

const press = () => $('#form').dispatchEvent(new Event('submit', { cancelable: true }));
function examine(content: string): void {
  type(content);
  press();
}

/** happy-dom changes the address but keeps no list of entries, so this one does. */
const entries: { state: unknown; url: string }[] = [];
function visit(entry: { state: unknown; url: string }): void {
  History.prototype.replaceState.call(window.history, entry.state, '', entry.url);
  Object.defineProperty(window.history, 'state', { value: entry.state, configurable: true });
  window.dispatchEvent(new Event('popstate'));
}

beforeAll(async () => {
  document.title = 'Usual title';
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(readFileSync('index.html', 'utf8'))![1]!;
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('https://example.com/node-mortem/');
  for (const kind of ['pushState', 'replaceState'] as const) {
    const usual = window.history[kind].bind(window.history);
    window.history[kind] = (state, title, url) => {
      usual(state, title, url);
      entries.push({ state, url: location.href });
    };
  }
});

beforeEach(async () => {
  vi.stubGlobal('fetch', answer);
  vi.stubGlobal('scrollTo', () => undefined);
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('reduced-motion') || query.includes('hover') || isWide;
    },
    addEventListener: (_: string, listener: () => void) => query.includes('min-width') && resized.push(listener),
  }));
  if (!document.querySelector('#slab-cap svg')) await import('../src/main.ts');
  isWide = true;
  isOffline = false;
  gate = undefined;
  fileGate = undefined;
  if (!$('#yard').hidden) $('#another').click();
  $('#plots').replaceChildren();
  requests.length = 0;
  entries.length = 0;
  box().value = '';
});

it('examines a pasted file and shows the worst package first', async () => {
  examine(pack('fine', 'dead-one', 'other'));
  await settled();
  expect($('#intake').hidden).toBe(true);
  expect(text('#summary')).toBe('One dead and two alive');
  expect(names()).toEqual(['dead-one', 'fine', 'other']);
  expect(text('#detail h2')).toBe('dead-one');
  expect(text('#position')).toBe('1 of 3');
  expect($('#copy-link').hidden).toBe(true);
  expect(location.search).toBe('');
});

it('steps through the stones, around the end, and only through the filtered ones', async () => {
  examine(pack('a', 'b', 'dead-one'));
  await settled();
  $('#plots button').click();
  expect($<HTMLDialogElement>('#sheet').open).toBe(false);
  $('#previous').click();
  expect(text('#detail h2')).toBe('b');
  expect(text('#position')).toBe('3 of 3');
  $('#next').click();
  expect(text('#detail h2')).toBe('dead-one');
  $('[data-filter="alive"]').click();
  expect(names()).toEqual(['a', 'b']);
  expect(text('#detail h2')).toBe('a');
  $('#next').click();
  $('#next').click();
  expect(text('#position')).toBe('1 of 2');
  $('[data-filter="all"]').click();
  expect(text('#detail h2')).toBe('a');
  expect(text('#position')).toBe('2 of 3');
});

it('reads a repository, and gives it an address to share', async () => {
  files['a/b/HEAD/package.json'] = pack('dead-one');
  examine('https://github.com/a/b');
  await settled();
  expect(text('#origin')).toBe('a/b');
  expect(location.search).toBe('?repo=a/b');
  expect(document.title).toBe('a/b: Node Mortem');
  expect($('#copy-link').hidden).toBe(false);
  $('#another').click();
  expect(location.search).toBe('');
  expect($('#yard').hidden).toBe(true);
  expect(document.title).toBe('Usual title');
});

it('explains what is wrong with a link, and stays on the first screen', async () => {
  examine('a/missing');
  await vi.waitFor(() => expect(text('#problem')).toContain('There is no package.json at that address'));
  expect($('#intake').hidden).toBe(false);
  expect(box().getAttribute('aria-invalid')).toBe('true');
  expect(text('#examine')).toBe('Examine a/missing');

  files['a/mono/HEAD/package.json'] = '{"private":true}';
  examine('a/mono');
  await vi.waitFor(() => expect(text('#problem')).toContain('link to the folder of one'));

  examine('lodash');
  await vi.waitFor(() => expect(text('#problem')).toContain('Paste a whole package.json, or a GitHub link'));
  expect(requests.some((url) => url.includes('deps.dev'))).toBe(false);
});

describe('the box', () => {
  beforeEach(() => type(''));

  it('says what the button is about to examine', () => {
    expect(text('#examine')).toBe('Examine dependencies');
    type(pack('a', 'b'));
    expect(text('#examine')).toBe('Examine 2 packages');
    expect(text('#box-status')).toBe('2 packages found');
    type('https://github.com/facebook/react');
    expect(text('#examine')).toBe('Examine facebook/react');
    expect(text('#box-status')).toBe('');
    type('{"dependencies":');
    expect(text('#examine')).toBe('Examine dependencies');
  });

  it('offers to clear only what is there', () => {
    expect($('#clear').hidden).toBe(true);
    expect($('#drop-hint').hidden).toBe(false);
    type(pack('a'));
    expect($('#clear').hidden).toBe(false);
    expect($('#drop-hint').hidden).toBe(true);
    $('#clear').click();
    expect(box().value).toBe('');
    expect(document.activeElement).toBe(box());
    expect($('#clear').hidden).toBe(true);
    expect(text('#examine')).toBe('Examine dependencies');
  });

  it('forgets what was wrong once the text changes', async () => {
    examine('hello there');
    expect(text('#problem')).toContain('Paste a whole package.json');
    expect(box().getAttribute('aria-invalid')).toBe('true');
    type('hello');
    expect(text('#problem')).toBe('');
    expect(box().getAttribute('aria-invalid')).toBe('false');
    examine('hello there');
    $('#clear').click();
    expect(text('#problem')).toBe('');
  });

  it('takes text that is pasted anywhere on the first screen', () => {
    expect(pasteInto(document.body, pack('a', 'b'))).toBe(false);
    expect(box().value).toBe(pack('a', 'b'));
    expect(text('#examine')).toBe('Examine 2 packages');
    expect(document.activeElement).toBe(box());
  });

  it('leaves a paste into the box to the browser, and one without text alone', () => {
    expect(pasteInto(box(), pack('a'))).toBe(true);
    expect(pasteInto(document.body, '')).toBe(true);
    expect(box().value).toBe('');
  });

  it('does not take text behind a dialog or in the yard', async () => {
    const rules = $<HTMLDialogElement>('#rules');
    rules.showModal();
    expect(pasteInto(document.body, pack('a'))).toBe(true);
    rules.close();
    examine(pack('b'));
    await settled();
    expect(pasteInto(document.body, pack('a'))).toBe(true);
    expect(box().value).toBe(pack('b'));
  });

  it.each([
    ['into the box', () => box()],
    ['next to it', () => document.body],
  ])('examines a file that was copied, not its name, when pasted %s', async (_, target) => {
    expect(pasteInto(target(), 'package.json', new File([pack('copied')], 'package.json'))).toBe(false);
    expect(box().value).toBe('');
    await vi.waitFor(() => expect(names()).toEqual(['copied']));
    expect(box().value).toBe(pack('copied'));
  });

  it('prefers the text when an office program adds a picture', () => {
    expect(pasteInto(document.body, 'facebook/react', new File([''], 'image.png', { type: 'image/png' }))).toBe(false);
    expect(box().value).toBe('facebook/react');
  });
});

it('comes back to the first screen when nothing can be looked up', async () => {
  isOffline = true;
  examine(pack('a'));
  await vi.waitFor(() => expect(text('#problem')).toContain('Check your connection'), 8000);
  expect($('#yard').hidden).toBe(true);
  expect(box().value).toBe(pack('a'));
  expect(entries.at(-1)?.state).toEqual({ run: 0 });
}, 10_000);

it('follows Back and Forward', async () => {
  examine(pack('a'));
  await settled();
  const [yard] = entries;
  visit({ state: null, url: 'https://example.com/node-mortem/' });
  expect($('#yard').hidden).toBe(true);
  // Numbers from before a reload must never fit, so they start at the time.
  expect((yard!.state as { run: number }).run).toBeGreaterThan(1e12);
  requests.length = 0;
  visit(yard!);
  expect($('#yard').hidden).toBe(false);
  expect(text('#detail h2')).toBe('a');
  expect(requests).toEqual([]);

  files['a/b/HEAD/package.json'] = pack('from-link');
  visit({ state: null, url: 'https://example.com/node-mortem/?repo=a/b' });
  await vi.waitFor(() => expect(names()).toEqual(['from-link']));
  expect($('#yard').hidden).toBe(false);

  // The pasted result has been replaced and has no address, so there is nothing to go back to.
  visit(yard!);
  expect($('#yard').hidden).toBe(true);
});

describe('while an examination runs', () => {
  let open = () => {};
  beforeEach(async () => {
    gate = new Promise((resolve) => (open = resolve));
    examine(pack('slow'));
    await vi.waitFor(() => expect($('#yard').hidden).toBe(false));
  });

  it('stays on the first screen after leaving', async () => {
    $('#another').click();
    open();
    await vi.waitFor(() => expect(text('#examine')).toBe('Examine 1 package'));
    expect($('#yard').hidden).toBe(true);
    expect(names()).toEqual([]);
    expect(text('#problem')).toBe('');
  });

  it('gives way to the newest file, and skips the ones between', async () => {
    void drop(['package.json', pack('middle')]);
    await drop(['package.json', pack('dropped')]);
    open();
    await vi.waitFor(() => expect(names()).toEqual(['dropped']));
    expect(text('#origin')).toBe('package.json');
    expect(text('#examine')).toBe('Examine 1 package');
    expect(requests.some((url) => url.includes('middle'))).toBe(false);
  });

  it('ignores a second press of the button', async () => {
    const before = entries.length;
    press();
    open();
    await vi.waitFor(() => expect(names()).toEqual(['slow']));
    expect(entries.length).toBe(before);
  });
});

it('opens a sheet on narrow windows, on a press but not on arrow keys', async () => {
  isWide = false;
  examine(pack('a', 'b'));
  await settled();
  const sheet = $<HTMLDialogElement>('#sheet');
  expect(sheet.open).toBe(false);
  const [first, second] = document.querySelectorAll<HTMLButtonElement>('#plots button');
  first!.focus();
  first!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  expect(document.activeElement).toBe(second);
  expect(sheet.open).toBe(false);
  second!.click();
  expect(sheet.open).toBe(true);
  expect(text('#position')).toBe('2 of 2');
  sheet.close();
});

it('keeps a finished result when a wrong file is dropped', async () => {
  examine(pack('a'));
  await settled();
  const before = entries.length;
  await drop(['README.md', '# Hello']);
  expect($('#yard').hidden).toBe(false);
  expect(names()).toEqual(['a']);
  expect(text('#yard-problem')).toMatch(/^README\.md: This is not valid JSON/);
  expect(entries.length).toBe(before);
  await drop(['package-lock.json', '{"lockfileVersion":3}'], ['package.json', pack('b')]);
  await vi.waitFor(() => expect(names()).toEqual(['b']));
  expect(text('#yard-problem')).toBe('');
});

describe('while a file is fetched from GitHub', () => {
  beforeEach(async () => {
    files['a/slow/HEAD/package.json'] = pack('slow');
    fileGate = new Promise(() => undefined);
    examine('a/slow');
    await vi.waitFor(() => expect(text('#examine')).toBe('Fetching the file'));
  });

  it('lets a file take over at once', async () => {
    await drop(['package.json', pack('dropped')]);
    await vi.waitFor(() => expect(names()).toEqual(['dropped']));
  });

  it('stops when the text changes, and takes the new one', async () => {
    box().dispatchEvent(new Event('input'));
    expect(text('#examine')).toBe('Examine a/slow');
    examine(pack('typed'));
    await vi.waitFor(() => expect(names()).toEqual(['typed']));
    expect(text('#problem')).toBe('');
  });

  it('stops when Back shows a finished result', async () => {
    await drop(['package.json', pack('done')]);
    await settled();
    const yard = entries.at(-1)!;
    $('#another').click();
    let open = () => {};
    fileGate = new Promise((resolve) => (open = resolve));
    examine('a/slow');
    await vi.waitFor(() => expect(text('#examine')).toBe('Fetching the file'));
    visit(yard);
    open();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(names()).toEqual(['done']);
    expect(location.search).toBe('');
  });

  it('does not leave another result on show under the address', async () => {
    await drop(['package.json', pack('done')]);
    await settled();
    visit({ state: { run: 1 }, url: 'https://example.com/node-mortem/?repo=a/slow' });
    expect($('#yard').hidden).toBe(true);
    await vi.waitFor(() => expect(text('#examine')).toBe('Fetching the file'));
    expect(box().value).toBe('a/slow');
  });
});

it('takes only repositories from the address', async () => {
  visit({ state: null, url: `https://example.com/node-mortem/?repo=${encodeURIComponent(pack('a'))}` });
  expect(text('#problem')).toContain('does not name a GitHub repository');
  expect(requests).toEqual([]);
});

it('opens a link with odd characters again', async () => {
  files['a/b/main/my%20%23%25%20folder/package.json'] = pack('odd');
  examine('https://github.com/a/b/tree/main/my%20%23%25%20folder');
  await settled();
  const { url } = entries.at(-1)!;
  $('#another').click();
  $('#plots').replaceChildren();
  visit({ state: null, url });
  await vi.waitFor(() => expect(names()).toEqual(['odd']));
});

it('fills the panel when the window gets wide', async () => {
  isWide = false;
  examine(pack('a', 'dead-one'));
  await settled();
  expect($('#detail-content').hidden).toBe(true);
  isWide = true;
  for (const listener of resized) listener();
  expect($('#detail-content').hidden).toBe(false);
  expect(text('#detail h2')).toBe('dead-one');
});

it('closes dialogs when the screen changes', async () => {
  examine(pack('a'));
  await settled();
  const rules = $<HTMLDialogElement>('#rules');
  rules.showModal();
  await drop(['package.json', pack('b')]);
  expect(rules.open).toBe(false);
  await vi.waitFor(() => expect(names()).toEqual(['b']));
  rules.showModal();
  visit({ state: null, url: 'https://example.com/node-mortem/' });
  expect(rules.open).toBe(false);
});

it('says the choice where an open sheet can be heard, and has nowhere to go with one package', async () => {
  examine(pack('a'));
  await settled();
  expect(text('#chosen')).toBe('');
  expect($<HTMLButtonElement>('#next').disabled).toBe(true);
  $('#plots button').click();
  expect(text('#detail-content [role=status]')).toMatch(/^a, alive\. /);
});

it('borrows advice for the dead and leaves the living alone', async () => {
  examine(pack('is-odd', 'is-number'));
  await settled();
  expect(text('#detail h2')).toBe('is-odd');
  expect(text('#detail .tip pre')).toBe('(n % 2) === 1');
  $('#next').click();
  expect(text('#detail h2')).toBe('is-number');
  expect(document.querySelector('#detail .tip')).toBeNull();
  expect(text('#progress')).toBe('');
});

it('offers an image of one stone, but never of a name that npm does not know', async () => {
  examine(pack('unknown-one', 'fine'));
  await settled();
  const press = (name: string) => [...document.querySelectorAll<HTMLElement>('.plot')].find((plot) => plot.textContent?.includes(name))!.click();
  press('unknown-one');
  expect(text('#detail-content h2')).toBe('unknown-one');
  expect($('#share-one').hidden).toBe(true);
  press('fine');
  expect($('#share-one').hidden).toBe(false);
});

describe('looking back', () => {
  const slider = () => $<HTMLInputElement>('#year');
  const go = (year: number) => {
    slider().value = String(year);
    slider().dispatchEvent(new Event('input'));
  };
  const counts = () => [...document.querySelectorAll('.filter')].map((button) => button.textContent);
  const thisYear = new Date().getUTCFullYear();

  beforeEach(async () => {
    examine(pack('dead-since-2012', 'quiet-since-2015', 'fine'));
    await settled();
  });

  it('shows the yard of another year, and today again', () => {
    expect($('#time').hidden).toBe(false);
    expect([slider().min, slider().max, slider().value]).toEqual(['2012', String(thisYear), String(thisYear)]);
    go(2012);
    expect(text('#summary')).toBe('2012: one alive');
    expect(slider().getAttribute('aria-valuetext')).toBe('2012: One alive');
    expect(text('#year-shown')).toBe('2012');
    expect(counts()).toEqual(['All 1', 'Dead 0', 'Dying 0', 'Zombie 0', 'Alive 1']);
    expect(text('#progress')).toContain('Seen from today');
    expect(document.querySelectorAll('#plots .flower').length).toBeGreaterThan(0);
    go(2016);
    expect(text('#summary')).toBe('2016: one dead and one alive');
    expect(document.querySelector('#plots .flower')).toBeNull();
    go(thisYear);
    expect(text('#summary')).toBe('One dead, one zombie and one alive');
    expect(counts()).toEqual(['All 3', 'Dead 1', 'Dying 0', 'Zombie 1', 'Alive 1']);
    expect(text('#progress')).toBe('');
  });

  it('filters by the year on show, and shows everything again when it changes', () => {
    go(2016);
    $('[data-filter="alive"]').click();
    expect(names()).toEqual(['quiet-since-2015']);
    go(2018);
    expect(names()).toHaveLength(3);
    expect($('[data-filter="all"]').getAttribute('aria-pressed')).toBe('true');
    $('[data-filter="zombie"]').click();
    expect(names()).toEqual(['quiet-since-2015']);
  });

  it('plays from the first year to today, and can be paused', () => {
    vi.useFakeTimers();
    try {
      $('#play').click();
      expect(slider().value).toBe('2012');
      expect(text('#play')).toBe('Pause');
      vi.advanceTimersByTime(1500);
      $('#play').click();
      const at = slider().value;
      expect(Number(at)).toBeGreaterThan(2012);
      vi.advanceTimersByTime(5000);
      expect(slider().value).toBe(at);
      expect(text('#announcer')).toBe(text('#summary'));
      $('#play').click();
      expect(slider().value).toBe(at);
      vi.advanceTimersByTime(20_000);
      expect(slider().value).toBe(String(thisYear));
      expect(text('#play')).toBe('Play the years');
      expect(text('#summary')).toBe('One dead, one zombie and one alive');
    } finally {
      vi.useRealTimers();
    }
  });

  it('brings the advice back with today', async () => {
    $('#another').click();
    $('#plots').replaceChildren();
    examine(JSON.stringify({ dependencies: { fine: '*', 'quiet-since-2015': '*', local: 'file:../local' } }));
    await settled();
    expect(text('#progress')).toContain('local');
    go(2016);
    expect(text('#progress')).not.toContain('local');
    go(thisYear);
    expect(text('#progress')).toContain('local');
  });

  it('starts from today with every new file, and stays away without a past', async () => {
    go(2012);
    $('#another').click();
    $('#plots').replaceChildren();
    examine(pack('fine', 'dead-one'));
    await settled();
    expect($('#time').hidden).toBe(true);
    expect(text('#summary')).toBe('One dead and one alive');
    $('[data-filter="dead"]').click();
    expect(names()).toEqual(['dead-one']);
  });
});
