# Fracture Fest 1.81.0

## What players see

The title now shows a single illustrated course. Use the arrows to cycle, open the picture to see every venue, or use the ride button to pick a vehicle and browse the collection. Stunt Book is next to Scout on the Arcade screen. More modes groups multiplayer, circuits and daily events under the relevant tab. The venue picker retains medal progress. Escape and the controller back button return to the opener.

Regular Safety Trials have three checks. Push in the marked gold band, land on the mat or cross near the center of the line, and earn a medal. Completing all three pays five extra credits. Each consecutive medal after the first adds another two credits per run, capped at ten. A failed or abandoned push breaks the streak. Standard trials keep the current streak in memory and the personal best in `ff-rescue-v1`. Existing saves require no migration. The shield and combo rewards stay out of competitive modes, lessons, circuits, Iron Patient and Career.

A gold push uses the percentage visible on the meter. It softens the first hard hit, including contacts within the next 160 ms. The rider still needs to steer and brace. A brief bounce no longer regrades that landing. On mat stages a successful feet-first or back landing with a good or perfect brace lets the foam slow the whole rider instead of tripping them by the feet. The result screen offers the exact same mat for practice, or a fresh mat with R. A failed trial can be replayed without replacing a qualifying ghost or best replay.

For regular Skyline Parkade, aim fully right into EXIT, let go of steering, push at 8–30%, then hold Brake through the green line while seated. The optional skill run gives its own coast-then-brake instruction. The mat stages tell players when they will be thrown and when to brace.

## Graphics and loading

Cached course groups leave the scene while inactive. Camera obstruction checks skip distant scenery. The airport rail and baseboard geometry has more separation to reduce flicker. Check physical Retina Safari and Chrome in motion. Stable graphics remains available.

## Source and release ownership

The build was reconstructed from the saved 1.80 source package after a workspace outage. This package contains source and both builds. The 1.71.1 reference is `MarkJRogers92/fracture-fest` at `0a828098edaefc4ecfed57d8a980af51dd46f07a` on `claude/brave-babbage-ivkq4f`. See [1.71.1](HANDOFF-1.71.1.md) for the December 12 publication record of Claude artifact `1797116244-31be`. The standalone project includes [1.80](HANDOFF-1.80.md). Do not stack older patches. The owner publishes through [the existing ChatGPT Site](https://fracture-fest.markjrogers92.chatgpt.site). Development handoffs confer no publication rights.

Of the final 337 web files in 1.71.1, 335 carry over byte for byte, including all 260 voice clips and the Gutterball recording. The two regenerated outputs are `game.js` and `index.html`. Bulk Barn adds `sfx/amb_barn.mp3`. The 32 additional 1.80 lines still use the established text and local speech fallback. The earlier Gutterball audio generator would overwrite the recording if rerun.

## Verification

- 74 unit checks passed. The mobile rescue test covers the power meter, shield, report, same-mat retry, injury rejection, saved records and cached venues.
- The controlled Civic Center Steps comparison used an identical mat and a 50% push. The headfirst attempt scored four injury tiers. The feet-first attempt scored zero and received one brace grade. The Parkade test crossed EXIT seated at about 3.34 m/s on desktop and touch.
- The web build test loaded 51 sounds, tested voice delivery and played Crash through the report.
- This was targeted testing. The full suite and physical Mac verification remain outstanding. A cloud browser without WebGL cannot establish graphics quality. Run `node tools/tests/first-crash-warm.js` by itself to check shader warm-up on all ten courses, including Gutterball and Bulk Barn.

