# Fracture Fest 2.7.0 · The Big Impact

[Play online](https://fracture-fest.markjrogers92.chatgpt.site) · [Controls and build instructions](README.md) · [Previous release](HANDOFF-2.6.0.md)

## Three crashes to try

1. **Cruise Ship** — Pick the shopping cart. Steer toward a buffet trolley and bail as the launch strip turns orange. A hard enough hit knocks the covers off. Watch the loose dishes settle on the tilting deck.
2. **Mall** — In free Crash Arcade, hit the display shelves or cut across the food court. The boxes tumble off in stages. A hard collision can snap a table or chair. On glass, look for cracks spreading from the point of contact.
3. **Car Wash** — Aim for the edge of a spinning brush. The roller compresses, foam sticks to the rider and a few bubbles trail behind. Use the replay slider to see where the spray started.

## Riding and landing

The five rides have their own posture and response to steering and bumps. Watch the hands follow the Wagon handle or grip the Gurney rails. The Office Chair keeps both arms raised. The rider can flinch, reach to protect a landing or try to sit up after a gentle fall. Wet clothes and scuffs can show at the same time.

The chase camera widens as you gain speed and reacts to the direction of the strongest hit. The impact sounds follow the action across the stereo field. A heavy hit briefly lowers the music. The last pieces of a broken prop land with a quieter sound. **Settings → Rider reactions** controls charge breathing, and **Settings → Music** controls the soundtrack separately.

## Watch the edit

At the report, choose **Watch replay → Crash reel** or press **V** in replay. The director can follow the run-up, move alongside the takeoff, frame a breakaway prop or glass strike and pull back after the landing. The edit gives priority to the strongest hit, landed tricks and named finishes. Each run has up to four chapters.

Use **H** for Cinema and **G** for TV graphics. **Save clip** keeps the selected framing and timeline. For a steady angle, turn on **Reduce motion and flashes** in Settings.

## Release checks

Use Node 24 and run `npm ci`, `npm ci --prefix tools/tests`, `npm run build`, `shasum -a 256 -c WEB-SHA256.txt` and `node --test tools/tests/*.test.mjs`. Use Playwright Chromium for `node tools/tests/big-impact.js`. It checks hand placement, steering, replay poses, full debris pools, the rolling deck and foam. The full browser suite runs through `bash tools/run-tests.sh`.
