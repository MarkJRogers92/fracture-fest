# Fracture Fest 1.70.1 | Safety guidance

Local review candidate based on `5f3b77e7da33544e2dc57da22637e7adb3d1e532` of `claude/brave-babbage-ivkq4f`. The last two commits since `54e1592` recorded the 1.70 publication and test results. The game code in that base is unchanged.

## Player changes

- Every Safety trial begins with one push. The gold band and live percentage show when to release Space, A or Push to roll the vehicle. The course decides when the rider comes out. No manual bail is needed.
- Skyline Parkade shows the right-hand EXIT lane on portrait screens. Aim all the way right, let go of the direction when aligned, release the push at 8–30% and hold Shift, LT or Brake. Cross the green line in EXIT before the blue foam wall. Stopping and remaining seated are not scoring conditions.
- Mercy General asks for entry into the green box. Drainpipe asks for enough speed to clear the bowl. Both use Start, Ride, Cross. A mat course uses Start, Ride, Land. Its edge throws the rider out automatically. The green ring cues a brace before impact.
- The Safety menu's Controls button opens the selected course's instructions. A pending lesson still resumes. The guided lesson from a paused trial starts at the Safety portion on Civic Center Steps. The Safety controls view leaves out the Arcade bail and flip commands.
- The dashboard and results use the same target check. A mat landing gets credit even short of the line. The results separate missing the target from severe injury or excess damage. They show the next medal threshold or a zero-damage goal. A seated finish on Skyline no longer asks you to watch for an airborne ring at the foam wall.
- Career, Scout, Daily Drill and Iron Patient explain the actual objective. Critical Condition shows the course goal and labels the additional challenge as a bonus. Sending the cart is optional. Long captions clear the Safety guide.

## Implementation and decisions

`src/56-safety.js` holds stage instructions, the shared target check and result feedback. `src/60-game.js` chooses prompts for the current stage, input and action. `src/59h-camera.js` widens the approach only for portrait Safety runs at the Parkade. That extra framing eases out on the deck. `src/56b-safety-air.js` handles the foam-wall feedback. No new assets, dependencies, network requests, scoring rules, physics changes or save migrations.

**Balance observation.** In a deterministic cart probe on the 1.70 base, seven pushes from 8% to 30% with full right aim and continuous braking all earned medals. Three were Gold. The same gentle push without braking missed in a separate probe. Keeping the rider aboard is automatic until the physics dislodge them. A first clear is intentionally accessible in this patch.

**Possible follow-up, outside this patch.** Try an optional precision challenge after the first medal. Put two visible gates along the descent and ask players to coast through the first, then brake to enter the second slowly. Show the speed target and actual speed side by side. Keep the existing clear available and measure whether drivers can earn the bonus by holding the brake the whole way. Playtest before changing medal balance.

## Verification

- The new `tools/tests/safety-route.js` failed on the old Parkade briefing. It checks menu and pause copy, the projected EXIT marking and rider, input labels, caption clearance, a real push and brake sequence, an attached rider crossing while moving, a medal, wrong-lane feedback and simulated gamepad prompts. On desktop and a 390 × 844 touch viewport the cart crossed at about 3.34 m/s with its rider attached.
- `safety-guide.js`, `safety-targets.js` and `safety-landing.js` now expect the new vocabulary and also check mat credit. The existing trajectory, damage, stage transitions, no-bail and medal checks remain in place.
- 46 unit tests passed. Twelve browser scripts passed across development runs. The four Safety scripts were rerun on the final build. The other eight were `risk-play`, `daily-drill`, `iron-retry`, `careertest`, `scouting`, `tuttest`, `input-transitions` and `responsive-layout`.
- Screenshots checked in Chromium with software WebGL on desktop and emulated touch. No physical phone or physical gamepad test. No new frame-time benchmark or full 70-script release run. Run both before publishing.

## Release

No paid generation. Publication remains with the release owner. The repository records 1.70.0 at `1797106137-b64c`. Check the current live version before integration. In a matching 1.70 installation only `dist/index.html` and `dist/game.js` changed for hosting. Use root `index.html` for offline play.
