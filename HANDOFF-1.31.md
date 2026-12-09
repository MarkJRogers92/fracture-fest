# Fracture Fest 1.31 — changelog

1.30 made the Safety landing a skill again. 1.31 gives that skill a score to chase. It also adds one progression track that every mode feeds.

## Landing judges — `src/56b-safety-air.js`

On the three crash-mat stages (Civic Center Steps, Freight Yard, Suds City Car Wash), three judges score the run's first landing.

**Base score.** Each landing gets a base out of 10, made of three parts:

| Part | Points |
|---|---|
| Mat | bullseye 4, on the mat 3, a miss 2 minus a point per metre off (never below 0) |
| Pose | upright 3, on your back 2.2, on your front 0.8, head down 0 |
| Brace | perfect 3, good 2, too early 1, none 0; a landing too soft to need one gets 3 |

The pose is read at touchdown, with the same reading that scales the hit in 1.30.

**Judges.** Each judge moves the base by what they care about. Scores are rounded to the nearest half and kept between 0 and 10.

| Judge | Adjustment |
|---|---|
| Dr. Okafor | (pose − 2) × 0.5 |
| Nurse Pat | (brace − 2) × 0.5 |
| The Intern | a random amount from −0.75 to +0.75 |

A base of 10 gets 10 from all three judges.

**On screen.** The cards come up 1.35 s after the landing call:
- The landing call clears, and each card flips up 0.28 s after the last, with a tone pitched to its score.
- The total follows (or **PERFECT 10s**, with a cheer). The cards clear after about 4 s.
- The cards are drawn in the HUD, so the report hides them.

**Saved.** The best total for each stage is kept in `ff-safety-judges-v1`. Replays are not counted.

**On the report.**
- The landing card adds a fourth row: *Judges 24.5 / 30* (with "· best" for a new best).
- Three 10s pays the **Perfect 10s** skill: 15 credits.
- The stage card on the title screen shows *Judges 24.5 / 30* beside the best medal.

**Exports.** `SafetyAir.judge(target, pose, brace)` scores a landing, which the test uses. `SafetyAir.judgesBest(id)` returns a stage's best total.

## Rider Rank — `src/55e-rank.js` (new)

One XP total for every mode, kept in `ff-rank-v1`. Eleven ranks:

> Intern, Orderly, Porter, Paramedic, Crash Test Dummy, Stunt Patient, Frequent Flyer, Bone Collector, Trauma Regular, Head of Ortho, Chief of Crash

They start at 0, 120, 300, 550, 900, 1350, 1900, 2600, 3450, 4500 and 6000 XP.

**XP for a run.**

| Mode | XP |
|---|---|
| Crash Arcade | 10 for the run, plus 1 per 750 points (60 at most), plus 15 for a new course best |
| Safety Trials | 10 for the run, plus condition ÷ 10, plus the medal (Bronze 10, Silver 20, Gold 30), plus the judges' total, plus half the skill credits |
| Career, on top of the mode | 5 per star met this run, plus 20 per new star |

A typical Arcade run pays 30 to 55 XP and a Safety run 40 to 90 XP.

**Rank-ups.**
- Each new rank pays 30 + 20 × rank Gear credits (Orderly 50, up to Chief of Crash 230).
- Ranks 3, 5, 7, 9 and 11 also unlock an air trail colour: Ember, Toxic, Ultraviolet, Siren (flashes red and blue) and Rainbow (cycles).
- In code, `TRAILS[].rank` is the rank index, starting from 0.

**Where it shows.**
- **Both reports** get a Rider Rank card: the rank, +XP, a bar that fills from where you were, and the XP parts (or **Rank up!** with the credits and trail). The card has a gold border.
- **Title screen.** Under the tagline sits a rank badge: number, title, bar and XP to the next rank. Below it are the trail swatches, with locked ones greyed out, and the next unlock is named.
- **Trails.** `src/59c-trails.js` uses the chosen trail colour in place of the usual gold, cyan, violet or mint. *Classic* keeps the old colours, which follow the air controls.

`Career.finish` now also returns `thisRun`, the stars met on this run, for the Career XP.

## Tests

- **New: `tools/tests/rank-judges.js`.** It checks:
  - a fresh save shows Rank 1 · Intern with only the Classic trail open;
  - a Freight Yard perfect-brace run gets judged, and all four parts of the HUD panel show;
  - the report has the Judges row and the rank card, and the stage card shows the judges' best;
  - a perfect landing scores [10, 10, 10] and a missed head-first one scores 1 or less from each judge;
  - an Arcade run pays XP;
  - crossing into Porter pays credits and opens Ember, while Siren stays locked.
