# Fracture Fest 2.1.1 · Rider dialogue

Built from 2.1 All Modes (`969e736`). The owner manages [publication](https://fracture-fest.markjrogers92.chatgpt.site). The development archive includes the editable project, offline build, hosted files, tests and a recording script.

## What changed

- Retired all eleven stock spoken phrases, including the limb, knockout, vehicle and landing callouts. The short efforts still use the wordless beginnings of some recordings. The rider now favors a different source across the push, bail, fall, rebound and impacts.
- Added 195 original lines. Each of the 24 bone locations, six joint injuries and concussion has five. Another five for each of eight regions work for bruises or a frequently injured area. The injury card’s label distinguishes the heel, metatarsals and talus even though all share the same internal key.
- A single relevant detail can make the report. An injured wrist might get “My watch called an ambulance and then told me to stand up.” If that set runs out, the game can use a course, stunt or result joke. A local list of up to 80 recent line hashes survives reloads. It falls back to memory if storage is blocked.
- Regular still schedules a recording on alternate reports. On a suitable landing the rider can start one of the existing recordings early. The caption becomes the report quote and the audio continues once. A quick skip reuses the pending request. Retry, mute and leaving the game cancel any pending read. Knockouts skip the early joke.
- Regular shows the new material in print. **Settings → Banter → Occasional + local jokes** can use a local English voice for injury lines at the same alternating pace. Every report out loud remains optional. No cloud speech, paid generation or new recordings were used. The 260 voice recordings and 51 sound assets are unchanged.

## Development

`src/50b-sfx.js` owns the short efforts and mall PA. `src/50c-banter.js` coordinates reads and the handoff to the report. `src/modules/wisecracks.mjs` maps the medical chart to jokes. The regular and TV decks use the same recent history. `ff-quips-v1` is optional and requires no progression migration.

`tools/audio/rider-lines.json` holds the 195 exact lines with speaker, topic and stable key for future recording. Keep readings aligned with the wording and request approval before spending credits. When recordings become available, update the clip inventory tests and selection logic for Regular to include them. Preserve the opt-in for local speech.

## Verification

- All 139 Node tests passed. Coverage includes 100 repeated crashes, every bone and joint, all body regions, script integrity, skips, mute, retry and local voice selection. A simulated wrist injury across six sessions produced 36 distinct reports and 18 recorded turns.
- The web build, landing audio, banter UI, course sounds, ride sounds and wordless reaction browser tests passed. The landing test measured real decoded audio, matched caption and report, checked PA exclusion and stopped playback on retry.
- The web and offline rebuilds are reproducible. Only the page and game script changed among the 338 web files. Run `sha256sum -c WEB-SHA256.txt` to check them.
- Tests used software-rendered Chromium and emulated phone layouts. Device speech selection used a stub. Real hardware, installed Mac voices and the full historical browser suite remain untested.
