# Save export and import (1.43)

Approved in conversation on 2026-12-10.

## Why

A Fracture Fest save lives only in one browser's `localStorage`. Clearing site data, switching from phone to desktop, or opening the artifact in another browser loses Career stars, Rider Rank, credits and records. Players need a way to carry the save over. Roadmap item 5.3 in `HANDOFF-UPGRADES-1.40k.md`.

## Goals

- Move a save between devices and browsers, inside the artifact viewer as well as the offline file.
- Never lose a save by accident: show what a save holds, and ask before replacing anything.

Non-goals: cloud sync, merging two saves, partial imports.

Anti-goals: an import that can break the game (bad data written to storage), or one that silently overwrites progress.

## Approaches

1. **File only** (the roadmap's version): download and upload a JSON file. It fails where the viewer blocks downloads or file pickers.
2. **Code only:** a text block to copy and paste. It works everywhere, but it's clumsy for big saves.
3. **Both (picked):** the same data as a file or as a code. The file is the easy path; the code is the fallback that always works.

## Design

- **Where:** a "Your save" row at the end of the Settings pane (`#pause-settings`) with three buttons: **Save to file**, **Copy save code** and **Load save**. Keyboard, mouse, touch and controller all work, as in the rest of the pause menu.
- **What it holds:** every `localStorage` key starting with `ff-`, except device-specific ones: `ff-settings-v1` (graphics, sound, captions, motion). My call: a phone and a desktop want different settings.
- **Format:** JSON `{ game: 'fracture-fest', version: 1, exported: ISO time, app: version, keys: { 'ff-…': string } }`.
  - The file is named `fracture-fest-save-YYYY-MM-DD.json` and delivered the same way as clips (the viewer's downloads capability, else an `<a download>`).
  - The code is the same JSON, base64 (UTF-8 safe), prefixed `FFSAVE1:`. It's shown in a read-only text box, selected, and copied to the clipboard where allowed.
- **Load:** a panel with a paste box and a **Choose file** button (only shown where a file picker works).
  - Validation: `game` and `version` match; every key starts with `ff-`, isn't the settings key, and its value is a string under 512 KB; total size is under 4 MB. Anything else is refused with a plain reason.
  - A summary from the incoming data, such as "Career ★34 · Rank 7 · 1,240 credits · saved 10 Dec 2026", then **Replace this device's save** or **Cancel**.
  - On confirm: remove this device's `ff-` keys (except settings), write the imported ones, reload the page.
- **Tests:** a new acceptance test round-trips a save (export from one page, import into a fresh one, check stars, credits and rank), and checks that a bad code is refused with storage untouched.

## Left to the builder

The exact wording and layout within the pause pane, and which summary numbers to show when a save has no Career or Rank yet.
