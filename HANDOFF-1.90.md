# Fracture Fest 1.90.0 • Bad Decisions

The development base is the 1.81 source snapshot `8d8ddb3`. That release includes 1.80 Overdrive and Claude's 1.71.1 through `0a82809`, including Gutterball, 260 voiced lines and the bail timing changes. This bundle is a complete source tree. Do not reapply older patches or run the old bowling audio generator.

## Things to try first

1. **Take back a crash.** On Civic Center Steps in free Crash Arcade, push near 85% and bail on orange. After a damaging crash choose **Save this crash**. Let the rewind finish, steer the rider away from the red route and brace on green. Compare the first four seconds of both crashes. You can retry the rescue or return to the original report and replay.
2. **Make the save the whole game.** Choose Safety Trials → More modes → Emergency Dispatch. Start with Human Catch. Move the mat under the rider. On Fragile Cargo, the cart is already lined up. Hold Brake through EXIT. In The Impossible Save you start in midair.
3. **Land a linked stunt.** In free Arcade hold down during the approach, bail on orange, then hold Pose and down in the air. That links Wheelie, Vault and Grab. Release Pose and hold Flail with a direction for a full turn. Open the Stunt Book for the other chains.
4. **Make the news.** In Arcade, strike the marked rows on the original courses. The property receipt records cascading damage separately from medical bills. In More modes → Hall of Shame, check the latest headlines, finisher collection, rival scores and FF TV. One finisher earns the Checkered Scarf. Five different finishers earn the Victory Lap Helmet with matching cart plates. Equip them in Shop → Wardrobe.
5. **Try the new venues.** Tap the course illustration. Try Orbit Trampoline Park and Flat Pack Furniture first. The other arrivals are Undertow Waterpark, Tilt County Fair, Last Putt Mini Golf, Lucky Break Casino, Roxy Cinema and Briar Lane BBQ. At the Roxy, steer out of the aisle to hit the seats. On the original ten courses toggle After Hours in the course drawer for alternate scenery. Auto lighting allows the venue color palette. Fixed time of day takes precedence.
6. **Build a strange machine.** Start Overdrive. There are 46 perks, including five cursed perks, with 18 new combinations and 14 evolutions. Evolving cards upgrade after two more successful goals. Gravity, rebounds, trick energy, cargo and the extra cart are among the physical effects. A saved 1.81 run keeps its prior draw rules.
7. **Send a challenge.** Choose Challenge on a free Arcade report. Pick course score or, when available, property damage. Course scores exclude contract bonuses. Open the link on a second device and accept to play three attempts. Overdrive offers a route and target at the current stop. Existing suspended tours take priority. These are friendly challenges with no server verification.

## Source map

| Area | Implementation | Checks |
|---|---|---|
| Double Take | `59s-double.js`, `40-physics.js`, `57-replay.js` | `double-take.js` |
| Emergency Dispatch | `59s-dispatch.js`, safety and game hooks | `dispatch.js`, `dispatch.test.mjs` |
| Freestyle and finishers | `59t-moves.js`, `modules/headlines.mjs`, `59v-hall.js` | `freestyle.test.mjs`, `headlines.test.mjs`, `bad-decisions.js` |
| Trophies | `54b-wardrobe.js`, `59i-outfits.js` | `finisher-gear.test.mjs` |
| Overdrive | `59l4-overdrive.js`, `59l5-overdrive-ui.js`, `59s-perks.js`, `59m-circuit.js` | `overdrive-builds.test.mjs`, `overdrive.js` |
| Venues | `29-parks.js`, `29b-roadshow.js`, Scout, missions and contracts | `parks.js`, `roadshow.js` |
| Destruction and lighting | `59s-cascade.js`, `59s-themes.js`, `20-level.js`, `22-garage.js` | `cascade.test.mjs`, `themes.test.mjs` |
| TV and commentary | `59u-tv.js`, `57-replay.js`, `57a-director.js`, `50c-banter.js`, `modules/booth.mjs` | `tv-week.js`, `tv-week.test.mjs`, `booth.test.mjs` |

