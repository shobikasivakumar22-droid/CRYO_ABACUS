'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Collision, Physics, GameObject } = require('../js/physics.js');

test('Collision.pointInRect and pointInCircle detect boundary points accurately', () => {
  const rect = { x: 10, y: 20, width: 100, height: 50 };
  assert.equal(Collision.pointInRect(10, 20, rect), true);
  assert.equal(Collision.pointInRect(110, 70, rect), true);
  assert.equal(Collision.pointInRect(9, 20, rect), false);
  assert.equal(Collision.pointInRect(60, 71, rect), false);

  const circle = { x: 50, y: 50, radius: 10 };
  assert.equal(Collision.pointInCircle(50, 50, circle), true);
  assert.equal(Collision.pointInCircle(60, 50, circle), true);
  assert.equal(Collision.pointInCircle(61, 50, circle), false);
});

test('Collision.circleRectIntersect and rectsIntersect detect overlaps', () => {
  assert.equal(
    Collision.circleRectIntersect({ x: 95, y: 50, radius: 10 }, { x: 100, y: 40, width: 20, height: 20 }),
    true
  );
  assert.equal(
    Collision.circleRectIntersect({ x: 85, y: 50, radius: 10 }, { x: 100, y: 40, width: 20, height: 20 }),
    false
  );
  assert.deepEqual(
    Collision.getRectOverlap({ x: 0, y: 0, width: 20, height: 20 }, { x: 15, y: 10, width: 10, height: 15 }),
    { x: 5, y: 10 }
  );
});

test('Physics.integrateMotion applies velocity, gravity, and speed cap', () => {
  const body = new GameObject({ x: 0, y: 0, vx: 100, vy: 0 });
  Physics.integrateMotion(body, 0.5, { gravity: 200, damping: 0, maxSpeed: 500 });
  assert.equal(body.x, 50);
  assert.equal(body.vy, 100);
  assert.equal(body.y, 50);
});

test('Physics.resolveSegmentCollision reflects velocity off angled bumper', () => {
  const bead = new GameObject({ x: 84, y: 84, width: 32, height: 32, radius: 16, vx: 0, vy: -300 });
  // 45-degree angled bumper passing through (100, 90)
  const hit = Physics.resolveSegmentCollision(bead, 60, 50, 140, 130, 1.0, 200);
  assert.ok(hit, 'expected segment collision');
  assert.ok(bead.vx > 100 || bead.vy > -100, 'velocity should reflect away from vertical');
});

test('Physics.stepFixed runs bounded fixed sub-steps', () => {
  let count = 0;
  const rem = Physics.stepFixed(0, 0.025, 0.01, () => {
    count += 1;
  });
  assert.equal(count, 2);
  assert.ok(Math.abs(rem - 0.005) < 1e-9);
});
