import data from './borrowed.json' with { type: 'json' };
import type { Advice } from './types.ts';

/** The shape of borrowed.json, which scripts/update-borrowed.ts writes. */
export interface BorrowedList {
  /** Parts of the language or platform: name and address. Their keys start with a colon, so no package can match. */
  features: Record<string, [text: string, url: string]>;
  /** How to do without a package: a sentence, and code if there is any. */
  tips: Record<string, [text: string, example?: string]>;
  packages: Record<string, { use?: string[]; tip?: string; guide?: string }>;
}

const list = data as unknown as BorrowedList;

export const borrowedNames: string[] = Object.keys(list.packages);

/** What the e18e community advises instead of a package. */
export function borrowedAdvice(name: string): Advice | undefined {
  if (!Object.hasOwn(list.packages, name)) return undefined;
  const { use = [], tip, guide } = list.packages[name] ?? {};
  const [text, example] = (tip && list.tips[tip]) || [];
  return {
    use: use.map((key) => {
      const [text, url] = list.features[key] ?? [];
      return text && url ? { text, url } : key;
    }),
    ...(text && { tip: { text, example } }),
    ...(guide && { guide: `https://e18e.dev/docs/replacements/${guide}` }),
  };
}
