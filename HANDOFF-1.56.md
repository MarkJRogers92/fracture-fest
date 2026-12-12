# Fracture Fest 1.56.0 | Lighter rider, the guard gets the last word

**Released December 12, 2026.** Two items from the 1.55 follow-up list: a faster first load from a lighter rider texture, and a closing gag for the security guard.

## 1. Lighter rider texture

The Meshy rider carried one 2048×2048 JPEG (quality 88, full colour resolution). On screen the rider is never larger than about 500 pixels tall, even on the title at 2× pixel density, so most of that detail was never shown.

- **Now:** 1024×1024, quality 90, 4:2:0 colour, progressive. Made with ImageMagick from the original image (Lanczos filter).
- **Web build:** `dist/models/rider-0.jpg` went from 658 KB to 222 KB.
- **Offline file:** `index.html` went from 15.4 MB to 14.8 MB.
- **GPU memory:** the texture with its mipmaps went from about 22 MB to about 5.6 MB.
- **Model:** `assets/rider.glb` went from 1,285 KB to 849 KB. Only the image changed; the mesh, skin and animations are untouched.

**How it was checked:**

- **Against a lossless 1024 version:** 38.97 dB PSNR. Other settings tried: 4:4:4 q85 was the same size and slightly worse; 4:4:4 q88 was 252 KB; q85 4:2:0 was 180 KB but visibly softer (37.6 dB).
- **On screen:** the title screen at 1280×720 and 2× density is the largest view of the rider. With the random choices fixed, the rider crop matches 1.55 at 45.2 dB. Side by side it looks identical; only the cap stitching is a touch softer at 3× zoom. The aim view looks identical. The Medical File portrait is 80 pixels.

**New tool:** `tools/replace-glb-image.py in.glb image_index new.jpg out.glb` swaps one embedded image in a .glb and repacks the binary chunk.

**New check:** `tools/tests/web-build.js` now fails if any image in `dist/models/` is over 256 KB. It failed on the old rider (643 KB) and passes now.

## 2. The guard gets the last word

On the four guarded courses (Civic Center Steps, Freight Yard, Skyline Parkade, Final Sale Mall), an Arcade run that the guard chased now ends with a ticket.

**What happens:**

1. The guard gives up the chase as before.
2. Once the rider has been still for about a third of a second, he walks over (at an easy pace) and stops about 1.6 m away, facing the rider.
3. He blows his whistle: a "TWEET!" pops up with "hold it right there".
4. He tosses a yellow CITATION slip onto the rider. As it lands, "CITED!" pops up with the offence:

| Course | Offence | Issued by |
| --- | --- | --- |
| Civic Center Steps | Unauthorised cart use | Civic Center security |
| Freight Yard | Joyriding company equipment | Freight Yard security |
| Skyline Parkade | Parking violation (you were the vehicle) | Parkade security |
| Final Sale Mall | Running in the mall | Mall security |

5. The report gets a **SECURITY** section after Set Dressing: "Cited · <offence> · <issuer> · fine $0", worth +0 points.

**Timing:**

- **No long wait:** he starts once he has stomped for 1.5 s. The stomp clip is about 8 s long, so waiting for it to finish would have pushed the ticket past the report.
- **The report waits at most 1 s longer** than usual, and only until half a second after the slip lands. In tests it came 1.4 to 1.8 s after the rider settled.
- **A key press still skips** straight to the report. The ticket then still appears on the report.

**Path:**

- **Walking:** he walks straight there when the way is flat and within 9 m; it is checked at eight points along the line.
- **Otherwise:** he steps in from just out of view, near his spot, on the same level as the rider. He never walks down the plaza steps or off the dock.

**Placement:**

- **Wide screens:** he stands beside the rider, on the side away from the medic.
- **Phones in portrait:** he stands just behind the rider, so he stays in frame and his pop-ups clear the HUD cards.

**Other details:**

- **Replay:** the slip is hidden during the replay.
- **Retry:** a retry clears the slip and puts the guard back on watch.
- **No ticket** on courses without a guard, or in Safety Trials (no guard there).

**Code:**

- **`src/56h-guard.js`:** the walk, whistle and write tasks, the slip (a 0.26 × 0.35 m canvas texture) and `Guard.citation()`.
- **`src/60-game.js`:** the settle hold and the report row. The guard keeps updating under the report, as the medic does.
- **`src/57-replay.js`:** hides the slip during the replay.

**Tests:**

- **`tools/tests/guard-ticket.js` (new):** on all four courses it checks:
  - the order of the walk, whistle and write steps;
  - where he stops, his footing and which way he faces;
  - that the slip lands on the rider before the report;
  - that the report waits no more than it should;
  - the SECURITY row.

  It also checks the replay, a retry, the skip key, a course without a guard, and Safety Trials.
- **`tools/tests/security-guard.js` (changed):** its checks that the guard stays on the deck, keeps clear of the rider and rides the escalator now apply only while he is chasing. The walk-over that comes after the chase is checked by `guard-ticket.js`. What it checks during the chase is unchanged.

**Screenshots (desktop 1280×720 and iPhone 13, Civic Center Steps and the mall):**

- The guard is in frame.
- TWEET appears over him.
- The slip lies on the rider with CITED! above it.
- The report row reads as above.

## Suite and publish

- **Full suite:** 57 tests, 0 failed (3 parallel jobs). That is the 56 from 1.55 plus the new `guard-ticket`.
- **Screenshots:** desktop 1280×720 and iPhone 13 (see sections 1 and 2). Nothing looks worse; the rider looks the same and the guard's ticket is new.

- **Published:** version `1797047635-1af3`, over `1797039946-bc59` (1.55), on December 12, 2026. It was a patch of 3 files; the other 72 files are unchanged from 1.55, including `models/rider.json` (its image is a separate file). The artifact still has 75 files and is still public.

| File | sha256 (published = `dist/`) |
|---|---|
| index.html | `cdf9cae27242ad5713bf306f7fc6f2b73190749a233148c97b62d397a2e3142b` |
| game.js | `551489b99be39d41b269c664bf304e119a7d2af256bea0a24c6b585e8794d88f` |
| models/rider-0.jpg | `97f936bea64f79000f93552f9137ea17c974985cda429088d74624982c4d68d2` |

## Still to do (yours)

- A check on a real phone, carried over from 1.55: a mall glass-break run, a Parkade crash, and the PA captions in portrait and landscape.
- On a phone, a guarded run to the end: the walk-over, the slip, and the SECURITY row.
