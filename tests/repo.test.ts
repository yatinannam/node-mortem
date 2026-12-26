import { expect, it } from 'vitest';
import { parseGitHubRepo } from '../src/repo.ts';

it.each([
  ['git+https://github.com/request/request.git', 'request/request'],
  ['https://github.com/babel/babel/tree/main/packages/babel-core', 'babel/babel'],
  ['git+ssh://git@github.com/a/b.git', 'a/b'],
  ['git@github.com:a/b.git', 'a/b'],
  ['git://github.com/a/b.js.git#main', 'a/b.js'],
  ['github:a/b', 'a/b'],
  ['http://www.github.com/a/b/', 'a/b'],
  ['https://gitlab.com/a/b', undefined],
  ['https://github.com/a', undefined],
  ['https://evil.example/github.com/a/b', undefined],
  ['https://notgithub.com/a/b', undefined],
  ['', undefined],
])('%s gives %s', (url, repo) => expect(parseGitHubRepo(url)).toBe(repo));
