# Fracture Fest 1.16 — handoff

This builds on 1.15 (see `HANDOFF-1.15.md`). Build with `npm ci` and `npm run build` as before. This release adds **Set Dressing**, the medium feature from the 1.12.1 review, in its smallest form: Civic Center Steps, three slots, two props. It also gives Called Shot per-course odds and fixes two things left open in 1.15: the X-ray impact ring and scars on rails.

## 1. Set Dressing (`src/59g-dressing.js`, new)

Before launching on Civic Center Steps in Crash Arcade, the player can place props in three marked slots.

- **Slots:** the slots come from where riders actually land. I logged the pelvis position at first touchdown over 63 launches: 3 charges × 3 aims × 7 strategies.

  | Slot | Position | Why it is there |
  |---|---|---|
  | 1 · Halfway landing | x -1.6, z 0.14 | Runs with no bail or an early bail come down here (z 0–4). |
  | 2 · Plaza floor | x -1.25, z 11.9 | Hucks at 0.55–0.8 charge first touch down at z 10–13. |
  | 3 · By the bollards | x -1.0, z 17.9 | Full-charge flips reach z 17–19. |

  All three keep clear of the fixed furniture: the trash cans, cones, box stack, hydrant, bench and bollards.

- **Props:**
  - **Empty.**
  - **Mattress:**
    - 1.95 × 0.24 × 1.3 m, a striped ticking texture with piping and tufts.
    - Dynamic, 18 kg, restitution 0.55 with the Max combine rule, so the rider's damped limbs still get the spring.
    - Surface `Mattress`, hardness 0.22.
  - **Cart row:**
    - Four nested shopping carts, copied from the ride's own model and painted store blue so they never read as your cart.
    - Each cart is dynamic with box colliders 0.34 m deep at a 0.36 m pitch. The meshes overlap like nested carts while the colliders don't.
    - Surface `Cart row`, low friction so the carts skid.

- **Controls** (only while aiming and not charging):

  | Input | Keyboard | Controller | Touch |
  |---|---|---|---|
  | Pick a slot | Tab / Shift+Tab | LB / RB | Tap a slot in the panel |
  | Change the prop | ↑ / ↓ | D-pad up / down | Tap the selected slot again |

  - On the aim screen ↑ and ↓ were unused; ← and → still aim.
  - The panel's hint follows the last input: keys, pad, or "tap to change" on a coarse pointer.
  - After a change, the aim camera looks down at that slot for 2.6 s (`Dressing.view()`, used in `updateCamera`), then drifts back to the cart.
  - Slot markers are a dashed footprint on the ground and a numbered sprite. The selected slot pulses yellow.

- **How props switch on and off:**
  - At load, `Dressing` adds every possible prop for each slot (3 slots × 1 mattress + 4 carts) to the plaza's cached `PROPS`, each tagged with `pr.dress`.
  - `buildPhysics` skips any tagged prop not in the layout (`Dressing.wants`), so only placed props get a body. Then it calls `Dressing.attach()`, which ties bodies to entries and hides the unplaced meshes.
  - **Why no body at all, rather than a switched-off one:** a first version created every body and switched the unplaced ones off with `RigidBody.setEnabled(false)`. Their mere presence changed how seeded runs played out on the plaza. In `settle-view.js` one run (desktop, plaza, ↑) settled somewhere else, and the score fell from 97.4% to 92.1%. A build without the props was back to 97.4%. With bodies only for placed props, an undressed plaza run simulates exactly as in 1.15.
  - A change on the aim screen or the title rebuilds the world (`buildPhysics(); positionIdleRider()`, as a ride change already does), so a run always starts with exactly the placed props.
  - Leaving Arcade, the plaza, or entering Career, Daily, Iron or the tutorial hides every prop. `update` compares a layout signature each frame; the next `startRun` rebuilds without them.
  - Replays already record prop visibility per frame.

- **Persistence:** the layout is kept per course in `localStorage['ff-dressing-v1']`, so it survives a retry and a reload.

- **Records:**
  - `Dressing.suffix()` returns `+dressed` when any slot holds a prop.
  - It is appended to the record key (best score and challenge clears), the ghost key and the replay key, the same way mutators are.
  - The HUD course line and the report say *Dressed*.

- **Scoring** (all times hype and the Called Shot multiplier; Called Shot is credited the same way as other awards):

  | Payout | Trigger | Points |
  |---|---|---|
  | BOING ×n | A rider contact with the mattress at a closing speed of 3.5 m/s or more, at most once every 0.35 s | 600 × n (n up to 4), six bounces paid at most |
  | RE-STOCKED | Three carts of a row moved more than 0.7 m or tipped past 53°, checked each frame of the run | 2,500 once |
  | CLEAN-UP, AISLE 4 | After RE-STOCKED, all four carts of a row on their sides | 1,500 once |

  - Each bounce also pops every rider body up to `min(0.78 × closing speed, 6.5)` m/s, so a chain dies out after about four bounces from a big drop.
  - An earlier version had a minimum pop of 2.6 m/s, which fed itself: one run bounced ten times.

- **Report:** a *Set Dressing* section with the layout row, the bounce row (or *Mattress unused*), the cart row (or *Cart row untouched*), and the clean-up row when earned.

- **Off in:** Safety, Career, Daily Shift, Iron Patient and the tutorial.

