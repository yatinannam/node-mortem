# Implementation plan

**Goal:** ship version 1 of the [design](design.md) to GitHub Pages.

**Architecture:** pure functions decide (parse, classify, epitaph). Thin API
modules fetch. `inquest.ts` runs them in order. The page renders the result.

**Stack:** Vite, TypeScript, Vitest. No runtime dependencies except fonts.

## Modules

| File | Exports |
| --- | --- |
| `src/types.ts` | `Dependency`, `Facts`, `Verdict`, `Status`, `ArchiveCheck` |
| `src/parse.ts` | `parsePackageJson(text): ParseResult` |
| `src/repo.ts` | `parseGitHubRepo(url): string \| undefined` |
| `src/classify.ts` | `classify(facts, now, records): Verdict` |
| `src/epitaph.ts` | `epitaph(facts, verdict, now): Epitaph` |
| `src/records.ts` | `records`: replacements, retirements and notes, written by hand |
| `src/http.ts` | `getJson`, `postJson`, `mapLimit` |
| `src/api/*.ts` | One file per service |
| `src/inquest.ts` | `holdInquest(dependencies, onProgress): Promise<Facts[]>` |
| `src/summary.ts` | Counts, order, years, which stones to share |
| `src/shapes.ts`, `src/scenery.ts` | Line art |
| `src/stone.ts` | `renderStone(...)` |
| `src/share.ts` | `drawShareImage(...)` |
| `src/main.ts` | Page wiring |

## Tasks

- [x] 1. Scaffold, docs, public repository
- [x] 2. Parsing: dependency groups, aliases, skipped entries, clear errors
- [x] 3. Rules and wording: every status, boundaries, unchecked states
- [x] 4. API modules and the inquest order, tested with a fake `fetch`
- [x] 5. Hand-written records, plus a script that checks every suggestion is
      itself published, not deprecated and released recently
- [x] 6. Page, stones, filter, share image
- [x] 7. Browser check on desktop and phone sizes with real data
- [x] 8. Deploy with GitHub Actions, check the live site

## Inputs most likely to bite

- A lockfile pasted instead of a `package.json`: say so.
- Exactly one unscoped package: the downloads API answers in a different shape.
- GitHub limit reached halfway: remaining stones say "not checked".
- OSV down: a quiet package must not be described as having no vulnerabilities.
- A deprecation message containing HTML: shown as plain text.
