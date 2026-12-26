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
15. **Malware and security placeholders are dead.** Version 1.0 called
    `flatmap-stream` and `kik` zombies, because npm does not mark them deprecated.
    That was the most harmful mistake the page could make.
16. **Only GitHub's refusals (403 and 429) end the archive checks.** Before, one
    broken repository stopped the rest and the stone blamed the hourly limit.
17. **Downloads of scoped packages fall back to npm search.** The downloads API takes
    scoped names one at a time and refuses after about 40. Search counts separately.
    If both refuse, the stone says "Not available".
18. **Verdicts appear together, not one by one.** A package can look fine until the
    last check, so showing early verdicts would mean taking some back.
19. **Healthy packages get small markers.** With 74 packages, half of the page was
    stones that said nothing was wrong.
20. **The to-do list writes names as code and leaves out deprecation messages.**
    In an issue, `@scope` could notify a stranger, and the messages are written by
    strangers.
21. **A dropped file is read into the box but not submitted,** so a private name can
    still be removed first. (Replaced by 27.)
22. **Considered and left out:** examining on paste, dark mode, fog, sound, hover
    tilt, a health score. Each adds noise or makes a claim the data does not support.
    (Dark mode and sound came later, at the wish of the owner: see 38 and 39.)
23. **Tests run in a job that cannot publish.** Only the deploy job holds the rights
    for GitHub Pages.
24. **A malware report is never dropped.** It counts even when the rest of the answer is
    missing, and it is stated next to anything that looks like an npm placeholder. npm
    staff publish placeholders from their own accounts, so the publisher proves nothing.
25. **Nobody is sent to an unchecked version.** "Raise to" needs a full answer from OSV
    about the latest version.
26. **Two screens instead of one long page.** Twelve packages made a page 8,700 pixels
    tall on a phone, and 74 made one of 8,500 on a desktop. Smooth scrolling would not have
    helped. Now the list is short and one headstone is on show at a time. The small markers
    for healthy packages (19) are gone, because nothing has to be scrolled past any more.
27. **Dropping or choosing a file examines it at once.** The text next to it says so, the
    window repeats it during the drag, and the note on privacy is on the same screen. An
    extra press of a button after a drop looked like a page that had not reacted.
28. **GitHub links read the raw file, not the API.** The API allows 60 calls an hour, and
    the archive checks need them.
29. **Only repositories get an address.** Putting a pasted file in the address bar would
    send it to browser history and to everyone the link is shared with.
30. **GSAP for motion, Lenis for wheel scrolling.** Asked for by the owner. Together they
    add about 40 kB of compressed script. Both work under the strict security policy. GSAP
    is free but not open source, so the README says so.
31. **Only the stones in view rise.** With 75 packages the visible rows stayed empty while
    stones far below came up.
32. **The weekly check keeps one issue** and closes it itself. A new issue every week would
    be ignored.
33. **The headstone stands next to the headline, not below it.** On a laptop 640 pixels
    tall, the advice was under the fold for every dead package of the example.
34. **The page never changes its width.** Scroll bars that came and went with the height of
    a stone moved every button by 16 pixels.
35. **Borrowed advice only for packages in trouble.** The e18e list has another goal: fewer
    and smaller dependencies. It suggests leaving `express` and `axios`, which are healthy.
    This page only speaks up when something is wrong.
36. **The hand-written list wins.** Where both know a package, only e18e's guide is added.
37. **Nobody is sent to a package this page would call a zombie.** The script that writes the
    borrowed list drops suggestions that are deprecated or without a release in two years. That
    removed good packages such as `picocolors` and `dequal`, which may simply be finished, but
    an exception would contradict the stones. Features of Bun and Deno only are left out too.
38. **Night is the same engraving with light ink on dark stone,** not a second design. The
    colours are pairs in one place of the style sheet. A small script sets the theme before
    the first paint. It is a file of its own, because the security policy forbids scripts
    inside the page.
39. **Sound is off until asked for.** A page that starts making noise in an office gets
    closed. The sounds are made by the browser, so nothing is downloaded and no recording
    needs a licence. A sound the browser held back is dropped, not played late.
40. **The borrowed list loads beside the page, not before it.** It is 25 kB compressed. If it
    fails to load, the page says that part of the advice is missing.
41. **The past is seen with today's knowledge.** The dates of deprecations and archived
    repositories are not public. Guessing them would put false dates on real packages. The
    year of the last release is a fact, it is already on the stone, and the page says how it
    counts.
42. **Good news needs all checks.** Flowers appear only when every lookup, vulnerability check
    and archive check has run. "No burials today" next to a package that was not checked would
    be a guess. So a visitor who has used up GitHub's hourly limit sees no flowers.
43. **The share image without burials shows the living,** the best known first. Four zombies
    under that title looked like a joke at the wrong place.
44. **No image for unmarked stones.** The image with four stones already leaves those names
    out. A button that puts one on a picture would undo that.
45. **Weather can be switched off.** It moves for longer than five seconds without being
    asked, so the accessibility guidelines (WCAG 2.2.2) require a way to stop it.
46. **The northern calendar.** Snow in December is wrong in the southern half of the world.
    The page would have to ask where the visitor is, which it does not do. The switch helps
    there, too.
47. **`?season=` in the address.** Otherwise nobody could look at the fog before October,
    including the people who work on it.
48. **The crow is a button.** It can be reached with the keyboard, keeps the focus while the
    bird is away, and says what happened. It comes after the form, so it is never in the way.
49. **No Aceternity UI.** It was considered for this version. Its components need React and
    Tailwind, and this page has neither. Bringing both in for a few effects means
    rewriting the page, and the style of the library is not that of an engraving.
50. **No ready-made upload component.** FilePond and Uppy were considered. Both are made for
    sending files to a server, and this page never sends the file. FilePond takes pasted
    files, but the box also needs pasted text and links. The upload field of Aceternity UI
    needs React. What makes such components pleasant is little code: one surface, a real
    button for the file, and an answer to what was put in.
51. **A paste does not start the examination.** A dropped or copied file does, because it can
    only mean one thing. Pasted text may be the wrong clipboard, and package names would
    already be on their way to four services. The button shows the count first.
52. **The size of the page follows the height of the window.** Laptops are wide and low, and
    display scaling makes them lower still. Rules for the width alone cannot see that.
53. **Cut corners only where the browser offers `corner-shape`.** Elsewhere the box has square
    ones. A drawn copy of the effect would have to follow every size of the box.
