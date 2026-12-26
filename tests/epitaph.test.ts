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
    const lodash = { floor: '2.9.0', latest: '3.0.0' };
    expect(write({ ...lodash, floorAdvisories: ['A', 'B'], latestAdvisories: ['B'] }).raise).toEqual({
      to: '3.0.0',
      major: true,
      isLower: false,
      reason: '2.9.0 has 1 known vulnerability that 3.0.0 does not.',
    });
    expect(write({ ...lodash, floor: '3.0.0-rc.1', floorAdvisories: ['A'] }).raise?.major).toBe(false);
    expect(write({ ...lodash, floorAdvisories: ['B'], latestAdvisories: ['B'] }).raise).toBeUndefined();
    expect(write({ ...lodash, floorAdvisories: ['B'], latestAdvisories: undefined }).raise).toBeUndefined();
  });

  it('does not call it raising when the latest version is the lower one', () => {
    expect(write({ floor: '1.4.1', latest: '1.4.0', floorAdvisories: ['A'] }).raise).toMatchObject({ isLower: true, major: false });
    expect(write({ floor: '4.0.0-beta.1', floorAdvisories: ['A'] }).raise).toMatchObject({ isLower: true, major: false });
  });

  it('says when only the pasted version could not be checked', () => {
    const notes = write({ floor: '1.0.0', floorAdvisories: undefined }).notes;
    expect(notes).toEqual([{ text: 'Known vulnerabilities of 1.0.0 not checked. OSV gave no full answer.' }]);
    expect(write({ floorAdvisories: undefined }).notes).toEqual([]);
  });

  it('gives the real reason when a dead package has no release dates', () => {
    expect(write({ deprecated: true, deprecationReason: 'Use b', lastRelease: undefined }).cause).toBe(
      'Deprecated by its maintainers: \u201cUse b\u201d',
    );
    expect(write({ lastRelease: undefined }).cause).toBe('npm gives no release dates for it.');
  });

  it('does not send anyone to a newer version of a dead package', () => {
    const { raise, notes } = write({ deprecated: true, floor: '1.0.0', floorAdvisories: ['A'] });
    expect(raise).toBeUndefined();
    expect(notes.map((note) => note.text)).toContain(
      'Your range allows 1.0.0, which has 1 known vulnerability that 3.0.0 does not.',
    );
  });

  it('calls malware by its name', () => {
    const { cause, notes } = write({ latestAdvisories: ['MAL-1', 'GHSA-1'] });
    expect(cause).toBe('The latest version is reported as malware. Remove it, and check any machine that installed it.');
    expect(notes[0]).toEqual({ text: 'Report:', links: [{ text: 'MAL-1', url: 'https://osv.dev/vulnerability/MAL-1' }] });
    expect(notes[1]?.text).toBe('The latest version has 1 known vulnerability:');
    expect(write({ floor: '1.0.0', floorAdvisories: ['MAL-1'] }).raise?.reason).toBe('1.0.0 is reported as malware.');
  });

  it('explains a security placeholder without guessing why', () => {
    expect(write({ latest: '0.0.2-security', lastRelease: old }).cause).toBe(
      'Its latest version looks like the placeholder npm leaves when it removes a package.',
    );
    const reported = write({ latest: '0.0.2-security', latestAdvisories: ['MAL-1'] });
    expect(reported.cause).toContain('there is a malware report under this name');
    expect(reported.notes[0]?.links?.[0]?.text).toBe('MAL-1');
  });

  describe('when the pasted range allows malware', () => {
    const hijacked = { floor: '1.0.0', floorAdvisories: ['MAL-1'] };
    const warning = 'Your range allows 1.0.0, which is reported as malware. Check any machine that installed it.';
    const report = { text: 'Report:', links: [{ text: 'MAL-1', url: 'https://osv.dev/vulnerability/MAL-1' }] };

    it('says so first, and points to the checked latest version', () => {
      const { cause, raise, notes } = write(hijacked);
      expect(cause).toBe(warning);
      expect(raise).toMatchObject({ to: '3.0.0', reason: '1.0.0 is reported as malware.' });
      expect(notes).toEqual([report]);
    });

    it('still says so when the latest version could not be checked, but recommends nothing', () => {
      const { cause, raise, notes } = write({ ...hijacked, latestAdvisories: undefined });
      expect(cause).toBe(warning);
      expect(raise).toBeUndefined();
      expect(notes[0]).toEqual(report);
      expect(notes[1]?.text).toContain('Known vulnerabilities not checked');
    });

    it('says so when that is the latest version and only one of the two answers arrived', () => {
      const same = { latest: '0.0.1-security', floor: '0.0.1-security', floorAdvisories: ['MAL-1'] };
      const texts = (changes: Partial<Facts>) => write({ ...same, ...changes }).notes.map((note) => note.text);
      expect(texts({ latestAdvisories: undefined })[1]).toContain('which is reported as malware');
      expect(texts({ latestAdvisories: ['MAL-1'] })).toEqual(['Report:']);
    });

    it('says so on a dead stone too', () => {
      for (const latestAdvisories of [[], undefined, ['MAL-1']]) {
        const { notes } = write({ ...hijacked, deprecated: true, latestAdvisories });
        expect(notes.map((note) => note.text)).toContain(warning);
      }
    });
  });

  it('does not compare vulnerabilities with a malicious latest version', () => {
    const { notes } = write({ floor: '1.0.0', floorAdvisories: ['A', 'B'], latestAdvisories: ['MAL-1'] });
    expect(notes).toEqual([{ text: 'Report:', links: [{ text: 'MAL-1', url: 'https://osv.dev/vulnerability/MAL-1' }] }]);
  });

  it('mentions a repository GitHub cannot find, and notes from the hand-written list', () => {
    expect(write({ archive: 'gone' }).notes).toEqual([{ text: 'GitHub cannot find the repository it names.' }]);
    const note = { text: 'A legacy project.', url: 'https://example.com/note' };
    expect(write({}, { 'some-package': { note } }).notes).toEqual([
      { text: note.text, links: [{ text: 'Source', url: note.url }] },
    ]);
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
