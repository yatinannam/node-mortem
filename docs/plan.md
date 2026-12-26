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
| `src/version.ts` | `compareVersions(a, b)` |
| `src/repo.ts` | `parseGitHubRepo(url): string \| undefined` |
| `src/classify.ts` | `classify(facts, now, records): Verdict`, `fullYears(...)` |
| `src/epitaph.ts` | `epitaph(facts, verdict, now, records): Epitaph` |
| `src/records.ts` | `records`: replacements, retirements and notes, written by hand |
| `src/http.ts` | `getJson`, `mapLimit`, `startClock` |
| `src/api/*.ts` | One file per service |
| `src/inquest.ts` | `holdInquest(dependencies, now, watcher): Promise<Facts[]>` |
| `src/summary.ts` | `bury(...)`, counts, order, headline, years, which stones to share |
| `src/shapes.ts`, `src/scenery.ts` | Line art |
| `src/stone.ts` | `renderGrave(...)`: full stones and footstones |
| `src/plan.ts` | `Plan`: progress, reveal and index |
| `src/todo.ts` | `toMarkdown(...)` |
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

Version 1.1:

- [x] 9. Audits: accessibility, code, design (see [research](research.md))
- [x] 10. Wrong verdicts and data gaps, each with a test
- [x] 11. Accessibility findings
- [x] 12. Plan, footstones, to-do list, file drop, new share image
- [x] 13. Break the code on purpose and check that the tests notice

## Inputs most likely to bite

- A lockfile pasted instead of a `package.json`: say so.
- Exactly one unscoped package: the downloads API answers in a different shape.
- GitHub limit reached halfway: remaining stones say "not checked".
- OSV down: a quiet package must not be described as having no vulnerabilities.
- A deprecation message containing HTML: shown as plain text.
