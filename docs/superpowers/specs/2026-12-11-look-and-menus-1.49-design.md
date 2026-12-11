# 1.49: a richer code-built look, and lighter menus

## Intent

The game is cartoony but still looks simple. Its lighting is already strong: filmic tone mapping, environment lighting, ambient occlusion, bloom, colour grading and a sky shader. What reads as simple is the shapes and surfaces: hard-edged boxes, flat single colours, objects that don't sit on the ground, and a still world. Phones get the plainest version, because they default to the performance setting (no shadows, no bloom, no anti-aliasing, 0.9 pixel ratio).

The menus are dense and text-heavy, so they are slow to scan and look busier than they should.

The user asked for research into how code-built visuals (three.js and HTML/CSS) are made to look good, and for every suggestion from that research to be applied. The user's standing rule applies: nothing may look worse, and changes must keep or improve efficiency.

## What the research says

Write-ups on stylized game art and on three.js rendering agree on a small set of techniques:

- **Baked shading.** Crevices, undersides and the bottoms of objects are darkened in the object's own colours (vertex colours). This gives depth for free each frame, and on any device.
- **Rounded edges.** Small bevels catch a highlight on every edge. Hard 90° box edges read as placeholder geometry.
- **Contact shadows.** A soft dark patch where something meets the ground, so it doesn't float. Games use these alongside real shadows as well as instead of them.
- **Separating the subject.** A rim light (an edge glow from behind) and an outline lift characters off a busy background. Theatre lighting calls this the "kicker".
- **Surface detail.** Subtle noise, grime toward the ground and gentle colour variation instead of flat fills. Detail goes where the eye looks, not everywhere.
- **Ambient motion.** Swaying foliage and drifting particles make a simple scene feel alive.
- **Full-screen outlines** (edge detection on depth and normals) are the strongest stylization. They need the whole scene drawn a second time.

Sources: Maxime Heckel, "Moebius-style post-processing and other stylized shaders"; Omar Shehata, "How to render outlines in WebGL"; Discover three.js, "Tips and Tricks"; Game Developer, "Lighting design fundamentals"; 80 Level, "Shape language and readability"; Anna Löfberg, "Stylized open world environment creation"; three.js forum threads on instanced grass.

## Goals

1. Every course, ride and character looks richer at every quality setting, phones included.
2. The title screen, Gear Shop and report screen show less text at once and are faster to scan. No information a player needs is lost.
3. Frame time and draw calls stay at the 1.48 level on the iPhone 13 measurement.

## Non-goals

- A full-screen outline pass. Phones could not afford it, so the most-used platform would get nothing.
- New courses, modes or gameplay rules. Physics, colliders and scoring are unchanged.
- Replacing the generated (Meshy) models, or any paid generation.

## Anti-goals (a failure even if it works)

- A muddy, dark look: shading strong enough to make colours dirty.
- Outlines or rim light that make it look like a different game.
- Menus that hide prices, locks, progress or the next step behind extra taps.
- Lower frame rate or a slower first load.

## Constraints

- One offline file plus the existing web build. No runtime network calls; icons and textures are drawn in code.
- Tests are never weakened or skipped. Existing selectors that tests use (`.course`, `data-course`, `data-ride`, `data-mode`, `#gearbtn`, `#statsbtn`, `#startbtn`, `.gear-shop`, report ids) keep working.
- Keyboard and controller navigation and screen-reader names keep working. Where visible text shrinks, the accessible name keeps the full text.
- Performance budget, measured with the 1.47/1.48 method (iPhone 13, during a crash, two rounds, four outfits): frame time within +5% of 1.48, draw calls no more than +10%, triangles no more than +20%.
- Release work as usual: version 1.49.0 in three places, README link line, HANDOFF-REVIEW, `HANDOFF-1.49.md`, checks on desktop 1280×720 and iPhone 13, publish when done.

## Approaches

- **A. Full-screen outlines.** The biggest style shift. It draws the scene twice, roughly doubling draw calls, so it would be desktop-only. Rejected.
- **B. Depth baked into the geometry.** Baked shading, rounded edges, contact shadows, surface detail, and rim light plus outlines on the rider, the rides and the characters only. Nearly free per frame and works on phones. **Chosen.**
- **C. Ambient motion** on top of B. Cheap. **Chosen.**

For the menus:

- **Shrink the type and spacing.** Still dense, and harder to read. Rejected.
- **Split into more screens.** More taps to start a run. Rejected.
- **Progressive disclosure plus an icon set.** Each screen shows the essentials, and details appear for the selected item or on tap. Repeated words become small drawn icons. **Chosen.**

The user picked the recommended approaches ("lets take your suggestions").

## Design: the look

### V1. Baked shading on static geometry

All static course geometry goes through `addStatic()` in `src/20-level.js` (about 160 calls across the six courses). That is where shading is baked, once, at course build:

