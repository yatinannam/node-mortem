// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import { records } from '../src/records.ts';
import { drawShareImage, drawStoneImage } from '../src/share.ts';
import { bury, sortGraves } from '../src/summary.ts';
import type { Facts } from '../src/types.ts';
import { facts, now } from './helpers.ts';

/** Every text on the image, with its width. A letter is half as wide as it is high. */
let written: { text: string; width: number }[] = [];
let shapes = 0;
const canvas = document.createElement('canvas');

beforeEach(() => {
  written = [];
  shapes = 0;
  const state: Record<string, unknown> = { canvas, font: '' };
  const size = () => Number(/(\d+)px/.exec(String(state.font))?.[1] ?? 0);
  const width = (text: string) => (text.length * size()) / 2;
  const known: Record<string, unknown> = {
    measureText: (text: string) => ({ width: width(text) }),
    fillText: (text: string) => written.push({ text, width: width(text) }),
    fill: () => shapes++,
  };
  const c = new Proxy(state, {
    // Without a `then`, or it would pass for a promise.
    get: (_, name: string) => (name === 'then' ? undefined : (known[name] ?? state[name] ?? (() => undefined))),
    set: (_, name: string, value) => {
      state[name] = value;
      return true;
    },
  });
  canvas.width = 1200;
  canvas.height = 630;
  canvas.getContext = (() => c) as unknown as typeof canvas.getContext;
  vi.stubGlobal('Path2D', class {});
  Object.defineProperty(document, 'fonts', { value: { load: async () => [] }, configurable: true });
});

const grave = (changes: Partial<Facts>) => bury(facts(changes), now, records);
const texts = () => written.map(({ text }) => text);
const label = () => canvas.getAttribute('aria-label') ?? '';

it('writes an obituary for a single dead package', async () => {
  await drawStoneImage(canvas, grave({ name: 'request', deprecated: true, deprecationReason: 'see https://a.b/c', weeklyDownloads: 12_400_000 }), now);
  expect(texts()).toContain('Here lies request');
  expect(label()).toBe(
    'Here lies request. Dead. Deprecated by its maintainers: \u201csee https://a.b/c\u201d ' +
      'Still downloaded 12.4M times last week. Survived by built-in fetch, ky and got.',
  );
});

it('says nothing of heirs or numbers where there are none', async () => {
  await drawStoneImage(canvas, grave({ name: 'moment', weeklyDownloads: undefined }), now);
  expect(label()).toBe('moment is alive. Alive. Released within the last two years.');
  await drawStoneImage(canvas, grave({ name: 'x', lastRelease: '2019-01-01T00:00:00Z' }), now);
  expect(label()).toMatch(/^x still walks\. Zombie\. No release for 7 years.* Downloaded 1K times last week\.$/);
  await drawStoneImage(canvas, grave({ name: 'y', lastRelease: '2019-01-01T00:00:00Z', latestAdvisories: ['A'] }), now);
  expect(label()).toMatch(/^y is dying\. Dying\./);
});

it('keeps every line inside the image, however long the message is', async () => {
  const deprecationReason = `${'w'.repeat(120)} ${'many words '.repeat(30)}`;
  await drawStoneImage(canvas, grave({ name: `@scope/${'long-'.repeat(20)}name`, deprecated: true, deprecationReason }), now);
  expect(written.length).toBeGreaterThan(8);
  expect(written.filter(({ width }) => width > 590)).toEqual([]);
  // Four lines for the cause, and the last one says that there is more.
  const cause = written.filter(({ text }) => /many words/.test(text));
  expect(cause.at(-1)?.text).toMatch(/words?\.\.\.$|many\.\.\.$/);
});

it('cuts no line that has another one below it', async () => {
  for (let length = 1; length < 30; length++) {
    written = [];
    const deprecationReason = `${'a'.repeat(length)} ${'some more words '.repeat(3)}`;
    await drawStoneImage(canvas, grave({ name: 'x', deprecated: true, deprecationReason }), now);
    expect(texts().filter((text) => text.endsWith('...'))).toEqual([]);
  }
});

it('celebrates a yard without burials, and only that', async () => {
  const living = [grave({ name: 'a' }), grave({ name: 'b', lastRelease: '2020-01-01T00:00:00Z' })];
  await drawShareImage(canvas, sortGraves(living), now, 'a/b');
  expect(texts()).toContain('No burials today at a/b');
  const blooming = shapes;
  shapes = 0;
  await drawShareImage(canvas, sortGraves([...living, grave({ name: 'c', deprecated: true })]), now, 'a/b');
  expect(texts()).toContain('Here lie the dependencies of a/b');
  expect(shapes).toBeLessThan(blooming);
});
