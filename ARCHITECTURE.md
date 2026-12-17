# Architecture

How OpenSlicer Studio works today. This file describes the code as it is; plans belong in [ROADMAP.md](ROADMAP.md).

## 1. Files
| Path | Purpose |
|---|---|
| `index.html` | The whole application: CSS, HTML layout and one main `<script>` |
| `locales/en.js`, `locales/tr.js` | Language packs (`window.APP_LOCALES`), applied by `applyLanguage()` |
| `app-icon.png` | App icon |
| `vendor/` | Pinned local copies of Three.js, ClipperLib and JSZip (no CDN at runtime) |
| `tests/` | Automated tests (see §7), gizmo sandbox |
| `package.json` | Test tooling only (Playwright); the app itself has no dependencies to install |
| `tests/gizmo-sandbox.html` | Stand-alone sandbox for testing TransformControls gizmo axes; not part of the app (also used in other projects) |
| `Backup/` | Local copies of `index.html` before larger edits (git-ignored) |

### External libraries (local copies in `vendor/`, see [vendor/README.md](vendor/README.md))
- **Three.js r128**: `three.min.js`, `OrbitControls`, `TransformControls`, `STLLoader`, `OBJLoader`, `ConvexHull`, `ConvexGeometry`
- **ClipperLib 6.4.2**: 2D boolean operations, PolyTree hole classification, offsets. Integer coordinates with `CLIPPER_SCALE = 1000` (0.001 mm).
- **JSZip 3.10.1**: reading `.3mf`, writing `.zip` and `.3mf`

## 2. Map of `index.html`
Inside the main `<script>`, code is grouped under section headers. Search for the header text, not line numbers.

| Section header | Contents |
|---|---|
| `// 0. APP IDENTITY (name, links, browser storage keys)` | `APP_NAME`, `APP_REPO_URL`, `APP_VERSION`, `STORAGE_KEYS` (name-independent `app.` prefix) and the one-time move from the old `openslicer_*` keys. Page elements get the name through `data-app-name`, `data-app-title`, `data-app-alt`, `data-app-repo` and `data-app-version` (ROADMAP D9). Never write the name or repository link anywhere else; a static test checks this. |
| `// 1. UI BOXES, THEME, TABS & PERSISTENT MANUFACTURING PRESETS` | Global UI state, `showError`, sidebar boxes, units (`toMM` / `fromMM`), sheet presets in localStorage |
| `// 2. THREE.JS 3D SCENE, DEFAULT GRID, ORBIT & ZOOM-TO-CURSOR` | Scene, cameras, renderer, adaptive grid and camera clipping (`updateDynamicGridAndFloorDimensions`) |
| `// ORCASLICER / BAMBU STUDIO STYLE OUTSIDE-OBJECT PROTRACTOR GIMBAL` | Rotation gimbal shared by Slice Direction and model Rotate (inside the circle 5° snap, outside 0.1°) |
| `// 3. AUTODESK-STYLE 3D VIEWCUBE …` | ViewCube rendering and picking |
| `// 4. DUAL DOWEL PLANES (TOP & BOTTOM)` | Blue dowel work planes |
| `// 5. MODEL LOADING (.STL, .OBJ, .3MF), LIVE WATCH & RAW MODEL EYE TOGGLE` | `parseFileIntoGeometry`, `applyLoadedModelFile`, `setupNewModel`, transforms, Z-Cut input |
| `// 6. ORCASLICER / PRUSASLICER 3D CONVEX HULL … LAY ON FACE` | Lay on Face candidate plates (`buildLayFlatCandidatePlates`, `layMeshFlatOnNormal`) |
| `// LIVE FILE WATCHER …` | Live Watch: `startLiveFileWatch`, `pollLiveWatchFile` (loads a change only after it is stable for two polls; warns after repeated read failures), `stopLiveFileWatch` |
| `// 7. CLIPPERLIB 2D BOOLEAN & TRUE OFFSET ENGINE + MEMORY DISPOSAL` | Polygon helpers, `classifySliceLoopsWithClipper`, hollow offsets, dowel polygons, label placement |
| `// 8. WATERTIGHT SLICE ENGINE + POLYTREE HOLES + CLIPPER HOLLOW` | `sliceMeshAtZ` and its helpers, slot / relief / chamfer geometry, Z-Cut truncation, **`runSlicer`** with the waffle, radial and stacked engines |
| `// 9. DUAL DOWEL PLANES, DOWEL LENGTH LIST & SMART AUTO DOWEL` | Dowel runs, length summary, markers |
| `// 10. MODEL ISSUES ANALYZER …` | `analyzeModelIssues` |
| `// 11. 2D NESTING & EXPORT GENERATORS …` | `generateSheetsData` (nesting), single-line font, SVG / DXF / EPS builders, sheet lightbox, `render2DSheets` |
| `// 11b. 3D SLICES MODEL EXPORT ENGINE …` | `.3mf` multi-body and binary `.stl` export |
| `// 12. ANIMATED ASSEMBLY STEPS …` | Assembly slider, step animation, collision highlight |
| `// 13. 3D SCENE TOOLS, ORCA LAY-FLAT, POINTER & KEYBOARD` | `setTool`, pointer and keyboard handling, rib dragging |
| `// 14. OTHER INPUT LISTENERS & RENDER LOOP` | Remaining input wiring |
| `// 15. UNDO / REDO HISTORY ENGINE, EXTERNAL I18N & STATUS BAR` | Undo snapshots, `updateStatusBar` |
| `// 16. EXTERNAL LANGUAGE SYSTEM …` | `applyLanguage`, help modal, resize, `animate` loop |

