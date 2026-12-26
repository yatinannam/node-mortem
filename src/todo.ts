import { allowsMalware, lacksAdvisories } from './classify.ts';
import { query } from './source.ts';
import { sortGraves, type Grave } from './summary.ts';
import type { Option } from './types.ts';

const code = (text: string) => `\`${text}\``;
const written = (option: Option) => (typeof option === 'string' ? code(option) : `[${option.text}](${option.url})`);

function listed(options: Option[]): string {
  const names = options.map(written);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : (names[0] ?? '');
}

/** How to do without the package, and where to read more. Only short code fits in a list. */
function help({ tip, guide }: Grave): string {
  const { text, example } = tip ?? {};
  const isShort = example && !/[\n`]/.test(example);
  return `${text ? ` Without it: ${text}${isShort ? ` ${code(example)}` : ''}` : ''}${guide ? ` [How to switch](${guide}).` : ''}`;
}

const reasons: Partial<Record<Grave['verdict']['causes'][number], string>> = {
  malware: 'its latest version is reported as malware',
  removed: 'its latest version looks like the placeholder npm leaves when it removes a package',
  deprecated: 'deprecated by its maintainers',
  retired: 'retired by its maintainers',
  archived: 'its GitHub repository is archived',
};

function task(grave: Grave): string | undefined {
  const { facts, verdict, epitaph, use } = grave;
  const name = code(facts.name);
  const alternatives = (use.length ? ` Use ${listed(use)}.` : '') + help(grave);
  const cause = verdict.causes[0];
  if (verdict.status === 'dead') {
    const report = cause === 'removed' && verdict.causes.includes('malware') ? ' There is a malware report under this name.' : '';
    const range = allowsMalware(facts) ? ` Your range allows ${facts.floor}, which is reported as malware.` : '';
    return `Replace ${name}: ${(cause && reasons[cause]) ?? 'dead'}.${report}${range}${alternatives}`;
  }
  if (verdict.status === 'dying') return `Replace ${name}. ${epitaph.cause}${alternatives}`;
  const maybe = (use.length ? ` Possible replacement: ${listed(use)}.` : '') + help(grave);
  const known = facts.latestAdvisories?.length ?? 0;
  if (epitaph.raise) {
    const { to, major, isLower, reason } = epitaph.raise;
    const check = allowsMalware(facts) ? ' Check any machine that installed it.' : '';
    return `${isLower ? 'Change' : 'Raise'} ${name} to ${to}${major ? ' (new major version)' : ''}. ${reason}${check}${maybe}`;
  }
  if (verdict.status === 'zombie' || allowsMalware(facts)) return `Look at ${name}. ${epitaph.cause}${maybe}`;
  if (known) {
    return `Look at ${name}. Its latest version has ${known} known ${known === 1 ? 'vulnerability' : 'vulnerabilities'}.${maybe}`;
  }
  if (use.length) return `Consider replacing ${name}. Use ${listed(use)}.`;
  return undefined;
}

/**
 * The verdicts as a Markdown list for an issue. Names are written as code so that scopes do
 * not notify anyone, and deprecation messages are left out because strangers wrote them.
 * `link` is the short link of the repository, if there is one.
 */
export function toMarkdown(graves: Grave[], now: Date, link?: string): string {
  const sorted = sortGraves(graves);
  const tasks = sorted.flatMap((grave) => task(grave) ?? []).map((text) => `- [ ] ${text}`);
  const unchecked = sorted.filter(
    ({ facts }) => facts.record !== 'found' || facts.archive === 'unchecked' || lacksAdvisories(facts),
  );
  const date = now.toISOString().slice(0, 10);
  return [
    link ? `## Dependency check of ${link}, ${date}` : `## Dependency check, ${date}`,
    '',
    ...(tasks.length ? tasks : ['Nothing to do.']),
    ...(unchecked.length ? ['', `Not fully checked: ${unchecked.map(({ facts }) => code(facts.name)).join(', ')}.`] : []),
    '',
    `Made with https://yatinannam.github.io/node-mortem/${link ? query(link) : ''}`,
    '',
  ].join('\n');
}
