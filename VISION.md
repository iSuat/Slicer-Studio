# OpenSlicer Studio — Vision

> This file is the anchor of the project. Every new feature, refactor or UI change is checked against it.
> If a change conflicts with this file, either the change is dropped or this file is updated on purpose, with the reason recorded in [ROADMAP.md › Decisions](ROADMAP.md#3-decisions).

## 1. What it is
OpenSlicer Studio turns a 3D model (STL / OBJ / 3MF) into flat, fabrication-ready parts for laser cutters and CNC routers: stacked layers, interlocking ribs and radial fins, nested on sheets and exported as DXF / SVG / EPS (or 3D for printers).

It continues the idea of Autodesk 123D Make / Slicer for Fusion 360, and it does so without installing anything.

## 2. Who it is for
- People who used 123D Make / Slicer for Fusion 360 and can no longer run it, or are tired of it crashing.
- Makers, students and workshops who do not know Rhino or Grasshopper and do not want to learn them for this job.
- People who find heavier tools too complex, or who do not want to install Python, Docker or a local server.

The user knows what they want to build. They do not want to learn a new CAD program to get the cut files.

## 3. Promises (non-negotiable)
1. **The mesh is never simplified.** No decimation, no vertex clustering. Sharp edges and small details in the model stay exactly as they are. Tolerances scale with model size so small models keep their holes.
2. **Nothing to install.** It opens in a browser. No Python, no server, no account.
3. **Works offline.** The portable build is one HTML file that runs on Windows, macOS and Linux without internet.
4. **The first screen is simple.** A new user sees one thing to do (load a model) and every next step appears only when it makes sense. Fine-tuning is there, but it never greets the user.
5. **Fabrication accuracy before features.** A part that comes out wrong costs real material. Correct geometry, correct slots and correct dimensions come before any new capability.
6. **Deterministic output.** The same model and settings always give the same parts. This is what makes project files and regression tests possible.
7. **English is the core language.** All text lives in the code in English. Other languages are optional packs, downloaded when the user chooses one in the web version.

## 4. Non-goals (what we say "no" to)
- **Things the user's other programs already do.** Modeling, sculpting, mesh repair beyond basic tolerance, G-code generation, toolpath/CAM. We read their output and produce cut files; we do not replace Fusion, Rhino, Blender or a slicer.
- **Features unrelated to "3D model → flat parts to cut".** Examples: lithophanes, image engraving, generic vector editing.
- **A feature race.** Other tools may have more techniques. We win on fidelity (no mesh damage), zero install and a UI people do not get lost in.
- **Many languages inside the code.** English in the code; translations as separate optional packs. No language bloat in the main file.

## 5. Product shape
### One source, three builds
| Build | How the user gets it | Internet | Languages |
|---|---|---|---|
| **Web** | Open the GitHub Pages link (optionally install as an app from the browser) | Needed once / for language packs | English + downloadable packs |
| **Portable** | Download `SlicerStudio.html`, double-click | Never | English only |
| **Fusion add-in** | Autodesk App Store; select a body in Fusion, get sketches back | Never | All packs bundled |

- Development happens in one source (`index.html` + `vendor/` + `locales/`).
- The portable file is **generated**, never edited by hand: a small release script inlines the libraries and the SVG logo into one file.
- Libraries are kept locally in `vendor/` (no CDN at runtime), so both builds behave identically.

### Project file: `.slicerstudio`
A ZIP container (like 3MF / DOCX):
- `manifest.json`: format version, app version, units (always stored in mm), technique, all parameters, slice direction, model transform, Z-cut, dowels, excluded parts, rib offsets, per-part holes.
- `model.stl`: the original, untransformed mesh (lossless).
- `thumbnail.png`: preview.

Computed slices are **not** stored. Slicing is deterministic, so the file is re-sliced on open. Every file carries a format version, and old versions are migrated on load.

## 6. UI principles
1. **Opening screen = load a model.** The viewport shows a clear drop zone / "Open model" prompt. Nothing else asks for attention until a model is loaded.
2. **Progressive left sidebar.** Steps appear in order, each one only after the step it depends on is complete:
   1. Model loaded → model size and placement appear.
   2. Material / sheet set → construction technique appears.
   3. **Technique chosen → only then** its own settings appear. Until a technique is chosen, nothing is shown below it.
   4. Technique-specific options (hollow, dowels, slice direction…) appear only for the techniques they apply to.
   5. Assembly preview and export come last.
3. **Advanced settings stay folded.** Margins, slot offset, tool diameter, relief type, notch factor and similar fine-tuning live behind an "Advanced" toggle in their step.
4. **Every destructive action is undoable** and the UI says so.
5. **Problems are shown where they happen.** Model Issues links each warning to the affected part.

## 7. Techniques — scope
| Technique | Status |
|---|---|
| Stacked slices (with hollow, dowels, washers) | Core |
| Interlocked slices (waffle grid) | Core |
| Radial slices | Core |
| **Oversize part splitting** (cut parts that do not fit the sheet and add joints to reassemble them) | Planned. Many users cannot do this by hand in a drawing program |
| Folded panels (papercraft / sheet unfolding) | Later |
| Curve slices (along a guide curve) | Later |

## 8. How to decide on a new feature
Ask, in order:
1. Does it help turn a 3D model into correct flat parts to cut? If not → no.
2. Can the user's existing programs already do it well? If yes → no.
3. Does it break a promise in section 3? If yes → no, or change this file on purpose first.
4. Can it be added without cluttering the first screen? If not → it goes behind a step or an "Advanced" toggle.
