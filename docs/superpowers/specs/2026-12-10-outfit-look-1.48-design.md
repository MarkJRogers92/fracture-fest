# 1.48: Outfit look pass, lighter first load, moving outfits

## Intent

The user wants the Wardrobe items to look good. They were asked whether "clothes" meant new clothing (shirts, jackets) and answered: make the existing items look good. After that comes the lighter first load, then three extras the user accepted from a proposed list.

Standing rule from the user: "i don't want to make anything look worse — make sure everything we do increase efficiency and visuals". Here that means nothing may get visibly worse, and performance must stay within the budget below.

## What is wrong today

These come from close-ups of every item on the classic and Meshy riders, taken on 2026-12-10 with `Outfits.closeUp`.

- **The Golden Crown is a Meshy model and the only item that looks finished.** Every other item is a few primitive shapes with flat colours.
  - The Hospital Cap reads as a pale beret.
  - The Stunt Visor's brim looks like a floppy hat brim on a brown band.
  - The Head Bandage is three stacked rings on top of the head, and on the Meshy rider it floats above the hair.
  - The Ortho Halo is a thin ring floating round the head.
- **Back items barely show when seated in the cart.**
  - The cardboard wings and the rocket pack poke through the cart's handle.
  - The gown cape is a small blue patch behind the wire.
  - Only the IV pole reads.
- **In the back-item shots, the classic rider's own backwards cap showed under the halo.** `apply()` should hide it whenever a hat is worn. This needs checking: it may be a try-on bug or a capture artefact.

## Goals

1. Every hat and back item except the crown is remodelled in code, so it reads clearly and sits next to the Meshy crown without looking cheap. The rocket pack keeps its Meshy model; only its placement changes.
2. Every back item is clearly visible from the chase camera while seated on every ride: cart, wheelchair, gurney and wagon. No item clips through the ride's handle or frame.
3. Hats fit both riders (classic, meshy) and the Patient. The bandage wraps the head at the brow. Wearing any hat hides the classic rider's backwards cap.
4. Lighter first load: the medic, guard and car-wash attendant models load only where they appear.
5. Extras:
   - the cape ripples with speed and wind, and the wings flap while airborne;
   - the hat flies off on big crashes and is back on for the next run;
   - the Medical File shows a small portrait of the rider in their current outfit.

## Non-goals

- New items, new slots, or clothing that deforms with the body (shirts, jackets, trousers).
- Paid generation (Meshy or ElevenLabs).
- Changing prices, unlocks or the shop layout.
- Ghost sharing and colour-safe cues, which remain on hold.

## Anti-goals (a failure even if it works)

- Any item that looks worse than today, from any angle the game shows: the title idle rider, the chase camera, the crash camera, replays, the Gear Shop preview, the x-ray.
- A visible frame-time cost, or a bigger first download.
- A character that pops into view mid-run because it finished loading late.

## Constraints

- One offline file, and no network calls at run time other than the web build's own model files.
- Outfit items are groups on the rig (`RV.head.g` and `RV.chest.g`), so they follow the ragdoll, replays and Big Head. Keep it that way.
- **Performance budget**, measured with the 1.47 `perf.js` method on iPhone 13 during a crash, with and without a full outfit:
  - frame time within 0.5 ms of 1.47 (7.1–7.8 ms);
  - at most 10 more draw calls than 1.47 (about 261–264);
  - no texture larger than 256 px;
  - canvas textures drawn once.
- Each remodelled item merges its parts by material, so it costs at most about 4 draw calls.
- Tests are never weakened or skipped. Release steps follow the project rules (version, README, HANDOFF, checks at desktop 1280×720 and iPhone 13).

## Approaches considered

- **A. Remodel in code (chosen by the user).** Costs nothing, adds no download, and gives full control of fit on each rider.
- B. Meshy models for every item. Closest to the crown's look, but about 10 paid generations, roughly 150–300 KB each, and every model needs refitting on each rider.
- C. A, plus Meshy for up to two weak items. Kept in reserve: only proposed if an item still looks weak after the remodel, with photos and the cost shown first.

## Design

### Items (look and fit)

All builders stay in `src/59i-outfits.js`. The materials become `MeshPhysicalMaterial` where a sheen, clearcoat or iridescence is the point. They stay standard elsewhere.

**Hats**
- **Hospital Cap:** a paper bouffant scrub cap.
  - The crown is puffed and crinkled: a sphere with soft folds pushed in, not a smooth dome.
  - The edge is a gathered elastic band with small pleats.
  - A pale blue non-woven texture (a fine fibre speckle drawn on a canvas) with a soft sheen.
  - It sits snug above the ears.
- **Traffic Cone:** keeps its silhouette.
  - A square rubber base with chamfered corners.
  - Slightly scuffed orange plastic (a canvas scuff texture).
  - Bright retroreflective bands.
  - It sits wedged at a jaunty angle.
- **Crash Test Dummy Dome:** a glossy, clearcoated quartered helmet.
  - The black and yellow dummy target marks on both sides.
  - A thin rim and a chin strap.
- **Stunt Visor:** a terry-cloth headband round the head, with a stiff curved sports brim at the front.
  - The brim curves with the head and tilts down slightly.
  - It has a mirrored iridescent finish (physical iridescence or the existing gradient, whichever reads better at game distance).
