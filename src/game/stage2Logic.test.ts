import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CASES,
  COUPON_TEMPLATES,
  WARDROBE_ITEMS,
} from '../data/stage2Content';
import {createInitialGameState} from './gameLogic';
import {
  applyActivateCoupon,
  applyArkanoidFinish,
  applyBuyCase,
  applyCaseOpen,
  applyConsumeCaseFromInventory,
  applyMiniGameStart,
  applyNeonRiderFinish,
  applySuikaFinish,
  applyToggleEquip,
  ARKANOID_ENERGY_COST,
  buildRouletteStrip,
  canStartMiniGame,
  DUPLICATE_REFUND_RATIO,
  getArcadeEnergyCost,
  getCaseRarityOdds,
  NEON_RIDER_ENERGY_COST,
  ROULETTE_CARD_COUNT,
  ROULETTE_WIN_INDEX,
  rollCaseLoot,
  SUIKA_ENERGY_COST,
} from './stage2Logic';

test('PS1 Arcade energy checks deduct 10/10/10 energy per game and reject tired kitten', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  assert.equal(canStartMiniGame(10, getArcadeEnergyCost('neon_rider')), true);
  assert.equal(canStartMiniGame(9, getArcadeEnergyCost('neon_rider')), false);
  assert.equal(canStartMiniGame(10, getArcadeEnergyCost('neon_arkanoid')), true);
  assert.equal(canStartMiniGame(10, getArcadeEnergyCost('suika_food')), true);

  const startedNeon = applyMiniGameStart(initial, 1000, NEON_RIDER_ENERGY_COST);
  assert.equal(startedNeon.ok, true);
  assert.equal(startedNeon.nextState.stats.energy, initial.stats.energy - NEON_RIDER_ENERGY_COST);

  const startedArkanoid = applyMiniGameStart(initial, 1000, ARKANOID_ENERGY_COST);
  assert.equal(startedArkanoid.ok, true);
  assert.equal(startedArkanoid.nextState.stats.energy, initial.stats.energy - ARKANOID_ENERGY_COST);

  const startedSuika = applyMiniGameStart(initial, 1000, SUIKA_ENERGY_COST);
  assert.equal(startedSuika.ok, true);
  assert.equal(startedSuika.nextState.stats.energy, initial.stats.energy - SUIKA_ENERGY_COST);

  const tired = {...initial, stats: {...initial.stats, energy: 8}};
  assert.equal(applyMiniGameStart(tired, 1000, NEON_RIDER_ENERGY_COST).ok, false);
});

test('3 PS1 Arcade games award balanced coins (12-55), XP, and sync bestScores', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));

  const neon = applyNeonRiderFinish(initial, 180, 12, 2000);
  assert.equal(neon.isNewRecord, true);
  assert.ok(neon.coinsEarned >= 12 && neon.coinsEarned <= 55);
  assert.equal(neon.nextState.gameStats.bestNeonRiderScore, 180);
  assert.equal(neon.nextState.gameStats.bestScores.neon_rider, 180);
  assert.equal(neon.nextState.gameStats.playedNeonRider, true);
  assert.equal(neon.nextState.economy.coins, 250 + neon.coinsEarned);

  const arkanoid = applyArkanoidFinish(neon.nextState, 1240, 48, 2, 9, 3000);
  assert.equal(arkanoid.isNewRecord, true);
  assert.ok(arkanoid.coinsEarned >= 15 && arkanoid.coinsEarned <= 55);
  assert.equal(arkanoid.nextState.gameStats.bestArkanoidScore, 1240);
  assert.equal(arkanoid.nextState.gameStats.bestScores.neon_arkanoid, 1240);
  assert.equal(arkanoid.nextState.gameStats.arkanoidBlocksBroken, 48);
  assert.equal(arkanoid.nextState.gameStats.arkanoidBestWave, 2);
  assert.equal(arkanoid.nextState.gameStats.playedArkanoid, true);

  const suika = applySuikaFinish(arkanoid.nextState, 1950, 8, 0, 4000);
  assert.equal(suika.isNewRecord, true);
  assert.ok(suika.coinsEarned >= 15 && suika.coinsEarned <= 55);
  assert.equal(suika.nextState.gameStats.bestSuikaScore, 1950);
  assert.equal(suika.nextState.gameStats.bestScores.suika_food, 1950);
  assert.equal(suika.nextState.gameStats.suikaMaxTier, 8);
  assert.equal(suika.nextState.gameStats.playedSuika, true);
});

