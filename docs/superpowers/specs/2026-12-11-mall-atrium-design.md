# Final Sale Mall: seventh course with breakable glass (1.51)

## Why

After four releases of look and menu polish (1.47–1.50), the next release should give players a clear "there's something new here" moment. The user picked a new course over a Career chapter or a new ride: a shopping mall is the shopping cart's home turf, and every existing mode picks up a new course for free. The user also chose **breakable glass**, the course's signature, and checked that the current build runs well on their phone.

## Goals

- A seventh course, a two-storey mall atrium, that plays in Crash Arcade, Safety Trials, the Daily Shift, ghosts and records, Career, Set Dressing and the crowd, the same way the other courses do.
- **Glass that shatters.** Panes break into a few large physical chunks plus a spray of small shards, the debris stays for the run, and it shows in replays.
- **Escalator in-run.** The run starts on the upper floor and goes down a moving escalator whose steps add speed: the first surface in the game that carries the cart.
- **Three landings, chosen by distance:** hard tile (short), the fountain (middle, soft, the Safety target), the food court (long, props everywhere), with a shop window at the far end for the longest flights.

## Non-goals

- No new mode, ride, injury type or Career chapter. No change to Iron Patient or the crosswind drills (their stage lists stay as they are).
- No indoor lighting system: the atrium has a glass skylight roof, so the existing sun, sky and sun-clock (dusk, lit windows) light it.
- No paid generation (models or sounds) unless the user approves a cost first. Mannequins, food court props and the glass sound are built procedurally, like most props.

## Anti-goals (a failure even if it works)

- Anything that makes an existing course or screen look worse or run slower.
- The mall running noticeably slower than the other courses on a phone.
- The title screen scrolling at 1280×720 because of the seventh course button.
- Glass that breaks so easily it is noise, or so rarely nobody sees it.

## Constraints

- One offline file plus the web build. No runtime network calls.
- Performance budget against the heaviest current course (Skyline Parkade) on the phone (performance) setting: draw calls +10%, triangles +20%, frame time +5%, measured with the perf probe on emulated iPhone 13. Glass breaking may not add more than about 25 physics bodies in any run.
- Tests are never weakened or skipped. Every new behaviour has a check that fails without it.
- Version 1.51.0 in the usual three places, `HANDOFF-1.51.md`, README section, publish to the public artifact.

## Approaches considered (glass)

| | What breaks | Cost | Picked |
|---|---|---|---|
| **A. Chunks + spray** | 4–6 large jagged chunks as real physics props, plus ~30 small shards as particles | ≤ 18 extra bodies per run (3 panes × 6), particles are one instanced mesh | **Yes**: real crash-through feel and lasting debris at a cost we control |
| B. Every shard physical | ~20 physical pieces per pane | ~60 bodies per run, the first thing that would slow phones | No |
| C. Effect only | Pane vanishes, particles fall through everything | Cheapest | No: nothing reacts and nothing stays, reads as a flash |

The escalator reuses the car wash tunnel's conveyor idea (an impulse toward a target speed while the body is on the belt) rather than a new system.

## The course

Coordinates follow the other courses: the run goes toward +z, the launch lip near z = 0, the lower floor at y = 0.

```
 z: -30          -14            0      3       9 -- 15     17 ------- 28   31
    UPPER FLOOR   ESCALATOR      LIP    TILE    FOUNTAIN    FOOD COURT    SHOP WINDOW
    y = 6.5       6.5 -> 2.2     2.2    y = 0   (soft)      tables/chairs  (glass + mannequins)
    [shops]       glass balustrades both sides      balconies with spectators along both sides
```

