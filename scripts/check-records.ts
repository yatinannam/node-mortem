// Checks both lists of replacements against live data: every suggested package must exist,
// not be deprecated, and have a release in the last two years. Every link must answer.
import { borrowedAdvice, borrowedNames } from '../src/borrowed.ts';
import { mapLimit } from '../src/http.ts';
import { records } from '../src/records.ts';
import { brokenLink, pagesOf, troubleWith } from './live.ts';

const now = new Date();
const own = Object.values(records);
const borrowed = borrowedNames.flatMap((name) => borrowedAdvice(name) ?? []);
const suggested = new Set<string>();
const links = new Set<string>();
for (const option of [
  ...own.flatMap(({ use = [], retired, note }) => [...use, retired, note]),
  ...borrowed.flatMap(({ use, guide }) => [...use, guide && { text: 'guide', url: guide }]),
]) {
  if (typeof option === 'string') suggested.add(option);
  else if (option) links.add(option.url);
}
const pages = pagesOf(links);

const packageProblems = mapLimit([...suggested], 8, async (name) => {
  const trouble = await troubleWith(name, now);
  return trouble && `${name}: ${trouble}`;
});
// A wrong name in the hand-written list would never show up on a stone.
const nameProblems = mapLimit(Object.keys(records), 4, async (name) => {
  const trouble = await troubleWith(name, now);
  return trouble === 'not found' || trouble === 'could not be looked up' ? `${name}: ${trouble}` : undefined;
});
const linkProblems = mapLimit(pages, 6, async (url) => {
  const trouble = await brokenLink(url);
  return trouble && `${url}: ${trouble}`;
});

const problems = (await Promise.all([packageProblems, nameProblems, linkProblems])).flat().filter(Boolean);
console.log(`${own.length} own records, ${borrowed.length} borrowed, ${suggested.size} suggested packages, ${pages.length} pages`);
if (problems.length) {
  console.log(['', ...problems.map((problem) => `- ${problem}`)].join('\n'));
  process.exitCode = 1;
} else console.log('All good.');