test('Exactly 2 cases exist (180 & 600), zero 18+ case, exact rarity odds, and 45-card roulette strip', () => {
  assert.equal(CASES.length, 2);
  const commonCase = CASES.find((c) => c.id === 'common_case')!;
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  assert.ok(commonCase);
  assert.ok(legendaryCase);
  assert.equal(commonCase.price, 180);
  assert.equal(legendaryCase.price, 600);

  const commonOdds = getCaseRarityOdds(commonCase);
  assert.equal(commonOdds.common, 58);
  assert.equal(commonOdds.uncommon, 27);
  assert.equal(commonOdds.rare, 12);
  assert.equal(commonOdds.epic, 3);
  assert.equal(commonOdds.legendary, 0);
  assert.equal(commonOdds.mythic, 0);
  assert.equal(commonCase.loot.some((l) => l.kind === 'coupon'), false);

  const legOdds = getCaseRarityOdds(legendaryCase);
  assert.equal(legOdds.common, 0);
  assert.equal(legOdds.uncommon, 48);
  assert.equal(legOdds.rare, 32);
  assert.equal(legOdds.epic, 15.5);
  assert.equal(legOdds.legendary, 3.5);
  assert.equal(legOdds.mythic, 1);

  const mythicLoot = rollCaseLoot(legendaryCase, 0.995, 0.1);
  assert.equal(mythicLoot.rarity, 'mythic');

  const strip = buildRouletteStrip(legendaryCase, mythicLoot);
  assert.equal(strip.length, ROULETTE_CARD_COUNT);
  assert.equal(strip[ROULETTE_WIN_INDEX].id, mythicLoot.id);
});

test('Case opening enforces 35% duplicate refund, free case tokens, mythic flags, and coupon stacking', () => {
  assert.equal(DUPLICATE_REFUND_RATIO, 0.35);
  const commonCase = CASES.find((c) => c.id === 'common_case')!;
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  const jacketLoot = commonCase.loot.find((l) => l.id === 'biker_jacket')!;
  const couponLoot = legendaryCase.loot.find((l) => l.kind === 'coupon' && l.rarity === 'legendary')!;
  const mythicLoot = legendaryCase.loot.find((l) => l.rarity === 'mythic' && l.kind === 'wardrobe')!;

  let state = createInitialGameState(new Date('2026-06-15T14:00:00'));
  state = {
    ...state,
    caseInventory: {common: 1, legendary: 0},
    economy: {
      ...state.economy,
      coins: 2000,
      freeCases: {common_case: 1, legendary_case: 0},
    },
  };

  // First drop uses free token (0 coins deducted!)
  const first = applyCaseOpen(state, commonCase, jacketLoot, 5000);
  assert.equal(first.ok, true);
  assert.equal(first.usedFreeToken, true);
  assert.equal(first.isDuplicate, false);
  assert.equal(first.nextState.ownedItems.includes('biker_jacket'), true);
  assert.equal(first.nextState.economy.coins, 2000);
  assert.equal(first.nextState.economy.freeCases.common_case, 0);

  // Second drop of same jacket: duplicate -> 35% refund (+63 coins on 180 case)
  const dup = applyCaseOpen(first.nextState, commonCase, jacketLoot, 6000);
  assert.equal(dup.ok, true);
  assert.equal(dup.usedFreeToken, false);
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.refundCoins, Math.round(180 * 0.35));
  assert.equal(dup.nextState.economy.coins, 2000 - 180 + Math.round(180 * 0.35));

  // Two drops of the SAME coupon stack in coupons[] and mark hasWonLegendary
  const c1 = applyCaseOpen(dup.nextState, legendaryCase, couponLoot, 7000);
  const c2 = applyCaseOpen(c1.nextState, legendaryCase, couponLoot, 8000);
  assert.equal(c1.isDuplicate, false);
  assert.equal(c2.isDuplicate, false);
  assert.equal(c2.nextState.coupons.length, 2);
  assert.equal(c2.nextState.achievementFlags.hasWonLegendary, true);

  // Mythic drop sets hasRevealedMythic
  const richForMythic = {...c2.nextState, economy: {...c2.nextState.economy, coins: 1000}};
  const m1 = applyCaseOpen(richForMythic, legendaryCase, mythicLoot, 9000);
  assert.equal(m1.ok, true);
  assert.equal(m1.nextState.achievementFlags.hasRevealedMythic, true);
});

