// Helpers for tests: read index.html, find its main <script>, and pull individual functions / code ranges
// out of it so pure geometry code can be tested in Node without a browser.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const INDEX_HTML = path.join(ROOT, 'index.html');

function readIndexHtml(file = process.env.APP_HTML || INDEX_HTML) { // APP_HTML: check another copy (e.g. a backup)
  return fs.readFileSync(file, 'utf8');
}

function mainScript(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  return scripts[scripts.length - 1][1];
}

// Index just past the closing brace that matches the first '{' at or after `from`.
// Skips strings, template literals (including ${...}), and comments.
function matchBraceEnd(src, from) {
  let i = src.indexOf('{', from);
  if (i < 0) throw new Error('no opening brace');
  let depth = 0;
  const tplStack = []; // depth at which each open ${ started
  let mode = 'code';   // code | sq | dq | tpl | line | block
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (mode === 'line') { if (c === '\n') mode = 'code'; continue; }
    if (mode === 'block') { if (c === '*' && n === '/') { mode = 'code'; i++; } continue; }
    if (mode === 'sq' || mode === 'dq') {
      if (c === '\\') { i++; continue; }
      if ((mode === 'sq' && c === "'") || (mode === 'dq' && c === '"')) mode = 'code';
      continue;
    }
    if (mode === 'tpl') {
      if (c === '\\') { i++; continue; }
      if (c === '`') { mode = 'code'; continue; }
      if (c === '$' && n === '{') { tplStack.push(depth); depth++; i++; mode = 'code'; }
      continue;
    }
    // code
    if (c === '/' && n === '/') { mode = 'line'; i++; continue; }
    if (c === '/' && n === '*') { mode = 'block'; i++; continue; }
    if (c === "'") { mode = 'sq'; continue; }
    if (c === '"') { mode = 'dq'; continue; }
    if (c === '`') { mode = 'tpl'; continue; }
    if (c === '{') { depth++; continue; }
    if (c === '}') {
      depth--;
      if (tplStack.length && tplStack[tplStack.length - 1] === depth) { tplStack.pop(); mode = 'tpl'; continue; }
      if (depth === 0) return i + 1;
    }
  }
  throw new Error('unbalanced braces');
}

// Source text of a top-level `function name(...) {...}` (or `async function`).
function extractFunction(src, name) {
  const re = new RegExp(`(^|\\n)((?:async\\s+)?function\\s+${name}\\s*\\()`);
  const m = re.exec(src);
  if (!m) throw new Error(`function ${name} not found`);
  const start = m.index + m[1].length;
  return src.slice(start, matchBraceEnd(src, start + m[2].length));
}

// Source from `startText` up to the end of function `endFunctionName`.
function extractRange(src, startText, endFunctionName) {
  const start = src.indexOf(startText);
  if (start < 0) throw new Error(`"${startText}" not found`);
  const fnRe = new RegExp(`\\nfunction\\s+${endFunctionName}\\s*\\(`, 'g');
  fnRe.lastIndex = start;
  const m = fnRe.exec(src);
  if (!m) throw new Error(`function ${endFunctionName} not found after "${startText}"`);
  return src.slice(start, matchBraceEnd(src, m.index + m[0].length));
}

// Value of a top-level `const NAME = <number>;`
function extractNumberConst(src, name) {
  const m = new RegExp(`\\nconst\\s+${name}\\s*=\\s*([0-9.eE+-]+)\\s*;`).exec(src);
  if (!m) throw new Error(`const ${name} not found`);
  return Number(m[1]);
}

function loadVendor() {
  const THREE = require(path.join(ROOT, 'vendor', 'three', 'three.min.js'));
  const ClipperLib = require(path.join(ROOT, 'vendor', 'clipper-lib', 'clipper.js'));
  return { THREE, ClipperLib };
}

// The slice engine (sliceMeshAtZ + its helpers + Clipper classification) as callable functions,
// built from the current index.html (or another HTML file, for comparisons).
function loadSliceEngine(htmlFile) {
  const src = mainScript(readIndexHtml(htmlFile));
  const { THREE, ClipperLib } = loadVendor();
  const parts = [
    `const CLIPPER_SCALE = ${extractNumberConst(src, 'CLIPPER_SCALE')};`,
    extractFunction(src, 'signedPolygonArea'),
    extractFunction(src, 'ensurePolygonWinding'),
    extractFunction(src, 'toClipperPath'),
    extractFunction(src, 'fromClipperPath'),
    extractFunction(src, 'classifySliceLoopsWithClipper'),
  ];
  const hasHelpers = src.includes('const SLICE_TOL_REFERENCE_DIAG');
  parts.push(hasHelpers ? extractRange(src, 'const SLICE_TOL_REFERENCE_DIAG', 'sliceMeshAtZ') : extractFunction(src, 'sliceMeshAtZ'));
  const exportsList = ['sliceMeshAtZ', 'classifySliceLoopsWithClipper', 'signedPolygonArea'];
  if (hasHelpers) exportsList.push('getSliceTolerances');
  const body = parts.join('\n\n') + `\nreturn { ${exportsList.join(', ')} };`;
  return new Function('THREE', 'ClipperLib', body)(THREE, ClipperLib);
}

module.exports = { ROOT, INDEX_HTML, readIndexHtml, mainScript, extractFunction, extractRange, extractNumberConst, loadVendor, loadSliceEngine };
