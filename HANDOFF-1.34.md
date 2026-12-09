# Fracture Fest 1.34 — Safety targets

1.34 makes what Safety Trials show match where each stage needs you to go. It came from play feedback: the Drainpipe Skatepark and Skyline Parkade stages were confusing, and the Parkade was hard to finish because "the green line" did not match where you had to go. Every Safety stage was then checked the same way. Save keys are unchanged.

## What was wrong

- **Skyline Parkade.**
  - The aim limit (0.32 rad) could not reach the EXIT lane. At full right the green aim dots ran into the yellow crash cushion between the lanes, and the painted EXIT arrow was out of reach.
  - The meter's fixed green band (55–65%) gave a launch fast enough to fly off the roof edge. The ramp landing then threw the rider.
  - In a 12-run sweep before the fix, every run aimed into EXIT and launched in the green failed.
- **Crash-mat stages.** The green band never moved, but the mat does.
  - Plaza: a launch in the green band reached only the far lane.
  - Car Wash: it landed between the middle and back mats.
  - Freight Yard: it happened to match the middle lane.
- **Mercy Ramp.** A brake held all the way stopped the chair at z ≈ 31.2, just short of the drop-off box at 31.6, so following the tip missed the line.
- **Wording.**
  - Ride stages counted down to a "Landing" even when you were meant to ride to a line.
  - The Skatepark's goal said "ride through the bowl", but its far lip throws you and you tumble over the line.

## Changes

- **Per-stage green band.**
  - The charge meter's green band is now set for each attempt.
  - On the Plaza, Freight Yard and Car Wash it sits on the launch that reaches this attempt's mat. `SafetyMat.power()` reads each stage's measured `reach` table: touchdown z for charge 0 to 1.
  - On the Parkade it is a soft launch (8–30%). The Skatepark keeps 55–65%.
- **Meter look.**
  - In Safety the meter fill is now neutral grey-blue instead of green-to-red, so the only green on the meter is the target.
  - The band draws above the fill, so it stays visible while you charge.
- **Parkade aim.**
  - The course sets `aimMax: 0.42`, so full right runs the dots into the middle of the EXIT lane (x ≈ -6 at the roof edge).
  - The aim line reads "Aim right until the dots run into EXIT".
  - The goal is "Ride the EXIT lane down to the green line". The ride hint is "Hold the brake all the way down the EXIT lane".
- **Line wording.** Stages without a crash mat show `Line N m` / `Line crossed` on the dashboard. Mat stages keep `Landing`.
- **Skatepark text.**
  - Goal: "Get your rider over the green line past the bowl".
  - The ride hint and the stage card say the far lip throws you.
- **Mercy Ramp brake.** The brake's full stop now starts just inside the drop-off box (`brakeStopZ` = box edge + 0.4). A brake held all the way stops the chair inside it.

## Checks

- **Parkade, full right aim, launch 10–30%, brake held.** Gold or Silver in every run.
  - With no brake the cart tips.
  - Launching at 60% still gets thrown, which is what the soft band warns against.
- **Mat stages.**
  - A launch in the middle of the band, aimed at the beacon, touched down on the mat in 12 of 12 runs (Plaza, Freight Yard, Car Wash, four lanes each). 11 of those were bullseyes.
- **Mercy Ramp, brake held.** Stops at z 32.1–32.9 inside the box. Gold, 0 damage, at every launch power.
- **Skatepark.** Every launch from 35% to 100% crossed the line. 30% missed it by 1 m.
- **New test.** `tools/tests/safety-targets.js` covers the mat band in all three lanes on the Plaza and Car Wash, the Parkade band, aim and a medal run, the Line wording, and the Mercy Ramp stop.

## Follow-ups

- The `reach` tables were measured with the plain cart, straight aim, no gear and no wind. A crosswind or Reflex Training does not shift the band. Air steering still corrects the landing.
- Arcade also gets the wider Parkade aim. Full left now reaches toward the LEVEL 4 drums.
