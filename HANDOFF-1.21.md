# Fracture Fest 1.21 — changelog

1.21 gives Safety Trials a reason to come back every day, the **Daily Drill**. The paramedic also stops standing still: after every crash, in every mode, she jogs over to check on the rider.

## 1. Daily Drill (`src/56f-drill.js`)

### What it is

Each calendar day picks one drill from the date (seed `fracture-fest:drill:<date>`), so everyone gets the same one:
- **Stage:** Civic Center Steps, Freight Yard or Suds City Car Wash, the three stages with a crash mat.
- **Mat lane:** −1, 0 or 1. The lane is named as the aim hint names it: *close in*, *on the left*, *at the front of the pit*, and so on.
- **Wind:** none on about 45% of days, otherwise a crosswind of 1.4 to 2.8 either way.
- **Target:** 120, 125 or 130, minus 10 on a windy day.
- **Name:** a flavour name, such as *Fire Drill* or *Refresher Course*.

If today's stage is still locked for the player, the drill runs on Civic Center Steps with the same lane and wind.

**Drill score** = rider condition + 25 for a bullseye or 10 for the mat + 15 for a perfect brace or 6 for a good one. A trial that is not passed scores 0.

The largest possible score is about 140. Without the mat it is at most about 115, so on most days you have to land on the mat to meet the target. Meeting the target for the first time on a day starts or extends the streak; a missed day resets it. Today's best and the streak are saved in `ff-drill-v1`, which keeps the last 60 days.

### Where it shows

- **Title card:** on the Safety title screen, between the stage card and Iron Patient. It has two lines (*Plaza · mat close in* / *Wind → 2.2 · Target 110 · Best 111 · Streak 2*) and a **Start drill** button (**Play again** once the target is met).
- **During the drill:**
  - The HUD course label reads *Daily drill · <course>*.
  - On a windy day the aim hint adds the wind (*Crash mat at the front of the pit · crosswind → 2.2 · Release in the green*).
  - The wind pushes the rider in the air, the same way as Iron Patient's (`Drill.applyWind`, next to `Iron.applyWind` in the physics step).
- **Report:** a **Daily drill** card sits at the top of the Safety report. It shows the score and either *Target met* / *Cleared* or the target, the sum (*condition 96 + perfect brace 15*), today's best and the streak. The **Next trial** button is hidden during a drill. A drill that is still open after midnight says so instead of scoring.

### The fixed mat

`SafetyMat.preview()` checks `Drill.active`. When the drill's stage is the active course, it places the mat in the drill lane, using a seed from the date (`drill:<date>:<course>`), so the spot and the jitter are the same for everyone. It then keeps that mat on every retry; the usual one-new-lane-per-attempt rule does not apply. When the drill ends, the next preview picks a normal lane again.

### When it ends

The drill is on only while its stage is the active Safety course (`drillOn()` in `src/60-game.js`). It ends:
- when you go back to the course picker;
- when you pick a different stage;
- when you start Iron Patient.

Starting the drill also ends a running Iron Patient gauntlet. A drill skips the auto-start of the Safety tutorial, as the Daily Shift and Iron Patient already do.

### Other changes

- `SafetyMat.laneName(course, lane)` is new. `side()` now uses it.
- `SafetyMat.place(lane, seedKey)` takes an optional seed.
- The wind arrows were backwards. The world's +x axis points to screen-left from the start deck, so a positive wind now shows **←**. Iron Patient's HUD had the same mistake and is fixed too (`src/56c-iron.js`).
- The HUD course label is refreshed when you go back to the course picker, so it no longer shows a mode you have left.

## 2. The medic checks on the rider (`src/56e-medic.js`)

`assets/medic.glb` is repacked with six clips: idle, cheer, thumbs, shrug, run and inspect. The new run and inspect clips are from the same Meshy rig. The file is now 634 KB.

Once the rider has settled after a crash, and after any landing reaction has played out, she runs over at 4.3 m/s:
- In Safety Trials she starts from her post by the mat.
- In Crash Arcade, or if her post is more than 14 m away, she runs in from the camera's side.

She stops beside the pelvis, side-on to the camera so she never blocks the view, and plays the inspect clip. Then she gives a thumbs up if `RUN.injuries` is empty, or goes back to idle. If the body slides more than about 2 m away, she follows it.

She is hidden in replays. A retry sends her back to her post (in Arcade she disappears).

The report usually freezes the scene, so she needs two changes to keep moving there:
- `frame()` keeps rendering while `Medic.busy` is true, that is, while she is running or a clip is still playing (at most 8 s).
- `FF.advance` steps her in the same way.

## Tests

- **New:** `tools/tests/daily-drill.js` checks:
  - the plan depends only on the date, and over 60 days it covers all stages and lanes, with wind on roughly half the days;
  - the card names the lane and the target;
  - the drill starts on its stage, with the HUD label and the mat in the drill lane, and the aim hint names the lane and the wind;
  - the report shows the drill score and no Next trial button, and today's best is saved;
  - a retry keeps the mat in exactly the same spot;
  - going to the course picker ends the drill and clears the label.
- **Extended:** `tools/tests/carwash-fans.js` now also checks that the medic is hidden on the Arcade title screen, runs to the rider after an Arcade crash, ends up tending within 1.3 m of the pelvis, and goes back to her post on a retry.