## 3. Data flow
```mermaid
flowchart LR
  A["File (.STL/.OBJ/.3MF)"] --> B["parseFileIntoGeometry<br/>non-indexed BufferGeometry"]
  B --> C["setupNewModel<br/>center, drop to bed, ghostMesh"]
  C --> D["runSlicer"]
  D --> E["sliceMeshAtZ per plane"]
  E --> F["classifySliceLoopsWithClipper<br/>outer loops + holes"]
  F --> G{"Technique"}
  G -->|Stacked| H["hollow, dowels, washers"]
  G -->|Interlocked| I["X/Y ribs + halving slots"]
  G -->|Radial| J["rings + fins + slots"]
  H --> K["computedSlices[]"]
  I --> K
  J --> K
  K --> L["build3DLayerMesh (3D view)"]
  K --> M["render2DSheets → generateSheetsData (nesting)"]
  M --> N["SVG / DXF / EPS / ZIP export"]
  L --> O["3MF / STL export"]
```

### `runSlicer(skip2D)`
1. Reads all parameters from the DOM.
2. Clones the model geometry into world space; applies Z-Cut truncation if the model is sunk below the bed.
3. Rotates the geometry by the slice direction around the model center (`rotMat`); results are rotated back with `invRotMat`.
4. Sets the scale-aware minimum loop area (`sliceMinAreaMM2`).
5. Runs the stacked, waffle or radial engine, filling `computedSlices` (and `computedWasherSlices`) and building 3D meshes.
6. Unless `skip2D` is set: renders sheets, analyzes issues, updates the part bar, records an undo snapshot and updates the status bar.

During drags, `scheduleDragSlicer()` re-runs `runSlicer(true)` at most once per animation frame and skips the 2D work.

### Slice object (entry of `computedSlices`)
```js
{
  sliceIdx, id,            // id: 'Z-3', 'X-1', 'Y-2', 'R-4', 'W-1' (washer)
  axis, z,                 // plane axis and position
  outerLoops,              // [[{x,y},...], ...] outer contours (CCW)
  meshHoles,               // holes that exist in the model
  hollowHoles,             // holes created by Hollow
  dowelHoles,              // dowel / pin holes
  slotLabels,              // engraved slot destination labels
  collidingWithIds,        // parts this one cannot be assembled with
  nextLoops                // outline of the next layer (stacked guides)
}
```

## 4. Coordinate systems
- **3D scene is Z-up:** X right/left, Y forward/back, Z up. The bed is the plane Z = 0.
- **Slicing planes and their 2D coordinates** (`sliceMeshAtZ(geom, value, axis)`):

| Axis | Plane | 2D x | 2D y |
|---|---|---|---|
| `'Z'` (stacked, rings) | Z = value | X | Y |
| `'X'` (waffle X ribs) | X = value | Y | Z |
| `'Y'` (waffle Y ribs) | Y = value | X | Z |
| `{type:'radial', cx, cy, cos, sin}` (fins) | vertical plane through (cx, cy) at angle θ | radial distance | Z |

- **Joint directions:** in waffle mode Y ribs are the base with slots from the top, X ribs slide down with slots from the bottom. In radial mode rings get slots from the outer edge inward, fins get horizontal slots from the core outward.

## 5. Slice engine details (`sliceMeshAtZ`)
1. **Triangle buckets:** for X / Y / Z planes, triangles are pre-sorted into buckets by their extent along the axis (`getSliceTriangleBuckets`), cached per geometry in a `WeakMap` and invalidated when the position buffer changes. Each plane visits only the triangles that can cross it. Radial planes scan all triangles.
2. **Segments:** each crossing triangle yields one directed segment (orientation from the triangle normal).
3. **Chaining:** segments are joined nearest-endpoint-first using a spatial hash grid (O(n)).
4. **Bridging:** open chains are joined across small mesh seams.
5. **Cleanup:** near-duplicate points are dropped; loops below a minimum area are discarded.
6. **Classification:** Clipper (even-odd) separates outer contours from holes.

