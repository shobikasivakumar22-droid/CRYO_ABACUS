'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AbacusBead, AbacusColumn } = require('../js/abacus.js');
const { GAME_CONFIG } = require('../js/config.js');

test('AbacusBead assigns distinct colors per value (+1, +2, +3, +5)', () => {
  for (const val of [1, 2, 3, 5]) {
    const bead = new AbacusBead({ value: val });
    assert.equal(bead.value, val);
    assert.equal(bead.color, GAME_CONFIG.BEAD_COLORS[val]);
    assert.equal(bead.radius, 16);
  }
});

test('AbacusColumn tracks currentSum, delta, balance state, and expression', () => {
  const col = new AbacusColumn(0, { x: 270, trackTop: 148, trackBottom: 382, targetSum: 7 });
  assert.equal(col.currentSum, 0);
  assert.equal(col.getDelta(), -7);
  assert.equal(col.getBalanceState(), 'under');
  assert.equal(col.getExpression(), '0');

  col.addBead(new AbacusBead({ value: 5 }));
  col.addBead(new AbacusBead({ value: 2 }));
  assert.equal(col.currentSum, 7);
  assert.equal(col.getDelta(), 0);
  assert.equal(col.getBalanceState(), 'balanced');
  assert.equal(col.isMatched, true);
  assert.equal(col.getExpression(), '5+2');

  col.addBead(new AbacusBead({ value: 1 }));
  assert.equal(col.currentSum, 8);
  assert.equal(col.getDelta(), 1);
  assert.equal(col.getBalanceState(), 'over');
  assert.equal(col.isOvershot, true);

  const removed = col.removeTopBead();
  assert.equal(removed.value, 1);
  assert.equal(col.isMatched, true);
});

test('AbacusColumn enforces maxBeads capacity and checks target reachability', () => {
  const col = new AbacusColumn(0, { x: 270, trackTop: 148, trackBottom: 382, targetSum: 10, maxBeads: 3 });
  assert.deepEqual(col.findAdditionPath([1, 2, 5]), [5, 5]);
  assert.equal(col.isTargetReachable([1, 2, 5]), true);

  col.addBead(new AbacusBead({ value: 1 }));
  col.addBead(new AbacusBead({ value: 1 }));
  // Only 1 slot left and needs 8, max value in palette is 5 -> unreachable!
  assert.equal(col.findAdditionPath([1, 2, 5]), null);
  assert.equal(col.isTargetReachable([1, 2, 5]), false);

  col.addBead(new AbacusBead({ value: 1 }));
  assert.equal(col.canAcceptBead(), false);
  assert.equal(col.addBead(new AbacusBead({ value: 5 })), false);
});
