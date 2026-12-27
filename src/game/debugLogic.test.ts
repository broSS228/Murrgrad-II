import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceDevModeSequence,
  DEBUG_ACCESS_KEY,
  getGameDate,
  isValidDebugKey,
  recordDebugTap,
  setDebugSimulatedDate,
} from '../config/debug';
import {CASES, COUPON_TEMPLATES, DECOR_ITEMS, WARDROBE_ITEMS} from '../data/stage2Content';
import {createInitialGameState} from './gameLogic';
import {
  debugAddCoins,
  debugAddLevel,
  debugAddStreakDays,
  debugClearCaseInventory,
  debugClearUsedCouponStamps,
  debugFactoryReset,
  debugGrantCoupon,
  debugGrantFreeCase,
  debugLockAllWardrobe,
  debugSetAllStats100,
  debugSetCoins,
  debugSetSulkyStats,
  debugSetZeroEnergy,
  debugToggleOwnedItem,
  debugUnlockAllWardrobe,
  rollDebugLegendaryLoot,
  rollDebugMythicLoot,
} from './debugLogic';

test('debug access key and 7-tap / devmode triggers work silently until exact match', () => {
  assert.equal(isValidDebugKey(DEBUG_ACCESS_KEY), true);
  assert.equal(isValidDebugKey('wrong-key'), false);

  let stamps: number[] = [];
  for (let i = 0; i < 6; i++) {
    const res = recordDebugTap(stamps, 1000 + i * 300);
    assert.equal(res.unlocked, false);
    stamps = res.nextTimestamps;
  }
  // 7th tap within 4s unlocks
  const seventh = recordDebugTap(stamps, 1000 + 6 * 300);
  assert.equal(seventh.unlocked, true);
  assert.equal(seventh.nextTimestamps.length, 0);

  // Taps outside 4s window expire
  const stale = recordDebugTap([1000, 1200, 1400, 1600, 1800, 2000], 7000);
  assert.equal(stale.unlocked, false);
  assert.equal(stale.nextTimestamps.length, 1);

  // Keyboard sequence `devmode`
  let buf = '';
  for (const ch of 'xxdevmod') {
    const step = advanceDevModeSequence(buf, ch);
    assert.equal(step.matched, false);
    buf = step.nextBuffer;
  }
  const done = advanceDevModeSequence(buf, 'e');
  assert.equal(done.matched, true);
});

test('getGameDate simulator overrides calendar date and resets to real date', () => {
  const realNow = new Date('2026-06-15T14:30:00');
  setDebugSimulatedDate('2026-02-14');
  const sim = getGameDate(realNow);
  assert.equal(sim.getFullYear(), 2026);
  assert.equal(sim.getMonth(), 1); // Feb
  assert.equal(sim.getDate(), 14);
  assert.equal(sim.getHours(), 14);

  setDebugSimulatedDate(null);
  const back = getGameDate(realNow);
  assert.equal(back.getMonth(), 5); // June
  assert.equal(back.getDate(), 15);
});

test('debug coins, stats, level, and streak transforms work accurately', () => {
  const base = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const plus1000 = debugAddCoins(base, 1000);
  assert.equal(plus1000.economy.coins, 1250);

  const exact = debugSetCoins(plus1000, 777);
  assert.equal(exact.economy.coins, 777);

  const sulky = debugSetSulkyStats(exact);
  assert.equal(sulky.stats.hunger, 10);
  assert.equal(sulky.stats.mood, 10);

  const tired = debugSetZeroEnergy(sulky);
  assert.equal(tired.stats.energy, 0);

  const full = debugSetAllStats100(tired);
  assert.deepEqual(full.stats, {hunger: 100, mood: 100, energy: 100});

  const leveled = debugAddLevel(debugAddStreakDays(full, 10), 1);
  assert.equal(leveled.progression.friendshipLevel, 2);
  assert.equal(leveled.progression.streakDays, 11);
});

