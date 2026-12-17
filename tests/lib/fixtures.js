// Test models, generated from Three.js primitives so no binary files are stored in the repository.
// Works in Node (require) and in the browser (injected as a script: defines window.buildTestFixtures).
// Every model is non-indexed, scaled so its largest side is `size` mm, centred in X/Y and resting on Z = 0.
(function (root) {
  'use strict';

  function buildTestFixtures(THREE) {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

    function prep(g, size) {
      g = g.index ? g.toNonIndexed() : g;
      g.computeBoundingBox();
      const s = new THREE.Vector3();
      g.boundingBox.getSize(s);
      const k = size / Math.max(s.x, s.y, s.z);
      g.scale(k, k, k);
      g.computeBoundingBox();
      const c = new THREE.Vector3();
      g.boundingBox.getCenter(c);
      g.translate(-c.x, -c.y, -g.boundingBox.min.z);
      g.computeBoundingBox();
      return g;
    }

    // Drops ~1% of triangles and jitters vertices, like a badly exported STL
    function dirty(g) {
      const a = g.attributes.position.array, out = [];
      for (let i = 0; i < a.length; i += 9) {
        if (rnd() < 0.01) continue;
        for (let k = 0; k < 9; k++) out.push(a[i + k] + (rnd() - 0.5) * 0.05);
      }
      const ng = new THREE.BufferGeometry();
      ng.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
      ng.computeBoundingBox();
      return ng;
    }

    function merge(geoms) {
      const arrays = geoms.map(g => (g.index ? g.toNonIndexed() : g).attributes.position.array);
      const out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
      let o = 0;
      arrays.forEach(a => { out.set(a, o); o += a.length; });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(out, 3));
      return g;
    }

    // 25 x 15 mm plate with three Ø1 mm holes, extruded `depth` mm
    function holedPlate(depth) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(25, 0); sh.lineTo(25, 15); sh.lineTo(0, 15); sh.lineTo(0, 0);
      [5, 12.5, 20].forEach(x => { const h = new THREE.Path(); h.absarc(x, 7.5, 0.5, 0, Math.PI * 2, true); sh.holes.push(h); });
      return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 16 });
    }

    // Vase: a lathe profile with a wall, so slices are rings (outer + hole)
    function vase() {
      const pts = [];
      const outer = [[30, 0], [45, 40], [38, 90], [50, 140], [42, 180]];
      outer.forEach(([r, z]) => pts.push(new THREE.Vector2(r, z)));
      for (let i = outer.length - 1; i >= 0; i--) pts.push(new THREE.Vector2(outer[i][0] - 6, outer[i][1] + (i === 0 ? 6 : 0)));
      pts.push(new THREE.Vector2(30, 0));
      const g = new THREE.LatheGeometry(pts, 64);
      g.rotateX(Math.PI / 2);
      return g;
    }

    const twoBlocks = () => {
      const a = new THREE.BoxGeometry(80, 60, 50).toNonIndexed(); a.translate(-70, 0, 25);
      const b = new THREE.BoxGeometry(80, 60, 50).toNonIndexed(); b.translate(70, 0, 25);
      return merge([a, b]);
    };

    return {
      'sphere-400': prep(new THREE.SphereGeometry(1, 96, 64), 400),
      'torus-400': prep(new THREE.TorusGeometry(1, 0.35, 48, 128), 400),
      'torusknot-500': prep(new THREE.TorusKnotGeometry(1, 0.3, 600, 48), 500),
      'dirty-torusknot-500': dirty(prep(new THREE.TorusKnotGeometry(1, 0.3, 300, 32), 500)),
      'box-1000': prep(new THREE.BoxGeometry(1, 0.6, 0.8, 4, 4, 4), 1000),
      'vase-180': prep(vase(), 180),
      'two-blocks-220': prep(twoBlocks(), 220),
      'plate-25-holes': prep(holedPlate(12), 25),
    };
  }

  // Binary STL bytes of a non-indexed geometry (used to load fixtures through the app's own importer)
  function geometryToBinaryStl(geometry) {
    const p = geometry.attributes.position.array;
    const n = p.length / 9;
    const buf = new ArrayBuffer(84 + n * 50);
    const dv = new DataView(buf);
    dv.setUint32(80, n, true);
    let o = 84;
    for (let t = 0; t < n; t++) {
      o += 12;
      for (let k = 0; k < 9; k++) { dv.setFloat32(o, p[t * 9 + k], true); o += 4; }
      o += 2;
    }
    return buf;
  }

  const api = { buildTestFixtures, geometryToBinaryStl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
