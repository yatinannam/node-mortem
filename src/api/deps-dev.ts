import { getJson } from '../http.ts';
import { parseGitHubRepo } from '../repo.ts';

const packageUrl = (name: string) => `https://api.deps.dev/v3/systems/npm/packages/${encodeURIComponent(name)}`;

interface PackageAnswer {
  versions?: {
    versionKey: { version: string };
    publishedAt?: string;
    isDefault?: boolean;
    isDeprecated?: boolean;
    deprecatedReason?: string;
  }[];
}

export interface History {
  latest: string;
  firstRelease: string | undefined;
  lastRelease: string | undefined;
  releases: string[];
  deprecated: boolean;
  deprecationReason: string | undefined;
}

const yearOf = (date: string | undefined): string | undefined => date?.slice(0, 4);

/** Release history of a package, or undefined when deps.dev does not know it. */
export async function fetchHistory(name: string): Promise<History | undefined> {
  const versions = (await getJson<PackageAnswer>(packageUrl(name)))?.versions ?? [];
  const dated = versions
    .filter((version) => version.publishedAt)
    .sort((a, b) => Date.parse(a.publishedAt ?? '') - Date.parse(b.publishedAt ?? ''));
  const latest = versions.find((version) => version.isDefault) ?? dated.at(-1);
  if (!latest) return undefined;
  const dates = dated.flatMap(({ publishedAt }) => publishedAt ?? []);
  return {
    latest: latest.versionKey.version,
    firstRelease: dated[0]?.publishedAt,
    lastRelease: dated.at(-1)?.publishedAt,
    releases: dates.filter((date, i) => yearOf(date) !== yearOf(dates[i + 1])),
    deprecated: latest.isDeprecated ?? false,
    deprecationReason: latest.deprecatedReason,
  };
}

/** The GitHub repository a version says it comes from. */
export async function fetchRepo(name: string, version: string): Promise<string | undefined> {
  const url = `${packageUrl(name)}/versions/${encodeURIComponent(version)}`;
  const answer = await getJson<{ links?: { label: string; url: string }[] }>(url);
  return parseGitHubRepo(answer?.links?.find((link) => link.label === 'SOURCE_REPO')?.url ?? '');
}
