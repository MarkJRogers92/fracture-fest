# Fracture Fest

[Play Fracture Fest](https://markjrogers92.github.io/fracture-fest/) · [2.21.2 build notes](HANDOFF-2.21.2.md) · [Development guide](AGENTS.md)

GitHub Pages is the official home of Fracture Fest. Challenges, ghost races and setups all open here. For an offline copy from GitHub, run `npm ci` and `npm run build` in the project folder. This creates **index.html** at the root. The ready-to-host build is in **dist/**.

Open **index.html** in a current desktop Chrome or Mac Safari browser. After the splash screen, press any key (or tap, or press a controller button) to start. Choose **Crash Arcade**, **Overdrive** or **Career**, or open **Party** for local multiplayer and ghost links. The built game runs offline with no installation or local server.

Use the arrows to browse courses or select the course picture to filter by **All**, **Classics**, **Road Trip** or **Chain Reaction**. Your ride button opens vehicles and the collection, and **Stunt Book** sits right beside it. **Controls**, **Shop** and **Medical File** sit along the bottom bar; **Scout course** is inside Pause. Escape or the controller back button closes an open panel.

## New in 2.21.2 · Course Scout and Impact Bounce

**Scout course** lets you look around while the run stays paused. Close it to return to the same view. A quick direction tap with **Bounce** now keeps your aim even if you release both buttons immediately.

The unfinished course count follows your filter. **Party** is easier to tap on a small screen, and the Bail Focus setting stays in sync with older Simple saves.

## New in 2.21.1 · Flight instructions

The Perfect Bail and Side Huck badges sit below the next stunt instruction, even when it wraps. On small phones, the course name sits above Settings to leave room for big scores.

## New in 2.21.0 · Crashdown

**Pick your landing.** Try Freight Yard in Crash Arcade. Bail on orange and steer toward the cartons. The white ring shows where you’ll coast. The orange bolt shows where you’ll land if you dive. The broken circle marks the reach of the shockwave.

1. Let go of the directions and Pose. Give **Space** a quick tap while the orange target is up to slam down. Use **A** on a controller or **Slam** on touch. You get one dive on your first flight. Hold the same button to flail as before.
2. Tap again at the **Bounce** cue to launch back out of the wreck. Land Crashdown → Rebound as your first signature to earn **Aftershock**. Open **Stunt Book → Aftershock** for a guided run.
3. Choose the orange **Replay Aftershock** or **Replay Crashdown** button on the ER report. Impact Cam follows the dive and swings over the flying props. Jump to **Dive**, **Slam** or **Bounce**. **More → Full run** brings back the original camera and X-rays.

Crashdown works in Crash Arcade, Chain Reaction, Overdrive and Career. Career keeps its contract scoring. Daily Shift and Party keep their existing rules. Turn off **Landing guide** to hide the targets or use **Reduce motion and flashes** to cut the extra effects.

## New in 2.20.0 · Main Event

Fracture Fest is now focused around **Crash Arcade**, **Overdrive** and **Career**, with **Party** tucked cleanly beside them and **Daily Shift** folded straight into the Crash Arcade home screen.

- **Cleaner course picker & report loop.** Browse **Classics**, the 17 upgraded **Road Trip** venues, or jump straight into the 6 **Chain Reaction** demolition runs. After a Crash Arcade run, **Next course ›** jumps straight into the next venue alongside **Retry** and **Watch replay**.
- **2.19 Career refresh.** All 9 former Safety contracts are now Crash and Chain Reaction contracts featuring Undertow Waterpark, Black Friday Superstore, Lucky Break Casino, Wedding Reception, Cruise Ship, Avalanche Ski Lodge, Copperhead Scrapyard, Kepler Science Museum and Construction Site. Existing Career saves keep all progress.
- **Unified Shop.** **Shop** opens straight to the Wardrobe with your shared credit balance — no separate Safety Gear tab.
- **One skillful control scheme.** Hold **Space** to launch, tap **Space** on orange (+ optional arrow for trick bails — no pre-bail Load hold), steer with arrows, hold **Space** + arrow to flip/roll, and tap **Space** on impact (+ optional arrow to aim) for a merged **Impact Bounce**. **Shift** stays available as an optional Pose key. The tutorial is now a quick 4-step Crash Arcade intro.

## New in 2.19.0 · Fresh Paint

All 17 Road trip venues have been rebuilt to look like themselves. Every one has its own ramp: a water slide, a casino table, a gingham picnic cloth, a strip of film, a two-metre shopping receipt. Cones and boxes have given way to modelled trees, houses, slot machines, wrecked cars and a windmill.

The light is better on every course. The sun no longer whites out the floor in front of you, and leaves glow against the light instead of turning black.

The first time you play a course in a session, the shot opens on its landmark and flies back over the run to your cart. Press anything to skip it. Reduce motion turns it off.

Captions now sit above the flight card, **POINTS** stays centred under the score, and the speed lines are softer.

## New in 2.18.1 · Solid hills

Land far out on the hills at Loading Dock, Plaza or Garage and the rider now stays on top of the grass.

## New in 2.18.0 · Out of the Park

Every course now has solid ground beyond its edge. Clear the wall and you land on grass, snow or sand, roll down a real hillside and wait for the paramedic. Your first landing outside earns **Out of the Park** and 1,500 style points in Crash Arcade. Go over the rail on the Cruise Ship for **Man Overboard**.

The bare ring around the small venues is gone, trees stand on the hills instead of hovering above them, and comic words no longer pile up in the corner after the camera cuts to a fracture.

## New in 2.17.0 · Refinements

Open the course picker in **Crash Arcade** to see how many goals you've cleared with your current setup. Once you've finished a course, **Unfinished** helps you find the rest. Earn **5 XP** for each course goal you clear for the first time, even if you don't beat your high score. Missed a Road trip target? The results now show how many points you needed. Try 11,000 at Tilt County Fair or 13,000 at Last Putt Mini Golf.

Hard landings now move the rider differently from glancing hits. The camera looks for a clearer view of big fractures, including around the wrecking ball. Replays follow the timing of the original X-ray flashes. This update also tunes impact sounds, lighting and menu transitions, and reduces work during loading and replay recording without changing your graphics settings.

## New in 2.16.0 · Chain Reaction

Choose **All modes → Chain Reaction** for six demolition runs. Aim straight and try 35% power. Break the striped beam or the floor to release a wrecking ball, then watch the catwalk collapse. Loose signs, steel pipes, tires, snowballs, meteorites, vending machines and stage lights can hit you on the way down.

- Link hits within 1.4 seconds to earn up to **5×** on destruction awards. Expand the event line in the ER report to see each award. These runs keep separate course records.
- Pick **Replay chain** for a ¾-speed view of the longest chain. The full replay has a **Chain** marker and keeps your X-rays. Try **Rubber Avalanche** at 65% power for a shot at a wrecking ball hit.

## 2.15.1 · Mac Safari

Safari prepares new shaders one at a time. The game keeps your graphics preset and all the same effects. The controls and ER report now work with Safari page scripts that expect text to arrive as a DOM node. If an old tab still shows the Chrome startup message, reload it with **Option–Command–R**.

## New in 2.15.0 · Prime Time

- **Crash reel** now looks for the worst fracture, even if the fastest impact happened elsewhere. Watch the fracture in its own shot or alongside the trick or hit that caused it. The director keeps the X-ray camera and labels the biggest breakaway when there’s room for another cut.
- **FF TV** fits the fracture and strongest hit in one weekly clip when they happen close together. Open **All modes → FF TV** and try the rider interview. Each of the nine riders has three written answers. The comparison uses the latest saved visit to the same venue and mode.
- **Cast reactions** include individual anticipation, panic, winces and relief after a soft landing. Knocked-out riders stay still. The recorded voices and mouth timing are unchanged.
- **Kit and June** have 144 more written calls for records, compound fractures, stunt injuries, target streaks, clean return visits and narrow Safety wins. Your Banter and reduced-motion preferences still apply.

## New in 2.14.0 · Total Destruction

Open the course picture and choose **3 new venues ↓**. Each has three Scout views, three challenges and three Stunt Book stamps. They also appear on new Overdrive tours and join Daily Shift on December 21, 2026.

- **Copperhead Scrapyard** — Wait for the magnet to swing clear and hit the bottom tire. Watch for flying hubcaps.
- **Avalanche Ski Lodge** — Pass the snowcat and drive a sled into the next row. Snow flies off on impact.
- **Kepler Science Museum** — Dodge the pendulum and send the atoms bouncing across the exhibit.
- **Returning venues** — Smash striped barriers at the Construction Site, knock the books out of a shelf at Flat Pack Furniture or strip the bands off the floats at Undertow Waterpark. Replay the crash and rewind to see the pieces come back together.

## New in 2.13.0 · The Big Break

- **Settings → In-run X-rays** starts on **Cinematic**. A displaced fracture gets a short close-up. The first compound fracture takes priority, even if a lighter hit just triggered the camera. A pileup shares one shot, with the break count on screen and the injured bones glowing red.
- **Standard** keeps the original short X-rays. **Off** leaves the run in the normal view. **Reduce motion and flashes** keeps the steady camera and limits Cinematic to Standard timing.
- **Replay worst fracture** on the ER report takes you straight to the most severe break, even if a different hit was faster. The button appears when the recording contains a fracture.
- The camera leads steep landings and eases back after a close-up. Hard surfaces give lighter limbs a little more bounce. Watch how a hurt rider protects a leg or tries to crawl using the stronger arm.

## New in 2.12.3 · Advanced controls by default

Crash Arcade starts with **Advanced** unless you have a saved control choice. Hold **Space** to charge, release to roll and press it again on orange to bail. In the air, release **Space** and hold **Shift** to pose. On a controller hold **LT**. On touch hold **Pose**.

Choose **Settings → Arcade controls → Simple** for slower charging and automatic poses. If your browser already saved Simple, select **Advanced** there to switch back. Each mode remembers its own Bail Focus setting.

## New in 2.12.2 · Shaggy’s voice

Choose **Rider → Shaggy** and press the speaker button to hear him. His lips now follow the words in his preview, launch calls and crash reactions. Turn on spoken banter and raise the game volume to hear the recordings.

## New in 2.12.1 · Shaggy

Shaggy returns with a more expressive face, layered hair and scuffed sneakers. Pick him under **Rider** to see the new look. If you already play as Shaggy, your selection, outfits and rider goals carry over.

## New in 2.12.0 · Simple Arcade controls

In **Simple**, hold Space to charge and release to roll. On orange, hold Space again to bail and flail. Add a direction if you like, then release Space to pose. Up gives a High Dive, down a Tuck, either side a kick, and no direction a Starfish. On a controller use A and the left stick. On touch use the main action button and arrows.

Safety Trials keeps its original controls in either mode.

## Move an existing save

Already playing on GitHub Pages? Your progress stays in this browser. If you played at the [previous address](https://fracture-fest.markjrogers92.chatgpt.site/), open it in the browser and profile you used before and save your progress to a file. On GitHub Pages, open **Settings → Your save → Load save → Choose file**. Review the summary before replacing the current save. Saves do not merge. If you have progress on both sites, use **Save to file** on GitHub Pages first to keep both copies.

## New in 2.11.0 · The Perfect Crash

- After a regular **Crash Arcade** run, **Retake bail** gives you another try at the edge in slow motion. Practice as often as you like. Only the original result counts.
- Choose **Match launch** to try for a new score with the same aim and power. Tap Charge to launch or hold to adjust. **Retry** still starts fresh.
- Open **Rider → Goals** to see three stunts for that rider. Finish all three to earn a gold star and the Legend title.
- Pick the **Mobility scooter** for an electric boost. Hold Load (Shift by default) as you roll. It's available from the start in Arcade.
- At **Tilt County Fair**, try 55% power, aim a little left and bail right on orange. The empty cart can ring one bell while you hit the other.

## New in 2.10.0 · Pick your next stunt

- **Next up** suggests a lesson or an unfinished challenge for your current ride and course. Pick one to see the target at launch. Career and Safety Trials offer their own goals.
- **Settings → Keyboard controls** lets you change charge, pose, movement and retry. Select an action, press the new key, or press Escape to cancel. Pick an occupied key to swap. Arrows always steer. The guide below uses the default keys.
- **Set Dressing → Setup library** saves up to 12 named layouts. While aiming, select **Share or import** in the library to send your course, ride, props and mutators together. [Try a springboard with Moon Day](https://markjrogers92.github.io/fracture-fest/?setup=FFSET2%3Aplaza%3Acart%3Amoon%3Aspring%2Cbarrel%2Cwet).
- Sound effects load in stages, starting with the sounds for your run. Saves keep recent ghosts first to leave room for progress.

## New in 2.9.4 · Flail or pose?

In Advanced, after bailing in Crash Arcade, **keep holding Space to flail** and add an arrow to flip or roll. For a pose, **let go of Space and hold Shift**. The air card turns from gold to blue and shows the pose you picked. If both keys are down, just release Space. Let go of Shift before landing so you can tap it again for a rebound.

On a controller use **A** and **LT**. On touch, switch from **Flail** to **Pose**.

## New in 2.9.3 · Faster first load

The web version reaches the title screen sooner on phone connections: about 11% faster on a 10 Mbps link and 16% faster on 4 Mbps. The rider's texture now downloads alongside the game, and rider portraits load as small images when the lineup opens instead of riding inside the game script.

## New in 2.9.2 · Faster frame rates

Balanced and High graphics now run over twice as fast with fewer dropped frames and faster camera checks during crashes. Shadows, bloom, ambient occlusion, cloud shading, and distant scenery are lighter while keeping the same look and full-resolution depth shading.

## New in 2.9.1 · Clearer runs

For your first three completed runs, Crash Arcade focuses on charging, bailing on orange and steering the landing. All moves work from the start. After that, the game adds reminders for Load, flips, poses and rebounds. Earn Silver in a move to retire the reminder for that group. Stunt School keeps all the prompts, and tours skip the three-run wait.

Turn your phone sideways to put the air card on the left. It fades when the rider or the landing ring passes behind it. The security camera also clears the rider, and comic words stay inside the screen. On a controller, steer with the left stick alone. Hold A with the stick for flips and rolls.

## New in 2.9.0 · Choose your rider

Open **Rider** beside the vehicle on the title screen. Pick a portrait to hear a line, drag the 3D rider to turn them around, or use **Random** to try another unlocked rider. **Customize** opens the Wardrobe. Clothing changes stay equipped even if you back out of the rider picker.

Press **Select rider** to keep your choice. Escape or controller B cancels. Arrow keys and the D-pad move between riders. The star ratings are just for fun. All nine riders share the same physics on all six rides. Meet a Daily Drill target to unlock The Patient.

## 2.8.3 · Smoother High graphics

High keeps the same picture resolution, shadows and bloom. It now uses the depth from the first scene draw for soft contact shading. Reflections refresh between runs or while aiming, so they no longer interrupt a crash. The six new riders also load from smaller models with the same triangles, textures and poses.

Safety Trials now shows the controller prompt as soon as you press a button.

## 2.8.2 · Crash reactions

Double Zero, Riot Ruby, Nervous Ned, Gran Slam, Pops and Disco Lou each have eight new recordings for bumps, hard hits, bails, long falls and rebounds. Try **Settings → Rider reactions → Full** with **Banter → Reports only** to hear them without launch dialogue. The three original riders keep their shared voice.

## 2.8.1 · Bail Focus

Turn on **Settings → Bail Focus** for more time at the edge on all six rides. The approach runs at half speed from the white warning through the orange bail window. Wait for orange, then press **Space** on a keyboard, **A** on a controller or **Bail** on touch. Normal timing resumes when you press or the window closes. Early presses still count as early. Bail Focus starts off and leaves Safety Trials and the tutorial alone.

The crosswind landing guide now accounts for drag and first contact. The rider’s flight is unchanged.

## 2.8.0 · Meet the riders

Open **Ride & collection**, choose a rider skin and press **Hear rider**. Double Zero, Riot Ruby, Nervous Ned, Gran Slam, Pops and Disco Lou each ride all five vehicles. Each has 18 spoken lines and four extra launch reactions. Their voices share the stage with the existing witnesses, judges, medics and venue staff.

## 2.7.0 · The Big Impact

Pick **Cruise Ship** and aim for the buffet. Watch the rider lean into the turn, then bail on orange. Hit a trolley hard enough and the serving covers fly off. Try the mall shelves and car wash brushes next.

Choose **Watch replay → Crash reel** at the report. The director can follow the approach, cut to a close view of a break and show where everything landed. You can scrub through the flying debris, foam and rider reactions. **Reduce motion and flashes** keeps the edit steady.

## New in 2.6.0

In Crash Arcade, hold **Shift** (controller **LT**, touch **Load**) as you bail to send the empty cart flying, lift off in the Wheelchair or spin from the Office Chair. Hold left or right too for the Wagon whip. The Gurney rams as soon as you load it at speed.

Try a springboard and a stunt barrel on Civic Center Steps. While aiming, use **Copy setup** to share your layout and **Load code** to paste a friend's code. [Play a sample setup](https://markjrogers92.github.io/fracture-fest/?setup=FFSET1%3Aplaza%3Abarrel%2Cspring%2Cwet).

**Tonight on FF TV** highlights a different event each day for 50% extra Gear credits. In **Overdrive**, rent a ride from Stage 3 and check the boss modifier before you launch. Turn the procedural soundtrack on or off under **Settings → Music**.

## Chain Reactions

Try **All modes → Crash Circuit → Three Takes, One Wreck**. In Bulk Barn, aim straight at about 45% power to break the wall. Choose **Next take** to keep the damage, knock over the shelf, then use a lighter push around 20% to ride it. A clean sweep earns 25,000 bonus points. Open **Chain reactions** under the four event cards for a checklist of 78 discoveries in Crash Arcade.

Try **All modes → Overdrive → Choose a starting perk → Third Gear** for a second launch in midair. Buy it at the first pit stop and link three different Style moves. Sign a sponsor under **Hall of Shame → Gazette** to earn Gear credits in free play.

In **Watch replay**, use **Edit camera** (E or LT). Drag or use the right stick to frame the rider, pin an angle with K or RT, move along the timeline and pin another. Preview plays the edited shots.

## The Big Break

Open **All modes** to find these three games.

- **Stunt Company** gives you eight shoots to turn a profit. Hire a performer, choose a job and weigh the payout against the risk of losing your best rider to an injury. Build up your headquarters between seasons. You can also open the studio from Career.
- **Crash & Rescue** lets you play both sides of an accident. First, score a crash. Choose **Plan rescue** and spend up to six tokens on equipment along the red path. Start with an air mat under the first big impact. Steer and brace on the second take. Prevent half the damage to earn a 50% bonus. Find it under Rescue.
- **Party Play** hands the device around for H.O.R.S.E., Crash Auction, Sabotage or a three-round House Cup. For a friend elsewhere, choose Ghost Battle and send the link after your run. Your friend can follow your trajectory and try to beat your score.

Try hitting the wedding cake, racing a golf cart or sending an empty casket down the aisle. There are 29 venues in all. Choose the wheelchair for Mercy General Ramp.

For a close look at your landing, open **Hall of Shame → FF TV**. Choose **Impact lab** for quarter-speed playback of the hardest hit or **Interview** for the rider’s side of the story. These recaps use recorded paths from this browser.

In Settings, **Adaptive** adjusts resolution between attempts. After importing progress, **Undo last import** lets you inspect and restore your previous progress in the same tab if the browser could keep a backup. Keep a separate exported copy before moving devices.

## Bad Decisions

- **Try to save your own crash.** On a hard hit in free Crash Arcade, choose **Rescue rider**. Follow the red ghost to see where you went wrong, steer away and brace on green. You keep the original score and can compare both landings.
- **Run a rescue call.** Choose All modes → Dispatch. Start with Human Catch, where you control the mat. In Fragile Cargo the cart is already lined up. Stay seated and hold Brake through EXIT.
- **Link three moves.** In free Arcade, hold ↓ while rolling. Tap Space on orange with the front wheels up, then hold Shift and ↓ in the air. That gives you Wheelie → Vault → Grab. Each new Freestyle move in the same run increases the next multiplier by 0.5, up to 3×. See Stunt Book for all seven moves.
- **Play the new venues.** Select the course picture for the full lineup. Try the jets at Undertow Waterpark, bounce off the trampoline at Briar Lane BBQ or knock down the displays at Flat Pack Furniture. Select After Hours for alternate scenery on the original ten.
- **Chase a finisher.** In All modes → Hall of Shame, browse all twelve, find a rival or watch your week on FF TV. Check the Gazette on the report for your headline and unlocks. One finisher unlocks a scarf. Five different finishers unlock a helmet and matching cart plates.
- **Beat a friend.** Choose Challenge on the report to send a score or property damage target. The recipient gets three attempts. Share tour sends an Overdrive route and a target. These friendly challenges use a link and keep your saves on your device.

## Overdrive

Pick **All modes → Overdrive**, or open All modes → Crash Circuit. You have three lives. Your first job is to stay airborne for a second. Aim down the center of Civic Steps, charge nearly to full, then bail when the strip turns orange. Check the goal on the way down.

New tours have 100 perks and 40 legendary combinations. Clear three goals to draft one of three ultimates for the rest of the tour.

Each stop gives you one attempt. Clear the goal to earn cash, or miss and lose a life. Between stops you can shop for perks, accept a trade or keep the cash. Pick route A for the easier job or B for more money. Your best tour score and four permanent shop unlocks carry over. Each new tour starts with a fresh inventory.

- **Stage 5** takes you to Gutterball. Drop three pins and get a fracture in the same run. Aim a little off center at 90% power.
- **Stage 10** takes you to Bulk Barn. Knock over a shelf and hold a pose in the air. Start with a straight 75% push and hold Shift after bailing.
- A missed boss takes a life and sends you back to that boss. Clear stage 10 to win. Choose **Go endless** for another boss every five stages.
- To take a break, finish a stage and use **Save & exit**. The checkpoint includes purchases. It expires at the next launch. A route code reproduces the choices with the same unlocks and decisions.

## Aftertouch and the crash reel

In free Crash Arcade and Overdrive, tap an arrow at the roll cue to redirect the rider after impact. You have two rolls. A follow-up contact pays 250 points, or 500 for hitting a different surface. For a rebound, release Shift before landing and tap it again at the bounce cue. Rebounding takes priority over rolling.

Look for loose sneakers, odd socks, dirt and runaway wheels. Choose reduced motion or Standard impact detail to suppress flying gear and crowd recoil. On a highlight reel, use **H** for Cinema and **G** for the TV overlay. Use the on-screen controls on phones. The postcard keeps its clean frame.

## Bulk Barn Superstore

Select **Crash Arcade → Bulk Barn**. Try a straight push at 75% and bail on orange. Each toppled shelf pays 1,200 and each box you dislodge pays 150. For the 1,800-point soda machine at the back, aim closer to 90%. Clear all three shelves, 18 boxes and the machine for 8,100 points in merchandise damage.

## Three more ways to play

- **For a short game with friends**, choose All modes → Lane Party. Under Lane Party, choose 2P, 3P or 4P. Pass the device between turns for three frames. Each pin is a point. A strike adds three. To play solo with Arcade scoring, choose Crash now instead.
- **To learn stunts**, choose Crash Arcade → Stunt Book. Open a card and practice on the selected course. A completed run counts once per move, with Bronze at one, Silver at three and Gold at five. Retry keeps the lesson. Courses ends it.
- **For a longer run**, choose All modes → Crash Circuit → Crash Crown. The ten-stop championship combines damage and Style. Pick a perk between stops and look for matching pairs. You can redraw a hand twice per tour. High stakes double the goal bonus but cost a quarter of the stop score on a miss. Bad Bet raises both figures to triple and half. Ten stars earn an extra 75,000.

## Gutterball Lanes and Domino

Try a straight push at about 90% power and bail when the strip turns orange. The overhead screens show the pins you tipped. In solo Arcade each pin pays 400 and a strike adds 3,000, for 7,000 total from the rack. In Lane Party the pins decide the winner. Restart repeats the current turn until the scoreboard appears. Rematch starts fresh. End match leaves without banking solo records.

On other courses, break props and panes less than 1.4 seconds apart to build a **Domino** chain. The second break adds 250, the third adds 500, the fourth adds 750 and each later break adds 1,000. Try the Freight Yard boxes. This bonus applies to ordinary Crash Arcade and Crash Crown.

## Sound and graphics

**Settings → Rider reactions** controls the rider’s sounds during play. With Full and spoken banter enabled, Shaggy, Classic and The Patient share 16 launch lines and 14 wordless reactions. You’ll hear one to three wordless starts between their lines. The six new riders each use their own voice for dialogue, launch yells and crashes. Pick **Reports only** in Banter to keep the effort sounds without dialogue. Full varies the push, bail, descent, rebound and impacts. Occasional keeps bails, rebounds and hard hits. Off silences these reactions. Banter controls the spoken lines separately.

**Settings → Banter** controls dialogue. The old limb and vehicle shouts are retired. A rider can start a joke on landing and finish it over the same printed line. Retry cuts it short. A hard crash gets at most one punchline, even when the chart runs out of room.

- **Regular** is the default. A recording plays on alternate reports. A landing joke counts as that report’s recording. New injury jokes appear in writing.
- **More written injury jokes** gives up some spoken turns for a joke about the injury. Written jokes stay on the page. This replaces the local voice option.
- **Every report voiced** selects a recorded line for each report when available. A missing clip leaves the text in place without substituting a device voice.
- **Reports only** prints jokes in silence. **Off** skips the jokes and the mall PA. Both leave the wordless rider reactions on their own setting.

The game mixes 260 recorded lines, 195 new injury jokes, 32 earlier written lines and 1,416 possible Kit and June calls. It remembers up to 80 recent lines in this browser. Repeating the same stunt can eventually exhaust a small set of relevant recordings.


For flickering surfaces, try **Settings → Graphics → Stable**. This limits resolution and disables shadows and extra lighting effects. **Reduce motion and flashes** is a separate option for camera movement and impact effects.

## Critical Condition

Choose **All modes → Critical Condition**. Get the same patient through five stops on 100 HP. Take one of three medical perks after each of the first four stops. Pick the next course and its bonus. You can take the harder objective for twice the points. Finish at Airport Baggage Claim with HP left and reach the evacuation mat or the line to post a record.

- **Zero Copay** pays 5,000 points. On a course with a blue mat, send the cart during the approach. The cart must crumple or smash a prop after the rider separates, and the patient must earn a medal.
- **Recovery** slows the tumble and reduces impact for 0.65 seconds. You get one use per stop. Time it just before landing and brace on green.
- **Health** carries forward. Missing the checkpoint costs 14 extra HP. Gold restores 4 HP. Each remaining HP at evacuation earns 100 points.
- **Retry** gives you the same mat and perk choices. Your HP and score carry over only when you pick the next stop. The tour keeps its own records and leaves ordinary trial progression alone.

## Stunt Circuit and Stunt Book

**Rebound** needs a fresh press. Let go of Shift before landing. On a hard impact, watch for **Tap Shift now** and tap once before the cyan bar empties. If you see **Release Shift**, release it first. On a controller use LT. On touch, tap Bounce when it appears. A successful rebound throws you back up and restores air control.

Choose **All modes → Crash Circuit → Stunt Circuit**. Link launches, poses, full rotations and a timed rebound across five stops. Only Style, air tricks, perk bonuses and tour goals score here. Injuries still show on the report. Pause to inspect your build.

Try **Human Bowling** on the steps. Hold Load for 0.2 seconds, then release it. Hold ↓ as you bail. In the air, release Bail and hold Pose with ↓ to tuck. In Simple, release Bail while holding ↓. Tap Bounce after a hard hit to launch again. On a keyboard, Shift handles Load, Pose and Bounce while Space handles Bail and Flail.

| Direction | Loaded bail | Pose in flight |
|---|---|---|
| None | Ejector for height | Starfish |
| ↑ | Superman for distance | High Dive |
| ↓ | Cannonball for rotation | Tuck |
| ← or → | Sidewinder for spin | Flying Kick |

A new move adds half a step to the Style multiplier after the first move, up to 6×. A repeat pays a quarter once, then nothing. The first signature combination adds 1,000 before the multiplier. The **Stunt Book** beside Scout tracks 13 moves and six signatures. Ordinary Crash Arcade also counts discoveries and pays Style alongside damage. Daily Shift, Career and the older tours keep their scoring rules.

## Terminal Velocity

Open **All modes → Crash Circuit → Terminal Velocity**. Launch from Civic Center Steps and make your way to Airport Baggage Claim. Between crashes, pick one of three perks. Choose a standard goal or take on a harder goal worth double. The fourth pick takes you straight to the airport with all four perks. Shatter a pane for 20,000 extra points. Hit all five goals for a further 25,000.

**Retry** replaces the current crash and keeps the same choices. A stop goes into the bank when you choose the next course. You can back out of the route picker to change a perk. Pause to see your loadout and active combos. Finishing updates a separate tour record. Exiting early discards the trip. Ordinary course bests, challenge clears and ghosts stay separate.

| Perk | What changes |
|---|---|
| Lead Foot | Launch 25% faster. |
| Frequent Flyer | Lower gravity and stronger steering in flight. |
| Human Pinball | Each hard hit raises your bounce, up to three times per stop. |
| Butterfingers | Props fly farther and break more easily. |
| Last Laugh | Hold Flail as you fall for an extra lift, once per crash. |
| Insurance Fraud | New fracture diagnoses score twice as much. |
| Unbreakable | The next missed goal still pays its bonus. You need a real hit for the star and clean sweep. |
| Showboat | Air trick points pay again on the report. |
| Scrap Dealer | Add 600 points per broken prop. |

Watch for a gold bonus line on the perk cards. Lead Foot and Frequent Flyer together unlock **Jet stream**, worth another 4,000 points each time you finish a stop with at least one second of air.

**Classic tours** are also under **All modes → Crash Circuit**. Pick Street Heat, Late Shift or Code Blue. Each takes you through three courses. After the first two, pick a boost to keep for the rest of the tour. You can retry before choosing. A retry replaces that stop’s score. The last course has both boosts.

Each stop has one optional goal. Earn 2,500, 5,000 and 7,500 extra tour points in order, plus 10,000 for all three. Your highest total and most goals in a single tour are saved separately for each route. Stars here measure goals and do not unlock gear. **Exit tour** restores your Arcade setup. Finish before leaving or closing the game to save a tour record.

## Getting started

Choose a course, then **Scout** to see three live views and tips for the current mode. Use the on-screen arrows, keyboard arrows or controller shoulder buttons. **Back**, Escape or B returns to the course picker. You can start directly from the preview. Scouting uses no attempts. With Reduce motion on, each camera holds still.

In Crash Arcade and Safety Trials, the number beside the meter shows charge as a percentage. Release at a similar percentage to retry a line. More power can send you beyond a target like the fountain or foam pit.

Choose **Crash now** to play your selected course immediately, or **Learn the controls** for a guided tutorial in two parts. Part one is Crash Arcade: charge and launch, bail, flip, and see how damage scores. The Safety lesson covers starting the cart, tipping your feet down in the air and bracing when the ring turns green. At each step the game slows almost to a stop and a card shows what to press. **Skip tutorial** ends it. After the Arcade lesson, **Finish later** saves the Safety lesson for your next visit. To play it again later, open the pause menu during a run and choose **Play the tutorial**.

| Action | Keyboard | Standard gamepad | Touch |
| --- | --- | --- | --- |
| Aim or lean the cart | Left and right arrows, or A and D | Left stick or D-pad | Left and right buttons |
| Look around | Drag to orbit, scroll to zoom during a run | Right stick to orbit, click it (R3) to recenter | Drag on the scene |
| Guide the rider in flight | Arrows or WASD | Left stick or D-pad | Direction buttons |
| Start rolling | Hold Space and release | Hold the bottom face button and release | Hold Push in Safety or Charge in Arcade, then release |
| Bail on orange | Press Space | Press the bottom face button | Press Bail |
| Flip or roll in Crash Arcade | Keep Space held after the bail + an arrow | Keep the bottom face button held + left stick | Keep Bail held + an arrow |
| Load a bail in Arcade or Stunt Circuit | Hold Shift for 0.2 s | Hold left trigger | Hold Load |
| Pose in Advanced (default) | Release Space, hold Shift | Release the bottom face button, hold left trigger | Release Flail, hold Pose |
| Pose in Simple | Release Space | Release the bottom face button | Lift your finger off the action button |
| Rebound after impact | Release, then tap Shift on cue | Release, then tap left trigger | Tap Bounce |
| Roll after impact | Tap an arrow or WASD | Flick left stick | Tap an arrow |
| Send cart in Critical Condition | Tap Space on a mat approach | Bottom face button | Send cart |
| Recover in Critical Condition | Tap Shift in flight | Tap left trigger | Recover |
| Tip your body in Safety Trials | Up and down arrows in the air | Left stick up and down | Up and down buttons |
| Brace in Safety Trials | Hold Space when the ring turns green | Hold the bottom face button | Hold the brace button |
| Brake in Safety Trials | Hold Shift while rolling | Hold left trigger | Hold Brake |
| Retry | R | Top face button | Retry in the ER report |
| Pause | Esc or P | Start | Settings |
| Skip to the report | Space while the rider settles | Bottom face button | View report |
| Menus | Mouse, Tab and Enter | D-pad or left stick to move, bottom button to press, right button to go back, left/right to change a setting | Tap |

**Camera.** Use the right stick to look around while the left stick steers or performs tricks. Click the right stick (R3) to look down the course from behind the rider. The camera follows your chosen angle until you retry. During replay, move the right stick or choose **More → Camera → Orbit** and drag on the scene. You can pause first to inspect a single impact. Choose **Director** or **Wide** to resume automatic framing.

On the title screen, **Start** on a controller begins the run, **Back** or the top face button opens Settings, and the left face button switches between Arcade and Safety. In the replay, the right bumper saves a clip and the left bumper a postcard. **Esc** (or **Start**) pauses a run. The pause menu has Resume, Restart run, Settings, Controls (a full keyboard and controller list), the tutorial, and Quit to courses.

## Career

**Career** on the title screen is a season of 30 contracts in five chapters: *Orientation Week*, *Night Shift*, *Discharged Early*, *Hall of Pain* and *Outpatients*. Each contract sets the course, the ride, Crash Arcade or Safety Trials, and sometimes a mutator. It has three goals, such as a target score, a medal, air time, a number of fractures or a feet-first landing. Your best star count comes from a single attempt. The board checks off the goals from your recorded best result. Older saves retain earned stars and credits. Stars open the next chapter (at 9, 22, 38 and 45 stars). *Hall of Pain* includes three Final Sale Mall contracts: **Final Sale** (a score), **Wishing Well** (a Safety medal in the fountain) and **Shopfitter** (smash the glass). *Outpatients* puts you on the wagon, the office chair and the gurney, and Career lends you each ride even if you haven't unlocked it in Crash Arcade yet. They unlock career-only paint jobs: **Ambulance** at 8, **Chrome** at 24, **Biohazard** at 42 and **Hall of Pain** at 60. Every new star also pays 8 Gear Shop credits, so your Arcade runs pay for Safety gear. The report shows which goals you met, how close you came on the ones you missed (such as *4,200 of 5,000* or *best flip 89%*), the stars you earned, and a **Next** button for the next open contract. Until a contract has all three stars, **Retry** is the highlighted button, so another attempt is one press away. *Trick Ticket* runs with Bullet Time, so its double-turn goals are in reach. Safety contracts can use stages you have not unlocked in Safety Trials yet. Medals won there still need the free-play unlock to count toward the Safety circuit.

## Feel

With Cinematic on, the first major break can cut to a slow-motion close-up from the side. A compound fracture gets up to 1.25 seconds, or 1.5 seconds on an exceptionally hard hit or multiple compound fractures. During the X-ray the scene drops to a dark navy film so the white skeleton stands out, and the broken bone glows red. The **CRACK!** label rides on that bone. The hit itself blinks at the point of contact, kicks up a puff off the surface and jolts the camera along the direction of the hit. It leaves a crack in the paving (or a torn divot in grass), so after the cut you can still see where it happened. The marks stay for the run and clear on retry. Other breaks punch the camera in for a moment and freeze the action briefly, and the chase camera trails a falling rider a little. A controller rumbles harder the harder the hit (**Settings → Controller rumble**). On a portrait phone the approach camera looks over the rider toward the lip. During a tumble, a wall or parked vehicle can move the chase camera to a clear side. Once the rider stops moving, the camera finds a side with a clear view of them (cutting round if a wall, a crate or the cart is in the way), and they react: they clutch the worst injury and rock in pain, drag themselves along on their arms when a leg is broken, give a dazed thumbs-up after a clean landing, or stay down when knocked out.

The Crash Arcade report shows the course, score, estimated bill and condition next to an X-ray of your run. Tap the X-ray or **Medical chart** to see every diagnosis. Open **Score breakdown** for bonus points, tricks and progress details. **Retry** starts another run. **Watch replay** shows what just happened. Safety Trials gives you a medal for your finish.

## Rides and ghosts

Pick a ride on the course menu: **Cart** (the shopping cart) or **Wheelchair**, plus three Arcade rides that unlock with stars. The wheelchair is lighter, turns on the spot and carves where you steer, and it keeps turning after you let go. It also tends to pitch you out at a stair lip on its own. Each ride keeps its own course records, challenge clears and ghost, so no ride overwrites another's bests.

- **Wagon** (★ 4): a kids' wagon. Low and twitchy, with a grippy turn. The rider sits knees-up and steers with the handle. Its tin tub rattles as it rolls.
- **Office chair** (★ 8): fast and slidey, and the seat swivels after a turn. A perfect bail sends the rider off in a full flat spin. Its casters squeak.
- **Gurney** (★ 12): a hospital gurney. Heavy, slow to turn, and the rider lies feet first. A bail throws them further than any other ride. Its frame and IV pole clatter.

Each of the three has its own rolling and crash sounds. Each also has a stunt contract: **Swivel Shift** (office chair, Civic Center Steps: land a flat spin on your feet), **Recall Notice** (wagon, Freight Yard: a perfect sideways bail into a cardboard box) and **Code Blue** (gurney, Skyline Parkade: get thrown 25 m). Picking one of these contracts switches you to its ride, or shows the stars the ride still needs.

The three unlockable rides are for Crash Arcade and the Daily Shift. Safety Trials switch back to the cart.

Your best run on each course, mode and ride is saved as a **ghost**. On your next attempt a thin blue tube shows the ghost's route, a blue ring marks its hardest hit, and a see-through rider races you. In Crash Arcade the line under your score races it live: **▲ ahead** in green, **▼ behind** in red, and **Ghost beaten** once you pass its final total. The report says how far you beat it or fell short, and **New ghost saved** when your run replaces it. Turn ghosts off in **Settings → Best-run ghost**.

## Rider Rank

Every run in every mode earns XP toward your **Rider Rank**, from *Intern* up to *Chief of Crash*. Crash Arcade pays for your score and new course bests. Safety Trials pays for your condition, your medal, the judges and your skills. Career contracts add XP for their stars. The report shows what you earned.

Each new rank pays Gear credits. Ranks 3, 5, 7, 9 and 11 also unlock a colour for your air trails: Ember, Toxic, Ultraviolet, Siren and Rainbow. Your rank and the trail colours are under the title on the course menu.

## Safety Trials

**Start trial** runs the regular route. Choose **All modes → Skill Run**, then pick a course to add three optional goals. A medal banks the badges you earned. Each new badge pays five credits. The first time you get all three in one run pays ten more. On Skyline Parkade aim all the way right, let go of steering and release your push in the gold band. Stay in the ride and cross the green EXIT line while moving. In a skill run, coast first, brake when prompted, then keep holding the brake through EXIT. There is no manual bail or parking step.


**Earn a shield.** In a regular trial, release your push inside the gold band. A chime and “Shield ready” confirm it. The shield softens your first hard impact. Keep steering and bracing.

**Chain medals.** Each consecutive medal after your first pays two more credits, up to ten extra per run. Earn another five for all three checks in a single trial. Push in the gold band, land on the mat or cross within 1.5 m of the center of a line target, and earn a medal. A failed or abandoned push ends the streak. Your best streak stays on this device. Special modes use their own rules.

**Practice a landing.** Choose **Retry same mat** on the report to work on the same approach. **New mat (R)** moves the target.

**Start the ride with one push.** Aim, hold Space (A on a controller or Push on a phone), then release in the gold band to roll the cart or wheelchair. The number beside the meter shows how much power you have. You stay aboard automatically until the course or a crash throws you out. There is no manual bail in Safety.

The course sets the target for your rider. Cross between the posts or land on the mat if there is one. Your damage must stay at or below the limit, with no severe injury. A concussion rules out Silver and Gold. With no concussion, 5 damage or less earns Silver and 2 or less earns Gold.

| Course | How to play |
| --- | --- |
| Skyline Parkade | Aim all the way right until you see **EXIT lined up**. Release the direction, give a gentle push (8–30%), then hold Shift, LT or Brake. Roll across the green line before the foam wall. Crossing counts while moving. |
| Mercy General Ramp | Aim straight between the rails. Hold the brake down both ramps. Entering the green box counts as crossing the line. |
| Drainpipe Skatepark | Aim straight and carry speed through the bowl. The far lip can throw the rider across the green line. |
| Civic Center Steps, Freight Yard, Suds City Car Wash and Final Sale Mall | Aim at the ✚ beacon. The edge or ramp throws you out automatically. Use left and right to line up your rider over the blue mat. Tip back with ↓ to get your feet down. Hold Space, A or Brace when the ring turns green. |

The **gold band** sets starting power. The **green line** marks the target. A **green ring** means it's time to brace for impact. The course menu and the pause menu both have Controls for the selected trial. The pause menu also offers a guided Safety lesson at Civic Center Steps.

**The crash mat.** On Civic Center Steps, Freight Yard, Suds City Car Wash and Final Sale Mall a blue foam mat with a bullseye lies in the landing zone, in a different lane every attempt. A beacon with a red cross stands over it, so you can find it from the start deck, and the aim hint says where it is (*Crash mat on the left*). On the steps the lanes run down the stairs: close in, mid-way or further down. At the Car Wash the mat lies in the foam pit, at its front, in the middle or at its back, so your charge sets which one you reach. In the mall it floats in the fountain, left or right of the jet, so steer on the escalator to line up with it. Aim and charge toward it, then steer onto it in the air. The landing ring turns gold over the bullseye, mint over the mat and pale off it. Every hit on the foam is softer, the bullseye most of all, and the foam slows you down so you stay on it. A mat landing counts as reaching the landing. A paramedic waits at the edge of the mat, watches you fly and reacts to the landing: a cheer for the bullseye, a thumbs up on the mat, a shrug for a miss. Then she jogs over to check on you, kneels for a look and gives a thumbs up if nothing is broken. If you are knocked out, she brings a gurney, lifts you onto it and wheels you away. In Crash Arcade she runs in from the side after the crash. The skatepark's green runoff, the parkade's **EXIT** lane and the Mercy Ramp drop-off box are those stages' own targets.

**The brace.** As the ground comes up, a ring closes on your landing spot. It reads **WAIT** while it closes. Press and hold Space when it turns green (**NOW!**) for a **perfect brace**, which stops the most. Up to 0.7 s before impact is a good brace. Hold it longer and your arms tire, so more gets through (**too early**). No brace lets most of the hit through. Once you are braced, the ring tells you how it will grade. Your brace also has its own reserve.

In the air, each key has one job. **← →** slide you sideways over the mat (how far you fly comes from the launch charge). **↑ ↓** tip your body forward or back. **Space** braces. The throw off the edge starts a forward tumble, more of a turn for a harder launch, and it keeps going until you counter it. Once you have tipped, letting go of the arrow holds your pose. The air card calls the body part that will hit first, **Feet first** in green or **Head first!** in red with a warning beep. How you land changes how much of the hit gets through: landing upright (feet first) or flat on your back lets the least through, your front or hands more, and head down the most. Tip a head-first fall into a safe landing for a **Mid-Air Save**.

Each landing gets one call that sums it up, such as *BULLSEYE · perfect brace · feet first*. The report's **Your landing** card grades the mat, the brace and the body part that landed first, lists the skills you earned (Bullseye, On the mat, Feet first, Back slap, Perfect brace, Mid-air save, Head protected) with the Gear Shop credits each pays, and gives one tip for next time.

**Landing judges.** On crash-mat stages, three judges score your first landing out of 10, and their cards come up a moment after the landing call. The score counts the mat (a bullseye is best), how you came down (feet first beats your back, your front or your head) and the brace. Dr. Okafor cares most about your body, Nurse Pat about the brace, and The Intern goes by feel. Straight 10s pay the **Perfect 10s** skill. Your best total for each stage shows on its card.

**Daily Drill** is under **All modes**. Each day picks one crash-mat stage, one mat lane and sometimes a crosswind, the same for everyone on that date, and the mat stays in the same spot every attempt. Your drill score is your rider condition, plus 25 for a bullseye or 10 for the mat, plus 15 for a perfect brace or 6 for a good one. A trial you don't pass scores 0. Meet the target to start or extend your streak; the first time you meet it each day pays Gear Shop credits (20, plus 5 for each day of streak, up to 50). Meeting a target for the first time ever unlocks **The Patient** rider. On a windy day, pale gusts drift across the view so you can see which way the wind blows, and the line under your condition shows the target and the wind. The landing ring allows for the wind, so it shows where the gust will carry you. Iron Patient's crosswind works the same way. The drill card also shows this week's drills, Monday to Sunday: green for a target met, amber for tried, with your best score on each day. If today's stage is still locked for you, the drill runs on Civic Center Steps with the same lane and wind.

**Iron Patient** unlocks under **All modes** once you have a medal at Civic Center Steps. It runs the five circuit stages back to back on one health bar, looping until the bar runs out. Damage carries over. One stage can take at most 45% of the bar. Missing a landing costs health, and you go again. A Silver run heals you a little and a Gold run heals more. From lap 2, a crosswind pushes you around in the air, stronger every lap. The HUD shows the stage, lap, wind and health. Each stage cleared pays credits when the gauntlet ends, and your best number of stages is saved. Retry (or R) during a stage restarts the gauntlet from stage 1.

Earn a medal to open the next course. The order is Civic Center Steps, Freight Yard, Drainpipe Skatepark, Skyline Parkade, Suds City Car Wash and Final Sale Mall. At the Car Wash, too much power can carry the rider past the foam pit. At the mall the fountain is close. Aim for the mat beside the water jet and use a gentle push.

A Freight Yard medal also unlocks the bonus **wheelchair stage** at **Mercy General Ramp**. Pick the wheelchair to see it. The bonus stage sits outside the main medal circuit. Trials earn credits for the Gear Shop, where you can buy and level up a helmet, crash pads, and body armor. Gear equips automatically and protects different parts of the rider. Choose Agile, Balanced, or Armored in the Gear Shop to trade steering power for impact protection. **Reflex Training** in the shop deepens the slow motion in the air, giving you more real seconds to steer and brace. The **Windbreaker** cuts how far a crosswind pushes you, by 35% or 60% at level 2. Complete the medal circuit for one-time credit rewards. Medals and gear save separately from Arcade scores.

## Crash Arcade

As you near the lip, three rising ticks play and the edge strip glows white with **Get ready · Wait for it**. Bail when it turns orange and **Bail Now** appears, for extra airtime and a score bonus. The orange window lasts about a third of a second or more, however hard you launched. A bail pressed in the orange window, or in the white get-ready beat just before it, locks in: the strip turns cyan with **Locked in**, the rider grips the cart, and the bail goes at the lip itself, off the top step, the dock edge or the Car Wash kicker. Pressed in the white beat it still counts as **Too early** (no perfect-bail lift). Press earlier than that and you bail on the spot; press after the window and it pops **Too late**. The report says by how much, such as *Late by 0.12 s*. Hold a direction as you press bail to kick sideways. The first flight after a launch plays in **slow motion**, easing back to full speed just before you land (turn it off in Settings). In flight, arrows alone steer the landing. In Crash Arcade, hold Space with an arrow for a trick: ↑ front flip, ↓ back flip, ← or → barrel roll. Hold Space with no arrow to flail. The press that bails counts: keep Space held through the bail and add an arrow, with no second press needed. A card at the bottom of the screen lists the controls and lights each one while you hold it. Steering, tricks and flailing share a finite air-control reserve, shown on the card. A white landing ring, with a dotted arc leading to it, shows where you will come down, including the steering you are holding. While you fly, the camera swings out to keep the ring in view (straight behind on a phone held upright). The trick arrows on the card light only while Space is held.

**Called Shot.** At the start of every Crash Arcade run (Career and Daily Shift included) the ER asks for a body part: *ER requests · HANDS first · ×1.5*, shown under your score. The request is feet, hands, tailbone or knees. In the air the trick card calls the part you will land on, with **✓** when it matches the request. Land on the requested part first (after at least a short flight) for **CALLED IT**: a flat 1,500 points (hype applies) and ×1.5 on the trick and every injury of that impact. Some parts rarely come down first on some courses, such as knees on Civic Center Steps or tailbone in the Skyline Parkade. Those requests are marked **LONG SHOT** and pay 3,000 and ×2. Hands at the Car Wash and feet on Mercy General Ramp come down first most of the time, so they are a **SAFE BET** at 750 and ×1.25. The ER never asks for a part that does not come down first on that course. The report has a **Called Shot** row with what it paid, or what you landed on instead. Tutorial and Safety runs have no request.

**Set Dressing.** On Civic Center Steps, the Freight Yard, the Skyline Parkade and Final Sale Mall in Crash Arcade, you can dress the set before you launch. The aim screen shows a **Set Dressing** panel and three numbered slots, placed where riders tend to come down:

| Course | Slot 1 | Slot 2 | Slot 3 |
|---|---|---|---|
| Civic Center Steps | the halfway landing | the plaza floor | by the bollards |
| Freight Yard | below the dock | the yard floor | the far yard |
| Skyline Parkade | under the kicker | the pit floor | the pit exit |
| Final Sale Mall | the escalator foot | the tile floor | the food court |

Press **Tab** (or **LB / RB**) to pick a slot and **↑ / ↓** (or the d-pad) to choose what goes there. On a touch screen, tap a slot in the panel to change it. The camera swings over to the slot while you choose. A slot can hold:

- **a mattress:** every bounce off it throws you back up and pays **BOING** ×n, rising up to ×4;
- **a row of four nested shopping carts:** knock three out of line for **RE-STOCKED** (2,500), and tip all four over for **CLEAN-UP, AISLE 4** (1,500 more);
- **a wet floor:** a slick spill running downhill from the slot, with a caution sign. Slide 0.6 m or more across it for **SLIP 'N' SLIDE** (900 a metre, up to 4 m), and knock the sign over for **IGNORED THE SIGN** (750);
- **nothing.**

Mix your props: when two different props pay in one run you get **DOUBLE BOOKING** (+1,500), and all three make a **FULL HOUSE** (+4,000 more). Each dressed course also has a prop stunt contract: **Soft Furnishings** on the steps (bounce twice off a mattress), **Stock Take** in the Freight Yard (RE-STOCK a cart row and hit a cardboard box) and **Slippery Customer** in the Parkade (slide 2 m on a wet floor with a perfect bail).

The layout stays between retries and between visits, so only the launch changes. Dressed runs keep their own best score, challenge clears and ghost, so a mattress cannot pad your plain course record. The report lists the layout and what each prop paid.

When the **Daily Shift** lands on one of these courses, it comes with a fixed set picked from the date, so everyone plays the same puzzle. The Daily card names it (*Today's set · 1 wet floor · 2 mattress*), and the panel shows it during the shift but cannot change it. Set Dressing is off in Safety, Career, Iron Patient and the tutorial.

Spin the rider in the air for **air tricks**. A full front or back flip, barrel roll or flat spin scores when you land, and doubles, triples and mixed tricks pay more. A held trick turns the whole body, and keeps turning a little faster once it is past halfway, so one full flip fits in an ordinary bail. Come up just short and the run pops **So close · FLIP 84%**, and the report shows how near you got. Doubles need **Bullet Time**: with that mutator on, held tricks spin almost twice as fast and draw the air reserve more slowly, so a flip held right through the flight goes round twice. Trick points join the combo, so a flip before the crash multiplies the injuries that follow. How you land multiplies the trick: a **Skull Landing** pays 1.5×, **Stuck It** (feet first) 1.35×, a **Belly Flop** 1.3×, and tailbone, arm, knee and flat-back landings pay a little extra too.

On the Civic Center Steps, the Freight Yard and the Skyline Parkade a security guard keeps watch beside the start deck. Launch and he blows his whistle, shouts and gives chase, until the deck runs out and he stamps his feet. A security-camera feed in the corner shows the chase for a few seconds. At Final Sale Mall he is the mall cop: he waits on the upper floor beside the escalator and chases you down the moving steps, and when he gives up the escalator carries him on down while he stamps. He also gets the last word: once you have come to rest he walks over, blows his whistle and tosses a yellow ticket onto you (**CITED!**). The report files it under **SECURITY**, with the course's offence and a $0 fine, worth no points. At Suds City Car Wash an attendant in a yellow poncho waves you in by the foam pit and shouts **NEXT!** as you launch. After the crash he jogs to the pit's edge and phones his boss. A crowd lines every course. The front row nearest the landing has real fans (a hoodie fan, a raincoat fan, an older fan in a cardigan, a nurse in scrubs and a face-painted teenager) who throw their arms up for a cheer and grab their heads at a nasty crash. A few in the back rows wave cardboard signs. Spectators turn to watch, cheer your tricks, gasp at big breaks and dive out of the way if you fly at them. Landing tricks, breaking bones and getting knocked out fills the **CROWD** hype bar under your score. Hype multiplies every point you score from then on, up to **×1.4** with a full bar (shown next to the bar). At the end of the run it also pays **Crowd Pleaser** (25% or more), **Crowd Went Wild** (60% or more) or **Standing Ovation** (full bar, 2,000 points). The fuller the bar, the more of the crowd keeps bouncing between reactions. The rider has plenty to say about it, too: each broken body part gets its own complaint.

Every course has its own quiet background loop, playing from the title on: far traffic and pigeons on the Civic Center Steps, an idling truck and a reversing forklift at the Freight Yard, wheels and board pops across the Drainpipe Skatepark, vent hum and a car down the levels of the Skyline Parkade, brush motors and spray at Suds City, an ambulance and a distant siren at Mercy General, the mall's escalator hum, and luggage rollers, a flight chime and an aircraft passing at the airport.

Short light trails follow the rider's hands and feet during slow motion: gold normally, cyan while flipping and violet while rolling. The Performance graphics setting turns them off.

The same bone pays less each time you break it again in one run, down to half value, so spreading the damage around beats hitting one spot over and over. The combo multiplier tops out at 8×.

While the rider is turning, the line under your score counts up the trick in progress, such as **FLIP 70%**, and then names it, such as **DOUBLE BACKFLIP**.

Toggle **Mutators** under the course list to change the rules: **Moon Day** (low gravity), **Rocket Cart** (40% faster launch), **Bouncy Castle** (the rider bounces off everything) and **Glass Bones** (every hit lands harder). Mix them freely. Each combination keeps its own course best, challenge clears and ghost, so your standard records stay clean. Safety Trials always run without mutators.

**Skyline Parkade** starts on a rooftop with three lanes. The middle **EXPRESS** lane kicks you off the roof toward parked cars and the airport shuttle. The left **LEVEL 4** lane takes the ramp past the concrete pillars. The right **EXIT** lane is the slow ramp with speed bumps. Parked cars set off their alarms when you hit them, and a car loops round the lot below. Time your launch to meet it.

**Suds City Car Wash** is a ski jump. Roll down the in-run, bail at the kicker and pick your splashdown: the foam pit, the wet apron, or the open-top tunnel. In the tunnel a conveyor and five spinning brushes drag you to the exit. Come out the far end for the **Full Service** finale, which pays more for every scrub on the way through. The camera rises over the tunnel walls so you can watch.

**Final Sale Mall** starts on the upper floor of a two-storey shopping mall. Ride the down-escalator (the moving steps add speed) and fly off the mezzanine edge into the atrium. A short flight lands on the tile floor, a middle one in the fountain (soft water, a splash and a wish), and a long one in the food court, where tables, chairs and the pretzel kiosk scatter. Fly far enough and you reach the big shop window at the far end. Glass breaks: the escalator's glass sides, the kiosk's sneeze guard and the shop window shatter when the cart or the rider meets them fast, throwing shards that stay on the floor. Each pane pays **SMASH** (450, or 1,500 for the shop window, with your combo and hype), and the rider takes a light cut going through bare. A soft bump does not break a pane. Retry puts every pane back, and the replay shows the smash. Its challenges are **Make a Wish** (land in the fountain), **Window Shopping** (smash the shop window) and **Clean-up on Aisle 5** (break three panes). The mall sounds like one: a quiet hum of the escalator and far-off shoppers, the speakers chiming now and then, recorded glass that shatters and a real splash in the fountain. After the first chime and every other one, the PA makes an announcement (*Will the owner of a red shopping cart please report to the security desk.*), never the same one twice until it has used all five. During a run it is captioned, like the rider's lines. Its stunt contracts are **Clearance Sale** (smash a pane and land a trick), **Coin Toss** (land a flip in the fountain) and **Food Fight** (hit food court props four times and flail).

**Airport Baggage Claim** is in Crash Arcade under **Baggage Claim**. The conveyor speeds up the ride. Try a low charge and bail at the lip for the carousel. For a shot at the gates and glass, go straight with about three quarters of a charge and bail on orange. The airport has its own challenges and stunt contracts. It is also the Terminal Velocity finale.

**Breakables.** Smash shipping cartons, the plaza landing bench, mall benches and sale displays, or the cases and gates at baggage claim. The shopping cart dents in hard impacts. Watch a broken case scatter clothing, then drag the replay backward to repack it. Debris clears on the next run. Wreck bonuses apply in free Arcade and Circuit.

**Mercy General Ramp** is for the wheelchair only. Its button appears in the course list when you pick the wheelchair. Bail at the foot of the hospital ramp and send the patient across the ambulance bay toward the gurney and the ambulance.

**Daily Shift** is under **All modes**. Each day picks one course, one or two mutators and a target score, the same for everyone on that date. Beat the target to start or extend your streak. A daily run still counts toward that course's normal records. The card shows this week's board from Monday to Sunday. Each day scores up to 200 points, based on your best run against that day's target. The weekly total is measured against your best earlier week.

**Friends board.** The game has no online leaderboard, so friends swap scores as codes. After a Daily Shift, **Share score** asks once for a nickname, then gives a code with your bests from the last seven days. Send it to friends however you like. They paste it under the Daily card with **Add a friend's code**, see whose it is, and confirm. You then appear on their board: **Today** ranks everyone's best on today's shift, and **This week** ranks the weekly points. The Daily card names the next friend to beat, and the report says who you passed. Share again any day: a newer code from the same player updates them instead of adding them twice. Damaged, impossible or newer-version codes are refused. The board holds 30 friends, each with a **Remove** link. Scores come from the codes people share, and nothing checks them online. The friends list moves with your save.

Every challenge you clear, contract you complete and daily target you beat earns a **★ star**. Stars unlock cart **paints** (Hot Rod at 3, Scrubs Teal at 6, Night Shift at 10, Gold Plated at 15, Bubblegum at 20) and the **Big Head** mutator at 5 and the **Bullet Time** mutator (0.3× speed in the air, and held flips spin fast enough to land doubles) at 8. They also unlock the Wagon at 4, the Office chair at 8 and the Gurney at 12. Pick a paint under the mutators. It colors every ride.

Pick a stunt contract on the course menu for optional goals and a payout. Course records use the course score before contract payouts. On Freight Yard, steer toward the lane you want to hit. Try different speeds and launch angles to clear the three challenges on each course. A missed challenge that counts something says how far the run got, such as *3 of 4* or *best 0.6 s of 1.0 s*.

**Crash Director.** From the report choose **Watch replay → Crash reel** or press **V** in the player. The Director cuts together highlights from your run and slows the hardest impacts. Choose **More** for camera and clip tools. Press **V** again to return to the full replay. Reduce motion keeps a single continuous shot.

The ER report includes your score, diagnoses, challenges, **Watch replay**, and **Best trick** when you landed one: it replays your highest-scoring trick at half speed with an orbiting close-up camera. After a manual Arcade bail, **Bail timing** replays your approach, the button press and the moment the rider leaves the cart. The report's bail tip links straight to it (**Watch your bail ▸**). Scrub or slow it down to see what to change on the next attempt. The replay can show the full run, jump to the biggest hit, or play the best attempt this session for the same course, mode, ride and mutators. Use the slider to scrub. Its colored ticks show hits. Tap **Bail** or **Lift**, **Apex**, **Hit** or **X-ray** to pause at an event that happened in your recording. Step one recorded frame at a time with the arrow buttons beside Play or the comma and period keys. On narrow screens, **More** opens the camera, speed and export controls. The Wide camera frames the cart and rider from farther out. Replay supports normal, half, and quarter speed. **● Save clip** records the part of the replay you are watching, from the start, at the chosen speed, and downloads it as a video file with sound and a Fracture Fest watermark. The file is MP4 where the browser can make one, otherwise WebM. **Cancel preparation** discards the export before recording begins. During recording, **Stop & save** downloads the portion captured so far. Keep the tab visible until the download starts. **Postcard** (or **C**) saves the moment on screen as a PNG, framed like a get-well card from the ER, with the course, your score and the worst diagnosis. Scrub to the frame you want first. Scores, completed challenges, and settings save in the browser when storage is available.

To take your progress to another device or browser, open **Settings → Your save**. **Save to file** downloads it as a file. Large saves prioritize progress and recent ghosts. A notice tells you when older recordings are left out. **Copy save code** gives a code to paste, which helps where files are awkward, such as a phone. On the other device, use **Load save**: paste the code or choose the file. You see what the save holds (Career stars, Rider Rank, credits and the date) before you confirm. Loading replaces that device's progress and keeps its own settings. A damaged, cut-short or newer-version save is refused, and nothing changes.

Each course has its own **time of day**: midday on Civic Center Steps, Skyline Parkade and Final Sale Mall, golden hour on Freight Yard, Airport Baggage Claim and Mercy General Ramp, sunset at Drainpipe Skatepark and Suds City. The sun then keeps setting while you play (about five minutes per step, plus a nudge every run), through sunset into dusk, while the city windows switch on one by one. After dusk, the next run starts a new day. **Settings → Time of day** can pin Midday, Golden hour, Sunset or Dusk instead. Cloud shadows drift across the course and the hills, and looking toward the sun gives a lens flare that dims when a building, the rider or a cloud covers the sun.

If the scene feels slow, use **Settings → Graphics → Performance**, which also turns off cloud shadows. Settings also control sound, landing guide, camera motion, and impact effects. Choose Standard impact effects to disable the stylized blood and marks. Choose Shaggy for the supplied rigged rider, **The Patient** (a rider in a hospital gown, neck brace and arm cast, unlocked the first time you meet a Daily Drill target), or Classic for the original animated expressions and bruises. On the title screen the rider waits in the cart: breathing, looking around and waving now and then. **Reduce camera shake and flashes** also holds the rider still and turns off the menu animations.

## Wardrobe

The **Gear Shop** button is on the title screen in every mode. Its **Wardrobe** tab sells looks for your rider with the same credits as Safety gear. The looks change nothing in a crash. There are hats (Hospital Cap 60, Traffic Cone 80, Crash Test Dummy Dome 120, Stunt Visor 150 and a Golden Crown 350 once you reach Chief of Crash or earn Complete Skeleton), things to wear on your back (IV Drip Pole 140, Cardboard Wings 160 and a Rocket Pack 240 that sparks when you bail) and X-ray films that recolour the crash X-ray (Phosphor Green 120, Thermal Amber 180, High-Contrast Noir 200). Classic Navy is free. Select an item to try it on: on the title the camera circles your rider beside the shop, and on a phone **Preview on the rider** hides the shop until you touch the screen. **Buy** keeps it and puts it on, **Wear** swaps between things you own, and pressing **Wearing** on a hat or back item takes it off. Closing the shop takes off anything you only tried on. Every hat is made to fit each rider's head, and things on your back sit clear of every ride's handle or backrest (on the gurney they are laid out to suit a rider lying down). The cape ripples with your speed and any crosswind, and the cardboard wings flap while you are in the air. A crash that breaks a bone knocks your hat clean off, and so does being flung clear in Safety: it flies, bounces once and lies where it lands until your next attempt, and the replay shows it go. Hats sit on top of the Safety helmet and grow with Big Head, and everything hides during the X-ray so the bones stay clear. Your wardrobe moves with your save. Three looks are never sold: the **Head Bandage** (earn Bone Collector), the **Ortho Halo** (earn Iron Patient) and the **Hospital Gown Cape** (earn Every Ride). Each is yours to wear the moment you earn it.

## Medical File

The **Medical File** button on the title screen opens your lifetime record. Every finished run is filed there, Arcade and Safety alike; the tutorial and replays are not. At the top is a portrait of your rider in the outfit you wear, then your totals: runs, fractures, the hospital bill, your longest time in the air and your best combo. A skeleton shows every bone you have ever broken, from pale pink for a bone broken once to deep red for your most-broken one. Beside it are your three most-broken bones and a short chart (Arcade and Safety runs, Arcade points, bones broken out of 34, and the courses and rides you have finished on). Below are 16 achievements, from **First Admission** to **Complete Skeleton** (every bone on the chart) and **Top of the Board** (first on your friends board for a day). Earned ones show the day you earned them, and locked ones say what they need and which Wardrobe item they unlock. When you earn one, a card pops up at the top of the screen and the run's report lists it too. If it gives you a free Wardrobe item (the Head Bandage, the Ortho Halo or the Hospital Gown Cape), press **Wear it** on the card, on the report or next to the achievement in the file: the item goes on and the Wardrobe opens so you can see it. Progress you made before 1.46, like an Iron Patient lap 3 or a gold Safety circuit, counts the next time the title screen appears, or when you open the file or the Gear Shop. On a controller, Up and Down scroll the file. Your file moves with your save.

## Rebuild from source

Install the pinned dependencies with `npm ci` and run `./build.sh`. The build writes a single HTML file with the renderer, physics, fonts and models embedded: `assets/rider.glb` (the Shaggy rider), `assets/patient.glb` (The Patient), `assets/medic.glb` (the paramedic, a rigged mesh with six animation clips), `assets/guard.glb` (the security guard: idle, run, shout and stomp), `assets/attendant.glb` (the Car Wash attendant: idle, wave, run and phone) and `assets/fan-a.glb` to `fan-e.glb` (five front-row fans, each with idle, cheer and ooh clips). Edit files in `src/` to change the game. The game itself runs without Node.js. The same build also writes a web version to `dist/`: `index.html`, `game.js`, the characters as glTF files with JPEG textures in `dist/models/`, the sounds as MP3 files in `dist/sfx/`, and the physics engine as `dist/rapier.wasm`. Its model buffers are packed with `KHR_mesh_quantization`, and the page preloads the game, physics and rider files in parallel. It loads its assets next to the page, so serve the folder over HTTP rather than opening it from disk. The published artifact uses this version.

For development, serve the folder with `python3 -m http.server 8000`. Add `?nointro` to skip the splash screen, or `?tutorial` to exercise the guided first run. In the browser console, evaluate `tools/balance-harness.js` to enable `runOnce()`. For example, `runOnce(0.95, {course: 'loading-dock', yaw: -0.04, perfectBail: true})` runs one simulation and returns its score, injuries, and surface contacts. Add `airKeys: ['ArrowLeft', 'ArrowUp'], flail: true` to exercise Arcade air controls. For repeatable balance comparisons, add `balanceSeed=trial-1` to the query string and use the same browser, save and input sequence.

The Safety route test in `tools/tests/safety-route.js` checks the course briefing, Controls, EXIT sign visibility, brake prompts, the rider crossing while seated and moving, and feedback for missing the lane. It uses keyboard and on-screen controls.

The scouting test in `tools/tests/scouting.js` checks the course picker, keyboard navigation, reduced motion, Safety tips, charging and rewinding glass and water effects. The mall frame check in `tools/tests/mall-frame.js` samples the main picture at the bail cue. `mall-water-motion.js` checks that the fountain flows on the title, in Scout and while aiming, and holds still with reduced motion.

Run `node --test tools/tests/*.test.mjs` for unit checks and `bash tools/run-tests.sh` for the full browser and unit suite. See [the 2.0 checks](HANDOFF-2.0.md#verification).

The 1.70 checks play both five-stop tours, including retries and score isolation (`risk-play.js`). Rules for health, perks, Style, rotation and repeat limits have separate tests in `risk-rules.test.mjs`.

The 1.60 checks cover moving bags, breakable gates, glass and replay restoration (`airport.js`), breakable scenery and cart dents (`destruction.js`), cinematic highlights (`director.js`), the Parkade kicker and taxi (`garage-look.js`), five-stop play on a phone (`terminal.js`) and random hands and bonus rules (`terminal-rules.test.mjs`).

Install the browser tests with `npm ci --prefix tools/tests` and `npx --prefix tools/tests playwright install chromium`. Run `tools/run-tests.sh` for the offline acceptance suite, `node tools/tests/regress.js` for the offline course matrix and `node --test tools/tests/career-progress.test.mjs` for Career saves and rewards. `bail-window.js`, `trick-finish.js` and `landing-guide.js` check the bail window timing, that held flips finish, and that the landing ring stays on screen. `settle-view.js` checks that the camera can see the rider while they react after the crash. `called-shot.js` checks Called Shot hits, a miss and the report row; `xray-readable.js` checks the X-ray film, the red bone, the label on the bone and the crack mark; `bullet-doubles.js` checks that Bullet Time lands doubles and that standard runs do not. `set-dressing.js` checks the Set Dressing panel, slots and controls on all three courses, that the layout persists, that props switch off in Safety and on courses without slots, the mattress bounce, the cart row and wet floor payouts, the report section, the Daily Shift's fixed set, the DOUBLE BOOKING combo and a prop contract. `postcard.js` checks that the replay saves a framed PNG postcard from the button and from **C**, and, with the viewer's save step stubbed, the busy, declined and no-saving cases. `safety-landing.js` checks the crash mat preview, lanes and beacon, the brace ring, the perfect, early and missing brace grades, a mat landing, the report's landing card and the medic's reaction. `carwash-fans.js` checks the Meshy fans in the crowd and their cheer and ooh, the crowd's cardboard signs, and the Car Wash Safety stage: mat lanes in the pit, no foam cube on the mat, the rider flying clear of the cart and a graded brace. It also checks that the medic runs to the rider after an Arcade crash and leaves on a retry. `daily-drill.js` checks that the drill plan comes from the date, the drill card, the fixed mat lane, the HUD label, the report score and today's best, the wind gusts and HUD line, the once-a-day reward, and that leaving for the course picker ends the drill. `wind-gear.js` checks that the landing ring allows for a crosswind and that the Windbreaker reduces the drift. `safety-targets.js` checks that a launch in the meter's green part lands on the crash mat in every lane, that the parkade's green part is a soft launch and full right aim reaches the **EXIT** lane for a medal, the **Line** wording on ride stages, and that a held brake stops the wheelchair in the Mercy Ramp box. `safety-guide.js` checks the Safety step guide in the menu and the HUD, the goal, the throw at the edge and its YOU'RE FLYING pop, the landing spread on the Steps, the NOT YET nudge in place of an early brace, the Land step's two instructions (line up and feet down, then brace on the green ring), the forward tumble with no input and the softer landing when you tip back, bracing in the air, the parkade's brace on the approach and Arcade's bail. `security-guard.js` checks that the guard stands beside the start deck and faces the cart, shouts and chases on launch without leaving the deck, gives up with a stomp, goes back on watch for a retry, and stays out of Safety Trials. It also checks the security-camera feed, and that the mall cop chases down the escalator, keeps to its steps and rides them down after he stops. `guard-ticket.js` checks that, on each guarded course, the guard walks over after he gives up, whistles and writes the ticket before the report, stops beside the rider facing them, that the slip lands on the rider, the report's SECURITY row, that a key press still skips to the report, that the slip stays out of the replay and goes on a retry, and that there is no ticket on the skatepark or in Safety. `circuit.js` plays a whole Street Heat tour on an iPhone 13 screen: retrying a stop replaces its score, the boosts carry and stack, the route's best is saved, and leaving (Exit tour, or Code Blue from the pause menu) puts back your ride, course and mutators. `replay-moments.js` checks that **Lift**, **Apex** and **Hit** pause on the right recorded poses, that the frame steps move one recorded pose, that the rider stays in frame when the screen turns while paused, the narrow-screen layout, that **Best trick** follows the replay you picked, and the lens on a long jump. `skatepark-art.js` checks that the skatepark's 14 tires still move on their own with one draw each, that the bank artwork follows the slope, and that the DROP, BOWL and RUNOUT labels fit. `warm-budget.test.mjs` checks that a slow scene scan still warms at least one batch of hidden objects each slice. `carwash-attendant.js` checks the attendant's spot, wave, launch call, jog to the pit's edge and phone call, in Arcade and Safety. `medic-gurney.js` checks that a knockout brings the gurney and that the rider stays on it while the medic wheels them away. `patient-rider.js` checks that The Patient is locked on a fresh save, swaps in after the unlock, follows the ragdoll, and swaps back. `rides.js` checks the ride locks and star costs, the stored-ride fallback, the Safety switch to the cart, a run to the report for each new ride on every Arcade course, the office chair's flat spin and the gurney's longer throw. `ride-contracts.js` clears Swivel Shift, Recall Notice and Code Blue with their rides, checks the lock note on a fresh save, and plays Career Chapter 5 on a lent gurney. `ride-sounds.js` checks each new ride's rolling loop, voice line and crash, and that the cart keeps its own sounds. `mall.js` checks Final Sale Mall: the course button and upper-floor start, that the escalator adds speed, a fountain splash, every ride leaving the lip in its lane, glass that breaks from a hard hit and not a soft one (three panes with physics chunks at most), retry, course change and replay of a smash, SMASH points in Arcade and none in Safety, the challenges, contracts, Daily rotation, Set Dressing slots, Safety stage 6 and its mat in the fountain, the Career contracts, the ghost, the crowd on the floor and the balconies, the shop windows following the clock and the contact shadows. `mall-sounds.js` checks the mall's background loop (on the mall only, the plaza playing its own), the speaker chime, and the recorded glass and splash. `course-sounds.js` checks that each of the eight courses plays its own loop, and that the mall PA speaks a moment after some chimes, never repeats a line early, is captioned only during a run and only with Captions on, stays clear of the aim hint and meter on a desktop and an iPhone 13, and is silent on other courses. `web-build.js` checks that every file in `dist/` is a type the artifact host serves, that the page embeds no assets, and, over a local server, that every model and sound loads and an Arcade run reaches the report. The clip test uses FFmpeg's `ffprobe` to check the exported streams. `run-hints.js` checks what a Crash Arcade run says at the bail window and in the air for a new player, a returning player and a player with Silver on every trick, and `coach.test.mjs` checks the rules behind it. `hud-clear.js` checks that the air card clears the rider and landing marker, that the security camera clears the rider, and that on a sideways phone the air card sits clear of **Settings** and the arrows. `popup-onscreen.js` checks that comic words spawned anywhere in view, corners included, stay whole on screen on a desktop and on a phone either way up.
