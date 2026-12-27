import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSuikaBody,
  getBodyVisualScale,
  stepSuikaFixed,
  SUIKA_PHYSICS_CONSTANTS,
  type SuikaTankBounds,
} from './suikaPhysics';

const BOUNDS: SuikaTankBounds = {left: 16, right: 344, bottom: 474};
const TIER_RADII = [18, 23, 28, 33, 38, 44, 50, 56, 63, 72] as const;

test('area-based mass prevents a tiny Chupa-Chups from launching a heavy Burger', () => {
  let idCounter = 1;
  const allocateId = () => idCounter++;

  const burger = createSuikaBody({
    id: allocateId(),
    tier: 8,
    x: 180,
    y: BOUNDS.bottom - TIER_RADII[8],
    radius: TIER_RADII[8],
    vx: 0,
    vy: 0,
  });

  const chupa = createSuikaBody({
    id: allocateId(),
    tier: 0,
    x: burger.x - burger.r - TIER_RADII[0] + 1,
    y: burger.y,
    radius: TIER_RADII[0],
    vx: 220,
    vy: 0,
  });

  assert.ok(burger.mass > chupa.mass * 12);

  const res = stepSuikaFixed([burger, chupa], BOUNDS, TIER_RADII, allocateId);
  const nextBurger = res.bodies.find((b) => b.tier === 8)!;
  const nextChupa = res.bodies.find((b) => b.tier === 0)!;

  // Heavy burger barely budges while light chupa rebounds/loses forward speed
  assert.ok(Math.abs(nextBurger.vx) < 25, `Burger vx too high: ${nextBurger.vx}`);
  assert.ok(nextChupa.vx < 80, `Chupa should rebound off heavy burger: ${nextChupa.vx}`);
});

test('rolling on floor generates angular velocity and rotates body angle', () => {
  let idCounter = 1;
  const allocateId = () => idCounter++;

  let bodies = [
    createSuikaBody({
      id: allocateId(),
      tier: 2,
      x: 100,
      y: BOUNDS.bottom - TIER_RADII[2],
      radius: TIER_RADII[2],
      vx: 160,
      vy: 0,
    }),
  ];

  for (let i = 0; i < 15; i++) {
    bodies = stepSuikaFixed(bodies, BOUNDS, TIER_RADII, allocateId).bodies;
  }

  assert.ok(Math.abs(bodies[0].angularVelocity) > 0.2, 'Expected rolling angularVelocity');
  assert.ok(Math.abs(bodies[0].angle) > 0.05, 'Expected body angle to rotate');
});

test('bottom stack settles into zero-jitter micro-sleep and stays strictly within tank bounds', () => {
  let idCounter = 1;
  const allocateId = () => idCounter++;

  let bodies = [
    createSuikaBody({
      id: allocateId(),
      tier: 4,
      x: 140,
      y: BOUNDS.bottom - TIER_RADII[4] - 20,
      radius: TIER_RADII[4],
    }),
    createSuikaBody({
      id: allocateId(),
      tier: 5,
      x: 230,
      y: BOUNDS.bottom - TIER_RADII[5] - 30,
      radius: TIER_RADII[5],
    }),
    createSuikaBody({
      id: allocateId(),
      tier: 2,
      x: 185,
      y: BOUNDS.bottom - 140,
      radius: TIER_RADII[2],
    }),
  ];

  for (let i = 0; i < 180; i++) {
    bodies = stepSuikaFixed(bodies, BOUNDS, TIER_RADII, allocateId).bodies;
    for (const b of bodies) {
      assert.ok(b.x - b.r >= BOUNDS.left - 0.01, 'Body escaped left wall');
      assert.ok(b.x + b.r <= BOUNDS.right + 0.01, 'Body escaped right wall');
      assert.ok(b.y + b.r <= BOUNDS.bottom + 0.01, 'Body escaped bottom floor');
    }
  }

  // All 3 bodies should be completely asleep with zero jitter
  for (const b of bodies) {
    assert.equal(b.sleeping, true, `Expected body ${b.id} (tier ${b.tier}) to sleep`);
    assert.equal(b.vx, 0);
    assert.equal(b.vy, 0);
    assert.equal(b.angularVelocity, 0);
  }
});

test('same-tier merge spawns next tier at center of mass with zero velocity and 0.75 -> 1.0 visual ease', () => {
  let idCounter = 1;
  const allocateId = () => idCounter++;

  const a = createSuikaBody({
    id: allocateId(),
    tier: 1,
    x: 160,
    y: BOUNDS.bottom - TIER_RADII[1],
    radius: TIER_RADII[1],
    vx: 10,
    vy: 0,
  });
  const b = createSuikaBody({
    id: allocateId(),
    tier: 1,
    x: 160 + TIER_RADII[1] * 1.9,
    y: BOUNDS.bottom - TIER_RADII[1],
    radius: TIER_RADII[1],
    vx: -10,
    vy: 0,
  });

  const expectedMidX = (a.x + b.x) * 0.5;
  const stepRes = stepSuikaFixed([a, b], BOUNDS, TIER_RADII, allocateId);

  assert.equal(stepRes.merges.length, 1);
  assert.equal(stepRes.merges[0].nextTier, 2);
  assert.equal(stepRes.merges[0].mega, false);
  assert.equal(stepRes.bodies.length, 1);

  const merged = stepRes.bodies[0];
  assert.equal(merged.tier, 2);
  assert.ok(Math.abs(merged.x - expectedMidX) < 1.5);
  assert.ok(Math.abs(merged.vx) < 2, 'Merge must not inject explosive horizontal velocity');
  assert.ok(merged.vy >= -2 && merged.vy <= 20, 'Merge must not launch body upward');

  // Visual scale starts around 0.75 and reaches 1.0 after 120ms
  const freshMerged = createSuikaBody({
    id: 99,
    tier: 2,
    x: 180,
    y: 400,
    radius: TIER_RADII[2],
    fromMerge: true,
  });
  assert.equal(getBodyVisualScale(freshMerged), 0.75);
  freshMerged.scaleAge = SUIKA_PHYSICS_CONSTANTS.MERGE_SCALE_DURATION;
  assert.equal(getBodyVisualScale(freshMerged), 1);
});
