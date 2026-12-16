# Formatted Source

An add-on for [Betterbird](https://www.betterbird.eu) and [Thunderbird](https://www.thunderbird.net) (128 or newer) that shows the source of a message in a readable form. Everything stays in the order of the source - headers, boundaries, every part - but text parts are decoded (quoted-printable, base64, charset) and HTML is indented and highlighted.

[![License](https://img.shields.io/github/license/Team-MaRo/thunderbird-formatted-source)](LICENSE.txt)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.0-4baaaa)][code-of-conduct]

[![CI](https://github.com/Team-MaRo/thunderbird-formatted-source/actions/workflows/ci.yml/badge.svg)][gh-action]

## Usage

Open a message and choose **More > View Formatted Source**, right below View Source, or press Ctrl+Shift+U (Cmd+Shift+U on macOS).

- **Formatted**: text decoded, HTML indented
- **Decoded**: text decoded, otherwise exactly as sent
- **Raw**: the original source

Other parts, such as images, are folded except in Raw.

### External content

Images, backgrounds and style sheets from the internet are marked by colour, with a tooltip, and listed per host at the top:

- **blocked**: the mail client did not load it
- **blocked, not in the source**: a loaded file asked for it, such as a style sheet for its fonts (Betterbird only, since Thunderbird loads no external style sheets)
- **loaded**, or **not available**: allowed, but missing on the server
- **unknown**: not blocked, but no image from that host confirms that it was loaded, or the message is no longer open

It updates when you allow content and come back to the tab. Links are not external content, and neither are conditional comments, which only Outlook reads.

Click an address to see the image next to the source. Anything that was not loaded asks first, since loading it tells the sender's server that you opened the message. Apart from that, the add-on makes no network requests, and its content security policy refuses `fetch` and similar functions. Betterbird itself asks GitHub about once a day whether there is a new version.

### Permissions

- **Read messages**, for the source.
- **Modify displayed messages**: the only way to look at the images in an open message. Nothing is changed.
- **Unrestricted access**: the More menu and the list of blocked hosts are out of reach for the add-on interface, so `public/api/` extends the program itself.

## Install

Download `formatted-source.xpi` from the [latest release][gh-release]. Then, in Betterbird: Add-ons and Themes > cog wheel > Install Add-on From File. From 0.1.1 on it updates itself; an older version has to be replaced by hand once.

It is not on addons.thunderbird.net, which accepts no new add-ons that extend the program itself.

## Development

### Prerequisites

* [Git](https://git-scm.com/)
* [Node.js 24+](https://nodejs.org/)
* [pnpm](https://pnpm.io/), in the version pinned by `packageManager` in `package.json`
* [Betterbird](https://www.betterbird.eu), only for `pnpm test:betterbird`

### Setup

```shell
git clone git@github.com:Team-MaRo/thunderbird-formatted-source.git
cd thunderbird-formatted-source
pnpm install
pnpm dev
```

`pnpm dev` opens the viewer with a sample message in a normal browser. Add `?lang=de` to the address for German.

### Common commands

* `pnpm dev` - Vite dev server with hot reload
* `pnpm run package` - builds the add-on and packs it as `formatted-source.xpi`
* `pnpm test` / `pnpm test:watch` - unit and interface tests
* `pnpm test:betterbird` - packs the add-on and tests it in a hidden Betterbird
* `pnpm lint` / `pnpm lint:fix` - ESLint
* `pnpm typecheck` - TypeScript

`test:betterbird` looks for Betterbird in `/Applications`; set `BETTERBIRD` to the executable elsewhere, or to one of Thunderbird or another version. It uses a profile of its own, so yours is not touched and Betterbird may keep running. GitHub runs the same tests on Linux.

How the code is organised is in [AGENTS.md](AGENTS.md).

## Built with

* [React](https://react.dev/)
* [CodeMirror](https://codemirror.net/), the source view
* [js-beautify](https://github.com/beautifier/js-beautify), the indentation
* [shadcn/ui](https://ui.shadcn.com/) + [Tailwind CSS](https://tailwindcss.com/)
* [react-i18next](https://react.i18next.com/) (EN, DE)
* [Vite](https://vite.dev/) + [Vitest](https://vitest.dev/)
* [web-ext](https://github.com/mozilla/web-ext), which packs the add-on

## Contributing

Please read [CONTRIBUTING.md][contributing] for details on our code of conduct and the process for submitting pull requests.

This project uses [Conventional Commits](https://www.conventionalcommits.org/) for automated releases and changelog generation.

## Versioning

We use [SemVer](http://semver.org/) for versioning. For available versions, see the [tags on this repository][gh-tags].

## Authors

### Special thanks for all the people who had helped this project so far

- **Manuele** - [D3strukt0r](https://github.com/D3strukt0r)

See also the full list of [contributors][gh-contributors] who participated in this project.

### I would like to join this list. How can I help the project?

We're currently looking for contributions for the following:

- [ ] Bug fixes
- [ ] Translations
- [ ] etc...

For more information, please refer to our [CONTRIBUTING.md][contributing] guide.

## License

This project is licensed under the MIT License - see the [LICENSE.txt](LICENSE.txt) file for details.

## Acknowledgments

The components in [`src/components/ui`](src/components/ui) are from [shadcn/ui](https://ui.shadcn.com/), under its [MIT License](src/components/ui/LICENSE.md). The packed add-on contains further libraries; `licenses.md` in it lists them with their licenses.

[gh-action]: https://github.com/Team-MaRo/thunderbird-formatted-source/actions
[gh-release]: https://github.com/Team-MaRo/thunderbird-formatted-source/releases/latest
[gh-tags]: https://github.com/Team-MaRo/thunderbird-formatted-source/tags
[gh-contributors]: https://github.com/Team-MaRo/thunderbird-formatted-source/contributors
[contributing]: https://github.com/Team-MaRo/.github/blob/master/CONTRIBUTING.md
[code-of-conduct]: https://github.com/Team-MaRo/.github/blob/master/CODE_OF_CONDUCT.md
