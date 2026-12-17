# AGENTS.md

Guidance for AI coding agents working in this repository. What the add-on does and the commands are in [README.md](README.md).

## Structure

- `public/` is copied into the add-on as it is. `manifest.json` names `background.js`, which Vite builds from `src/background.ts`.
- `public/api/` is an experiment: it runs inside the program, which loads it itself, so it stays plain JavaScript and cannot import anything. It adds the menu entry and reads the blocked hosts by the IDs of Betterbird's own elements. If the entry is missing after an update, look there first.
- `src/source/` has no interface: `parse.ts` splits the raw message, `document.ts` puts the shown text together, `language.ts` highlights the HTML parts of it, `external.ts` finds addresses in their syntax tree.
- `src/viewer/` is the interface. The source is one read-only CodeMirror document; React only tells it what to mark and where to scroll.
- `src/components/ui/` comes from shadcn (`pnpm shadcn add <name>`) and stays as delivered, unlinted: adjust a component with classes where it is used.
- `src/platform/` is the only place that uses `browser.*`. `sample.ts` takes its place in `pnpm dev`, and in the tests.

## Rules

- Joining the `raw` of every segment must give back the message. `parse.test.ts` checks it, for broken messages too.
- `connect-src 'none'` in the manifest keeps a tampered package from sending mail away with `fetch`. Don't loosen it.
- Nothing that was not loaded may be requested without a click on "Load image". Tests check it, also against a server in `test/betterbird/`.
- Texts are in `src/locales/*.yml`. `public/_locales/` holds only what the program reads itself: name, description and the menu entry. German is in Swiss spelling (ss, not ß).
- A function that runs in the displayed message (`readImages`) can use nothing from its module.
- `src/types/browser.d.ts` lists the used part of the add-on interface, since the published types describe Manifest V2.
- TypeScript 6 and 7 are both installed: `tsc` is 7, typescript-eslint needs 6.
- The version rises only with a release, in `package.json` and `public/manifest.json`. release-please does that; never by hand.

## Branches and releases

- Work goes to `develop`, `master` gets the releases. A push to `master` opens or updates the release PR; merging it tags the version and attaches `formatted-source.xpi` and `updates.json` (`.github/workflows/release.yml`). Installed add-ons read the latter once a day and update themselves, so a merged release PR reaches everyone's mail program.
- A package whose code runs in the add-on belongs in `dependencies`, everything else in `devDependencies` (packages that only bring styles, too). Dependabot's updates of the latter merge themselves once the required checks have passed (the branch rules), those of the former wait for a person, since the add-on can read all mail. The shared auto-merge workflow recognizes the repository by its GitHub topic `thunderbird-addon`: without the topic, all of them merge themselves.
- The CI runs `pnpm test:betterbird` in both main versions Betterbird offers, and once a week on `master`, since a new Betterbird can break the released add-on. When the weekly run fails, look at the IDs in `public/api/implementation.js` first.
