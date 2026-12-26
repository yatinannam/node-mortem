// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import data from '../src/borrowed.json' with { type: 'json' };
import { borrowedAdvice, borrowedNames, type BorrowedList } from '../src/borrowed.ts';
import { records } from '../src/records.ts';
import { renderStone } from '../src/stone.ts';
import { bury } from '../src/summary.ts';
import { toMarkdown } from '../src/todo.ts';
import type { Advice, Facts } from '../src/types.ts';
import { facts, now } from './helpers.ts';

const list = data as unknown as BorrowedList;
const quiet = '2020-01-01T00:00:00Z';
const labels = (root: Element) => [...root.querySelectorAll('dt')].map((term) => term.textContent);

describe('the borrowed list', () => {
  it('resolves packages, features, tips and guides', () => {
    expect(borrowedAdvice('node-fetch')).toEqual({
      use: [{ text: 'built-in fetch', url: expect.stringContaining('developer.mozilla.org') }, 'ofetch', 'ky'],
      guide: 'https://e18e.dev/docs/replacements/fetch',
    });
    expect(borrowedAdvice('is-odd')).toEqual({ use: [], tip: { text: expect.stringContaining('modulo'), example: '(n % 2) === 1' } });
    for (const name of ['no-such-package', 'constructor', '__proto__', '']) expect(borrowedAdvice(name)).toBeUndefined();
  });

  it('is complete and only links to safe addresses', () => {
    expect(borrowedNames.length).toBeGreaterThan(900);
    for (const [name, { use = [], tip }] of Object.entries(list.packages)) {
      if (tip) expect(list.tips[tip], name).toBeDefined();
      for (const key of use.filter((key) => key.startsWith(':'))) expect(list.features[key], name).toBeDefined();
      expect(use, name).not.toContain(name);
      const { use: options, guide } = borrowedAdvice(name)!;
      for (const option of options) if (typeof option !== 'string') expect(option.url).toMatch(/^https:\/\//);
      if (guide) expect(guide).toMatch(/^https:\/\/e18e\.dev\/docs\/replacements\/[\w-]+/);
    }
    expect(Object.keys(list.features).filter((key) => /Bun|Deno|bun:/.test(key))).toEqual([]);
  });

  it('adds only a guide where the hand-written list has advice', () => {
    for (const name of borrowedNames.filter((name) => records[name]?.use)) {
      expect(Object.keys(list.packages[name]!), name).toEqual(['guide']);
    }
  });
});

describe('advice on a stone', () => {
  const advice: Advice = { use: ['ky'], tip: { text: 'Use `a < b` for it.', example: 'const x = `<b>`' }, guide: 'https://example.com/guide' };
  const judge = (changes: Partial<Facts>, own = {}) => bury(facts({ name: 'x', ...changes }), now, own, () => advice);

  it('is borrowed only for packages in trouble', () => {
    expect(judge({ lastRelease: quiet })).toMatchObject({ verdict: { status: 'zombie' }, ...advice });
    expect(judge({ deprecated: true })).toMatchObject({ verdict: { status: 'dead' }, ...advice });
    expect(judge({ lastRelease: quiet, latestAdvisories: ['A'] })).toMatchObject({ verdict: { status: 'dying' }, ...advice });
    const nothing = { use: [], tip: undefined, guide: undefined };
    expect(judge({})).toMatchObject({ verdict: { status: 'alive' }, ...nothing });
    expect(judge({ record: 'missing' })).toMatchObject({ verdict: { status: 'unmarked' }, ...nothing });
  });

  it('gives way to the hand-written list, but keeps the guide', () => {
    expect(judge({ deprecated: true }, { x: { use: ['own'] } })).toMatchObject({ use: ['own'], tip: undefined, guide: advice.guide });
  });

  it('shows code as text', () => {
    const root = renderStone(judge({ deprecated: true }), now);
    expect(labels(root)).toEqual(['Use instead', 'Without it', 'Guide', 'Last release', 'Downloads']);
    expect([...root.querySelectorAll('code')].map((code) => code.textContent)).toEqual(['a < b', 'const x = `<b>`']);
    expect(root.querySelector('.tip dd')?.firstChild?.textContent).toBe('Use ');
    expect(root.querySelector('b')).toBeNull();
  });

  it('fits a list for an issue', () => {
    const write = (tip: Advice['tip']) => toMarkdown([bury(facts({ name: 'x', deprecated: true }), now, {}, () => ({ ...advice, tip }))], now);
    expect(write({ text: 'Use `typeof`.', example: 'typeof x' })).toContain(
      '- [ ] Replace `x`: deprecated by its maintainers. Use `ky`. Without it: Use `typeof`. `typeof x` [How to switch](https://example.com/guide).',
    );
    // Code over several lines, or with backticks, would break the list.
    expect(write({ text: 'Do this.', example: 'a\nb' })).toContain('Without it: Do this. [How');
    expect(write({ text: 'Do this.', example: '`a`' })).toContain('Without it: Do this. [How');
  });
});
