# Fracture Fest 1.30 — changelog

1.29 gave each key one job in the Safety air. Arrows moved you, Space braced, and the body turned head up by itself. That cleared up the confusion, but the player pointed out that it left only one skill in the air: press a button on time. 1.30 brings body control back, still with one job per key:

| Key | Job in the air |
|---|---|
| ← → | slide sideways, to line up over the mat (how far you fly still comes from the launch charge) |
| ↑ ↓ | tip your body forward or back, to get your feet under you |
| Space | brace on the green ring |

## Tipping and the tumble — `src/59-aerial.js`, `src/60-game.js`

- **No self-righting.** `selfRight` from 1.29 is gone.
- **`safetyStep`** runs the Safety air:
  - ← → slide the whole body, as steering did before, minus the forward and back push.
  - ↑ ↓ set how fast the body turns about its side axis: 3.4 rad/s at most, scaled by Air Control. The turn is about the centre of mass, so it never moves the landing spot.
  - Sliding costs 0.78 of the air reserve per second and tipping 0.62.
  - `Aerial.tipping()` reports a held tip.
- **The tumble.**
  - `Aerial.tumble(turn)` is called in `releaseRider` for Safety throws: the Steps and Freight Yard edges and the Car Wash kicker.
  - It sets how far the body will turn forward by touchdown: `TUMBLE_TURN + TUMBLE_PER_CHARGE × charge`, from 3.6 to 5.0 rad.
  - On the first frame with a landing prediction, it becomes a rate: `turn / landIn`. That sizes the tumble to the flight, so the short Steps hop and the long Car Wash arc tumble about the same amount.
  - The rate is kept up against the ragdoll's joints until you counter it.
- **Holding a pose.** Once you have tipped, letting go of the arrow eases the turn to a stop, so you hold the pose you set. A brace does the same.

## How you land scales the hit — `src/56b-safety-air.js`

The first graded hit of a landing (`braceFactor`) now also reads the body's pose. It is read from the head–hip line and the chest's facing, not from whichever hand brushes the ground first. For the next second, every hit is scaled by the pose as well as the brace:

| Pose | Factor |
|---|---|
| upright (feet down) | 0.6 |
| flat on the back | 0.7 |
| front | 1.25 |
| head down | 1.6 |

- The pose is stored as `RUN.safe.pose`.
- **The landing call agrees with the pose** (`bodyCall`). The air card's *Landing: …* line, the touchdown pop and the report's *Landed* row read head down as *Head first*, front as *Front*, and back as *Back*. Only an upright body is called by the part that reaches the ground first (feet, knees or tailbone). Before, a face-down dive with trailing legs could be called *Feet first* in green.
- **New report tip:** *You landed head first. Hold ↓ in the air to tip back onto your feet.* (or *…on your front…*)
- **The Mid-Air Save is back as a real skill:** a fall called head first, then tipped (`tipSec` > 0.12 s) into a safe landing. It pays 8 credits.

**Probe results.** One run each on the Steps, the Freight Yard and the Car Wash, at 20%, 50% and 80% charge. Both players brace on the green ring; the second also holds ↓ while tipped forward:

| | Landed on | Injury tiers (mean) |
|---|---|---|
| No input | hands 5 times, head 4 times | 9.7 |
| Tipping back | feet, knees or back | 4.9 |

The first pose rule read the first part to touch. It scored no better than no input, because a trailing arm often touched first in an upright landing. The fix was to read the body's orientation instead.

## Guidance

| Where | Text |
|---|---|
| Land hint, flying | **← → line up over the mat · ↑ ↓ feet down**, with *then hold Space on the green ring* (touch shows ‹ › and ↑ ↓, like its buttons) |
| Land hint, green ring | **Hold Space now** (unchanged) |
| YOU'RE FLYING sub-line | get your feet under you |
| Air card label while tipping | Tipping back / Tipping forward |
| Stage card, Land | ← → line up over the mat, ↑ ↓ get your feet down, then hold brace as the ring turns green |
| Tutorial | new step 6 of 7, **Feet down**: *You are tumbling forward. Hold ↓ to tip back and get your feet under you.* It shows just after the throw, slows time, and moves on once you tip (or after 3 s) |
| Controls table | Safety: line up in the air (← →) · Safety: tip your body (↑ ↓) · Safety: brace on green |
| Title controls, loading tip, Career *Feet First* | rewritten for ↓ to tip back |

## Tests

`safety-guide.js` checks:
- **The hint:** the Land hint shows *line up over the mat*, *feet down* and *then hold Space on the green ring*.
- **No input:** two Steps runs at 50% charge. With no input, the rider tumbles forward (head–hip lean above 0.8) and does not land upright.
- **Tipping back:** holding ↓ while tipped forward registers as tipping. The rider lands feet or back first in an upright or back pose, with no more injury than the run with no input.

`RUN.hitLog`, if a test sets it to an array, records each Safety hit (time, part, raw and protected speed, tier) for probes.
