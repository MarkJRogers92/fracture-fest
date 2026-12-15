# Audio tools

Scripts used to pick and prepare the recorded sounds in `assets/sfx/`. Each one decodes with `ffmpeg` and uses `numpy`. Run them with `python3 -I`, and keep downloaded takes in their own folder.

| Script | Use |
|---|---|
| `analyse.py FILE...` | Length, peak, RMS, level steadiness (cv), spectral centroid, and leading/trailing silence for each take. |
| `env.py FILE...` | Level and peak per 0.5 s, plus a count of clipped samples. Shows events, swells and clipping across a loop. |
| `tone.py FILE...` | Envelope modulation (beeps, rattles) and the strongest tonal lines. |
| `sweep.py FILE...` | Dominant 300 Hz–2 kHz frequency per 0.5 s, which shows sirens and other sweeps. |
| `process.py loop IN OUT [ffmpeg-filter]` | Makes a 9 s seamless loop: takes the first 10 s, matches it to −21 dB RMS (peak-limited with a soft knee), crossfades the last second into the head (equal power), caps the peak at 0.7, and encodes mono 44.1 kHz at 48 kbps. The optional filter runs first (the skatepark used `acompressor=threshold=0.01:ratio=6:attack=5:release=400:makeup=4`). |
| `process.py pa IN OUT` | Mall PA treatment: 220 Hz–5.2 kHz band, short hall echo, silence trimmed, peak 0.89, 60 ms fade-out, 64 kbps. |

The one-shots from 1.52 (glass, splash, chime) were normalised to a 0.89 peak, trimmed below −55 dB, given a 60 ms fade-out, and encoded at 64 kbps.

## Rider dialogue

Use **Eleven v4** by default for new Fracture Fest dialogue and pickups. Keep the approved voice for each rider consistent. Earlier recorded jokes remain in rotation. Keep audition alternatives outside the game assets until casting is approved.

Use the exact spoken text in `src/modules/rider-lines.mjs` for captions and the clip key. Add acting cues only in the recording prompt. Listen for spoken cues and clipped endings, and check the line over the game audio before replacing an existing read.
