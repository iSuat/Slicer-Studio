// Preview the Markdown docs the way GitHub shows them, before committing.
//
//   npm run docs:preview      then open http://127.0.0.1:8766
//
// Each .md file is rendered by GitHub's own Markdown API (same tables, alerts and
// links as on github.com), styled with GitHub's CSS, and Mermaid diagrams are drawn
// in the page. Needs an internet connection; the file text is sent to api.github.com
// (where it will be published anyway). Unauthenticated use allows 60 renders per hour;
// unchanged files are served from a cache. Set GITHUB_TOKEN to raise the limit.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8766;
const REPO_CONTEXT = 'iSuat/Slicer-Studio';
const SKIP_DIRS = new Set(['node_modules', 'Backup', '_to-remove', '.git', '.claude']);
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const cache = new Map();

function listMarkdown(dir = ROOT, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listMarkdown(full, out);
    else if (entry.name.toLowerCase().endsWith('.md')) out.push(path.relative(ROOT, full).split(path.sep).join('/'));
  }
  return out.sort((a, b) => (a.includes('/') - b.includes('/')) || a.localeCompare(b));
}

async function renderMarkdown(text) {
  const key = crypto.createHash('sha256').update(text).digest('hex');
  if (cache.has(key)) return cache.get(key);
  const headers = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'docs-preview', 'Content-Type': 'application/json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch('https://api.github.com/markdown', {
    method: 'POST', headers, body: JSON.stringify({ text, mode: 'gfm', context: REPO_CONTEXT })
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`GitHub API ${res.status} (renders left this hour: ${res.headers.get('x-ratelimit-remaining')}): ${body.slice(0, 200)}`);
  cache.set(key, body);
  return body;
}

function page(title, bodyHtml, files, current) {
  const nav = files.map(f => `<a href="/${f}"${f === current ? ' class="on"' : ''}>${f}</a>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title} · docs preview</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/github-markdown-css@5/github-markdown.min.css">
<style>
  body { margin: 0; display: flex; font-family: -apple-system, "Segoe UI", sans-serif; }
  nav { width: 220px; flex: none; padding: 16px; border-right: 1px solid #8884; position: sticky; top: 0; height: 100vh; overflow: auto; box-sizing: border-box; }
  nav b { display: block; margin-bottom: 8px; font-size: 13px; }
  nav a { display: block; padding: 4px 8px; border-radius: 6px; font-size: 13px; color: inherit; text-decoration: none; }
  nav a.on, nav a:hover { background: #8883; }
  main { flex: 1; min-width: 0; }
  .markdown-body { box-sizing: border-box; max-width: 1012px; margin: 0 auto; padding: 32px 45px; }
  @media (prefers-color-scheme: dark) { body { background: #0d1117; color: #e6edf3; } }
</style></head><body>
<nav><b>Docs preview</b>${nav}</nav>
<main><article class="markdown-body">${bodyHtml}</article></main>
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'default' });
  // GitHub returns Mermaid either as a placeholder section (JSON in data-json) or as a highlighted code block
  const source = block => block.matches('section')
    ? JSON.parse(block.querySelector('[data-json]').getAttribute('data-json')).data
    : block.querySelector('pre').textContent;
  const blocks = [...document.querySelectorAll('section[data-type="mermaid"], .highlight-source-mermaid')];
  for (const [i, block] of blocks.entries()) {
    try {
      const { svg } = await mermaid.render('mermaid-' + i, source(block));
      const div = document.createElement('div'); div.innerHTML = svg; div.style.textAlign = 'center';
      block.replaceWith(div);
    } catch (err) {
      block.insertAdjacentHTML('beforebegin', '<p style="color:#d1242f"><b>Mermaid error:</b> ' + String(err.message || err).replace(/</g, '&lt;') + '</p>');
    }
  }
</script></body></html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    const files = listMarkdown();
    if (!rel) { res.writeHead(302, { Location: '/README.md' }); res.end(); return; }
    const file = path.resolve(ROOT, rel);
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found: ' + rel); return;
    }
    if (rel.toLowerCase().endsWith('.md')) {
      const html = await renderMarkdown(fs.readFileSync(file, 'utf8'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(page(rel, html, files, rel));
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(String(err.message || err));
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`Docs preview: http://127.0.0.1:${PORT}  (Ctrl+C to stop)`));
