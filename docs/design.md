# Design

Status: approved on 2026-12-26. Extended for version 1.1 the same day after three
audits (accessibility, code, design).

## Intent

Paste a `package.json` and see which npm dependencies are dead, dying, quiet or
healthy, why, and what to use instead. Free, no login, any public npm package.

## Goals

- One tombstone per package: status, cause of death, last release, weekly
  downloads, replacement.
- Filter by status.
- A share image made in the browser.
- Every claim on a stone can be traced to a public source.

## Non-goals for version 1

GitHub link input, dependency map, estimated time left, maintainer changes,
licence changes, Python packages, transitive dependencies.

## What would make this a failure

- Calling a small finished package dead.
- Saying "no known vulnerabilities" or "not archived" when the check did not run.
- Sending the pasted file anywhere.

## Constraints

- Zero cost. Static site on GitHub Pages. No server, login or API keys.
- Only package names, versions and public repository names leave the browser.
- No emojis anywhere in the project.

## Status rules

The first matching rule wins.

| Status | Rule |
| --- | --- |
| Dead | npm replaced the package with a security placeholder, or the latest version is reported as malware, or the latest version is deprecated on npm, or our hand-written list records that the maintainers retired it (with a source link), or there has been no release for a year and its GitHub repository is archived |
| Dying | No release for 2 years, and the latest version has known vulnerabilities |
| Zombie | No release for 2 years, and no known vulnerabilities found |
| Alive | Everything else |
| Unmarked | Not on the public npm registry, or the lookup failed |

"No release" counts every published version, including prereleases.

Wording: a zombie stone says the package is quiet and "may simply be finished".
If the vulnerability check failed, the stone says so and makes no claim.
Replacements read "Use instead" on dead and dying stones, and "Consider" on others.

Malware is recognised by advisories whose id starts with `MAL-`, placeholders by
versions such as `0.0.1-security`. Both come before every other stone. Anyone could
publish such a version, so the stone says "looks like the placeholder" and still
states a malware report when there is one.

If only the lowest version the range allows is reported as malware, the status stays
that of the latest version, but the stone comes first and says so before anything else.

## Vulnerabilities

Status uses the latest version only, because that is what the maintainers still
offer. The lowest version allowed by the pasted range is checked separately. If
it has vulnerabilities that the latest version does not, the stone suggests
raising the range, or going back if the latest version is the lower one. A `package.json` holds ranges, not installed versions, so the
page never claims to know what is installed.

## Data flow

1. Parse the paste. Skip `file:`, `link:`, `workspace:`, git and URL entries.
2. deps.dev: release dates and deprecation for each name.
3. Names deps.dev does not know: ask the npm registry whether they exist. They
   are not sent to any other service.
4. In parallel for known names: npm downloads, OSV vulnerabilities, and (for
   packages with no release in a year) the repository link from deps.dev.
5. GitHub: archived status for those repositories, oldest release first. Deprecated
   packages are skipped, because their status is already settled. Answers
   are cached in the browser. When the hourly limit runs out, the remaining
   stones say "archive status not checked".

The whole examination ends after 60 seconds, whatever is still missing. If the
first eight lookups all fail, it stops at once and says so.

A content security policy in the built page restricts network calls to the five
API hosts, so the privacy promise is enforced by the browser.

## Approaches considered

1. **deps.dev first (chosen).** Small responses with dates and deprecation.
   Depends on one more third party than npm alone.
2. **npm registry full documents.** The official source, but one document can be
   39 MB uncompressed (`vite`). Too heavy for a phone or a 50 package file.
3. **Prebuilt dataset refreshed by a scheduled job.** Fast, but covers only the
   packages we choose, which is the limit rivals already have.

## Look

An old burial ground engraving: blue-black iron gall ink on lichen-grey paper.
Stones stand in rows on a shared ground line. Status is shown by the shape of the
stone, its ornament and a written label, never by colour alone.

- Paper `#DDE2DA`, stone `#EFF1EC`, ink `#1D2833`, faded ink `#4C5963`,
  madder `#7A2B3B`, moss `#3F5C3B`.
- IM Fell English for names and headings. Alegreya Sans for facts and controls.
  Both are self-hosted, so no font service sees visitors.
- One motion: the plan fills when the last check ends. It is off when the visitor
  asks for reduced motion.

## The page

1. **The blank stone.** The form. On wide screens three small engraved stones beside
   it link to the rules.
2. **The plan.** One small plot per package in alphabetical order. A plot turns solid
   when its history is read. When every check has ended the stones rise: the living
   first, the dead last after a short pause. No verdict shows before that. The plan
   stays as an index: choosing a stone goes to the full one. It is one tab stop, and
   arrow keys move inside it.
3. **Stones.** Only packages with something to say get a full stone. What to do comes
   before the facts.
4. **Footstones.** Alive packages with nothing to report get a low marker with a name
   and the last release.

The results can leave the page as an image, or as a Markdown to-do list for an issue.
The image shows every package as an unnamed shape and names four.
