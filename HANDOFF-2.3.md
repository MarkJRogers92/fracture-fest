# Fracture Fest 2.3.0 · Chain Reactions

Built from 2.2.2 (`3a18304`). [Play on the existing site](https://fracture-fest.markjrogers92.chatgpt.site). For source work, read [START-HERE-CLAUDE.md](START-HERE-CLAUDE.md). The owner manages publication.

## Where to play

- **Crash Arcade** has 78 discoveries across 26 courses. Look for the forklift at Bulk Barn, the dessert trolley and DJ rig at the wedding, the ball return at Gutterball and the runaway shopping carts at Final Sale. The other venues use existing objects, post-bail chains, an air refill and a secret trick. Use the wheelchair for Mercy General. Find the checklist under **All modes → Crash Circuit → Three Takes, One Wreck → Chain reactions**.
- **Three Takes, One Wreck** has four events. Break the striped wall, tip the shelf and ride it as a ramp. Aim straight and try 45%, 45%, then 20% power. Next take commits the change. Retry restores the layout at the beginning of that take. Only the wall and shelf persist within the event. Unstable wall pieces are cleared to the sides and normal props reset. An accepted miss costs a take and leaves the objective in place. The three objectives pay 2,500, 5,000 and 7,500 points plus 10,000 for the sweep. Best event totals are independent of free-play records and ghosts.
- **Overdrive → Choose a starting perk** offers six route codes. Clear stage one, buy the guaranteed perk, then clear two more goals to evolve it. Try LIFTOFF for Third Gear. Link three different Style moves for a midair launch. The upgraded version adds a second launch at five. The deck has 104 perks and 48 legendary pairs. Four alternate boss goals and two additional curses change the risk.
- **Watch replay → Edit camera** opens with E or LT. Drag or use the right stick, press K or RT to pin a shot and scrub to another moment. Preview up to 12 angles. The camera follows the rider and the edited path feeds clip capture. Reduced motion cuts between shots. Spectators react to close calls, riders change expression, contact shadows follow slopes and interior lighting varies by venue.
- **All modes → Hall of Shame → Gazette** offers three optional sponsors and ten collectible covers. Perfect bails, rebounds and air tricks earn 3, 5 or 6 Gear credits under the matching deal. Rivals tracks the visiting cast. Beat a guest for 4 credits. Two losses ease the target. A hospital bill of $80,000 or property damage of $10,000 opens a fictional case. Two consecutive runs below both thresholds close it. Claims do not take credits from the player.

## Source and saves

- `59y-wreck.js` owns set pieces, reaction contacts, snapshots and take results. `59y-setprops.js` builds meshes. `modules/reactions.mjs` defines the collection and scoring. `59s-cascade.js` leaves the forklift and sale display clear and remembers that layout for replay.
- `59m-circuit.js`, `59l4-overdrive.js`, `59l5-overdrive-ui.js` and `59s-perks.js` handle the circuit, rules and effects. New Overdrive runs use rule set 4. Keep rules 1–3 for resumable tours and shared codes.
- `57-replay.js` and `modules/camera-path.mjs` own the editor. Camera times stay relative to the uncut recording. The crowd, lighting, riders and shadow changes are in `59d-crowd.js`, `11-lighting.js`, `12-look.js`, `30-rider.js` and `35-meshy-rider.js`.
- `59y-world.js` and `modules/backlot.mjs` handle sponsors, covers, guests and claims. New browser data lives in `ff-press-v1` and `ff-reactions-v1`. No save reset is required. Keep the same site origin.

## Verification

- `node --test tools/tests/*.test.mjs` passed. See the tests for old Overdrive receipts, all six starters, pair effects, sweep and miss scoring, malformed saves, guest rewards, cases, camera paths and visual geometry.
- In the browser, the test harness used real Rapier physics, Three.js scene math, game controls and DOM reports with GPU output disabled. All 26 venues reached a report. All 12 event objectives cleared. Checked retry, ghost and record isolation, two pinned angles, preview and seek, sponsor selection and buying Third Gear. A low-power mall launch originally missed the ramp. The raised ramp cleared the full sequence on retest. Checked menu fit at desktop and 390 px. The final pass moved cosmetic stands clear of the forklift and sale display and tightened stamp validation.
- To reproduce the logic check, run `npm run build` then `node tools/tests/logic-23.cjs` from the project root. Serve the generated sibling `qa23/dist` on a fresh, isolated test origin. Start the game and use sequence, all or tour. Use a clean origin for tour. This helper changes test settings and saves. Never deploy its output.
- Two production builds matched byte for byte. Of 339 web files, only `game.js` and `index.html` changed from 2.2.2. Verify with `sha256sum -c WEB-SHA256.txt`.
- The browser available for this pass could not create a WebGL context. The harness bypasses the renderer, composer and environment-map generator. Real Safari and WebGL visual review, frame timing, a physical gamepad, clip encoding and completion of every hidden chain remain open. Check the mall mezzanine, bulk aisle, rider faces and replay seeking first.