- **Balance:** 15 runs with the same strategies (5 strategies × 3 charges, seed `dplay`):

  | Layout | Runs where a prop paid | Prop points (all 15 runs) | Average score |
  |---|---|---|---|
  | Undressed | – | – | 39,041 |
  | Mattress in every slot | 8 of 15 | 6,660 | 37,430 |
  | Cart row in every slot | 9 of 15 | 40,968 | 42,256 |

  Measured on the final build, with bodies only for placed props. The props change *how* a run scores more than how much. The mattress pays little directly, and it softens the landing it catches, so injuries pay less and the average dips about 4%. Carts pay more (RE-STOCKED plus CLEAN-UP) and add about 8%. That is a fair reward for setting up a row and hitting it, but watch it if carts start to look like the only sensible layout.

## 2. Called Shot odds (`src/59f-called.js`)

- **The data:** three more courses were measured with the 1.15 method: 10 strategies, release on ✓, 0.85 charge. The full table is out of 10:

  | Course | Feet | Hands | Tailbone | Knees |
  |---|---|---|---|---|
  | Civic Center Steps | 4 | 4 | 4 | 1 |
  | Freight Yard | 3 | 4 | 2 | 2 |
  | Drainpipe Skatepark | 6 | 4 | 1 | 5 |
  | Skyline Parkade | 2 | 4 | 1 | 4 |
  | Car Wash | 3 | 8 | 0 | 1 |
  | Mercy General Ramp | 10 | 3 | 1 | 1 |

- **Tiers:**

  | Measured rate | Tier | Pays |
  |---|---|---|
  | 2 in 10 or fewer | LONG SHOT | flat 3,000 and ×2 |
  | 8 in 10 or more | SAFE BET | flat 750 and ×1.25 |
  | Never came down first | Not requested on that course (only tailbone at the Car Wash) | – |
  | Everything else | Normal | flat 1,500 and ×1.5, as before |

- **On screen:**
  - The chip shows the tier: *ER requests · KNEES first · ×2 · LONG SHOT*, with a yellow border.
  - A long-shot hit says *LONG SHOT!* instead of *CALLED IT!*.
  - The report row adds *(long shot)* or *(safe bet)*.
- **Seeded draws:** the request draw uses the course's allowed list. On courses where every part is allowed, it uses the same index as 1.15, so seeded requests elsewhere are unchanged.

## 3. X-ray ring and rail scars (`src/60-game.js`, `src/58c-scars.js`)

- On an X-ray break, the impact ring is now 0.42 m and warm orange (`0xff7a50`) instead of 0.9 m pale cream, so it no longer veils the navy film. Non-X-ray tier-4 rings are unchanged.
- `Scars.add` skips a mark when either the struck surface or the surface the ray found is a rail (`/rail/i`: Handrail, Grind rail, Chute rail, Ramp handrail). A decal on a thin tube was mostly hidden round the back.

## 4. Tests

| Test | What it checks | Result on this build |
|---|---|---|
| `set-dressing.js` (new) | Aim screen: panel, three markers, Tab and ↑ ↓, ↑ ↓ do not steer, the camera looks at the slot. Props in and out of the layout are switched on or off and shown or hidden. The layout survives a retry and a reload. `+dressed` key. Nothing in Safety or on the Freight Yard. A mattress layout with no bail at 0.8 bounces and pays. Cart rows hit by a full-charge front flip pay RE-STOCKED. An empty layout never touches a prop. The report section. | Pass. Mattress layout: 2 bounces, +1,997. Cart layout: RE-STOCKED +3,110 and CLEAN-UP +2,094. Empty layout: no Mattress or Cart row among the surfaces hit. |
| `called-shot.js` (extended) | As in 1.15, plus: plaza knees shows *×2 · LONG SHOT*; normal requests show ×1.5; Car Wash never requests tailbone, and hands there is a safe bet. | Pass. Freight Yard feet and skatepark knees were called and paid (+1,846, +1,638). The plaza knees request was missed and shows *(long shot)*. |
| `input-transitions.js` (changed) | The Career focus check used to expect Retry first after every unseeded First Day run. A run that earns three stars correctly puts Next first, so the check now reads *Best: n/3* from the report and expects Retry below three stars and Next at three. Both branches were seen in debug runs (best 3 → Next, best 2 → Retry). | Pass, 3 runs in a row |

The rest of the suite also passes on this build: `regress`, `seedtest`, `settle-report`, `settle-view` (97.4%, the same as 1.15), `cliptest`, `bail-window`, `trick-finish`, `careertest`, `bullet-doubles`, `landing-guide`, `career-progress` and `xray-readable` (max gap 0.25 m).

- **Run `xray-readable.js` on its own.** It measures the gap between the comic-word label and the broken bone. The word-stacking throttle in `spawnText` uses real time (`performance.now`), so under heavy parallel load the label can sit higher. One parallel run measured 0.67 m on the skatepark. Run alone, it passes on both the 1.15 and 1.16 builds (0.25 m). 1.16 does not touch the throttle.
- `settle-view` is the guard for the body-only-when-placed rule in section 1: if switched-off bodies return, it drops to about 92%.

## 5. Not done

- Set Dressing covers Civic Center Steps only. The slot and prop data are per course (`SLOTS`), so another course needs landing data and slot positions.
- Daily Shift could fix a layout so everyone gets the same puzzle, as the review suggested. Dressing is off in Daily Shift for now.
- The review's other props (wet-floor sign, kiddie pool, box stack) are not built. The box stack overlaps the course's existing cartons.
- The Called Shot odds come from simple strategies at one charge. Real players who steer will hit long shots more often, so the tiers may want retuning after play.
- Still open from the review: whether steering into the crowd dominates scoring, which needs real play.
