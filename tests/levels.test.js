'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVEL_DEFINITIONS, LevelManager, generatePracticeConfig } = require('../js/levels.js');

test('All 5 campaign levels are mathematically solvable within maxBeads and beadPalette', () => {
  const manager = new LevelManager(LEVEL_DEFINITIONS);
  assert.equal(manager.totalLevels, 5);

  for (let i = 0; i < LEVEL_DEFINITIONS.length; i += 1) {
    const level = manager.loadLevel(i, null);
    assert.ok(level.abacus, `Level ${i + 1} should initialize abacus`);
    for (const col of level.abacus.columns) {
      assert.equal(
        col.isTargetReachable(level.abacus.beadPalette),
        true,
        `Level ${i + 1} column ${col.index} target ${col.targetSum} must be reachable`
      );
      const path = col.findAdditionPath(level.abacus.beadPalette);
      assert.ok(Array.isArray(path) && path.length > 0, `Level ${i + 1} col ${col.index} needs valid path`);
    }
  }
});

test('Practice Mode generates valid addition, subtraction, and mixed puzzles', () => {
  const manager = new LevelManager(LEVEL_DEFINITIONS);

  const addLevel = manager.loadPractice('addition', null, () => 0.5);
  assert.equal(addLevel.isPractice, true);
  assert.ok(addLevel.abacus.columns.every((col) => col.currentSum === 0 && col.isTargetReachable(addLevel.abacus.beadPalette)));

  const subLevel = manager.loadPractice('subtraction', null, () => 0.3);
  assert.equal(subLevel.isPractice, true);
  assert.ok(subLevel.abacus.columns.every((col) => col.isOvershot), 'subtraction columns start overshot');

  const mixedCfg = generatePracticeConfig('mixed', () => 0.6);
  assert.equal(mixedCfg.abacusConfig.targets.length, 4);
  assert.equal(mixedCfg.abacusConfig.hazards.length, 0);
});
