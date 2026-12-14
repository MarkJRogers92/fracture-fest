# Fracture Fest 2.6.0

[Play online](https://fracture-fest.markjrogers92.chatgpt.site) · [Controls and build instructions](README.md)

## Crash Arcade

Hold Load while rolling, then bail on orange. The five rides have distinct moves. Try a side bail with the Wagon or hold Load at speed to ram with the Gurney. The bail remembers your input if you let go before reaching the edge. The report shows the points for your ride move and any venue bonus.

Land in the mall fountain, pass through airport security, hit the casino floor trigger or set off the organ at the funeral home. These effects stay out of the tutorial, Stunt Circuit and rescue challenges.

While aiming, use **Copy setup** or **Load setup** to share three props. A code such as `FFSET1:plaza:barrel,spring,wet` works in the load box or as the value of the `setup` query parameter. Daily sets keep their original prop pool.

## Events and rewards

- Daily Shift adds 14 Roadshow venues on December 15, 2026. Earlier dates keep their course draws. The new targets reflect seven launch strengths across three shifts per venue, including lower targets when Moon Gravity carries the rider past the props.
- Tonight on FF TV adds 50% to eligible Gear earnings. A sold studio shoot earns 2 credits, a finished local Party Play match earns 4 and a full three-take Bulk Barn event earns 4 before the bonus. Crash & Rescue uses its existing reward scale.
- Overdrive offers a $3 ride rental from Stage 3. It lasts for one stage, including boss retries. Boss stops add a wind, speed or gravity challenge shown in the pit and on pause. Rental offers and boss effects use separate random draws from the route and shop.

## Picture and sound

High-refresh displays smooth moving props between simulation ticks. New surface textures, ocean waves, impact effects and progressive scuffs add detail. The extra lights stay off on Performance and Stable. Music follows the run and fades when paused. Ghosts use a smaller delta format and can still read the previous format.

## Verification

The original 2.5.0 base is `9f803da` and the release candidate is `23479b7`. With Node 24, run `npm ci`, `npm ci --prefix tools/tests`, `npm run build`, `shasum -a 256 -c WEB-SHA256.txt` and `node --test tools/tests/*.test.mjs`. The browser tests use Playwright Chromium. Run `node tools/tests/v26-gameplay.js` to check shared setups, all five ride moves and all four TV routes. The full suite runs through `bash tools/run-tests.sh`.
