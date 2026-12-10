# Fracture Fest 1.45 | Rider Wardrobe

The user asked for a wardrobe and a medical file, and picked "mostly code-built, plus two Meshy showpieces" for the models. This release is the wardrobe. The Medical File follows in 1.46. Design: `docs/superpowers/specs/2026-12-10-wardrobe-medical-file-design.md`. Plan: `docs/superpowers/plans/2026-12-10-wardrobe-medical-file.md`.

## What the player gets

The **Gear Shop** button now shows on the title in every mode. The shop has two tabs: **Safety Gear** (unchanged) and **Wardrobe**. Outside Safety Trials and Career it opens on the Wardrobe tab. After that it remembers the last tab used.

The Wardrobe sells looks with the same Gear credits. Nothing in it changes a crash.

| Slot | Items |
| --- | --- |
| Hat | Hospital Cap 60, Traffic Cone 80, Crash Test Dummy Dome 120, Stunt Visor 150, Golden Crown 350 (needs rank 11, Chief of Crash), Head Bandage and Ortho Halo (achievement rewards in 1.46) |
| Back | IV Drip Pole 140, Cardboard Wings 160, Rocket Pack 240, Hospital Gown Cape (achievement reward in 1.46) |
| X-ray film | Classic Navy (free), Phosphor Green 120, Thermal Amber 180, High-Contrast Noir 200 |

Everything for sale costs 1,800 credits in total.

- **Trying on.** Selecting an item's name puts it on the rider. The receipt line says `Trying on Stunt Visor. Buy to keep it.`
- **Buying and wearing.** **Buy · N** spends the credits, keeps the item and puts it on. **Wear** swaps between items you own. **Wearing** on a hat or back item takes it off. A film can't be taken off, only swapped.
- **Locked items.** These show what they need, for example `Reach Chief of Crash` or `Earn Bone Collector`.
- **Closing the shop.** However it closes (Done, Escape, or B on a controller), anything only tried on comes off.
- **Fitting room.** While the Wardrobe tab is open on the title:
  - The title menu fades and the camera slowly circles the seated rider.
  - With reduced motion the camera holds still.
  - On a wide screen the view shifts so the rider stands left of the shop.
  - On a phone, **Preview on the rider** hides the shop until the next touch or key.
- **On the rider.**
  - Hats sit on the head, and on top of the Safety helmet in Safety Trials. They grow with Big Head and fit all three rider styles (Classic, Shaggy and The Patient).
  - Back items strap to the chest.
  - All of it hides during the X-ray so the skeleton stays clear.
  - The Rocket Pack throws a shower of sparks when you bail in Arcade, or when you are thrown clear in Safety.
- **Films.** A film recolours the X-ray grade and the rider's X-ray rim. Classic Navy is bit-for-bit the old look. The broken bone stays red on every film.

## How it is built

- **`src/54b-wardrobe.js` (`Wardrobe`)** holds the catalogue, ownership, the equipped outfit and the try-on layer, and the Wardrobe tab's panel.
  - **Storage.** New key `ff-wardrobe-v1` = `{owned: [...], equipped: {hat, back, film}}`. It is checked on load: unknown ids are dropped, and a worn item must be owned and fit its slot. If storage writes fail, purchases are kept for the session.
  - **Spending.** `Gear.spend(cost)` takes the credits and saves the wallet. It refuses bad or unaffordable amounts.
  - **Save transfer** carries the new key like every `ff-*` progress key.
- **`src/59i-outfits.js` (`Outfits`)** builds the props and attaches them to the rig (`RV.head.g` for hats, `RV.chest.g` for back items).
  - Per-rider fit offsets are measured from each rider's head top and back.
  - The classic rider's backwards cap hides when a hat is worn (`RV.head.cap`).
  - The Rocket Pack's sparks are one 28-instance mesh, updated only while sparks live.
  - Three small canvas textures are drawn once: the gown print, corrugated card and the visor's oil-slick mirror.
  - Films set three new grade uniforms (`uXrayTint`, `uXrayGlow`, `uXrayFloor`) plus the X-ray material colour. `MeshyRider.setXrayColor` passes the colour on to the Meshy riders' ghost shader.
