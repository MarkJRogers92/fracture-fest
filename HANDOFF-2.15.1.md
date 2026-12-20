# Fracture Fest 2.15.1 · Mac Safari

[Play](https://markjrogers92.github.io/fracture-fest/) · [Development guide](AGENTS.md) · [Previous release](HANDOFF-2.15.0.md)

Two separate failures occurred on macOS. In Safari 27.2 a page script expected a node when the controls appended a string. The keyboard labels, XP prefix and commentary now insert text as nodes. In a clean WebKit view the graphics process exited in the Metal shader translator during warm-up. The WebKit renderer checks compile status after each new shader to avoid overlapping translations. This may add time on a first visit. Chrome on the Mac retains the original compilation path.

The web script and its preload use the same versioned URL so Safari can fetch a new release even if it has cached the previous script. The offline build remains self-contained. Saved settings, graphics quality, physics and replay formats are unchanged.

Run the standard checks in [the guide](HANDOFF.md), including the web build and banter UI browser tests. On a Mac, open a normal Safari tab with extensions enabled, start Crash Arcade, launch with Space, finish a run and play the worst fracture from the report. Also check High graphics through a run and replay. Chromium alone cannot confirm the Apple graphics process stays healthy.
