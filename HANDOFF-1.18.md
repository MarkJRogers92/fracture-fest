# Fracture Fest 1.18 — handoff

This builds on 1.17 (see `HANDOFF-1.17.md`). Build with `npm ci` and `npm run build` as before. This release adds three things:

- **set-piece combos**, which reward mixing props;
- **prop stunt contracts**, which give each dressed course a goal that needs a prop;
- **the replay postcard**, a framed still of any replay moment.

## 1. Set-piece combos (`src/59g-dressing.js`)

- **Why:** in 1.17's balance runs, cart rows paid the most of the three props, so filling every slot with carts was the obvious choice. A combo makes a mixed layout worth trying.
- **Rule:** each prop type counts once, the first time it pays in a run:
  - mattress: the first bounce;
  - cart row: RE-STOCKED;
  - wet floor: SLIP 'N' SLIDE or the sign.

  | Combo | When | Pays |
  |---|---|---|
  | DOUBLE BOOKING | The second different type pays | 1,500 |
  | FULL HOUSE | The third type pays | 4,000 more |

  Both go through `pay()`, so hype and a Called Shot apply. `RUN.dress` gained `paid` (types in the order they paid), `double` and `full`.
- **On screen:**
  - Both combos float a comic word above the prop.
  - FULL HOUSE also gets a HUD pop, 0.9 s after the prop's own pop, since the HUD has a single pop line. It also has its own chime and a hype bump.
  - The report adds a *Double booking* or *Full house* row. A layout with two or more types that earned neither shows *Set piece missed* with the rule, so players learn about it.
- **How often:** I tried every arrangement of mattress, wet floor and carts across the plaza's three slots, at three charges, with no bail and with a front flip: 36 runs. Two earned DOUBLE BOOKING (2,088 and 1,530) and none earned FULL HOUSE. Steering will make combos more common in real play. FULL HOUSE is meant to be rare.

## 2. Prop stunt contracts (`src/55a-contracts.js`)

Each dressed course gets a fourth stunt contract (the Parkade a sixth). Its prop goal reads `RUN.dress` and says which prop to place.

| Course | Contract | Goals | Payout |
|---|---|---|---|
| Civic Center Steps | Soft Furnishings | Bounce off a mattress twice (place one with Tab) · flail in the air for 0.25 s | 1,800 |
| Freight Yard | Stock Take | Scatter a cart row for RE-STOCKED (place one with Tab) · hit a cardboard box | 2,000 |
| Skyline Parkade | Slippery Customer | Slide 2 m on a wet floor (place one with Tab) · hit a perfect bail | 2,200 |

- `prop(text, met)` is the new goal helper. It is false on an undressed run.
- More contracts also mean more possible clears for unlocks (`Contracts.clearedCount`). No threshold changed.

## 3. Replay postcard (`src/57-replay.js`)

- **The button:** **Postcard** in the replay actions, next to **● Save clip**. **C** on the keyboard and **LB** on a controller also work. Recording a clip disables it, like the other controls.
- **What it makes:** a 1280-wide PNG:
  - the frame on screen, rendered fresh;
  - a cream border;
  - a crooked red *GET WELL SOON · ER <date>* stamp over the photo's corner;
  - the logo and *Greetings from <course>* (plus *(dressed set)*) on the left;
  - the score (or condition in Safety) and *n diagnoses · worst: <label> (<detail>)* on the right.

  The worst diagnosis is the highest tier, with the higher bill breaking ties.
- **Saving:** it uses the same path as clips (`deliverClip`): the artifact viewer's downloads capability inside Claude, a download link as a plain file. The file is `fracture-fest-postcard-<course>-<score>.png`.
- `Replay.postcardCanvas()` is exported for tests.

## 4. Tests

| Test | What it checks | Result on this build |
|---|---|---|
| `set-dressing.js` (extended) | As in 1.17, plus: the all-mattress run with Soft Furnishings selected reports *Met · Bounce off a mattress twice*; a mattress / wet floor / cart row layout with a 0.8 front flip pays DOUBLE BOOKING (carts then wet floor, 2,088) and shows the report row. | Pass (run in parallel with `postcard.js`). Bounces 2 for 1,997, unchanged; combo carts + wet floor for 2,088. |
| `postcard.js` (new) | A Freight Yard run, replay at the biggest hit: the button exists; the canvas is 1280 × 848; the button downloads `fracture-fest-postcard-loading-dock-<score>.png`, a real PNG, and the status reads *Postcard saved*; **C** saves another. | Pass. 1280 × 848, about 800 KB. |

The whole suite passes on this build, run in four parallel batches plus `xray-readable` on its own: `regress`, `seedtest`, `settle-report`, `settle-view` (97.4%, unchanged), `cliptest`, `bail-window`, `trick-finish`, `careertest` (needs the local server on port 8038), `bullet-doubles`, `landing-guide`, `called-shot`, `input-transitions`, `set-dressing`, `postcard`, `career-progress` and `xray-readable` (max gap 0.25 m).

## 5. Not done

- FULL HOUSE never came up in scripted runs. If players never see it either, lower the bar, for example by counting a cart row that is merely touched.
- The postcard has no share sheet. On a phone, the downloads capability saves the file and the player shares it from there.
- Prop contracts don't check the layout when you pick one. The goal text says what to place, and the goal simply fails on an undressed run.
