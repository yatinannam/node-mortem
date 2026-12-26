import { describe, expect, it } from 'vitest';
import { firstYear, statusIn } from '../src/past.ts';
import { bury, headline } from '../src/summary.ts';
import type { Facts } from '../src/types.ts';
import { facts, now } from './helpers.ts';

const grave = (changes: Partial<Facts>) => bury(facts(changes), now, {});
const day = (year: number, rest = '06-15') => `${year}-${rest}T00:00:00Z`;
/** The status at the end of every year from one to another. */
const life = (changes: Partial<Facts>, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => statusIn(from + i, grave(changes), now));

describe('a package in another year', () => {
  it('is not there before its first release', () => {
    const changes = { firstRelease: day(2015), releases: [day(2015), day(2016), day(2026)] };
    expect(life(changes, 2013, 2016)).toEqual([undefined, undefined, 'alive', 'alive']);
  });

  it('is dead from the year of its last release, as on its stone', () => {
    const changes = { deprecated: true, firstRelease: day(2011), lastRelease: day(2014), releases: [day(2011), day(2013), day(2014)] };
    expect(life(changes, 2011, 2015)).toEqual(['alive', 'alive', 'alive', 'dead', 'dead']);
  });

  it('walks as a zombie in a long pause, and comes back', () => {
    const changes = { firstRelease: day(2014), releases: [day(2014), day(2018), day(2025), day(2026, '11-01')] };
    expect(life(changes, 2014, 2026)).toEqual([
      'alive', 'alive', 'zombie', 'zombie', 'alive', 'alive', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'alive', 'alive',
    ]);
  });

  it('is dying only after its last release has become old', () => {
    const changes = {
      latestAdvisories: ['GHSA-1'], firstRelease: day(2012), lastRelease: day(2019), releases: [day(2012), day(2016), day(2019)],
    };
    expect(life(changes, 2014, 2022)).toEqual([
      'zombie', 'zombie', 'alive', 'alive', 'zombie', 'alive', 'alive', 'dying', 'dying',
    ]);
  });

  it('is as judged today in the present year', () => {
    expect(statusIn(2026, grave({ deprecated: true, firstRelease: day(2026), lastRelease: day(2026) }), now)).toBe('dead');
    expect(statusIn(Infinity, grave({ record: 'missing', firstRelease: undefined }), now)).toBe('unmarked');
    const undated = grave({ deprecated: true, firstRelease: undefined, lastRelease: undefined });
    expect([2025, 2026, Infinity].map((year) => statusIn(year, undated, now))).toEqual(['unmarked', 'dead', 'dead']);
  });

  it('is unmarked where no dates are known, whatever it is today', () => {
    expect(statusIn(2020, grave({ deprecated: true, firstRelease: undefined, lastRelease: undefined }), now)).toBe('unmarked');
  });
});

it('starts with the oldest package', () => {
  const graves = [grave({ firstRelease: day(2015) }), grave({ firstRelease: day(2011) }), grave({ firstRelease: undefined })];
  expect(firstYear(graves)).toBe(2011);
  expect(firstYear([grave({ firstRelease: undefined })])).toBeUndefined();
  expect(headline(graves, (one) => statusIn(2012, one, now))).toBe('One unmarked and one alive');
});