- **Head Bandage:** gauze wrapped round the head at the brow, with a second pass over the crown crossing it.
  - Woven gauze texture with frayed edges.
  - A taped loose end.
  - A small red seep on the brow.
  - Its wrap radius and height are fitted per rider, so it hugs the hair on the Meshy rider.
- **Ortho Halo:** a brushed-steel ring round the head at brow height, held by four pins pointing into the skull at the temples and the back.
  - Optionally, two short posts towards the shoulders.
- **Golden Crown:** unchanged (Meshy).
- **The classic rider's backwards cap is hidden whenever any hat is worn or tried on.** Fix the case seen in the close-ups.

**Back items**
- **IV Drip Pole:** a brushed-chrome pole with a clearer bag and fluid, and a drip chamber.
- **Cardboard Wings:** larger, about 0.5 m each.
  - Fixed at the shoulder blades and swept up and out, so they rise above the ride's handle.
  - Corrugated texture with a cut-edge band and marker-drawn feathers.
  - Visible tape straps.
- **Rocket Pack (Meshy):** placed high between the shoulder blades, so the tanks clear the cart's handle.
- **Hospital Gown Cape:** hangs from the shoulders with a collar and ties.
  - Long enough to read.
  - Clears the ride: it streams back and up with speed instead of falling into the frame.

**Fit across rides:** each ride (cart, wheelchair, gurney, wagon) is checked with a close-up and the chase camera. Where an item would clip, it is lifted or angled for that rider; it is not hidden.

### Lighter first load

Today the medic, guard, attendant and fans all start loading during idle time at boot.

- **Remove the boot-time idle loads for the medic, guard and attendant.**
- Each loads as soon as the selected course and mode need it:
  - **medic:** any Safety stage with a mat;
  - **guard:** Arcade on plaza, loading-dock or garage;
  - **attendant:** carwash.
- Loading starts when that course is chosen on the title, so it is usually ready before launch.
- **A character that finishes loading after launch appears only at the next title or aim state, never mid-run.**
- **The fans keep loading at boot**, since every course with a crowd uses them.
- **Expected saving:** a clean-save visitor on the default Arcade course skips the medic (689 KB + 43 KB) and the attendant (779 KB + 74 KB), about 1.6 MB. Offline players skip decoding them.

### Extras

1. **Moving outfits:**
   - The cape cloth ripples. The amount scales with the ride's speed, plus the Safety wind where there is one.
   - The wings beat slowly while airborne and rest at other times.
   - Use CPU vertex updates on the cape's roughly 140 vertices, or a vertex shader; choose whichever is cheaper to measure.
   - Nothing moves while the item is hidden, or in the x-ray.
2. **Hat flies off:**
   - On the first impact in a run that breaks a bone (injury tier 3 or higher), or on a Safety throw, the worn hat leaves the head.
   - It flies with the head's velocity plus a pop upwards and a spin.
   - It falls under gravity and settles on the ground (`groundAt`), with one small bounce. It does not collide with anything else.
   - It is back on the head at the next title or aim state.
   - **Replays show the hat flying off (the user asked for this when approving).**
     - The flying hat is its own object, always in the scene, and is included in the objects the replay records every frame.
     - Each recorded frame also stores whether the hat is off.
     - Playback (the full replay, the best-trick replay, clips and the postcard) shows the head's hat or the flying one to match, so the hat leaves the head at the same moment it did live.
   - In Big Head, the flying hat keeps the head's scale.
   - A hat worn over the Safety helmet flies off the same way (my call).
   - The rule for which characters load follows each one's own visibility rule, so Daily Shift and Career runs on those courses count too (my call).
3. **Medical File portrait:**
   - When the file opens, render one close-up of the rider's head and shoulders in the current outfit, using `closeUp`-style camera placement.
   - Crop it to a 160 px square (shown at 80 CSS px, so 2× for sharp screens) and encode it as JPEG.
   - Show it in the file's header.
   - Cache it until the outfit or the rider changes.
   - The portrait is always taken with the x-ray off. If the x-ray is showing when the file opens, the cached portrait is used, or none (my call).
   - With no WebGL context or on any error, the header shows as it does today.

## Checks the builder must add

- A browser test that, for every hat and back item on each rider, asserts the item is visible, sits in the expected place, and its bounding box clears the ride's handle on each ride. The classic cap must be hidden whenever any hat is worn.
- Close-up and chase-camera screenshots of every item on each rider and each ride, saved for a person to look at.
- `web-build.js` checks:
  - a clean save on plaza requests the guard, but not the medic or the attendant;
  - choosing carwash requests the attendant;
  - a Safety stage requests the medic;
  - no character appears mid-run.
- Tests for the extras:
  - cape vertices move at speed and are still at rest;
  - the wings move only while airborne;
  - the hat leaves the head on a bone-breaking impact and is back on at the next aim;
  - a replay of that run shows the hat on the head before the impact and off it afterwards, at the recorded position;
  - the Medical File shows a portrait image that is 160 px wide.
- Performance: the 1.47 `perf.js` method, repeated with the new outfits, within the budget above.

## Left to the builder

The exact geometry, texture drawings and material values, as long as the look above is met and the budget holds. The impact hook to use for the hat. The cape animation method.
