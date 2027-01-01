# csTimer on Windows

From the repository root in PowerShell, run these commands with Node.js 24.2 or newer.

```powershell
node scripts/build.mjs
node scripts/serve.mjs
```

Open [the English local build](http://localhost:8080/cstimer1/?lang=en-us). Press Ctrl+C in PowerShell to stop the server. Rebuild and reload after changing the source. When updating a build with an active service worker, another reload may be needed.

## Training and solve review

- Choose **Square-1**, **3×3×3** or **FTO** in the scramble menu, then a training set. Click the case count to filter and search for cases. Click **Solution** to reveal the algorithm. Enable **Tools → draw scramble** to see the position. See [training sets and setup rules](mod1.md).
- Open **Options → Color scheme → Square-1** to choose distinct top and bottom colors.
- Click a time in the session list and choose **Reconstruction** for the original scramble, moves, replay controls, pause timings and recognized stages.
- Choose **Tools → Reconstruction → Summary and stages** for the current session’s recording count, average moves and average TPS.

## Data and verification

Local and hosted timers store data separately in the browser. Use csTimer’s file export and import to transfer sessions. Make a backup before importing.

Run the browser checks in an isolated Edge profile with the following commands.

```powershell
npm.cmd install --prefix "$env:TEMP\cscheck" --no-save --ignore-scripts playwright-core@1.66.1
$env:NODE_PATH = "$env:TEMP\cscheck\node_modules"
node scripts/check.mjs
node scripts/check-recons.mjs
```

The static build in `dist/local` uses the language packs in `src/lang` and relative asset paths. The PHP storage services are unavailable in the static build. `kernel.js` manages application settings and signals, `stats/stats.js` associates solves with their scrambles, and `lib/storage.js` and `export.js` handle browser storage and file transfer. The Pages workflow builds the static site on a push to `master`. The PHP and Closure build remains available through `make local-php`.
