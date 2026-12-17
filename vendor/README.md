# Vendored libraries

Local copies of the third-party libraries the app loads, so it starts without internet and a CDN change can never alter geometry or export output. Files are byte-for-byte copies of the URLs below; do not edit them.

| Library | Version | License | Files | Source |
|---|---|---|---|---|
| Three.js | r128 (0.128.0) | MIT ([LICENSE](three/LICENSE)) | `three/three.min.js` | https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js |
| Three.js examples | 0.128.0 | MIT | `three/examples/js/controls/OrbitControls.js`, `controls/TransformControls.js`, `loaders/STLLoader.js`, `loaders/OBJLoader.js`, `math/ConvexHull.js`, `geometries/ConvexGeometry.js` | https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/ |
| ClipperLib (JS port) | 6.4.2 | Boost Software License 1.0 (in the file header) | `clipper-lib/clipper.js` | https://cdn.jsdelivr.net/npm/clipper-lib@6.4.2/clipper.js |
| JSZip | 3.10.1 | MIT or GPLv3 ([LICENSE](jszip/LICENSE.markdown)) | `jszip/jszip.min.js` | https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js |

To upgrade a library: replace its files from the new version's URL, update this table, and run the tests (a different Three.js or Clipper version can change slicing results).
