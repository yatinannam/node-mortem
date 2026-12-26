import { describe, expect, it } from 'vitest';
import { classify, fullYears, isOlderThanYears } from '../src/classify.ts';
import { facts, now } from './helpers.ts';

const status = (...args: Parameters<typeof facts>) => classify(facts(...args), now, {}).status;

describe('classify', () => {
  it('is dead when deprecated, even with a release today', () => {
    expect(classify(facts({ deprecated: true, lastRelease: '2026-12-26T00:00:00Z' }), now, {})).toEqual({
      status: 'dead',
      causes: ['deprecated'],
    });
  });

  it('is dead when the maintainers retired it', () => {
    const records = { 'some-package': { retired: { text: 'Retired.', url: 'https://example.com' } } };
    expect(classify(facts({}), now, records)).toEqual({ status: 'dead', causes: ['retired'] });
  });

  it('is dead when archived after a quiet year', () => {
    expect(classify(facts({ archive: 'archived', lastRelease: '2025-06-01T00:00:00Z' }), now, {})).toEqual({
      status: 'dead',
      causes: ['archived'],
    });
  });

  it('is dead when the latest version is reported as malware, even when it is new', () => {
    const all = facts({ latestAdvisories: ['GHSA-1', 'MAL-2025-2731'], deprecated: true });
    expect(classify(all, now, {})).toEqual({ status: 'dead', causes: ['malware', 'deprecated'] });
  });

  it.each(['0.0.1-security', '0.0.2-security', '0.0.1-security.0'])('is dead when npm holds the name with %s', (latest) => {
    expect(classify(facts({ latest }), now, {})).toEqual({ status: 'dead', causes: ['removed'] });
  });

  it('keeps a malware report next to a version that looks like a placeholder', () => {
    const fs = facts({ latest: '0.0.1-security', latestAdvisories: ['MAL-2025-21003'] });
    expect(classify(fs, now, {})).toEqual({ status: 'dead', causes: ['removed', 'malware'] });
  });

  it.each(['1.0.0-security-fix', '1.0.0-security', '10.0.1-security', '0.1.0-security'])(
    'does not mistake %s for a placeholder',
    (latest) => {
      expect(status({ latest })).toBe('alive');
      expect(classify(facts({ latest, latestAdvisories: ['MAL-1'] }), now, {}).causes).toEqual(['malware']);
    },
  );

  it('lists every cause, most important first', () => {
    const all = facts({
      deprecated: true, archive: 'archived', lastRelease: '2020-01-01T00:00:00Z', latestAdvisories: ['GHSA-1'],
    });
    expect(classify(all, now, {}).causes).toEqual(['deprecated', 'archived', 'vulnerable', 'quiet']);
  });

  it('is dying when quiet for two years with known vulnerabilities', () => {
    const quiet = facts({ lastRelease: '2022-01-01T00:00:00Z', latestAdvisories: ['GHSA-1'] });
    expect(classify(quiet, now, {})).toEqual({ status: 'dying', causes: ['vulnerable', 'quiet'] });
  });

  it('is a zombie when quiet for two years without known vulnerabilities', () => {
    expect(status({ lastRelease: '2022-01-01T00:00:00Z', latestAdvisories: [] })).toBe('zombie');
  });

  it('is a zombie, not dying, when vulnerabilities were not checked', () => {
    expect(status({ lastRelease: '2022-01-01T00:00:00Z', latestAdvisories: undefined })).toBe('zombie');
  });

  it('is alive with recent releases, even when vulnerable', () => {
    expect(classify(facts({ latestAdvisories: ['GHSA-1'] }), now, {})).toEqual({ status: 'alive', causes: [] });
  });

  it('ignores vulnerabilities that only affect the pasted version', () => {
    expect(status({ lastRelease: '2022-01-01T00:00:00Z', floorAdvisories: ['GHSA-1'] })).toBe('zombie');
  });

  it('changes at exactly two years', () => {
    expect(status({ lastRelease: '2024-12-26T12:00:00Z' })).toBe('zombie');
    expect(status({ lastRelease: '2024-12-26T12:00:01Z' })).toBe('alive');
  });

  it.each(['missing', 'no-history', 'failed'] as const)('is unmarked when the record is %s', (record) => {
    expect(classify(facts({ record }), now, {})).toEqual({ status: 'unmarked', causes: [] });
  });

  it('is unmarked when no release date is known', () => {
    expect(status({ lastRelease: undefined })).toBe('unmarked');
  });

  it('does not confuse package names with object properties', () => {
    expect(classify(facts({ name: 'constructor' }), now, {}).status).toBe('alive');
  });
});

it('agrees with itself about leap days', () => {
  const leapDay = new Date('2028-02-29T12:00:00Z');
  expect(isOlderThanYears('2027-03-01T00:00:00Z', 1, leapDay)).toBe(true);
  expect(fullYears('2027-03-01T00:00:00Z', leapDay)).toBe(1);
  expect(fullYears('2026-12-25T00:00:00Z', now)).toBe(0);
  expect(fullYears('2016-12-27T00:00:00Z', now)).toBe(9);
});

it('counts calendar years', () => {
  expect(isOlderThanYears('2025-12-26T12:00:00Z', 1, now)).toBe(true);
  expect(isOlderThanYears('2025-12-27T00:00:00Z', 1, now)).toBe(false);
});
