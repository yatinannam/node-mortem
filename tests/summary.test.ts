import { describe, expect, it } from 'vitest';
import { bury, chooseStones, headline, inWords, isHealthy, isPeaceful, sortGraves, tally, years } from '../src/summary.ts';
import type { Facts, PackageRecord, Status } from '../src/types.ts';
import { facts, now } from './helpers.ts';

const examples: Record<Status, Partial<Facts>> = {
  dead: { deprecated: true },
  dying: { lastRelease: '2020-01-01T00:00:00Z', latestAdvisories: ['GHSA-1'] },
  zombie: { lastRelease: '2020-01-01T00:00:00Z' },
  alive: {},
  unmarked: { record: 'missing' },
};
const grave = (status: Status, changes: Partial<Facts> = {}, records: Record<string, PackageRecord> = {}) =>
  bury(facts({ ...examples[status], ...changes }), now, records);
const names = (graves: ReturnType<typeof grave>[]) => graves.map((one) => one.facts.name);

describe('counts', () => {
  it('leaves out empty groups', () => {
    expect(tally([grave('zombie'), grave('alive'), grave('dead'), grave('zombie')])).toBe('1 dead, 2 zombies and 1 alive');
    expect(tally([grave('zombie')])).toBe('1 zombie');
    expect(tally([])).toBe('');
  });

  it('writes the headline in words', () => {
    expect(headline([grave('dead'), grave('zombie'), grave('zombie')])).toBe('One dead and two zombies');
  });

  it.each([[0, 'zero'], [12, 'twelve'], [20, 'twenty'], [21, 'twenty-one'], [72, 'seventy-two'], [99, 'ninety-nine'], [100, '100']])(
    'writes %i as %s',
    (count, words) => expect(inWords(count)).toBe(words),
  );
});

describe('order', () => {
  it('puts the worst first, then the best known', () => {
    const sorted = sortGraves([
      grave('alive', { name: 'a', weeklyDownloads: 9 }),
      grave('dead', { name: 'b', weeklyDownloads: 1 }),
      grave('dead', { name: 'c', weeklyDownloads: undefined }),
      grave('dead', { name: 'd', weeklyDownloads: 5 }),
    ]);
    expect(names(sorted)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('puts malware before everything, however obscure', () => {
    const sorted = sortGraves([
      grave('dead', { name: 'famous', weeklyDownloads: 1e6 }),
      grave('dead', { name: 'malware', weeklyDownloads: 1, deprecated: false, latestAdvisories: ['MAL-1'] }),
      grave('dead', { name: 'removed', weeklyDownloads: 2, deprecated: false, latest: '0.0.1-security' }),
    ]);
    expect(names(sorted)).toEqual(['malware', 'removed', 'famous']);
  });

  it('puts a living package first when the pasted version is malware', () => {
    const sorted = sortGraves([
      grave('dead', { name: 'dead', weeklyDownloads: 1e6 }),
      grave('alive', { name: 'hijacked', floor: '1.0.0', floorAdvisories: ['MAL-1'], latestAdvisories: undefined }),
    ]);
    expect(names(sorted)).toEqual(['hijacked', 'dead']);
    expect(sorted.some(isHealthy)).toBe(false);
  });

  it('puts living packages that need something before healthy ones', () => {
    const risky = grave('alive', { name: 'risky', weeklyDownloads: 1, floor: '1.0.0', floorAdvisories: ['A'] });
    const healthy = grave('alive', { name: 'healthy', weeklyDownloads: 1e6 });
    expect(names(sortGraves([healthy, risky]))).toEqual(['risky', 'healthy']);
    expect([risky, healthy].map(isHealthy)).toEqual([false, true]);
  });
});

it('never calls a package healthy when a check did not run or there is something to say', () => {
  expect(isHealthy(grave('alive', { latestAdvisories: undefined }))).toBe(false);
  expect(isHealthy(grave('alive', { floor: '1.0.0', floorAdvisories: undefined }))).toBe(false);
  expect(isHealthy(grave('alive', { archive: 'unchecked' }))).toBe(false);
  expect(isHealthy(grave('alive', { latestAdvisories: ['A'] }))).toBe(false);
  expect(isHealthy(grave('alive', {}, { 'some-package': { use: ['x'] } }))).toBe(false);
  expect(isHealthy(grave('zombie'))).toBe(false);
});

it('picks a varied four for the share image and never an unmarked name', () => {
  const pick = (...all: Status[]) =>
    chooseStones(sortGraves(all.map((status) => grave(status)))).map((one) => one.verdict.status);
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

describe('a yard without burials', () => {
  it('has someone alive and nobody dead or dying', () => {
    expect(isPeaceful([grave('alive'), grave('zombie'), grave('unmarked')])).toBe(true);
    expect(isPeaceful([grave('alive'), grave('dead')])).toBe(false);
    expect(isPeaceful([grave('alive'), grave('dying')])).toBe(false);
    expect(isPeaceful([grave('zombie')])).toBe(false);
    expect(isPeaceful([])).toBe(false);
  });

  it('is not claimed when a lookup failed or the range allows malware', () => {
    expect(isPeaceful([grave('alive'), grave('unmarked', { record: 'failed' })])).toBe(false);
    expect(isPeaceful([grave('alive', { floor: '1.0.0', floorAdvisories: ['MAL-1'] })])).toBe(false);
  });

  it('is not claimed when a check did not run, because the package may be dead', () => {
    expect(isPeaceful([grave('alive'), grave('zombie', { archive: 'unchecked' })])).toBe(false);
    expect(isPeaceful([grave('alive', { latestAdvisories: undefined })])).toBe(false);
    expect(isPeaceful([grave('alive', { floor: '1.0.0', floorAdvisories: undefined })])).toBe(false);
    // Nobody can check a package that is not on npm. Its stone says so, and the others stay in peace.
    expect(isPeaceful([grave('alive'), grave('unmarked', { latestAdvisories: undefined })])).toBe(true);
  });

  it('shows the best known of the living on its share image', () => {
    const graves = [
      grave('zombie', { name: 'z', weeklyDownloads: 1e9 }),
      ...[3, 1, 5, 2, 4].map((count) => grave('alive', { name: `a${count}`, weeklyDownloads: count })),
    ];
    expect(names(chooseStones(sortGraves(graves)))).toEqual(['a5', 'a4', 'a3', 'a2']);
    // In the yard, one with something to act on comes before the famous ones. Here it does not.
    const noted = grave('alive', { name: 'noted', weeklyDownloads: 4.5 }, { noted: { use: ['other'] } });
    expect(names(sortGraves([...graves, noted]))[1]).toBe('noted');
    expect(names(chooseStones(sortGraves([...graves, noted])))).toEqual(['a5', 'noted', 'a4', 'a3']);
    expect(names(chooseStones(sortGraves(graves.slice(0, 2))))).toEqual(['a3', 'z']);
  });
});