test('Wardrobe equip toggle (including special mythic aura) and Coupon activation work cleanly', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const withItems = {...initial, ownedItems: ['thrasher_racing', 'mythic_prism_aura']};

  const equipped = applyToggleEquip(withItems, 'thrasher_racing', 'top', 1000);
  assert.equal(equipped.ok, true);
  assert.equal(equipped.equippedNow, true);
  assert.equal(equipped.nextState.equipped.top, 'thrasher_racing');

  const equippedAura = applyToggleEquip(equipped.nextState, 'mythic_prism_aura', 'special', 1500);
  assert.equal(equippedAura.ok, true);
  assert.equal(equippedAura.nextState.equipped.special, 'mythic_prism_aura');

  const unequipped = applyToggleEquip(equippedAura.nextState, 'thrasher_racing', 'top', 2000);
  assert.equal(unequipped.ok, true);
  assert.equal(unequipped.equippedNow, false);
  assert.equal(unequipped.nextState.equipped.top, undefined);

  // Coupon activation
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  const couponLoot = legendaryCase.loot.find((l) => l.kind === 'coupon')!;
  const rich = {...withItems, economy: {...withItems.economy, coins: 1000}};
  const opened = applyCaseOpen(rich, legendaryCase, couponLoot, 3000);
  const couponId = opened.createdCoupon!.id;

  const activated = applyActivateCoupon(opened.nextState, couponId, '2026-06-15T20:00:00.000Z');
  assert.equal(activated.ok, true);
  assert.equal(activated.activatedCoupon?.used, true);
  assert.equal(activated.activatedCoupon?.usedAt, '2026-06-15T20:00:00.000Z');

  // Cannot activate twice
  const secondTry = applyActivateCoupon(activated.nextState, couponId);
  assert.equal(secondTry.ok, false);
});

test('All 27 PNG items + 3 wearable mythics + 2 event head items = 32 wardrobe items and 13 warm romantic + mythic coupons exist', () => {
  const mythicWardrobeItems = WARDROBE_ITEMS.filter((i) => i.rarity === 'mythic');
  assert.equal(mythicWardrobeItems.length, 3);
  assert.equal(WARDROBE_ITEMS.length, 32);
  assert.equal(WARDROBE_ITEMS.some((i) => i.id === 'valentine_heart_headband'), true);
  assert.equal(WARDROBE_ITEMS.some((i) => i.id === 'march8_flower_crown'), true);
  assert.equal(COUPON_TEMPLATES.length, 13);
  assert.equal(COUPON_TEMPLATES.some((c) => c.id === 'mythic_platinum_coupon'), true);
});

test('Stage 2 rewards and coupon activation handle NaN inputs safely', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const neon = applyNeonRiderFinish(initial, Number.NaN, Number.NaN, 123456);
  assert.equal(neon.coinsEarned, 10);
  assert.equal(neon.nextState.gameStats.bestNeonRiderScore, 0);
  assert.equal(neon.nextState.lastUpdatedAt, 123456);

  const suika = applySuikaFinish(initial, Number.NaN, Number.NaN, Number.NaN, 123457);
  assert.equal(suika.coinsEarned, 10);
  assert.equal(suika.nextState.gameStats.bestSuikaScore, 0);
});

