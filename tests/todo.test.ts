import { expect, it } from 'vitest';
import { bury } from '../src/summary.ts';
import { toMarkdown } from '../src/todo.ts';
import type { Facts, PackageRecord } from '../src/types.ts';
import { facts, now } from './helpers.ts';

const old = '2016-12-20T00:00:00Z';
const list = (all: Partial<Facts>[], records: Record<string, PackageRecord> = {}) =>
  toMarkdown(all.map((one) => bury(facts(one), now, records)), now);

it('lists what to do, worst first', () => {
  const records = {
    once: { use: ['onetime'] },
    request: { use: [{ text: 'built-in fetch', url: 'https://example.com/fetch' }, 'ky'] },
  };
  const text = list(
    [
      { name: 'react' },
      { name: 'lodash', floor: '4.17.15', latest: '5.0.0', floorAdvisories: ['A'] },
      { name: 'once', lastRelease: old },
      { name: '@acme/faker', lastRelease: old, latestAdvisories: ['A'] },
      { name: 'request', deprecated: true, deprecationReason: 'ping @everyone' },
      { name: 'evil', latestAdvisories: ['MAL-1'] },
    ],
    records,
  );
  expect(text.split('\n').filter((line) => line.startsWith('- '))).toEqual([
    '- [ ] Replace `evil`: its latest version is reported as malware.',
    '- [ ] Replace `request`: deprecated by its maintainers. Use [built-in fetch](https://example.com/fetch) or `ky`.',
    '- [ ] Replace `@acme/faker`. No release for 10 years, and the latest version has 1 known vulnerability.',
    '- [ ] Look at `once`. No release for 10 years and no known vulnerabilities. It may simply be finished. Possible replacement: `onetime`.',
    '- [ ] Raise `lodash` to 5.0.0 (new major version). 4.17.15 has 1 known vulnerability that 5.0.0 does not.',
  ]);
  expect(text).toMatch(/^## Dependency check, 2026-12-26\n/);
  expect(text).not.toContain('@everyone');
});

it('links back to the examined repository', () => {
  const text = toMarkdown([bury(facts({ name: 'react' }), now, {})], now, 'a/b/tree/main/c');
  expect(text).toContain('## Dependency check of a/b/tree/main/c, 2026-12-26');
  expect(text).toContain('Made with https://yatinannam.github.io/node-mortem/?repo=a/b/tree/main/c');
});

it('says when there is nothing to do, and what was not checked', () => {
  expect(list([{ name: 'react' }])).toContain('Nothing to do.');
  expect(list([{ name: 'react' }])).not.toContain('Not fully checked');
  expect(list([{ name: 'a', archive: 'unchecked' }, { name: 'b', record: 'failed' }])).toContain('Not fully checked: `b`, `a`.');
  const half = list([
    { name: 'private', record: 'missing' },
    { name: 'floor', floor: '1.0.0', floorAdvisories: undefined },
  ]);
  expect(half).toContain('Not fully checked: `private`, `floor`.');
});

it('never leaves out malware', () => {
  const pasted = { floor: '1.0.0', floorAdvisories: ['MAL-1'] };
  const text = list([
    { name: 'known', ...pasted },
    { name: 'partly', ...pasted, latestAdvisories: undefined },
    { name: 'dead', ...pasted, deprecated: true },
    { name: 'held', latest: '0.0.1-security', latestAdvisories: ['MAL-1'] },
  ]);
  expect(text).toContain('- [ ] Raise `known` to 3.0.0 (new major version). 1.0.0 is reported as malware. Check any machine that installed it.');
  expect(text).toContain('- [ ] Look at `partly`. Your range allows 1.0.0, which is reported as malware. Check any machine that installed it.');
  expect(text).toContain('- [ ] Replace `dead`: deprecated by its maintainers. Your range allows 1.0.0, which is reported as malware.');
  expect(text).toMatch(/Replace `held`: .* There is a malware report under this name\./);
});

it('leaves out nothing that a stone asks for', () => {
  const records = { bull: { use: ['bullmq'] } };
  const text = list(
    [{ name: 'risky', latestAdvisories: ['A'] }, { name: 'bull' }, { name: 'colors', floor: '1.4.1', latest: '1.4.0', floorAdvisories: ['A'] }],
    records,
  );
  expect(text).toContain('- [ ] Look at `risky`. Its latest version has 1 known vulnerability.');
  expect(text).toContain('- [ ] Consider replacing `bull`. Use `bullmq`.');
  expect(text).toContain('- [ ] Change `colors` to 1.4.0. 1.4.1 has 1 known vulnerability that 1.4.0 does not.');
});
