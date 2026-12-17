// Slice engine tests (Node, no browser): sliceMeshAtZ + Clipper classification from the current index.html.
//
//   node --test tests/slice-engine.test.js
//   UPDATE_GOLDEN=1 node --test tests/slice-engine.test.js   (re-record expected output after an intended change)
//
// 1. Golden output: every fixture is sliced along Z, X, Y and radial planes; a summary + hash of each result
//    is compared with tests/golden/slice-engine.json. Any change in the parts the app produces shows up here.
// 2. Rules that must always hold (holes kept on small models, islands, empty planes, determinism, speed).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadVendor, loadSliceEngine } = require('./lib/app-source');
const { buildTestFixtures } = require('./lib/fixtures');

const { THREE } = loadVendor();
const engine = loadSliceEngine(); // set APP_HTML=path/to/other.html to check another copy against the golden results
const fixtures = buildTestFixtures(THREE);
const GOLDEN_FILE = path.join(__dirname, 'golden', 'slice-engine.json');
const UPDATE = !!process.env.UPDATE_GOLDEN;

const r3 = v => Math.round(v * 1000) / 1000;
function summarize(res) {
  const norm = loops => loops.map(l => l.map(p => [r3(p.x), r3(p.y)]));
  const outer = norm(res.outerLoops), holes = norm(res.meshHoles);
  const area = loops => loops.reduce((s, l) => s + Math.abs(engine.signedPolygonArea(l)), 0);
  return {
    outer: outer.length,
    holes: holes.length,
    points: [...outer, ...holes].reduce((n, l) => n + l.length, 0),
    area: Math.round((area(res.outerLoops) - area(res.meshHoles)) * 100) / 100,
    hash: crypto.createHash('sha256').update(JSON.stringify([outer, holes])).digest('hex').slice(0, 16),
  };
}

function casesFor(name, g) {
  const bb = g.boundingBox;
  const cases = [];
  for (const axis of ['Z', 'X', 'Y']) {
    const k = axis.toLowerCase(), lo = bb.min[k], hi = bb.max[k];
    for (let i = 0; i < 9; i++) {
      const v = lo + (hi - lo) * (i + 0.5) / 9;
      cases.push({ key: `${name}|${axis}|${i}`, plane: v, axis });
    }
  }
  const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 6;
    cases.push({ key: `${name}|R|${i}`, plane: 0, axis: { type: 'radial', cx, cy, cos: Math.cos(a), sin: Math.sin(a) } });
  }
  return cases;
}

test('slice output matches the recorded golden results', () => {
  const actual = {};
  for (const [name, g] of Object.entries(fixtures)) {
    for (const c of casesFor(name, g)) actual[c.key] = summarize(engine.sliceMeshAtZ(g, c.plane, c.axis));
  }
  if (UPDATE || !fs.existsSync(GOLDEN_FILE)) {
    fs.mkdirSync(path.dirname(GOLDEN_FILE), { recursive: true });
    fs.writeFileSync(GOLDEN_FILE, JSON.stringify(actual, null, 1) + '\n');
    if (!UPDATE) assert.fail(`Golden file did not exist; recorded ${Object.keys(actual).length} cases. Review and commit ${path.relative(process.cwd(), GOLDEN_FILE)}.`);
    return;
  }
  const expected = JSON.parse(fs.readFileSync(GOLDEN_FILE, 'utf8'));
  const diffs = [];
  for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
    if (JSON.stringify(expected[key]) !== JSON.stringify(actual[key])) {
      diffs.push(`${key}\n    expected ${JSON.stringify(expected[key])}\n    actual   ${JSON.stringify(actual[key])}`);
    }
  }
  assert.equal(diffs.length, 0,
    `${diffs.length} slice result(s) changed. If the change is intended, run with UPDATE_GOLDEN=1 and commit the golden file.\n` +
    diffs.slice(0, 15).join('\n') + (diffs.length > 15 ? `\n  … and ${diffs.length - 15} more` : ''));
});

