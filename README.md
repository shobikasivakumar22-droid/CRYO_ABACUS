# Cryo Abacus Game (CRYO ABACUS – FROZEN DIMENSION)

> **100% Frontend-Only Browser Game** — Built exclusively with HTML5, CSS3, and Vanilla JavaScript. Runs directly in any modern web browser with **no backend server, no database, and no external runtime dependencies**.

---

## Project Overview

**Cryo Abacus Game** (*CRYO ABACUS – FROZEN DIMENSION*) is an educational puzzle-arcade game combining interactive abacus arithmetic with 2D angled-bumper rebound physics. Players calibrate an ancient crystal frost-valve abacus across five escalating frozen realms—or train freely in an untimed Practice Lab—by banking crystal beads (`+1`, `+2`, `+3`, `+5`) off angled ice bumpers, performing mental addition and subtraction, and dodging timed frost fracture hazards.

---

## Purpose of the Game

- **Build mental arithmetic fluency**: Practice rapid addition, overshoot detection, and subtraction (via bead ejection and undo) under light spatial and time constraints.
- **Reinforce abacus place-value intuition**: Interact directly with a 5-rod Soroban-style Frost-Valve Abacus (`+5` heaven bead + four `+1` earth beads per rod) on the Main Menu and multi-column target-sum abacus puzzles in gameplay.
- **Combine tactile physics with math**: Turn abstract column summation into an engaging bank-shot puzzle where trajectories, angles, and number combinations work together.

---

## Technologies Used

- **HTML5** — Semantic structure, accessible ARIA live regions and modal dialogs, SVG illustrations, and `<canvas>` 16:9 viewport.
- **CSS3** — Responsive 16:9 stage (`aspect-ratio: 16 / 9`, `container-type: size`), frosted-crystal UI panels, `:focus-visible` keyboard indicators, and `prefers-reduced-motion` accessibility support.
- **Vanilla JavaScript (ES6+)** — Modular scripts (`js/config.js`, `js/physics.js`, `js/audio.js`, `js/managers.js`, `js/abacus.js`, `js/levels.js`, `js/renderer.js`, `js/ui.js`, `game.js`), fixed-timestep (`1/120s`) 2D physics, 1-bounce raycast aim preview, BFS arithmetic hint solver, and procedural Web Audio API music & SFX synthesis.
- **Browser Web Storage API (`localStorage`)** — Client-side persistence for unlocked levels, star ratings, completion records, high scores, settings, and achievements (no database required).

---

---

## Gameplay Explanation

1. **Aim & Bank**: Position the launcher along the lower rail and aim toward the angled ice bumpers. Direct upward shots are deflected by the horizontal cryo shield—beads must rebound (`>= minRebounds`) before locking onto an abacus column.
2. **Add & Balance**: Each captured bead adds its value (`+1`, `+2`, `+3`, or `+5`) to the column sum. A 1-bounce trajectory preview helps line up bank shots.
3. **Subtract & Recover**: If a column overshoots its target (or becomes unreachable within the 6-bead rod limit), click any seated bead, press `Z` / `Backspace`, or **Right-Click** to eject beads and subtract back to the exact target.
4. **Navigate Frost Fractures**: Timed fracture hazards cycle through *Inactive* → *Warning* → *Active*. Hitting an active fracture shatters the launched bead, deducts `30` points, and trims `5s` from the ledger countdown.
5. **Clear or Retry**: Matching all column targets simultaneously clears the sector, awards 1–3 Cryo Stars and time bonuses, and unlocks the next realm.

---

## Abacus Instructions

### Main Menu — Interactive 5-Rod Soroban Abacus
- The central Frost-Valve Abacus on the Main Menu features **5 place-value rods** (`10,000`s down to `1`s).
- Each rod has **one gold `+5` heaven bead** (left of the center beam) and **four cyan `+1` earth beads** (right of the center beam).
- Click any bead to slide it toward or away from the center beam and inspect the live `SOROBAN VALUE` readout.

### In-Game — Vertical Column Abacus
- Each vertical rod displays a **`TARGET`** sum at the top, **`SUM`** + delta (`-needed` or `+excess`) below the rod, and the column's live addition expression (e.g. `5+2`).
- Select bead values (`+1`, `+2`, `+3`, `+5`) via the clickable HUD bead palette, keys `1`–`4`, `Q`/`E`, or the mouse wheel.
- Toggle **`HINT` (`H`)** at any time to display a computed addition or subtraction step for the next unbalanced column.

---

## Mathematical Operations Supported

