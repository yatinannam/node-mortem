import type { Facts } from '../src/types.ts';

export const now = new Date('2026-12-26T12:00:00Z');

/** A healthy package, with the given facts changed. */
export const facts = (changes: Partial<Facts>): Facts => ({
  name: 'some-package',
  record: 'found',
  latest: '3.0.0',
  firstRelease: '2015-03-01T00:00:00Z',
  lastRelease: '2026-11-01T00:00:00Z',
  deprecated: false,
  weeklyDownloads: 1000,
  latestAdvisories: [],
  floorAdvisories: [],
  archive: 'not-needed',
  ...changes,
});
