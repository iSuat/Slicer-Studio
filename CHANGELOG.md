# Changelog

What shipped, by release. Plans are in [ROADMAP.md](ROADMAP.md).

## Unreleased

### Added
- **Opening screen:** the app starts with a welcome screen: open a model, drop one, or start from a sample. Close it with **×** or `Esc`; click the logo to bring it back.
- **Sample models:** Organic Chair (Stacked and Interlocked) and Lamp (Radial), each opening with ready-made settings so you see a finished result right away.
- **Drag and drop:** drop an STL, OBJ or 3MF file anywhere on the window, at any time. The screen dims and shows a drop target; if a model is already loaded you are asked before it is replaced. A file opened from the opening screen starts with the standard settings; one dropped on the workspace keeps your current settings.

- **New project** button in the top bar: clears the model and returns every setting to the standard start (asks first when a model is open). Saved sheet presets and the language are kept.
- **Measure** in the full-screen sheet view (📏 or the M key): click a cut line to see its length, or two corners to see the distance between them, with the X and Y difference. Snapping works the same on a small part and a large one.

### Changed
- In the full-screen sheet view, lines keep the same thin width at every zoom, so labels stay readable.
- The **Slot Offset** tooltip and the README explain that it is also the kerf control for slots and dowel holes; outline kerf belongs in the laser or CAM software.
- **Lay Flat** shows the raw model while the tool is active, so flat faces are easier to see; leaving the tool restores the previous view.

### Fixed
- A tall model opened after a small one could be shown from below the bed.

## 1.6 beta — 2026-12-17

### Fixed
- **Security:** a model whose file name contained HTML could run script code through the status bar. File names and Model Issues texts are now escaped.
- **Small models lost their holes:** slicing tolerances now scale with model size, so details such as Ø1 mm holes in a 25 mm part are kept. Models with a diagonal of 300 mm or more give exactly the same result as before.
- **Live Watch loaded half-written files:** a changed file is now loaded only after its size and save time stay the same for two checks in a row, so a model the CAD program is still writing is never sliced.
- **Live Watch failed silently:** if the watched file cannot be read (locked, moved, deleted), a warning appears after a few seconds and the last good model is kept. A file that cannot be loaded is reported once instead of being retried every second.
- **Incomplete STL files** (cut short while saving or damaged) are now rejected with a clear message instead of being loaded as a partial model. Files with no triangles are rejected too.
- **Saved sheet presets** are now checked when the app starts: damaged, invalid (zero or non-numeric sizes) and duplicate entries are removed instead of filling the inputs with wrong values. Saving the same size twice no longer adds a duplicate, sizes of zero cannot be saved, and the app says so when the browser does not allow saving.
- **Live Watch in unsupported browsers:** the button is shown faded with an explanation (Chrome or Edge needed) instead of failing only after a click.
- **Export file names** were always `Model_…`; they now use the imported file's name.

### Changed
- **Works offline:** Three.js, ClipperLib and JSZip are now bundled in `vendor/` instead of being loaded from CDNs, so the app starts without internet and library versions can no longer change underneath it. The Buy Me a Coffee button in the help window no longer loads a remote image.
- **Faster slicing:** each slice plane only checks the triangles that can cross it, and segment chaining no longer compares every segment with every other one. On a 480,000-triangle model, 30 planes went from 3.1 s to 0.1 s; a full stacked slice of a 400 mm model is about 2× faster. Results are identical.

- **App name in one place:** the name and repository link are now read from `APP_NAME` / `APP_REPO_URL`, so a future rename is a one-line change. Saved settings moved to name-independent keys (`app.lang`, `app.mfgPresets`); settings saved by earlier versions are moved over automatically on first start. The app icon file is now `app-icon.png` and language packs register on `window.APP_LOCALES`.

### Removed
- Fusion 360 add-in (`OpenSlicerBridge`) is no longer part of the project. Live Watch works with files exported from any CAD program.

### Development
- Automated tests (`npm test`) and a GitHub Actions workflow: static checks, slice engine golden tests and a headless browser test of the whole pipeline and exports. See ARCHITECTURE.md §7.
- `npm run docs:preview` shows every Markdown file as GitHub will render it, before committing.

### Documentation
- New structure: README (end users), VISION, ROADMAP, ARCHITECTURE, CHANGELOG, CLAUDE.md. `instructions.md` / `instructions.tr.md` were replaced.
- README: "How it works" map of the whole workflow. Fixed the broken Buy Me a Coffee button image and linked the issue tracker.

## 1.5 beta

### Techniques
- **Radial Slices:** vertical radial fins (`R-1…R-n`) and horizontal rings (`Z-1…Z-m`) with interlocking slots; automatic core radius against fin collisions; lock pattern to bed center; inward ring offset; per-part center holes in the Cut Layout.
- **Stacked:** square and rectangular dowels; spacer washers for skipped layers (3D and 2D); blind dowel depth (top / bottom cap layers); symmetric center-out slicing when tilted.
- **Corner relief:** relief type moved to Manufacturing Settings; automatic R-Bone relief for square / rectangular dowel and washer holes, with a tool-diameter warning.

### Model and viewport
- Z-Cut (sink below bed) with a flat, watertight base.
- 45-step undo / redo (`Ctrl+Z` / `Ctrl+Y`) across transforms, parameters, dowels and part exclusions.
- Center model on bed (`C`), highlighted center axes and origin marker, sub-grid locked to the bed origin.
- Large-scale support (5–10 m+): adaptive grid, camera clipping and floor dimensions.
- Enlarged, flicker-free ViewCube; damped zoom; move gizmo fixes; corner XYZ triad.
- Clicking a panel control returns the 3D tool to select mode.
- Universal Live Watch for files exported from any CAD program (Chromium browsers).

### Layout and export
- 3D export of all parts: multi-object `.3mf` and assembled `.stl`.
- Label sizes in real millimeters with per-part fitting; label font size control.
- Unhiding a part in the Cut Layout shows it again in 3D immediately.

### Interface
- Status bar, app icon, GitHub link, version badge, Buy Me a Coffee button.
- English and Turkish language packs; help window in the selected language.

### Project
- Licensed under GNU GPL v3.
- Main file renamed to `index.html` for GitHub Pages.

Earlier history: see the git log.
