<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/rawsner-cover.png">
    <img src="branding/rawsner-cover-light.png" alt="Rawsner" width="640">
  </picture>
</h1>

**Turn camera raw files into photos you can share.**

[Download](https://github.com/TomRossner/rawsner/releases/latest) · [Changelog](CHANGELOG.md)

</div>

Rawsner is a desktop app for Windows and macOS that converts, crops, rotates and resizes photos, one at a time or many at once.

## ✨ Features

- 📷 **Opens raw files:** built-in decoder, with nothing else to install
- 🔄 **Converts:** to JPEG, PNG or WebP, with adjustable quality
- ✂️ **Crops:** freely or to a fixed ratio, in landscape or portrait
- 📐 **Rotates and resizes:** with undo and redo
- 🗂️ **Exports in batches:** select photos, pick a folder, done
- 🛡️ **Keeps your files safe:** originals are never changed, and batch exports never overwrite a file
- 🔒 **Works on your computer:** photos are never uploaded, and only the update check goes online
- 🌗 **Follows your theme:** light or dark
- 🐦‍⬛ **Has a raven:** please don't poke it

## ⬇️ Install

Get the file for your computer from the [latest release](https://github.com/TomRossner/rawsner/releases/latest):

- 🪟 **Windows:** `Rawsner-…-win-x64.exe`
- 🍎 **Mac with Apple silicon:** `Rawsner-…-mac-arm64.dmg`
- 🍏 **Mac with Intel:** `Rawsner-…-mac-x64.dmg`

The app isn't signed with a paid certificate yet, so your system warns you the first time:

- 🪟 **Windows:** choose **More info**, then **Run anyway**
- 🍎 **macOS:** try to open it once, then go to **System Settings → Privacy & Security** and choose **Open Anyway**

To update, open **About → Check for updates** in the app.

## 🖼️ Formats

- 📥 **Opens:** ARW, CR2, DNG, NEF, ORF, RAF, RAW, RW2, JPEG, PNG and WebP
- 📤 **Saves:** JPEG, PNG and WebP
- 🧪 **Tested so far:** Sony ARW; if another raw file fails, please [open an issue](https://github.com/TomRossner/rawsner/issues)

## ⌨️ Shortcuts

On a Mac, use `⌘` instead of `Ctrl`.

- `Ctrl` + click: select several photos
- `Shift` + click: select a range
- `Ctrl` + `A`: select all
- `Ctrl` + `E`: export
- `Ctrl` + `Z`: undo
- `X`: flip the crop ratio

## 🛠️ Development

You need [Node.js](https://nodejs.org) 22 or newer.

- 📦 **Set up:** `npm install`, then `npm install --prefix client`
- ▶️ **Run with live reload:** `npm run dev`
- 🚀 **Run the built app:** `npm start`
- 💿 **Build an installer:** `npm run dist`, for the system you are on

See [INSTALLATION.md](INSTALLATION.md) for how releases are made and how raw files are decoded.

## 🧰 Built with

- ⚡ [Electron](https://www.electronjs.org), [React](https://react.dev), [Vite](https://vite.dev) and [Tailwind CSS](https://tailwindcss.com)
- 🎞️ [LibRaw](https://www.libraw.org), through [libraw-wasm](https://www.npmjs.com/package/@colorhythm/libraw-wasm), for raw files
- 🖌️ [Sharp](https://sharp.pixelplumbing.com) for everything else
