# Fracture Fest 1.11 — handoff

This builds on 1.10 (see `HANDOFF-1.10.md`). Build with `npm ci` and `./build.sh` as before.

## 1. The sun sets as you play (`src/11-lighting.js`)

- **Dusk preset.** New `dusk` preset (blue hour): the sun sits on the horizon, the sky is deep blue and purple, and the exposure and hemisphere light are raised so the course stays readable.
- **A clock.** "Course default" now runs a clock from 0 to 3 (midday → golden → sunset → dusk).
  - The clock starts at the course's own mood.
  - It advances `RATE` (1/300 per second) while a run is going (`Lighting.tick(dt, playing)` from `update()`).
  - Each run start adds `PER_RUN` (0.035) with a 1.2 s glide (`Lighting.nextRun()` in `startRun`).
- **Blending.** `mixP` blends two presets: colours in linear space, arrays and numbers lerped. `atClock(t)` gives the mix for any clock value.
- **Environment re-bake.** The environment map is re-baked only when the clock has moved 0.05 since the last bake (about every 15 s of play), and at the end of each glide.
- **A new day.** After dusk holds (clock 3.4), the next run glides back to the course's mood over 3 s and shows **A NEW DAY**.
- **Saved.** The clock is stored per course in `ff-clock-v1`.
- **Pinned moods.** Pinned moods (Midday / Golden hour / Sunset / Dusk in Settings) do not move.
- **Debug.** `Lighting.setClock(t)` jumps the clock for testing.

## 2. Windows switch on one by one (`src/10-core.js`, `src/20-level.js`)

- **Glow map.** Every window now has a glow colour in `TX.windowsGlow`: mostly warm, some cool office light, a few with blinds.
- **Rank map.** A new `TX.windowsRank` (nearest-filtered) stores each window's switch-on order. The windows drawn lit by day rank first.
- **Shader.** In `cityFacade`'s shader, a window glows only when its rank is under `ffLit.x`. That value is a shared uniform like `ffCloud`, set from the preset's `lit` (day 0.07 → dusk 0.62).
- **No repeats.** The order is shuffled per tile (`floor(vEmissiveMapUv)`) and per 37 m of world space, so tiles do not repeat.

## 3. Safety Trials: turn your body in the air (`src/59-aerial.js`)

- **Controls.** `Aerial.step(..., wantsTurn)`: in Safety, holding brace with an arrow turns the whole body about its centre of mass (`spinWhole`) at 3.6 rad/s × the kit's air control.
- **Costs.** Turning costs 0.62 of air reserve per second. It does not drift you.
- **Not braced while turning.** `updateBrace` refuses the brace while `Aerial.turning()`, so you must finish the turn and let go of the arrow to brace. The brace reserve is not drained while you turn.
- **Air card.** It gets a third chip (`Space + ↑↓←→ turn body`) and a landing call (`#air-call`) from `SafetyAir.forecast()`. The landing ring turns red on a head-first call.

## 4. Safety skills (`src/56b-safety-air.js`, new)

- **`forecast(landIn)`.** Picks the part that reaches the ground first if everything keeps moving for `min(landIn, 0.45)` s. The chest counts as back or front, the same way as Arcade's landing styles. A head-first call beeps once per flight.
- **`step(h)`** (each substep after the world step):
  - tracks when the brace started and air time
  - adds up turning time
  - on touchdown after 0.3 s of air, calls the landing (`STUCK THE LANDING`, `BACK SLAP`, `FOOSH`, `HEAD FIRST`…) or a **MID-AIR SAVE** (a head-first call was seen, you turned, and you landed on something else)
- **`braceFactor(v)`.** Replaces the old 0.51 / 0.90 in `onImpact`:
  - 0.40 for a **perfect brace**: braced within 0.3 s of a hit of speed 4 or more (popup at most every 0.6 s)
  - 0.51 for a normal brace
  - 0.90 unbraced
- **`skills(result)`.** Returns the report's skill list. Credits go through the new `Gear.grant(n)`.

| Skill | When | Credits |
| --- | --- | --- |
| Feet first | first touchdown on the feet | 6 |
| Back slap | first touchdown on the back | 3 |
| Perfect brace | each one, up to 3 | 4 |
| Mid-air save | each one, up to 2 | 8 |
| Head protected | reached the checkpoint with no head hits | 5 |

## 5. Iron Patient (`src/56c-iron.js`, new)

- **Stages.** The five circuit stages in order, looping.
- **Health pool.** One pool of 40 damage points (`Safety.burden`).
  - **Cost per stage:** burden, plus 5 for a severe injury, plus 8 for a missed landing (the stage repeats). One stage costs at most 18.
  - **Heal:** Silver heals 1, Gold heals 4.
- **Wind.** From lap 2, a crosswind along world x (`applyWind`, only while airborne). It starts at 1.5 m/s² plus a random amount up to 0.8, adds 0.9 per lap, and caps at 4.2. A new direction is rolled per stage.
- **Unlock.** Opens once Civic Center Steps has a medal (`Safety.isUnlocked('loading-dock')`). It plays every circuit stage even if not yet unlocked normally (`chooseCourse(id, true)`).
- **Flow.**
  - `startIron()` → `Iron.begin()` → `begin()`.
  - `startRun` calls `Iron.onStart()` and moves to `Iron.course()`. Starting again while a stage is unfinished restarts the gauntlet.
  - The report shows the Iron section, then **Next stage** or **Go again** (or **New gauntlet** when it ends) and **Restart gauntlet**.
  - Leaving to the course menu ends it.
- **End.** The gauntlet pays 4 credits per stage cleared. The best is saved in `ff-iron-v1`.
- **HUD.** `#iron-hud` under the condition shows stage, lap, wind and a health bar.

## 6. Checks run

- **Regression.** The full run (every mode, ride and course, plus the Daily Shift) reached the report with no page errors. The hold-to-flip test and the settings test also passed.
- **Safety test.**
  - Space + ↑ for 0.35 s on Civic Center Steps: feet-first landing, perfect brace, report skills +15 credits.
  - Space + ↓ for 0.9 s on Freight Yard: the call went Feet first → Tailbone → Head first! → Hands, so turning really changes the landing.
- **Iron Patient.** A full gauntlet played out (health carried over, the missed landing repeated the stage, the gauntlet ended with the best saved and credits paid). Lap 2 rolled a wind, the HUD showed it, and the stage ran with no errors.
- **Screenshots.** Taken of the clock from midday to dusk (garage and plaza), the menu card, the mid-air head-first warning and the report.
