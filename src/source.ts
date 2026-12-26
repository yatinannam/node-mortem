import { parseGitHubRepo } from './repo.ts';

/** Where a package.json lives on GitHub. */
export interface RepoFolder {
  /** `owner/name` */
  repo: string;
  /** Branch, tag or commit. The default branch when missing. */
  ref?: string;
  folder: string[];
}

/**
 * Reads what people copy from GitHub: a repository, a folder, a file, a raw file, a clone
 * address or just `owner/name`. A branch name with a slash cannot be told from a folder.
 */
export function parseRepoLink(text: string): RepoFolder | undefined {
  let address = text.trim();
  if (!address || /\s/.test(address)) return undefined;
  if (/^[\w-]+\/[\w.-]+(\/(tree|blob)\/.*)?\/?$/.test(address)) address = `https://github.com/${address}`;
  address = address
    .replace(/^(?=(www\.)?github\.com\/)/i, 'https://')
    .replace(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\//i, 'https://github.com/$1/raw/');

  const repo = parseGitHubRepo(address);
  if (!repo) return undefined;
  const [, kind, path = ''] =
    /github\.com\/[^/]+\/[^/]+\/(tree|blob|raw|edit|blame)\/(?:refs\/(?:heads|tags)\/)?([^?#]+)/i.exec(address) ?? [];
  let parts: string[];
  try {
    parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return undefined;
  }
  if (parts.includes('..')) return undefined;
  const [ref, ...folder] = parts;
  if (folder.length && (kind !== 'tree' || folder.at(-1) === 'package.json')) folder.pop();
  return ref ? { repo, ref, folder } : { repo, folder: [] };
}

const encode = (parts: string[]) => parts.map((part) => encodeURIComponent(part).replaceAll('%40', '@')).join('/');

export const rawUrl = ({ repo, ref = 'HEAD', folder }: RepoFolder): string =>
  `https://raw.githubusercontent.com/${repo}/${encode([ref, ...folder, 'package.json'])}`;

/** The short form, which `parseRepoLink` reads back: `owner/name` or `owner/name/tree/main/packages/a`. */
export const shortLink = ({ repo, ref, folder }: RepoFolder): string =>
  ref ? `${repo}/tree/${encode([ref, ...folder])}` : repo;

/** The part of this page's address that opens a repository again. */
export const query = (link: string): string => `?repo=${encode(link.split('/'))}`;
