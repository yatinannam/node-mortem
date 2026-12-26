import { expect, it } from 'vitest';
import { parseRepoLink, query, rawUrl, shortLink } from '../src/source.ts';

const root = { repo: 'expressjs/express', folder: [] };

it.each([
  'https://github.com/expressjs/express',
  'https://github.com/expressjs/express/',
  'https://www.github.com/expressjs/express?tab=readme-ov-file#install',
  'http://github.com/expressjs/express/issues/12',
  'github.com/expressjs/express',
  '  expressjs/express\n',
  'expressjs/express/',
  'git@github.com:expressjs/express.git',
  'git+https://github.com/expressjs/express.git',
])('reads %j as the root of a repository', (text) => {
  expect(parseRepoLink(text)).toEqual(root);
});

it.each([
  ['https://github.com/a/b/tree/main', { repo: 'a/b', ref: 'main', folder: [] }],
  ['https://github.com/a/b/tree/v1.2/packages/c', { repo: 'a/b', ref: 'v1.2', folder: ['packages', 'c'] }],
  ['https://github.com/a/b/blob/main/packages/c/package.json', { repo: 'a/b', ref: 'main', folder: ['packages', 'c'] }],
  ['https://github.com/a/b/blob/main/README.md#top', { repo: 'a/b', ref: 'main', folder: [] }],
  ['https://raw.githubusercontent.com/a/b/refs/heads/main/x/package.json', { repo: 'a/b', ref: 'main', folder: ['x'] }],
  ['https://github.com/a/b/raw/refs/heads/main/x/package.json', { repo: 'a/b', ref: 'main', folder: ['x'] }],
  ['https://github.com/a/b/edit/main/x/package.json', { repo: 'a/b', ref: 'main', folder: ['x'] }],
  ['https://github.com/a/b/blame/refs/tags/v1/x/package.json', { repo: 'a/b', ref: 'v1', folder: ['x'] }],
  ['https://raw.githubusercontent.com/a/b/HEAD/package.json', { repo: 'a/b', ref: 'HEAD', folder: [] }],
  ['a/b/tree/main/my%20folder', { repo: 'a/b', ref: 'main', folder: ['my folder'] }],
])('finds the folder in %s', (text, expected) => {
  expect(parseRepoLink(text)).toEqual(expected);
});

it.each([
  '', 'lodash', '@babel/core', '{"dependencies":{}}', 'https://gitlab.com/a/b', 'https://github.com/a',
  'https://evil.example/github.com/a/b', 'a/b c/d', 'a/b/tree/main/../../x', 'a/b/tree/%E0%A4%A',
])('does not take %j for a repository', (text) => {
  expect(parseRepoLink(text)).toBeUndefined();
});

it('builds the address of the file', () => {
  expect(rawUrl(root)).toBe('https://raw.githubusercontent.com/expressjs/express/HEAD/package.json');
  expect(rawUrl({ repo: 'a/b', ref: 'main', folder: ['my folder', '?x#y'] })).toBe(
    'https://raw.githubusercontent.com/a/b/main/my%20folder/%3Fx%23y/package.json',
  );
});

it('keeps simple links readable', () => {
  expect(query('a/b/tree/main/packages/@c/d')).toBe('?repo=a/b/tree/main/packages/@c/d');
});

it('writes links that can be read back', () => {
  for (const place of [root, { repo: 'a/b', ref: 'main', folder: ['my folder', '@c', '50%', 'a#b?c'] }]) {
    expect(parseRepoLink(shortLink(place))).toEqual(place);
    const address = new URL(query(shortLink(place)), 'https://example.com/');
    expect(parseRepoLink(address.searchParams.get('repo') ?? '')).toEqual(place);
  }
});