- **Base darkening.** Vertices near the bottom of their own piece (measured from that geometry's bounding-box minimum) are darkened, fading out over about half a metre. Objects look grounded with no ground lookup needed.
- **Underside darkening.** Faces pointing down are darker.
- **Height gradient.** Tall pieces (trees, walls, pillars, buildings) are slightly darker at the base and lighter at the top.
- Existing vertex colours (foliage) are multiplied, not replaced.

Builder's note: several materials in `MAT` are also used by meshes outside the batch. Turning `vertexColors` on for a shared material would render those meshes black. The batch must use its own shaded copy of each material, or every mesh using the material must carry a colour attribute.

The same helper shades the rides, the procedural rider and the crowd. The crowd already has a `shade()` step to extend.

### V2. Rounded edges

Visible box-shaped props and trim get small bevels with `RoundedBoxGeometry` (already imported, used only on the bench today). This covers planters, kerbs, step nosings, crates, boxes, ramps, pillars, the car-wash frame, benches and similar. Bevel radius is a few per cent of the smallest side, with 2 segments. This is visual only: physics colliders are unchanged. The geometry stays within the triangle budget.

### V3. Contact shadows

One soft radial texture drawn in code, used by one instanced mesh of ground patches (one draw call). Patches go under the rider and ride, the medic, guard and attendant, the front-row fans, and loose props (cones, barrels, boxes). Each patch follows its owner, shrinks and fades with height above the ground, and lies on the ground surface.

On the performance setting the patches are the main grounding. On the balanced and high settings they are fainter and add contact darkness under the real shadows.

### V4. Rider, rides and characters stand out

- A **rim light**: a shared material patch adding a soft edge glow, warm or cool to suit the course's lighting. It goes on the rider (procedural and Meshy), the rides, the medic, guard and attendant, and the outfits.
- A thin dark **outline** on the rider and the ride only, drawn as a slightly enlarged back-face copy (the "inverted hull"). It must work for the skinned Meshy riders.
- The outline and rim are hidden in x-ray, as outfits already are. They must not show up in the Medical File portrait in a way that looks wrong.

### V5. Surface detail

The world-space noise already used on concrete, pavers, grass and asphalt (`macroVar`) extends at low strength to the remaining large flat materials: painted metal, walls, plastics and ride frames. Large surfaces lose their flat fill without visible tiling.

### V6. Ambient motion

- **Foliage sways.** A vertex-shader sway on the leaf and hedge materials, phased by world position, a few centimetres, stronger at the top. It follows the existing wind on Drill and Iron.
- **Drifting particles.** A few dozen leaves or dust motes per course, in one instanced draw, near the camera's view. Suds on the car wash already exist.
- All motion stops with the reduced-motion setting (`settings.motion`) as other effects do.

### V7. The phone setting

The performance setting gains V1, V3, V4 and V6, since each costs little or nothing per frame. Anti-aliasing (the FXAA pass) is switched on there only if the measurement shows it within budget.

## Design: the menus

### M0. An icon set

One inline SVG sprite in `src/00-head.html`, drawn in code, plus a small `icon(name)` helper. It holds a credit coin, lock, star, check, cross, trophy, info, calendar, flame and one icon per ride and per course. Icons use `currentColor` so they follow the theme.

### M1. Title screen

- **Course cards** show an icon and the name only. The selected course's detail line ("24 steps · Rails · Planters") shows once, under the grid.
- **Ride buttons** show the ride icon and name. A locked ride shows a lock icon and its star cost instead of the words.
- **Daily Shift** becomes one compact row: label, today's course and set piece, the week as dots, and a Start button. The friend-code action and details open on tap.
- **Challenges** become one chip ("Challenges 0/3") that opens the list.
- **Bottom buttons:** the Gear Shop shows the coin icon with the balance. "Learn the controls" stays reachable, with its full name kept for screen readers.
- **Targets:**
  - About 40% fewer visible words on the title screen.
  - On a 1280×720 desktop the menu column fits without scrolling.
  - On an iPhone 13 everything up to and including "Crash now" fits in one screen.

### M2. Gear Shop

Each row shows the item name and its price or lock, with the coin and lock icons. The joke line shows only for the selected or focused row, so the item you look at still has its personality. Locked items show the short achievement name.

### M3. Report screen

- The ghost line and the tip line merge into one note line.
- The achievement line folds into the rank card.
- The three challenges become a row of compact chips: check or cross icon, name, and progress such as "4,880 / 20,000". The full description shows on tap or focus.
- Score, bill, buttons, diagnoses and the skeleton stay as they are.

### M4. Consistency

The title, Gear Shop, Medical File and report share one chip and card style: the same radius, spacing and type scale.

## How it's checked

- **New tests, each failing before its change:**
  - The baked colours exist on static course meshes, and shared materials are not broken.
  - Contact patches follow and fade.
  - Rim and outline are present and hidden in x-ray.
  - Foliage sways and stops with reduced motion.
  - The icon set renders.
  - The title, Gear Shop and report show the shorter layouts with their full accessible names.
  - The fit targets on desktop and iPhone 13.
- **Before/after screenshots** of every course, every ride and the main screens at every quality setting, desktop and iPhone 13. Any change that looks worse is removed or tuned before release.
- **The performance table**, 1.48 against 1.49.
- **The full suite:** all tests pass.

## Left to the builder

- Exact shading strengths and curves, bevel radii, rim colour and strength, outline width, and sway amplitude, tuned by eye against the screenshots and within the budgets.
- Which props get bevels, and which meshes carry the outline, within the triangle and draw-call budgets.
- The icon artwork and the exact CSS.
- Whether FXAA joins the phone setting (decided by the measurement).

## Builder check

No separate reviewer was available, so the author read the design as a builder would. Calls made:

- **Base darkening is measured from each piece's own bottom,** not from the course ground height. The ground height function is not guaranteed during course build, and an object's own base is what touches the ground.
- **Shared materials get shaded copies in the batch** (see V1). Otherwise meshes outside the batch would turn black.
- **Outlines only on the rider and ride,** not on characters. This keeps within the draw-call budget; the characters get the rim light only.
