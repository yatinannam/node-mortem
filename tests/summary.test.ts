import { expect, it } from 'vitest';
import { chooseStones, sortGraves, tally, years } from '../src/summary.ts';
import type { Facts, Status } from '../src/types.ts';
import { facts } from './helpers.ts';

const grave = (status: Status, changes: Partial<Facts> = {}) => ({ facts: facts(changes), verdict: { status, causes: [] } });

it('counts in words, leaving out empty groups', () => {
  expect(tally([grave('zombie'), grave('alive'), grave('dead'), grave('zombie')])).toBe('1 dead, 2 zombies and 1 alive');
  expect(tally([grave('zombie')])).toBe('1 zombie');
  expect(tally([])).toBe('');
});

it('puts the worst first, then the best known', () => {
  const sorted = sortGraves([
    grave('alive', { name: 'a', weeklyDownloads: 9 }),
    grave('dead', { name: 'b', weeklyDownloads: 1 }),
    grave('dead', { name: 'c', weeklyDownloads: undefined }),
    grave('dead', { name: 'd', weeklyDownloads: 5 }),
  ]);
  expect(sorted.map((one) => one.facts.name)).toEqual(['d', 'b', 'c', 'a']);
});

it('picks a varied four for the share image and never an unmarked name', () => {
  const pick = (...all: Status[]) => chooseStones(sortGraves(all.map((status) => grave(status)))).map((one) => one.verdict.status);
  expect(pick('dead', 'dead', 'dead', 'dead', 'dying', 'zombie', 'alive')).toEqual(['dead', 'dead', 'dying', 'zombie']);
  expect(pick('unmarked', 'alive')).toEqual(['alive']);
  expect(pick('dead', 'dead', 'dead', 'dead', 'dead')).toHaveLength(4);
});

it('gives only the dead an end year', () => {
  const life = facts({ firstRelease: '2011-01-22T00:00:00Z', lastRelease: '2020-02-11T00:00:00Z' });
  expect(years(life, 'dead')).toBe('2011\u20132020');
  expect(years(life, 'zombie')).toBe('Since 2011');
  expect(years({ ...life, lastRelease: '2011-05-01T00:00:00Z' }, 'dead')).toBe('2011');
  expect(years({ ...life, firstRelease: undefined }, 'dead')).toBeUndefined();
});
