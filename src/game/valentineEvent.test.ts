import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState} from './gameLogic';
import {resolveEventTheme} from './newYearEvent';
import {
  applyClaimValentineDay,
  applyValentineGameFinish,
  calculateCatcherReward,
  calculateCupidReward,
  calculateMemoryReward,
  debugResetValentineEvent,
  getRemainingValentineGameRewards,
  getUnclaimedUnlockedValentineCount,
  getUnlockedValentineDays,
  isValentineDateWindow,
  VALENTINE_D12_COINS,
  VALENTINE_D14_COINS,
  VALENTINE_D14_COMMON_CASES,
  VALENTINE_D15_LEGENDARY_CASES,
  VALENTINE_DAILY_REWARD_LIMIT,
  VALENTINE_HEADBAND_ITEM_ID,
} from './valentineEvent';

function localDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0);
}

test('resolveEventTheme activates valentine automatically on Feb 12–15 inclusive and preserves New Year window', () => {
  assert.equal(resolveEventTheme(localDate(2026, 2, 11), 'auto'), 'default');
  assert.equal(resolveEventTheme(localDate(2026, 2, 12), 'auto'), 'valentine');
  assert.equal(resolveEventTheme(localDate(2026, 2, 13), 'auto'), 'valentine');
  assert.equal(resolveEventTheme(localDate(2026, 2, 14), 'auto'), 'valentine');
  assert.equal(resolveEventTheme(localDate(2026, 2, 15), 'auto'), 'valentine');
  assert.equal(resolveEventTheme(localDate(2026, 2, 16), 'auto'), 'default');

  // Manual overrides
  assert.equal(resolveEventTheme(localDate(2026, 6, 15), 'valentine'), 'valentine');
  assert.equal(resolveEventTheme(localDate(2026, 2, 14), 'default'), 'default');
  assert.equal(resolveEventTheme(localDate(2026, 2, 14), 'newyear'), 'newyear');

  // Regression check: New Year Dec 31 – Jan 7 still works
  assert.equal(resolveEventTheme(localDate(2026, 12, 31), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(localDate(2027, 1, 1), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(localDate(2027, 1, 7), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(localDate(2027, 1, 8), 'auto'), 'default');

  assert.equal(isValentineDateWindow(localDate(2026, 2, 13)), true);
  assert.equal(isValentineDateWindow(localDate(2026, 2, 16)), false);
});

test('getUnlockedValentineDays unlocks 12 → 14 → 15 sequentially and all 3 when forced in Debug', () => {
  assert.deepEqual(getUnlockedValentineDays(localDate(2026, 2, 11), false), {
    d12: false,
    d14: false,
    d15: false,
  });
  assert.deepEqual(getUnlockedValentineDays(localDate(2026, 2, 12), false), {
    d12: true,
    d14: false,
    d15: false,
  });
  assert.deepEqual(getUnlockedValentineDays(localDate(2026, 2, 13), false), {
    d12: true,
    d14: false,
    d15: false,
  });
  assert.deepEqual(getUnlockedValentineDays(localDate(2026, 2, 14), false), {
    d12: true,
    d14: true,
    d15: false,
  });
  assert.deepEqual(getUnlockedValentineDays(localDate(2026, 2, 15), false), {
    d12: true,
    d14: true,
    d15: true,
  });
  assert.deepEqual(getUnlockedValentineDays(localDate(2026, 7, 1), true), {
    d12: true,
    d14: true,
    d15: true,
  });
});

test('applyClaimValentineDay grants exact rewards, syncs cases, unlocks headband, and blocks locked/duplicate claims', () => {
  const feb12 = localDate(2026, 2, 12);
  const feb14 = localDate(2026, 2, 14);
  const feb15 = localDate(2026, 2, 15);

  let state = createInitialGameState(feb12);
  state = {
    ...state,
    stats: {hunger: 25, mood: 30, energy: 15},
  };
  const startCoins = state.economy.coins;
  const startCommon = state.caseInventory.common;
  const startLegendary = state.caseInventory.legendary;

  // On Feb 12, d14 is locked
  const lockedAttempt = applyClaimValentineDay(state, 'd14', feb12, false);
  assert.equal(lockedAttempt.ok, false);
  assert.equal(lockedAttempt.reason, 'locked');

  // Claim d12: +150 coins + warm letter
  assert.equal(getUnclaimedUnlockedValentineCount(state.valentineClaimed, feb12, false), 1);
  const d12Res = applyClaimValentineDay(state, 'd12', feb12, false);
  assert.equal(d12Res.ok, true);
  assert.equal(d12Res.coinsAwarded, VALENTINE_D12_COINS);
  assert.ok(d12Res.letterTitle && d12Res.letterBody);
  state = d12Res.nextState;
  assert.equal(state.economy.coins, startCoins + VALENTINE_D12_COINS);
  assert.equal(state.valentineClaimed.d12, true);

  // Duplicate d12 claim rejected
  const dupRes = applyClaimValentineDay(state, 'd12', feb12, false);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.reason, 'already_claimed');

  // Claim d14: stats 100/100/100, +200 coins, +1 common case, unlocks headband
  const d14Res = applyClaimValentineDay(state, 'd14', feb14, false);
  assert.equal(d14Res.ok, true);
  assert.equal(d14Res.statsRestored, true);
  assert.equal(d14Res.coinsAwarded, VALENTINE_D14_COINS);
  assert.equal(d14Res.commonCasesAwarded, VALENTINE_D14_COMMON_CASES);
  assert.equal(d14Res.unlockedItemId, VALENTINE_HEADBAND_ITEM_ID);
  state = d14Res.nextState;
  assert.deepEqual(state.stats, {hunger: 100, mood: 100, energy: 100});
  assert.equal(state.economy.coins, startCoins + VALENTINE_D12_COINS + VALENTINE_D14_COINS);
  assert.equal(state.caseInventory.common, startCommon + VALENTINE_D14_COMMON_CASES);
  assert.equal(state.economy.freeCases.common_case, startCommon + VALENTINE_D14_COMMON_CASES);
  assert.ok(state.ownedItems.includes(VALENTINE_HEADBAND_ITEM_ID));

  // Claim d15: +1 legendary case
  const d15Res = applyClaimValentineDay(state, 'd15', feb15, false);
  assert.equal(d15Res.ok, true);
  assert.equal(d15Res.legendaryCasesAwarded, VALENTINE_D15_LEGENDARY_CASES);
  state = d15Res.nextState;
  assert.equal(state.caseInventory.legendary, startLegendary + VALENTINE_D15_LEGENDARY_CASES);
  assert.equal(
    state.economy.freeCases.legendary_case,
    startLegendary + VALENTINE_D15_LEGENDARY_CASES,
  );
  assert.equal(getUnclaimedUnlockedValentineCount(state.valentineClaimed, feb15, false), 0);
});

test('mini-game reward formulas stay strictly inside spec bounds', () => {
  assert.equal(calculateCupidReward(0), 15);
  assert.equal(calculateCupidReward(9999), 45);
  assert.ok(calculateCupidReward(180) >= 15 && calculateCupidReward(180) <= 45);

  assert.equal(calculateCatcherReward(0), 15);
  assert.equal(calculateCatcherReward(9999), 45);
  assert.ok(calculateCatcherReward(200) >= 15 && calculateCatcherReward(200) <= 45);

  assert.equal(calculateMemoryReward(8), 55);
  assert.equal(calculateMemoryReward(10), 55);
  assert.equal(calculateMemoryReward(40), 25);
  assert.ok(calculateMemoryReward(12) > calculateMemoryReward(22));
});

test('applyValentineGameFinish enforces 3 rewarded runs/day, 0 energy cost, high scores, next-day reset, and debug reset', () => {
  const feb14 = localDate(2026, 2, 14);
  const feb15 = localDate(2026, 2, 15);

  let state = createInitialGameState(feb14);
  state = {
    ...state,
    stats: {...state.stats, energy: 42},
  };
  const initialCoins = state.economy.coins;

  // Run 1: Cupid (score 120)
  const r1 = applyValentineGameFinish(state, 'cupid', 120, feb14);
  assert.equal(r1.rewardedRun, true);
  assert.ok(r1.coinsAwarded >= 15 && r1.coinsAwarded <= 45);
  assert.equal(r1.remainingRewardsToday, VALENTINE_DAILY_REWARD_LIMIT - 1);
  assert.equal(r1.isNewRecord, true);
  assert.equal(r1.nextState.stats.energy, 42); // 0 energy deducted!
  state = r1.nextState;

  // Run 2: Catcher (score 250)
  const r2 = applyValentineGameFinish(state, 'catcher', 250, feb14);
  assert.equal(r2.rewardedRun, true);
  assert.equal(r2.remainingRewardsToday, 1);
  assert.equal(r2.nextState.valentineBestScores.catcher, 250);
  state = r2.nextState;

  // Run 3: Memory (14 moves)
  const r3 = applyValentineGameFinish(state, 'memory', 14, feb14);
  assert.equal(r3.rewardedRun, true);
  assert.equal(r3.remainingRewardsToday, 0);
  assert.equal(r3.nextState.valentineBestScores.memoryMoves, 14);
  state = r3.nextState;

  const coinsAfterThree = state.economy.coins;
  assert.equal(coinsAfterThree, initialCoins + r1.coinsAwarded + r2.coinsAwarded + r3.coinsAwarded);

  // Run 4 on same day: 0 coins, unlimited play still records new best score (fewer moves = better!)
  const r4 = applyValentineGameFinish(state, 'memory', 11, feb14);
  assert.equal(r4.rewardedRun, false);
  assert.equal(r4.coinsAwarded, 0);
  assert.equal(r4.remainingRewardsToday, 0);
  assert.equal(r4.isNewRecord, true);
  assert.equal(r4.nextState.valentineBestScores.memoryMoves, 11);
  assert.equal(r4.nextState.economy.coins, coinsAfterThree);
  state = r4.nextState;

  // Next day resets daily reward allowance back to 3
  assert.equal(getRemainingValentineGameRewards(state, feb15), VALENTINE_DAILY_REWARD_LIMIT);
  const r5 = applyValentineGameFinish(state, 'cupid', 300, feb15);
  assert.equal(r5.rewardedRun, true);
  assert.ok(r5.coinsAwarded > 0);
  assert.equal(r5.remainingRewardsToday, 2);
  assert.equal(r5.nextState.valentineBestScores.cupid, 300);
  state = r5.nextState;

  // Claim a day then verify debugResetValentineEvent clears both claimed days and game reward count
  state = applyClaimValentineDay(state, 'd12', feb15, false).nextState;
  assert.equal(state.valentineClaimed.d12, true);
  const resetState = debugResetValentineEvent(state, feb15.getTime());
  assert.deepEqual(resetState.valentineClaimed, {d12: false, d14: false, d15: false});
  assert.equal(getRemainingValentineGameRewards(resetState, feb15), VALENTINE_DAILY_REWARD_LIMIT);
});
