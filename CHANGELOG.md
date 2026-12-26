# Changelog

## 1.5.1 (2026-12-26)

Added

- The footer says who made the page.

## 1.5.0 (2026-12-26)

Added

- The button says what it is about to examine: "Examine 12 packages" or
  "Examine facebook/react".
- Paste anywhere on the first screen. The text goes into the box without a click into it.
- A file that was copied in the file manager can be pasted, too.
- "Clear" empties the box.

Changed

- The box is one plaque: text on top, "Choose a file" below it, and the button as its lower
  edge. It shows whole lines, and the first lines of a pasted file instead of the last.
- A message about a wrong text disappears as soon as the text changes.
- Selected text, the text cursor and the scroll bars have the colours of the page.

Fixed

- On laptops the first screen was taller than the window, and the crow sat above its upper
  edge. The page now follows the height of the window. From 650 pixels up everything is in
  view at once, from the crow to the footer.

## 1.4.1 (2026-12-26)

Fixed

- Flowers and "No burials today" appeared even when the archive or vulnerability checks had
  not run, for example after GitHub's hourly limit. An unchecked package may be dead, so such
  a yard now stays plain.

## 1.4.0 (2026-12-26)

Added

- Flowers and birds when nobody is dead or dying, in the yard and on the share image. The
  image then shows the best known of the living.
- "Share this stone": an image of a single headstone with a short obituary.
- A crow on the large stone. Press it and it flies off. It comes back.
- A slider for the years, and "Play the years": the yard as it was since the first package
  was published.
- Snow from December to February and fog around Halloween, each with a switch. Add
  `?season=snow` or `?season=fog` to the address to see them on any other day.

Changed

- "No burials today" now also stands on the image of a yard with a few zombies in it. It is
  not claimed when a lookup failed or when a range allows malware.
- On phones the large stone stands a little lower, so that the crow has room.


## 1.3.0 (2026-12-26)

Added

- Replacement advice for almost 1,000 more packages, from the `module-replacements` list of
  the e18e community. It appears only on dead, dying and zombie stones.
- "Without it": for small packages, how to do the same in your own code.
- "Guide": a page that explains the change, where e18e has one.
- Night. It follows the system until the visitor chooses. The share image has a night
  version too.
- Sound, off until asked for: a bell for the dead, stone, earth, wind, an owl and a bird.
- A hand at the foot of every zombie's stone.

Changed

- The weekly check covers the new list as well, 154 suggested packages and 348 pages.
- The ground takes the colours of the visitor in high contrast mode.

## 1.2.0 (2026-12-26)

Added

- GitHub links: paste `owner/name` or any link to a repository, folder or `package.json`.
  Each repository gets an address to share, such as `?repo=bower/bower`.
- Drop a file anywhere on the page, or choose one. It is examined at once.
- Two real repositories to try with one press.
- A weekly check of the replacement list. It opens an issue when advice has gone stale and
  closes it when the list is right again.

Changed

- Two screens instead of one long page. The small stones are the list, worst first, and the
  chosen headstone stands beside them, or in a sheet on phones.
- Previous and Next walk through the packages. Back and Forward work.
- The rules open in a dialog.
- New motion with GSAP, and smoother wheel scrolling with Lenis. Both are off for visitors
  who ask for reduced motion.
- The code is now under the MIT License.

## 1.1.1 (2026-12-26)

- A pasted version that is reported as malware is always named, first on the page and
  first on its stone. Before, the report was lost when OSV did not answer in full for
  the latest version.
- A version that only looks like an npm placeholder no longer hides a malware report.
- Long OSV answers are read to the end.

## 1.1.0 (2026-12-26)

Added

- A plan of the yard: every package as one small stone. It shows progress, then the
  verdicts, and leads to each full stone.
- Small markers for healthy packages, so the page is about what needs attention.
- "Copy as a to-do list": Markdown for an issue.
- Drop a `package.json` file on the page.
- The share image shows every package, and can go to the system share sheet.
- What to do now comes first on each stone, with the version to raise to.

Fixed

- Malware and packages npm took down were shown as alive or zombies. They are dead and
  come first.
- One failing GitHub lookup no longer stops the others.
- Weekly downloads of scoped packages no longer go missing in larger files.
- Yarn ranges such as `npm:^4.17.15` and patched packages are read correctly.
- Without a connection the page says so in seconds, not most of a minute.
- An incomplete OSV answer no longer counts as complete.
- Replacements for quiet or living packages say "Consider", not "Use instead".
- Focus, announcements, high contrast mode and scrolling for keyboard and screen
  reader users.

Changed

- The hand-written list has 90 packages. Three entries advised leaving packages that
  are still maintained.
- Tests and build run in a job without the right to publish.

## 1.0.0 (2026-12-26)

- Paste a `package.json` and get a headstone per npm package: status, cause,
  last release, weekly downloads and replacement.
- Filter by status.
- Share image, made in the browser, to download or copy.
- Hand-written list of 93 packages with replacements, checked against live data.
