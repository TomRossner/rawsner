# Changelog

<!-- Shown in the app's Changelog panel, and used by GitHub Actions as the release notes.
     Start each version with "## version - date", newest first, then add the sections it needs, such as:
       ### ✨ New
       ### 🔧 Improvements
       ### 🐛 Fixes
     Write each change as one "- " bullet on a single line. Open the main ones with a bold sentence,
     then say what it means for the person using the app. The download section is added automatically. -->

## 1.0.0 - 2026-12-26

The first release of Rawsner, a desktop app that turns camera raw files into photos you can share.

### 📷 Open and convert
- **Raw files open right away.** The raw decoder is built in, so there's nothing else to install. Rawsner opens ARW, CR2, DNG, NEF, ORF, RAF, RAW and RW2, plus JPEG, PNG and WebP.
- **Three formats to save in.** Export as JPEG, PNG or WebP, and choose the quality.
- **Your originals are never changed.** Every edit is applied to a copy when you export.

### ✂️ Crop, rotate and resize
- **Crop to any shape.** Drag freely, pick a ratio such as 3:2 or 16:9, or type your own. Press `X` to flip a ratio between landscape and portrait.
- **What you see is what you get.** Crops are cut from the original photo at full resolution, not from the preview.
- **Change your mind.** Undo and redo work for each photo.

### 🗂️ Many photos at once
- **Export a whole selection.** Select photos with `Ctrl` + click, choose a format and a folder, and Rawsner does the rest. Each photo keeps its own crop, rotation and size.
- **Nothing gets overwritten.** If a file with the same name is already in the folder, the new one gets a number, such as `photo (2).jpg`.
- **One bad file doesn't stop the rest.** At the end, Rawsner tells you which photos failed and why.

### ✨ Nice to have
- **Updates from inside the app.** Open **About** and choose **Check for updates** to see the download's progress, then install it when it's ready.
- **At home on your computer.** Rawsner follows your light or dark theme and shows the right shortcut keys on Windows and macOS.
- **Private.** Your photos stay on your computer. Only the update check goes online.
- **There's a raven.** Try not to annoy it.

### ⚠️ Good to know
- Raw files have only been tested with Sony ARW so far. If one from another camera doesn't open, please [report it](https://github.com/TomRossner/rawsner/issues).
