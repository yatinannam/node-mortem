# Design

Status: approved on 2026-12-26. Extended for version 1.1 the same day after three
audits (accessibility, code, design). Version 1.2 split the long page into two screens
and added GitHub links. Version 1.4 added the years, the weather and good news. Version 1.5
made the first screen fit laptops and rebuilt the box.

## Intent

Paste a `package.json` and see which npm dependencies are dead, dying, quiet or
healthy, why, and what to use instead. Free, no login, any public npm package.

## Goals

- One tombstone per package: status, cause of death, last release, weekly
  downloads, replacement.
- Filter by status.
- One obvious place to start: paste, drop, choose a file or give a GitHub link.
- No long page. The result is an index with one stone on show.
- A share image made in the browser.
- Every claim on a stone can be traced to a public source.

## Non-goals for version 1

Dependency map, estimated time left, maintainer changes,
licence changes, Python packages, transitive dependencies.

## What would make this a failure

- Calling a small finished package dead.
- Saying "no known vulnerabilities" or "not archived" when the check did not run.
- Sending the pasted file anywhere.

## Constraints

- Zero cost. Static site on GitHub Pages. No server, login or API keys.
- Only package names, versions and public repository names leave the browser.
- A pasted or dropped file is never named in the address bar. Only a GitHub link is.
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
"Without it" explains how to do the same without any package.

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

## Looking back

The slider shows the yard at the end of any year since the first package was published. npm
does not say when a package was deprecated, and nobody records when a vulnerability became
known to users. So the past is seen from today:

| Today | In an earlier year |
| --- | --- |
| Dead | Dead from the year of its last release, the same year that is on its stone |
| Dying | Dying once its last release was two years old |
| Anything | A zombie in a pause of more than two years, alive otherwise |
| No dates known | Unmarked |

Before its first release a package has no stone, only its name. The line under the headline
says that this is hindsight. The last year on the slider is today, with today's verdicts.
The headstone, the to-do list and the share images always speak of today.

## A yard without burials

At least one package is alive and none is dead or dying. A failed lookup, a vulnerability or
archive check that did not run, or malware in the range spoils it, because then the page
cannot promise anything. Such a yard gets flowers
beside the living, a bird here and there, and an image that says "No burials today".

## Replacement advice

Two lists. `src/records.ts` is written by hand and always wins. `src/borrowed.json` is
written by `npm run update:borrowed` from the `module-replacements` package of the e18e
community, and is used only for dead, dying and zombie packages. That script checks every
suggestion and page first and leaves out what has gone stale. To take over a new version of
the list, update the package and run the script again, then read the difference before
committing it: the texts are written by others.

## Data flow

0. For a GitHub link: fetch `package.json` from `raw.githubusercontent.com`, which allows
   requests from any page and needs no key. The default branch, unless the link names
   another. A branch name with a slash cannot be told from a folder, so it is not supported.
1. Parse the file. Skip `file:`, `link:`, `workspace:`, git and URL entries.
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
API hosts and GitHub's file host, so the privacy promise is enforced by the browser.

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
- By night the ink is light and the stone dark: paper `#1B2632`, stone `#293643`, ink
  `#DBE2D8`, faded ink `#A3B1B3`, madder `#EC9A96`, moss `#A5C795`. Stars stand around the
  first stone. A test keeps text readable in both sets.
- IM Fell English for names and headings. Alegreya Sans for facts and controls.
  Both are self-hosted, so no font service sees visitors.
- Motion answers an action. The large stone sinks when an examination starts, the small
  stones rise when it ends, the chosen headstone rises, and the willow moves once when
  the page opens. Someone stepping through quickly sees each stone at once, without
  motion. Everything is off when the visitor asks for reduced motion.
- A hand comes up at the foot of a zombie's stone. The night spreads from its switch.
- Sound answers an action too, and only after the visitor has switched it on: earth when the
  stone sinks, one toll when there are dead, a bird when nobody is dead or dying, stone when
  a headstone is chosen, wind in the willow, an owl for the night, a caw when the crow leaves.
- Weather is the one thing that moves by itself, and it has a switch while it is in season.
  With reduced motion the snow only lies on the stones and the fog stands still. The switch
  is remembered for each kind, so whoever stops the snow still gets the fog.

## The page

**First screen: the blank stone.** One box for everything: paste a file, paste a link,
drop a file anywhere on the page, or choose one. While a file is dragged, the whole window
says what letting go will do. On wide screens three small engraved stones open the rules.

- The box is a plaque: the text, "Choose a file", and the button as its lower edge. Its
  corners are cut like those of an old brass plate where the browser can draw that.
- The button names what it will examine, so a wrong paste shows before anything is sent. The
  count comes from the text alone. Screen readers hear it as well.
- Text or a file pasted outside the box still lands in it, but not behind a dialog and not
  over a finished result.
- **Everything is in view at once** on windows from 650 pixels of height, from the crow to the
  footer. Text shrinks from 18 to 16 pixels with the height and never below. Then the
  spaces, the title and the stone give way. Lower windows and phones scroll, but the crow and
  the button are on show.

**Second screen: the yard.**

- While the checks run, one empty plot per package fills in, with a count. The plots have
  no names, because the order is only known at the end. No verdict shows before that.
- Then the stones rise, the worst first in the list. Choosing one shows its full headstone:
  beside the yard on wide windows, in a sheet from the bottom edge on narrow ones.
  Previous and Next walk through the packages that the filter shows.
- The yard is one tab stop, and arrow keys move inside it. On narrow windows they only
  move. Enter opens the sheet.
- The result can leave the page as a link (for repositories), as a Markdown to-do list for
  an issue, or as an image. The image shows every package as an unnamed shape and names
  four.
- A single headstone has an image of its own: the stone, the cause, the downloads and who
  survives it. Unmarked packages have none, because their names may be private.

Back returns to the first screen and Forward to the result. A result from a link has its
own address, `?repo=owner/name`, and examines the repository again when opened. Leaving
during an examination ends it, and a new file takes over at once. A wrong file changes
nothing: the message appears on the screen that is on show, and a finished result stays.

## The weekly check

Replacement advice goes stale. Every Monday a GitHub Action runs `npm run check:records`,
which covers both lists.
If it fails twice within a few minutes, it opens an issue with the list of problems, or
updates the one that is open. The next check that passes closes it. The job installs
nothing, because it holds the right to write issues.
