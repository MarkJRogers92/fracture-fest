# Fracture Fest 1.80 | Overdrive

**Public on [ChatGPT Sites](https://fracture-fest.markjrogers92.chatgpt.site) · December 12, 2026.** This work builds on Claude’s 1.71.1 commit `8eba79b` on `claude/brave-babbage-ivkq4f`. It retains the recorded banter, revised approach timing on steep ramps and priority for early/late bail feedback. The owner manages publication through ChatGPT Sites. Contributors deliver development changes only. The previous artifact is separate and stays untouched.

## Playing the update

The purple **Overdrive** button on Crash Arcade opens a ten-stage survival tour. It also appears in Circuit. Start with three lives. Stay airborne for a second on Civic Steps to fund the first shop. A failed objective costs one life. A harder B route pays more. Choose between buying complementary perks, paying for another life and saving for the next stop. Six optional encounters include trading footage for cash and buying a life from a questionable clinic.

- Gutterball at stage 5 requires three pins and one fracture in a single launch. Try 90% and bail on orange.
- At stage 10, topple a display in Bulk Barn and hold a pose. Try 75% straight down the aisle, bail, then hold Shift, LT or Pose.
- Failed boss attempts consume lives and pay zero. Clear stage 10 to win, then continue into endless play with another boss every five stages. A total of 26 objectives draw on nine cart venues.
- The four permanent unlocks add shop options in future runs. Last Call requires two B-route clears in one run. Boss clears at stages 5, 10 and 15 unlock Questionable Chiropractor, Overtime and Hazard Pay.
- Between stages, **Save & exit** preserves the stop and purchases on this device. The next launch consumes the checkpoint. A route code reproduces the choices for the same unlock set and decisions. It does not reproduce physics inputs or transfer a save.

**Aftertouch** gives two directional rolls in free Crash Arcade and Overdrive. After impact, tap an arrow or WASD, tap a touch direction, or flick the stick at the roll cue. A firm follow-up within one second pays 250, or 500 on a different surface. A timed rebound takes priority. Release Shift before landing and tap it again on the bounce cue. The pause controls and Stunt Book explain both actions. Safety, Career, Daily and guided practice retain their existing control rules.

**Bulk Barn Superstore** is the tenth venue. A central bail with about 75% power reaches the front display. Aim closer to 90% for the machine by the back wall. Three shelves at 1,200, eighteen packs at 150 and a machine at 1,800 pay up to 8,100 in merchandise points. Each prop pays once. Three course challenges, three optional contracts, three Scout views and a new ambient track are included. This is an Arcade venue. The existing Daily course pool and Safety sequence stay intact.

**FF TV** adds an illustrated title, venue graphics, a direct Party shortcut, a Collection drawer and clearer mobile layouts. Highlight reels can follow the actual stunt and a second hit. H toggles Cinema and G toggles TV graphics. A clean postcard remains available. Crash effects include localized fabric marks, loose sneakers, mismatched socks, a runaway wheel and onlooker reactions. Reduced motion or Standard impact detail suppresses flying gear and crowd recoil. Loose shoes and wheels are cosmetic. Merchandise uses physical colliders.

## Implementation

| Area | Main files | What to review |
|---|---|---|
| Tour | `src/59l4-overdrive.js`, `src/59l5-overdrive-ui.js`, `src/59m-circuit.js` | Branching, shop, seed, encounters, HUD, rematches and between-stage saves |
| Course | `src/28-barn.js`, `src/55-missions.js`, `src/55a-contracts.js`, `src/59k-scout.js` | Props, scoring mask, rear wall, Scout, goals and contracts |
| Controls | `src/59p-aftertouch.js`, `src/59a-style.js`, `src/59a2-school.js`, `src/60-game.js` | Post-contact input, rebound priority, scoring, restart lock and UI |
| Effects | `src/59q-crash-kit.js`, `src/35-meshy-rider.js`, `src/58c-scars.js`, `src/59d-crowd.js` | Contact-local shader marks, loose gear, crowd and replay time |
| Replays | `src/57-replay.js`, `src/57a-director.js` | Camera selection, TV, Cinema, clip composition, Barn rewind and reset |
| Title and sound | `src/00-head.html`, `src/modules/banter.mjs`, `src/50c-banter.js`, `tools/audio/` | Responsive title, venue tile, report line selection, ambience and pickup list |

The tour records use `ff-overdrive-v1` and `ff-overdrive-stop-v1`. A checkpoint stores the seed, initial unlocks and choices. Restore replays the action history through the rules without re-awarding wins or trusting stored prices, labels or HTML. Existing export/import includes these keys. No new server dependency.

## Audio

The release includes 51 effect and ambience files, 260 recorded report reads and 292 written lines. Regular voices alternate reports with recorded material. The 32 additions appear between those reads or in Reports only. Every report out loud can use an installed English voice for missing clips. With no suitable voice, the text still appears. No new speech was recorded and no credits were spent.

`tools/audio/overdrive-lines.json` lists the exact text, speaker, topic and filename key for optional future recording. A pickup goes in `assets/voice/<key>.mp3`. Update recording-count assertions if adding audio. Rebuild both outputs. The Barn ambience is an original 18-second loop with refrigeration, cart wheels, checkout beeps and a printer. `python3 tools/audio/barn.py` regenerates it with NumPy and ffmpeg. The decoded mono MP3 measured −21.4 dB RMS, peak 0.376 and seam delta 0.013.

## Verification

The unit run passed 70 checks, including 10 Overdrive cases. Browser checks used Chromium with SwiftShader. UI captures include simulated screen sizes and seeded pit stops. These checks do not establish performance or behavior on physical Apple devices.

- The offline regression passed 32 ride/course/mode combinations plus Daily without HTTP requests or page errors. The responsive checks covered 1280×720, 390×844 and 320×640. Scout covered all ten venues and three views apiece. An older log label says 24 views. The test now calculates the count.
- Overdrive covered a real opening crash and controlled checkpoint fixtures for purchases, perk activation, retries, the boss transition and stage 11. The rules checks include malformed storage, independent random streams, all six encounters and repeat protection for unlocks.
- Barn exercised three charges. A centered 91% launch with a well-timed bail scored two shelves, twelve packs and the machine for 6,000 merchandise points. Rewind error was below 1 mm. End-state restoration retained the exact score and mask.
- Aftertouch passed directional and passive cases, keyboard, simulated stick, touch, Shift priority and mode isolation. The impact test covered both skinned riders, the classic rider, rewind, retry and reduced settings. Reel checks covered a frontflip, a secondary impact, rewind, manual camera, TV, postcard and portrait clip composition.
- The web build passed the hosted asset and deferred model check. Course ambience, the mall PA and banter passed. The camera surface test reported zero conflicts for the planter, road, mural and exit, and zero GL errors in Stable and Balanced. This leaves the reported Mac flicker to check on hardware.

### Full route playthrough

I also played route `ASTRA` from a fresh save with the manual clock, an ordinary cart and timed key events. No score, inventory, checkpoint or charge was injected. I took route A, missed the Mall fracture objective, bought a replacement life and cleared both bosses. The final launch at 75.7% knocked over two shelves, spilled twelve packs and credited a pose. The tour banked 678,477 points and entered stage 11 with three lives. This is one seeded playthrough, not an estimate of player win rates.

An earlier launch at 70.9% failed the Barn boss three times on this route. A 24-launch check with two bail positions showed that aim and charge matter even within the orange window. The suggested charge is now 75%. Rematch feedback calls out a missing pose or shelf, suggests a different charge after a near miss and uses the appropriate input label. Gutterball likewise distinguishes missing pins from a missing fracture.

## Rendering comparison

Counts below are draw calls per frame, using the same 390×844 viewport, classic rider, Performance graphics and reduced motion. Each crash value averages four rendered snapshots after the same 85% launch. These are submission counts, not timings. Every sampled GL error value was zero.

| Venue | Aim 1.71.1 | Aim 1.80 | Crash 1.71.1 | Crash 1.80 |
|---|---:|---:|---:|---:|
| Civic Center Steps | 261 | 263 | 255 | 256 |
| Skyline Parkade | 285 | 285 | 252 | 252 |
| Final Sale Mall | 341 | 340 | 252 | 252 |
| Gutterball Lanes | 242 | 242 | 230 | 230 |
| Bulk Barn | — | 264 | — | 234 |

## Release checklist

1. Review the diff on top of the stated base and preserve newer upstream edits. Run `npm ci`, `npm ci --prefix tools/tests` and `npm run build`. The project commits both builds.
2. Run `node --test tools/tests/*.test.mjs` and `FF_TEST_JOBS=2 bash tools/run-tests.sh` with Chromium available. The full browser suite, full video encode, physical controller, mobile hardware and Mac Safari/Chrome are outstanding release checks.
3. Verify fresh and existing saves, the stage 5 and 10 bosses, a saved shop, a full clip export and a second match from Party. Sweep the camera past the Parkade exit, mall signage, Bulk Barn shelves and Civic Steps on Mac. Check Stable as well as the default graphics preset.
4. Return a development patch or bundle with the exact base, tests, visual evidence and any outstanding issues. Do not deploy or change sharing on either site.

## Public build

The first public Sites release serves the 338 files of the 1.80.0 web build. Its source snapshot is `b49b751547cc888374a5ab537f47edebfdbc948b` in the development checkout. The separate Sites source commit is `f1d911e387d8cdcad25c6a4f72a8e6972d356019`. All files in the deployment archive matched a clean rebuild. Compared with 1.71.1, 335 web files are identical, including all recorded voices and existing sound effects. The two changed files and one extra file are listed below.

| Web path | SHA-256 in the deployed package |
|---|---|
| `index.html` | `4e5f12d114780437c2f728cb4dcc620cb30c4a452e86469514668d6cc1b95479` |
| `game.js` | `6a236f07179f6ac872325866b381206c8cbd6da2769ab2b1533b73e17eea8cab` |
| `sfx/amb_barn.mp3` | `1293a1aa1cf29349b29b48fa28c84c75101c2bc98f8951617d0b5f5467fb8691` |

Sites confirmed successful deployment and public access. The public URL loaded the game page and executed the game script. The cloud browser reported WebGL disabled, so live 3D play remains unverified there. The local gameplay run reached stage 11 with three lives and 678,477 points. Actual Mac GPU behavior, including moving-camera flicker, still needs hardware testing.

Browser saves are specific to each origin. On the old site, choose **Settings → Your save → Save to file**. On the new site, choose **Settings → Your save → Load save**. Anyone with existing progress on both sites should back up both first.
