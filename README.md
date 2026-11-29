# card-wizard
Card Wizard — a free, browser-based fantasy poker roguelike.

## Build

Run `node build.mjs` to build the hosted game. Serve the `dist` directory, which
contains `index.html`, the game bundles, the assets, and the offline app files.
Use HTTPS or localhost for installation and offline play. Open the hosted game
online once to prepare its offline cache, then use your browser's install or
Add to Home Screen option. New versions are applied after existing game tabs or
windows are closed.

Run `node build.mjs --standalone --embed-music` to create `dist/standalone.html`,
a downloadable file you can open directly in a browser. Omit `--embed-music` to
keep the recorded soundtrack in the adjacent `music` directory.

Use `node build.mjs --web path/to/index.html` to build the hosted game in a
different directory. `node build.mjs path/to/game.html` creates a standalone
edition at the specified path.
