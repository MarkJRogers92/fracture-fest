# Fracture Fest 1.40 | Stability pass

This candidate starts at 1.39 commit `e0c2f1f` on `claude/brave-babbage-ivkq4f`. Open the root `index.html` for offline play. Deploy the contents of `dist/` for the hosted web build.

## Changes

- **Iron Patient.** From the report, R, Space and the controller shortcuts now use the same gauntlet actions as the buttons. A cleared stage moves on, a missed landing repeats the stage, and game over starts a fresh gauntlet at Civic Center Steps. On an active gauntlet's report, **Restart gauntlet** still resets the run. Game over shows a single **New gauntlet** action.
- **Car Wash camera.** The chase camera now checks solid gantry beams when lining up a clear view. The brushes still fade when they block the rider. The visibility probe measures geometry that actually draws, since an invisible physics collider can intersect the sightline without hiding the rider. On the seeded Car Wash run, the probe saw three isolated occlusions in 102 samples and no off-screen frames.
- **Rendering.** The grading shader samples the unblurred image directly when radial blur is near zero. The two Civic Center flags now wave on the GPU, including their lighting normals and shadow geometry. Reduce Motion holds them flat. Title idle pose reuses Euler and quaternion scratch objects. The chest speed checks read the velocity components directly.
- **Verification.** The Iron Patient browser test exercises the report through keyboard, simulated standard gamepad, and click. Set Dressing checks the saved bytes and boots from them without timing-dependent reload retries. The CI workflow builds both targets, runs the unit tests, and smoke-tests the offline and hosted game on pushes and pull requests.

## Claude review and publishing

Review these changes against the 1.39 branch and check the current remote before integrating. Review the actual gameplay, especially Iron Patient keyboard and controller actions and Reduce Motion on the Steps. The longer roadmap remains in the attached `HANDOFF-UPGRADES-1.40.md`. Save portability and recalibrating Called Shot odds are open items.

Mark has delegated the publication decision to you. If you judge this build ready, use the existing release workflow and confirm that the intended live version can start a run. Give Mark the playable URL and release commit. If you hold the release, report the specific issue that needs work first.
