import { describe, expect, it } from 'vitest';
import { classify, isOlderThanYears } from '../src/classify.ts';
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

it('counts calendar years', () => {
  expect(isOlderThanYears('2025-12-26T12:00:00Z', 1, now)).toBe(true);
  expect(isOlderThanYears('2025-12-27T00:00:00Z', 1, now)).toBe(false);
});