- **`tools/tests/safety-landing.js`.** The landing card now has four rows, and the fourth is *Judges n / 30*.

---

# 1.31.1 — bailing at the lip

The player reported that on Suds City the bail came too early: the cart was still on the in-run, and the rider fell out before the kicker. The probe agreed. The perfect-bail window is sized in time (0.38 s, after a 0.45 s get-ready beat), so at Car Wash speeds it opens about 5 m before the kicker, at the bottom of the in-run. A bail at the start of the window threw the rider out there. The get-ready beat began on the downhill itself. The flat courses had the same issue, milder: the window opened 3 to 5 m before the edge.

The automatic throws were fine. With no bail, every course releases the rider at the edge in both modes: the Steps, the Freight Yard and the skatepark as the cart drops, the parkade roof and the Car Wash kicker as the cart tips at the lip, and the Mercy ramp at the ambulance bay.

## The locked-in bail — `src/60-game.js`

- **`bailPress()`** replaces the immediate `releaseRider(true)` in Arcade.
  - A press in the open window, or in the get-ready beat, sets `G.bailQueued = { perfect, t, side }`.
  - Any other press bails on the spot, as before. That means far too early, or late.
  - An early press records `RUN.bailTiming` and pops **TOO EARLY** at once: "bailing at the kicker".
- **`stepQueuedBail()`** runs each physics step while rolling. It releases the rider when the cart reaches `lip − 0.1`, or after 1.2 s if the cart never gets there.
- **Any release takes over.** If something else releases the rider first (a tip at the lip, a drop or a jolt), `releaseRider` uses the queued bail instead. `huck` comes from `queued.perfect`, not from where the cart is now.
- **While locked in:**
  - steering is off, so arrows held for the coming flip don't swerve the cart;
  - the side-bail direction is taken at the press;
  - the rider keeps the seated pose. The brace pose spread the body out and slowed flips, from 1.0 to 0.85 of a turn.
- **Cue.**
  - The banner turns cyan (`.bail-locked`) and reads **LOCKED IN · LAUNCHING AT THE KICKER**, with **HOLD ON…** (or **TOO EARLY**).
  - The lip strip stays lit until the release.

## Car Wash lift — `src/23-carwash.js`

The kicker already throws the cart upward at its lip. Adding the full bail lift there sent perfect bails 21 to 28 m, deep into the brush tunnel. Courses can now set their own lift with `huckLift` and `bailLift` (`[up, forward]`). The Car Wash uses [2.4, 0.4] and [0.9, 0.1].

On the flat courses, the perfect bail's forward push drops from 2.6 to 0.8 (the default `huckLift` is now [5.2, 0.8]; `bailLift` stays [3.2, 0.8]). Leaving at the edge rather than 3 to 5 m before it had added 2 to 4 m to every perfect bail, past the props and set dressing laid out for the old landings. With the smaller push, Civic Center Steps lands at 6.3 to 16.7 m from charge 0.3 to 1 (1.31.0: 6.7 to 15.4 m).

| Car Wash, cart | Perfect bail lands | Early bail lands |
|---|---|---|
| 1.31.0 (left the cart on the in-run) | 12 to 17 m | −4 to −6 m (on the in-run) |
| 1.31.1 (leaves at the kicker) | 11 to 21 m (foam pit to tunnel mouth) | 3.5 to 7 m (apron) |

Flips reach the same turn as before: 9 of 9 on every axis in `trick-finish.js`.

## Tests

- **New: `tools/tests/bail-at-lip.js`.** It covers the five cart courses plus the wheelchair Car Wash and Mercy ramp, at charges 0.3 and 1, with a press at the window opening and in the get-ready beat. It checks:
  - the bail locks in;
  - the rider leaves within 1 m before or 0.6 m after the lip;
  - a press in the window is a perfect bail and a press in the beat is early;
  - on the Car Wash, the perfect bail flies higher than the early one.
- **Tests that bail in the window now ride on until the rider leaves the cart** before they watch the flight: `trick-finish`, `bullet-doubles`, `called-shot`, `landing-guide`, `settle-view`, `set-dressing` and `xray-readable`.
- **`landing-guide.js`.** It skips the lateral-error check when the flight hits a building first. Steered hard right on the Steps, the rider now meets the wall beside the plaza before the ground the ring predicts.
- **`set-dressing.js`.** The Double Booking run tries a few launch strengths (0.8, 0.9, 0.7, 1, 0.6) and keeps the first that pays two props.
