# Fracture Fest 1.49: handoff for review

This is for an agent or person reviewing release 1.49 who has not worked on it. It lists what changed, where the changes are, how to check them, which decisions to question, and the answer format wanted. The player-facing notes are in [HANDOFF-1.49.md](HANDOFF-1.49.md). Where this document and the code disagree, the code is right.

## Where things are

| What | Where |
|---|---|
| Repository and branch | `markjrogers92/fracture-fest`, branch `claude/brave-babbage-ivkq4f` |
| Range to review | `0256611..cf0ca8a` (1.48 published, then 1.49 published) |
| Live build | https://claude.ai/artifact/S6uFHAoDfh7etndiHTkQL7, version `1796958231-5741` |
| Design (the authority) | `docs/superpowers/specs/2026-12-11-look-and-menus-1.49-design.md` |
| Plan (tasks T1 to T9) | `docs/superpowers/plans/2026-12-11-look-and-menus-1.49.md` |
| Release notes | `HANDOFF-1.49.md` |
| Project overview for newcomers | `HANDOFF-REVIEW.md`, sections 1 and 2 (game, modes, build) |

The aim of 1.49, in the user's words: make the menus less dense and text-heavy, and make the visuals richer, without making anything look worse or run slower.

## Build, run, test

```sh
npm ci
npm run build                 # tools/build.mjs → index.html (offline, ~13.9 MB) and dist/ (web build)
node tools/tests/look.js      # all look sections; or name some: shading bevels contact rim ambient quality
node tools/tests/menus.js     # all menu sections; or: title shop report
tools/run-tests.sh            # the whole suite (49 acceptance cases, takes a long time; parallelise by file)
```

- **Source layout.** `src/*.js` files are joined in filename order into one ES module, so they share one top-level scope. Tests reach the game through `window.FF` (`src/60-game.js:2085`), not globals.
- **Which build a test reads.** Most tests read the repo's `index.html`, so rebuild before testing. Only `menus.js`, `look.js` and `friends-board.js` read `FF_TEST_HTML` when it is set.
- **Browser.** Chromium with SwiftShader (software WebGL). Frame times come from this renderer, not a real GPU.
- **Rule.** Tests are never weakened or skipped to pass.

## Commits

| Commit | Task | Summary |
|---|---|---|
| `602f07b`, `83b2cda` | — | Design and plan |
| `4f95f29` | T1 | Baked shading on courses, rides, rider and crowd |
| `a4e6eff` | T2 | Rounded edges on props |
| `31cfad6` | T3 | Soft contact shadows |
| `9e725b0` | T4 | Rim light, and outlines on the rider and ride |
| `ca4359b` | T5 | Swaying foliage, drifting leaves, surface detail |
| `92643de` | T6 | The phone (performance) setting gets the new look |
| `62545a1` | T7/T8 | Work in progress: menu files committed before testing, finished by the next two commits |
| `2facaa1` | T7 | Icon set, and a lighter title screen |
| `e5b58ec` | T8 | Lighter Gear Shop and report screen |
| `5ca0069` | T9 | Version 1.49.0, build, README and review links |
| `9077908` | fix | Parked carts copy the cart alone, not its outlines |
| `65265a3`, `cf0ca8a` | — | Release notes |

## File map

Line numbers are at `cf0ca8a`.

### Look (T1 to T6)

