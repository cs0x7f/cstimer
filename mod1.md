# Algorithm training in csTimer

Choose the puzzle in the first scramble menu, then a training set in the second. The case count opens the standard case filter. Use **Tools → Draw scramble** to see the position and **Solution** to reveal the algorithm. The previous and next controls keep the case and solution together, even when two cards share a setup.

| Menu | Training sets | Cards |
| --- | --- | ---: |
| Square-1 | CS (169), EO (7), CO (7), EP (49), CP (8), OBL (185), PBL (967) | 1,392 |
| 3×3×3 | F2L (41), OLL (57), PLL (21), ZBLL (472), ZBLS (302) | 893 |
| FTO | L2C (19), LBT (95), 1-Look L3T (179), 2-Look L3T (44), 3-Look L3T (17) | 354 |

## Data and case selection

The [importer](scripts/import-training.mjs) reads 17 training sets from Alg Trainer. It pins Square-1 PBL to commit `05223a1588ba28b1badf8a48e3a43ca42688b87e` and the other 16 sets to `63288ade10515dcd3e2fbcf54ee3c8994e240de3`. To regenerate the [catalog](src/js/scramble/training_cases.js), run `node scripts/import-training.mjs <checkout>` with a local checkout containing the pinned source files. The static site needs only the generated catalog.

Use **Search by case name** in the case filter to find cards across all groups. Checking a result updates the same selection used by the grouped view. The FTO menu lists 1-Look, 2-Look and 3-Look L3T. A saved selection for legacy L3T opens 1-Look L3T.

- Square-1 uses the original `base_setup` and `solution`. CS comes from `data/algorithms.json`. Five pairs of CS cards share setups and solutions in the source. Their IDs and labels are preserved.
- F2L, OLL and PLL derive the setup by reversing the solution and inverting each move. For F2L, choose FR, FL, BL or BR. The trainer rotates the algorithm into that slot before inversion.
- ZBLL, ZBLS and FTO use the supplied `setup` and `solution`. The standard filter exposes the source groups. For 2-Look L3T, PF leads to TCP. For 3-Look L3T, PF leads to TL and TL leads to LT. The panel names the next stage. Each drill times a single stage.

## AUF and diagrams

[training.js](src/js/scramble/training.js) saves AUF separately for each set and retains the original OBL preference. Toggle AUF to regenerate the same case. With AUF off, the trainer uses the base setup for the selected slot. With AUF on, it adds a legal alignment to the setup and prepends its inverse to the solution. The original alignment is also a possible choice.

| Set | Alignments |
| --- | --- |
| Square-1 CS | Independent turns to piece boundaries where both ends of each cut are clear |
| Square-1 CO, EO, OBL, PBL | Independent quarter turns on each layer |
| Square-1 CP, EP | Equal quarter turns on both layers to preserve relative side colors |
| 3×3 | Zero to three U quarter turns |
| FTO | No turn, U or U' (120° increments) |

For Square-1, adjacent layer turns merge into one pair. For example, an extra `(3,-3)` changes a final setup turn of `(-1,0)` to `(2,-3)`. A first solution turn of `(1,0)` becomes `(-2,3)`.

[tools.js](src/js/tools/tools.js) maps training types to the existing [scramble renderer](src/js/tools/image.js). The tool receives the actual scramble, including AUF. Filter previews use the base setup. **Settings → Color scheme → Square-1** controls the top and bottom colors across all Square-1 modes. The defaults are black and white, with gray outlines between pieces. Choose two different colors from black, yellow and white. The color of the opposite face is disabled. Older palettes keep their four side colors and use valid, distinct top and bottom colors. No external diagrams or rendering code are required.

## Storage, builds and checks

The timer records each solve and its scramble in the active session using the existing storage format. Local and hosted sites have separate browser storage. Use a csTimer file export to transfer results between them.

Run `node scripts/build.mjs` and `node scripts/serve.mjs` with Node.js 24.2 or later. Open [the local timer](http://localhost:8080/cstimer1/). The static files in `dist/local` run on GitHub Pages without Python or PHP.

Run `node scripts/check.mjs` with playwright-core 1.66.1 and Edge on Windows or Chrome on Linux. An optional URL argument targets a deployed site. The [model checks](scripts/verify-training.mjs) cover 2,639 cards, including all 967 PBL cases across 16 alignments each. They check legal cuts, stage goals and rendering. ZBLS must finish F2L and orient the edges. Partial FTO results must match a setup in the next group up to a U turn. The [browser checks](scripts/check.mjs) exercise menus, the image tool, search and subgroup filtering, slot and AUF persistence, solve recording and session import.