**Tolerances scale with model size** (`getSliceTolerances`): factor `f = clamp(diagonal / 300 mm, 0.02, 1)`. Models with a diagonal of 300 mm or more use the original fixed values (stitch 0.65 mm, bridge 2.5 mm, dedup 0.04 mm, close 0.08 mm, minimum area 1.2 mm²); smaller models use proportionally smaller values so small holes survive. The mesh itself is never simplified.

## 6. Other subsystems
- **Nesting (`generateSheetsData`):** shelf packing by bounding box, largest first in nested mode; parts may be placed in large holes of earlier parts (pockets).
- **Export:** SVG / DXF (AutoCAD R12 `POLYLINE` / `VERTEX`) / EPS are built from the last nesting result; labels use a built-in single-line font so they engrave without double cuts.
- **Undo / redo:** snapshots of all inputs listed in `UNDO_INPUT_IDS` / `UNDO_CHECK_IDS`, mesh transform, dowels, exclusions and a geometry version cache; up to 45 steps.
- **Language:** `applyLanguage()` sets a fixed list of labels from the active locale pack and renders the help modal. Many strings are still hard-coded English (see ROADMAP B9 / D2).

## 7. Testing
Run everything with `npm test` (first time: `npm install` and `npx playwright install chromium`). The same suite runs on GitHub Actions for every push and pull request (`.github/workflows/test.yml`).

| File | Runs in | Checks |
|---|---|---|
| `tests/static.test.js` | Node | JS syntax; every `<script src>` is local and exists; nothing is loaded from the internet; every `getElementById` id exists and none is duplicated; no empty `catch` blocks; language packs have identical keys; app and README versions match |
| `tests/slice-engine.test.js` | Node | `sliceMeshAtZ` + Clipper classification, extracted from `index.html`: golden results on 8 fixtures × (Z, X, Y, radial planes), small holes kept, rings and islands, winding, empty planes, determinism, scale consistency, speed on 480k triangles |
| `tests/browser-smoke.test.js` | Headless Chromium (Playwright) | Opens the app; loads fixtures through the real importer; Stacked / Stacked + Hollow / Stacked + Dowels / Interlocked / Radial against golden results; DXF / SVG / EPS content; ZIP / 3MF / STL downloads; file-name XSS; truncated STL; no console errors; no internet requests |

- **Fixtures** (`tests/lib/fixtures.js`) are generated from Three.js primitives, so no model files are stored. The same file is injected into the browser test.
- **Golden results** (`tests/golden/*.json`) record a summary and hash of every result. A difference fails the test and lists the changed cases. After an *intended* change, re-record with `npm run test:update-golden` and commit the new files together with the change.
- **Checking another copy:** `APP_HTML=Backup/SlicerStudio-backup-v23.html node --test tests/static.test.js tests/slice-engine.test.js` runs the Node tests against that file (useful to compare before / after).
- `tests/lib/app-source.js` pulls functions out of `index.html` by name, so the Node tests always test the real code. If a tested function is renamed, update it there.
- **Docs preview:** `npm run docs:preview`, then open http://127.0.0.1:8766. Every `.md` file is rendered by GitHub's own Markdown API with GitHub's styling and Mermaid diagrams, so what you see is what GitHub will show. Check changed docs here before committing. Needs internet (the text is sent to api.github.com; 60 renders per hour without `GITHUB_TOKEN`).

## 8. Releases
Version format: `MAJOR.MINOR` or `MAJOR.MINOR.PATCH`, shown as "beta" until 2.0 (new interface and project files, ROADMAP P3 / P5).
- **Patch** (1.6.1): fixes only. **Minor** (1.7): new features. **Major** (2.0): the new interface, the project file format or a rename.

Steps:
1. Every change goes under **Unreleased** in `CHANGELOG.md` as it lands.
2. To release: rename **Unreleased** to `## X.Y beta — YYYY-MM-DD` and add a new empty **Unreleased** above it; set `APP_VERSION` in `index.html` and the version badge in both READMEs (a static test checks they match); update the README "What's new" list.
3. `npm test`, check the docs with `npm run docs:preview`, commit, and tag it: `git tag -a vX.Y-beta -m "X.Y beta"`.
4. Push (with the tag) and publish a GitHub Release from the tag, using that version's CHANGELOG section as the notes.
