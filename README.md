# Node Mortem

**Every `package.json` is a small graveyard. Node Mortem reads you the headstones.**

Paste yours, drop the file, or give it a GitHub link. Find out which npm dependencies
are dead, dying or just very quiet, what killed them, and who should take over.

### [Visit the graveyard](https://yatinannam.github.io/node-mortem/)

<a href="https://yatinannam.github.io/node-mortem/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/preview-night.png">
    <img src="public/preview.png" alt="Share image titled Here lie my dependencies. Four headstones: request and react-scripts are dead, faker is dying, once is a zombie">
  </picture>
</a>

Free. No login. No séance required.

## Who is buried here

| | Status | Epitaph |
| :-: | --- | --- |
| <img src="docs/stones/dead.svg" width="136" alt="Round headstone with a winged skull"> | **Dead** | Deprecated, retired by its maintainers, archived with no release for a year, taken down by npm, or reported as malware. Send flowers, then send a pull request. |
| <img src="docs/stones/dying.svg" width="136" alt="Cracked, leaning headstone with an hourglass"> | **Dying** | No release for two years, and the latest version has known vulnerabilities. So far, nobody has come to fix them. |
| <img src="docs/stones/zombie.svg" width="136" alt="Headstone with a burnt-out candle"> | **Zombie** | No release for two years, no known vulnerabilities. It still walks. It may simply be finished, so look before you reach for the shovel. |
| <img src="docs/stones/alive.svg" width="136" alt="Low stone with a green branch"> | **Alive** | Everything else. Go hug a maintainer. |
| <img src="docs/stones/unmarked.svg" width="136" alt="Dashed outline of a mound"> | **Unmarked** | Not on the public npm registry, or the lookup failed. We do not dig where we cannot see. |

The dead do not always lie still. In December 2026, `request` was still downloaded
12.4 million times a week, almost seven years after its last release. And `once`,
untouched for ten years, had 241.5 million weekly downloads and no known vulnerabilities.
That is why a zombie is not a corpse.

## What you get

- **The whole yard at a glance.** One small stone per package, the worst first. They rise when
  the last check is in. Pick one to read its headstone.
- **A cause of death,** with sources, the last release and weekly downloads.
- **A successor.** 90 well-known packages have one chosen by hand. Almost 1,000 more come from
  the [e18e](https://e18e.dev) community, and small packages come with the line of code that
  replaces them.
- **A to-do list** in Markdown, ready to paste into an issue.
- **A link for any public repository,** such as
  [`?repo=bower/bower`](https://yatinannam.github.io/node-mortem/?repo=bower/bower).
- **A share image,** for when the team needs to see it to believe it. One for the whole yard,
  or an obituary for a single stone.
- **Flowers and birds** when nobody is dead or dying. Good news deserves a picture too.
- **The years.** Drag the slider, or press play, and watch your dependencies go one by one.
- **Night,** with stars. It follows your system until you choose.
- **Sound,** if you ask for it. The bell tolls for the dead. Zombies wave.
- **Weather.** Snow in winter and fog at Halloween. Too impatient for October? Here is
  [the fog](https://yatinannam.github.io/node-mortem/?season=fog).
- **A crow.** Do not press the crow.

When a check could not run, the stone says so. The coroner does not guess.

## Your secrets stay above ground

The pasted file never leaves your browser. Only package names, versions and the names
of their GitHub repositories are sent, to [deps.dev](https://deps.dev), npm,
[OSV](https://osv.dev) and GitHub. The page carries a security policy that blocks
requests to any other host. Archive answers are cached in your browser. There is no
tracking. The page remembers your switches, in your browser only: night, sound, snow and fog.
Only a GitHub link shows up in the address bar, never a file.

One warning: a private package name in the file is still sent to deps.dev and the npm
registry to see if it exists. If the name itself is a secret, remove it first.

## Where the lantern does not reach

- Only packages named in the file are checked, not their own dependencies.
- GitHub allows 60 lookups an hour per visitor. Large files can run out.
- A `package.json` holds version ranges, so the page cannot know what is installed.
- npm does not record when a package was deprecated. In earlier years, the dead count from
  the year of their last release.

## For gravediggers

You need Node 22.18 or newer.

```bash
npm install
npm run dev            # local site
npm test               # unit tests, no network
npm run typecheck
npm run build
npm run check:records  # checks all replacement advice against live data
npm run update:borrowed  # writes the borrowed list again, without what has gone stale
```

Pushing to `main` tests, builds and deploys the site.

**Know a good successor?** Add it to `src/records.ts` and run `npm run check:records`.
It fails when a suggestion is missing, deprecated or without a release in two years,
because replacing one corpse with another helps nobody. The same check runs every Monday
and opens an issue when a successor has died. Marking a package as retired
needs a link to a statement by its maintainers.

## The parish records

- [Design](docs/design.md): goals, status rules, data flow
- [Research](docs/research.md): what was measured, rivals
- [Decisions](docs/decisions.md): what was decided and why
- [Plan](docs/plan.md): modules and tasks
- [Changelog](CHANGELOG.md): what rose, and when

## Last will

The code is under the [MIT License](LICENSE). Take it, change it, haunt people with it.

The page also contains [GSAP](https://gsap.com), which is free to use under its own
[standard licence](https://gsap.com/standard-license) but is not open source, and
[Lenis](https://github.com/darkroomengineering/lenis) (MIT). Most of the replacement advice
comes from [module-replacements](https://github.com/es-tooling/module-replacements) (MIT), the
work of the e18e community.

The fonts, IM Fell English and Alegreya Sans, are under the SIL Open Font License.
All of these licences are in `public/licenses`.
