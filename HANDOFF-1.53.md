# Fracture Fest 1.53 | Course sounds and the mall PA

1.53 is a sound release. Every course now has its own background loop, as the mall got in 1.52, and the mall's speakers now talk: after some chimes the PA makes an announcement, captioned during a run. No course changes how it looks or plays.

## What the player gets

### A background loop on every course

Six new recorded loops (ElevenLabs sound effects v3), each picked from two takes by analysis:

| Course | File | What you hear |
|---|---|---|
| Civic Center Steps | `amb_plaza.mp3` | far steady traffic, pigeons, footsteps on stone |
| Freight Yard | `amb_yard.mp3` | an idling diesel truck and a forklift's reversing beep |
| Drainpipe Skatepark | `amb_skate.mp3` | wheels rolling and board pops across the park, wind, a few birds |
| Skyline Parkade | `amb_garage.mp3` | ventilation hum and a car echoing down the levels |
| Suds City Car Wash | `amb_carwash.mp3` | brush motors, water spray, drains |
| Mercy General Ramp | `amb_ramp.mp3` | an ambulance idling and a siren sweeping across town |
| Final Sale Mall | `mall_amb.mp3` (1.52) | escalator hum and far-off shoppers |

- Each plays from the title on, at the same quiet level as the mall's (0.2), in every mode. Picking another course crossfades to its loop over about a second.
- All seven are matched in loudness (about −21 dB RMS). The skatepark is compressed first, so its single loud swell does not leave the rest of the loop near-silent.

### The mall PA

Five announcements read by an ElevenLabs announcer voice ("Smooth Announcer", eleven v4). Each was picked from two takes and given a light PA-speaker treatment (band-limited to 220 Hz–5.2 kHz, a short hall echo):

| File | Line |
|---|---|
| `pa_aisle.mp3` | Attention shoppers: clean-up on aisle five. |
| `pa_cart.mp3` | Will the owner of a red shopping cart please report to the security desk. |
| `pa_escalator.mp3` | Reminder: please do not ride the escalator in a shopping cart. Thank you. |
| `pa_sale.mp3` | Final sale, today only. Everything must go… including, apparently, that shopper. |
| `pa_paramedic.mp3` | Paramedic to the fountain, please. Paramedic to the fountain. |

- **When it speaks.** On arriving at the mall, the speakers chime about 8 s in and the PA speaks 1.8 s after that chime. After that it speaks after every other chime, so roughly once every 1–1.5 minutes.
- **Order.** It reads all five in a shuffled order before any repeats, and a new round never starts with the line just read.
- **The rider comes first.** It never talks over the rider: if the rider is yelling, that announcement is skipped. The rider can still yell over the PA.
- **Captions.** During a run the PA is captioned in the rider's caption box as **PA: …**, and only when Captions is on. On the title the menus fill the screen, so there it is heard but not captioned.
- **Phones.** On touch screens, while the aim hint and charge meter show, the caption sits above them instead of on top of them. The caption box now sizes to its text, so a long line takes two or three lines on a phone instead of a narrow column of four or five.

## How it is built

- `src/20-level.js`, `src/22-garage.js`, `src/23-carwash.js`, `src/24-ramp.js`: each course descriptor has a `bed:` name. The existing `SFX.bed(activeCourse.bed, 0.2)` call in `src/60-game.js` plays it, so no new playback code was needed.
- `src/50b-sfx.js`: the `PA` table of lines and `SFX.announce()`. The caption code the rider's lines used is now a shared `caption(text, seconds)`, which honours the Captions setting.
- `src/25-mall.js`: `Mall.update` counts chimes and sets `paIn = 1.8` after every other one (the first included). It counts down in game time, so it is deterministic under the test clock. `Mall.enter()` resets the speaker schedule when you arrive at the mall.
- `src/60-game.js`: `chooseCourse` calls a new optional `activeCourse.enter?.()` hook after switching course. Only the mall uses it.
- `src/00-head.html`: `#voice-caption` gets `width:max-content` (capped at 80vw), plus a touch-screen rule that lifts it to 180 px from the bottom while `#hint` shows.
- `assets/sfx/` and `dist/sfx/`: 11 new files, 0.6 MB in all, for 48 sounds in total.
  - Loops: 9 s, mono 44.1 kHz at 48 kbps, made seamless with a one-second equal-power crossfade of the tail into the head. The sample jump at the seam is at most 0.051 (the car wash, whose spray is broadband noise).
  - PA lines: mono 64 kbps, peak 0.89, with silence trimmed.

## Decisions

- **Take choice.** Each pair was decoded and measured for level steadiness, clipping, dominant tones and frequency sweeps, rather than picked at random.
  - yard_a opened with a clipped 2.5 s truck rev, so yard_b.
  - ramp_a was only an engine drone with no siren, so ramp_b, which has a real 1.2 kHz → 440 Hz sweep.
  - carwash_a clipped, so carwash_b.
  - paramedic_b was cut off at the end, so paramedic_a.
  - escalator_a and sale_a have the more natural pauses.
- **Loudness.** The loops are matched by RMS to the mall loop rather than normalised by peak. Peak normalisation would have left the plaza and the ramp 18 dB quieter than the car wash.
- **Speaking on the title, uncaptioned.** The PA speaks on the title, because the mall should sound alive there too. It is not captioned there, because the HUD caption box is hidden behind the menus. The test asserts exactly that, so it does not claim a caption nobody can see.
- **Skip, don't queue.** When the rider is mid-yell, the PA skips rather than queueing, so announcements never pile up after a crash.

## Checks

- **New `tools/tests/course-sounds.js`.** Seven courses, seven distinct loops. On the mall, over 125 s on the title, during a run (aim state), with Captions off, and on an iPhone 13:
  - At least 2 announcements, fewer than the chimes.
  - Each announcement 1–3 s after a chime.
  - No line repeated early.
  - Captions only during a run, starting `PA:`.
  - No caption covering the aim hint or meter.
  - The longest line in at most 3 lines on the phone.
  - None of it on the plaza.
  - No page errors.
  - It failed before the change (no loop on the plaza), and on the phone before the CSS fix (the caption covered the hint and meter).
- **`tools/tests/mall-sounds.js`** now expects the plaza's own loop, both before the mall and after leaving it, where it used to expect no loop. It still checks that the mall's loop stops. It now waits for 48 sounds.
- **Caption placement measured on five devices** (iPhone 13, iPhone SE, Pixel 7, iPhone 13 landscape, iPad Mini). The caption clears the hint on all of them.
- **Screenshots** on desktop 1280×720 and iPhone 13: title and run.
- **Speed** (iPhone 13 emulation, Performance setting, frame time mid-crash, average of rounds 1–3, against 1.52): Civic Center Steps 8.1 ms (1.52: 8.9 ms) and Final Sale Mall 6.9 ms (1.52: 6.8 ms), with the same draw calls. The loops are audio only, so the frame cost is unchanged within software-rendering noise.
- **Suite:** 52 tests, 51 passed. `friends-board.js` timed out on a click while three tests shared the machine. Neither 1.53 change touches it, and alone it passes slowly on older builds too (1.51: 423 s). It was rerun on the integrated 1.54 build; see `HANDOFF-1.54.md`.

## Cost

ElevenLabs: 422 credits (12 loop takes at 8.3, and 10 speech takes at 21.5–40), inside the 515 quoted.

## Published

Not published on its own. A 1.54 review candidate arrived before the suite was cleared, and 1.53 went live inside 1.54 (see `HANDOFF-1.54.md`). That includes its six course loops and five PA lines.