- **Addition**: Combining `+1`, `+2`, `+3`, and `+5` crystal beads on each vertical column to reach target totals (`2` through `21`).
- **Subtraction**: Ejecting individual seated beads (`Click` / `Z` / `Right-Click`) to reduce overshot column sums and recover exact balance; dedicated **Subtraction Practice** pre-fills overshot columns for subtraction drills.
- **Place-Value & Column Summation**: Live 5-digit base-10 place-value calculation on the Main Menu Soroban abacus (`10^4` through `10^0`) and simultaneous multi-column sum tracking in gameplay.
- *(Note: Multiplication and division are not part of Cryo Abacus Game's mechanics.)*

---

## Five-Level Campaign & Practice Lab

### Campaign Levels

1. **Level 1 — Crystal Awakening (`NOVICE`)**
   - *3 columns • Targets `[3, 4, 2]` • Bead values `+1, +2` • `120s` ledger • `1x` rebound*
   - Dawn-lit glacial valley introducing the frost-valve abacus, interactive 3-step tutorial, side angled bumpers, and gradual frost fracture warnings.
2. **Level 2 — Frozen Echoes (`ADEPT`)**
   - *4 columns • Targets `[7, 5, 9, 6]` • Bead values `+1, +2, +5` • `105s` ledger • `2x` rebounds*
   - Misty ice canyon with 5 angled bumpers, a moving horizontal frost fracture, and a 2-rebound requirement.
3. **Level 3 — Crystal Labyrinth (`HARD`)**
   - *5 columns • Targets `[8, 10, 6, 12, 9]` • Bead values `+1, +3, +5` • `95s` ledger • `2x` rebounds*
   - Translucent crystal maze introducing `+3` crystal beads, 7 labyrinth bumpers, and 3 moving frost fractures.
4. **Level 4 — Shattered Kingdom (`EXPERT`)**
   - *5 columns • Targets `[11, 14, 9, 16, 12]` • Bead values `+1, +2, +3, +5` • `90s` ledger • `2x` rebounds*
   - Fractured citadel with 8 angled bumpers and 4 faster counter-oscillating horizontal and vertical fracture zones.
5. **Level 5 — The Eternal Frost (`MASTER`)**
   - *5 columns • Targets `[15, 19, 13, 21, 17]` • Bead values `+1, +2, +3, +5` • `95s` ledger • `3x` rebounds*
   - Colossal glacier sanctum combining 9 angled bumpers, 5 moving/pulsing frost fractures, and a `3x` consecutive rebound requirement.

### Untimed Practice Lab (via Level Select)
- **+ Addition Practice**: Empty 3-column puzzles calibrated for addition combinations without a countdown timer.
- **− Subtraction Practice**: Pre-filled overshot 4-column puzzles for practicing exact subtraction via bead ejection.
- **± Mixed Calibration Lab**: Combines under-target addition columns and overshot subtraction columns with live arithmetic hints enabled.

---

## Keyboard, Mouse & HUD Controls

| Input | Action |
| :--- | :--- |
| **Mouse Move** | Aim trajectory vector and 1-bounce raycast preview |
| **Left Click** | Launch crystal bead (or click a seated bead to eject/subtract it) |
| **Right Click** or **Z / Backspace** | Undo / eject the last placed bead |
| **Mouse Wheel** | Cycle active bead value (`+1`, `+2`, `+3`, `+5`) |
| **HUD Bead Pills** / **1–4** / **Q & E** | Select or cycle active bead value |
| **A / D** or **← / →** | Move launcher carriage left / right |
| **W / S** or **↑ / ↓** | Fine-tune launch aim angle |
| **Space / Enter** | Launch crystal bead |
| **H** / **HINT Button** | Toggle BFS arithmetic hint overlay |
| **P / Esc** | Pause / Resume simulation (or close open modal/screen) |
| **R** | Restart current level or Practice Lab puzzle |

---

## Features

- **100% Frontend-Only Architecture**: Runs locally or statically on GitHub Pages with zero backend or database.
- **Responsive 16:9 Frosted-Crystal UI**: Main Menu, Level Selection with Star Ratings (`★`), Practice Lab launcher, How To Play Field Manual, Achievements, Settings, and accessible Standby screen.
- **Interactive 5-Rod Soroban Abacus**: Clickable heaven (`+5`) and earth (`+1`) beads with smooth interpolation and live 5-digit place-value readout on the Main Menu.
- **Physics & Raycast Engine**: Fixed-timestep (`1/120s`) motion, bumper vertex cooldowns, 1-bounce aim preview, and floating arena feedback popups.
- **Arithmetic Support Tools**: Column expression breakdowns, reachability detection, `Z`/Right-Click undo history, and a BFS hint solver.
- **Procedural Web Audio Engine**: Original ambient frozen synth scale + 12 distinct SFX methods with independent Music, SFX, and Master Audio controls.
- **Accessibility & Persistence**: Keyboard focus rings, modal focus trapping, `aria-live` state announcements, high-contrast panel toggle, `prefers-reduced-motion` support, and `localStorage` persistence for 12 achievements and best scores/stars.

---

## Project Folder Structure

```text
Cryo-Abacus-Game/
├── index.html                  # Semantic 16:9 viewport, menus, Practice Lab, and HUD controls
├── style.css                   # Frosted-crystal theme, responsive container queries, accessibility styles
├── game.js                     # CryoAbacusGame orchestrator, main menu Soroban abacus, bootstrap
├── README.md                   # Project documentation
├── js/
│   ├── config.js               # Core constants, state enums, bead color palette
│   ├── physics.js              # Collision detection, 2D integration, segment reflection, GameObject
│   ├── audio.js                # Procedural Web Audio API music/SFX synthesizer & AssetManager
│   ├── managers.js             # ScoreManager, ProgressManager, TimerManager, GameStateManager, InputManager
│   ├── abacus.js               # AbacusBead, AbacusColumn, AbacusBumper, FrostFractureHazard, AbacusMechanism
│   ├── levels.js               # BaseLevel, 5 campaign LEVEL_DEFINITIONS, Practice Lab generator, LevelManager
│   ├── renderer.js             # Pure Canvas 2D renderer with trajectory preview & floating feedback
│   └── ui.js                   # MenuUIController, Practice Lab UI, score breakdown, modal focus trapping
├── tests/
│   ├── index.html              # Browser-runnable verification test suite
│   ├── physics.test.js         # Collision & physics unit tests
│   ├── abacus-column.test.js   # Column arithmetic & reachability unit tests
│   ├── abacus-mechanism.test.js# Launcher, shield, undo, hint, and hazard unit tests
│   ├── managers.test.js        # Score, progress, timer, and state machine tests
│   ├── levels.test.js          # Solvability tests for all 5 levels + Practice Lab
│   └── audio.test.js           # CryoAudio & AssetManager unit tests
└── assets/
    └── images/                 # Frozen Dimension menu & 5 level backdrop artwork (.jpg)
```

---

## How to Run Locally

This is a **frontend-only browser game** — no backend server, database, or build step is required.

1. **Clone the repository**:
   ```bash
   git clone https://github.com/tharani1611/Cryo-Abacus-Game.git
   cd Cryo-Abacus-Game
   ```
2. **Play in your browser** (choose either option):
   - Open `index.html` directly in any modern browser (`file://`).
   - Or serve locally over static HTTP:
     ```bash
     python -m http.server 8000
     ```
     Then open `http://localhost:8000`.
3. **Run the automated test suite**:
   - In a browser: open `tests/index.html` directly (or via `http://localhost:8000/tests/index.html`).
   - With Node.js (v18+):
     ```bash
     node --test tests/*.test.js
     ```

---

## Screenshots & Environment Artwork

- **Main Menu (`FROZEN DIMENSION`)**: `assets/images/frozen_dimension_bg.jpg`
- **Level 1 — Crystal Awakening**: `assets/images/level_01_crystal_awakening.jpg`
- **Level 2 — Frozen Echoes**: `assets/images/level_02_frozen_echoes.jpg`
- **Level 3 — Crystal Labyrinth**: `assets/images/level_03_crystal_labyrinth.jpg`
- **Level 4 — Shattered Kingdom**: `assets/images/level_04_shattered_kingdom.jpg`
- **Level 5 — The Eternal Frost**: `assets/images/level_05_eternal_frost.jpg`

---

## Future Improvements

- **Touch / Mobile On-Screen Rail**: Add dedicated left/right carriage drag controls and touch-friendly aim sliders for mobile tablets.
- **Custom Puzzle Editor**: Allow players to author, export, and share custom abacus column targets and bumper layouts via JSON/URL hash (frontend-only).
- **Daily Seeded Calibration Challenge**: Deterministic seeded daily Practice Lab layouts using client-side PRNG.
- **Timed Carry/Place-Value Drills**: Optional Soroban carry-over mode connecting adjacent columns in base-10 arithmetic.
