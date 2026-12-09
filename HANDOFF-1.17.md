# Fracture Fest 1.17 — handoff

This builds on 1.16 (see `HANDOFF-1.16.md`). Build with `npm ci` and `npm run build` as before. This release widens **Set Dressing**:

- two more courses, the Freight Yard and the Skyline Parkade;
- a third prop, the wet floor;
- a fixed set for Daily Shift, picked from the date, as the 1.12.1 review suggested.

Everything lives in `src/59g-dressing.js`, apart from small hooks in `src/40-physics.js` and `src/55b-daily.js`.

## 1. Two more courses

- **How the slots were chosen:** as for the plaza in 1.16. I logged the pelvis at first touchdown over 21 launches per course (3 charges × 7 strategies, aim straight), then scanned each footprint for obstacles: a grid of downward raycasts against the course meshes, plus a list of the dynamic props. The scripts are not in the repository; the method is in this section.

  | Course | Slot | Position | Why it is there |
  |---|---|---|---|
  | Freight Yard | 1 · Below the dock | x 0, z 4.0 | Back flips and early bails touch down at z 3–6. |
  | | 2 · Yard floor | x 0, z 10.6 | 0.55 hucks and no-bail runs at z 9.6–10.8. |
  | | 3 · Far yard | x 0, z 19.6 | Full-charge flips at z 15–20, past the box stack at z 16.6. |
  | Skyline Parkade | 1 · Under the kicker | x 0, z 3.4 | No-bail runs come down at z 3–5.5. |
  | | 2 · Pit floor | x 0, z 11.2 | The open floor between the parked cars, before the 0.8 hucks at z 13. |
  | | 3 · Pit exit | x 0, z 14.8 | Full-charge runs at z 15.5. |

  - The Freight Yard slots keep clear of the three box stacks (z 7.1, 16.6, 22.9) and the barrels at x 3–7.
  - The Parkade's Express pit has parked cars at z -2 to 2, z 5.5 to 9.5 and from z 17, so the slots sit in the gaps. A wet floor at slot 3 runs a few centimetres under the bumper of the car at z 17, which reads as a puddle under a car.
  - The Drainpipe Skatepark (bowls) and the Car Wash (brushes, and a tunnel floor that is already slick) have no slots.

- **Building lazily:** courses are built only when first picked, so a course's props are added the first time its world is built. `buildPhysics` now calls `Dressing.ensure()` before its prop loop. The props are appended after the course's own, and they get bodies only when placed (the 1.16 rule), so an undressed run on any course simulates exactly as before. The plaza results in `set-dressing.js` are identical to 1.16 (2 bounces for 1,997; RE-STOCKED 3,110 and CLEAN-UP 2,094).

- **Markers** are now kept per course (`markerSets`). `Dressing.markers` returns the active course's set.

## 2. The wet floor

- **What it is:**
  - A spill 1.9 m wide. It reaches up to 0.7 m uphill and 2.5 m downhill of the slot, but only over level ground. `buildWet` walks out from the slot until the ground changes height under any of the spill's edges, then stops 8 cm short. On the plaza's halfway landing (2.2 m long, with steps either side) the spill is 1.5 m long; elsewhere it is 3 m.
  - A fixed collider 2 cm proud of the ground, friction 0.02 with the **Min** combine rule, so it stays slick against the rider's 0.75. `buildPhysics` gained `pr.fixed` (a fixed body) and `c.frictionMin`.
  - A glossy blue texture of overlapping blobs with highlights, drawn once (seeded) and scaled with the spill's length.
  - A yellow A-frame **caution sign** with a slipping figure, standing beside the spill's uphill end. It is a light dynamic body (1.4 kg).
  - Surfaces: `Wet floor` (hardness 0.95) and `Caution sign` (0.5).

- **Scoring:**

  | Event | Rule | Pays |
  |---|---|---|
  | SLIP 'N' SLIDE | The thrown rider's pelvis (not seated, below 0.55 m) moves at more than 0.4 m/s across any spill. The distance adds up until the rider leaves the spills or slows down. | 900 a metre, from 0.6 m and up to 4 m, once a run |
  | IGNORED THE SIGN | The sign tips past about 63° (`up.y < 0.45`), whoever knocks it over: rider or runaway cart | 750 once |

  Both go through the same `pay()` as the other props, so hype and a Called Shot apply.

- **A bug worth knowing about:** the first version kept the slide state per spill. With three spills placed, being outside the other two ended the slide on every frame, so nothing ever paid. The check now asks whether the pelvis is on *any* spill and keeps one slide state for the layout.

- **Sign placement:** the sign first stood at the spill's uphill corner. On the plaza's halfway landing that was on the steps, where it fell over by itself. On the Parkade it was inside a parked car. It now stands beside the spill on the same level ground.

- **Report:** *Slip 'n' slide · 2.4 m* or *Wet floor dry*, and *Ignored the sign* when it fell.

## 3. Daily Shift set

