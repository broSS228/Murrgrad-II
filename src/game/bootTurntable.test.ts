import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOOT_TURNTABLE_ASSET_KEYS,
  BOOT_TURNTABLE_FRAMES,
  BOOT_TURNTABLE_INTERVAL_MS,
  getNextTurntableFrameIndex,
} from './bootTurntable';

test('BOOT_TURNTABLE_FRAMES defines exact 8 angles covering 0..315 deg with mirrorX on 225/270/315', () => {
  assert.equal(BOOT_TURNTABLE_FRAMES.length, 8);
  assert.ok(
    BOOT_TURNTABLE_INTERVAL_MS >= 220 && BOOT_TURNTABLE_INTERVAL_MS <= 260,
    `Expected interval in 220..260ms, got ${BOOT_TURNTABLE_INTERVAL_MS}`,
  );
  assert.deepEqual(
    BOOT_TURNTABLE_FRAMES.map((f) => [f.angleDeg, f.assetKey, f.mirrorX]),
    [
      [0, 'kittenGinger', false],
      [45, 'catTurn45', false],
      [90, 'catTurn90', false],
      [135, 'catTurn135', false],
      [180, 'catTurn180', false],
      [225, 'catTurn135', true],
      [270, 'catTurn90', true],
      [315, 'catTurn45', true],
    ],
  );
  assert.equal(BOOT_TURNTABLE_ASSET_KEYS.length, 5);
});

test('getNextTurntableFrameIndex cycles seamlessly 0..7 and wraps back to 0', () => {
  let idx = 0;
  const visited: number[] = [];
  for (let i = 0; i < 9; i++) {
    visited.push(idx);
    idx = getNextTurntableFrameIndex(idx);
  }
  assert.deepEqual(visited, [0, 1, 2, 3, 4, 5, 6, 7, 0]);
});
