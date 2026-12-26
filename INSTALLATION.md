# Building and releasing Rawsner

To install the app, see the [README](README.md).

## Build an installer

`npm run dist` builds one for the system it runs on, in `release/`:

- **Windows:** an `.exe` installer
- **macOS:** a `.dmg` disk image. It can only be built on a Mac.

## Release a new version

1. Add the version and its changes to the top of `CHANGELOG.md`, in the style described there. They become the release notes and show in the app.
2. Run `npm version 1.1.0 --no-git-tag-version` with the new number, and commit.
3. Tag the commit with the same number and push it: `git tag v1.1.0`, then `git push origin HEAD v1.1.0`.
4. GitHub Actions builds the Windows and Mac installers and attaches them to a **draft** release.
5. Check the draft on GitHub and publish it. Installed apps find it from then on.

Keep every attached file: the Windows update check needs `latest.yml` and the `.blockmap`.

## Raw files

LibRaw decodes raw files and ships with the app. If it cannot read a file, such as a DNG with an uncommon compression, the app tries [ImageMagick](https://imagemagick.org) when it is installed and on the `PATH`.
