# 1.39 visual pass — short design (approved)

**Intent.** Fix what the 1.38 screenshot tour showed looking broken or cluttered, without changing gameplay or adding rendering cost. The user's standing rule: nothing may look worse, and changes should not cost efficiency.

**Changes**
1. **Settle camera vs. scenery.** Large props between the camera and the rider (Parkade shuttle bus, Car Wash brushes) fade to see-through, as characters already do. If the camera sits inside or right against a prop, it moves to a clear angle.
2. **Phone impact banner.** The big 3D comic banner ("COMPOUND FRACTURE", "GRADE 3 CONCUSSION") scales to fit the screen width.
3. **Phone air panel.** On phones the trick panel sits lower and slimmer, so the rider stays visible in flight. The fading security-cam inset no longer shows its label through the panel.
4. **X-ray moment.** The big banner moves to the top third so the skeleton, broken bone and "CRUNCH!" label stay readable.

**Approaches considered**
- Camera: move the settle camera only vs. fade props only vs. fade first and move when the camera is inside a prop (picked: fading keeps the existing composition; moving is the fallback for the inside-a-prop case).
- Banner: shrink the font vs. fit to the camera's visible width (picked: fit to width, so every aspect ratio works).

**Non-goals.** New post-processing, palette changes, gameplay or balance changes.

**Checks.** Before/after tour on desktop and phone, full suite, then publish (approved by the user once tests pass).
