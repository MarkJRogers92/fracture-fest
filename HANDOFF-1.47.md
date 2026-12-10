# Fracture Fest 1.47 | Polish pass

A polish pass on the Wardrobe (1.45) and the Medical File (1.46), driven by a fresh-save playtest and a performance check. It fixes the two rough edges 1.46 left open, plus what the playtest and the measurements turned up. Design: `docs/superpowers/specs/2026-12-10-polish-1.47-design.md`. Plan: `docs/superpowers/plans/2026-12-10-polish-1.47.md`.

## What the playtest and the measurements found

- **Fresh save, three Arcade runs, then the shop, the Wardrobe and the Medical File**, on a 1280 × 720 desktop and an iPhone 13. No console errors.
- **Achievements arrived quietly.** A run's achievement got one plain line on the report. Ones granted from an older save (opening the shop or the file) arrived with no sign at all.
- **The desktop title wrapped.** The four action buttons needed 533 px in a 529 px row, so Medical File sat alone on a second row at every desktop size, and the Daily Shift card was cut short at 1280 × 720.
- **A full outfit costs nothing measurable.** With the crown, the rocket pack and Thermal Amber on, during a crash on iPhone 13: about 260 draw calls, about 305 k triangles and 7.1–7.8 ms a frame, the same as without.
- **The web build downloaded both showpieces for everyone.** `models/crown.json` (125 KB) and `models/rocket-pack.json` (183 KB), plus their textures, loaded at boot even with neither item owned. `game.js` itself grew 14 KB gzipped since 1.44, for the Wardrobe and Medical File code.

## What the player gets

- **Achievement pop-up.** A small card slides down at the top of the screen: "ACHIEVEMENT", the name, then either the item it gives ("Ortho Halo is yours in the Wardrobe.") or what it was for.
  - **When it shows.** As a run's report appears. On the title, at boot and on every return, for anything an older save already proves. In the Gear Shop and the Medical File, for the same.
  - **Timing.** One card at a time, about 4.5 s each, held while the pointer or focus is on it. A frame that stalls counts as at most a quarter second, so a busy first frame can't use the card up.
  - **Placement.** It sits above any open dialog. On phones it sits just below the Settings button, not over it.
  - **Reduced motion.** It fades in, with no slide.
- **Wear it.** An achievement that gives a free Wardrobe item (Head Bandage, Ortho Halo, Hospital Gown Cape) has a **Wear it** button:
  - on the pop-up, except while a dialog is open (everything outside a modal dialog is inert);
  - on the report line;
  - next to the achievement in the Medical File, which reads **Wearing** once it's on.

  Pressing it puts the item on and opens the Gear Shop on the Wardrobe tab so you see it on the rider. The Golden Crown is unlocked to buy, not given, so it has no button.
- **Medical File on a controller.** The achievement rows are no longer focus stops that do nothing. When nothing lies further in the direction pressed, Up and Down scroll the open dialog, so the whole list can be read. This helps the Gear Shop too.
- **Desktop title.** Crash now, Learn the controls, Gear Shop and Medical File share one row at every desktop size, with room for a four-digit balance. The whole Daily Shift card shows again at 1280 × 720. Phones keep their two rows.
- **Lighter first visit.** The crown and rocket-pack models load the first time the item is worn or tried on, with the stand-in showing until they arrive. A visitor who never owns them saves 308 KB of models plus their textures. Offline players skip decoding them.

## How it is built

- `src/58e-toast.js` (new): `Toast.achievements(earned, delay)`, `Toast.queue()`, `Toast.visible()` and `Toast.clear()`.
  - One manual-popover card and a queue.
  - An exit animation that finishes late only hides its own card.
  - Display time counts in capped steps.
- `src/60-game.js`:
  - `recordRun` hands its earned list to the toast.
  - `achievementsHTML` adds a `Wear it` button for free items.
  - `wearUnlock(id)` wears the item, closes open dialogs and opens `Gear.open(…, 'wardrobe')`.
  - `titleAchievements()` runs `Stats.sync()` after the splash and on every return to the title.
- `src/54-gear.js` and `src/55f-stats.js`: their `open()` toasts what `sync()` grants. The Medical File's rows lose `data-ui`/`tabindex`, and earned free items get `.mf-wear`.
- `src/58b-ui.js`: when `move()` finds nothing further and the container can scroll that way, it scrolls by 60% of a screen instead of playing the deny sound.
- `src/59i-outfits.js`: the showpiece loaders are registered at boot and run the first time `apply()` sees the item worn or tried on.
- `src/00-head.html`: at 621 px and wider, the title column is 548 px (was 535) and the action row's gap and padding are slightly smaller.

## Decisions made while building

- **A stalled frame counts as at most 0.25 s of the card's time.** On wall time alone, the card vanished before a slow page drew it.
- **The title card has no controller path to Wear it.** The card is outside the menus the pad walks. The report line and the Medical File carry the same button within reach.
- **The stacking test reads the screen colour of the card's mint edge.** A modal dialog makes the card invisible to hit-testing.
- **The desktop column grew 13 px instead of shrinking the labels.** Padding alone left no room for a four-digit balance.

## Checks

- **`achievement-toast.js` (new, browser).**
  - A played run pops up First Admission, with no Wear it.
  - An older save's Iron Patient pops up on the title. Wear it puts the halo on and opens the Wardrobe tab, including when the halo is already worn.
  - Two grants queue and both show.
  - Over an open Medical File, the card's mint edge is what shows on screen, and it has no Wear it.
  - Reduced motion uses no transform.
  - The Medical File has no focusable rows. The bandage row has Wear it, which wears it and opens the Wardrobe, then reads Wearing. Up from Done scrolls the file.
  - On iPhone 13 the card fits the width and clears Settings, and Wear it is a 40 px+ tap.
  - On a played Arcade report, the report line's Wear it puts the bandage on and opens the Wardrobe tab.
  - Things that failed before their fix and pass now: the card vanishing on a stalled page, a late exit animation hiding the next card, and covering Settings on the phone.
- **`web-build.js`.** A clean save requests neither `models/crown*` nor `models/rocket-pack*`. Trying the crown on requests `crown.json` and not the rocket pack. The equipped-at-boot check still loads both. This failed before the change.
- **`responsive-layout.js`.** Every title action shares one row at 1280 × 720, 1024 × 768, 1440 × 900 and 1920 × 1080 with a 1,250-credit balance. Failed before the change. The phone sizes are unchanged.
- **`medical-file.js` and `wardrobe.js`** still pass.
- **Screenshots** of the card on the title (desktop and phone), on the report, and the Medical File's Wear it row.
- **Final review (by the author; no separate reviewer was available).** It found one bug after the first publish:
  - The report's Wear it listener had been added inside the Safety report code. On an Arcade report the button did nothing until a Safety report had been shown, and each Safety report added another listener.
  - The listener now runs once at boot. The new report-line check failed before the fix and passes after.
- **Suite:** `DONE: 46 tests, 0 failed` before the first publish, and again after the fix.
- Version 1.47.0. First published as `1796931732-0e1c`. Republished with the report fix as `1796932954-6c0c` (`game.js` and `index.html`; live sha256 matches `dist/`).

## Open

- Ghost sharing and the colour-safe cues are still on hold, as the user asked.
- The medic, guard and attendant models (about 2 MB with textures) also load at boot on every course. Loading them per course is the next first-load saving.