## Important boundaries

- The branching rescue uses a second physics world from the actual separation snapshot. Damage compares peak impact severity per body part over four seconds. The two views in the comparison are synchronized diagrams. The original Crash score and injuries stay intact. Reducing damage earns 3 credits, 6 at a 40% reduction and 10 at 75%. Retries pay only the increase over the best prior attempt on that report.
- The ten breakaway sets use timed reactions to actual contacts and pooled debris. The debris adds no extra force back into the original simulation. Real moving props and obstacles in the eight new courses participate in the physics simulation.
- The weekly show stores compact pose samples from up to twelve runs for a rolling seven-day window. Full 3D instant replay is still available for the current crashes. Bloopers and highlights are local animated summaries. Clip export requires a supported browser and codec.
- Two new booth personalities use 1,008 composed possibilities. There are 292 original written reports, 260 with recorded voices. No paid service is required. Regular preserves the alternating recorded turn. Device speech for unrecorded lines is optional.
- Challenge links carry an allowlisted setup or Overdrive seed, starting shop pool, rule version and target. Actual progression depends on the player's choices. Friends do not receive the sender's saves or name. No scores are uploaded. The [current game](README.md) uses GitHub Pages for challenges.
- New storage includes `ff-hall-v1`, `ff-tv-v1`, `ff-dispatch-v1` and `ff-after-hours-v1`. Use the same browser and origin to continue old progress. Existing settings and saves need no migration.
- To reduce flicker, the paving starts at the last stair edge, manhole decals have depth bias, and the approach tape and yellow chevrons occupy separate layers. Keep a real Mac moving-camera pass on the checklist. Check Civic Center steps, Freight Yard markings, garage roofs, mall signs and airport rails. Software rendering does not settle the Retina flicker question.

## Verification

- All 112 unit tests passed. The offline build and every file in the web build matched a separate rebuild byte for byte. Check the 338 web files against `WEB-SHA256.txt`. Only `dist/game.js` and `dist/index.html` changed from 1.81. All 336 other web files, including 51 sound effects and loops and 260 recorded reports, are unchanged.
- Chromium with software rendering exercised launches, contacts, reports and replays in the eight new venues. One test at Civic Center Steps cut Double Take damage from 53 to 12. Retrying, restoring the original report and replaying it worked. All six Emergency Dispatch calls passed their gameplay checks.
- The regular Skyline Parkade test crossed EXIT seated on both phone and desktop layouts. It also checked controller prompts and the hint after a missed lane. The title, Shop and report checks passed. The seeded report section went from 72 words to 54 when the extra awards moved into the Gazette.
- Overdrive checks covered the shop, checkpoint, boss rematch and endless play. FF TV checks covered persistence, replay scrubbing, reduced motion, manual cameras, picture-in-picture redraw and 720 × 1280 portrait composition.
- The web build passed the HTTP test with the game’s content security policy. It loaded the 12 models, physics and audio, played one recorded report, and deferred unneeded characters and accessories. A delayed car wash attendant stayed hidden during the run and appeared on retry.
- Aftertouch passed directional movement, rebound priority, touch clearance in portrait and landscape, controller flicks and mode isolation. The phone challenge flow linked Wheelie, Vault and Grab, opened the Gazette and checked both the score and property links. One same-profile fixture lost Moon Day on a rapid offline reload. The revised test uses separate sender and recipient profiles. It verified Moon Day was on before acceptance, off under the shared rules and restored in both the menu and saved preferences on exit. A suspended Overdrive tour blocked a conflicting invitation. The rapid offline reload discrepancy was not reproduced in this setup.
- Testing used targeted browser scripts over the course of development. Native Safari and Chrome on a Retina Mac, physical phones and gamepads, a complete encoded video export, the extended performance comparison and the full legacy browser suite remain open. The managed site preview lacked WebGL, so rendering checks used the game's standalone Chromium tests.
- This is the development handoff. Use the owner's Sites deployment record for live status. The GitHub branch and the previous Claude release are separate and unchanged.