test('debug wardrobe unlock/lock, coupon grant/unstamp, legendary roll, and factory reset', () => {
  const base = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const unlocked = debugUnlockAllWardrobe(base);
  assert.ok(unlocked.ownedItems.length >= WARDROBE_ITEMS.length + DECOR_ITEMS.length);

  const locked = debugLockAllWardrobe({...unlocked, equipped: {top: 'thrasher_racing'}});
  assert.equal(locked.ownedItems.length, 0);
  assert.deepEqual(locked.equipped, {});

  // Grant coupon and clear used stamps
  const granted = debugGrantCoupon(locked, COUPON_TEMPLATES[0], 5000);
  assert.equal(granted.nextState.coupons.length, 1);
  const usedState = {
    ...granted.nextState,
    coupons: granted.nextState.coupons.map((c) => ({...c, used: true, usedAt: '2026-06-15T16:00:00Z'})),
  };
  const unstamped = debugClearUsedCouponStamps(usedState);
  assert.equal(unstamped.coupons[0].used, false);
  assert.equal(unstamped.coupons[0].usedAt, undefined);

  // Forced legendary & mythic rolls
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  const commonCase = CASES.find((c) => c.id === 'common_case')!;
  assert.equal(rollDebugLegendaryLoot(legendaryCase, 0.2).rarity, 'legendary');
  assert.equal(rollDebugLegendaryLoot(commonCase, 0.2).rarity, 'epic');
  assert.equal(rollDebugMythicLoot(legendaryCase, 0.2).rarity, 'mythic');

  // Grant free case tokens (fresh save starts with 0 legendary -> +2 = 2) and clear case stock
  const withFree = debugGrantFreeCase(unstamped, 'legendary_case', 2);
  assert.equal(withFree.economy.freeCases.legendary_case, 2);
  assert.equal(withFree.caseInventory.legendary, 2);

  const clearedCases = debugClearCaseInventory(withFree);
  assert.equal(clearedCases.caseInventory.common, 0);
  assert.equal(clearedCases.caseInventory.legendary, 0);
  assert.equal(clearedCases.economy.freeCases.common_case, 0);
  assert.equal(clearedCases.economy.freeCases.legendary_case, 0);

  // Granular skin toggle: grant item, equip it, then remove -> auto-unequips
  const toggledOn = debugToggleOwnedItem(locked, 'biker_jacket');
  assert.equal(toggledOn.granted, true);
  assert.equal(toggledOn.nextState.ownedItems.includes('biker_jacket'), true);

  const equippedJacket = {
    ...toggledOn.nextState,
    equipped: {...toggledOn.nextState.equipped, top: 'biker_jacket'},
  };
  const toggledOff = debugToggleOwnedItem(equippedJacket, 'biker_jacket');
  assert.equal(toggledOff.granted, false);
  assert.equal(toggledOff.nextState.ownedItems.includes('biker_jacket'), false);
  assert.equal(toggledOff.nextState.equipped.top, undefined);

  // Factory reset with & without calibration preservation
  const calibrated = {
    ...unlocked,
    economy: {...unlocked.economy, coins: 9999, totalEarnedCoins: 9999},
    layerCalibration: {
      ...unlocked.layerCalibration,
      top: {x: 3.5, y: -2, scale: 1.12},
    },
  };
  const resetKeepCal = debugFactoryReset(calibrated, true, new Date('2026-06-15T14:00:00'));
  assert.equal(resetKeepCal.economy.coins, 250);
  assert.deepEqual(resetKeepCal.layerCalibration.top, {x: 3.5, y: -2, scale: 1.12});

  const resetAll = debugFactoryReset(calibrated, false, new Date('2026-06-15T14:00:00'));
  assert.deepEqual(resetAll.layerCalibration.top, {x: 0, y: 0, scale: 1});
});

test('all 27 real PS1/PS2 PNG items + 3 wearable mythics + 2 event head accessories (32 total) are in Wardrobe and Debug Unlock', () => {
  const requiredIds = [
    'thrasher_racing',
    'black_zip_hoodie',
    'biker_jacket',
    'plaid_flannel',
    'pink_sweater',
    'y2k_street_set',
    'russia_tee',
    'striped_outfit',
    'grey_longsleeve',
    'adidas_track',
    'yellow_vans_set',
    'xmas_sweater',
    'xmas_pajama',
    'red_adidas',
    'graduation_dress',
    'spike_choker',
    'heart_choker',
    'chain_layered_cross',
    'pendant_bee',
    'pendant_cord_stone',
    'cross_earrings',
    'y2k_glasses',
    'glasses_pink_y2k',
    'glasses_round_red',
    'glasses_square_black',
    'winter_beanie',
    'black_cap',
    'mythic_ps1_halo',
    'mythic_prism_aura',
    'mythic_cyber_crown',
  ];
  const removedSvgIds = ['thrasher_hoodie', 'garnet_ring', 'cat_crown', 'marina_item_1', 'marina_item_2', 'marina_item_3'];

  assert.equal(WARDROBE_ITEMS.length, 32);

  const base = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const unlocked = debugUnlockAllWardrobe(base);
  const allCaseLootIds = new Set(CASES.flatMap((c) => c.loot.map((p) => p.id)));

  for (const id of requiredIds) {
    assert.ok(WARDROBE_ITEMS.some((w) => w.id === id), `WARDROBE_ITEMS missing ${id}`);
    assert.ok(unlocked.ownedItems.includes(id), `debugUnlockAllWardrobe missing ${id}`);
    assert.ok(allCaseLootIds.has(id), `Cases missing ${id}`);
  }
  for (const removedId of removedSvgIds) {
    assert.equal(WARDROBE_ITEMS.some((w) => w.id === removedId), false, `SVG item should be removed: ${removedId}`);
    assert.equal(allCaseLootIds.has(removedId), false, `SVG item should not drop in cases: ${removedId}`);
  }

  assert.equal(WARDROBE_ITEMS.some((w) => w.id === 'valentine_heart_headband'), true);
  assert.equal(unlocked.ownedItems.includes('valentine_heart_headband'), true);
  assert.equal(allCaseLootIds.has('valentine_heart_headband'), false);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'valentine_heart_headband')!.slot, 'head');

  assert.equal(WARDROBE_ITEMS.some((w) => w.id === 'march8_flower_crown'), true);
  assert.equal(unlocked.ownedItems.includes('march8_flower_crown'), true);
  assert.equal(allCaseLootIds.has('march8_flower_crown'), false);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'march8_flower_crown')!.slot, 'head');

  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'y2k_glasses')!.slot, 'face');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'glasses_pink_y2k')!.slot, 'face');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'glasses_round_red')!.slot, 'face');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'glasses_square_black')!.slot, 'face');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'winter_beanie')!.slot, 'head');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'black_cap')!.slot, 'head');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'heart_choker')!.slot, 'neck');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'chain_layered_cross')!.slot, 'neck');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'pendant_bee')!.slot, 'neck');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'pendant_cord_stone')!.slot, 'neck');
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'y2k_street_set')!.coversLegs, true);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'yellow_vans_set')!.coversFeet, true);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'yellow_vans_set')!.shortSleeves, true);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'graduation_dress')!.shortSleeves, true);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'graduation_dress')!.coversLegs, true);
  assert.equal(WARDROBE_ITEMS.find((w) => w.id === 'graduation_dress')!.coversFeet, false);
});

