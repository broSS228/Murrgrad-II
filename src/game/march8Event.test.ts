import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState, hydrateGameState} from './gameLogic';
import {
  applyClaimMarch8Reward,
  applyCollectMarch8Tulip,
  debugResetMarch8Quest,
  getMarch8FoundCount,
  isMarch8DateWindow,
  MARCH8_FLOWER_CROWN_ITEM_ID,
  MARCH8_GREETING_TITLE,
  MARCH8_REWARD_COINS,
  MARCH8_REWARD_LEGENDARY_CASES,
  MARCH8_TOTAL_TULIPS,
  MARCH8_TULIPS,
  sanitizeMarch8Tulips,
} from './march8Event';
import {resolveEventTheme} from './newYearEvent';

test('March 8 event auto-activates strictly on March 7–9 and respects debug override without regressing New Year or Valentine', () => {
  assert.equal(isMarch8DateWindow(new Date(2026, 2, 6, 12, 0)), false);
  assert.equal(isMarch8DateWindow(new Date(2026, 2, 7, 12, 0)), true);
  assert.equal(isMarch8DateWindow(new Date(2026, 2, 8, 12, 0)), true);
  assert.equal(isMarch8DateWindow(new Date(2026, 2, 9, 12, 0)), true);
  assert.equal(isMarch8DateWindow(new Date(2026, 2, 10, 12, 0)), false);

  assert.equal(resolveEventTheme(new Date(2026, 2, 6, 12, 0), 'auto'), 'default');
  assert.equal(resolveEventTheme(new Date(2026, 2, 7, 12, 0), 'auto'), 'march8');
  assert.equal(resolveEventTheme(new Date(2026, 2, 8, 12, 0), 'auto'), 'march8');
  assert.equal(resolveEventTheme(new Date(2026, 2, 9, 12, 0), 'auto'), 'march8');
  assert.equal(resolveEventTheme(new Date(2026, 2, 10, 12, 0), 'auto'), 'default');

  // Debug overrides
  assert.equal(resolveEventTheme(new Date(2026, 5, 15, 12, 0), 'march8'), 'march8');
  assert.equal(resolveEventTheme(new Date(2026, 2, 8, 12, 0), 'default'), 'default');

  // Regressions: New Year & Valentine remain intact
  assert.equal(resolveEventTheme(new Date(2026, 0, 1, 12, 0), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(new Date(2026, 1, 14, 12, 0), 'auto'), 'valentine');
});

test('Collecting all 8 tulips deduplicates, tracks count, emits exact Russian toasts, and unlocks prize', () => {
  assert.equal(MARCH8_TULIPS.length, MARCH8_TOTAL_TULIPS);
  let state = createInitialGameState(new Date(2026, 2, 8, 12, 0));

  // Cannot claim reward before collecting all 8
  const earlyClaim = applyClaimMarch8Reward(state, 1000);
  assert.equal(earlyClaim.ok, false);
  assert.equal(earlyClaim.reason, 'incomplete');

  for (let i = 0; i < MARCH8_TULIPS.length; i++) {
    const tulip = MARCH8_TULIPS[i];
    const res = applyCollectMarch8Tulip(state, tulip.id, 2000 + i * 100);
    assert.equal(res.ok, true);
    assert.equal(res.alreadyFound, false);
    assert.equal(res.foundCount, i + 1);
    if (i < MARCH8_TOTAL_TULIPS - 1) {
      assert.equal(res.allCollected, false);
      assert.equal(res.toastText, `🌷 Найден тюльпан ${i + 1}/8!`);
    } else {
      assert.equal(res.allCollected, true);
      assert.equal(res.toastText, '💐 ВСЕ 8 ТЮЛЬПАНОВ СОБРАНЫ! ЗАБЕРИ ПРИЗ!');
    }
    state = res.nextState;

    // Duplicate tap is rejected cleanly
    const dup = applyCollectMarch8Tulip(state, tulip.id, 2050 + i * 100);
    assert.equal(dup.ok, false);
    assert.equal(dup.alreadyFound, true);
    assert.equal(getMarch8FoundCount(dup.nextState.march8Tulips), i + 1);
  }

  // Claim spring prize at 8/8
  const coinsBefore = state.economy.coins;
  const legBefore = state.caseInventory.legendary;
  const claimed = applyClaimMarch8Reward(state, 9000);
  assert.equal(claimed.ok, true);
  assert.equal(claimed.coinsAwarded, MARCH8_REWARD_COINS);
  assert.equal(claimed.legendaryCasesAwarded, MARCH8_REWARD_LEGENDARY_CASES);
  assert.equal(claimed.unlockedItemId, MARCH8_FLOWER_CROWN_ITEM_ID);
  assert.equal(claimed.greetingTitle, MARCH8_GREETING_TITLE);

  const after = claimed.nextState;
  assert.equal(after.march8RewardClaimed, true);
  assert.equal(after.economy.coins, coinsBefore + 300);
  assert.equal(after.caseInventory.legendary, legBefore + 1);
  assert.equal(after.economy.freeCases.legendary_case, legBefore + 1);
  assert.equal(after.ownedItems.includes(MARCH8_FLOWER_CROWN_ITEM_ID), true);

  // Duplicate claim is blocked
  const secondClaim = applyClaimMarch8Reward(after, 9500);
  assert.equal(secondClaim.ok, false);
  assert.equal(secondClaim.reason, 'already_claimed');
  assert.equal(secondClaim.nextState.economy.coins, after.economy.coins);
  assert.equal(secondClaim.nextState.caseInventory.legendary, after.caseInventory.legendary);

  // Debug reset clears both found tulips and claimed flag
  const reset = debugResetMarch8Quest(after, 10000);
  assert.deepEqual(reset.march8Tulips, []);
  assert.equal(reset.march8RewardClaimed, false);
});

test('hydrateGameState safely defaults missing March 8 fields on old saves and sanitizes corrupt tulip IDs', () => {
  const legacyRaw = {
    version: 3,
    economy: {coins: 400},
    // march8Tulips and march8RewardClaimed intentionally omitted
  };
  const hydratedLegacy = hydrateGameState(legacyRaw, new Date(2026, 2, 8, 12, 0));
  assert.deepEqual(hydratedLegacy.march8Tulips, []);
  assert.equal(hydratedLegacy.march8RewardClaimed, false);

  const corruptSanitized = sanitizeMarch8Tulips([
    'boy_window',
    'boy_window',
    'nonexistent_tulip',
    42,
    'mail_screen',
  ]);
  assert.deepEqual(corruptSanitized, ['boy_window', 'mail_screen']);
});
