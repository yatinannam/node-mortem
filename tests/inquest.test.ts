import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getText } from '../src/http.ts';
import { holdInquest } from '../src/inquest.ts';
import { now } from './helpers.ts';

type Handler = (url: string, init?: RequestInit) => unknown;
let calls: string[];
let handlers: [string, Handler][];
let store: Map<string, string>;
let at: Date;
let read: string[];
const watcher = { onRead: (name: string) => void read.push(name), onStage: () => {} };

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
  store = new Map();
  at = now;
  read = [];
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    init?.signal?.throwIfAborted();
    const url = decodeURIComponent(input);
    calls.push(url);
    const handler = handlers.find(([part]) => url.includes(part));
    if (!handler) return respond(404);
    const answer = handler[1](url, init);
    return answer instanceof Response ? answer : respond(200, answer);
  });
});

const on = (part: string, handler: Handler) => handlers.unshift([part, handler]);
const inquire = (...names: string[]) => holdInquest(names.map((name) => ({ name, floor: '1.0.0' })), at, watcher);
const callsTo = (host: string) => calls.filter((url) => url.includes(host));

describe('holdInquest', () => {
  it('gathers the facts of an active package without asking GitHub', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    expect(await inquire('ms')).toEqual([
      {
        name: 'ms', floor: '1.0.0', record: 'found', latest: '2.0.0',
        firstRelease: '2014-01-01T00:00:00Z', lastRelease: '2026-10-01T00:00:00Z',
        releases: ['2014-01-01T00:00:00Z', '2026-10-01T00:00:00Z'],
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

  it('tells a missing repository from one GitHub cannot find', async () => {
    on('/packages/', () => versions('2020-01-01T00:00:00Z'));
    on('/packages/gone/versions', () => source('https://github.com/o/gone'));
    expect(await inquire('gone', 'none')).toMatchObject([{ archive: 'gone' }, { archive: 'no-repository' }]);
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

  it('takes the latest tag for deprecation and the newest version for the date', async () => {
    on('/packages/yarn', () => ({
      versions: [
        { versionKey: { version: '3.0.0-beta' }, publishedAt: '2026-06-01T00:00:00Z' },
        { versionKey: { version: '1.0.0' }, publishedAt: '2014-01-01T00:00:00Z', isDeprecated: true },
        { versionKey: { version: '2.0.0' }, publishedAt: '2020-01-01T00:00:00Z', isDefault: true },
      ],
    }));
    expect(await inquire('yarn')).toMatchObject([
      { latest: '2.0.0', deprecated: false, firstRelease: '2014-01-01T00:00:00Z', lastRelease: '2026-06-01T00:00:00Z' },
    ]);
  });

  it('keeps the last release of each year', async () => {
    const dates = ['2014-01-01', '2014-05-01', '2016-02-01', '2016-02-03', '2016-12-31', '2020-01-01'].map((day) => `${day}T00:00:00Z`);
    on('api.deps.dev', () =>
      respond(200, { versions: dates.map((publishedAt, i) => ({ versionKey: { version: `1.${i}.0` }, publishedAt, isDefault: i === 5 })) }),
    );
    expect((await inquire('old'))[0]?.releases).toEqual(['2014-05-01T00:00:00Z', '2016-12-31T00:00:00Z', '2020-01-01T00:00:00Z']);
  });

  it('reports each history as it is read', async () => {
    on('/packages/', () => versions('2026-10-01T00:00:00Z'));
    await inquire('a', 'b');
    expect(read.sort()).toEqual(['a', 'b']);
  });

  it('does not let one broken repository stop the others', async () => {
    const names = Array.from({ length: 12 }, (_, i) => `p${i}`);
    on('/packages/', () => versions('2020-01-01T00:00:00Z'));
    for (const name of names) on(`/packages/${name}/versions`, () => source(`https://github.com/o/${name}`));
    on('api.github.com', () => ({ archived: true }));
    on('api.github.com/repos/o/p0', () => respond(451));
    const found = await inquire(...names);
    expect(found.map((one) => one.archive)).toEqual(['unchecked', ...Array(11).fill('archived')]);
  });

  it('asks GitHub again about active repositories after a day, archived ones after a month', async () => {
    on('/packages/', () => versions('2020-01-01T00:00:00Z'));
    on('/packages/on/versions', () => source('https://github.com/o/on'));
    on('/packages/off/versions', () => source('https://github.com/o/off'));
    on('repos/o/on', () => ({ archived: false }));
    on('repos/o/off', () => ({ archived: true }));
    const later = async (days: number) => {
      at = new Date(now.getTime() + days * 86_400_000);
      calls = [];
      await inquire('on', 'off');
      return callsTo('api.github.com').length;
    };
    expect(await later(0)).toBe(2);
    expect(await later(0.9)).toBe(0);
    expect(await later(1.1)).toBe(1);
    expect(await later(31)).toBe(2);
  });

  it.each(['{ nope', '5', '"x"', 'true', '[]', 'null', '{"o/r":7}'])('survives a cache holding %s', async (junk) => {
    store.set('node-mortem:archive', junk);
    on('/packages/', () => versions('2020-01-01T00:00:00Z'));
    on('/packages/a/versions', () => source('https://github.com/o/r'));
    on('api.github.com/repos/o/r', () => ({ archived: true }));
    expect(await inquire('a')).toMatchObject([{ archive: 'archived' }]);
  });

  it('falls back to npm search when the downloads API refuses a scoped name', async () => {
    on('/packages/', () => versions('2026-10-01T00:00:00Z'));
    on('last-week/@s', () => respond(429));
    on('/-/v1/search', (url) => ({
      objects: [{ package: { name: url.includes('@s/c') ? '@s/c' : '@s/other' }, downloads: { weekly: 9 } }],
    }));
    expect((await inquire('@s/c', '@s/d')).map((one) => one.weeklyDownloads)).toEqual([9, undefined]);
  });

  it('does not call a cut-off OSV answer complete', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    on('api.osv.dev', () => ({ results: [{ next_page_token: 'more' }, {}] }));
    expect(await inquire('ms')).toMatchObject([{ latestAdvisories: undefined, floorAdvisories: [] }]);
  });

  it('asks OSV for the rest of a long answer', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    on('api.osv.dev', (_url, init) => {
      const { queries } = JSON.parse(String(init?.body)) as { queries: { version: string; page_token?: string }[] };
      return {
        results: queries.map(({ version, page_token }) => {
          if (page_token) return { vulns: [{ id: `B${version}${page_token}` }] };
          return version === '2.0.0' ? { vulns: [{ id: 'A' }], next_page_token: 'more' } : { vulns: [{ id: 'C' }] };
        }),
      };
    });
    expect(await inquire('ms')).toMatchObject([{ latestAdvisories: ['A', 'B2.0.0more'], floorAdvisories: ['C'] }]);
    expect(callsTo('api.osv.dev')).toHaveLength(2);
  });

  it('keeps a malware report from an answer that was cut off', async () => {
    on('/packages/ms', () => versions('2026-10-01T00:00:00Z'));
    on('api.osv.dev', (_url, init) =>
      String(init?.body).includes('page_token')
        ? respond(400)
        : { results: [{ vulns: [{ id: 'A' }, { id: 'MAL-1' }], next_page_token: 'x' }, { vulns: [{ id: 'A' }], next_page_token: 'y' }] },
    );
    expect(await inquire('ms')).toMatchObject([{ latestAdvisories: ['MAL-1'], floorAdvisories: undefined }]);
  });

  it('asks OSV in batches it accepts', async () => {
    const sizes: number[] = [];
    on('/packages/', () => versions('2026-10-01T00:00:00Z'));
    on('api.osv.dev', (_url, init) => {
      const { queries } = osvBody(init);
      sizes.push(queries.length);
      return { results: queries.map(() => ({})) };
    });
    await inquire(...Array.from({ length: 600 }, (_, i) => `p${i}`));
    expect(sizes.reduce((a, b) => a + b)).toBe(1200);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1000);
  });

  it('ends the examination after a minute', async () => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    const spy = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => (ms === 60_000 ? AbortSignal.abort() : real(ms)));
    on('/packages/', () => versions('2026-10-01T00:00:00Z'));
    expect(await inquire('a')).toMatchObject([{ record: 'failed' }]);
    expect(calls).toEqual([]);
    spy.mockRestore();
  });

  it('stops when it is cancelled, and leaves no clock behind', async () => {
    const stop = new AbortController();
    on('/packages/', () => {
      stop.abort();
      return versions('2020-01-01T00:00:00Z');
    });
    const names = Array.from({ length: 40 }, (_, i) => ({ name: `p${i}` }));
    await holdInquest(names, now, watcher, stop.signal);
    expect(calls.length).toBeLessThanOrEqual(8);
    expect(await getText('https://example.com/packages/x')).toContain('versions');
  });

  it('gives up quickly when nothing answers', async () => {
    vi.useFakeTimers();
    on('api.', () => respond(503));
    const result = inquire(...Array.from({ length: 300 }, (_, i) => `p${i}`));
    await vi.runAllTimersAsync();
    expect((await result).every((one) => one.record === 'failed')).toBe(true);
    expect(calls.length).toBeLessThanOrEqual(48);
    vi.useRealTimers();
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
