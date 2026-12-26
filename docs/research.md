# Research

Measured on 2026-12-26 from a script sending a browser `Origin` header.

## APIs

| API | Used for | Browser access | Notes |
| --- | --- | --- | --- |
| `api.deps.dev/v3/systems/npm/packages/{pkg}` | Release dates, deprecation and reason | `access-control-allow-origin: *` | 1.7 KB compressed for `request`. Largest of 72 packages: `next`, 725 KB raw. Latest version matched npm for all 4 packages compared |
| `api.deps.dev/v3/.../versions/{version}` | Repository link | `*` | 451 bytes compressed for `request` |
| `registry.npmjs.org/{pkg}/latest` | Does this name exist | `*` | 2 KB compressed |
| `registry.npmjs.org/{pkg}` | Not used | `*` | `request` 307 KB raw, `next` 32 MB, `vite` 39 MB |
| `api.npmjs.org/downloads/point/last-week/{pkgs}` | Weekly downloads | `*` | Several unscoped names per call. Scoped names in a bulk call return 400, so they go one at a time |
| `api.osv.dev/v1/querybatch` | Known vulnerabilities | Echoes the origin | Returns advisory ids only, which is all we need |
| `api.github.com/repos/{owner}/{repo}` | Archived status | `*` | 60 requests per hour per address without a login |

deps.dev does not report archived status directly. Its OpenSSF Scorecard text
says "project is archived" for some repositories, but the data can be months old
and many repositories have no scorecard, so it is not used.

GitHub search can check several repositories in one call, but it allows only 10
calls a minute and our second probe was refused, so it is not used either.

## Trying the proposed rules on real packages

72 well known packages, using release dates, npm deprecation and OSV only:

| Status | Count | Examples |
| --- | --- | --- |
| Dead | 11 | `request`, `left-pad`, `node-sass`, `tslint` |
| Dying | 1 | `faker` |
| Zombie | 23 | `ms`, `once`, `enzyme`, `recompose` |
| Alive | 37 | `react`, `express`, `create-react-app` |

The live site gives 14 dead, 1 dying, 20 zombies and 37 alive for the same 72.
`recompose` is archived, `create-react-app` and `react-scripts` are recorded as
retired, and `ms` counts as alive. This first run used the date of the latest
version, while the site counts every published version, and `ms` had nightly
builds in August 2025.

What this changed:

- Zombie mixes finished packages (`ms`, `once`) with abandoned ones (`enzyme`,
  `recompose`). The data cannot separate them, so the wording has to stay neutral.
- `create-react-app` counted as alive, although the React team deprecated it in
  February 2025. npm carries no flag for it. The hand-written list therefore also
  records packages retired by their maintainers, each with a source.
- Vulnerabilities in an old version say little about the package. `lodash`
  4.17.15 has 5 known vulnerabilities and the latest version has none.

## Rivals

