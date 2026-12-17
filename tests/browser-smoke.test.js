// Browser smoke test: opens the real app in headless Chromium and runs the whole pipeline.
//
//   npx playwright install chromium     (once)
//   node --test tests/browser-smoke.test.js
//   UPDATE_GOLDEN=1 node --test tests/browser-smoke.test.js   (re-record after an intended change)
//
// Checks: the page opens without errors and without any internet request; fixtures load through the
// app's own importer; Stacked / Interlocked / Radial (plus Hollow and Dowels) produce the recorded
// parts (tests/golden/pipeline.json); DXF / SVG / EPS / ZIP / 3MF / STL exports work; file-name XSS and
// truncated STL files are handled.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { ROOT } = require('./lib/app-source');

let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { chromium = null; }

const GOLDEN_FILE = path.join(__dirname, 'golden', 'pipeline.json');
const UPDATE = !!process.env.UPDATE_GOLDEN;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.css': 'text/css' };

function startServer() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

test('app runs end to end in a real browser', { skip: chromium ? false : 'playwright is not installed (npm install)' }, async (t) => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const externalRequests = [], pageErrors = [], consoleErrors = [];
  page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) externalRequests.push(r.url()); });
  page.on('pageerror', e => pageErrors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  try {
    await page.goto(`${base}/index.html`);
    await page.waitForFunction(() => typeof runSlicer === 'function' && typeof THREE !== 'undefined' && typeof ClipperLib !== 'undefined');
    await page.addScriptTag({ path: path.join(__dirname, 'lib', 'fixtures.js') });

    await t.test('page opens offline-ready (no internet requests, no errors)', () => {
      assert.deepEqual(externalRequests, []);
      assert.deepEqual(pageErrors, []);
    });

    await t.test('the opening screen shows on start and closes with the × button', async () => {
      assert.equal(await page.isVisible('#splashScreen'), true);
      const thumbsOk = await page.$$eval('.splash-sample img', imgs => imgs.map(i => i.complete && i.naturalWidth > 0));
      assert.deepEqual(thumbsOk, [true, true, true], 'sample thumbnails load');
      await page.click('#btnSplashClose');
      assert.equal(await page.isVisible('#splashScreen'), false);
    });

    await t.test('pipeline output matches the recorded golden results', async () => {
      const actual = await page.evaluate(async () => {
        const fixtures = window.buildTestFixtures(THREE);
        const names = ['torus-400', 'vase-180', 'two-blocks-220', 'plate-25-holes'];
        const r3 = v => Math.round(v * 1000) / 1000;
        async function digest() {
          const all = [...computedSlices, ...computedWasherSlices];
          const data = all.map(s => [s.id,
            ...[s.outerLoops, s.meshHoles, s.hollowHoles || [], s.dowelHoles || []].map(ls => (ls || []).map(l => l.map(p => [r3(p.x), r3(p.y)])))]);
          const bytes = new TextEncoder().encode(JSON.stringify(data));
          const h = await crypto.subtle.digest('SHA-256', bytes);
          const hash = [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
          const dowelHoles = computedSlices.reduce((n, s) => n + (s.dowelHoles || []).length, 0);
          return { parts: computedSlices.length, washers: computedWasherSlices.length, dowelHoles, sheets: lastGeneratedSheetsData.sheets.length, hash };
        }
        const set = (id, v) => { const el = document.getElementById(id); if (el.type === 'checkbox') el.checked = v; else el.value = v; };
        const out = {};
        for (const name of names) {
          await applyLoadedModelFile(new File([window.geometryToBinaryStl(fixtures[name])], `${name}.stl`));
          const runs = [
            ['stacked', () => { set('modeSelect', 'stacked'); set('chkHollow', false); set('chkDowels', false); }],
            ['stacked+hollow', () => { set('modeSelect', 'stacked'); set('chkHollow', true); set('chkDowels', false); }],
            // The default dowel sits at (0, 0), which is empty space in these models: use the app's automatic placement
            ['stacked+dowels', () => { set('modeSelect', 'stacked'); set('chkHollow', false); runSlicer(); document.getElementById('btnAutoDowel').click(); setDowelEditMode(false); }],
            ['waffle', () => { set('modeSelect', 'waffle'); set('chkHollow', false); set('chkDowels', false); }],
            ['radial', () => { set('modeSelect', 'radial'); }],
          ];
          for (const [label, apply] of runs) {
            apply();
            runSlicer();
            out[`${name}|${label}`] = await digest();
          }
        }
        set('modeSelect', 'stacked'); set('chkHollow', false); set('chkDowels', false);
        return out;
      });

      if (UPDATE || !fs.existsSync(GOLDEN_FILE)) {
        fs.mkdirSync(path.dirname(GOLDEN_FILE), { recursive: true });
        fs.writeFileSync(GOLDEN_FILE, JSON.stringify(actual, null, 1) + '\n');
        if (!UPDATE) assert.fail(`Golden file did not exist; recorded ${Object.keys(actual).length} cases. Review and commit it.`);
        return;
      }
      const expected = JSON.parse(fs.readFileSync(GOLDEN_FILE, 'utf8'));
      const diffs = [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
        .filter(k => JSON.stringify(expected[k]) !== JSON.stringify(actual[k]))
        .map(k => `${k}\n    expected ${JSON.stringify(expected[k])}\n    actual   ${JSON.stringify(actual[k])}`);
      assert.equal(diffs.length, 0, `${diffs.length} pipeline result(s) changed. If intended, run with UPDATE_GOLDEN=1 and commit the golden file.\n${diffs.join('\n')}`);
    });

    await t.test('Hollow and Dowels actually change the parts', () => {
      const g = JSON.parse(fs.readFileSync(GOLDEN_FILE, 'utf8'));
      assert.notEqual(g['torus-400|stacked+hollow'].hash, g['torus-400|stacked'].hash, 'hollow changes the torus');
      assert.notEqual(g['two-blocks-220|stacked+hollow'].hash, g['two-blocks-220|stacked'].hash, 'hollow changes the blocks');
      for (const name of ['torus-400', 'two-blocks-220']) {
        assert.ok(g[`${name}|stacked+dowels`].dowelHoles > 0, `${name}: automatic dowels drill holes`);
      }
    });

    await t.test('every technique produces parts', async () => {
      const counts = await page.evaluate(async () => {
        const g = window.buildTestFixtures(THREE)['vase-180'];
        await applyLoadedModelFile(new File([window.geometryToBinaryStl(g)], 'vase.stl'));
        const res = {};
        for (const m of ['stacked', 'waffle', 'radial']) { document.getElementById('modeSelect').value = m; runSlicer(); res[m] = computedSlices.length; }
        document.getElementById('modeSelect').value = 'stacked'; runSlicer();
        return res;
      });
      for (const [m, n] of Object.entries(counts)) assert.ok(n > 0, `${m} produced no parts`);
    });

    await t.test('sheet exports (DXF / SVG / EPS) are well formed', async () => {
      const out = await page.evaluate(() => {
        const { sheets, sheetW, sheetH } = generateSheetsData();
        return {
          sheets: sheets.length,
          dxf: buildSheetContentByFormat(sheets[0], sheetW, sheetH, 'dxf').content,
          svg: buildSheetContentByFormat(sheets[0], sheetW, sheetH, 'svg').content,
          eps: buildSheetContentByFormat(sheets[0], sheetW, sheetH, 'eps').content,
        };
      });
      assert.ok(out.sheets > 0);
      assert.match(out.dxf, /^0\r?\nSECTION/);
      assert.match(out.dxf, /AC1009/);
      assert.match(out.dxf, /OUTER_CUT/);
      assert.match(out.dxf, /0\r?\nEOF\s*$/);
      assert.match(out.svg, /^<\?xml|^<svg/);
      assert.match(out.svg, /<\/svg>\s*$/);
      assert.match(out.eps, /^%!PS-Adobe/);
    });

    await t.test('ZIP, 3MF and STL downloads are produced', async () => {
      const grab = async (trigger) => {
        const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(trigger)]);
        const file = await dl.path();
        return { name: dl.suggestedFilename(), bytes: fs.readFileSync(file) };
      };
      const zip = await grab(() => document.getElementById('btnExportZip').click());
      assert.match(zip.name, /\.zip$/);
      assert.equal(zip.bytes.subarray(0, 2).toString(), 'PK');

      const m3f = await grab(() => export3DSlices3MF());
      assert.match(m3f.name, /\.3mf$/);
      assert.equal(m3f.bytes.subarray(0, 2).toString(), 'PK');
      assert.ok(m3f.bytes.includes(Buffer.from('3D/3dmodel.model')), '3MF contains the model part');

      const stl = await grab(() => export3DSlicesSTL());
      assert.match(stl.name, /\.stl$/);
      const tris = stl.bytes.readUInt32LE(80);
      assert.ok(tris > 0);
      assert.equal(stl.bytes.length, 84 + tris * 50, 'binary STL size matches its triangle count');
    });

    await t.test('a file name with HTML is shown as text, not run', async () => {
      const res = await page.evaluate(async () => {
        const g = window.buildTestFixtures(THREE)['plate-25-holes'];
        await applyLoadedModelFile(new File([window.geometryToBinaryStl(g)], '<img src=x onerror=window.__xss=1>.stl'));
        await new Promise(r => setTimeout(r, 200));
        return { xss: typeof window.__xss, text: document.getElementById('sbModel').textContent };
      });
      assert.equal(res.xss, 'undefined');
      assert.ok(res.text.includes('<img src=x'), 'name visible as plain text');
    });

    await t.test('a truncated STL is rejected and the current model is kept', async () => {
      const res = await page.evaluate(async () => {
        const buf = window.geometryToBinaryStl(window.buildTestFixtures(THREE)['torus-400']);
        const before = document.getElementById('dimX').value;
        let message = null;
        try { await applyLoadedModelFile(new File([buf.slice(0, 5000)], 'broken.stl')); } catch (e) { message = e.message; }
        return { message, before, after: document.getElementById('dimX').value };
      });
      assert.match(res.message || '', /incomplete/i);
      assert.equal(res.after, res.before);
    });

    await t.test('each sample opens with its technique and settings', async () => {
      await page.click('#brandLogo');
      assert.equal(await page.isVisible('#splashScreen'), true, 'logo reopens the opening screen');
      const expected = { 'chair-stacked': 'stacked', 'chair-interlocked': 'waffle', 'lamp-radial': 'radial' };
      for (const [id, mode] of Object.entries(expected)) {
        if (!(await page.isVisible('#splashScreen'))) await page.click('#brandLogo');
        await page.click(`.splash-sample[data-sample="${id}"]`);
        if (await page.isVisible('#confirmModal')) await page.click('#btnConfirmOk');
        await page.waitForFunction(() => !document.getElementById('splashScreen').classList.contains('open'));
        const res = await page.evaluate(() => ({
          mode: document.getElementById('modeSelect').value,
          name: document.getElementById('presetSelect').selectedOptions[0].textContent,
          parts: computedSlices.length,
          holes: Object.keys(partCenterHoles).length,
          history: undoHistoryStack.length
        }));
        assert.equal(res.mode, mode, id);
        assert.ok(res.parts > 0, id + ' produced parts');
        assert.ok(!/rear|cone/i.test(res.name), id + ' name');
        assert.equal(res.history, 1, id + ' starts a fresh undo history');
        if (id === 'lamp-radial') assert.equal(res.holes, 5, 'lamp keeps its ring center holes');
      }
    });

    await t.test('dropping a file asks before replacing, then opens it; other files are refused', async () => {
      const res = await page.evaluate(async () => {
        const buf = window.geometryToBinaryStl(window.buildTestFixtures(THREE)['sphere-400']);
        const drop = (file) => {
          const dt = new DataTransfer();
          dt.items.add(file);
          const target = document.querySelector('canvas');
          for (const type of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
        };
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        const out = {};
        const dt = new DataTransfer();
        dt.items.add(new File([buf], 'ball.stl'));
        document.querySelector('canvas').dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
        out.overlay = document.getElementById('dropOverlay').classList.contains('open');
        drop(new File([buf], 'ball.stl'));
        await wait(50);
        out.overlayAfter = document.getElementById('dropOverlay').classList.contains('open');
        out.asked = isConfirmOpen();
        document.getElementById('btnConfirmCancel').click();
        await wait(50);
        out.keptOld = document.getElementById('presetSelect').selectedOptions[0].textContent;
        drop(new File([buf], 'ball.stl'));
        await wait(50);
        document.getElementById('btnConfirmOk').click();
        for (let i = 0; i < 100 && document.getElementById('presetSelect').selectedOptions[0].textContent !== 'ball.stl'; i++) await wait(50);
        out.opened = document.getElementById('presetSelect').selectedOptions[0].textContent;
        out.keptTechnique = document.getElementById('modeSelect').value;
        out.holesCleared = Object.keys(partCenterHoles).length === 0 && Object.keys(waffleRibOffsets).length === 0;

        showSplash();
        drop(new File([buf], 'ball2.stl'));
        await wait(50);
        document.getElementById('btnConfirmOk').click();
        for (let i = 0; i < 100 && isSplashOpen(); i++) await wait(50);
        out.fromSplashTechnique = document.getElementById('modeSelect').value;

        const before = document.getElementById('presetSelect').selectedOptions[0].textContent;
        drop(new File(['hello'], 'notes.txt'));
        await wait(50);
        out.refusedKeepsModel = document.getElementById('presetSelect').selectedOptions[0].textContent === before && !isConfirmOpen();
        return out;
      });
      assert.equal(res.overlay, true, 'grey drop overlay while dragging');
      assert.equal(res.overlayAfter, false);
      assert.equal(res.asked, true, 'asks before replacing a loaded model');
      assert.equal(res.keptOld, 'Lamp', 'Cancel keeps the current model');
      assert.equal(res.opened, 'ball.stl');
      assert.equal(res.keptTechnique, 'radial', 'a drop in the workspace keeps the current settings');
      assert.equal(res.holesCleared, true, 'per-part edits of the old model are cleared');
      assert.equal(res.fromSplashTechnique, 'stacked', 'a file opened from the opening screen starts with the standard settings');
      assert.equal(res.refusedKeepsModel, true);
      await page.evaluate(() => { document.getElementById('errorToast').style.display = 'none'; });
    });

    await t.test('a tall model opened after a small one is viewed from above, not from under the bed', async () => {
      const camZ = await page.evaluate(async () => {
        const small = window.geometryToBinaryStl(new THREE.BoxGeometry(40, 40, 40).toNonIndexed());
        await openModelFile(new File([small], 'small.stl'), false);
        const tall = window.geometryToBinaryStl(new THREE.CylinderGeometry(100, 100, 900, 48).rotateX(Math.PI / 2).toNonIndexed());
        await openModelFile(new File([tall], 'tall.stl'), false);
        return camera.position.z - orbit.target.z;
      });
      assert.ok(camZ > 0, 'camera is above the model center (got ' + camZ + ')');
    });

    await t.test('Lay Flat shows the raw model and leaving it restores the view', async () => {
      const res = await page.evaluate(() => {
        setTool('layFlat');
        const during = { raw: isInspectingRawModel, slices: slicesGroup.visible };
        setTool('select');
        return { during, after: { raw: isInspectingRawModel, slices: slicesGroup.visible } };
      });
      assert.deepEqual(res.during, { raw: true, slices: false });
      assert.deepEqual(res.after, { raw: false, slices: true });
    });

    await t.test('sheet ruler measures a line and the distance between two corners', async () => {
      // A narrow window makes the sheet box taller than the (square) sheet: the ruler must still hit the drawing
      const oldViewport = page.viewportSize();
      await page.setViewportSize({ width: 900, height: 1000 });
      const res = await page.evaluate(async () => {
        const opening = openSample('lamp-radial');
        await new Promise(r => setTimeout(r, 50));
        if (isConfirmOpen()) closeConfirm(true);
        await opening;
        await new Promise(r => setTimeout(r, 300));
        openSheetLightbox(0);
        setMeasureMode(true);
        const out = {};
        for (const zoom of [1, 8]) {
          lightboxZoom = zoom; lightboxPanX = 0; lightboxPanY = 0; applyLightboxTransform();
          const geo = getMeasureGeometry(), map = getSheetScreenMap();
          const toS = p => ({ x: map.left + p.x * map.sx, y: map.top + p.y * map.sy });
          const vr = document.getElementById('lightboxViewport').getBoundingClientRect();
          const inView = p => { const q = toS(p); return q.x > vr.left + 20 && q.x < vr.right - 20 && q.y > vr.top + 20 && q.y < vr.bottom - 20; };
          let best = null;
          geo.polylines.forEach(pl => { for (let i = 1; i < pl.length; i++) {
            const L = Math.hypot(pl[i].x - pl[i - 1].x, pl[i].y - pl[i - 1].y);
            const m = { x: (pl[i].x + pl[i - 1].x) / 2, y: (pl[i].y + pl[i - 1].y) / 2 };
            if (inView(m) && (!best || L > best.L)) best = { L, m, a: pl[i - 1], b: pl[i] };
          } });
          handleMeasureClick(toS(best.m).x + 1, toS(best.m).y + 1);
          const line = document.getElementById('measureReadout').textContent;
          handleMeasureClick(toS(best.a).x + 2, toS(best.a).y - 2);
          handleMeasureClick(toS(best.b).x - 2, toS(best.b).y + 2);
          const dist = document.getElementById('measureReadout').textContent;
          handleMeasureClick(vr.left + 3, vr.top + 3);
          const cleared = document.getElementById('measureReadout').textContent;
          const svgEl = document.querySelector('#lightboxStage svg');
          const pt = svgEl.createSVGPoint(); pt.x = best.a.x; pt.y = best.a.y;
          const real = pt.matrixTransform(svgEl.getScreenCTM());
          const mapError = Math.hypot(toS(best.a).x - real.x, toS(best.a).y - real.y);
          const sw = parseFloat(getComputedStyle(document.querySelector('#lightboxStage svg path[fill-rule="evenodd"]')).strokeWidth) * zoom;
          out[zoom] = { line, dist, cleared, expect: best.L.toFixed(2), screenStroke: +sw.toFixed(2), mapError };
        }
        closeSheetLightbox();
        return out;
      });
      if (oldViewport) await page.setViewportSize(oldViewport);
      for (const zoom of ['1', '8']) {
        const r = res[zoom];
        assert.equal(r.line, 'Line: ' + r.expect + ' mm', 'line length at zoom ' + zoom);
        assert.match(r.dist, new RegExp('^Distance: ' + r.expect.replace('.', '\\.') + ' mm'), 'corner distance at zoom ' + zoom);
        assert.equal(r.cleared, 'Click a line or a point');
        assert.ok(r.mapError < 0.5, 'ruler lands on the drawn line at zoom ' + zoom + ' (off by ' + r.mapError + ' px)');
        assert.equal(r.screenStroke, 1.35, 'line width on screen stays the same at zoom ' + zoom);
      }
    });

    await t.test('New project asks first and keeps the work when cancelled', async () => {
      const res = await page.evaluate(async () => {
        const p = startNewProject();
        await new Promise(r => setTimeout(r, 50));
        const asked = isConfirmOpen() && document.getElementById('confirmTitle').textContent;
        closeConfirm(false);
        await p;
        return { asked, stillLoaded: !!ghostMesh };
      });
      assert.equal(res.asked, 'Start a new project?');
      assert.ok(res.stillLoaded);
    });

    await t.test('app name is filled in from APP_NAME', async () => {
      const res = await page.evaluate(() => ({
        name: APP_NAME,
        title: document.title,
        brand: document.querySelector('.brand-title [data-app-name]').textContent,
        repo: document.getElementById('btnGithubLink').href
      }));
      assert.ok(res.name);
      assert.equal(res.title, res.name);
      assert.equal(res.brand, res.name);
      assert.match(res.repo, /^https:\/\/github\.com\//);
    });

    await t.test('settings saved under the old name-based keys are kept after the move', async () => {
      await page.evaluate(() => {
        localStorage.clear();
        localStorage.setItem('openslicer_lang', 'tr');
        localStorage.setItem('openslicer_mfg_presets', JSON.stringify([{ val: '600,400,4', label: '600x400x4mm (Custom)' }]));
      });
      await page.reload();
      await page.waitForFunction(() => typeof runSlicer === 'function');
      const res = await page.evaluate(() => ({
        lang: localStorage.getItem('app.lang'),
        presets: localStorage.getItem('app.mfgPresets'),
        oldLang: localStorage.getItem('openslicer_lang'),
        oldPresets: localStorage.getItem('openslicer_mfg_presets'),
        currentLang
      }));
      await page.evaluate(() => localStorage.clear());
      assert.equal(res.lang, 'tr');
      assert.equal(res.currentLang, 'tr');
      assert.match(res.presets || '', /600,400,4/);
      assert.equal(res.oldLang, null);
      assert.equal(res.oldPresets, null);
    });

    await t.test('no errors and still no internet requests after all of the above', () => {
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(consoleErrors, []);
      assert.deepEqual(externalRequests, []);
    });
  } finally {
    await browser.close();
    server.close();
  }
});
