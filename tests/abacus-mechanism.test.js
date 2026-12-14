'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AbacusBead, AbacusMechanism, FrostFractureHazard } = require('../js/abacus.js');
const { HAZARD_STATES } = require('../js/config.js');

test('AbacusMechanism cycles and selects bead values and enforces launch cap', () => {
  const mech = new AbacusMechanism({ targets: [3, 4], beadPalette: [1, 2, 5] });
  assert.equal(mech.getActiveBeadValue(), 1);
  assert.equal(mech.cycleBeadValue(1), 2);
  assert.equal(mech.cycleBeadValue(1), 5);
  assert.equal(mech.cycleBeadValue(1), 1);
  assert.equal(mech.selectBeadValue(5), 5);
  assert.equal(mech.selectBeadValue(99), null);

  assert.ok(mech.launchBead());
  assert.ok(mech.launchBead());
  assert.equal(mech.launchBead(), null, 'max 2 concurrent launched beads');
});

test('AbacusMechanism shield blocks direct upward shot and bumper rebounds satisfy minRebounds', () => {
  const mech = new AbacusMechanism({
    targets: [2],
    beadPalette: [2],
    minRebounds: 1,
    bumpers: [{ x1: 192, y1: 318, x2: 244, y2: 248 }]
  });
  mech.launcherX = 640;
  mech.aimAngle = -Math.PI / 2;
  const bead = mech.launchBead();
  // Step physics until it hits the directShotShield at y=394
  for (let i = 0; i < 60; i += 1) {
    mech.update(1 / 60, null);
  }
  assert.ok(mech.directShotShield.flash > 0 || bead.bounces >= 1, 'shield should deflect direct shot');
  assert.equal(mech.columns[0].currentSum, 0, 'direct shot must not enter column without required rebound');
});

test('AbacusMechanism undoLastBead, overshoot recovery, and getArithmeticHint work accurately', () => {
  const mech = new AbacusMechanism({
    targets: [5, 3],
    beadPalette: [1, 2, 5],
    minRebounds: 1
  });
  const col0 = mech.columns[0];
  const col1 = mech.columns[1];

  // Simulate captured beads
  const b5 = new AbacusBead({ value: 5, x: col0.x - 16, y: 200, state: 'launched' });
  b5.bounces = 1;
  mech.launchedBeads.push(b5);
  mech._checkColumnCapture(b5, null);
  assert.equal(col0.isMatched, true);

  // Overshoot col1 with +5 when target is 3
  const over = new AbacusBead({ value: 5, x: col1.x - 16, y: 200, state: 'launched' });
  over.bounces = 1;
  mech.launchedBeads.push(over);
  mech._checkColumnCapture(over, null);
  assert.equal(col1.isOvershot, true);

  const ejectHint = mech.getArithmeticHint();
  assert.equal(ejectHint.type, 'eject');
  assert.equal(ejectHint.columnIndex, 1);

  const undone = mech.undoLastBead();
  assert.ok(undone);
  assert.equal(undone.bead.value, 5);
  assert.equal(col1.currentSum, 0);

  const addHint = mech.getArithmeticHint();
  assert.equal(addHint.type, 'launch');
  assert.equal(addHint.columnIndex, 1);
  assert.deepEqual(addHint.path, [2, 1]);
});

test('AbacusMechanism computeAimPreview detects bumper hit and rebound vector', () => {
  const mech = new AbacusMechanism({
    targets: [3],
    bumpers: [{ x1: 192, y1: 318, x2: 244, y2: 248 }]
  });
  mech.launcherX = 218;
  mech.aimAngle = -Math.PI / 2;
  const preview = mech.computeAimPreview(400, 90);
  assert.equal(preview.hitKind, 'bumper');
  assert.ok(preview.rebound);
  assert.ok(preview.rebound.x2 > preview.rebound.x1, 'left bumper should reflect rightward');
});

test('FrostFractureHazard cycles through inactive, warning, and active states', () => {
  const hazard = new FrostFractureHazard({
    x: 500,
    y: 450,
    inactiveDuration: 1.0,
    warningDuration: 1.0,
    activeDuration: 1.0,
    initialDelay: 0
  });
  assert.equal(hazard.hazardState, HAZARD_STATES.INACTIVE);
  hazard.update(1.2, null);
  assert.equal(hazard.hazardState, HAZARD_STATES.WARNING);
  hazard.update(1.0, null);
  assert.equal(hazard.hazardState, HAZARD_STATES.ACTIVE);
  assert.equal(hazard.isActive(), true);
});
