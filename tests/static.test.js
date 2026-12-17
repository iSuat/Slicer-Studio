// Static checks on the source files (Node, no browser):  node --test tests/static.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, readIndexHtml, mainScript } = require('./lib/app-source');

const html = readIndexHtml();
const script = mainScript(html);
// HTML outside <script> blocks (markup only)
const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

test('main script has valid JavaScript syntax', () => {
  assert.doesNotThrow(() => new Function(script));
});

test('every local <img src> and the sample files exist', () => {
  const srcs = [...markup.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].map(m => m[1]).filter(s => !/^(https?:|data:)/i.test(s));
  assert.ok(srcs.length > 0);
  for (const src of srcs) assert.ok(fs.existsSync(path.join(ROOT, src)), `missing image: ${src}`);
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'samples', 'samples.js'), 'utf8'), ctx);
  const data = ctx.window.APP_SAMPLES;
  const cards = [...markup.matchAll(/data-sample="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(cards, Array.from(data.samples, s => s.id), 'opening screen cards match samples/samples.js');
  for (const s of data.samples) assert.ok(data.meshes[s.mesh], `${s.id}: mesh "${s.mesh}" missing`);
});

test('every <script src> is a local file that exists (no CDN at runtime)', () => {
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map(m => m[1]);
  assert.ok(srcs.length > 0);
  for (const src of srcs) {
    assert.ok(!/^(https?:)?\/\//i.test(src), `remote script: ${src}`);
    assert.ok(fs.existsSync(path.join(ROOT, src)), `missing file: ${src}`);
  }
});

test('nothing else is loaded from the internet when the page opens', () => {
  const remote = [
    ...markup.matchAll(/<(?:img|link|iframe|video|audio|source)\b[^>]*\b(?:src|href)="((?:https?:)?\/\/[^"]+)"/gi),
    ...html.matchAll(/<img\b[^>]*\bsrc="((?:https?:)?\/\/[^"]+)"/gi), // images inside script templates too
    ...html.matchAll(/url\(\s*['"]?((?:https?:)?\/\/[^'")]+)/gi),
    ...html.matchAll(/@import\s+['"]((?:https?:)?\/\/[^'"]+)/gi),
  ].map(m => m[1]);
  assert.deepEqual([...new Set(remote)], [], 'remote resources found');
});

test('every element id used by the script exists, and no id is duplicated', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  assert.deepEqual([...new Set(dup)], [], 'duplicate ids');
  const idSet = new Set(ids);
  const used = [...new Set([...script.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]))];
  assert.deepEqual(used.filter(id => !idSet.has(id)), [], 'ids used in the script but missing from the page');
});

test('no empty catch blocks (errors must be handled or at least logged)', () => {
  const empty = [...script.matchAll(/catch\s*(\([^)]*\))?\s*\{\s*\}/g)].map(m => m[0]);
  assert.deepEqual(empty, []);
});

test('language packs have the same keys and list lengths', () => {
  const ctx = { window: {} };
  vm.createContext(ctx);
  const localeFiles = fs.readdirSync(path.join(ROOT, 'locales')).filter(f => f.endsWith('.js'));
  localeFiles.forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'locales', f), 'utf8'), ctx, { filename: f }));
  const packs = ctx.window.APP_LOCALES;
  assert.ok(packs && packs.en, 'English pack missing');

  const shape = (o, p = '') => Object.entries(o).flatMap(([k, v]) => {
    if (Array.isArray(v)) return [`${p}${k}[${v.length}]`];
    if (v && typeof v === 'object') return shape(v, `${p}${k}.`);
    return [`${p}${k}`];
  });
  const en = shape(packs.en);
  for (const [lang, pack] of Object.entries(packs)) {
    if (lang === 'en') continue;
    const other = shape(pack);
    assert.deepEqual(other.filter(k => !en.includes(k)), [], `${lang}: keys not in English`);
    assert.deepEqual(en.filter(k => !other.includes(k)), [], `${lang}: missing keys`);
  }
});

test('the version shown in the app matches the README badges', () => {
  const badge = /const APP_VERSION = '([0-9.]+)';/.exec(script);
  assert.ok(badge, 'APP_VERSION not found in index.html');
  assert.doesNotMatch(markup, /beta\s+[0-9]+\.[0-9]/, 'version written in the page markup instead of APP_VERSION');
  for (const readme of ['README.md', 'README.tr.md']) {
    const txt = fs.readFileSync(path.join(ROOT, readme), 'utf8');
    const m = /badge\/version-([0-9.]+)--beta/.exec(txt);
    assert.ok(m, `version badge not found in ${readme}`);
    assert.equal(m[1], badge[1], `${readme} version`);
  }
});

test('the app name and repository link are written in one place only (ROADMAP D9)', () => {
  const name = /const APP_NAME = '([^']+)';/.exec(script);
  const repo = /const APP_REPO_URL = '([^']+)';/.exec(script);
  assert.ok(name && repo, 'APP_NAME / APP_REPO_URL not found');
  const sources = { 'index.html': html };
  for (const f of fs.readdirSync(path.join(ROOT, 'locales')).filter(f => f.endsWith('.js'))) {
    sources[`locales/${f}`] = fs.readFileSync(path.join(ROOT, 'locales', f), 'utf8');
  }
  for (const [file, text] of Object.entries(sources)) {
    const expected = file === 'index.html' ? 1 : 0;
    assert.equal(text.split(name[1]).length - 1, expected, `${file}: app name written outside APP_NAME`);
    assert.equal(text.split(repo[1]).length - 1, expected, `${file}: repository link written outside APP_REPO_URL`);
  }
});
