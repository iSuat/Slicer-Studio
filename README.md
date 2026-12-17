# OpenSlicer Studio

**English** | [Türkçe](README.tr.md)

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.6--beta-green.svg)](index.html)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Donate-yellow.svg?logo=buy-me-a-coffee)](https://www.buymeacoffee.com/iSuat)

**OpenSlicer Studio turns a 3D model into flat parts you can cut on a laser cutter or CNC router**: stacked layers, interlocking ribs or radial fins, laid out on your sheets and exported as cut files.

If you used **Autodesk 123D Make** or **Slicer for Fusion 360** and can no longer run it, this is for you. It runs in your browser: nothing to install, no account, and your model is never simplified, so sharp edges and small details stay exactly as you modeled them.

## What's new in 1.6 beta
- **Works offline.** Everything the app needs is now inside the folder you download, so it opens without an internet connection. A true single-file version you can carry anywhere is on the way.
- **Small models keep their details.** Tiny holes and features in small parts (for example Ø1 mm holes in a 25 mm part) are no longer lost when slicing.
- **Faster slicing**, especially on detailed models.
- **Safer Live Watch.** A model your CAD program is still saving is never loaded half-written, and you are told if the watched file can no longer be read.

Full list of changes: [CHANGELOG.md](CHANGELOG.md).

---

## Getting started
1. Download this repository (green **Code** button → **Download ZIP**) and unzip it.
2. Open `index.html` in **Google Chrome** or **Microsoft Edge** (Firefox and Safari work too, except Live Watch).
3. On the opening screen, click **Open model…** or drop your model (`.STL`, `.OBJ` or `.3MF`) anywhere on the window. Or click a sample to see a finished result first.
4. Set your sheet size and material thickness, pick a construction technique, and export.

> Once downloaded, it works without an internet connection.

---

## How it works

```mermaid
flowchart TD
  A["📂 Import<br/>STL · OBJ · 3MF"] --> B["🧭 Prepare<br/>move · rotate · scale<br/>lay on face · Z-cut"]
  B --> C["📐 Sheet and material<br/>size · thickness · tool"]
  C --> D{"Technique"}
  D -->|Stacked| E["Layers<br/>+ hollow · dowels · washers"]
  D -->|Interlocked| F["X / Y ribs<br/>+ slots · slot labels"]
  D -->|Radial| G["Fins and rings<br/>+ slots · center hole"]
  E --> H["🗂️ Cut layout<br/>parts placed on sheets"]
  F --> H
  G --> H
  H --> I["✅ Check<br/>Model Issues · Assembly Steps"]
  I --> J["💾 Export"]
  J --> K["✂️ Laser / CNC<br/>DXF · SVG · EPS · ZIP"]
  J --> L["🖨️ 3D printer<br/>3MF · STL"]
```

Changed the model in your CAD program? With **Live Watch** it reloads automatically and your settings stay as they are.

---

## Construction techniques

### Stacked Slices
The model is cut into parallel layers the thickness of your material, then glued or pinned back together.
- **Skip Layers:** cut only every 2nd or 3rd layer for lighter, faster builds.
- **Hollow:** removes the inside of each layer with an even wall thickness, keeping solid top and bottom caps.
- **Dowels / alignment pins:** round, square or rectangular. Drag them in 3D; set how many top and bottom layers stay undrilled (blind holes). A cut list of dowel lengths is generated.
- **Spacer washers:** when you skip layers, drilled spacers are created for the gaps automatically.
- **Tilted slicing:** slice in any direction. Tilted models are sliced from the center outward, so symmetric objects start with identical end pieces.

### Interlocked Slices (Waffle Grid)
Ribs along X and Y that slot into each other like an egg crate.
- Halving slots at every crossing; Y ribs form the base, X ribs slide down from above.
- **Slot labels:** each slot is engraved with the ID of the rib that goes into it (`Y-3`, `X-2`).
- **Rib sliding:** move a single rib along its axis in 3D or with a slider.
- Assemblies that are physically impossible are highlighted in magenta.

### Radial Slices
Vertical fins around a center axis (`R-1…R-n`) plus horizontal rings (`Z-1…Z-m`), ideal for lamps and turned shapes.
- Lock the pattern to the bed center, offset rings inward, add a center hole per ring.
- Fins slide in toward the center in the assembly preview.

### For all techniques
- **CNC corner relief:** T-Bone or Dog-Bone corners based on your tool diameter, plus lead-in chamfers (Notch Factor) on slot openings.
- **Slot offset** for a tighter or looser fit: it is added to every slot and dowel hole width, so a negative value also compensates the laser kerf. Kerf for the outer outlines is best set in your laser or CAM software (for example LightBurn's kerf offset); setting it in both places would count it twice.

---

## Preparing the model
- **Move, Rotate, Scale** with on-screen tools; each can be reset on its own.
- **Lay on Face (`F`):** click any flat side of the model to put it down on the bed.
- **Z-Cut:** sink the model below the bed to cut off and flatten its bottom.
- **Center (`C`)** and **Drop to Bed**.
- **Raw model view (👁️):** hide the slices to inspect the original model.
- Works from 20 mm miniatures up to 10 m+ architectural and furniture models.

### Live Watch (Chrome / Edge only)
Pick a file you export from your CAD program (Fusion 360, Blender, Rhino, SolidWorks, FreeCAD…). Every time you re-export it, OpenSlicer Studio reloads it automatically and keeps your camera, position and settings.

---

## Cut layout and export
- Parts are arranged on as many sheets as needed, using your sheet size, margin and tool diameter. Small parts can be placed inside the holes of larger ones.
- Hide parts you don't need; select several with `Ctrl` / `Shift`.
- **Double-click a sheet** to inspect it full screen (zoom, pan, arrow keys to move between sheets).
- **Model Issues** lists problems (parts larger than the sheet, parts that split into islands, impossible assemblies); click one to jump to the part.
- **Assembly Steps:** step through the build order in 3D.

### Export formats
| Format | Use |
|---|---|
| **DXF** (AutoCAD R12) | Any CAM / laser software (LightBurn, Vectric, Fusion 360, AutoCAD…) |
| **SVG**, **EPS** | Laser software, Illustrator, Inkscape |
| **ZIP** | All sheets at once |
| **3MF**, **STL** | Every part as a separate 3D object, for 3D printing (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura) |

Cut files use color-coded layers:

| Layer | Color | Contains |
|---|---|---|
| `OUTER_CUT` | Red | Outer contours and slots |
| `INNER_CUT` | Yellow | Holes and hollows |
| `DOWEL_HOLES` | Green | Dowel / pin holes |
| `LABELS_PART` | Cyan | Part numbers (single-line font, engraves without double cuts) |
| `LABELS_SLOT` | Magenta | Slot destination labels |
| `SHEET_BORDER` | White | Sheet outline |

---

## Keyboard shortcuts
| Key | Action |
|---|---|
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |
| `T` | Move (drag below the bed for Z-Cut) |
| `R` | Rotate |
| `S` | Scale |
| `C` | Center on bed |
| `F` | Lay on Face |
| `Esc` | Select mode / close window |
| `Del` | Delete selected dowel |
| `Ctrl` / `Shift` + click | Select several parts |
| Double-click a sheet | Full-screen sheet view |

---

## Language
The interface is available in English and Turkish (🌐 menu in the top bar).

---

## Support
OpenSlicer Studio is free and open source. If it saves you time and you would like to support its development:

<a href="https://www.buymeacoffee.com/iSuat"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="50"></a>

Found a bug or have an idea? [Open an issue on GitHub](https://github.com/iSuat/Slicer-Studio/issues).

---

## Credits
Built with these open-source libraries:
- **[Three.js](https://threejs.org/) r128** (MIT): 3D viewport, model loaders, convex hull.
- **[ClipperLib](https://sourceforge.net/projects/polyclipping/) 6.4.2** (Boost Software License 1.0): 2D boolean operations and offsets.
- **[JSZip](https://stuk.github.io/jszip/) 3.10.1** (MIT / GPLv3): 3MF reading and ZIP export.

Inspired by Autodesk® Slicer for Fusion 360 / 123D Make (fabrication workflow) and OrcaSlicer / Bambu Studio / PrusaSlicer (viewport tools such as Lay on Face and the rotation gimbal).

## License
[GNU General Public License v3.0](LICENSE).

## Trademarks
Autodesk®, Fusion 360® and 123D Make® are registered trademarks of Autodesk, Inc. OpenSlicer Studio is an independent open-source project and is not affiliated with, endorsed by or connected to Autodesk, Inc. Product names are used only to describe compatibility and history.
