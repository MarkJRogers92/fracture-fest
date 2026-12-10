# Fracture Fest 1.43 | Save transfer, crash camera, Called Shot odds

1.43 adds a way to move a save between devices. It also fixes the Parkade crash camera and re-measures the Called Shot odds.

## Save transfer (Settings → Your save)

Design: `docs/superpowers/specs/2026-12-10-save-export-design.md`. Plan: `docs/superpowers/plans/2026-12-10-save-export.md`.

**Buttons.** Settings has a new **Your save** row with three buttons:

- **Save to file.** Downloads `fracture-fest-save-YYYY-MM-DD.json`. Inside the artifact viewer it uses the viewer's downloads, the same route as replay clips. Where files can't be saved, it shows the save code instead and says so.
- **Copy save code.** Shows the code and tries to copy it to the clipboard. The message says whether the copy worked or the player should copy the code themselves.
- **Load save.** Accepts a pasted code or a chosen file.

**What a save holds.** The code is `FFSAVE1:` followed by base64 of UTF-8 JSON: `{game, version, exported, keys}`. It covers every `ff-*` progress key:

- Career stars, Rider Rank, credits and gear
- records, the ghost, Daily results, rides, paint, mutators, Iron Patient
- the tutorial flag

`ff-settings-v1` is left out, so a phone keeps its own quality and controls when it loads a desktop save.

**Loading.**

- Before anything is replaced, the panel shows what the save holds: `Career ★4 · Rank 7 · 1,240 credits · saved 10 Dec 2026`.
- **Replace this device's save** stays disabled until the code reads cleanly.
- Every refusal says why in plain words, and nothing on the device is touched. Refused saves:
  - damaged or cut short
  - not a Fracture Fest save
  - made by a newer version
  - empty
  - holding keys the game doesn't use
  - over the size limits: 512 KB per value, 4 MB in all, files from 8 MB
- Spaces and line breaks pasted around a code are ignored.

**Replacing.**

1. It backs up the current progress keys.
2. It writes the imported keys and reads each one back.
3. It reloads.

If the browser refuses a write (storage full or blocked), it puts the backup back and says nothing was loaded.

**Code.**

- New module `src/58d-save.js` (`FF.SaveFile`: `collect`, `encode`, `decode`, `summary`, `apply`).
- Markup and styles in `src/00-head.html`.
- `Replay.deliverFile` reuses the clip download path.

**Test.** New acceptance test `save-transfer.js` uses two browser contexts as two devices:

- Device A copies its code.
- Device B checks:
  - each refusal, including that a cut-short paste leaves Replace disabled and B's storage unchanged
  - the summary line, with a code wrapped in whitespace
- After Replace, it checks:
  - that B runs on A's stars, credits and rank
  - that B's settings are its own

The test serves the page from a local http origin, as the published game is. Under `file://`, headless Chromium now and then opened the reloaded page with an emptied localStorage. Keys the game never touches were gone too. A bare page and the game reloaded without an import kept their storage, so this was the test harness, not the game. Over http, 8 of 8 runs passed.

## Crash camera: walls and vehicles stay out of the shot

At the Skyline Parkade, a rider landing in front of the shuttle bus left the chase camera a hand's width off the bus. The bus filled the left 43% of the frame (the 1.42 open item). Other tumbles put the lens inside a parked car.

- **Crowding check.** On the ground, rays run from the lens toward points beside the rider, at a third and two-thirds of the frame's half-width on each side. They find anything solid in the near half of the shot. A crowded view hands over to a clear shoulder, as a blocked one does. Coming back from the shoulder uses a stricter test (0.65 instead of 0.5), so the camera does not flip back and forth.
- **Every frame.** The lens spot is tested on every grounded frame, and a crowded one is looked at again at once.
- **Settle shot.**
  - It prefers an uncrowded angle.
  - It sways only when both ends of the sway are uncrowded.
  - When the chase camera was holding the lens off its orbit, it cuts to its view instead of jumping back to the unchecked orbit spot.
- **Test.** New acceptance test `parkade-bus-camera.js` follows the tour's Parkade run. Through the tumble it measures the share of the frame covered by geometry nearer than half the distance to the rider. On the 1.42 build, 6 of 24 samples were crowded, the worst fully. On 1.43, none were, in 6 of 6 runs. The tour's settle frame now shows the rider centred against the bus side.

## Called Shot odds, re-measured under contact judging

The 1.16 table was measured when landings were judged by the forecast. Under contact judging it had drifted:

- The Car Wash never asked for tailbone, though tailbone was its most common first landing (7 in 10).
- The Mercy Ramp sold feet as a safe bet.

The new probe is `tools/called-odds.js`:

- It runs perfect bails at 0.85 charge with ten simple strategies.
- It steers while the air card does not show the part.
- Rare cells were re-tried 26 more times with diagonals and full charge.

First landings, out of 10:

| Course | Feet | Hands | Tailbone | Knees |
|---|---|---|---|---|
| Civic Center Steps | 9 | 2 | 1 | 0 |
| Freight Yard | 10 | 2 | 1 | 0 |
| Skatepark | 10 | 3 | 1 | 0 |
| Skyline Parkade | 4 | 5 | 0 | 0 |
| Car Wash | 3 | 3 | 7 | 0 |
| Mercy Ramp | 6 | 3 | 3 | 1 |

Rare cells in the 26 extra tries:

| Course | Tailbone | Knees |
|---|---|---|
| Steps | 2 | 1 |
| Freight Yard | 1 | 1 |
| Skatepark | 2 | 0 |
| Parkade | 1 | 2 |
| Car Wash | not re-tried | 0 |
| Mercy Ramp | not re-tried | 4 |

New tiers:

| Tier | Courses and parts |
|---|---|
| Safe bet (×1.25) | feet on the Steps, Freight Yard and Skatepark |
| Long shot (×2) | hands on the Steps and Freight Yard |
| Long shot (×2) | tailbone on the Steps, Freight Yard, Skatepark and Parkade |
| Long shot (×2) | knees on the Steps, Freight Yard, Parkade and Mercy Ramp |
| Never asked | knees on the Skatepark and Car Wash (0 in 36 each) |
| Standard (×1.5) | everything else, including Car Wash tailbone and Mercy Ramp feet |

**Tests.**

- `called-shot.js` checks each case's advertised odds and the new Car Wash set.
- `called-shot-contact.test.mjs` moved its fixture to the Parkade. Feet still pays standard odds there.

## Checks

- **Settings pane.** Checked with the save panel open, in both its code and load views, at 1280 × 720 and on an iPhone 13. It fits and scrolls, with no console errors. The "Your save" label no longer wraps on desktop.
- **Suite.** On the 1.43 build: 40 tests, 0 failed.
- **Published** as artifact version `1796885222-ff73` (`index.html` and `game.js` changed; the live hashes match `dist/`).

## Open

- **Leaderboard for anyone with the link.** The artifact's shared storage only lets signed-in members of the owner's organization write. Visitors from the public link can read but never post. A board open to everyone needs another route, and that choice is open with the user.
- **`main` is at 1.12.** Merging this branch into it is the user's call.
