# OpenSlicer Studio — Roadmap

> **Single source of truth for plans.** README never contains plans; it describes what the app does today.
> When an item is finished it is removed from here and written to `CHANGELOG.md` under the release it ships in.
> Every item is checked against [VISION.md](VISION.md) before work starts.

Sections:
1. [Bugs & known issues](#1-bugs--known-issues)
2. [Development](#2-development) (by priority)
3. [Decisions](#3-decisions) (conflicts, trade-offs and why we chose what we chose)

---

## 1. Bugs & known issues

| # | Issue | Impact | Priority |
|---|---|---|---|
| B6 | **Nesting does not try rotating parts 90°.** A part that would fit rotated is reported as "Part Exceeds Sheet Size". | Unnecessary errors, wasted sheets. | Medium |
| B7 | **Pocket nesting checks only 72% of a hole's bounding box**, not the real hole shape. | A part can be placed overlapping the hole edge, or space is wasted. | Medium |
| B8 | **One `margin` value is used both as sheet edge margin and as gap between parts.** | Cannot set them independently. | Medium |
| B9 | **Many texts are hard-coded English** (status bar, Model Issues, error messages) and bypass the language system. | Turkish UI is only partially translated. | Low (solved by D2) |
| B10 | **`user-select: none` on every element**; values, help text and issue descriptions cannot be copied. Help is a `<span>`, not a focusable button. | Accessibility. | Low |
| B11 | **Saved sheet presets cannot be deleted** from the list. | The list only grows. | Low |
| B12 | **Some Radial rings (`Z-*`) could not be selected in the 3D view** (seen once on a cone model; selecting from the Cut Layout worked). Not reproduced. The four earlier fixes (even-odd fill in the layout, dowel planes only in Stacked, double-sided part material, 7 px click tolerance) are still in place. Likely cause now: with many fins, a fin in front of the ring takes the click. Idea: Alt+click selects the next part behind. | Editing rings in 3D. | Watch |

---

## 2. Development

Priorities are ordered. Within a priority, items are roughly in order. Dependencies are noted with **needs**.

### P1 — Reliability
Done; see `CHANGELOG.md`.

### P2 — Foundation (makes everything after it safer)
- [ ] **More tests where the code is touched next**: nesting (`generateSheetsData`: no overlaps, inside the sheet), slot geometry (waffle / radial slot widths equal material thickness + slot offset), unit switching (mm / cm / in), undo / redo round trip, Live Watch polling (needs `runSlicer(params)` to test without the DOM).
- [ ] **`runSlicer(params)`**: collect all parameters into one object instead of reading the DOM inside the engine; group global state (model, settings, selection, view). **Needs:** tests.
- [ ] **Language system (D2)**: add `T()`; move every user-visible string into `T('English text')`; remove `locales/en.js`; keep `tr.js` as an optional pack. **Needs:** tests (the locale-key check).

### P3 — New progressive UI (see VISION §6)
**Needs:** `runSlicer(params)` and grouped state, so the UI can be rebuilt without touching the engine.
- [ ] **Lay Flat look**: redesign how candidate faces are shown (closer to OrcaSlicer: a smooth "shrink-wrap" hull with a few large, clean faces instead of many scattered fragments). Lessons from earlier tries: a convex hull alone dropped small real flats (relative area filter, flat rings with holes) and showed fake flats on curved surfaces; clustering the mesh's own triangles gave strips on stepped surfaces. Plan: take candidates from the hull, but keep a hull face only if enough real mesh area lies on it, with an absolute (not only relative) minimum area.
- [ ] **Compact layout for narrow windows** (target: works down to about 1024 px wide; also needed for the Fusion palette, see P5b). Seen at 1144 px: the 3D toolbar runs into the ViewCube and its labels wrap ("Lay Flat", "Drop to Bed"); the sheet lightbox header wraps (title, Measure, Reset View). Ideas: icon-only toolbar below a width, side panels that collapse, a short lightbox title. Set a minimum supported size and show a short hint below it instead of a broken layout.
- [ ] Left sidebar reveals steps in order: model → material/sheet → technique → technique settings → assembly → export.
- [ ] Nothing under "Construction Technique" until a technique is chosen.
- [ ] Fine-tuning (margins, slot offset, tool, relief, notch factor…) behind an "Advanced" toggle in each step.
- [ ] Fix **B10** as part of the rebuild (selectable text, focus styles, real buttons, ARIA labels).

### P4 — Fabrication accuracy
- [ ] **Slot label size (blue text)**: today slot labels are 60 % of the label size, kept between 1.6 and 2.5 mm, so changing them means editing each one in other programs. Add a small, limited size box for them tied to the material thickness: 1 = 110 % of the thickness, 2 = 120 %, and so on. The text must **never touch a cut line** (many laser / CAM programs cannot keep layers apart), so the size is also capped by the room next to the slot.
- [ ] **Tolerance test coupon**: a small strip with several slot widths to cut and test fit before the real job.
- [ ] **Nesting**: fix **B6**, **B7**, **B8**.
- [ ] **Identical parts**: detect duplicates and place one copy with a quantity (×N).

### P5 — Project file & distribution
- [ ] **`.slicerstudio` project save / load** (format in VISION §5). The undo snapshot already holds most of the state; add the original mesh and a format version + migration.
- [ ] **Portable build**: `tools/build-portable.js` (no dependencies) generates `SlicerStudio.html` with libraries and SVG logo inlined. **Needs:** SVG logo.
- [ ] Verify portable behaviour on `file://` in Chrome, Edge, Firefox, Safari (Live Watch, saved settings, downloads).
- [ ] **Online language packs** in the web build: language list in the UI, pack downloaded on demand. **Needs:** D2.
- [ ] *(Optional)* Installable web app (PWA): offline after first visit, opens `.slicerstudio` files by double-click in Chromium browsers.

### P5b — Fusion add-in (see D8)
**Needs:** the build script (P5), so the add-in can ship the app as one local, offline HTML file.
- [ ] **Prototype first** (answers decide the design):
  - Does Three.js / WebGL run inside a Fusion palette on Windows and macOS?
  - Can a large mesh (~500k triangles) be sent from Python to the palette (`palette.sendInfoToHTML`), in chunks if needed? Fallback: a temporary file.
  - Does importing a DXF through the API give one sketch per layer as expected?
  - What size does a palette open at, can the user resize or dock it, and can it fill a second monitor? (Decides how far the compact layout must go.)
  - Autodesk App Store rules: package format (`.bundle`), external links, naming ("for Autodesk Fusion").
- [ ] **Add-in, first version**: user selects a body → Fusion tessellates it (`meshManager.createMeshCalculator()`, quality chosen from model size) → mesh sent to the app in a palette → user slices and lays out → DXF sent back → imported into Fusion, one sketch per layer.
- [ ] **Fusion build target** of the build script: no donation button, English only (no language switch, no language packs).
- [ ] **Help menu** in the Fusion toolbar dropdown: opens the GitHub page (documentation, issues, support).
- [ ] **Later**: draw sketches directly through the API instead of importing DXF; optionally create one component per part (extruded), so parts can go straight into Fusion CAM.

### P6 — Next techniques & larger work
- [ ] **Oversize part splitting**: detect parts larger than the sheet; split them along a chosen line; add joints to reassemble them (e.g. puzzle / dovetail / finger / butterfly key); label the pieces.
- [ ] **Web Worker**: move slicing and nesting off the main thread; show progress and lock export while computing. **Needs:** `runSlicer(params)`.
- [ ] **Vector arc / Bézier fitting** in DXF and SVG exports.
- [ ] **Assembly interference check**: step-by-step validation that parts can physically be assembled.
- [ ] **Smart dowel placement** along the medial axis of the walls.
- [ ] **Lay Flat on outer tangent planes** (convex envelope contact, not inner facets).
- [ ] **Folded panels** (papercraft / sheet unfolding).
- [ ] **Curve slices** (along a guide curve).

### Parked (not planned; kept so the idea is not lost)
- Hardware negative boolean library (built-in 3D cut-out templates).
- ViewCube themes / skins.
- Responsive layout for small screens (desktop tool; low value).

---

## 3. Decisions

Each decision: what we chose, why, and what we gave up. Change a decision only on purpose, by editing its entry.

### D1 — One source, two builds (web + portable) — extended by D8
- **Chose:** develop in one source (`index.html` + `vendor/` + `locales/`); generate a single-file portable `SlicerStudio.html` at release time.
- **Why:** "works offline on any OS from one file" and "web link with language packs" are both needed; maintaining two hand-edited copies would drift.
- **Gave up:** the strict "no build step at all" rule. There is now one build step, only at release, and the source still runs directly in the browser without it.

### D2 — English in code, other languages as optional packs
- **Chose:** `T('English text')`. English text is the key; if no translation exists, the English is shown. `en.js` is removed; `tr.js` (and future packs) only map English → translation.
- **Why:** code stays readable; the main file is not bloated with languages; the app is complete without any pack.
- **Gave up:** if an English text changes, its translations must be updated too (a test will flag missing / orphaned keys).

### D3 — No rewrite from scratch; rebuild the skeleton, keep the algorithms
- **Chose:** tests first, then separate engine (slicing, nesting, export) from the DOM, then rebuild the UI on the new state.
- **Why:** the geometry code (slots, reliefs, chamfers, radial clipping, DXF R12) holds years of edge-case fixes; the real problem is global state and UI/engine coupling.
- **Gave up:** a clean-slate code base. Revisit only if VISION changes fundamentally.

### D4 — The mesh is never simplified
- **Chose:** slice the exact mesh; make tolerances scale with model size instead of reducing triangles.
- **Why:** simplification destroys sharp edges and small features (the main weakness seen in other tools); performance is solved by spatial bucketing instead.
- **Gave up:** nothing so far; very large meshes may later need a Web Worker (P6).

### D5 — Project file stores inputs, not results
- **Chose:** `.slicerstudio` stores the original mesh and all settings; slices are recomputed on open.
- **Why:** small files, always consistent with the current engine; slicing is deterministic.
- **Gave up:** opening is not instant for very large models (a cache can be added later if needed).

### D6 — Documentation: every fact has one home
- **Chose:** README (end users, EN + TR) · VISION (why & promises) · ARCHITECTURE (how the code works) · ROADMAP (bugs, plans, decisions) · CHANGELOG (what shipped) · CLAUDE.md (short rules for AI assistants, links instead of copies). Only README is bilingual.
- **Why:** plans were duplicated in README and instructions in two languages and kept drifting apart.
- **Gave up:** Turkish versions of developer docs.

### D7 — No code from Lamina
- **Chose:** ideas from other tools may inspire us; code is not copied.
- **Why:** Lamina is AGPL-3.0; mixing its code in would change this project's license obligations.

### D8 — A third build: Fusion add-in
- **Chose:** the same source, packaged as an Autodesk Fusion add-in. The app runs in a Fusion palette (embedded browser) as a local file; Python handles body selection, tessellation and importing the result. Free; no donation button inside the add-in; support is reached through a Help item that opens GitHub. English only at first (no language switch): longer translated text crowds the small palette, and one language is one to test. If users ask, add languages later by following Fusion's own UI language.
- **Why:** Autodesk discontinued Slicer for Fusion 360, so its users are exactly our audience; the add-in store reaches them where they already work. It does not break "nothing to install": web and portable builds stay as they are.
- **Gave up:** one more build target to keep working; the add-in depends on Fusion's API and palette browser, which we do not control.

### D9 — The name will change; keep it in one place
- **Chose:** the project will get a new, single-word name at some point. Until then the name lives in one place in the code (an `APP_NAME` constant read by the UI), browser storage keys use a name-independent prefix (old keys migrated once), and everything tied to the name waits for the decision: the project file extension (`.slicerstudio` is a placeholder), the portable file name, the Fusion add-in store name and the package name.
- **Why:** renaming later should be a small, safe change, and users must not lose saved settings because of it.
- **Watch out:** renaming the GitHub repository redirects old repository links, but **not** the GitHub Pages address; the web app's URL changes. Rename before people start bookmarking the web app.
- **Done:** `APP_NAME`, `APP_REPO_URL` and the `app.` storage prefix (see ARCHITECTURE.md §2). When the name is chosen: change those two constants, the README texts, the repository name and `package.json`.

### Open questions
- Should the web build also be an installable app (PWA)? (P5, optional)
- Which browsers must the portable file fully support, and which may lose Live Watch?
- Which joint types should oversize part splitting offer first?
- New name (D9): a single word, free as a GitHub repository / domain and not a registered trademark in this field.
- Ask "laser or CNC?" at the start, and preset corner relief, tool diameter and kerf advice from the answer? (P3)
