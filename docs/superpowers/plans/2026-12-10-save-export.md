# Save Export and Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a player carry their Fracture Fest save to another device or browser, as a file or a pasteable code.

**Architecture:** A new self-contained module `src/58d-save.js` (concatenated after `58c-scars.js` by `tools/build.mjs`) holds the pure functions (collect, encode, decode, validate, summarise, apply) and wires a "Your save" row in the Settings pane of `#pause`. File delivery reuses the replay's download route, exposed as `Replay.deliverFile`. One acceptance test round-trips a save through two fresh pages.

**Tech Stack:** Plain browser JS in the concatenated build, `localStorage`, Playwright acceptance tests.

**Spec:** `docs/superpowers/specs/2026-12-10-save-export-design.md`

## Global Constraints

- Keys exported: every `localStorage` key starting with `ff-`, except `ff-settings-v1`.
- Format: `{ game: 'fracture-fest', version: 1, exported: <ISO time>, app: <application-version>, keys: { 'ff-…': string } }`.
- Code: `FFSAVE1:` followed by base64 of the UTF-8 JSON. File: `fracture-fest-save-YYYY-MM-DD.json`.
- Limits: each value is a string under 512 KB; the whole save is under 4 MB.
- No runtime network calls; one offline `index.html`; keyboard, mouse, touch and controller parity; check desktop and phone with `tools/tour.js`.

## Review Focus

- A code pasted with whitespace or line breaks around or inside it should still load. Test: decode tolerates surrounding and embedded whitespace.
- A code from a newer save version should be refused with "made by a newer version", not loaded half-way. Test: `version: 2` is refused and storage is untouched.
- A save with no Career, Rank or credits yet should still summarise (show "fresh save" parts as 0, not NaN). Test: the summary of `{}` keys has no `NaN` and no `undefined`.
- A malformed or truncated code must leave this device's save exactly as it was. Test: a truncated code is refused and every `ff-` key is unchanged.
- Settings must survive an import. Test: after import, `ff-settings-v1` still holds this device's value.

---

### Task 1: Save module, Settings row and acceptance test

**Files:**
- Create: `src/58d-save.js`
- Modify: `src/00-head.html` (markup in `#pause-settings` before `.pause-controls`; styles next to the `#pause` rules)
- Modify: `src/57-replay.js` (export `deliverFile: deliverClip` from the `Replay` object)
- Modify: `src/60-game.js` (`window.FF` gains `SaveFile`)
- Test: `tools/tests/save-transfer.js`

**Interfaces:**
- Produces `SaveFile` (global, on `FF.SaveFile`):
  - `collect(): {game, version, exported, app, keys}`
  - `encode(save): string` gives the `FFSAVE1:` code.
  - `decode(text: string): {ok: true, save} | {ok: false, reason: string}` accepts a code or raw JSON (file contents), ignores whitespace and validates per the Global Constraints.
  - `summary(save): string`, for example `Career ★34 · Rank 7 · 1,240 credits · saved 10 Dec 2026`: stars are the sum of `ff-career-v1.stars`, Rank is `Rank.index(xp) + 1` from `ff-rank-v1.xp`, credits come from `ff-safety-gear-v1.credits`.
  - `apply(save): void` removes this device's `ff-` keys except settings, writes the imported keys, then `location.reload()`.

- [ ] **Step 1: Write `tools/tests/save-transfer.js`.** Page A seeds `ff-career-v1` `{stars:{<two real contract ids>:3, …}}` (stars sum to 4), `ff-rank-v1` `{xp:980}`, `ff-safety-gear-v1` `{credits:1240,…}` and `ff-settings-v1` A. It opens Settings, clicks **Copy save code** and reads the code from `#save-code`. Page B starts fresh with settings B, opens **Load save**, pastes the code, and checks that `#save-summary` contains `★4`, `1,240 credits` and `Rank`. It clicks **Replace**, waits for the reload and asserts:
  - the career, rank and gear keys equal page A's
  - `ff-settings-v1` is still B
  - Review Focus: a truncated code, `version: 2`, a non-`ff-` key and a code wrapped in whitespace each behave as listed
  - no page errors
- [ ] **Step 2: Build and run it.** `node tools/build.mjs && node tools/tests/save-transfer.js` should FAIL because `#save-code` is missing.
- [ ] **Step 3: Implement.** Write `src/58d-save.js` with the interface above. Add the markup:
  - in `#pause-settings`, a `.save-row` with buttons `#save-file`, `#save-copy` and `#save-load`
  - a collapsible `#save-panel` holding a read-only `textarea#save-code`, a `textarea#save-paste`, `#save-pick` (a file input behind a button) and `#save-summary`
  - `#save-replace` and `#save-cancel` buttons, plus `#save-msg` for status text

  Behaviour:
  - Copy fills and selects `#save-code`, then tries `navigator.clipboard.writeText` and says "Copied", or "Select and copy the code" if the clipboard is refused.
  - Save to file uses `Replay.deliverFile(new Blob([json]), name)` and falls back to showing the code if that throws.
  - Load shows the paste box. Input runs `decode`, then shows the summary or the reason, and enables Replace only on success.
- [ ] **Step 4: Run the test** (it should print `save-transfer: PASS`), then check desktop and phone with `node tools/tour.js desktop|phone` on the Settings pane.
- [ ] **Step 5: Commit.**
