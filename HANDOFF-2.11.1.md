# Fracture Fest 2.11.1 · One public game

[Play on GitHub Pages](https://markjrogers92.github.io/fracture-fest/) · [Development](AGENTS.md) · [Previous release](HANDOFF-2.11.0.md)

This patch keeps the 2.11.0 riders, speech and gameplay. Challenges, Ghost Battle and setup links now share the same address. Copy link works from the offline game too. A shared setup carries its setup code without the sender’s other URL parameters.

Progress is local to the browser and site. Players coming from the previous address can [bring their save over](README.md#move-an-existing-save). The save format is unchanged.

The Pages workflow builds from `main`, checks the manifest, compares the build with the committed web files and runs the unit tests before deployment. Browser tests run separately. To exercise the changed links use `node tools/tests/bad-decisions.js`, `node tools/tests/party.js` and `node tools/tests/setup-library.js`.