- **Upper floor (start).** The cart starts outside a shop on the upper floor, rolls along a short flat and onto the **down-escalator**. A second, **up-escalator** runs alongside, its steps moving the other way (scenery, with its own glass balustrade).
- **Escalator.** A smooth sloped collider with animated step treads drawn on top (so the cart rolls cleanly, like the car wash in-run). While the cart or rider is on the belt, it is pushed toward the belt speed (≈ 3.5 m/s along the slope, added to gravity's speed, never braking a faster cart). Glass balustrades line both sides: steer into one on the way down and it breaks.
- **Lip.** The escalator lands on a short mezzanine platform at y ≈ 2.2 whose edge is the launch lip, overlooking the sunken lower court. The lip is where the bail and launch rules of every course already apply.
- **Short landing: tile floor** (hard, polished tile, a "wet floor" sign by default for Set Dressing to replace).
- **Middle landing: the fountain.** A round basin (radius ≈ 3.5 m) with a low stone rim and a centre jet. Water is soft (like the foam pit) and throws a splash burst on entry. Coins glint in it. This is the **Safety Trials target**.
- **Long landing: the food court.** Tables, chairs, trays, a pretzel kiosk with a glass sneeze guard. Tables and chairs are light dynamic props that scatter.
- **Far end: shop window.** A full-height glass shopfront with mannequins behind it. Only the longest flights or a food-court skid reach it; crashing through it is the course's showpiece.
- **Balconies.** The upper floor wraps both sides as balconies with glass balustrades, where the crowd's spectators and front-row fans stand. Balcony glass is out of reach of a normal run and is scenery (not breakable), which keeps the breakable panes to the ones a run can reach.
- **Look.** Skylight roof (glass panels in a steel frame) over the whole atrium, shopfront signs with lit windows that follow the sun clock (dusk at the auto time, like Civic Center), planters, benches, polished tile with the existing surface-detail and contact shadows. Lighting auto time: **golden**. Ambient particles: dust **motes**. Backdrop: city skyline visible through the skylight and the entrance.

## Breakable glass

- **Which panes break:** the escalator balustrades (both sides of the down-escalator), the pretzel kiosk's sneeze guard, and the shop window (as two or three panes). About 10–14 breakable panes in all.
- **When:** a pane breaks when the cart or any rider body hits it faster than a threshold (start at 4 m/s closing speed; tune so a deliberate steer into the balustrade breaks it and a graze does not). Chunks and other props do not break panes (no chain reactions, which keeps the cost bounded).
- **What happens:**
  1. The pane's collider is removed and its mesh hidden.
  2. Up to **3 panes per run** get physics chunks: 4–6 jagged chunks, sized from the pane, take the pane's place and inherit some of the hitter's velocity. Later panes break with the spray only.
  3. ~30 small shards spray out from the impact point as particles (one instanced mesh for the course), bounce once on the floor and lie there glinting for the rest of the run.
  4. A shatter sound (procedural: a sharp noise burst plus high detuned tinkles; louder for a faster hit) and a hit-pause like other big impacts.
  5. Scoring: a **"SMASH"** card with points per pane, more for the shop window. The run records each broken pane (for challenges and contracts).
- **Hardness:** glass is a hard surface for injuries (like metal), so crashing through it hurts. No new injury type.
- **Replay:** chunks are pre-built, hidden, collision-free props for the reachable panes, so they are in the prop list the replay already records; breaking a pane turns its chunks on. The spray records the break time and point and is re-run the same way in replay (seeded), so a replay shows the same smash.
- **Retry:** panes, chunks and shards reset on retry and on course change.

## Plugging into everything

| System | What the mall gets |
|---|---|
| Course list | `COURSES.mall`, name **Final Sale Mall**, a course icon, a course button with a short detail line ("Escalator · Glass · Fountain") |
| Title screen | Course picker shows six courses in one row on desktop (was five columns), two rows of three on phones. The 1280×720 column must still fit without scrolling |
| Crash Arcade | Three course challenges: **Make a Wish** (land in the fountain), **Window Shopping** (smash the shop window), **Clean-up on Aisle 5** (break three panes) |
| Contracts | Three stunt contracts in the existing style, e.g. **Clearance Sale** (smash a pane + land a trick), **Coin Toss** (land a flip in the fountain), **Food Fight** (hit four food court props) |
| Daily Shift | Joins the course rotation with its own base target (tuned from a probe, like the others) |
| Set Dressing | Three slots (escalator foot, tile floor, food court) for the existing set pieces, so the Daily set piece works here |
| Safety Trials | **Stage 6: Final Sale Mall**, target the fountain, unlocked by a medal at the Car Wash. The crash mat and medic work as on other stages |
| Career | Three contracts added to Chapter 4 *Hall of Pain* (an Arcade score contract, a Safety fountain contract, a glass contract). Chapter thresholds stay; extra stars only make later chapters easier to reach |
| Called Shot | A per-course entry like the others |
| Crowd and fans | Spectators and front-row fans on the balconies |
| Ghosts and records | Automatic per course, mode and ride |
| Unlockable rides | Wagon, chair and gurney work here as on any course |

## What is left to the builder

Exact dimensions, the number and shape of food court props, the glass threshold and points (tuned by probe), the Daily base target, the shop name and signage, chunk shapes, and the course preview camera. Each tuned value is recorded in the handoff with the probe that set it.

## Calls I made (for the user to check)

- The name **Final Sale Mall**.
- Balcony glass is scenery, not breakable.
- Glass breaks only from the cart or rider, never from debris.
- Iron Patient and the drills keep their stages.
- Career gets three contracts in Chapter 4 rather than a new chapter.
- Glass sound and props are procedural; no paid generation.
