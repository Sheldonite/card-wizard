# card-wizard
Card Wizard — a free, browser-based fantasy poker roguelike.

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
