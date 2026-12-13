# Fracture Fest 2.0.0 · The Big Break

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site) · [Player guide](README.md) · [Development instructions](START-HERE-CLAUDE.md)

This is the editable release candidate for the owner's existing ChatGPT Site. See the deployment record for publication status. Use this whole tree for development. It includes 1.90.0 at local source `7655540468b513a6469fe6ac3c49b97c8c361c30`, the 1.81 recovery, Overdrive and the 1.71.1 work through `0a82809`. Please return changes for review without publishing or pushing.

## Where to start

Select **Crash Arcade → More modes**. Try Crash & Rescue first. A good crash on Civic Center Steps gives you a large score to improve. Put the air mat under the first landing and use foam to slow the approach. Follow the red path, steer and brace when the ring turns green. Try the trampoline next and plan where the second bounce lands.

| Game | Rules | Source |
|---|---|---|
| Crash & Rescue | Take one scores a crash. On take two spend six tokens on a mat, net, foam, trampoline, van or giant duck. Any improvement earns a star, 40% earns two and 75% earns three. Preventing all damage doubles the original course score. | `59s-double.js`, `59s2-rescue-kit.js` |
| Stunt Company | Choose between two jobs per shoot and run an eight-shoot season. Six performers, injuries, sponsors, cash, reputation and three permanent rooms affect your choices. Sell the finale with six reputation and positive cash. | `59w-studio.js`, `modules/studio.mjs` |
| Party Play | Two to eight pass-and-play competitors. Copy the previous stunt, bid on a score, dress the set for your opponent or play three events in House Cup. | `59w-party.js`, `modules/party.mjs` |
| Ghost Battle | A link carries a compact rider trajectory sampled at 8 Hz for up to 20 seconds, the venue and score. Recipients play asynchronously. Treat links as informal challenges. | `59w-party.js`, `modules/party.mjs` |
| Overdrive | New tours use rules 3. There are 100 perks, 14 evolutions, 40 legendary combinations, 14 legacy scoring links and two consumables. After three goals, draft one of three picks from ten ultimates. Prior checkpoints and route links retain rules 1 or 2. | `59l4-overdrive.js`, `59l5-overdrive-ui.js`, `59s-perks.js` |
| FF TV | Hall of Shame has a seven-day recap using stored rider and ride paths. Inspect the hardest hit at quarter speed, compare visits and ask for the rider’s reaction. The recap retains up to 12 local clips and selects ten highlights and five bloopers. | `57-replay.js`, `59u-tv.js` |

## Places and effects

Open the course picture and select **8 new venues ↓**. There are 26 in the full roster, including the wheelchair course. Each new location adds three challenges, three stunt contracts and Scout views.

- Black Friday Superstore has moving carts and stacked televisions.
- County Courthouse has a marble staircase and case files.
- Cruise Ship has a rolling deck, buffet trolleys and a plunge pool.
- Wedding Reception has a tiered cake and champagne tower.
- Movie Studio has a breakaway saloon set.
- Construction Site has a working lift and swinging girder.
- Retirement Community has a golf cart and shuffleboard court.
- Funeral Home has flowers and an empty casket.

See `29b-roadshow.js`, `29c-worlds.js`, `55-missions.js`, `55a-contracts.js` and `59k-scout.js`. The new courses use existing recorded ambience. New illustrations and the mode launcher live in `60-game.js` and `59x-premiere.js`.

In free Arcade, aim for the marked PERMITS, RETURNS or POLISH shutters at Civic, Freight and Suds City. Open one for 700 points and reach the launch pad inside for 1,200 more. Staged cracks, detached wheels, tracks, water effects, wet clothing and crowd reactions are in `25a-glass.js`, `38-destruction.js`, `59q-crash-kit.js`, `59w-effects.js` and the crowd modules. The Classic rider has new face and clothing details. High-density depth precision and surface offsets are adjusted in `10-core.js` and `20-level.js`. The optional Adaptive setting in `59x-adaptive.js` measures active gameplay and changes resolution between attempts.

## Sound and saves

**Settings → Rider reactions** is separate from Banter. Full covers push, bail, descent, rebound and impacts. Occasional drops the initial effort, second fall cue and minor bumps. Off removes the nonverbal efforts. Use Banter to control speech. The `50b-sfx.js` mixer varies 14 edits from existing recordings with short fades and pitch contours. It avoids the last source for each event and keeps that history across retries. The second airborne cue requires at least 0.65 seconds of airtime and downward motion. A long remark or a strong impact can take priority. There is no delayed pile-up on landing.

Kit and June gained 192 written combinations across the new venues, for 1,200 in total. The 260 voiced reports remain available. No new paid voices or models were generated.

Studio and rescue use `ff-studio-v1` and `ff-crash-rescue-v1`. Existing save keys are preserved. Import still excludes device settings. `58d-save.js` makes the prior progress available under **Undo last import** when the browser can retain a session copy. It only lasts in that tab. Export a separate backup before moving devices.

## Verification

Use `npm ci`, `npm ci --prefix tools/tests`, `npm run build` and `node --test tools/tests/*.test.mjs`. Run browser checks individually with Playwright Chromium or set `FF_CHROMIUM_PATH`. Keep this build’s `WEB-SHA256.txt` to verify the 338 hosted files with `sha256sum -c WEB-SHA256.txt`. Only `dist/index.html` and `dist/game.js` differ from 1.90. The offline `index.html` includes its own assets.

The 133 Node checks passed. The checks cover 128 simulated studio seasons, checkpoint compatibility, physics fixtures, trigger and reward rules, repeated attempts with different vocal reactions and the commentary library. A separate build reproduced the web directory and the offline page byte for byte.

- Combined Chromium testing covered the launchers, 26 course buttons, adaptive resolution, save restore after import, the Safety route, Hall links, FF TV, Stunt Company, all five Party Play formats including a full House Cup and all six rescue devices. The web test served the production files over HTTP and checked the model loads, sound, report and delayed assets.
- `reactions.js` measured real Web Audio output at launch, bail, descent and rebound. It uses a real launch, then drives the descent and rebound events with controlled timing. The independent mute setting persisted. `banter-ui.js` checked the spoken reports. `premiere.js` uses HTTP for import and undo because local-file reloads proved unreliable in headless Chromium.
- Per-feature Chromium tests covered launches, scoring, Scout and rewinds at the eight venues, all three secret launch pads, party formats, the Overdrive draft and Construction Site replay. Some slower checks reached the shared machine’s time limit. The remaining cases passed separately. See `tools/tests` for scripts.
- Three integration issues were caught during testing. The save test now uses a served origin, the sound test dispatches the same input event as the settings screen, and the shared loop logger no longer reads the short sample flag outside its scope.

The full historical browser suite was not rerun. The Sites preview environment lacked WebGL. Playtesting used Chromium’s software WebGL renderer. Check a real Retina Mac with Safari and Chrome while panning past walls, signs and floors. Check a physical phone, controller and exported video with sound. No hardware frame-rate claim is implied.

## Next development review

Try a large old save, exit a booked shoot mid-run, replay both stages of a rescue and open a Ghost Battle on a second device. Watch for overlapping sound or captions during a rapid retry at Final Sale Mall. Keep the current public URL and storage keys stable. Return changed source, checks and remaining risks to the owner.