test('Case Inventory: buyCase stocks inventory without opening roulette and consumeCaseFromInventory decrements cleanly', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  assert.equal(initial.caseInventory.common, 0);
  assert.equal(initial.caseInventory.legendary, 0);

  // Buying 1 common case deducts 180 coins, increments stock to 1, does NOT increment totalCasesOpened
  const bought = applyBuyCase(initial, 'common', 1, 1000);
  assert.equal(bought.ok, true);
  assert.equal(bought.totalPrice, 180);
  assert.equal(bought.nextState.economy.coins, 250 - 180);
  assert.equal(bought.nextState.caseInventory.common, 1);
  assert.equal(bought.nextState.economy.freeCases.common_case, 1);
  assert.equal(bought.nextState.gameStats.totalCasesOpened, 0);

  // Insufficient coins rejects cleanly
  const tooExpensive = applyBuyCase(bought.nextState, 'legendary', 1, 2000);
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.nextState.caseInventory.legendary, 0);

  // Consuming 1 common case decrements stock to 0, then preConsumedFromInventory open keeps stock at 0 & coins unchanged
  const consumed = applyConsumeCaseFromInventory(bought.nextState, 'common', 3000);
  assert.equal(consumed.ok, true);
  assert.equal(consumed.nextState.caseInventory.common, 0);

  const commonCase = CASES.find((c) => c.id === 'common_case')!;
  const jacketLoot = commonCase.loot.find((l) => l.id === 'biker_jacket')!;
  const opened = applyCaseOpen(consumed.nextState, commonCase, jacketLoot, 4000, {
    preConsumedFromInventory: true,
  });
  assert.equal(opened.ok, true);
  assert.equal(opened.nextState.caseInventory.common, 0);
  assert.equal(opened.nextState.economy.coins, consumed.nextState.economy.coins);
  assert.equal(opened.nextState.gameStats.totalCasesOpened, 1);
});

test('Level income multiplier scales arcade finishes (cap ×2.00) while case duplicate refunds stay fixed', () => {
  const base = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const lvl10 = {
    ...base,
    progression: {...base.progression, friendshipLevel: 10},
  };
  const lvl25 = {
    ...base,
    progression: {...base.progression, friendshipLevel: 25},
  };

  const neon = applyNeonRiderFinish(lvl10, 950, 10, 5000);
  assert.equal(neon.multiplier, 1.45);
  assert.equal(neon.coinsEarned, Math.round(neon.baseCoins * 1.45));

  const arkanoidCap = applyArkanoidFinish(lvl25, 1300, 40, 2, 6, 5500);
  assert.equal(arkanoidCap.multiplier, 2.0);
  assert.equal(arkanoidCap.coinsEarned, Math.round(arkanoidCap.baseCoins * 2.0));

  const suikaCap = applySuikaFinish(lvl25, 1100, 6, 0, 5800);
  assert.equal(suikaCap.multiplier, 2.0);
  assert.equal(suikaCap.coinsEarned, Math.round(suikaCap.baseCoins * 2.0));

  // Case duplicate refund MUST NOT scale with level multiplier
  const commonCase = CASES.find((c) => c.id === 'common_case')!;
  const jacketLoot = commonCase.loot.find((l) => l.id === 'biker_jacket')!;
  const withOwned = {...lvl25, ownedItems: ['biker_jacket']};
  const dup = applyCaseOpen(withOwned, commonCase, jacketLoot, 6000, {
    preConsumedFromInventory: true,
  });
  assert.equal(dup.isDuplicate, true);
  assert.equal(dup.multiplier, 1);
  assert.equal(dup.refundCoins, Math.round(180 * 0.35));
});

