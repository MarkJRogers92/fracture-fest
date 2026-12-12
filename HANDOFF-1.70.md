# Fracture Fest 1.70 | Risk & Reward

Released and published on December 12, 2026 as version `1797106137-b64c` of the public artifact. Built on published 1.60 at `3c30f5ed9004adc896a603920176b40e6a892653` on `claude/brave-babbage-ivkq4f`. The outside candidate was integrated unchanged after review; see [Integration and publish](#integration-and-publish).

## What the player gets

### Critical Condition

Select **Safety Trials → ✚ Critical Condition** (✚ Critical on a phone). Move one patient through five stops on 100 HP. The tour starts at Civic Center Steps, branches through three other courses and ends at Airport Baggage Claim. Choose one of three medical perks after each of the first four stops. Pick a standard or double-stakes goal at the next venue. Your Gear Shop protection still works.

- **Send cart.** On a mat approach, tap Space, the bottom face button or Send cart. At separation the abandoned cart accelerates and tumbles. A crumple or broken prop plus a medal pays 5,000 for Zero Copay.
- **Recovery.** Tap Shift, left trigger or Recover in the air. It slows rotation and reduces impact speed by 28% for 0.65 seconds. Brace as the ring closes. These are separate actions.
- **Triage.** Each unit of injury burden costs 1.4 HP rounded up. A severe injury adds 8, capped at 28 total injury loss per stop. Missing the checkpoint adds 14. Gold restores 4. The results sheet shows injury costs, remaining HP, bonus, grades and a tip. Finish with HP and reach the evacuation line or mat to bank the final record and 100 points per remaining HP.
- **Retries.** Retry the current stop on the same mat with the same offers. Accepting the next destination commits the HP change, score and perk. A rescue used on a discarded attempt is available again. A failed evacuation or zero HP gives a retry or a fresh tour.
- **Record isolation.** The tour has its own best score and stars. It borrows courses that may still be locked in regular Safety. It does not award normal medals, judge records, credits, progression or ghosts.

| Medical perk | Effect |
|---|---|
| Bubble Wrap | Softens the first hard hit and the next 0.2 seconds of impacts by 35% |
| Hard Hat | Head impacts lose 30% |
| Second Opinion | Recovery lasts 1.3 seconds |
| Shock Absorber | Braced impacts lose a further 20% |
| Field Medic | Heal 8 HP for a mat landing |
| Stitches | Heal 5 HP for a perfect brace |
| Scrapyard | Zero Copay pays 10,000 |
| Second Chance | Revive at 10 HP once per tour |
| Full Harness | Cut injury loss by a quarter before rounding |

Medics can combine perks for a further 4,000 points. Outpatient needs Field Medic and Stitches plus a perfect brace on the mat. Write-off needs Scrapyard and Bubble Wrap plus Zero Copay. Steady Hands needs Second Opinion and Shock Absorber plus a recovery and a perfect brace.

### Stunt Circuit and free Arcade

**Crash Arcade → Circuit** now offers a five-stop Stunt Circuit and the Stunt Book. The older tours are still there. Only rotations, Style, perk bonuses and goals count toward the Stunt Circuit total. Free Arcade adds Style as its own bonus alongside crash points. The Stunt Book tracks 13 moves and six combinations.

1. Hold Shift, LT or Load for 0.2 seconds on the approach. Release once loaded. Bail with no direction for height, ↑ for distance, ↓ for a forward tumble or a sideways input for a twist.
2. In the air hold the same secondary button and choose a direction for a pose. Hold for 0.16 seconds to score. Release the main Flail button to pose. Switch back to Flail and a direction to rotate.
3. After a significant impact tap the secondary button within 0.55 seconds of simulation time to rebound. This restores 0.55 seconds of air control. The next pose can complete **Second Act**.
4. Every new move after the first adds 0.5× to Style up to 6×. The first repeat of a move pays a quarter and later repeats pay nothing. The first signature adds 1,000 before multiplication. A Cannonball into a Tuck makes **Human Bowling**. The report lists the chain and newly collected entries.

The Stunt deck carries over five familiar effects from Terminal Velocity. Spare Battery extends air control, Gymnast speeds up held rotations, Double Dip allows a second rebound on a new hit and Headliner doubles multiplier growth. Perk pairs offer 4,000-point challenges for two turns, two rebounds or reaching 4× Style.

## Implementation and decisions

- `src/59m-circuit.js` shares the route, modal, retry, pause and banking code with Terminal Velocity. `src/59l2-risk.js` owns both new drafts, route goals, HP rules, perk pairs and scoring. A dedicated random stream keeps the hand stable. `ff-circuit-v1` gains `care` and `stunt` entries. The book uses `ff-stunts-v1`, included by save transfer.
- `src/59a-style.js` uses impulses against the torso to pose the limbs. The launch and rebound affect actual physics. `src/59-aerial.js` manages reserve, recovery and turn speed. `src/59b-tricks.js` counts completed turns per axis so a frontflip followed by a backflip can survive the direction change. Very short flights still use the original minimum duration for rotations.
- `src/38-destruction.js` counts direct cart damage after separation. Rider impacts and cart damage before the split do not qualify. A significant dent counts once even if a contact involves several cart colliders.
- `src/56-safety.js` keeps the airport available only to the evacuation tour. `src/56d-safety-mat.js` fixes the target on retry. Early tests found two apparent landing distances at the same power. Contact with the cart at 0.45 seconds could end the flight early. Giving the rider 2.5 seconds clear of the cart and measuring 11 charge levels put the mat on the approach to the carousel. A light charge works best.
- `src/56b-safety-air.js` separates tour judging from personal records and keeps the ring clear of the instruction panel. `src/57-replay.js` separates the two tours from older replays. `src/59f-called.js` hides unrelated landing requests in the Stunt tour.
- `src/60-game.js` and `src/00-head.html` reuse the secondary input across phases. Load stays primed when released so one thumb can move to Bail. Both launch directions are available before leaving the cart. No new network calls, shaders, recorded media or model files.

## Verification

- `tools/tests/risk-rules.test.mjs` covers 400 routes, non-repeating choices, HP bounds, rescue previews, opposing turns, motion too small to earn a turn, impact timers, repeat limits and the multiplier cap. A test caught the initial collision between the Bubble Wrap timer and the existing first-hit body-part field.
- `tools/tests/risk-play.js` drives launch, send, recovery, pose, flail and rebound, plays both full tours and checks retry drafts, score accounting, book entries, record isolation and course restoration. Its first run on 1.60 failed at the missing Critical Condition control. On the new build the seeded Safety run hit the evacuation mat and ended at 55 HP and 91,500 points. The Stunt run earned a five-goal sweep and 131,536 points. These deterministic scores verify the test path. Balance still needs playtesting.
- No prior tests were weakened or removed.
- The complete two-worker run passed 68 of 69 scripts. All 62 browser scripts passed. The isolated fixture in `called-shot-contact.test.mjs` lacked the new `Circuit.stunt` flag, causing a reference error. I supplied that dependency, kept the two existing Arcade checks and added a Stunt Circuit landing case. All seven unit scripts then passed with unchanged game bytes. Four early browser scripts had started before the final airport and interface adjustments. I repeated `achievement-toast.js`, `airport.js`, `bail-at-lip.js` and `bail-window.js` from scratch on that build. All four passed. All 69 scripts therefore have passing results across the runs. The package retains the raw suite summary, additional browser checks and the separate unit rerun. No new mid-crash shaders were reported on any course. The landing marker cleared the HUD on 96.9% of the sampled airborne frames.
- Inspected 18 screens each at desktop 1280 × 720 and emulated iPhone 13 at 390 × 844, including approach, flight, contact, results, draft and route menus. The final captures showed no horizontally overflowing dialogs or clipped touch controls. Earlier phone checks exposed a brace-ring overlap and missing vertical direction buttons during a loaded approach. Both were corrected before the final capture.

### Size and speed

| File | 1.60 bytes | 1.70 bytes | Increase |
|---|---:|---:|---:|
| `index.html` | 15,027,957 | 15,052,433 | +24,476 |
| `dist/index.html` | 288,860 | 291,655 | +2,795 |
| `dist/game.js` | 1,789,034 | 1,810,715 | +21,681 |

The comparison used the checked-in 1.60 offline build and the final 1.70 build. `tools/perf-compare.js` sampled 120 mid-crash frames per round in Chromium with iPhone 13 emulation and Performance quality. Means cover rounds 1–3 after warm-up. Counts and timings run from 1.60 to 1.70. These are software-rendered standard Arcade comparisons, with no claim about physical phone speed or thermal behavior.

| Course | 1.60 mean | 1.70 mean | Change | Draw calls | Frames over 33 ms |
|---|---:|---:|---:|---:|---:|
| Civic Center Steps | 7.37 ms | 7.53 ms | +2.3% | 269–272 → 268–270 | 4 → 3 |
| Airport Baggage Claim | 6.93 ms | 6.93 ms | +0.0% | 284–285 → 284–287 | 3 → 1 |

## Still to check on real hardware

Check the loaded-bail transition with a physical controller and a small phone. Test low-gear versus fully equipped Safety runs. Watch whether players understand that Recovery and Brace can stack. Long-session heat, actual device frame pacing and touch ergonomics remain hardware checks.

This pass covers the two tours and core controls. Free-form rail grabs, rewinding physics, additional skill trees and new courses are outside this candidate. There were no paid generations or service charges.

The package included the offline game, web build, source, test evidence, screenshots and a Git bundle. Only `dist/index.html` and `dist/game.js` changed in the hosted build.

## Integration and publish

- **Base and bundle.** The branch and origin were at `3c30f5e`. The bundle's prerequisite was `3c30f5e`, and it fast-forwarded the branch to `54e1592` (tree `1732bf3`). That commit is unchanged from the package.
- **Rebuild.** `npm run build` reproduced the package's three reference hashes exactly: `index.html` `e1395558…`, `dist/index.html` `4aa2467c…` and `dist/game.js` `712a67ec…`.
- **Review.** The whole source diff (1,232 lines) was read. It has no network calls, dynamic imports or `eval`. All names and text are original. The one changed test, `called-shot-contact.test.mjs`, only adds the missing `Circuit.stunt` dependency to its fixture, keeps both existing cases and adds a Stunt Circuit case. Nothing was weakened.
- **Suite.** One 3-job run of all 69 scripts took about 28 minutes: 68 passed and 1 failed. The failure was `first-crash-warm.js` on Skyline Parkade: one sprite shader was built during the first crash while three browsers shared four cores. This is the same load-timing failure seen in 1.60, on Civic Center Steps that time. Run alone on the same bytes, it passed on all eight courses with zero shader programs built. All 69 scripts therefore pass.
- **Screenshots.** Twelve captures on desktop 1280 × 720 and emulated iPhone 13: the Critical Condition intro, the Circuit menu, the Stunt Circuit intro, the Stunt Book, and stop 1 of each tour. None had page errors. Text fit on both sizes, and the phone stop shows the Load/Pose hint above the touch controls.
- **Speed.** `tools/perf-compare.js`, run alone against the 1.60 offline build, averaging rounds 1–3: Civic Center Steps 7.87 → 7.83 ms (−0.4%), slow frames 3 → 3, draw calls 269–272 → 269–270. Airport Baggage Claim 7.50 → 7.40 ms (−1.3%), slow frames 3 → 2, draw calls 284–286 → 284–285. No change beyond noise.
- **Publish.** `dist/index.html` and `dist/game.js` were published as patch version `1797106137-b64c` (label "1.70.0 Risk & Reward"), based on `1797090648-f2cb`. The artifact keeps its URL, title and public sharing, and the other 74 files are unchanged. The served hashes matched the build: `index.html` `4aa2467c…` and `game.js` `712a67ec…`.
