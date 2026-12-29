import assert from 'node:assert/strict';
import test from 'node:test';
import {createInitialGameState, hydrateGameState} from './gameLogic';
import {
  applyClaimNyGiftBox,
  debugResetNyGiftBoxes,
  getRemainingNyGiftCount,
  NY_GIFT_COMMON_CASES,
  NY_GIFT_GOLD_COINS,
  NY_GIFT_LEGENDARY_CASES,
  NY_GIFT_RED_FALLBACK_COINS,
  resolveEventTheme,
  shouldShowNyGiftsButton,
} from './newYearEvent';

test('resolveEventTheme activates newyear automatically on Dec 31 – Jan 7 and supports overrides', () => {
  assert.equal(resolveEventTheme(new Date(2025, 11, 30, 12, 0), 'auto'), 'default');
  assert.equal(resolveEventTheme(new Date(2025, 11, 31, 12, 0), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(new Date(2026, 0, 1, 12, 0), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(new Date(2026, 0, 7, 12, 0), 'auto'), 'newyear');
  assert.equal(resolveEventTheme(new Date(2026, 0, 8, 12, 0), 'auto'), 'default');

  // Manual overrides ignore the date
  assert.equal(resolveEventTheme(new Date(2026, 5, 15, 12, 0), 'newyear'), 'newyear');
  assert.equal(resolveEventTheme(new Date(2026, 0, 1, 12, 0), 'default'), 'default');
});

test('fresh save starts with 0 cases and shows the 3 starter New Year gift boxes', () => {
  const now = new Date('2026-06-15T14:00:00');
  const initial = createInitialGameState(now);
  assert.deepEqual(initial.caseInventory, {common: 0, legendary: 0});
  assert.deepEqual(initial.economy.freeCases, {common_case: 0, legendary_case: 0});
  assert.deepEqual(initial.nyGiftBoxesClaimed, {red: false, purple: false, gold: false});
  assert.equal(getRemainingNyGiftCount(initial.nyGiftBoxesClaimed), 3);
  assert.equal(shouldShowNyGiftsButton(initial, 'default'), false);
  assert.equal(shouldShowNyGiftsButton(initial, 'newyear'), true);
});

test('legacy save hydration defaults nyGiftBoxesClaimed safely to false and shows gifts during newyear', () => {
  const now = new Date('2026-06-15T14:00:00');
  const legacyRaw = {
    version: 3,
    economy: {coins: 120},
    ownedItems: ['white_kitten'],
  };
  const hydrated = hydrateGameState(legacyRaw, now);
  assert.deepEqual(hydrated.nyGiftBoxesClaimed, {red: false, purple: false, gold: false});
  assert.equal(shouldShowNyGiftsButton(hydrated, 'newyear'), true);
  assert.equal(shouldShowNyGiftsButton(hydrated, 'default'), false);
});

test('unboxing all 3 gift boxes awards outfit/greeting, +5 common cases, +2 legendary cases +200 coins, and hides button', () => {
  const now = new Date('2026-06-15T14:00:00');
  let state = createInitialGameState(now);
  const startCoins = state.economy.coins;

  // 1. Red box -> Пряничная пижама (xmas_pajama) + greeting
  const redRes = applyClaimNyGiftBox(state, 'red', 1_700_000_001_000);
  assert.equal(redRes.ok, true);
  assert.equal(redRes.unlockedItemId, 'xmas_pajama');
  assert.ok(redRes.greetingBody && redRes.greetingBody.length > 20);
  assert.ok(redRes.nextState.ownedItems.includes('xmas_pajama'));
  state = redRes.nextState;

  // Duplicate claim is rejected cleanly
  const redDup = applyClaimNyGiftBox(state, 'red', 1_700_000_001_500);
  assert.equal(redDup.ok, false);
  assert.equal(redDup.alreadyClaimed, true);

  // 2. Purple box -> +5 common cases
  const purpleRes = applyClaimNyGiftBox(state, 'purple', 1_700_000_002_000);
  assert.equal(purpleRes.ok, true);
  assert.equal(purpleRes.commonCasesAwarded, NY_GIFT_COMMON_CASES);
  assert.equal(purpleRes.nextState.caseInventory.common, 5);
  assert.equal(purpleRes.nextState.economy.freeCases.common_case, 5);
  state = purpleRes.nextState;

  // 3. Gold box -> +2 legendary cases + 200 coins
  const goldRes = applyClaimNyGiftBox(state, 'gold', 1_700_000_003_000);
  assert.equal(goldRes.ok, true);
  assert.equal(goldRes.legendaryCasesAwarded, NY_GIFT_LEGENDARY_CASES);
  assert.equal(goldRes.coinsAwarded, NY_GIFT_GOLD_COINS);
  assert.equal(goldRes.nextState.caseInventory.legendary, 2);
  assert.equal(goldRes.nextState.economy.freeCases.legendary_case, 2);
  assert.equal(goldRes.nextState.economy.coins, startCoins + NY_GIFT_GOLD_COINS);
  state = goldRes.nextState;

  // All 3 claimed -> button disappears
  assert.equal(getRemainingNyGiftCount(state.nyGiftBoxesClaimed), 0);
  assert.equal(shouldShowNyGiftsButton(state, 'newyear'), false);
  assert.equal(shouldShowNyGiftsButton(state, 'default'), false);

  // Debug reset restores all 3 boxes and re-shows button during newyear theme
  const reset = debugResetNyGiftBoxes(state, 1_700_000_004_000);
  assert.equal(getRemainingNyGiftCount(reset.nyGiftBoxesClaimed, reset.claimedGiftIds), 3);
  assert.equal(shouldShowNyGiftsButton(reset, 'default'), false);
  assert.equal(shouldShowNyGiftsButton(reset, 'newyear'), true);
});

test('red box fallback awards xmas_sweater if xmas_pajama owned, and +100 coins if both owned', () => {
  const now = new Date('2026-06-15T14:00:00');
  const base = createInitialGameState(now);

  const withPajama = {
    ...base,
    ownedItems: [...base.ownedItems, 'xmas_pajama'],
  };
  const resSweater = applyClaimNyGiftBox(withPajama, 'red', 1_700_000_001_000);
  assert.equal(resSweater.ok, true);
  assert.equal(resSweater.unlockedItemId, 'xmas_sweater');
  assert.ok(resSweater.nextState.ownedItems.includes('xmas_sweater'));

  const withBoth = {
    ...base,
    ownedItems: [...base.ownedItems, 'xmas_pajama', 'xmas_sweater'],
  };
  const resCoins = applyClaimNyGiftBox(withBoth, 'red', 1_700_000_002_000);
  assert.equal(resCoins.ok, true);
  assert.equal(resCoins.unlockedItemId, undefined);
  assert.equal(resCoins.coinsAwarded, NY_GIFT_RED_FALLBACK_COINS);
  assert.equal(resCoins.nextState.economy.coins, withBoth.economy.coins + NY_GIFT_RED_FALLBACK_COINS);
});
