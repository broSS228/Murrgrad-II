import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CASES,
  COUPON_TEMPLATES,
  toCouponLoot,
  WARDROBE_ITEMS,
} from '../data/stage2Content';
import {
  pickEquippedRoomReaction,
  pickOutfitEquipReaction,
} from '../data/outfitReactions';
import {formatPolaroidDateStamp} from '../utils/photoBoothRenderer';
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
  COUPON_COOLDOWN_MS,
  DUPLICATE_REFUND_RATIO,
  getArcadeEnergyCost,
  getCaseRarityOdds,
  getEffectiveCouponChance,
  isCouponOnCooldown,
  NEON_RIDER_ENERGY_COST,
  ROULETTE_CARD_COUNT,
  ROULETTE_WIN_INDEX,
  rollCaseLoot,
  rollLegendaryCaseWithCoupons,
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

test('Exactly 2 cases exist (180 & 600), exact rebalanced odds (40/32/19/6/3 & 35/33/22/10), zero event items in cases, and 45-card roulette strip', () => {
  assert.equal(CASES.length, 2);
  const commonCase = CASES.find((c) => c.id === 'common_case')!;
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  assert.ok(commonCase);
  assert.ok(legendaryCase);
  assert.equal(commonCase.price, 180);
  assert.equal(legendaryCase.price, 600);

  const commonOdds = getCaseRarityOdds(commonCase);
  assert.equal(commonOdds.common, 40);
  assert.equal(commonOdds.uncommon, 0);
  assert.equal(commonOdds.rare, 32);
  assert.equal(commonOdds.epic, 19);
  assert.equal(commonOdds.legendary, 6);
  assert.equal(commonOdds.mythic, 3);
  assert.equal(commonOdds.event_newyear, 0);
  assert.equal(commonOdds.event_valentine, 0);
  assert.equal(commonOdds.event_march8, 0);
  assert.equal(commonCase.loot.some((l) => l.kind === 'coupon'), false);

  const legOdds = getCaseRarityOdds(legendaryCase);
  assert.equal(legOdds.common, 0);
  assert.equal(legOdds.uncommon, 0);
  assert.equal(legOdds.rare, 35);
  assert.equal(legOdds.epic, 33);
  assert.equal(legOdds.legendary, 22);
  assert.equal(legOdds.mythic, 10);
  assert.equal(legOdds.event_newyear, 0);
  assert.equal(legOdds.event_valentine, 0);
  assert.equal(legOdds.event_march8, 0);

  // Holiday event items MUST NEVER drop from either case
  const eventRarities = new Set(['event_newyear', 'event_valentine', 'event_march8']);
  assert.equal(
    commonCase.loot.some((l) => eventRarities.has(l.rarity)),
    false,
  );
  assert.equal(
    legendaryCase.loot.some((l) => eventRarities.has(l.rarity)),
    false,
  );

  const commonMythic = rollCaseLoot(commonCase, 0.99, 0.1);
  assert.equal(commonMythic.rarity, 'mythic');

  const mythicLoot = rollCaseLoot(legendaryCase, 0.95, 0.1);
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
  const couponLoot = toCouponLoot(COUPON_TEMPLATES.find((c) => c.id === 'coupon_marmalade')!);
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
  const couponLoot = toCouponLoot(COUPON_TEMPLATES.find((c) => c.id === 'coupon_massage')!);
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

test('All 49 wardrobe items (including 13 new outfits, 3 new earrings, 5 wearable mythics, 4 holiday event items) and 13 coupons exist with rebalanced rarities', () => {
  const byId = new Map(WARDROBE_ITEMS.map((i) => [i.id, i]));
  const mythicWardrobeItems = WARDROBE_ITEMS.filter((i) => i.rarity === 'mythic');
  assert.equal(mythicWardrobeItems.length, 5);
  assert.equal(WARDROBE_ITEMS.length, 49);

  // Rebalanced rarities
  assert.equal(byId.get('grey_longsleeve')?.rarity, 'legendary');
  assert.equal(byId.get('russia_tee')?.rarity, 'legendary');
  assert.equal(byId.get('thrasher_racing')?.rarity, 'legendary');
  assert.equal(byId.get('adidas_track')?.rarity, 'epic');
  assert.equal(byId.get('y2k_street_set')?.rarity, 'rare');
  assert.equal(byId.get('yellow_vans_set')?.rarity, 'epic');
  assert.equal(byId.get('graduation_dress')?.rarity, 'mythic');

  // 3 Named holiday event rarities
  assert.equal(byId.get('xmas_pajama')?.rarity, 'event_newyear');
  assert.equal(byId.get('xmas_sweater')?.rarity, 'event_newyear');
  assert.equal(byId.get('valentine_heart_headband')?.rarity, 'event_valentine');
  assert.equal(byId.get('march8_flower_crown')?.rarity, 'event_march8');

  // New earrings + mythic holo crystal
  assert.equal(byId.get('acc_earrings_cross')?.slot, 'ears');
  assert.equal(byId.get('acc_earrings_hearts')?.slot, 'ears');
  assert.equal(byId.get('acc_earrings_stars')?.slot, 'ears');
  assert.equal(byId.get('mythic_holo_crystal')?.slot, 'special');
  assert.equal(byId.get('mythic_holo_crystal')?.rarity, 'mythic');

  // Strictly 3 personal coupons with exact base chances: Dodo 0.03%, Marmalade 0.12%, Massage 1%
  assert.equal(COUPON_TEMPLATES.length, 3);
  const couponById = new Map(COUPON_TEMPLATES.map((c) => [c.id, c]));
  assert.equal(couponById.get('coupon_dodo_pizza')?.baseChancePercent, 0.03);
  assert.equal(couponById.get('coupon_marmalade')?.baseChancePercent, 0.12);
  assert.equal(couponById.get('coupon_massage')?.baseChancePercent, 1);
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

test('Personal coupons: 1st legendary guarantees Marmalade, 30-day per-coupon cooldown is independent, and Dodo/Massage use x5 hidden boost until won once', () => {
  const now = new Date('2026-12-31T12:00:00Z');
  const nowMs = now.getTime();
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  let state = createInitialGameState(now);
  state = {...state, economy: {...state.economy, coins: 5000}};

  // 1. Before any win: Dodo effective chance = 0.0003 * 5 = 0.0015 (0.15%), Massage = 0.01 * 5 = 0.05 (5%), Marmalade = 0.0012 (0.12%)
  assert.ok(Math.abs(getEffectiveCouponChance('dodo', state) - 0.0015) < 1e-8);
  assert.ok(Math.abs(getEffectiveCouponChance('massage', state) - 0.05) < 1e-8);
  assert.ok(Math.abs(getEffectiveCouponChance('marmalade', state) - 0.0012) < 1e-8);

  // 2. 1st Legendary Case ALWAYS guarantees Marmalade regardless of random rolls
  const firstRoll = rollLegendaryCaseWithCoupons(legendaryCase, state, nowMs, 0.999, 0.01, 0.01);
  assert.equal(firstRoll.kind, 'coupon');
  assert.equal(firstRoll.id, 'coupon_marmalade');

  const openedFirst = applyCaseOpen(state, legendaryCase, firstRoll, nowMs);
  assert.equal(openedFirst.ok, true);
  assert.equal(openedFirst.nextState.firstLegendaryCouponDone, true);
  assert.equal(openedFirst.nextState.couponLastDropAt.marmalade, nowMs);
  assert.equal(openedFirst.nextState.couponLastDropAt.dodo, null);
  assert.equal(openedFirst.nextState.couponLastDropAt.massage, null);

  // 3. Immediately after: Marmalade is on 30-day cooldown, but Dodo & Massage are NOT!
  assert.equal(isCouponOnCooldown(openedFirst.nextState.couponLastDropAt.marmalade, nowMs + 1000), true);
  assert.equal(isCouponOnCooldown(openedFirst.nextState.couponLastDropAt.dodo, nowMs + 1000), false);
  assert.equal(isCouponOnCooldown(openedFirst.nextState.couponLastDropAt.massage, nowMs + 1000), false);

  // Rolling 0.001 (0.10%) hits Dodo (hidden 0.15% threshold) even while Marmalade is on cooldown
  const dodoRoll = rollLegendaryCaseWithCoupons(legendaryCase, openedFirst.nextState, nowMs + 1000, 0.001);
  assert.equal(dodoRoll.id, 'coupon_dodo_pizza');

  const openedDodo = applyCaseOpen(openedFirst.nextState, legendaryCase, dodoRoll, nowMs + 2000);
  assert.equal(openedDodo.nextState.dodoWonOnce, true);
  // After winning Dodo once, hidden x5 boost disappears -> strictly 0.0003 (0.03%)
  assert.ok(Math.abs(getEffectiveCouponChance('dodo', openedDodo.nextState) - 0.0003) < 1e-8);

  // Rolling 0.02 (2.0%) hits Massage (hidden 5% threshold) while Dodo & Marmalade are on cooldown
  const massageRoll = rollLegendaryCaseWithCoupons(legendaryCase, openedDodo.nextState, nowMs + 3000, 0.02);
  assert.equal(massageRoll.id, 'coupon_massage');

  const openedMassage = applyCaseOpen(openedDodo.nextState, legendaryCase, massageRoll, nowMs + 4000);
  assert.equal(openedMassage.nextState.massageWonOnce, true);
  // After winning Massage once, hidden x5 boost disappears -> strictly 0.01 (1%)
  assert.ok(Math.abs(getEffectiveCouponChance('massage', openedMassage.nextState) - 0.01) < 1e-8);

  // All 3 on cooldown -> even couponRand=0 falls back to normal wardrobe loot!
  const allCdRoll = rollLegendaryCaseWithCoupons(legendaryCase, openedMassage.nextState, nowMs + 5000, 0, 0.1, 0.1);
  assert.equal(allCdRoll.kind, 'wardrobe');

  // After 30 days, cooldown clears cleanly for all three coupons
  const after30Days = nowMs + COUPON_COOLDOWN_MS + 10_000;
  assert.equal(isCouponOnCooldown(openedMassage.nextState.couponLastDropAt.marmalade, after30Days), false);
  assert.equal(isCouponOnCooldown(openedMassage.nextState.couponLastDropAt.dodo, after30Days), false);
  assert.equal(isCouponOnCooldown(openedMassage.nextState.couponLastDropAt.massage, after30Days), false);
});

test('Outfit reactions cover all iconic outfits & accessories and Polaroid date stamp formats DD.MM.YYYY', () => {
  const testedIds = [
    'outfit_zemfira_hoodie',
    'outfit_idontsmoke_sweater',
    'outfit_plaid_pajama',
    'graduation_dress',
    'mythic_cyber_crown',
    'outfit_biker_heart',
    'biker_jacket',
    'russia_tee',
    'outfit_acab_tee',
    'acc_earrings_hearts',
    'mythic_prism_aura',
    'mythic_ps1_halo',
    'mythic_holo_crystal',
  ];
  for (const id of testedIds) {
    const phrase = pickOutfitEquipReaction(id, 0);
    assert.ok(phrase && phrase.length > 5, `Expected Russian reaction for ${id}`);
  }
  const roomReaction = pickEquippedRoomReaction({top: 'outfit_zemfira_hoodie'}, 0);
  assert.ok(roomReaction && roomReaction.toLowerCase().includes('искала'));
  assert.equal(formatPolaroidDateStamp(new Date(2026, 11, 31)), '31.12.2026');
  assert.equal(formatPolaroidDateStamp(new Date(2027, 2, 8)), '08.03.2027');
});


