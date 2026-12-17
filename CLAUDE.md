# CLAUDE.md — working rules for AI assistants

Short rules only. Do not copy content from other docs into this file; link to them.

## Read first
- [VISION.md](VISION.md): what the project is, its promises and non-goals. Check every change against it.
- [ROADMAP.md](ROADMAP.md): known bugs, prioritized plans and past decisions. Plans live **only** there.
- [ARCHITECTURE.md](ARCHITECTURE.md): how the code works and where things are.

## Communication
- Talk to the user in **Turkish** unless asked otherwise.
- When the user asks to discuss first, do not modify files until the design is agreed.

## Code rules
- The app is `index.html` (HTML + CSS + one main `<script>`). Do not add a bundler or a build step for development (see ROADMAP D1).
- Find code by its section header (`// N. TITLE`) or function name, never by remembered line numbers.
- Report problems to the user with `showError(...)`, never with `alert()`.
- New user-visible text is written in English. (Once `T()` exists, wrap it: `T('English text')`; see ROADMAP D2.)
- Never simplify or decimate the model mesh (VISION promise 1).
- Any text that can come from the user (file names, model names, saved presets) must go through `escapeHtml()` before it is placed in `innerHTML`, or be set with `textContent`.
- Do not copy code from other slicer projects (ROADMAP D7).

## Before a larger edit of `index.html`
Copy it to `Backup/SlicerStudio-backup-vN.html`, where N is one higher than the highest existing number. Do not read or scan `Backup/` otherwise; it only holds old copies.

## After every code edit
Run the tests: `npm test` (about 15 s; `npm run test:fast` skips the browser test). All must pass.
- If a golden result changes, decide whether the change is intended. Only then run `npm run test:update-golden`, and tell the user which cases changed and why. Never re-record golden files just to make a failing test pass.
- New behaviour gets a test next to the existing ones (see [ARCHITECTURE.md §7](ARCHITECTURE.md#7-testing)).

For a browser check, serve the folder (local `<script src>` files and some browser APIs need it): `python -m http.server 8765 --bind 127.0.0.1`.

## Versions and docs
- Do not change the version (`APP_VERSION` in `index.html`, README badges) unless the user asks for a release. Release steps: [ARCHITECTURE.md §8](ARCHITECTURE.md#8-releases).
- When a ROADMAP item is finished, remove it from ROADMAP and add it to `CHANGELOG.md` under **Unreleased**.
- README is for end users only: no plans, no developer notes.
