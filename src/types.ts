export type Status = 'dead' | 'dying' | 'zombie' | 'alive' | 'unmarked';

/** One npm package named in the pasted file. */
export interface Dependency {
  name: string;
  /** Lowest exact version the pasted range allows, when it can be read. */
  floor?: string;
}

/**
 * `gone`: GitHub cannot find the repository the package names.
 * `no-repository`: the package names no GitHub repository.
 * `not-needed`: it is deprecated or had a release within a year, so nobody asked GitHub.
 */
export type ArchiveCheck = 'archived' | 'active' | 'gone' | 'unchecked' | 'no-repository' | 'not-needed';

/** What the public sources say about a package. `undefined` means "not known". */
export interface Facts {
  name: string;
  floor?: string | undefined;
  /** `missing`: not on the public registry. `failed`: the lookup did not work. */
  record: 'found' | 'missing' | 'no-history' | 'failed';
  latest?: string | undefined;
  firstRelease?: string | undefined;
  lastRelease?: string | undefined;
  /** The last release of every year that had one, oldest first. */
  releases?: string[] | undefined;
  deprecated: boolean;
  deprecationReason?: string | undefined;
  weeklyDownloads?: number | undefined;
  /** Advisory ids. `undefined` means the check did not run. */
  latestAdvisories?: string[] | undefined;
  floorAdvisories?: string[] | undefined;
  /** `owner/name` on GitHub. */
  repo?: string | undefined;
  archive: ArchiveCheck;
}

export type Cause = 'malware' | 'removed' | 'deprecated' | 'retired' | 'archived' | 'vulnerable' | 'quiet';

export interface Verdict {
  status: Status;
  /** Why, most important first. Empty for alive and unmarked. */
  causes: Cause[];
}

export interface Source {
  text: string;
  url: string;
}

/** An npm package by name, or a platform feature with a link to its docs. */
export type Option = string | Source;

/** How to do without a package. The text marks code with backticks. */
export interface Tip {
  text: string;
  example?: string | undefined;
}

/** What to do instead of using a package. */
export interface Advice {
  use: Option[];
  tip?: Tip | undefined;
  /** Address of a page that explains the change. */
  guide?: string | undefined;
}

/** One entry of the hand-written list. */
export interface PackageRecord {
  /** What to use instead. */
  use?: Option[];
  /** The maintainers said the package is finished. Counts as dead. */
  retired?: Source;
  /** Something worth knowing that does not change the status. */
  note?: Source;
}
