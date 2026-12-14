((root) => {
  'use strict';

  const physicsMod =
    (root.CryoModules && root.CryoModules.Physics) ||
    (typeof require === 'function' ? require('./physics.js') : null);
  const abacusMod =
    (root.CryoModules && root.CryoModules.Abacus) ||
    (typeof require === 'function' ? require('./abacus.js') : null);
  const { Collision } = physicsMod;
  const { AbacusMechanism } = abacusMod;

  /**
   * Base blueprint for five-level puzzle implementations.
   */
  class BaseLevel {
    constructor(definition) {
      this.id = definition.id;
      this.code = definition.code;
      this.name = definition.name;
      this.difficulty = definition.difficulty;
      this.description = definition.description;
      this.previewImage = definition.previewImage;
      this.bgKey = definition.bgKey;
      this.timeLimit = definition.timeLimit;
      this.targetScore = definition.targetScore;
      this.abacusConfig = definition.abacusConfig;
      this.isPractice = Boolean(definition.isPractice);
      this.abacus = null;
      this.elapsed = 0;
      this.entities = [];
      this.collisionCount = 0;
      this.context = null;
      this.tutorial = null;
    }

    init(context) {
      this.elapsed = 0;
      this.collisionCount = 0;
      this.entities = [];
      this.context = context;
      this.abacus = new AbacusMechanism(this.abacusConfig || {});
      this.tutorial = this.id === 1 && !this.isPractice
        ? {
            step: 0,
            completed: false,
            cycledBead: false,
            hadRebound: false,
            steps: [
              'STEP 1/3: Aim at a glowing side angled bumper & Click (or Space) to bank a bead!',
              'STEP 2/3: Press [Q/E] or click +1/+2 beads to switch values and match each column TARGET!',
              'STEP 3/3: Watch amber Frost Fracture warnings. Click any seated bead (or [Z]) to eject. Balance all 3!'
            ]
          }
        : null;
    }

    _updateTutorialProgress() {
      if (!this.tutorial || this.tutorial.completed || !this.abacus) {
        return;
      }
      if (this.tutorial.step === 0) {
        const rebounding = this.abacus.launchedBeads.some((b) => b.bumperRebounds >= 1);
        const totalBeads = this.abacus.columns.reduce((s, c) => s + c.beads.length, 0);
        if (rebounding || totalBeads > 1) {
          this.tutorial.hadRebound = true;
          this.tutorial.step = 1;
        }
      } else if (this.tutorial.step === 1) {
        const matchedAny = this.abacus.columns.some((c) => c.isMatched);
        if (matchedAny || this.tutorial.cycledBead) {
          this.tutorial.step = 2;
        }
      }
      if (this.abacus.isSolved()) {
        this.tutorial.completed = true;
      }
    }

    spawnEntity(entity) {
      this.entities.push(entity);
      return entity;
    }

    removeInactiveEntities() {
      this.entities = this.entities.filter((entity) => entity.active);
    }

    update(dt, context) {
      this.elapsed += dt;

      if (this.abacus) {
        this.abacus.update(dt, context);
        this._updateTutorialProgress();
      }

      for (const entity of this.entities) {
        entity.update(dt, context);
      }

      const pairs = Collision.findCollisions(this.entities);
      this.collisionCount = pairs.length;
      for (const [a, b] of pairs) {
        a.onCollision(b);
        b.onCollision(a);
      }

      this.removeInactiveEntities();
    }

    cleanup() {
      for (const entity of this.entities) {
        entity.destroy();
      }
      this.entities = [];
      this.abacus = null;
      this.context = null;
    }
  }

  /**
   * Registry of the five planned game levels with distinct abacus configurations.
   */
  const LEVEL_DEFINITIONS = Object.freeze([
    {
      id: 1,
      code: 'LEVEL 01',
      name: 'Crystal Awakening',
      difficulty: 'NOVICE',
      difficultyClass: 'diff-novice',
      description: 'Dawn-lit glacial valley where ancient crystal spires first stir.',
      previewFile: 'level_01_crystal_awakening.jpg',
      previewImage: 'assets/images/level_01_crystal_awakening.jpg',
      bgKey: 'levelBg1',
      timeLimit: 120,
      targetScore: 500,
      abacusConfig: {
        targets: [3, 4, 2],
        beadPalette: [1, 2],
        initialBeads: [{ column: 1, value: 1 }],
        bumpers: [
          { x1: 192, y1: 318, x2: 244, y2: 248 },
          { x1: 1088, y1: 318, x2: 1036, y2: 248 }
        ],
        hazards: [
          {
            x: 585,
            y: 472,
            width: 110,
            height: 24,
            motion: 'fixed',
            inactiveDuration: 7.0,
            warningDuration: 2.2,
            activeDuration: 1.8,
            initialDelay: 0
          }
        ]
      },
      create: (def) => new BaseLevel(def)
    },
    {
      id: 2,
      code: 'LEVEL 02',
      name: 'Frozen Echoes',
      difficulty: 'ADEPT',
      difficultyClass: 'diff-adept',
      description: 'Misty ice canyon echoing with cascading waterfalls and rune bridges.',
      previewFile: 'level_02_frozen_echoes.jpg',
      previewImage: 'assets/images/level_02_frozen_echoes.jpg',
      bgKey: 'levelBg2',
      timeLimit: 105,
      targetScore: 1000,
      abacusConfig: {
        targets: [7, 5, 9, 6],
        beadPalette: [1, 2, 5],
        minRebounds: 2,
        initialBeads: [
          { column: 0, value: 2 },
          { column: 2, value: 1 },
          { column: 3, value: 1 }
        ],
        bumpers: [
          { x1: 192, y1: 328, x2: 244, y2: 256 },
          { x1: 1088, y1: 328, x2: 1036, y2: 256 },
          { x1: 240, y1: 486, x2: 310, y2: 432 },
          { x1: 600, y1: 454, x2: 680, y2: 454 },
          { x1: 1040, y1: 486, x2: 970, y2: 432 }
        ],
        hazards: [
          {
            x: 580,
            y: 498,
            width: 120,
            height: 24,
            motion: 'horizontal',
            moveRange: 150,
            moveSpeed: 1.25,
            inactiveDuration: 3.0,
            warningDuration: 1.5,
            activeDuration: 2.2,
            initialDelay: 0.4
          },
          {
            x: 590,
            y: 418,
            width: 100,
            height: 22,
            motion: 'fixed',
            inactiveDuration: 3.6,
            warningDuration: 1.5,
            activeDuration: 2.0,
            initialDelay: 2.8
          }
        ]
      },
      create: (def) => new BaseLevel(def)
    },
    {
      id: 3,
      code: 'LEVEL 03',
      name: 'Crystal Labyrinth',
      difficulty: 'HARD',
      difficultyClass: 'diff-hard',
      description: 'Translucent ice-crystal maze etched with glowing rune pathways.',
      previewFile: 'level_03_crystal_labyrinth.jpg',
      previewImage: 'assets/images/level_03_crystal_labyrinth.jpg',
      bgKey: 'levelBg3',
      timeLimit: 95,
      targetScore: 1500,
      abacusConfig: {
        targets: [8, 10, 6, 12, 9],
        beadPalette: [1, 3, 5],
        minRebounds: 2,
        initialBeads: [
          { column: 0, value: 3 },
          { column: 2, value: 1 },
          { column: 4, value: 3 }
        ],
        bumpers: [
          { x1: 192, y1: 328, x2: 244, y2: 254 },
          { x1: 1088, y1: 328, x2: 1036, y2: 254 },
          { x1: 230, y1: 492, x2: 300, y2: 438 },
          { x1: 420, y1: 468, x2: 478, y2: 426 },
          { x1: 600, y1: 454, x2: 680, y2: 454 },
          { x1: 860, y1: 468, x2: 802, y2: 426 },
          { x1: 1050, y1: 492, x2: 980, y2: 438 }
        ],
        hazards: [
          {
            x: 580,
            y: 424,
            width: 116,
            height: 22,
            motion: 'horizontal',
            moveRange: 175,
            moveSpeed: 1.4,
            phaseOffset: 0,
            inactiveDuration: 2.8,
            warningDuration: 1.4,
            activeDuration: 2.3,
            initialDelay: 0.3
          },
          {
            x: 580,
            y: 500,
            width: 116,
            height: 22,
            motion: 'horizontal',
            moveRange: 175,
            moveSpeed: 1.4,
            phaseOffset: Math.PI,
            inactiveDuration: 2.8,
            warningDuration: 1.4,
            activeDuration: 2.3,
            initialDelay: 2.2
          },
          {
            x: 345,
            y: 458,
            width: 68,
            height: 22,
            motion: 'vertical',
            moveRange: 24,
            moveSpeed: 1.6,
            inactiveDuration: 3.2,
            warningDuration: 1.4,
            activeDuration: 2.0,
            initialDelay: 1.1
          }
        ]
      },
      create: (def) => new BaseLevel(def)
    },
    {
      id: 4,
      code: 'LEVEL 04',
      name: 'Shattered Kingdom',
      difficulty: 'EXPERT',
      difficultyClass: 'diff-expert',
      description: 'Fractured frozen citadel suspended above a roaring glacial abyss.',
      previewFile: 'level_04_shattered_kingdom.jpg',
      previewImage: 'assets/images/level_04_shattered_kingdom.jpg',
      bgKey: 'levelBg4',
      timeLimit: 90,
      targetScore: 2200,
      abacusConfig: {
        targets: [11, 14, 9, 16, 12],
        beadPalette: [1, 2, 3, 5],
        minRebounds: 2,
        initialBeads: [
          { column: 0, value: 5 },
          { column: 2, value: 3 },
          { column: 4, value: 2 }
        ],
        bumpers: [
          { x1: 192, y1: 326, x2: 244, y2: 250 },
          { x1: 1088, y1: 326, x2: 1036, y2: 250 },
          { x1: 230, y1: 495, x2: 305, y2: 438 },
          { x1: 440, y1: 472, x2: 505, y2: 428 },
          { x1: 598, y1: 454, x2: 640, y2: 424 },
          { x1: 682, y1: 454, x2: 640, y2: 424 },
          { x1: 840, y1: 472, x2: 775, y2: 428 },
          { x1: 1050, y1: 495, x2: 975, y2: 438 }
        ],
        hazards: [
          {
            x: 580,
            y: 436,
            width: 120,
            height: 22,
            motion: 'horizontal',
            moveRange: 195,
            moveSpeed: 1.85,
            phaseOffset: 0,
            inactiveDuration: 2.4,
            warningDuration: 1.25,
            activeDuration: 2.3,
            initialDelay: 0
          },
          {
            x: 580,
            y: 506,
            width: 120,
            height: 22,
            motion: 'horizontal',
            moveRange: 195,
            moveSpeed: 1.85,
            phaseOffset: Math.PI,
            inactiveDuration: 2.4,
            warningDuration: 1.25,
            activeDuration: 2.3,
            initialDelay: 2.0
          },
          {
            x: 342,
            y: 458,
            width: 70,
            height: 22,
            motion: 'vertical',
            moveRange: 30,
            moveSpeed: 2.0,
            inactiveDuration: 2.6,
            warningDuration: 1.25,
            activeDuration: 2.1,
            initialDelay: 1.0
          },
          {
            x: 868,
            y: 458,
            width: 70,
            height: 22,
            motion: 'vertical',
            moveRange: 30,
            moveSpeed: 2.0,
            phaseOffset: Math.PI,
            inactiveDuration: 2.6,
            warningDuration: 1.25,
            activeDuration: 2.1,
            initialDelay: 2.8
          }
        ]
      },
      create: (def) => new BaseLevel(def)
    },
    {
      id: 5,
      code: 'LEVEL 05',
      name: 'The Eternal Frost',
      difficulty: 'MASTER',
      difficultyClass: 'diff-master',
      description: 'Colossal glacier sanctum housing the primordial frost-valve core.',
      previewFile: 'level_05_eternal_frost.jpg',
      previewImage: 'assets/images/level_05_eternal_frost.jpg',
      bgKey: 'levelBg5',
      timeLimit: 95,
      targetScore: 3000,
      abacusConfig: {
        targets: [15, 19, 13, 21, 17],
        beadPalette: [1, 2, 3, 5],
        minRebounds: 3,
        initialBeads: [
          { column: 0, value: 5 },
          { column: 2, value: 3 },
          { column: 4, value: 5 }
        ],
        bumpers: [
          { x1: 192, y1: 326, x2: 244, y2: 250 },
          { x1: 1088, y1: 326, x2: 1036, y2: 250 },
          { x1: 194, y1: 196, x2: 228, y2: 152 },
          { x1: 1086, y1: 196, x2: 1052, y2: 152 },
          { x1: 220, y1: 495, x2: 295, y2: 438 },
          { x1: 420, y1: 472, x2: 480, y2: 432 },
          { x1: 605, y1: 462, x2: 675, y2: 462 },
          { x1: 860, y1: 472, x2: 800, y2: 432 },
          { x1: 1060, y1: 495, x2: 985, y2: 438 }
        ],
        hazards: [
          {
            x: 580,
            y: 436,
            width: 116,
            height: 22,
            motion: 'horizontal',
            moveRange: 210,
            moveSpeed: 1.95,
            phaseOffset: 0,
            inactiveDuration: 2.2,
            warningDuration: 1.2,
            activeDuration: 2.3,
            initialDelay: 0
          },
          {
            x: 580,
            y: 506,
            width: 116,
            height: 22,
            motion: 'horizontal',
            moveRange: 210,
            moveSpeed: 1.95,
            phaseOffset: Math.PI,
            inactiveDuration: 2.2,
            warningDuration: 1.2,
            activeDuration: 2.3,
            initialDelay: 1.8
          },
          {
            x: 342,
            y: 455,
            width: 72,
            height: 22,
            motion: 'vertical',
            moveRange: 30,
            moveSpeed: 2.1,
            inactiveDuration: 2.4,
            warningDuration: 1.2,
            activeDuration: 2.1,
            initialDelay: 0.9
          },
          {
            x: 866,
            y: 455,
            width: 72,
            height: 22,
            motion: 'vertical',
            moveRange: 30,
            moveSpeed: 2.1,
            phaseOffset: Math.PI,
            inactiveDuration: 2.4,
            warningDuration: 1.2,
            activeDuration: 2.1,
            initialDelay: 2.6
          },
          {
            x: 590,
            y: 472,
            width: 100,
            height: 20,
            motion: 'fixed',
            inactiveDuration: 3.0,
            warningDuration: 1.2,
            activeDuration: 1.8,
            initialDelay: 1.4
          }
        ]
      },
      create: (def) => new BaseLevel(def)
    }
  ]);

  /**
   * Generates a mathematically valid Practice Lab configuration for addition,
   * subtraction (pre-filled overshoot recovery), or mixed abacus calibration.
   */
  function generatePracticeConfig(focusMode = 'mixed', rng = Math.random) {
    const mode = ['addition', 'subtraction', 'mixed'].includes(focusMode) ? focusMode : 'mixed';
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const beadPalette = [1, 2, 3, 5];
    const colCount = mode === 'addition' ? 3 : 4;
    const targets = [];
    const initialBeads = [];

    for (let c = 0; c < colCount; c += 1) {
      const targetTerms = [pick([2, 3, 5]), pick([1, 2, 3, 5])];
      if (rng() > 0.45) {
        targetTerms.push(pick([1, 2, 3]));
      }
      const target = targetTerms.reduce((s, v) => s + v, 0);
      targets.push(target);

      const isSubCol = mode === 'subtraction' || (mode === 'mixed' && c % 2 === 1);
      if (isSubCol) {
        for (const val of targetTerms) {
          initialBeads.push({ column: c, value: val });
        }
        const extraCount = rng() > 0.5 ? 2 : 1;
        for (let e = 0; e < extraCount; e += 1) {
          initialBeads.push({ column: c, value: pick([1, 2, 3, 5]) });
        }
      } else if (mode === 'mixed' && rng() > 0.5) {
        initialBeads.push({ column: c, value: targetTerms[0] });
      }
    }

    const modeLabels = {
      addition: 'ADDITION PRACTICE',
      subtraction: 'SUBTRACTION PRACTICE',
      mixed: 'MIXED CALIBRATION LAB'
    };

    return {
      id: 0,
      code: 'PRACTICE',
      name: modeLabels[mode],
      difficulty: 'PRACTICE',
      difficultyClass: 'diff-adept',
      description: 'Untimed Cryo Abacus training lab for mastering addition, subtraction, and bank shots.',
      previewFile: 'level_01_crystal_awakening.jpg',
      previewImage: 'assets/images/level_01_crystal_awakening.jpg',
      bgKey: 'levelBg1',
      timeLimit: 0,
      targetScore: 250,
      isPractice: true,
      practiceFocus: mode,
      abacusConfig: {
        targets,
        beadPalette,
        minRebounds: mode === 'subtraction' ? 1 : 1,
        initialBeads,
        bumpers: [
          { x1: 192, y1: 318, x2: 244, y2: 248 },
          { x1: 1088, y1: 318, x2: 1036, y2: 248 },
          { x1: 240, y1: 486, x2: 310, y2: 432 },
          { x1: 1040, y1: 486, x2: 970, y2: 432 }
        ],
        hazards: []
      }
    };
  }

  /**
   * Coordinates level loading, progression, and restarts across 5 levels + Practice Lab.
   */
  class LevelManager {
    constructor(definitions) {
      this.definitions = definitions;
      this.currentIndex = 0;
      this.currentLevel = null;
      this.practiceMode = false;
      this.practiceFocus = 'mixed';
    }

    get totalLevels() {
      return this.definitions.length;
    }

    hasNextLevel() {
      return !this.practiceMode && this.currentIndex + 1 < this.definitions.length;
    }

    loadLevel(index, context) {
      if (index < 0 || index >= this.definitions.length) {
        return null;
      }
      if (this.currentLevel) {
        this.currentLevel.cleanup();
      }
      this.practiceMode = false;
      this.currentIndex = index;
      const def = this.definitions[index];
      this.currentLevel = def.create(def);
      this.currentLevel.init(context);
      return this.currentLevel;
    }

    loadPractice(focusMode = 'mixed', context = null, rng = Math.random) {
      if (this.currentLevel) {
        this.currentLevel.cleanup();
      }
      this.practiceMode = true;
      this.practiceFocus = focusMode;
      const def = generatePracticeConfig(focusMode, rng);
      this.currentLevel = new BaseLevel(def);
      this.currentLevel.practiceFocus = def.practiceFocus;
      this.currentLevel.init(context);
      return this.currentLevel;
    }

    nextLevel(context) {
      if (!this.hasNextLevel()) {
        return null;
      }
      return this.loadLevel(this.currentIndex + 1, context);
    }

    restartLevel(context) {
      if (this.practiceMode) {
        return this.loadPractice(this.practiceFocus, context);
      }
      return this.loadLevel(this.currentIndex, context);
    }

    update(dt, context) {
      if (this.currentLevel) {
        this.currentLevel.update(dt, context);
      }
    }
  }

  const exported = Object.freeze({
    BaseLevel,
    LEVEL_DEFINITIONS,
    LevelManager,
    generatePracticeConfig
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Levels = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
