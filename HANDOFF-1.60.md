# Fracture Fest 1.60 | Terminal Velocity

1.60 expands Crash Arcade. It was built as an outside candidate on the published 1.57 branch at `69d907971ec8259a8950b02266b40ca53f6c541f`, then reviewed, integrated unchanged and published on December 12, 2026. See [Integration and publish](#integration-and-publish).

## What to try

Start at **Crash Arcade → Circuit → Terminal Velocity**. A five-stop trip starts on the Civic Center Steps and ends in Airport Baggage Claim. For a quicker look at the scenery, pick **Baggage Claim → Scout** directly in Arcade.

- Try the airport with a low charge and an orange-window bail to land on the moving carousel. At about 75% charge, bail at the lip for a line through the customs gates into the terminal glass.
- Open **Watch replay → Crash reel** on the report. Jump to Impact, then seek back before contact to put the glass, luggage and cart back together. Press **V** in replay to toggle the reel.
- For a closer look at the other courses, scout Skyline Parkade, Suds City Car Wash and Mercy General. Choose the wheelchair to reveal Mercy.

## Terminal Velocity

The three fixed tours stay in the same Circuit menu. The new route lends the player a cart. After each of the first four crashes the player takes one of three perks. The first three drafts also offer a choice of two unvisited courses. A harder goal on the second route pays twice the standard bonus. The fourth draft leads to the airport. A successful glass goal pays 20,000 and completing all five goals earns a further 25,000.

The draft includes nine perks across three rarity tiers. Lead Foot, Frequent Flyer and Human Pinball change launch speed, gravity, steering and bounce. Last Laugh grants a single lift when you hold Flail on the way down. Butterfingers makes breakables more fragile and throws loose objects farther. Insurance Fraud doubles new fracture diagnoses. Showboat and Scrap Dealer add trick and destruction bonuses to the report. Unbreakable covers the payout on one missed goal. The miss never earns a star or counts toward a sweep. This keeps the protection mechanic in the Arcade tour without changing injury rules in Safety Trials.

Six combinations add optional bonuses. The card shows the condition when the other half is already on board. Pause to check your perks and goal.

| Combination | Perks | Condition | Points |
|---|---|---|---:|
| Jet stream | Lead Foot + Frequent Flyer | At least one second airborne | 4,000 |
| Encore | Last Laugh + Showboat | Use the lift and complete a trick | 5,000 |
| Bad bounce | Human Pinball + Insurance Fraud | Three or more fractures | 6,000 |
| Lost luggage | Butterfingers + Scrap Dealer | Break a prop | 4,000 |
| Fully insured | Unbreakable + Lead Foot | Perfect bail | 3,000 |
| Double jump | Human Pinball + Last Laugh | Use the lift and bounce | 4,000 |

A retry replaces the provisional stop score. A hand is dealt once, on its own random stream. Going back or retrying cannot reroll that hand. Accepting a destination adds the score and perk exactly once. Finishing saves a personal best and most goals under `terminal` inside the existing `ff-circuit-v1` record. The record travels with an exported save. Trips in progress stay in memory. Terminal runs still earn rank XP and lifetime stats, while Arcade course bests, challenge clears and saved ghosts stay separate.

## Airport Baggage Claim

- A roller conveyor feeds an arrivals hall with three carousels, 22 moving suitcases, trolleys, seven security gates, five glass panes and aircraft outside the windows. A new illustrated course card and three Scout views introduce the route.
- The airport has three Arcade challenges and three stunt contracts. It supports Arcade rides. The existing Safety sequence, Daily pool and Career season are unchanged. Switching away with an Arcade-only ride resolves an eligible trial before the picker looks up its stage. The same check handles a return through Career.
- A nine-second mono 44.1 kHz, 48 kbps loop layers filtered noise, motor tones, luggage rollers, an arrival chime and a passing aircraft. The decoded file measured −21.23 dB RMS. It uses the existing bed crossfade. The mall keeps its own PA.
- `src/26-airport.js` owns the geometry, conveyors, timing and surfaces. `src/25a-glass.js` now builds an independent glass registry for each venue so the two courses never share pane or shard state.

## Impacts and replay

A contact impulse can split a carton, splinter a bench, collapse a display, break a gate or burst a suitcase. Each obstacle becomes non-solid after the initial collision. Hard cart impacts bend the visible cage. The rigid collision shape remains stable. The pieces are visual and persist during the run, bounded by 128 fragments and 24 clothing pieces in two instanced meshes. Ordinary Arcade and Circuit pay wreck bonuses. Safety keeps the original obstacles.

`src/38-destruction.js` records break events and cart dents. `src/57-replay.js` reapplies their poses from recorded simulation time, including backwards seeks. `src/57a-director.js` chooses up to four distinct shots around takeoff, the apex, impact and a second bounce. It samples lines of sight to avoid putting props, glass and brushes between the lens and the rider. Slow motion stretches the moving part of an impact. The edit omits skipped audio, retains manual timeline controls and uses the same clip exporter. Reduce motion selects a continuous shot. The replay now restores the original camera at double precision and keeps the post-crash responders out of the recorded scene.

## Three refreshed venues

- **Skyline Parkade.** Lane graphics follow the launch ramp. The updated taxi, shuttle, parked vehicles and airport skywalk share the rooftop. Removing the overlapping road face prevents shimmering on the kicker. The final pass softened roof glare and moved spectators off a parked car.
- **Suds City Car Wash.** A painted chute, illuminated wash tunnel, storefronts, sign sheet and mascot carry the design through the jump. Five merged brush meshes share two geometries. The old solid header passed through the portrait camera at 70% launch power. Two side sections now leave the center clear. A geometry probe measured over a meter of clearance at both previously obstructed camera positions.
- **Mercy General Ramp.** The hospital has an illuminated ramp, glass patient exit, landscaped courts, emergency entrance, rooftop helicopter and redesigned ambulance. Secondary geometry was simplified to retain the existing triangle limit. The refreshed venue keeps all 56 original static colliders.

## Verification

### Coverage

- Six new scripts cover the airport, destruction, Director, the Parkade launch geometry, the five-stop trip and the draft rules. The rules test exercises 512 seeded trips and the six perk combinations. The tour test first failed on 1.57 because the new route was missing.
- The first-crash and Scout tests now visit eight courses. The menu test checks the eighth course icon and name. The course sound test checks the new loop, and both sound tests wait for 49 sounds. The look test now checks the wash sign sheet and five brushes in addition to the existing collider, triangle and material checks.
- A 75% test launch reached the lip at 14.01 m/s on the conveyor and 12.15 m/s with the belt disabled. Another hit the gate and shattered the center pane. Seeking back in the replay restored the pane and cleared all 75 spray particles. Returning to the report restored the break. The airport test also checks switching to Safety with a wagon, both directly and through Career.
- A nudge left the test bench intact. A hard collision scattered 14 pieces. The test checks that seeking backwards and retrying reset them.
- The look test measured 141,214 triangles and 52 static colliders at the Parkade, 49,822 and 59 at the wash, and 39,988 and 56 at Mercy. These are the scene geometry counts in the existing test. They differ from the per-frame counts after culling.
- The visual pass covered 34 views per layout, at 1280 × 720 and at a 390 × 844 iPhone 13 viewport. The five-stop trip reached the airport report on both layouts. The offline checks saw no network requests or page errors. There was no physical phone available for thermal testing or Safari playback.

### Issues found in testing

- A new transparent shader compiled when a brush first passed in front of the crash camera. A diagnostic identified the vertex-coloured roller material. The wash now registers a translucent template sharing the existing roller geometry with the game's shader warm-up system. The copy stays out of the live scene. The first-crash check still requires zero new programs.
- An isolated follow-up caught one skinned material compiling in the skatepark. A regression case in `carwash-fans.js` simulates delayed fan availability. All ten front-row figures used to change during the run. They now keep their current appearance when the models arrive late and switch on the next title or aim screen. The case measured zero replacements during launch and all ten available on retry.
- In an exported airport replay the lens could sit against a window frame and hide the rider's head at the end of a bounce. Director now keeps a 30 cm clearance around the lens and checks the head and chest at both ends of each tripod shot as well as its key moment. Two regression cases in `director.js` put a sign and then a wall in the way. Both failed before the respective fixes.
- The final camera check includes five additional frames per layout. The game exported a four-shot airport reel at 1152 × 648 with audio. The 5.409 s selection produced a 5.302 s video and 5.304 s soundtrack. An earlier, low-priority capture during heavy parallel testing ended 0.515 s short on video, just outside a 0.5 s tolerance. Keep the tab in the foreground and check recording on slower devices. The handoff preserves both logs, the final original VP9/Opus file and an H.264/AAC preview.

### Build

| File | Bytes |
|---|---:|
| Offline index.html | 15,027,957 |
| Web dist/index.html | 288,860 |
| Web dist/game.js | 1,789,034 |
| New airport sound | 54,456 |

The offline build grew by 144,511 bytes (0.97%) from the 14,883,446-byte 1.57 build. The web update changes only the page, the game script and the airport sound. The other 48 sounds, the 12 models and the physics binary are unchanged. The new art is drawn in code and the airport ambience is synthesized. No generation credits or external services were used to make the assets.

### Results

The two-worker suite ran for 58 minutes and reported 66 passes and one failure in 67 scripts. All 67 have passing results across that run and the follow-ups. The suite started during integration. Four early checks were repeated after the initial artwork and course changes. The first-crash failure at the wash and a later skatepark failure led to the two fixes above.

On the final build, the unmodified eight-course first-crash check ran in isolation for 13 minutes 3 seconds. All eight courses reached the X-ray on their first run. Zero shader programs were built after launch on any of them. The new late-crowd check, mall, web build, Terminal Velocity, airport and Director checks passed again on those bytes. The five-stop phone test banked 139,172 points through the Freight Yard, skatepark and mall to the airport.

The package preserves the original full run in `handoff/summary.txt`, the per-script results in `handoff/verification.txt`, and the initial and repeat logs in separate folders. There was no second uninterrupted full suite run after the fixes. Repeat the full suite on the integration branch before publishing.

### Performance

Mid-crash frame time in milliseconds and last-frame draw calls. Runs use the Performance preset with the classic rider on Chromium with SwiftShader, emulating an iPhone 13. Each measured round includes 120 painted frames. The table omits round zero and averages the remaining three rounds of each pass.

| Course | 1.57 ms | 1.60 ms | Change | Draw calls 1.57 → 1.60 |
|---|---:|---:|---:|---:|
| Skyline Parkade | 7.80 | 8.00 | +2.6% | 341 → 337 |
| Suds City Car Wash | 7.47 | 6.77 | -9.4% | 269 → 261 |
| Mercy General Ramp | 6.87 | 6.30 | -8.3% | 254 → 241 |
| Airport Baggage Claim | — | 7.20 | — | — → 286 |

Software rendering varies substantially from run to run. These figures are for comparisons on the same host. They do not measure frame rate or heat on an actual iPhone. The new airport has no 1.57 equivalent. Its run uses the same procedure with the baseline slot omitted.

All three refreshed courses stayed inside the project's +10% mean frame-time budget. The benchmark launches straight from the title. With the late-crowd fix, an immediate launch can keep the simpler spectators until retry. This affects the geometry and draw counts, so the differences above include that change.

Check Parkade frame pacing on a phone. Its mean rose by 0.20 ms and 5 of 360 samples exceeded 33 ms, up from 0 on 1.57. The wash had 0 such samples, down from 1, and Mercy had 1, up from 0. Airport had 2 out of 360. Timing files are in `handoff/performance/`. The comparison used a fresh pass on the final build after the other browser tests finished. An earlier timing pass overlapped testing and a rebuild and was discarded.

## Candidate package

The candidate's own note on its package, kept for the record. The single upload includes the source diff and airport audio. Apply it to the named base, rebuild and compare these SHA-256 hashes. The full package also contains the source tree, a Git bundle based on `69d9079`, screenshots, test and timing evidence, and a real exported airport reel.

```text
3c4e2f93e2e26295d2163910ad48e97f7418937a0f5119b916567e38e6808927  index.html
4aac5617cddfc495469a0457d4f57157fab49b5cbe0b3a1fa95d285975a226ee  dist/index.html
b6b73dbe399c208655426855d0bb978ae5f05a123dc16a2b19c6e97a1f43103c  dist/game.js
0771dfd83b6c1ff0a9454e2b3e91ce69f769e6a6d567096a16be5a3c4940d7a6  dist/sfx/amb_airport.mp3
```

## Integration and publish

**Base and bundle.** The package's Git bundle holds `review/1.60` at `b65638f` and needs `69d9079`, the published 1.57 head. It was fetched and fast-forwarded onto `claude/brave-babbage-ivkq4f` with no changes. A `git archive` of the bundled commit matched the package's source tree file for file.

**Rebuild.** `npm run build` on the integrated branch reproduced all four SHA-256 hashes listed above, and left the working tree clean.

**Review.** The whole source diff from `69d9079` (about 4,000 lines) was read before publishing, along with the changed tests and the page shell. The changed tests only add checks: the late-fans case, the airport sound bed (49 sounds instead of 48), an eighth course in the first-crash, menu and Scout tests, and the wash sign sheet in the look test. Nothing was loosened or skipped. There are no new network calls, and the only `import('three')` is in a test. All new signs, names and flight boards are original: SUDS CITY CAR WASH, MERCY GENERAL, MERCY EMS, AIRPORT SHUTTLE, SKYLINE, and fictional FF flight numbers. The new sound is a 9.04 s mono 48 kbps MP3 with no tags apart from the encoder. The replay now hides the medic, gurney, attendant, guard and ticket, which covers an item from the 1.57 suggestions.

**Suite.** One 3-job run of all 67 scripts took about 26 minutes and reported 66 passed and 1 failed. The failure was `first-crash-warm.js` on the Civic Center Steps ("3 built in 1 crash": basic, basic and sprite programs). Run alone on the same bytes it passed all eight courses with zero programs built. A probe measured when the warm-up queue empties after picking a course:

| Build | No load | Six busy workers |
|---|---|---|
| 1.57 | 9.4 s, 21 frames | 9.5 s, 18 frames |
| 1.60 | 7.6 s, 17 frames | 11.9 s, 22 frames |

Both builds need about 20 title and aim frames to finish warming. Software rendering under parallel load draws only a few frames a second, so the test can launch before warming ends. That is a property of the test host, present in 1.57 too, not a 1.60 regression. On a phone at 60 fps, 20 frames is about a third of a second. The test was left unchanged.

**Screenshots.** Desktop 1280 × 720 and iPhone 13: the airport aim, crash and report, the garage, wash and Mercy aim screens, course cards, the Circuit menu with the Terminal Velocity card, a perk hand, a route choice, the pause manifest, the second stop, the instant replay and a two-shot Crash reel. All layouts fit, and no page errors appeared. The web build served over local HTTP reached the title as 1.60.0, opened the airport, and made no failed requests.

**Speed check.** `tools/perf-compare.js` against the 1.57 offline build, iPhone 13 emulation at the Performance setting, mid-crash, averaging rounds 1 to 3 (120 painted frames each). This independent pass ran alone on the host after the other checks finished.

| Course | 1.57 ms | 1.60 ms | Change | Frames over 33 ms | Draw calls |
|---|---:|---:|---:|---|---|
| Skyline Parkade | 10.10 | 9.03 | −10.6% | 4 → 1 | 341 → 337 |
| Suds City Car Wash | 9.60 | 8.40 | −12.5% | 6 → 1 | 269 → 261 |
| Mercy General Ramp | 8.60 | 7.67 | −10.9% | 1 → 0 | 256 → 240 |

The host was slower than in the candidate's pass, so the absolute times are higher, but 1.60 is faster than 1.57 on all three refreshed courses, with fewer slow frames. The candidate's own pass had the Parkade 2.6% slower with more slow frames; this pass does not repeat that, so treat Parkade pacing as a phone check rather than a known regression.

**Publish.** Published to the existing public artifact as version `1797090648-f2cb` (from `1797061741-3cb6`) on December 12, 2026. Only `index.html`, `game.js` and `sfx/amb_airport.mp3` were sent. The link, title and public sharing are unchanged. The live hashes read back from the artifact:

| Live file | Bytes | SHA-256 |
|---|---:|---|
| index.html | 288,860 | `4aac5617cddfc495469a0457d4f57157fab49b5cbe0b3a1fa95d285975a226ee` |
| game.js | 1,789,034 | `b6b73dbe399c208655426855d0bb978ae5f05a123dc16a2b19c6e97a1f43103c` |
| sfx/amb_airport.mp3 | 54,456 | `0771dfd83b6c1ff0a9454e2b3e91ce69f769e6a6d567096a16be5a3c4940d7a6` |

**Still to check on a real phone:** airport frame pacing and heat, the glass wall break, a Crash reel with clip export, Parkade frame pacing, and a full Terminal Velocity trip.
