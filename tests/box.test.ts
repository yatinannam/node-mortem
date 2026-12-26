import { describe, expect, it } from 'vitest';
import { readBox } from '../src/box.ts';

describe('readBox', () => {
  it('counts the packages of a file', () => {
    expect(readBox('{"dependencies":{"a":"1.0.0","b":"*"},"devDependencies":{"b":"*","c":"*"}}')).toEqual({ packages: 3 });
  });

  it('names the repository and the folder of a link', () => {
    expect(readBox('https://github.com/facebook/react')).toEqual({ place: 'facebook/react' });
    expect(readBox(' facebook/react ')).toEqual({ place: 'facebook/react' });
    expect(readBox('https://github.com/a/b/blob/main/packages/c/package.json')).toEqual({ place: 'a/b/packages/c' });
  });

  it.each(['', '  ', 'react', '{"dependencies":', '{"dependencies":{}}', '{"lockfileVersion":3}', '[]'])(
    'knows nothing about %j',
    (text) => expect(readBox(text)).toBeUndefined(),
  );
});
