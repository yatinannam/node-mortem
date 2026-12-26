# Node Mortem

Paste a `package.json` and see which npm dependencies are dead, dying or just
quiet, why, and what to use instead.

**Live site: https://yatinannam.github.io/node-mortem/**

![Share image with four headstones: request and react-scripts are dead, faker is dying, once is a zombie](public/preview.png)

Free, no login, any public npm package. Every package shows as a small stone on a
plan of the yard. Those with something to say get a full headstone. Filter by status,
make an image to share, or copy the result as a to-do list for an issue.

## What the stones mean

| Status | Meaning |
| --- | --- |
| Dead | Reported as malware, taken down by npm, deprecated, retired by its maintainers, or archived on GitHub with no release for a year |
| Dying | No release for two years, and the latest version has known vulnerabilities |
| Zombie | No release for two years, no known vulnerabilities. Often simply finished |
| Alive | Everything else |
| Unmarked | Not on the public npm registry, or the lookup failed |

When a check could not run, the stone says so instead of guessing.

## Privacy

The pasted file stays in the browser. Package names, versions and the names of
their GitHub repositories are sent to [deps.dev](https://deps.dev), npm,
[OSV](https://osv.dev) and GitHub. The built page carries a security policy that
blocks requests to any other host. Archive answers are cached in the browser's
local storage. There is no tracking.

A private package name in the file is still sent to deps.dev and the npm registry
to see if it exists, so remove such names first if they are secret.

## Limits

- Only packages named in the file are checked, not their own dependencies.
- GitHub allows 60 lookups an hour per visitor.
- A `package.json` holds version ranges, so the page cannot know what is installed.

## Development

Needs Node 22.18 or newer.

```bash
npm install
npm run dev            # local site
npm test               # unit tests, no network
npm run typecheck
npm run build
npm run check:records  # checks the hand-written list against live data
```

Pushing to `main` tests, builds and deploys the site.

## Adding a replacement

Edit `src/records.ts`, then run `npm run check:records`. It fails when a suggested
package is missing, deprecated or without a release in two years. Marking a package
as retired needs a link to a statement by its maintainers.

## Documentation

- [Design](docs/design.md): goals, status rules, data flow
- [Research](docs/research.md): what was measured, rivals
- [Decisions](docs/decisions.md): what was decided and why
- [Plan](docs/plan.md): modules and tasks
- [Changelog](CHANGELOG.md)

## Licence

The code is under the [MIT License](LICENSE).

The fonts, IM Fell English and Alegreya Sans, are under the SIL Open Font License.
Their licences are in `public/licenses`.
