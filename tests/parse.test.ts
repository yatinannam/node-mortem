import { describe, expect, it } from 'vitest';
import { floorOf, parsePackageJson } from '../src/parse.ts';

const parse = (value: unknown) => parsePackageJson(JSON.stringify(value));

describe('parsePackageJson', () => {
  it('collects every dependency group once, sorted by name', () => {
    const result = parse({
      dependencies: { request: '^2.88.0', '@babel/core': '7.1.0' },
      devDependencies: { tslint: '~6.0.0', request: '^2.0.0' },
      peerDependencies: { react: '>=16' },
      optionalDependencies: { fsevents: '2.3.3' },
    });
    expect(result).toEqual({
      ok: true,
      skipped: [],
      dependencies: [
        { name: '@babel/core', floor: '7.1.0' },
        { name: 'fsevents', floor: '2.3.3' },
        { name: 'react' },
        { name: 'request', floor: '2.88.0' },
        { name: 'tslint', floor: '6.0.0' },
      ],
    });
  });

  it('follows npm aliases to the real package', () => {
    expect(parse({ dependencies: { old: 'npm:lodash@^4.17.15', b: 'npm:@scope/b' } })).toMatchObject({
      dependencies: [{ name: '@scope/b' }, { name: 'lodash', floor: '4.17.15' }],
    });
  });

  it.each([
    'file:../a', 'link:../a', 'workspace:*', 'portal:../a', 'git+ssh://git@github.com/a/b.git',
    'github:a/b', 'a/b', 'https://example.com/a.tgz', 'git@github.com:a/b.git', '../a', './a', '~/a',
    'jsr:^1.0.5', 'gist:abc', 'patch:./local.patch',
  ])('skips %s because it is not from the registry', (range) => {
    expect(parse({ dependencies: { secret: range, ms: '2.0.0' } })).toMatchObject({
      dependencies: [{ name: 'ms' }],
      skipped: ['secret'],
    });
  });

  it.each([
    ['npm:4.17.15', '4.17.15'],
    ['npm:^4.17.15', '4.17.15'],
    ['npm:latest', undefined],
    ['npm:*', undefined],
    ['patch:lodash@npm%3A4.17.21#~/.yarn/patches/lodash-npm-4.17.21.patch', '4.17.21'],
    ['patch:lodash@npm:4.17.21#./fix.patch', '4.17.21'],
  ])('reads the Yarn range %s as a version of the package itself', (range, floor) => {
    expect(parse({ dependencies: { lodash: range } })).toEqual({
      ok: true,
      skipped: [],
      dependencies: [floor ? { name: 'lodash', floor } : { name: 'lodash' }],
    });
  });

  it.each([
    ['npm:lodash', { name: 'lodash' }],
    ['npm:7zip-bin', { name: '7zip-bin' }],
    ['npm:7zip-bin@5.1.1', { name: '7zip-bin', floor: '5.1.1' }],
    ['npm:v8-compile-cache@^2.3.0', { name: 'v8-compile-cache', floor: '2.3.0' }],
    ['npm:@babel/core@7.0.0', { name: '@babel/core', floor: '7.0.0' }],
    ['patch:lodash@npm%3A4.17.21#./fix.patch', { name: 'lodash', floor: '4.17.21' }],
    ['patch:@babel/core@npm%3A7.0.0#./fix.patch', { name: '@babel/core', floor: '7.0.0' }],
    ['patch:x@npm%3Alodash@4.17.21#./fix.patch', { name: 'lodash', floor: '4.17.21' }],
  ])('follows %s to the real package', (range, dependency) => {
    expect(parse({ dependencies: { old: range } })).toEqual({ ok: true, skipped: [], dependencies: [dependency] });
  });

  it.each([
    [{ a: 'npm:lodash@4.17.15', lodash: '3.0.0' }, '3.0.0'],
    [{ a: 'npm:lodash@3.0.0', lodash: '4.17.15' }, '3.0.0'],
    [{ a: 'npm:lodash@10.0.0', lodash: '9.0.0' }, '9.0.0'],
    [{ a: 'npm:lodash@4.0.0', lodash: '4.0.0-beta.1' }, '4.0.0-beta.1'],
    [{ a: 'npm:lodash', lodash: '4.17.15' }, '4.17.15'],
  ])('keeps the lowest version when a package appears twice: %j', (dependencies, floor) => {
    expect(parse({ dependencies })).toMatchObject({ dependencies: [{ name: 'lodash', floor }] });
  });

  it('keeps catalog entries and odd ranges without a version', () => {
    expect(parse({ dependencies: { a: 'catalog:', b: '*', c: 'latest', d: null } })).toEqual({
      ok: true,
      skipped: [],
      dependencies: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }],
    });
  });

  it('skips names npm would reject', () => {
    expect(parse({ dependencies: { '../../etc': '1.0.0', 'a b': '1.0.0', ms: '2.0.0' } })).toMatchObject({
      dependencies: [{ name: 'ms' }],
      skipped: ['../../etc', 'a b'],
    });
  });

  it('accepts a byte order mark', () => {
    expect(parsePackageJson('\uFEFF{"dependencies":{"ms":"2.0.0"}}')).toMatchObject({ ok: true });
  });

  it.each([
    ['', /paste/i],
    ['   ', /paste/i],
    ['{ nope', /not valid JSON/i],
    ['[]', /package\.json/i],
    ['null', /package\.json/i],
    ['{"name":"x"}', /no dependencies/i],
    ['{"dependencies":[]}', /no dependencies/i],
    ['{"lockfileVersion":3,"packages":{}}', /lockfile/i],
    ['{"dependencies":{"a":"file:../a"}}', /none of them/i],
  ])('explains what is wrong with %j', (text, message) => {
    const result = parsePackageJson(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(message);
  });
});

describe('floorOf', () => {
  it.each([
    ['1.2.3', '1.2.3'], ['^1.2.3', '1.2.3'], ['~1.2.3', '1.2.3'], ['>=1.2.3', '1.2.3'], ['=1.2.3', '1.2.3'],
    ['v1.2.3', '1.2.3'], ['>=1.2.3 <2.0.0', '1.2.3'], ['1.2.3 - 2.0.0', '1.2.3'],
    ['^2.0.0-beta.1', '2.0.0-beta.1'], ['1.2.3+build.5', '1.2.3'],
  ])('%s starts at %s', (range, floor) => expect(floorOf(range)).toBe(floor));

  it.each(['*', '', 'latest', '1.x', '^1.2', '<2.0.0', '>1.2.3', '^1.0.0 || ^2.0.0'])(
    '%j has no readable floor',
    (range) => expect(floorOf(range)).toBeUndefined(),
  );
});
