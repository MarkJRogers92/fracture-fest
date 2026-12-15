# Fracture Fest 2.9.1 · Clearer runs

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site)

## For players

- The first three finished runs keep the rolling and flight prompts focused on the orange bail window and landing. Every control is still available. Tours skip the introductory wait and Stunt School always teaches the moves.
- From run four, the game adds reminders for Load and the ride trick, flips, poses and rebounds. Silver in any move in a group retires that group's reminder. Holding Load still gives immediate feedback.
- The air card sits on the left on short landscape touchscreens. It fades as the rider or visible landing ring crosses it, then returns. The security camera also moves out of the way of the rider.
- Comic words stay in view, including on camera cuts. In portrait view, free words move above the air card. The left stick steers on its own. A plus the stick does a trick.

## Implementation

The hint plan reads the existing Medical File and Stunt Book once per run. No new save entries, assets, purchases, changes to input timing, physics or scoring are involved. The landing forecast remains immediate so the Called Shot checkmark keeps its timing.

Panel checks use the current camera, with a 0.45-second hold in game time. The air card caches its bounds until the layout changes. Each new guard chase clears the previous hold. Sprite bounds account for depth and rotation, preserving the attachment point of X-ray labels when avoiding other panels.

## Verification

- The original 844 × 390 Civic Center Steps run, repeated with neutral, left and right input, had a rider or landing marker behind the opaque card in 360 of 410 frames. The revised build had zero such frames. Layout checks include 568 × 320, 640 × 320 and 1280 × 720.
- The 135 comic-word cases span three viewport shapes and three depths. A separate portrait flight places a word directly behind the card.
- The local build passed 222 unit tests and all 484 web file checks. Browser coverage includes Bail Focus, Stunt School, Called Shot, landing guidance, X-ray labels, the security camera and the hosted build. Phone checks use browser emulation.
- Use `npm run build` to regenerate the standalone game and web directory. Use `shasum -a 256 -c WEB-SHA256.txt` to check the web build.
