# Fracture Fest 2.2.1 · Rider voice continuity

Source base 2.2.0 (`0a52aff`). The public game stays on the [existing Site](https://fracture-fest.markjrogers92.chatgpt.site). The owner handles publication.

All three current rider appearances share the original recorded Rider role, Callum. The 16 launch lines now come entirely from that role. The eight guest clips have been replaced. Fourteen wordless reactions use short vowel cuts from the same performer, lengthened by waveform overlap. Playback varies slightly with the event and charge. There is no longer an extreme low shift on X-ray impact. Other actors can still speak their own credited lines on the report, and the mall announcer and crowd remain separate.

Regular still voices alternate reports. More written injury jokes replaces the mixed device voice option and keeps its saved setting. Every report voiced draws recorded lines. Missing audio leaves the matching printed line on screen. No device voice is used. The change does not migrate player progress.

See `src/50b-sfx.js` for cue times and `src/50c-banter.js` for report playback. The new filename `sfx/rider_v1.mp3` prevents cached launch slots from playing the wrong actor. The web build contains all 260 original report recordings and 52 effects. Run `python3 tools/audio/launch.py` with NumPy, FFmpeg and Node to regenerate the bank only when editing the cues, then run `npm run build`. Add an explicit voice assignment before introducing a rider with a different cast member.

## Verification

- 141 unit tests passed. The voice checks cover the role of each recording, 75 simulated runs per skin, old launch history, missing clips, retry, captions, muted modes and the full rotation across reloads.
- Chromium tests covered the intake screen, launch rotation, rider dialogue, reactions, ride sounds, banter settings and web build. The intake run played all 16 launch phrases before repeating and used five wordless launch variations.
- All 30 cuts decoded with audio and no clipped peaks. Rebuilding the audio bank and the two game editions produced identical files. The complete 339-file web manifest is in `WEB-SHA256.txt`.
- Automated tests verify the sources and playback. Voice quality on physical Mac Safari and phone speakers still needs a listening pass.
