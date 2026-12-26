import type { Dependency } from './types.ts';

export type ParseResult =
  | { ok: true; dependencies: Dependency[]; skipped: string[] }
  | { ok: false; error: string };

const groups = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
const validName = /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~_-][a-z0-9._~-]*$/i;
const localProtocol = /^(file|link|workspace|portal|patch|exec):/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The lowest exact version a range allows, or undefined when it is not plain to see. */
export function floorOf(range: string): string | undefined {
  if (range.includes('||')) return undefined;
  return /^(?:\^|~|>=|=|v|\s)*(\d+\.\d+\.\d+(?:-[\w.-]+)?)(?:\+[\w.-]+)?(?:\s|$)/.exec(range)?.[1];
}

/** Resolves aliases. Returns undefined when the entry does not come from the npm registry. */
function toDependency(key: string, value: unknown): Dependency | undefined {
  let name = key;
  let range = typeof value === 'string' ? value.trim() : '';
  const alias = /^npm:(@?[^@]+)(?:@(.*))?$/.exec(range);
  if (alias?.[1]) {
    name = alias[1];
    range = alias[2] ?? '';
  }
  if (!validName.test(name) || localProtocol.test(range) || range.includes('/')) return undefined;
  const floor = floorOf(range);
  return floor ? { name, floor } : { name };
}

export function parsePackageJson(text: string): ParseResult {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return { ok: false, error: 'Paste the contents of a package.json first.' };

  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'This is not valid JSON. Copy the whole package.json, including the outer braces.' };
  }
  if (!isObject(data)) return { ok: false, error: 'This is JSON, but not a package.json.' };
  if ('lockfileVersion' in data) {
    return { ok: false, error: 'This is a lockfile. Paste the package.json next to it instead.' };
  }

  const found = new Map<string, Dependency>();
  const skipped = new Set<string>();
  for (const group of groups) {
    const entries = data[group];
    if (!isObject(entries)) continue;
    for (const [key, value] of Object.entries(entries)) {
      const dependency = toDependency(key, value);
      if (!dependency) skipped.add(key);
      else if (!found.has(dependency.name)) found.set(dependency.name, dependency);
    }
  }

  if (found.size === 0) {
    return {
      ok: false,
      error: skipped.size
        ? 'This package.json has dependencies, but none of them come from the npm registry.'
        : 'This package.json lists no dependencies.',
    };
  }
  return {
    ok: true,
    dependencies: [...found.values()].sort((a, b) => (a.name < b.name ? -1 : 1)),
    skipped: [...skipped].sort(),
  };
}