test('a 25 mm plate keeps its three Ø1 mm holes (tolerances scale with model size)', () => {
  const g = fixtures['plate-25-holes'];
  for (const z of [1, 6, 11]) {
    const res = engine.sliceMeshAtZ(g, z, 'Z');
    assert.equal(res.outerLoops.length, 1, `outer loops at Z=${z}`);
    assert.equal(res.meshHoles.length, 3, `holes at Z=${z}`);
  }
});

test('rings and separate islands are classified correctly', () => {
  const vase = fixtures['vase-180'];
  const vz = engine.sliceMeshAtZ(vase, 90, 'Z');
  assert.deepEqual([vz.outerLoops.length, vz.meshHoles.length], [1, 1], 'vase slice is one ring');

  const blocks = fixtures['two-blocks-220'];
  const bz = engine.sliceMeshAtZ(blocks, 25, 'Z');
  assert.deepEqual([bz.outerLoops.length, bz.meshHoles.length], [2, 0], 'two separate blocks give two islands');

  const torus = fixtures['torus-400'];
  const bb = torus.boundingBox;
  const tz = engine.sliceMeshAtZ(torus, (bb.min.z + bb.max.z) / 2, 'Z');
  assert.deepEqual([tz.outerLoops.length, tz.meshHoles.length], [1, 1], 'torus mid-plane is one ring');
});

test('outer loops are counter-clockwise and holes clockwise', () => {
  const res = engine.sliceMeshAtZ(fixtures['vase-180'], 90, 'Z');
  res.outerLoops.forEach(l => assert.ok(engine.signedPolygonArea(l) > 0, 'outer loop CCW'));
  res.meshHoles.forEach(l => assert.ok(engine.signedPolygonArea(l) < 0, 'hole CW'));
});

test('planes outside the model give an empty result', () => {
  const g = fixtures['sphere-400'];
  for (const [v, axis] of [[-5, 'Z'], [405, 'Z'], [-250, 'X'], [250, 'Y']]) {
    const res = engine.sliceMeshAtZ(g, v, axis);
    assert.deepEqual([res.outerLoops.length, res.meshHoles.length], [0, 0], `${axis}=${v}`);
  }
});

test('the same input always gives the same output (deterministic)', () => {
  const g = fixtures['dirty-torusknot-500'];
  const a = engine.sliceMeshAtZ(g, 100, 'Z');
  const b = engine.sliceMeshAtZ(g, 100, 'Z');
  assert.deepEqual(a, b);
});

test('slicing is scale-consistent for large models (same shape at 400 mm and 800 mm)', () => {
  const small = fixtures['torus-400'];
  const big = small.clone();
  big.scale(2, 2, 2);
  big.computeBoundingBox();
  const a = engine.sliceMeshAtZ(small, small.boundingBox.max.z / 2, 'Z');
  const b = engine.sliceMeshAtZ(big, big.boundingBox.max.z / 2, 'Z');
  assert.deepEqual([b.outerLoops.length, b.meshHoles.length], [a.outerLoops.length, a.meshHoles.length]);
  const area = r => r.outerLoops.reduce((s, l) => s + engine.signedPolygonArea(l), 0);
  assert.ok(Math.abs(area(b) / area(a) - 4) < 0.01, 'area scales with the square of the size');
});

test('a high-poly model (480k triangles) slices 30 planes quickly', () => {
  const g = new THREE.TorusKnotGeometry(1, 0.3, 2000, 120).toNonIndexed();
  g.scale(250, 250, 250);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const t = performance.now();
  for (let i = 0; i < 30; i++) engine.sliceMeshAtZ(g, bb.min.z + (bb.max.z - bb.min.z) * (i + 0.5) / 30, 'Z');
  const ms = performance.now() - t;
  // The old O(n²) engine needed ~3 s here; the bucketed engine ~0.1 s. Budget is generous for slow CI machines.
  assert.ok(ms < 2000, `took ${Math.round(ms)} ms`);
});
