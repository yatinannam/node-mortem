// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import config, { contentSecurityPolicy, policy } from '../vite.config.ts';
import { breakable, el, externalLink } from '../src/dom.ts';
import { records } from '../src/records.ts';
import { renderStone } from '../src/stone.ts';
import { bury } from '../src/summary.ts';
import type { Facts, Status } from '../src/types.ts';
import { Yard } from '../src/yard.ts';
import { facts, now } from './helpers.ts';

const stone = (changes: Partial<Facts>) => renderStone(bury(facts(changes), now, records), now);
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

  it('gives healthy packages a full stone too', () => {
    const healthy = stone({});
    expect(healthy.className).toBe('grave grave-alive');
    expect(healthy.querySelector('.status')?.textContent).toBe('Alive');
    expect(healthy.querySelector('.posy')).not.toBeNull();
    expect(stone({ floor: '1.0.0', floorAdvisories: ['MAL-1'] }).querySelector('.posy')).toBeNull();
    expect(stone({ deprecated: true }).querySelector('.posy, .hand')).toBeNull();
  });
});

describe('yard', () => {
  const build = (choose = vi.fn()) => {
    const list = document.createElement('ul');
    document.body.replaceChildren(list);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const yard = new Yard(list, choose);
    yard.dig(3);
    return { yard, list, choose };
  };
  const graves = [
    bury(facts({ name: 'b', deprecated: true }), now, {}),
    bury(facts({ name: '@scope/a' }), now, {}),
    bury(facts({ name: 'c', record: 'missing' }), now, {}),
  ];
  const press = (key: string, more = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it('shows no verdict and no name before every check has ended', () => {
    const { yard, list } = build();
    yard.markRead();
    yard.markRead();
    expect(list.querySelectorAll('.stub')).toHaveLength(3);
    expect(list.querySelectorAll('.read')).toHaveLength(2);
    expect(list.querySelector('.miniature, button')).toBeNull();
    expect(list.textContent).toBe('');
    expect(list.getAttribute('aria-hidden')).toBe('true');
  });

  it('names every stone and is a single tab stop that arrows move through', () => {
    const { yard, list, choose } = build();
    yard.raise(graves);
    yard.select(graves[0]!);
    const all = [...list.querySelectorAll('button')];
    expect(all.map((plot) => plot.textContent)).toEqual(['b, dead', '@scope/a, alive', 'c, unmarked']);
    expect(list.hasAttribute('aria-hidden')).toBe(false);
    all[0]?.focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(all[1]);
    expect(choose).toHaveBeenLastCalledWith(graves[1], true);
    press('End');
    press('ArrowRight');
    expect(document.activeElement).toBe(all[2]);
    expect(all.map((plot) => plot.tabIndex)).toEqual([-1, -1, 0]);
  });

  it('moves by row, and leaves browser shortcuts alone', () => {
    const { yard, list } = build();
    yard.raise(graves);
    // Two plots in the first row, one in the second.
    [...list.children].forEach((plot, i) => Object.defineProperty(plot, 'offsetTop', { value: i < 2 ? 0 : 80 }));
    const all = [...list.querySelectorAll('button')];
    all[0]?.focus();
    expect(press('ArrowDown')).toBe(true);
    expect(document.activeElement).toBe(all[2]);
    press('ArrowUp');
    expect(document.activeElement).toBe(all[0]);
    expect(press('ArrowRight', { altKey: true })).toBe(false);
    expect(document.activeElement).toBe(all[0]);
  });

  it('looks back, and changes only the stones that were different', () => {
    const { yard, list } = build();
    yard.raise(graves);
    const [first, second] = list.querySelectorAll('button');
    const kept = first!.querySelector('.miniature');
    const past = new Map<unknown, Status | undefined>([[graves[0], 'dead'], [graves[1], undefined], [graves[2], 'unmarked']]);
    expect(yard.look((grave) => past.get(grave), false)).toBe(0);
    expect(first!.querySelector('.miniature')).toBe(kept);
    expect(second!.textContent).toBe('@scope/a, not published yet');
    expect(second!.querySelector('.miniature')).toBeNull();
    expect(second!.className).toContain('unborn');
    past.set(graves[1], 'dead');
    expect(yard.look((grave) => past.get(grave), false)).toBe(1);
    expect(second!.textContent).toBe('@scope/a, dead');
    expect(second!.querySelectorAll('.miniature-dead')).toHaveLength(1);
    expect(second!.className).not.toContain('unborn');
  });

  it('lets flowers grow beside the living, and only without burials', () => {
    const { yard, list } = build();
    yard.raise(graves);
    expect(list.querySelector('.flower')).toBeNull();
    yard.look(() => 'alive', true);
    expect([...list.querySelectorAll('button')].every((plot) => plot.querySelector('.flower'))).toBe(true);
    expect(list.querySelectorAll('.bird')).toHaveLength(1);
    const before = list.querySelectorAll('.flower').length;
    yard.look((grave) => (grave === graves[0] ? 'zombie' : 'alive'), true);
    expect(list.querySelectorAll('.flower').length).toBeLessThan(before);
    yard.look((grave) => (grave === graves[0] ? 'dead' : 'alive'), false);
    expect(list.querySelector('.flower, .bird')).toBeNull();
  });

  it('marks only the stone on show', () => {
    const { yard, list, choose } = build();
    yard.raise(graves);
    expect(list.querySelector('[aria-current=true]')).toBeNull();
    list.querySelectorAll('button')[1]?.click();
    expect(choose).toHaveBeenCalledWith(graves[1], false);
    yard.select(graves[1]!);
    yard.select(graves[2]!);
    expect([...list.querySelectorAll('[aria-current=true]')].map((plot) => plot.textContent)).toEqual(['c, unmarked']);
  });
});

it('ships a policy that allows only the six data hosts', () => {
  expect(config.plugins).toContain(contentSecurityPolicy);
  const tags = contentSecurityPolicy.transformIndexHtml();
  expect(tags[0]?.attrs).toEqual({ 'http-equiv': 'Content-Security-Policy', content: policy });
  const rules = Object.fromEntries(policy.split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]));
  expect(rules['connect-src']).toEqual([
    'https://api.deps.dev', 'https://registry.npmjs.org', 'https://api.npmjs.org', 'https://api.osv.dev', 'https://api.github.com',
    'https://raw.githubusercontent.com',
  ]);
  expect(rules['default-src']).toEqual(["'none'"]);
  expect(rules['script-src']).toEqual(["'self'"]);
});
