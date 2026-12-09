# Fracture Fest 1.29 — changelog

1.29 gives each key one job in the Safety Trials air. Players were unsure whether to hold Space while steering. The answer used to depend on height and on whether an arrow was held:
- **Space on its own:** braced.
- **Space with an arrow:** flipped the body over and used up the steering.
- **Near the ground:** Space braced either way.

Now:
- **Arrows:** move you.
- **Space:** braces.
- **The body:** turns head up by itself.

## Arrows move, Space braces — `src/59-aerial.js`, `src/60-game.js`

- **Tuck and turn is gone.** `Aerial.step` no longer takes a turn input, and `Aerial.turning()` is gone. Space with an arrow now braces and slides you at the same time, as each would on its own. In Arcade, Space and an arrow still flip.
- **The body rights itself (`selfRight`).** In Safety, whenever the head is less than about 37° above the hips (head–hip line below 0.6 of vertical), the whole body turns about its centre until the head is up. The landing spot does not move.
  - The turn rate is 5.5 rad/s at most, scaled by the Air Control gear. It eases off as the body comes up.
  - A brace only steadies the torso once the body is head up, so the two never fight.
- **Probe results.** On the Steps, the Freight Yard and the Car Wash, at 20%, 50% and 80% charge:
  - Untouched flights barely engage it, and land as before (mostly feet first).
  - With a hard tumble forced in the air (7 rad/s whole-body spin), no flight came down head first. A first, weaker tuning (4.2 rad/s, starting below 0.35) still let six of the nine land head first.
- **The Mid-Air Save is gone.** It paid for turning a head-first fall around, which is now automatic. Its skill credit, pop and `turnSec`/`saves` bookkeeping are removed.

## The Land step, one instruction at a time

The hint at the bottom changes as you fly (`landHint`, `updateLandHint`):

| When | Hint |
|---|---|
| Thrown clear | **Arrows: move over the mat**, with *wait for the green ring* under it |
| The ring turns green (or you brace) | **Hold Space now**, in green |

The brace step stays up until the hint fades after landing. `SafetyAir.ringState()` gives the ring's current call. `updateLandHint()` runs each frame right after `SafetyAir.drawRing`, so the hint and the ring change in the same frame.

The ring's waiting label is now **WAIT** instead of BRACE. BRACE read as an instruction to press Space before it was time. NOW!, PERFECT, BRACED and TOO EARLY are unchanged.

## Wording

| Where | 1.28 | 1.29 |
|---|---|---|
| Aim line | hold Space, let go in the green | hold Space, let go in the green part of the meter |
| Air card label (Safety) | Steer onto the mat | Air control (the hint already says where to steer) |
| YOU'RE FLYING sub-line | steer onto the mat · brace on green | arrows: move over the mat |
| Title controls | Then arrows steer you onto the mat; hold Space as the ring turns green. | Then the arrows move you over the mat. Hold Space when the ring turns green. |
| Controls table | Safety: brace · Safety: turn body | Safety: move in the air (arrows) · Safety: brace on green (hold Space) |
| Loading tip | hold Space + an arrow in the air to turn your feet under you | the arrows move you over the mat. Your body turns head up by itself. |
| Report tips | Brace as the ring closes. / Steer onto the crash mat. | Hold Space when the ring turns green. / Use the arrows in the air to move over the mat. |
| Career *Feet First* | Hold the brace action and steer in the air to turn your feet under you. | Your body turns head up in the air. Move over the mat and brace on the green ring to land on your feet. |

## Tests

`safety-guide.js` now also checks:
- **The Land hint's first instruction:** *Arrows: move over the mat* and *wait for the green ring*, without *Hold Space now*.
- **The ring turning green:** the ring reads NOW! before the landing.
- **The switch:** a frame later, the hint reads *Hold Space now*, without the arrows line.
- **Righting:** in the three charge runs on the Steps, the head is above the hips at touchdown.

The README's Safety section and controls table are updated to match.
