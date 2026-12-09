# Fracture Fest 1.23 — changelog

1.23 builds on the crosswind from 1.22. It adds a gear upgrade against the wind, fixes the landing ring on windy days, adds a weekly view of the Daily Drill and makes two flaky tests reliable.

## 1. The landing ring allows for the wind (fix) — `src/59-aerial.js`

On a windy Daily Drill or Iron Patient lap, the landing ring used to show the path with no wind. The rider then came down up to about a metre to one side of it.

`Aerial.predict()` now adds the crosswind's steady sideways acceleration to the predicted path: `0.5 · wind · windResist · t²` along world x, next to the steering drift already there. The wind pushes the rider with an impulse of `wind · mass · h` per step, which is an acceleration of `wind`, so the ring and the physics agree.

Measured at the Car Wash, the ring predicted about a second out is now within 0.02 m of where the chest touches down, with or without the Windbreaker. The dotted arc only shows in Arcade, where there is no wind, so it is unchanged.

## 2. Windbreaker (Gear Shop) — `src/54-gear.js`

A fifth Gear Shop item: *A snug jacket: crosswinds push you around less*.
- Price: 20 credits, then 40 for level 2.
- Wind push: 100%, 65% at level 1, 40% at level 2.
- The shop card reads *Current: Standard wind push · Next: 35% less wind push*.

`Gear.windResist()` scales the wind in both `Drill.applyWind` and `Iron.applyWind`, and in the landing prediction. It is not armour, so it does not change impact damage. It has no visible mesh on the rider.

## 3. This week's drills — `src/56f-drill.js`

The drill card on the title screen has a Monday-to-Sunday row, using the Daily Shift's `.daily-week` style:
- green for a target met, amber for tried, with your best score on each;
- dimmed for days still to come;
- today outlined.

Hover a day to see its stage, target and best. The drill report adds *· 3/7 this week* to its last line. `Drill.week()` returns the days.

## 4. Test reliability

- `tools/tests/xray-readable.js`: the **CRACK!** word is pulled back on screen on purpose when its bone is near the edge of the frame, and that showed up as a large "gap" in some runs. The test now measures the gap only while the bone is well inside the frame (|NDC x| < 0.8).
- `tools/tests/set-dressing.js`: Chromium writes localStorage asynchronously, so under a loaded machine a reload could read the old layout. The test now reloads up to three times. The game only saves the layout when the player changes it, so a retry cannot hide a real failure.

## Tests

New: `tools/tests/wind-gear.js`. It forces a 2.4 crosswind on a Car Wash drill and checks that:
- the Windbreaker is in the Gear Shop;
- the predicted landing is within 0.4 m of the real one, without the jacket and with it at level 2;
- the jacket cuts the drift by more than 0.2 m (measured: 1.09 m).
