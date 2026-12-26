// Writes src/borrowed.json from the module-replacements package of the e18e community.
// Leaves out what this site would not stand behind: stale or deprecated suggestions, dead
// links, and features of Bun and Deno only. Run it after updating the package, or when the
// weekly check complains about borrowed advice.
import { readFileSync, writeFileSync } from 'node:fs';
import type { BorrowedList } from '../src/borrowed.ts';
import { mapLimit } from '../src/http.ts';
import { records } from '../src/records.ts';
import { brokenLink, pagesOf, troubleWith } from './live.ts';

type Url = string | { type: 'mdn' | 'node' | 'e18e'; id: string };
interface Replacement {
  id: string;
  type: 'documented' | 'native' | 'simple' | 'removal';
  replacementModule?: string;
  url?: Url;
  description?: string;
  example?: string;
}
interface Manifest {
  mappings: Record<string, { replacements: string[]; url?: Url }>;
  replacements: Record<string, Replacement>;
}

const bases = { mdn: 'https://developer.mozilla.org/en-US/docs/', node: 'https://nodejs.org/', e18e: 'https://e18e.dev/docs/replacements/' };
const address = (url: Url) => (typeof url === 'string' ? url : bases[url.type] + url.id);

/** Ids that would not read well on a stone. */
const names: Record<string, string> = {
  ClipboardAPI: 'Clipboard API',
  DOMException: 'built-in DOMException',
  Date: 'built-in Date',
  EncodingAPI: 'Encoding API',
  Promise: 'built-in Promise',
  await: 'async and await',
  builtinModules: 'module.builtinModules in Node',
  class_field_arrow_functions: 'arrow functions in class fields',
  crypto: 'Web Crypto',
  'crypto.subtle': 'Web Crypto',
  extends: 'class extends',
  fetch: 'built-in fetch',
  isBuiltin: 'module.isBuiltin in Node',
  optional_chaining: 'optional chaining',
  spread_syntax: 'spread syntax',
  streamConsumers: 'stream/consumers in Node',
  streams: 'Streams API',
  unicodeClassEscape: 'Unicode classes in RegExp',
};

/** Settings of a package. Its name alone would not say what to do. */
const settings: Record<string, [text: string, url: string]> = {
  'webpack.experiments.css': ['experiments.css in webpack', 'https://webpack.js.org/configuration/experiments/#experimentscss'],
  'webpack.output.clean': ['output.clean in webpack', 'https://webpack.js.org/configuration/output/#outputclean'],
  'webpack.output.html': ['output.html in webpack', 'https://webpack.js.org/configuration/output/'],
};

/** Ids that are not the name on npm. */
const aliases: Record<string, string> = { 'day.js': 'dayjs' };

function nameOf({ id, url }: Replacement): string {
  if (names[id]) return names[id];
  const plain = id.replaceAll('%', '');
  return typeof url === 'object' && url.type === 'node' && !id.startsWith('node:') ? `${plain} in Node` : plain;
}

/** "You can use `typeof`" becomes "Use `typeof`." */
function sentence(text: string): string {
  const short = text.trim().replace(/^You can /, '');
  return `${short.charAt(0).toUpperCase()}${short.slice(1)}${/[.!?]$/.test(short) ? '' : '.'}`;
}

const manifests = ['native', 'micro-utilities', 'preferred'].map(
  (name) =>
    JSON.parse(readFileSync(new URL(`../node_modules/module-replacements/manifests/${name}.json`, import.meta.url), 'utf8')) as Manifest,
);
const replacements = Object.assign({}, ...manifests.map((one) => one.replacements)) as Manifest['replacements'];
const mappings = Object.assign({}, ...manifests.map((one) => one.mappings)) as Manifest['mappings'];

const isElsewhere = (id: string) => /^(Bun|Deno)\.|^bun:/.test(id);
const all = Object.values(replacements).filter(({ id }) => !isElsewhere(id));
const moduleOf = ({ id, replacementModule = id }: Replacement) => aliases[replacementModule] ?? replacementModule;
const suggested = [...new Set(all.filter((one) => one.type === 'documented' && !settings[one.id]).map(moduleOf))];
const links = pagesOf([...all.flatMap((one) => one.url ?? []), ...Object.values(mappings).flatMap((one) => one.url ?? []), ...Object.values(settings).map(([, url]) => url)].map(address));

const now = new Date();
const [packageTroubles, linkTroubles] = await Promise.all([
  mapLimit(suggested, 8, async (name) => [name, await troubleWith(name, now)] as const),
  mapLimit(links, 6, async (url) => [url, await brokenLink(url)] as const),
]);
const troubles = new Map([...packageTroubles, ...linkTroubles].flatMap(([key, trouble]) => (trouble ? [[key, trouble] as const] : [])));
if ([...troubles.values()].some((trouble) => trouble === 'could not be looked up' || trouble === 'no answer')) {
  console.log([...troubles].map(([key, trouble]) => `- ${key}: ${trouble}`).join('\n'));
  throw new Error('Some checks did not run, so the list was left as it is. Try again later.');
}
const isGood = (url: string) => !troubles.has(url.replace(/#.*/, ''));

const list: BorrowedList = { features: {}, tips: {}, packages: {} };
for (const [name, { replacements: ids, url }] of Object.entries(mappings).sort(([a], [b]) => (a < b ? -1 : 1))) {
  const use: string[] = [];
  let tip: string | undefined;
  for (const one of ids.flatMap((id) => (isElsewhere(id) ? [] : (replacements[id] ?? [])))) {
    const setting = settings[one.id];
    if (setting && isGood(setting[1])) {
      list.features[`:${one.id}`] = setting;
      use.push(`:${one.id}`);
    } else if (one.type === 'documented') {
      const target = moduleOf(one);
      if (target !== name && !troubles.has(target) && !use.includes(target)) use.push(target);
    } else if (one.type === 'native' && one.url && isGood(address(one.url))) {
      const key = `:${one.id}`;
      list.features[key] = [nameOf(one), address(one.url)];
      use.push(key);
    } else if (one.description && one.type !== 'native' && !tip) {
      tip = one.id.replace('snippet::', '');
      list.tips[tip] = one.example ? [sentence(one.description), one.example] : [sentence(one.description)];
    }
  }
  const guide = url && isGood(address(url)) ? address(url).slice(bases.e18e.length) : undefined;
  // The hand-written advice stays. Only the guide is added to it.
  const isOurs = Boolean(records[name]?.use);
  const entry = { ...(use.length && !isOurs && { use }), ...(tip && !isOurs && { tip }), ...(guide && { guide }) };
  if (entry.use || entry.tip || (isOurs && entry.guide)) list.packages[name] = entry;
}
const used = new Set(Object.values(list.packages).flatMap(({ use = [], tip = '' }) => [...use, tip]));
for (const part of [list.features, list.tips]) for (const key of Object.keys(part)) if (!used.has(key)) delete part[key];

const lines = (part: object) => Object.entries(part).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
const text = Object.entries(list).map(([key, part]) => `  ${JSON.stringify(key)}: {\n${lines(part)}\n  }`).join(',\n');
writeFileSync(new URL('../src/borrowed.json', import.meta.url), `{\n${text}\n}\n`);
console.log(`${Object.keys(list.packages).length} packages written. Left out:`);
console.log([...troubles].map(([key, trouble]) => `- ${key}: ${trouble}`).join('\n') || '- nothing');
