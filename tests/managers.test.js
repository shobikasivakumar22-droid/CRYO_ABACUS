'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ScoreManager,
  ProgressManager,
  TimerManager,
  GameStateManager
} = require('../js/managers.js');
const { GAME_STATES } = require('../js/config.js');

test('ScoreManager tracks combo multiplier, unmultiplied penalties, and star rating', () => {
  const sm = new ScoreManager();
  sm.add(100);
  assert.equal(sm.score, 100);
  assert.equal(sm.highScore, 100);

  sm.registerBalancedColumn();
  assert.equal(sm.multiplier, 1);
  sm.registerBalancedColumn();
  assert.equal(sm.multiplier, 1.5);

  sm.add(100);
  assert.equal(sm.score, 250);

  sm.addPenalty(30);
  assert.equal(sm.score, 220, 'penalty should not be multiplied');

  assert.equal(sm.computeStarRating({ timeRemaining: 60, timeLimit: 100, ejectCount: 0, hazardHits: 0 }), 3);
  assert.equal(sm.computeStarRating({ timeRemaining: 25, timeLimit: 100, ejectCount: 2, hazardHits: 1 }), 2);
  assert.equal(sm.computeStarRating({ timeRemaining: 5, timeLimit: 100, ejectCount: 3, hazardHits: 2 }), 1);

  sm.resetAll();
  assert.equal(sm.score, 0);
  assert.equal(sm.highScore, 0);
});

test('TimerManager handles countdown expiration, stopwatch mode, and penalties', () => {
  const tm = new TimerManager();
  tm.start(10, 'countdown');
  tm.update(4);
  assert.equal(tm.remaining, 6);
  assert.equal(tm.getFormatted(), '00:06');

  tm.applyPenalty(4);
  assert.equal(tm.remaining, 2);
  tm.update(2.5);
  assert.equal(tm.expired, true);
  assert.equal(tm.running, false);

  tm.start(0, 'stopwatch');
  tm.update(65);
  assert.equal(tm.expired, false);
  assert.equal(tm.getFormatted(), '01:05');
});

test('GameStateManager enforces valid transitions and notifies listeners', () => {
  const gsm = new GameStateManager(GAME_STATES.BOOT);
  const events = [];
  gsm.onChange((next, prev) => events.push(`${prev}->${next}`));

  assert.equal(gsm.setState(GAME_STATES.PLAYING), false, 'cannot jump BOOT -> PLAYING');
  assert.equal(gsm.setState(GAME_STATES.MENU), true);
  assert.equal(gsm.setState(GAME_STATES.LEVEL_SELECT), true);
  assert.equal(gsm.setState(GAME_STATES.PLAYING), true);
  assert.equal(gsm.setState(GAME_STATES.PAUSED), true);
  assert.equal(gsm.setState(GAME_STATES.PLAYING), true);
  assert.deepEqual(events, [
    'BOOT->MENU',
    'MENU->LEVEL_SELECT',
    'LEVEL_SELECT->PLAYING',
    'PLAYING->PAUSED',
    'PAUSED->PLAYING'
  ]);
});

test('ProgressManager unlocks sequential levels, computes stars, and persists cleanly', () => {
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v)
    }
  };
  try {
    const pm = new ProgressManager(5, 'test_progress');
    assert.equal(pm.isUnlocked(1), true);
    assert.equal(pm.isUnlocked(2), false);

    pm.completeLevel(1, 900, 75, 3);
    assert.equal(pm.isCompleted(1), true);
    assert.equal(pm.isUnlocked(2), true);
    assert.equal(pm.getTotalStars(), 3);

    const reloaded = new ProgressManager(5, 'test_progress');
    assert.equal(reloaded.isCompleted(1), true);
    assert.equal(reloaded.isUnlocked(2), true);
    assert.equal(reloaded.getTotalStars(), 3);

    reloaded.reset();
    assert.equal(reloaded.getCompletedCount(), 0);
    assert.equal(reloaded.getTotalStars(), 0);
  } finally {
    delete globalThis.window;
  }
});
