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
