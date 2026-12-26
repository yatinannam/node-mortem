import { describe, expect, it } from 'vitest';
import { classify } from '../src/classify.ts';
import { ago, compact, epitaph } from '../src/epitaph.ts';
import type { Facts, PackageRecord } from '../src/types.ts';
import { facts, now } from './helpers.ts';

const write = (changes: Partial<Facts>, records: Record<string, PackageRecord> = {}) => {
  const all = facts(changes);
  return epitaph(all, classify(all, now, records), now, records);
};
const everything = (changes: Partial<Facts>) => {
  const { cause, notes } = write(changes);
  return [cause, ...notes.map((note) => note.text)].join(' ');
};
const old = '2016-12-20T00:00:00Z';

describe('epitaph', () => {
  it('quotes the deprecation message', () => {
    expect(write({ deprecated: true, deprecationReason: 'use  something\nelse' }).cause).toBe(
      'Deprecated by its maintainers: \u201cuse something else\u201d',
    );
  });

  it('copes with a missing or endless deprecation message', () => {
    expect(write({ deprecated: true, deprecationReason: ' ' }).cause).toBe('Deprecated by its maintainers.');
    expect(write({ deprecated: true, deprecationReason: 'x'.repeat(900) }).cause.length).toBeLessThan(260);
  });

  it('says a quiet package may be finished', () => {
    expect(write({ lastRelease: old }).cause).toBe(
      'No release for 10 years and no known vulnerabilities. It may simply be finished.',
    );
  });

  it('never claims a check that did not run', () => {
    const text = everything({ lastRelease: old, latestAdvisories: undefined, archive: 'unchecked' });
    expect(text).not.toMatch(/no known vulnerabilities/i);
    expect(text).toMatch(/vulnerabilities not checked/i);
    expect(text).toMatch(/archive status not checked/i);
  });

  it('names the vulnerabilities of a dying package and links them', () => {
    const { cause, notes } = write({ lastRelease: old, latestAdvisories: ['GHSA-1', 'GHSA-2'] });
    expect(cause).toBe('No release for 10 years, and the latest version has 2 known vulnerabilities.');
    expect(notes[0]?.links).toEqual([
      { text: 'GHSA-1', url: 'https://osv.dev/vulnerability/GHSA-1' },
      { text: 'GHSA-2', url: 'https://osv.dev/vulnerability/GHSA-2' },
    ]);
  });

  it('suggests raising the range only for problems the latest version fixes', () => {
    expect(everything({ floor: '1.0.0', floorAdvisories: ['A', 'B'], latestAdvisories: ['B'] })).toMatch(
      /Your range allows 1\.0\.0, which has 1 known vulnerability that 3\.0\.0 does not\./,
    );
    expect(everything({ floor: '1.0.0', floorAdvisories: ['B'], latestAdvisories: ['B'] })).not.toMatch(/Your range/);
    expect(everything({ floor: '1.0.0', floorAdvisories: ['B'], latestAdvisories: undefined })).not.toMatch(/Your range/);
  });

  it('gives the reason a package is unmarked', () => {
    expect(write({ record: 'missing' }).cause).toMatch(/not on the public npm registry/i);
    expect(write({ record: 'failed' }).cause).toMatch(/lookup failed/i);
    expect(write({ record: 'no-history' }).cause).toMatch(/release history/i);
  });

  it('gives the source of a retirement', () => {
    const retired = { text: 'The team retired it.', url: 'https://example.com/why' };
    const { cause, notes } = write({}, { 'some-package': { retired } });
    expect(cause).toBe('The team retired it.');
    expect(notes[0]?.links).toEqual([{ text: 'Source', url: retired.url }]);
  });
});

it('writes ages in whole units', () => {
  expect(ago('2026-12-26T11:00:00Z', now)).toBe('today');
  expect(ago('2026-12-25T11:00:00Z', now)).toBe('1 day ago');
  expect(ago('2026-10-20T00:00:00Z', now)).toBe('2 months ago');
  expect(ago('2025-12-26T00:00:00Z', now)).toBe('1 year ago');
  expect(ago('2020-02-11T00:00:00Z', now)).toBe('6 years ago');
});

it('shortens large numbers', () => {
  expect([0, 950, 12_409_928, 44_451_590].map(compact)).toEqual(['0', '950', '12.4M', '44.5M']);
});
