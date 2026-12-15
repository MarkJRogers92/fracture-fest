# Fracture Fest 2.8.0 · Meet the riders

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site) · [Controls and build instructions](README.md) · [Previous release](HANDOFF-2.7.0.md)

In Crash Arcade, open the current ride, choose a **Rider skin** and press **Hear rider**. Press again to stop. The preview leaves the in-game joke rotation alone. You can also change your rider in Settings.

## Six voices, five rides

- **Double Zero** takes his time figuring out the brakes.
- **Riot Ruby** can turn a busted cart wheel into a drum solo.
- **Nervous Ned** has an incident form for every occasion.
- **Gran Slam** has a purse to collect and a score to settle with Brenda.
- **Pops** can predict the weather with one knee.
- **Disco Lou** knows how to land on the beat.

Each rider has 18 spoken lines, including one for every ride, plus four short launch reactions. Full reactions and spoken banter let you hear the four yells and three start lines in rotation. Captions follow the recorded dialogue. The original 260 jokes stay in the game. Witnesses and venue staff can comment on any rider. The original rider's recordings stay with the original cast.

## Release checks

Build with Node 24 using `npm ci`, `npm ci --prefix tools/tests` and `npm run build`. Check the web files with `shasum -a 256 -c WEB-SHA256.txt` and run `node --test tools/tests/*.test.mjs`.

The browser checks in `tools/tests/` include `ride-voices.js` for the picker and all 42 launches, `tripo-riders.js` for the 30 rider and vehicle combinations, `rider-dialogue.js` for landing audio and report continuity, and `web-build.js` for web packaging and loading. The first two accept `FF_TEST_URL` to check a served build. Without it they open the offline edition.
