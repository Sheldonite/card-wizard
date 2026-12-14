# card-wizard
Card Wizard — a free, browser-based fantasy poker roguelike.

## Playing and testing

Learn a scoring combination in **How to play → Play guided deal**. Open the
**Journal** in the parlor for discoveries, cosmetics and the Weekly trial.
Campaign, Daily, Grimoire Daily and Weekly saves are separate for each profile.
Optional playtest notes stay in the current browser and start switched off.

See the [release review](design/release-review.md) for feature checks, playtest
ideas and the [original game comparison](design/retention-audit.md).

Run `node --test --test-concurrency=4 tests/*.test.js` for the test suite.
Browser checks automatically look for Chrome, Chromium or Edge. Set
`CHROME_BIN` to a Chromium executable if it lives elsewhere.

## Build

Run `node build.mjs` to build the hosted game. Serve the `dist` directory, which
contains `index.html`, the game bundles, the assets, and the offline app files.
Use HTTPS or localhost for installation and offline play. Open the hosted game
online once to prepare its offline cache, then use your browser's install or
Add to Home Screen option. The game checks for updates on launch, on returning
to the app, and when the connection returns. Once a release is ready offline,
the lobby refreshes automatically. An active game keeps running until you reopen it.

GitHub Pages uses the **GitHub Actions** publishing source. Pushing to `main`
builds the hosted game in a clean directory and publishes it at
[sheldonite.github.io/card-wizard/](https://sheldonite.github.io/card-wizard/).
There is no need to commit generated bundles.

Run `node build.mjs --standalone --embed-music` to create `dist/standalone.html`,
a downloadable file you can open directly in a browser. Omit `--embed-music` to
keep the recorded soundtrack in the adjacent `music` directory.

Use `node build.mjs --web path/to/index.html` to build the hosted game in a
different directory. `node build.mjs path/to/game.html` creates a standalone
edition at the specified path.
