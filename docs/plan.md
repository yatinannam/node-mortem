# Implementation plan

**Goal:** ship version 1 of the [design](design.md) to GitHub Pages.

**Architecture:** pure functions decide (parse, classify, epitaph). Thin API
modules fetch. `inquest.ts` runs them in order. The page renders the result.

**Stack:** Vite, TypeScript, Vitest. GSAP and Lenis for motion, self-hosted fonts.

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
| `src/borrowed.ts`, `src/borrowed.json` | `borrowedAdvice(name): Advice \| undefined`, from the e18e community |
| `src/source.ts` | `parseRepoLink(text)`, `rawUrl(place)`, `shortLink(place)` |
| `src/http.ts` | `getJson`, `getText`, `mapLimit`, `startClock` |
| `src/api/*.ts` | One file per service |
| `src/inquest.ts` | `holdInquest(dependencies, now, watcher, cancelled?): Promise<Facts[]>` |
| `src/summary.ts` | `bury(...)`, counts, order, headline, years, which stones to share |
| `src/shapes.ts`, `src/creatures.ts`, `src/scenery.ts` | Line art: stones, then hand, flowers and birds, then what stands on the page |
| `src/stone.ts` | `renderStone(...)`: one full headstone, `miniature(status)` |
| `src/yard.ts` | `Yard`: progress, the small stones, keyboard |
| `src/past.ts` | `statusIn(year, grave, now)`, `firstYear(graves)` |
| `src/timeline.ts` | `Timeline`: the slider and its play button |
| `src/crow.ts` | `Crow`: leaves when pressed, comes back |
| `src/weather.ts` | `weatherOn(day)`, and whether it is switched on |
| `src/detail.ts` | `Detail`: the chosen headstone, beside the yard or in a sheet |
| `src/box.ts` | `readBox(text)`, `Box`: the text, what the button says, pasting anywhere |
| `src/files.ts` | `takeFiles(take, refuse)`: drop, choose and paste a file |
| `src/motion.ts` | Every use of GSAP and Lenis |
| `src/theme.ts`, `public/theme.js` | Day and night, and the colours of the share image |
| `src/sound.ts` | `play(name)`: every sound, made with Web Audio |
| `src/switches.ts`, `src/memory.ts` | The switches and what the browser remembers |
| `src/sharing.ts` | Buttons that copy, share and download |
| `src/todo.ts` | `toMarkdown(...)` |
| `src/share.ts` | `drawShareImage(...)`, `drawStoneImage(...)` |
| `src/main.ts` | The two screens, history and page wiring |
| `scripts/check-records.ts` | Checks both lists against live data |
| `scripts/update-borrowed.ts` | Writes `src/borrowed.json` |
| `scripts/report-check.sh` | Keeps one issue about the weekly check |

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

Version 1.2:

- [x] 14. GitHub links and an address for each repository
- [x] 15. Weekly check of the replacement list
- [x] 16. Two screens: one box to start, the yard with one headstone on show
- [x] 17. Motion with GSAP and Lenis
- [x] 18. Whole-page tests with replaced services, browser checks, review

Version 1.3:

- [x] 19. Borrow the e18e list, checked, and only for packages in trouble
- [x] 20. Night
- [x] 21. Sound, off by default
- [x] 22. The zombie's hand

Version 1.4:

- [x] 23. Flowers and birds for a yard without burials
- [x] 24. An image for a single headstone
- [x] 25. The crow
- [x] 26. The years
- [x] 27. Snow and fog

Version 1.5:

- [x] 28. A first screen that fits laptops
- [x] 29. The box as one plaque that says what it holds

## Inputs most likely to bite

- A lockfile pasted instead of a `package.json`: say so.
- Exactly one unscoped package: the downloads API answers in a different shape.
- GitHub limit reached halfway: remaining stones say "not checked".
- OSV down: a quiet package must not be described as having no vulnerabilities.
- A deprecation message containing HTML: shown as plain text.