- **Meshy showpieces.** The Golden Crown and the Rocket Pack are Meshy models (`assets/crown.glb` 147 KB and `assets/rocket-pack.glb` 192 KB). Each was cut down with gltf-transform (weld, simplify, 512 px JPEG textures, quantized) and is embedded like the other models.
  - If a model is missing, a code-built stand-in shows instead.
  - **Credits.** Generation used **60 Meshy credits**: two text-to-3D previews (20 each) and two refines (10 each).
  - **Build fix.** `tools/build.mjs` now skips attributes that are already quantized when it splits models for the web build. Before this fix it crashed on them.
- **Gear Shop changes.**
  - `Gear.open(onChange?, tab?)`.
  - Tabs are `button[role=tab][data-gear-tab]`. The arrow keys, Home and End move between them.
  - The Wardrobe tab has a lighter backdrop and sits at the right on desktop.
  - Opening the shop now focuses the open tab at the top of the list, instead of the Done button at the bottom.
  - `Gear.tab()` reports the open tab. The frame loop uses it to run the fitting room.
- **Test hooks.** `FF.Wardrobe`, `FF.Outfits`, `FF.setXray` and `FF.setRiderStyle`.

## Checks

- **New `wardrobe.test.mjs` (14 unit tests).** Covers:
  - fresh save, buying, short / owned / locked
  - an achievement-only item, the 1,800 total
  - malformed saves, worn items that must be owned
  - try-on never being saved, buying while trying on
  - a failed write keeping the purchase, and Gear.spend's bad input
- **New `wardrobe.js` (browser).**
  - **Rider.** Props attach to the right bones, and both showpieces come from their models. The X-ray hides them, and the film tints the grade and rim. All three rider styles are fitted.
  - **Safety and Big Head.** A hat sits above the Safety helmet, and scales with Big Head in Arcade.
  - **Sparks and fallback.** Sparks fire on a bail and fade. With the models stripped, the stand-ins show.
  - **Shop.** It shows in Arcade on the Wardrobe tab, and the arrow keys switch tabs. The fitting room frames the rider left of the shop.
  - **Buying.** Buying drops the balance by the price and survives a reload. The crown shows `Reach Chief of Crash` at rank 1. Films can be bought and swapped.
  - **Keys and closing.** R and P stay in the shop. Escape and Done both revert a try-on without touching the save. The save export round-trip keeps `ff-wardrobe-v1`. The phone preview hides and restores the shop.
  - **Screenshots.** `FF_SHOTS=<dir>` saves close-ups of every item on all three riders and the four films.
- **Screenshot review fixes.** Looking at every close-up found four problems, which were fixed before release:
  - The visor was a flat slab over the eyes. It is now a headband with a mirrored brim.
  - The Rocket Pack faced backwards.
  - The wings swept into the body.
  - The cape was a plain box. It now flares and has a gown print.
- **Layout.** Checked at 1280 × 720 and on an iPhone 13: both tabs, the fitting room and the phone preview. `responsive-layout.js` passes.
- **Build size.** `index.html` is 13.8 MB, up from 13.4 MB in 1.44.
- **Suite:** `bash tools/run-tests.sh`: 43 tests, 0 failed.
- Version 1.45.0. Published to the public artifact as version `1796922311-e048`, over 1.44's `1796899212-c2aa`. Six files changed: `index.html`, `game.js`, and the crown and rocket pack models (`.json` and `.jpg` each). The live sha256 of all 60 files matches `dist/`.
- **Publish fix: the crown model failed the host's review.** The first publish warned that people outside the organization could not open the game, because `models/crown.json` could not be reviewed. Sending the same file again failed the same way.
  - Cause: the crown and rocket pack buffers began with their index list (0, 1, 2, ...). Its first bytes, `00 00 01 00`, are the magic number of an .ico image. The older models begin with vertex data.
  - Fix: `splitGLB` in `tools/build.mjs` now packs a model's first vertex view ahead of an index view that would open the buffer. Only `crown.json` and `rocket-pack.json` change. Every other file in `dist/` is byte-identical.
  - `web-build.js` now checks that no model buffer starts like an .ico or .cur image, and that the crown and rocket pack load in the web build. The old `crown.json` fails the new check.
  - After the fixed files were published, the host said no review of the new file had failed so far. The outcome only shows on the next publish, so 1.46's publish will confirm it.

## Open

- The Head Bandage, Ortho Halo and Hospital Gown Cape unlock from Medical File achievements, which arrive in 1.46. Until then they show their unlock text.
