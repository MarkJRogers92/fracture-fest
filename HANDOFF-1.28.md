# Fracture Fest 1.28 — changelog

1.28 answers the question players kept asking in Safety Trials: do I stay in the cart, or come out and land on the mat? The answer is now plain in the play itself, not only in the text. The goal is the rider on the mat, and the rider is visibly thrown clear of the cart at the edge.

## Thrown clear at the edge — `src/60-game.js`

On Civic Center Steps the rider came loose as the cart rolled off the top step, but kept falling right beside it, so it looked as if you were still riding the cart. In Safety, the edge now throws the rider clear:
- **The rider** gets a small lift (0.8 m/s) over the cart's rim.
- **The cart** keeps only 55% of its speed, drops 1.5 m/s faster and tips nose down. It falls short and tumbles down the steps.
- The rider ignores the cart for 1.6 s, as at the Car Wash kicker, so the two don't catch on each other.

Riding in the cart used to brake a hard launch as the cart hit the steps. Thrown clear, nothing does, so a strong launch overshot the mat. The speed above a medium launch (7.3 m/s) is now eased to 45%, which keeps the landings spread across the charge meter.

With no steering, the rider now lands at:

| Charge | 30% | 40% | 50% | 60% | 70% | 80% |
|---|---|---|---|---|---|---|
| Lands at (m) | −0.5 | 0.3 | 0.6 | 1.3 | 2.1 | 3.2 |

The mat's three lanes sit at about −0.2, 1.0 and 2.2 m, and each is 3 m long. Each lane can now be reached from about 40–50% of the meter, a little wider than before. Before, every hard launch landed at 1–2.3 m and only a narrow band reached the close-in lane.

The Freight Yard already pushed the rider off the dock edge, so only its cart changes: it slows and tips away the same way. The Car Wash kicker is unchanged.

**YOU'RE FLYING!** pops at the throw, at the Car Wash kicker too, with *steer onto the mat · brace on green* under it. The run records the throw as `RUN.thrownClear`.

## The goal, in plain words — `src/56-safety.js`, `src/60-game.js`

Each stage has a `goal`:

| Stage | Goal |
|---|---|
| Civic Center Steps, Freight Yard, Suds City Car Wash | Land on the crash mat |
| Drainpipe Skatepark | Ride through the bowl to the green line |
| Skyline Parkade | Ride into the EXIT lane |
| Mercy Ramp | Stop in the green drop-off box |

While you aim, a **GOAL** line heads the step guide. The stage card in the menu opens with it too, adding *your rider, not the cart* on the mat stages.

## Wording

| Where | 1.27 | 1.28 |
|---|---|---|
| Ride step, Steps | Stay seated. The steps throw you clear of the cart. | Just ride, press nothing. At the top step you fly out. |
| Ride step, Freight Yard | Stay seated. The dock edge throws you clear of the cart. | Just ride, press nothing. At the dock edge you fly out. |
| Ride step, Car Wash | Stay seated. The kicker throws you into the pit. | Just ride, press nothing. The kicker throws you into the pit. |
| Ride step, ride-down stages | Stay seated. … | Ride it down. … |
| Land step | Hold Space as the ring turns green · arrows steer | Steer onto the mat · hold Space as the ring turns green |
| Space on the approach | STAY SEATED | NOT YET *no bailing in Safety · you fly out at the edge* |
| Stage card, Ride | Stay seated: no bailing in Safety | Just ride, press nothing: you fly out at the edge |
| Stage card, Land | Steer onto the mat. … | Steer yourself onto the mat. … |

The title-screen controls line and the tutorial's Safety card use the same words.

## Tests

`safety-guide.js` now also checks:
- the goal on the stage card and at the head of the Launch step, and that it is gone in the air;
- the throw on the Steps: `thrownClear`, the YOU'RE FLYING pop, and the rider and the cart more than 1.2 m apart half a second later;
- that launches at 30%, 50% and 70% charge land inside the mat's lanes, each further than the last;
- the new wording.

`safety-landing.js` checks the stage card's goal and Ride step.
