import { beforeEach, describe, expect, it, vi } from 'vitest';
import { holdInquest } from '../src/inquest.ts';
import { now } from './helpers.ts';

type Handler = (url: string, init?: RequestInit) => unknown;
let calls: string[];
let handlers: [string, Handler][];

const versions = (last: string, extra = {}) => ({
  versions: [
    { versionKey: { version: '1.0.0' }, publishedAt: '2014-01-01T00:00:00Z' },
    { versionKey: { version: '2.0.0' }, publishedAt: last, isDefault: true, ...extra },
  ],
});
const source = (url: string) => ({ links: [{ label: 'SOURCE_REPO', url }] });
const respond = (status: number, body: unknown = {}, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers });
const osvBody = (init?: RequestInit) => JSON.parse(String(init?.body)) as { queries: { version: string }[] };

beforeEach(() => {
  calls = [];
  handlers = [
    ['api.osv.dev', (_url, init) => ({ results: osvBody(init).queries.map(() => ({})) })],
    ['api.npmjs.org', (url) => ({ downloads: 7, package: url.split('last-week/')[1] })],
  ];
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const url = decodeURIComponent(input);
    calls.push(url);
    const handler = handlers.find(([part]) => url.includes(part));
    if (!handler) return respond(404);
    const answer = handler[1](url, init);
    return answer instanceof Response ? answer : respond(200, answer);
  });
});

const on = (part: string, handler: Handler) => handlers.unshift([part, handler]);
const inquire = (...names: string[]) => holdInquest(names.map((name) => ({ name, floor: '1.0.0' })), now, () => {});
const callsTo = (host: string) => calls.filter((url) => url.includes(host));

describe('holdInquest', () => {
  it('gathers the facts of an active package without asking GitHub', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    expect(await inquire('ms')).toEqual([
      {
        name: 'ms', floor: '1.0.0', record: 'found', latest: '2.0.0',
        firstRelease: '2014-01-01T00:00:00Z', lastRelease: '2026-10-01T00:00:00Z',
        deprecated: false, deprecationReason: undefined, weeklyDownloads: 7,
        latestAdvisories: [], floorAdvisories: [], repo: undefined, archive: 'not-needed',
      },
    ]);
    expect(callsTo('api.github.com')).toEqual([]);
  });

  it('reads deprecation from the latest version', async () => {
    on('/packages/request', () => versions('2020-02-11T00:00:00Z', { isDeprecated: true, deprecatedReason: 'gone' }));
    expect(await inquire('request')).toMatchObject([{ deprecated: true, deprecationReason: 'gone' }]);
  });

  it('asks GitHub about packages quiet for a year, once per repository, and remembers', async () => {
    on('/packages/', () => versions('2025-01-01T00:00:00Z'));
    on('/versions/2.0.0', () => source('git+https://github.com/o/r.git'));
    on('api.github.com/repos/o/r', () => ({ archived: true }));
    expect(await inquire('a', 'b')).toMatchObject([{ archive: 'archived', repo: 'o/r' }, { archive: 'archived' }]);
    await inquire('a');
    expect(callsTo('api.github.com')).toHaveLength(1);
  });

  it('asks GitHub about the oldest release first', async () => {
    on('/packages/newer', () => versions('2024-01-01T00:00:00Z'));
    on('/packages/older', () => versions('2015-01-01T00:00:00Z'));
    for (const name of ['newer', 'older']) on(`/packages/${name}/versions`, () => source(`https://github.com/o/${name}`));
    on('api.github.com', () => respond(403));
    on('api.github.com/repos/o/older', () => ({ archived: false }));
    expect(await inquire('newer', 'older')).toMatchObject([{ archive: 'unchecked' }, { archive: 'active' }]);
    expect(callsTo('api.github.com')[0]).toMatch(/older$/);
  });

  it('stops asking GitHub once the limit is reached', async () => {
    const names = Array.from({ length: 20 }, (_, i) => `p${i}`);
    on('/packages/', () => versions('2020-01-01T00:00:00Z'));
    for (const name of names) on(`/packages/${name}/versions`, () => source(`https://github.com/o/${name}`));
    on('api.github.com', () => respond(403));
    expect((await inquire(...names)).every((one) => one.archive === 'unchecked')).toBe(true);
    expect(callsTo('api.github.com').length).toBeLessThanOrEqual(4);
  });

  it('does not spend GitHub requests on deprecated packages', async () => {
    on('/packages/', () => versions('2020-01-01T00:00:00Z', { isDeprecated: true }));
    expect(await inquire('request')).toMatchObject([{ archive: 'not-needed' }]);
    expect(callsTo('api.github.com')).toEqual([]);
  });

  it('says when there is no GitHub repository, or it is gone', async () => {
    on('/packages/', () => versions('2020-01-01T00:00:00Z'));
    on('/packages/gone/versions', () => source('https://github.com/o/gone'));
    expect(await inquire('gone', 'none')).toMatchObject([{ archive: 'no-repository' }, { archive: 'no-repository' }]);
  });

  it('sends unknown names to deps.dev and the npm registry only', async () => {
    expect(await inquire('@acme/secret')).toMatchObject([{ record: 'missing' }]);
    expect(calls.map((url) => new URL(url).host).sort()).toEqual(['api.deps.dev', 'registry.npmjs.org']);
  });

  it('knows a package too new for deps.dev', async () => {
    on('registry.npmjs.org', () => ({ version: '0.0.1' }));
    expect(await inquire('brand-new')).toMatchObject([{ record: 'no-history' }]);
  });

  it('marks failures as failures', async () => {
    on('api.deps.dev', () => respond(400));
    expect(await inquire('ms')).toMatchObject([{ record: 'failed' }]);
  });

  it('keeps going when OSV and the downloads API are down', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    on('api.osv.dev', () => respond(400));
    on('api.npmjs.org', () => respond(400));
    expect(await inquire('ms')).toMatchObject([
      { record: 'found', latestAdvisories: undefined, floorAdvisories: undefined, weeklyDownloads: undefined },
    ]);
  });

  it('matches advisories to the right version', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    on('api.osv.dev', (_url, init) => ({
      results: osvBody(init).queries.map(({ version }) => (version === '1.0.0' ? { vulns: [{ id: 'GHSA-1' }] } : {})),
    }));
    expect(await inquire('ms')).toMatchObject([{ latestAdvisories: [], floorAdvisories: ['GHSA-1'] }]);
  });

  it('reads both shapes of the downloads API and asks for scoped names one at a time', async () => {
    on('/packages/', () => versions('2026-10-01T00:00:00Z'));
    on('last-week/a,b', () => ({ a: { downloads: 1 }, b: null }));
    on('last-week/@s/c', () => ({ downloads: 3, package: '@s/c' }));
    expect((await inquire('a', 'b', '@s/c')).map((one) => one.weeklyDownloads)).toEqual([1, undefined, 3]);
  });

  it('tries again after a server error', async () => {
    vi.useFakeTimers();
    let tries = 0;
    on('/packages/ms', () => (++tries === 1 ? respond(503) : versions('2026-10-01T00:00:00Z')));
    const result = inquire('ms');
    await vi.runAllTimersAsync();
    expect(await result).toMatchObject([{ record: 'found' }]);
    vi.useRealTimers();
  });
});