- When the day's shift falls on a course with slots, it plays a fixed set: `Dressing.dailyLayout(date, course)`.
  - The set has its own random stream (`fracture-fest:dress:<date>:<course>`), so the course, mutators, target and name of every past and future shift are unchanged.
  - Each slot draws from the four choices (empty included). If fewer than two props came up, empty slots are filled until there are two.
- The Daily card shows *Today's set · 1 wet floor · 2 mattress · 3 wet floor* under the course and mutators.
- During the shift the panel is titled *TODAY'S SET* with the hint *fixed for the shift*:
  - the ▲▼ marker is hidden;
  - Tab, the pad and ↑ ↓ change nothing;
  - tapping a slot only points the camera at it.
- A shift on a dressed course records with the `+dressed` key, like any dressed Arcade run.
- The Daily target is unchanged. Props pay 1–10% of a course average directly (section 4). How a set changes injury scores is too noisy to measure with this script, so retune only if players find dressed shifts much easier or harder.
- `Dressing.set()` now writes the Arcade layout directly, so a test can't try to write into a frozen shift set.

## 4. Balance

15 runs per layout (5 strategies × 3 charges, seed `dplay`), the same script as in 1.16. *Prop points* is the total paid by props across all 15 runs.

| Course | Layout (every slot) | Runs where a prop paid | Prop points per run | Average score |
|---|---|---|---|---|
| Civic Center Steps | Undressed | – | – | 39,041 |
| | Mattress | 8 of 15 | 444 | 37,430 |
| | Cart row | 9 of 15 | 2,731 | 42,256 |
| | Wet floor | 10 of 15 | 1,174 | 42,975 |
| Freight Yard | Undressed | – | – | 34,358 |
| | Mattress | 8 of 15 | 424 | 33,056 |
| | Cart row | 13 of 15 | 3,520 | 25,901 |
| | Wet floor | 11 of 15 | 1,673 | 34,940 |
| Skyline Parkade | Undressed | – | – | 43,049 |
| | Mattress | 7 of 15 | 745 | 48,470 |
| | Cart row | 7 of 15 | 1,926 | 55,384 |
| | Wet floor | 9 of 15 | 1,643 | 53,283 |

The plaza's mattress and cart rows are the 1.16 measurements; the plaza simulates identically in 1.17.

- **Prop points are the reliable signal.** They come to 0.4k–3.5k a run, or 1–10% of a course average.
- **Treat the averages with care.** They move between −25% and +29%, but single runs range from about 2,000 to 150,000, so 15 runs can't separate a real shift from noise. Two effects are plausible and worth watching in play:
  - On the Freight Yard, cart rows catch riders who would otherwise hit the concrete, so injuries pay less.
  - In the Parkade pit, any prop can deflect a rider into the parked cars, which are hard metal.

## 5. Tests

| Test | What it checks | Result on this build |
|---|---|---|
| `set-dressing.js` (extended) | As in 1.16, plus: the Freight Yard and Parkade panels name their three slots and show three markers; the Skatepark shows no panel; an all-wet plaza layout with no bail at 0.8 slides and pays and the report row names the metres; an empty layout touches none of the four new surfaces. Then a second page with the clock fixed to the first day in 2027 whose shift is on a dressed course (2027-01-01, Freight Yard): the card names the set, the shift plays it, Tab and ↓ don't change it, the panel reads *TODAY'S SET*, the HUD says *Daily shift · … · Dressed*, and every prop in the set has a body. | Pass, 4 runs in a row. Wet: 1.5 m for 1,693. Daily: Freight Yard, wet floor · mattress · wet floor. |

- **A flaky check, fixed in the test:** *layout survives a reload* failed in 2 of 3 runs at first, coming back with an empty plaza layout. Chromium hands a page's localStorage writes to the browser process asynchronously, so a reload straight after the last step could read a stale copy. Reading the stored value back first made it pass every time. The test now asserts the stored layout and waits 500 ms before reloading. A player reloading a second after a change is not affected.

The rest of the suite also passes on this build: `regress`, `seedtest`, `settle-report`, `settle-view` (97.4%, unchanged), `cliptest`, `bail-window`, `trick-finish`, `careertest`, `bullet-doubles`, `landing-guide`, `called-shot`, `input-transitions`, `career-progress` and `xray-readable` (max gap 0.25 m, run on its own after the others).

- `careertest.js` loads the game from `http://127.0.0.1:8038/`. Start `python3 -m http.server 8038 --bind 127.0.0.1` in the repository root first. In this run the server had stopped partway through, so the first attempt failed to connect. With the server restarted it passed.

## 6. Not done

- The Skatepark and the Car Wash have no slots (see section 1).
- The wet floor's spill is axis-aligned and runs along +z. A course with a curved fall line would need a rotation.
- Slide distance counts how far the pelvis travels across the spill, so a rider who lands fast on it gets the full spill length. A stricter rule could count only travel with low friction contacts, but the simple rule reads well in play: land in the puddle, get paid.
- The sign pays whoever knocks it down, including the runaway cart after a bail.
- The Daily target ignores the set. If dressed shifts prove clearly easier or harder in play, scale `BASE_TARGET` by a per-prop factor, as `MUT_FACTOR` does for mutators.
