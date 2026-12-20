# Fracture Fest 2.17.0 · Refinements

[Play](https://markjrogers92.github.io/fracture-fest/) · [Project guide](HANDOFF.md) · [Previous release](HANDOFF-2.16.0.md)

This release keeps the existing modes, graphics settings and saves.

- **Course selection** shows goal counts for the current ride and rules. Once you finish a course, choose **Unfinished** to narrow the list. **Newest** restores all courses and moves focus to the latest venues. Switching to Safety Trials clears the filter.
- **Landing reactions** use the direction of contact to distinguish a hard landing from a scrape. The rider compresses on impact and the joints damp down during settling.
- **Camera** checks the view of the struck body part before a fracture close-up. Live and replay cameras also account for the active Chain Reaction structure.
- **Performance** skips inactive models during shader preparation and reuses unchanged replay visibility data. Graphics quality stays under player control.
- **Presentation** includes surface-specific impact sounds, smoother drawer transitions and emergency lighting. Replay flashes follow the recorded X-ray timing, including after a seek.
- **Progression** awards 5 XP the first time you clear each course goal. Records remain separate by setup. Changing vehicles, scenery or modifiers cannot repeat the bonus. Road trip targets are 11,000 at Tilt County Fair and 13,000 at Last Putt Mini Golf. Other Road trip targets remain 15,000.

## Regression checks

Follow the [standard checks](HANDOFF.md). Run `node tools/tests/venue-refinement.js` for the drawer and `node tools/tests/director.js` for camera clearance. The unit tests in `venue-refinement.test.mjs` cover first clears, targets and replay data. Check all six Chain Reaction events on High, including replay, retry and return. With a saved course record, switch between Crash Arcade and Safety Trials and check focus after filtering. Use a separate test origin to protect player saves.