| File | Lines | What changed |
|---|---|---|
| `src/12-look.js` | whole file (new, 226 lines) | The `Look` module |
| | `9` | `bake()`: per-vertex shading, darker toward each piece's base |
| | `32` | `shadedMat()` |
| | `47` | `shadeGroup()`: shades rides and the rider in place |
| | `61` | `bevelBox()`: the 44-triangle rounded box |
| | `100` | `box()`, which skips boxes under 10 cm thick |
| | `107`–`171` | Contact shadows: one instanced mesh; `contact.clear(courseId)` at `148` |
| | `152` | `update()`: called every frame from `src/60-game.js:2015` |
| | `180` | `rim()`; `rimTree` at `195` |
| | `197`–`218` | Inverted-hull outlines; the shell list at `198`; `setOutlines()` at `218` |
| | `220`–`224` | Exports, including the test-only `debug()` |
| `src/20-level.js` | `84` | `propBox()`: big slabs (thicker than 60 cm and longer than 4 m) stay square |
| | `174`–`198` | `macroVar()` surface variation; its own program key at `189` (the fix for pavers sharing concrete's shader) |
| | `262`–`756` | Many call sites switched to `propBox` or `Look.box`, and shading added |
| `src/21-skatepark.js`, `22-garage.js`, `23-carwash.js`, `24-ramp.js` | small hunks | Course props use `propBox` and register contact shadows |
| `src/30-rider.js` | `57`, `292`, `372`, `420`–`422` | Rider and cart shading; rim light; outlines on the cart handle and seat flap (`422`) |
| `src/35-meshy-rider.js` | `76` | Rim on the Meshy rider |
| `src/36-vehicles.js` | `336`–`343` | Rim and outlines on each ride's chunky painted parts |
| `src/56e-medic.js`, `56h-guard.js`, `56i-attendant.js`, `59d-crowd.js` | small hunks | Rim and shading on characters and the crowd |
| `src/59g-dressing.js` | `124`–`133` | Parked store carts copy the cart's parts with `clone(false)` (the post-release fix) |
| `src/59j-ambient.js` | whole file (new, 116 lines) | `Ambient`: foliage sway shader patch (`10`), leaves spawned in the camera's view (`44`, `55`), update (`80`). Respects reduce motion |
| `src/10-core.js` | `294`–`314` | FXAA pass; `PHONE_FXAA = true` (`302`) keeps it on in the performance setting (`314`) |

### Menus (T7, T8)

| File | Lines | What changed |
|---|---|---|
| `src/00-head.html` | `690`+ | SVG icon sprite, 20 symbols |
| | `246`, `738` | `#course-detail`: one line under the course picker instead of per-card text |
| | `750`–`751` | `#learnbtn`, and `#gearbtn` with its coin balance |
| | other hunks | Title and course-picker CSS |
| `src/58b-ui.js` | `6` | `icon(name, { label })` helper |
| `src/60-game.js` | `1507` | `updateCoursePicker()`: locked rides show icon, lock and star cost |
| | `1527`–`1547` | Detail line; Learn and Gear buttons |
| | `1024`–`1028` | Achievement note; `withAchievements()` puts notes inside the rank card using a regex on `</section>` |
| | `1094`–`1096` | Safety report notes |
| | `1172`–`1173` | Arcade report notes |
| | `2085` | `FF` gains the test hooks `Look`, `Ambient`, `antialiasPass`, `icon` and `STATIC` |
| `src/55-missions.js` | `83` | `challengeChips()`: report challenges as chips |
| | `114`, `136` | Call sites |
| `src/55b-daily.js` | `80`–`191` | A compact Daily row; details (`#daily-more`) behind an `aria-expanded` toggle at `106` |
| `src/54-gear.js` | `70`, `202`–`210` | Gear Shop: coin icons in prices; Wardrobe joke lines fold away. Safety Gear coverage lines stay visible |
| `src/54b-wardrobe.js` | `121`, `138`–`140` | Matching Wardrobe row changes |
| `index.html`, `dist/game.js`, `dist/index.html` | — | Build outputs; don't review them line by line |

### Tests

| File | What |
|---|---|
| `tools/tests/look.js` (new) | Sections:<br>• `shading`: course means above 0.75<br>• `bevels`: at least 8 bevelled boxes per course, triangles within 1.2× of `look-before.json`, colliders unchanged<br>• `contact`<br>• `rim`<br>• `ambient`: sway, leaves, reduce motion<br>• `quality`: phone setting contact opacity, FXAA<br>`FF_RECORD=1` re-records the baseline |
| `tools/tests/look-before.json` (new) | Triangles and colliders per course with rounding off |
| `tools/tests/menus.js` (new) | Sections:<br>• `title`: visible words versus 1.48's 203 (now 85), 720p column fit, phone Crash button position<br>• `shop`: every Safety Gear card keeps its coverage line<br>• `report`: words versus 1.48's 74 (now 51) |
| `tools/tests/friends-board.js` | Opens the Daily details once per page; assertions unchanged |

## Results at release

- **Full suite.** 49 of 49 pass.
  - Run in two halves at `5ca0069`.
  - `look.js bevels` failed first: Freight Yard +23.8% triangles against a 20% budget. Fixed in `9077908`, now +6.5%.
  - After the fix, these were re-run and pass: `look`, `set-dressing`, `regress`, `rides`, `bail-at-lip`, `web-build`.
- **Performance.** Measured on the iPhone 13 profile, performance setting, during a crash, four outfits, two rounds, all three builds in one session:

| Build | Frame ms (mean) | Draw calls | Triangles |
|---|---|---|---|
| 1.48 | 8.75 | 261–264 | 301k–309k |
| 1.49 without FXAA | 7.86 | 266–270 | 303k–312k |
| 1.49 with FXAA | 7.73 | 268–271 | 304k–311k |

- **Screens checked.** Desktop 1280×720 and iPhone 13: title, report and Wardrobe.
- **Review so far.** The end-of-build review was a self-review by the author, not an independent one. That makes this review the first fresh look.

## Decisions to question

Each decision lists what it costs if it is wrong.

1. **Shading in place.** Rides and the rider are shaded on their own materials, not shaded copies, so paint unlocks still work. *If wrong:* a repaint path that swaps materials loses the shading.
2. **Base darkening.** Only upright faces get it, and flat or small pieces get little. *If wrong:* some props look flatter than intended.
3. **Rounded box.** A custom 44-triangle box instead of three.js `RoundedBoxGeometry`, which made the Freight Yard 4.2× its triangles. Boxes under 10 cm and big slabs stay square. *If wrong:* some edges stay sharp.
4. **Triangle baseline.** Measured on this branch with rounding switched off, because 1.48 has no `FF.STATIC`. *If wrong:* the budget is relative to a slightly different scene.
5. **Contact shadows.** They belong to a course and show only on the active one. The rider's shadow appears only once thrown clear. Fans and the crowd get none. *If wrong:* a missing or doubled shadow in some state.
6. **Outlines.** 6 mm, only on the rider and the rides' chunky parts, never on thin tubes or skin. *If wrong:* a part that should have an outline doesn't.
7. **Draw-call budget.** Measured as outlines on versus off in the same frame (+8, 2.7%), not against 1.48. *If wrong:* the check misses costs added outside outlines.
8. **`macroVar` cache key.** It now chains the previous `onBeforeCompile` and sets its own `customProgramCacheKey`. It is not applied to ride frames, because world-space noise swims on a moving object. *If wrong:* shader programs collide, or a hook order problem shows up (see focus area 1).
9. **Leaves.** They spawn inside the camera's view and recycle when they leave it, and freeze under reduce motion. *If wrong:* leaves pop in at screen edges.
10. **Phone FXAA.** `PHONE_FXAA` stays on, measured within budget. *If wrong:* the SwiftShader timing doesn't capture fill cost on a real phone GPU.
11. **Locked rides.** They show icon, lock and star cost, without the name; the name stays in the tooltip and for screen readers. *If wrong:* sighted players can't tell which ride is locked without hovering.
12. **Safety Gear text.** It keeps its coverage lines, because a disabled button can't take focus, so a focus-only line would never show. Only Wardrobe joke lines fold away. *If wrong:* that tab stays wordier.
13. **Gear Shop tab.** It opens on the Wardrobe tab from the Arcade title. *If wrong:* players looking for safety gear take one extra click.
14. **Report word count.** The count covers notes, rank, challenges and contract. The diagnosis rows are excluded because they vary with each run. *If wrong:* the 51-word figure understates the screen.
15. **Parked-cart fix.** Parked carts carry no outlines. *If wrong:* none; they never had them before T4.

## Where to look hardest

1. **Shader hook chains.** `macroVar` (`src/20-level.js:174`), foliage sway (`src/59j-ambient.js:10`) and rim (`src/12-look.js:180`) all patch `onBeforeCompile`, sometimes on the same material. Check:
   - Each hook keeps the previous one.
   - Each program key includes every setting that changes the shader.
   - Nothing compiles twice or shares a program it shouldn't. A shared program was a real bug in this release (pavers drew as concrete).
2. **Copies of outlined meshes.** Outline shells are children of the mesh (`src/12-look.js:209`), so any recursive `clone()` copies them, outside the shell list. That is how the Freight Yard bug happened. Look for other copies of rider, ride or cart meshes, including in replay, the Medical File portrait and the title rider.
3. **Phone performance on real hardware.** The numbers above come from software rendering. If you can, compare FXAA on and off on a real phone. Contact shadows, outlines and leaves add fill and draw calls; their per-frame costs are in `Look.update` and `Ambient.update`.
4. **Menu accessibility.** Check:
   - Icon-only buttons have labels (`icon()`'s `label`, `.vh` text).
   - The Daily toggle's `aria-expanded` and `hidden` stay in sync after a re-render (`src/55b-daily.js:106`–`122`).
   - Keyboard and gamepad focus order on the lighter title.
   - The course detail line is announced (`aria-live`).
5. **Report assembly.** `withAchievements()` inserts notes with a regex on the last `</section>` of the rank card (`src/60-game.js:1028`). Check it against every report: Arcade, Safety, Daily, Career, Iron Patient. Also check reports where tip, ghost note or achievement are empty, so no dangling separators or empty paragraphs show.
6. **Courses switched in a row.** Contacts and leaves are tied to the active course while courses are cached. Switch through all six courses and back, and check that nothing piles up: contact count, leaf count, draw calls.

## How to answer

Give a list of findings, most severe first. For each finding:

- **Severity:**
  - Critical: breaks play or data.
  - Important: a player would notice something wrong or worse than 1.48.
  - Minor: polish.
- **Location:** `file:line`.
- **What happens,** with the exact steps or input that triggers it.
- **Why it happens,** if known.
- **A suggested fix,** with the test that would catch it.

Then list anything you checked and found sound. Keep findings separate from preferences. If you disagree with one of the decisions above, name it by number and say what the player gets instead.
