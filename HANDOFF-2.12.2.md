# Fracture Fest 2.12.2 · Shaggy’s voice

[Play on GitHub Pages](https://markjrogers92.github.io/fracture-fest/) · [Development](AGENTS.md) · [Previous release](HANDOFF-2.12.1.md)

The rider picker, landing and report use mouth cues and loudness levels from the original rider’s 107 recordings. The 16 launch calls play excerpts from those recordings. Each call passes its original clip key, start offset and playback rate to the face animation. Witnesses and announcers have no mouth cues.

Shaggy’s lips cover his painted teeth for closed consonants and round for vowels. The shared speech sampler holds brief closures and averages three samples around the audio clock. Existing recordings, save IDs, physics and scores are unchanged.

Use `node tools/make-rider-cues.mjs` with FFmpeg and Rhubarb Lip Sync 1.14 to rebuild timing data after changing voice files. The current 239 tracks include 132 named cast clips and 107 original rider clips.

After the checks in [AGENTS.md](AGENTS.md), run `node tools/tests/rider-picker.js`, `node tools/tests/acting.js`, `node tools/tests/ride-voices.js`, `node tools/tests/rider-dialogue.js` and `node tools/tests/web-build.js`.
