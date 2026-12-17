# Fracture Fest 2.9.3 · Faster first load

[Play Fracture Fest](https://fracture-fest.markjrogers92.chatgpt.site) · [Previous release](HANDOFF-2.9.2.md)

## For players

- The web version reaches the title screen sooner on phone connections: about 11% faster on 10 Mbps and 16% faster on 4 Mbps.
- Rider portraits load as small images when you open the rider lineup, so the first download is smaller.

## Implementation

- `tools/build.mjs` preloads the selected rider's texture (`models/rider-0.jpg`) beside `models/rider.json`. GLTFLoader only requested it after `game.js` had run, and the splash waits for the rider before showing the title. The preload is `as="fetch" crossorigin`, matching GLTFLoader's ImageBitmapLoader request, so the browser reuses it (checked: one request per file).
- The web build serves the nine rider portraits as `dist/portraits/<id>.webp` instead of base64 data URIs inside `game.js` (2.7 MB → 2.4 MB raw, about 150 KB less compressed). The build swaps each data URI for its file path and stops if one is missing. The offline `index.html` still embeds them.
- Lineup cards in `src/59r2-roster.js` use `loading="lazy"`, so only the title's rider button fetches a portrait at startup.
- Considered and left out: separate binary geometry files for models (10–15% smaller, but a new file type for the host), lower fetch priority for the rider preloads (no measurable change), and per-frame CPU changes to the crowd and rider sync (under 0.1 ms per frame).

## Verification

- **First load (web build, gzip, Apple M2 GPU, 3 runs each, time to title):**
  - 10 Mbps / 80 ms: `~3.99 s` → `~3.56 s`.
  - 4 Mbps / 150 ms: `~8.16 s` → `~6.89 s`.
  - Bytes before title: `3,435 KB` → `2,762–3,040 KB`.
- **Portraits:** in the web build only the selected rider's portrait loads at the title; opening the lineup loads all nine, each displayed, with no page errors.
- **Build & suite:** `npm run build`, `shasum -a 256 -c WEB-SHA256.txt`, 222/222 unit tests (`tools/tests/*.test.mjs`), and browser tests `rider-picker`, `tripo-riders`, `all-modes` and `bad-decisions`, run one at a time. The full `tools/run-tests.sh` was not completed: on a Mac with software rendering, four parallel pages hit load timeouts (`all-modes`, `bad-decisions`), and both pass when run alone.
