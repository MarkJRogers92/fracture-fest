# New rides: office chair, hospital gurney, kids' wagon (short design)

## Intent

Three more rides alongside the shopping cart and wheelchair, so runs feel different and players have something new to earn. Each ride must play differently, not just look different. Anti-goal: anything that looks cheaper than the existing rides or slows the first load.

## Approaches considered

- **Procedural models, like the wheelchair (chosen).** Built from tubes and simple shapes in `src/36-vehicles.js`. No Meshy credits, matches the existing look, adds a few KB of code and no download.
- **Meshy models.** These could carry more detail, but they cost credits, add hundreds of KB each to the first load, and would clash with the procedural cart and chair.
- **Reskins with shared handling.** Cheapest, but it fails the "plays differently" goal.

## Design

- **Office chair:** a five-star base on casters, a gas lift and a padded seat that swivels. Fast, very loose steering, little grip. The seat spins freely, and a bail adds extra spin, so it is the flip and spin ride.
- **Hospital gurney:** a long frame with a mattress, a raised headrest and four casters. Heavy and slow to turn. The rider lies on it, feet first, and a bail throws them a long way.
- **Kids' wagon:** a low red tub on four wheels, with a pull handle that swings loosely. Short wheelbase, twitchy steering, tips over easily. The rider sits cross-legged with the knees up.
- **Shared:** all three use the existing physics body, injury pipeline, replay, ghost, report and records (`recordKey`). Each gets its own colliders, seat pose, rider offset and handling numbers (`speed`, `steer`, `yaw`, `grip`, `angularDamping`, `huckSpin`), plus a surface entry so hitting the ride registers as a named material.
- **Unlocks (my call, pending your choice):** earned with Arcade stars like the paints. Proposed thresholds: wagon at 4 stars, office chair at 8, gurney at 12. A locked ride's button shows a lock and the stars needed.
- **Title UI:** the ride row grows to five buttons and wraps on a phone. Controller navigation and `aria-pressed` work the same as now.
- **Modes:** Arcade, Daily Shift and Career's free contracts. Safety Trials stay cart-only except the existing wheelchair stage, because Safety balance is tuned per ride.
- **Strings:** taglines and hints that check for `wheelchair` are generalized per ride.

## Left to the builder

Exact handling numbers (tuned by play and the regression matrix), seat poses, paint hooks for the Unlocks repaint, and a test (`rides.js`): every ride launches, scores, replays and reports on every course; unlock gating works; no console errors.
