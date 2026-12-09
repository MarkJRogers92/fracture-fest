# Fracture Fest 1.22 — changelog

1.22 adds three things:
- the crosswind is now visible;
- the Daily Drill pays a reward;
- a second Meshy rider, **The Patient**, unlocked through the drill.

## 1. Visible wind (`src/56g-wind.js`)

The Daily Drill's and Iron Patient's crosswind used to show only as a number. Now 70 pale streaks drift across the view in the wind's direction while that wind is in play. `Wind.current()` decides which wind that is: the drill's on its own stage, otherwise Iron Patient's, and nothing outside Safety Trials.

How the streaks behave:
- **Strength:** the stronger the wind, the faster, longer, more numerous and more opaque the streaks. Opacity tops out at 0.5.
- **Placement:** the streaks fill a 22 × 7 × 22 m box centred 10 m in front of the camera. They are wrapped in world space, so they stay put as the camera moves instead of jumping with it.
- **Exclusions:** no streak is drawn within 4.5 m of the lens, where it would read as rain. The streaks are hidden in replays.

The streaks are purely visual. They use one `LineSegments` and one draw call, and update in `update()` next to `Medic.update`.

The line under the rider condition, where Iron Patient shows its status, now shows the drill as well: *DAILY DRILL · TARGET 110 · WIND → 2.2*. This is done in `Iron.hud()` using `Drill.hudHTML()`.

## 2. Daily Drill reward (`src/56f-drill.js`)

The first time you meet the day's target, the drill pays Gear credits: **20, plus 5 for each extra day of streak, up to 50**. It pays once per day.
- **Report:** the drill card shows *Target met · +20 credits*, and the credits are included in the report's **Credits earned** total.
- **Title card:** until you meet the day's target, the card says what is on offer (*Target 110 for +20 credits*).

`Drill.finish` now returns `{ html, credits, unlock }`. It is computed in `showSafetyReport` before the credit total.

## 3. The Patient, a second Meshy rider

A new Meshy character: a young man in a pale blue hospital gown, with a foam neck brace, a plaster cast on his left forearm and grippy socks. He was made with Meshy text-to-3D (preview, then a texture refine) in a T-pose and rigged at 1.75 m, the same height as Shaggy.

`assets/patient.glb` is 479 KB: about 6,000 triangles and a 1024² JPEG texture, with no tangents and no clips. It was packed with the same script as the medic, and the build embeds it as `meshy-patient-glb`. Its skeleton uses the same bone names as Shaggy's, so `MeshyRider` binds it to the collision rig unchanged.

### Multiple skins in `MeshyRider` (`src/35-meshy-rider.js`)

- `SKINS` maps a rider id (`meshy`, `patient`) to its embedded GLB.
- Each skin is loaded and bound once. `use(id)` loads it if needed and shows it, and hides any other loaded skin.
- A skin that finishes loading after you have picked another does not take over.
- `updateVisibility` now hides the classic proxy only while a skin is actually shown, so a failed load falls back to the classic rider.
- New exports: `skin`, `use(id)` and `has(id)`.

### Settings and unlock

**Settings → Rider** lists Shaggy, The Patient and Classic. The Patient is disabled, and reads *The Patient (meet a Daily Drill target)*, until the drill has been met once. The unlock is `ff-drill-v1.patient`, which saves that already met a target before 1.22 also get.

When the unlock happens, the drill report adds *New rider: The Patient · Pick him in Settings.*, and the settings refresh at once. A saved `rider: 'patient'` without the unlock falls back to Shaggy.

## Tests

- **New:** `tools/tests/patient-rider.js` checks:
  - the option is locked on a fresh save;
  - after the unlock, The Patient swaps in and Shaggy hides;
  - his hips stay within 0.25 m of the pelvis body through a crash (measured 0.04 m);
  - Shaggy swaps back, and Classic hides both skins.
- **Extended:** `tools/tests/daily-drill.js` now also checks:
  - the visible wind matches the drill's, and the gusts show on a windy day;
  - the HUD line;
  - the first target met pays 20 credits into the Gear wallet, and a second one the same day pays nothing.