- [Stack Graveyard](https://www.producthunt.com/products/stack-graveyard):
  tracks 155 npm packages with risk scores, Pro at $10 a month.
- [Package.json Health Checker](https://jsonviewer.tools/package-json-health-checker):
  free, paste a `package.json`, get a health score.

Neither page mentions a cause of death per package or a share image.

## Replacement data

[module-replacements](https://github.com/es-tooling/module-replacements) (MIT) is
a community dataset. Its preferred list has 486 entries and focuses on lighter
packages. It lacks `node-sass`, `tslint` and `enzyme`, which matter here. Version
1 uses a hand-written list. Merging that dataset is an option for later.

## Audit of version 1.0

Three reviews on 2026-12-26: accessibility, code and design. A fourth looked at the
changes themselves and found eleven more problems, all fixed before release.

**Verdicts.** `ethers-provider2`, `flatmap-stream`, `crossenv` and `kik` are held by npm
with versions such as `0.0.1-security`. deps.dev reports none of them as deprecated,
so version 1.0 called them alive or zombies. OSV lists malware under ids that start
with `MAL-`.

**npm limits.** One lookup per scoped package: with 43 `@types` names, two at a time,
the first refusal (429) came at request 42. Twelve seconds later, one at a time, 14 of
42 worked. Waiting longer between tries did not help. Registry search returns weekly
downloads for one exact name, but its `scope:` filter returned unrelated packages.

**Time.** 300 packages without a connection took 46 seconds and 900 requests. Now it
takes about 3 seconds.

**Accessibility.** axe-core found nothing in eight states. Reading and trying the page
by hand found eleven problems that axe cannot see, such as a heading scrolled out of
view after the check and focus lost when the button was disabled. After the changes
axe finds nothing in five states, including a 320 pixel phone and the share dialog.

**Tests.** 13 of 14 deliberate mistakes in the code went unnoticed by the first test
suite. The current suite notices 28 of 28. Two more mistakes changed nothing, which showed
that the code they touched was not needed, so it was removed.

**Not tested:** real screen readers, Safari, Firefox, real touch devices.

## Review of version 1.2

An independent review on 2026-12-26 used the page on four window sizes and tried to break
it. It confirmed fifteen problems before release. All are fixed. Twelve have automated
tests or a scripted browser check. The most serious ones:

- A wrong file dropped on a finished result threw the result away.
- A slow answer from GitHub could not be replaced or cancelled, and could later push aside
  a result that was on show.
- The mouse wheel did nothing over a stone taller than the window.
- A quick refusal by a proxy left an empty yard that said "Examining".
- Links to folders with a space or `%` in the name did not open again.

**Page height.** The example with 12 packages went from about 8,700 to 1,000 pixels on a
phone 390 pixels wide, and fits one desktop window of 1440 by 900. With 75 packages the
page is about 2,300 pixels tall at 1280 pixels wide.

**Weight.** GSAP and Lenis bring the script to about 52 kB compressed.

**Tests.** The suite notices all of the deliberate mistakes tried on the new code.

**Not tested:** real screen readers, Safari, Firefox, real touch devices, a file dragged
from the operating system (the checks used simulated drops).

## The e18e list, for version 1.3

`module-replacements` 3.5.0 (MIT), read on 2026-12-26, names 1,031 packages. 31 were already in the
hand-written list. After dropping stale suggestions 1,014 remain, 24 of them with only a guide
for a package that has hand-written advice. Together both lists cover 1,080 packages.

- 18 suggestions were left out: 16 packages without a release in two years, and two names that
  are not on npm.
- In a sample of twelve small packages, ten gained advice. The other two are alive.
- The list weighs 25 kB compressed and loads beside the page.

**Sound.** Nobody has judged the sounds by ear yet. They were measured: none clips, all end by
themselves, and the first versions of the wind and the earth were too quiet and were raised.

**Tests.** 20 of 20 deliberate mistakes in the new code were noticed.

## Review of version 1.4

Checked on 2026-12-26 in Chromium, with real data and with replaced services.

- **The years.** The example app went from one living package in 2010 to five dead, one dying,
  two zombies and four alive today. With 75 packages the slowest step of the slider took
  51 ms.
- **Snow.** It needed less than 2 percent of one processor core on the test computer.
- **Found and fixed before release:** a line of the obituary was cut in the middle, because a
  space at its end counted as text. The labels of the three small stones faded in the fog. The
  crow lost its head on phones. Flowers covered the writing on the share image.
- **Found on the live site, fixed in 1.4.1:** after GitHub's hourly limit the archive checks do
  not run, and `expressjs/express` still got flowers.
- **A false alarm.** In high contrast mode axe-core reports the button "Share image" as
  unreadable. It did so in 1.3 as well. The painted button is black on white.
- **Sound.** The caw was measured, not heard: it does not clip and is about as loud as the owl.

**Tests.** 307 tests. 37 deliberate mistakes were tried on the new code. The tests missed eight of
them at first and now notice all. The first run gave wrong answers, because the computer was
too busy and tests failed for that reason alone. Since then a run only counts when the
unchanged code passes in it.

**Not tested:** Safari, Firefox, real phones, real screen readers.

## Review of version 1.5

Checked on 2026-12-26 in Chromium without a window.

**The cause.** At 100 percent zoom the first screen needed 842 to 900 pixels of height. A
maximised browser on a laptop with a display scaling of 125 percent offers about 770. The
earlier checks had only used windows 900 pixels tall.

| Window | Height needed before | Now | Crow in view before | Now |
| --- | --- | --- | --- | --- |
| 1478 x 770 | 842 | fits | no | yes |
| 1536 x 730 | 842 | fits | no | yes |
| 1366 x 650 | 842 | fits | no | yes |
| 1024 x 700 | 868 | fits | no | yes |
| 900 x 770 | 919 | fits | yes | yes |
| 1280 x 600 | 842 | 628 | no | yes |
| 1440 x 900 and larger | fits | fits | yes | yes |

The yard with the 12 packages of the example fits 1478 by 770 as well. An error message makes
the first screen up to 40 pixels taller.

**Accessibility.** axe-core reports nothing for the empty box, a pasted file, a wrong text and
the yard, by day and by night.

**Tests.** 325 tests. 15 deliberate mistakes were tried on the new code. The tests missed three at
first (a copied file pasted outside the box, and an old message after "Clear") and now notice
all. The height of the first screen has no automatic test, because the test environment does
not lay out pages. It was measured in a browser.

**Not tested:** Safari, Firefox, real phones, real screen readers, and a file pasted from a real
file manager. The checks used simulated pastes.
