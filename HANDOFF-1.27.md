# Fracture Fest 1.27 — changelog

1.27 makes Safety Trials easier to read. Players were unsure whether to bail out of the cart, stay in it, or how to move in the air. Safety now walks each run through three steps, says plainly that there is no bailing, and stops Arcade habits from spoiling the landing.

## Three-step guide — `src/60-game.js`, `src/56-safety.js`, `src/00-head.html`

**In a run.** The hint at the bottom of the screen starts with three pills: **1 Launch · 2 Ride · 3 Land**. The current step is lit in teal, and the steps already done are outlined in green. Under the pills there is one line on what to do now:

| Step | When | Line |
|---|---|---|
| Launch | Aiming | *Aim at the ✚ beacon · crash mat close in*, with the charge meter and *hold Space, let go in the green* |
| Ride | The cart is rolling | The stage's own line, such as *Stay seated. The steps throw you clear of the cart.*, with *← / → steer · Shift brake · no bailing in Safety* |
| Land | The rider has been thrown | *Hold Space as the ring turns green · arrows steer* |

Each stage has its own Ride line (`seat` in the stage table):
- Steps: *The steps throw you clear of the cart.*
- Freight Yard: *The dock edge throws you clear of the cart.*
- Car Wash: *The kicker throws you into the pit.*
- Skatepark: *Carry speed through the bowl to the green line.*
- Parkade: *Steer right into EXIT and hold the brake.*
- Mercy Ramp: *Brake down both flights to the green box.*

**In the menu.** The stage card swaps its one-line tip for the same three steps:
1. **Launch:** Aim at the ✚ beacon over the mat.
2. **Ride:** Stay seated: no bailing in Safety.
3. **Land:** Steer onto the mat. Hold brace as the ring turns green.

On the stages without a mat, the Ride step gives the stage tip, and Land says to brace if you are thrown.

**Less doubled-up text.** In Safety, the air card drops its row of key chips, since the guide already says what the keys do. It keeps the mode (*Steer onto the mat*), the air meter and the landing call (*Landing: feet first*). The card sits a little higher, clear of the guide. On narrow screens it moves above the touch buttons.

The title-screen controls line now opens with *No bailing here*. The tutorial's Safety card says *No bailing here: stay seated, and the steps throw you clear* in place of the brake tip.

## No early brace on the approach — `src/60-game.js`

In Crash Arcade, Space on the approach bails. On the crash-mat stages of Safety (steps, Freight Yard, Car Wash), the same press used to start the brace. The brace had then tired by the landing, which graded *Braced too early*. Now a press while the rider is still in the cart:
- does not brace;
- shows a **STAY SEATED** *no bailing in Safety · brace when the ring turns green* pop, once per run.

Space in the air braces as before. On the stages you ride down (skatepark, parkade, Mercy Ramp), Space on the approach still braces, since the crash can come while you are still in the cart. On touch screens, the action button reads **Brace in the air** during the ride on the crash-mat stages.

## Tests

New: `tools/tests/safety-guide.js`. It checks:
- the stage card's three steps;
- the lit step and its line while aiming, rolling and flying;
- the STAY SEATED pop, with no brace and no bail, on the plaza approach;
- that Space in the air braces;
- that the air card hides its key row in Safety;
- that Space on the parkade approach still braces;
- that Arcade still bails on Space and shows no guide.

Updated for the new wording: `safety-landing.js` (the stage card) and `carwash-fans.js` and `safety-landing.js` (the aim hint, now *Aim at the ✚ beacon · crash mat …*).
