// Checks the hand-written list against live data: every suggested package must exist,
// not be deprecated, and have a release in the last two years. Every link must answer.
import { fetchHistory } from '../src/api/deps-dev.ts';
import { isOlderThanYears } from '../src/classify.ts';
import { mapLimit } from '../src/http.ts';
import { records } from '../src/records.ts';

const now = new Date();
const entries = Object.values(records);
const packages = new Set(Object.keys(records));
const suggested = new Set<string>();
const links = new Set<string>();
for (const { use = [], retired, note } of entries) {
  for (const option of [...use, retired, note]) {
    if (typeof option === 'string') suggested.add(option);
    else if (option) links.add(option.url);
  }
}

const packageProblems = mapLimit([...new Set([...packages, ...suggested])], 8, async (name) => {
  const history = await fetchHistory(name).catch(() => 'failed' as const);
  if (history === 'failed') return `${name}: could not be looked up`;
  if (!history) return `${name}: not found`;
  if (!suggested.has(name)) return undefined;
  if (history.deprecated) return `${name}: suggested, but deprecated`;
  if (!history.lastRelease || isOlderThanYears(history.lastRelease, 2, now)) {
    return `${name}: suggested, but last released ${history.lastRelease}`;
  }
  return undefined;
});
const linkProblems = mapLimit([...links], 6, async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => undefined);
  return response?.ok ? undefined : `${url}: ${response?.status ?? 'no answer'}`;
});

const problems = (await Promise.all([packageProblems, linkProblems])).flat().filter(Boolean);
console.log(`${packages.size} records, ${suggested.size} suggested packages, ${links.size} links`);
if (problems.length) {
  console.log(['', ...problems.map((problem) => `- ${problem}`)].join('\n'));
  process.exitCode = 1;
} else console.log('All good.');
