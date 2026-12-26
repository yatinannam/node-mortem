// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import config, { contentSecurityPolicy, policy } from '../vite.config.ts';
import { breakable, el, externalLink } from '../src/dom.ts';
import { Plan } from '../src/plan.ts';
import { records } from '../src/records.ts';
import { renderGrave } from '../src/stone.ts';
import { bury } from '../src/summary.ts';
import type { Facts } from '../src/types.ts';
import { facts, now } from './helpers.ts';

const stone = (changes: Partial<Facts>) => renderGrave(bury(facts(changes), now, records), now);
const links = (root: Element) => [...root.querySelectorAll('a')].map((link) => link.getAttribute('href'));

describe('stones', () => {
  it('shows text from strangers as text', () => {
    const hostile = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    const root = stone({ deprecated: true, deprecationReason: hostile, name: 'request' });
    expect(root.querySelector('img, script')).toBeNull();
    expect(root.querySelector('.cause')?.textContent).toContain(hostile);
    expect(breakable('see https://a.b/c/d').map((node) => node.textContent)).toEqual([
      'see https://', '', 'a.b/', '', 'c/', '', 'd',
    ]);
    expect(el('p', {}, '<b>x</b>').innerHTML).toBe('&lt;b&gt;x&lt;/b&gt;');
  });

  it('links only to safe addresses', () => {
    const all = Object.keys(records).flatMap((name) =>
      links(stone({ name, deprecated: true, latestAdvisories: ['GHSA-"><x', 'MAL-1'] })),
    );
    expect(all.length).toBeGreaterThan(200);
    expect(all.filter((href) => !href?.startsWith('https://'))).toEqual([]);
    expect(links(stone({ name: '@babel/core', deprecated: true }))).toContain('https://www.npmjs.com/package/@babel/core');
  });

  it('warns that links open a new tab and gives nothing away to it', () => {
    const link = externalLink({ text: 'x', url: 'https://example.com' });
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.getAttribute('aria-describedby')).toBe('new-tab');
  });

  it('does not link names that may be private', () => {
    expect(links(stone({ record: 'missing' }))).toEqual([]);
  });

  it('puts the advice first', () => {
    const labels = (root: Element) => [...root.querySelectorAll('dt')].map((term) => term.textContent);
    expect(labels(stone({ name: 'request', deprecated: true }))).toEqual(['Use instead', 'Last release', 'Downloads']);
    expect(labels(stone({ name: 'moment', floor: '1.0.0', floorAdvisories: ['A'] }))).toEqual([
      'Consider', 'Raise to', 'Last release', 'Downloads',
    ]);
    const quiet = stone({ name: 'mkdirp', lastRelease: '2020-01-01T00:00:00Z' });
    expect(quiet.className).toContain('zombie');
    expect(labels(quiet)[0]).toBe('Consider');
  });

  it('gives healthy packages a small marker', () => {
    expect(stone({}).className).toBe('footstone');
    expect(stone({ latestAdvisories: undefined }).className).toContain('grave');
  });
});

describe('plan', () => {
  const build = (choose = vi.fn()) => {
    const list = document.createElement('ul');
    const line = document.createElement('p');
    document.body.replaceChildren(list, line);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const plan = new Plan(list, line, choose);
    plan.begin(['a', 'b', 'c']);
    return { plan, list, line, choose };
  };
  const graves = [
    bury(facts({ name: 'a' }), now, {}),
    bury(facts({ name: 'b', deprecated: true }), now, {}),
    bury(facts({ name: 'c', record: 'missing' }), now, {}),
  ];

  it('shows no verdict before every check has ended', () => {
    const { plan, list } = build();
    plan.markRead('b');
    expect(list.querySelectorAll('.stub')).toHaveLength(3);
    expect(list.querySelectorAll('.read')).toHaveLength(1);
    expect(list.querySelector('.miniature, a')).toBeNull();
    expect(list.getAttribute('aria-hidden')).toBe('true');
  });

  it('names every stone and is a single tab stop that arrows move through', () => {
    const { plan, list, line } = build();
    plan.reveal(graves);
    const all = [...list.querySelectorAll('a')];
    expect(all.map((link) => link.getAttribute('aria-label'))).toEqual([
      'a: alive, 1K downloads last week', 'b: dead, 1K downloads last week', 'c: unmarked, 1K downloads last week',
    ]);
    expect(list.hasAttribute('aria-hidden')).toBe(false);
    const press = (key: string) =>
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    all[0]?.focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(all[1]);
    expect(line.textContent).toBe('b: dead, 1K downloads last week');
    press('End');
    press('ArrowRight');
    expect(document.activeElement).toBe(all[2]);
    expect(all.map((link) => link.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']);
  });

  it('moves by row, and leaves browser shortcuts alone', () => {
    const { plan, list } = build();
    plan.reveal(graves);
    // Two plots in the first row, one in the second.
    [...list.children].forEach((plot, i) => Object.defineProperty(plot, 'offsetTop', { value: i < 2 ? 0 : 80 }));
    const all = [...list.querySelectorAll('a')];
    const press = (key: string, more = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
      document.activeElement?.dispatchEvent(event);
      return event.defaultPrevented;
    };
    all[0]?.focus();
    expect(press('ArrowDown')).toBe(true);
    expect(document.activeElement).toBe(all[2]);
    press('ArrowUp');
    expect(document.activeElement).toBe(all[0]);
    expect(press('ArrowRight', { altKey: true })).toBe(false);
    expect(document.activeElement).toBe(all[0]);
  });

  it('goes to the chosen stone', () => {
    const { plan, list, choose } = build();
    plan.reveal(graves);
    list.querySelectorAll('a')[1]?.click();
    expect(choose).toHaveBeenCalledWith(graves[1]);
  });
});

it('ships a policy that allows only the five API hosts', () => {
  expect(config.plugins).toContain(contentSecurityPolicy);
  const tags = contentSecurityPolicy.transformIndexHtml();
  expect(tags[0]?.attrs).toEqual({ 'http-equiv': 'Content-Security-Policy', content: policy });
  const rules = Object.fromEntries(policy.split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]));
  expect(rules['connect-src']).toEqual([
    'https://api.deps.dev', 'https://registry.npmjs.org', 'https://api.npmjs.org', 'https://api.osv.dev', 'https://api.github.com',
  ]);
  expect(rules['default-src']).toEqual(["'none'"]);
  expect(rules['script-src']).toEqual(["'self'"]);
});
