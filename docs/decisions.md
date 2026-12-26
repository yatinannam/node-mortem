# Decisions

Newest last. Each entry says what was decided and why.

1. **deps.dev is the main source, not the npm registry.** Full npm documents
   reach 39 MB. See [research](research.md).
2. **Archived status is checked only after a year without a release.** It saves
   the 60 requests per hour, and it avoids calling an active package dead because
   its metadata still points at an old archived repository.
3. **Dying looks at the latest version.** Problems in an older allowed version
   are shown as a separate upgrade note.
4. **The hand-written list can mark a package as retired,** but only with a link
   to a statement by its maintainers.
5. **Unknown is its own state.** A failed lookup never counts as alive or dead.
6. **Unknown names go to deps.dev and the npm registry only.** They may be
   private, so they are not sent on to OSV, GitHub or the downloads API.
7. **No UI framework.** The page has one form and one list.
8. **Fonts are self-hosted.** A font service would see every visitor.
9. **Third-party text is only ever inserted as text.** Deprecation messages are
   written by strangers.
10. **A repository GitHub cannot find is mentioned, but changes nothing.** It may be
    deleted, renamed without a redirect, or private. `faker` is an example.
11. **The share image shows one of each troubled status first.** Four dead stones
    in a row say less than a mix. Unmarked names never appear, because they may
    be private.
12. **"Released within the last two years", not "still releasing".** The first is
    what the data shows.
13. **Commits use a GitHub noreply address,** because the repository is public.
14. **Prereleases count as releases.** They show that someone is still working on
    the package, as with the nightly builds of `ms`.
