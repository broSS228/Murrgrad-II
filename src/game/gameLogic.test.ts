import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BED_SPOTS,
  FUR_PRESETS,
  normalizeFurPresetId,
  PS2_LAYER_ANCHORS,
  PS2_STATIC_ASSETS,
  resolveKittenSprite,
} from '../config/assets';
import {FOOD_ITEMS, MARINA_COMPLIMENTS} from '../data/gameContent';
import {
  applyDogTapAction,
  applyFeedAction,
  applyIncomeMultiplier,
  applyPetAction,
  applyXpGain,
  buildCustomTintFilter,
  calculateTimeDecay,
  createDefaultAppearance,
  createInitialGameState,
  DOG_DAILY_COIN_REWARD,
  getIncomeMultiplier,
  hydrateGameState,
  INITIAL_COINS,
  isNightHour,
  PET_COIN_COOLDOWN_MS,
  PET_DAILY_COIN_CAP,
  pickNextCompliment,
  resolveKittenMood,
  STARTER_COMMON_CASES,
  STARTER_LEGENDARY_CASES,
  updateDailyStreak,
  xpForNextLevel,
} from './gameLogic';

test('initial state starts with 250 coins, 0 pre-granted cases (starter pack inside 3 NY gift boxes), valid stats, and CRT enabled', () => {
  const state = createInitialGameState(new Date('2026-06-15T14:00:00'));
  assert.equal(state.economy.coins, INITIAL_COINS);
  assert.equal(state.economy.coins, 250);
  assert.equal(state.caseInventory.common, 0);
  assert.equal(state.caseInventory.legendary, 0);
  assert.equal(state.economy.freeCases.common_case, 0);
  assert.equal(state.economy.freeCases.legendary_case, 0);
  assert.equal(state.starterCasesGranted, true);
  assert.deepEqual(state.nyGiftBoxesClaimed, {red: false, purple: false, gold: false});
  assert.equal(state.nyStarterPackPending, true);
  assert.equal(STARTER_COMMON_CASES, 5);
  assert.equal(STARTER_LEGENDARY_CASES, 2);
  assert.equal(state.progression.friendshipLevel, 1);
  assert.equal(state.progression.streakDays, 1);
  assert.equal(state.preferences.activeRoom, 'marina');
  assert.equal(state.preferences.crtEnabled, true);
  assert.equal(state.preferences.ps1Mode, true);
  assert.deepEqual(PS2_LAYER_ANCHORS.chokerHeart, {left: 50, top: 48.4, width: 21.4});
  assert.deepEqual(PS2_LAYER_ANCHORS.winterBeanie, {left: 50, top: 15.2, width: 31.5});
});

test('petting increases mood/XP, respects 10s coin cooldown and 25/day coin cap', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const t0 = new Date('2026-06-15T14:00:00').getTime();

  // First pet awards 1 coin when rand >= 0.38
  const res1 = applyPetAction(initial, 0.9, t0);
  assert.equal(res1.coinDropped, true);
  assert.equal(res1.coinsAwarded, 1);
  assert.equal(res1.nextState.economy.coins, 251);
  assert.equal(res1.nextState.stats.mood, Math.min(100, initial.stats.mood + 3));
  assert.equal(res1.nextState.progression.totalPets, 1);

  // Within 10s cooldown -> mood/XP/pets still rise, zero coins dropped
  const resTooSoon = applyPetAction(res1.nextState, 0.1, t0 + 3_000);
  assert.equal(resTooSoon.coinDropped, false);
  assert.equal(resTooSoon.coinsAwarded, 0);
  assert.equal(resTooSoon.nextState.economy.coins, 251);
  assert.equal(resTooSoon.nextState.progression.totalPets, 2);

  // After 10s cooldown -> awards 2 coins when rand < 0.38
  const res2 = applyPetAction(resTooSoon.nextState, 0.1, t0 + PET_COIN_COOLDOWN_MS + 100);
  assert.equal(res2.coinDropped, true);
  assert.equal(res2.coinsAwarded, 2);
  assert.equal(res2.nextState.economy.coins, 253);

  // Daily cap at 25 coins/day strictly enforced
  const nearCapState = {
    ...res2.nextState,
    economy: {
      ...res2.nextState.economy,
      petCoinsEarnedToday: PET_DAILY_COIN_CAP - 1,
      petCoinsDateKey: '2026-06-15',
      lastPetCoinAt: 0,
    },
  };
  const capped = applyPetAction(nearCapState, 0.1, t0 + PET_COIN_COOLDOWN_MS * 3);
  assert.equal(capped.coinDropped, true);
  assert.equal(capped.coinsAwarded, 1);
  assert.equal(capped.nextState.economy.petCoinsEarnedToday, PET_DAILY_COIN_CAP);

  const afterCap = applyPetAction(capped.nextState, 0.1, t0 + PET_COIN_COOLDOWN_MS * 5);
  assert.equal(afterCap.coinDropped, false);
  assert.equal(afterCap.coinsAwarded, 0);
});

test('doggy tap gives +5 mood with cooldown and +5 coins once per day', () => {
  const dayStart = new Date('2026-06-15T14:00:00');
  const t0 = dayStart.getTime();
  const initial = createInitialGameState(dayStart);
  const first = applyDogTapAction(initial, t0);
  assert.equal(first.triggered, true);
  assert.equal(first.moodGain, 5);
  assert.equal(first.coinsAwarded, DOG_DAILY_COIN_REWARD);
  assert.equal(first.nextState.economy.coins, initial.economy.coins + DOG_DAILY_COIN_REWARD);
  assert.equal(first.nextState.stats.mood, initial.stats.mood + 5);

  const tooSoon = applyDogTapAction(first.nextState, t0 + 1_000);
  assert.equal(tooSoon.triggered, false);
  assert.equal(tooSoon.coinsAwarded, 0);

  // After mood cooldown on the same day -> mood triggers, NO second coin reward
  const afterCooldown = applyDogTapAction(first.nextState, t0 + 6_000);
  assert.equal(afterCooldown.triggered, true);
  assert.equal(afterCooldown.coinsAwarded, 0);
  assert.equal(afterCooldown.nextState.economy.coins, first.nextState.economy.coins);
});

test('feeding deducts coins, applies stat bonuses, and rejects when coins insufficient', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const hitFood = FOOD_ITEMS.find((f) => f.id === 'pelmeni_smetana')!;
  const res = applyFeedAction(initial, hitFood, 20_000);

  assert.equal(res.ok, true);
  assert.equal(res.nextState.economy.coins, 250 - hitFood.price);
  assert.equal(res.nextState.stats.hunger, 100);
  assert.equal(res.nextState.stats.mood, 100);

  const brokeState = {...initial, economy: {...initial.economy, coins: 10}};
  const failRes = applyFeedAction(brokeState, hitFood, 20_000);
  assert.equal(failRes.ok, false);
  assert.equal(failRes.reason, 'not_enough_coins');
  assert.equal(failRes.nextState.economy.coins, 10);
});

test('kitten never dies: low hunger or mood makes kitten sulky', () => {
  const initial = createInitialGameState(new Date('2026-06-15T14:00:00'));
  const hungryState = {
    ...initial,
    stats: {hunger: 15, mood: 75, energy: 80},
  };
  assert.equal(resolveKittenMood(hungryState, null), 'sulky');

  // Extreme time decay floors at 0 and stays sulky (no game over)
  const decayed = calculateTimeDecay(initial, initial.lastUpdatedAt + 1000 * 60 * 60 * 48);
  assert.ok(decayed.stats.hunger >= 0);
  assert.ok(decayed.stats.mood >= 0);
});

test('daily streak increments on consecutive day and resets after gap', () => {
  const day1 = createInitialGameState(new Date('2026-06-15T12:00:00'));
  const day2 = updateDailyStreak(day1, new Date('2026-06-16T09:00:00'));
  assert.equal(day2.progression.streakDays, 2);

  const day5 = updateDailyStreak(day2, new Date('2026-06-20T09:00:00'));
  assert.equal(day5.progression.streakDays, 1);
});

test('XP leveling curve, progressive income multiplier (up to x2.00 for games & petting only), and Day/Night clock helper', () => {
  assert.equal(xpForNextLevel(1), 120);
  assert.equal(xpForNextLevel(2), 209);
  const lvl = applyXpGain(1, 110, 20);
  assert.equal(lvl.friendshipLevel, 2);
  assert.equal(lvl.leveledUp, true);
  assert.equal(lvl.xp, 10);

  assert.equal(getIncomeMultiplier(1), 1.0);
  assert.equal(getIncomeMultiplier(5), 1.2);
  assert.equal(getIncomeMultiplier(10), 1.45);
  assert.equal(getIncomeMultiplier(15), 1.7);
  assert.equal(getIncomeMultiplier(20), 1.95);
  assert.equal(getIncomeMultiplier(21), 2.0);
  assert.equal(getIncomeMultiplier(45), 2.0);

  assert.equal(applyIncomeMultiplier(100, 1), 100);
  assert.equal(applyIncomeMultiplier(100, 5), 120);
  assert.equal(applyIncomeMultiplier(100, 21), 200);
  assert.equal(applyIncomeMultiplier(100, 50), 200);

  // Level 21 (×2.00): petting scales coins, but dog tap stays fixed at base DOG_DAILY_COIN_REWARD
  const dayStart = new Date('2026-06-15T14:00:00');
  const lvl21 = {
    ...createInitialGameState(dayStart),
    progression: {...createInitialGameState(dayStart).progression, friendshipLevel: 21},
  };
  const petScaled = applyPetAction(lvl21, 0.1, dayStart.getTime());
  assert.equal(petScaled.multiplier, 2.0);
  assert.equal(petScaled.coinsAwarded, 4); // base 2 × 2.0

  const dogFixed = applyDogTapAction(lvl21, dayStart.getTime());
  assert.equal(dogFixed.multiplier, 1);
  assert.equal(dogFixed.coinsAwarded, DOG_DAILY_COIN_REWARD);

  assert.equal(isNightHour(new Date('2026-06-15T22:30:00')), true);
  assert.equal(isNightHour(new Date('2026-06-15T04:15:00')), true);
  assert.equal(isNightHour(new Date('2026-06-15T13:00:00')), false);
});

test('legacy save without starterCasesGranted receives +5 common & +2 legendary cases exactly once', () => {
  const legacySave = {
    schemaVersion: 4,
    economy: {coins: 420, freeCases: {common_case: 1, legendary_case: 0}},
  };
  const migrated = hydrateGameState(legacySave);
  assert.equal(migrated.starterCasesGranted, true);
  assert.equal(migrated.economy.coins, 420);
  assert.equal(migrated.caseInventory.common, 6); // 1 existing + 5 starter
  assert.equal(migrated.caseInventory.legendary, 2); // 0 existing + 2 starter

  // Hydrating again does NOT grant starter pack a second time
  const rehydrated = hydrateGameState(migrated);
  assert.equal(rehydrated.caseInventory.common, 6);
  assert.equal(rehydrated.caseInventory.legendary, 2);
});

test('compliments array has 20 entries and avoids immediate repeats', () => {
  assert.equal(MARINA_COMPLIMENTS.length, 20);
  const first = pickNextCompliment(MARINA_COMPLIMENTS, -1, 0.25);
  const second = pickNextCompliment(MARINA_COMPLIMENTS, first.index, 0.25);
  assert.notEqual(first.index, second.index);
  assert.ok(second.text.length > 10);
});

test('5 real PNG fur presets use zero CSS filter and resolve real sprites + sleep pose', () => {
  assert.equal(FUR_PRESETS.length, 5);
  for (const preset of FUR_PRESETS) {
    assert.equal(preset.filter, 'none');
    assert.ok(preset.sprite.length > 0);
  }

  assert.equal(normalizeFurPresetId('panther'), 'black');
  assert.equal(normalizeFurPresetId('snow'), 'white');
  assert.equal(normalizeFurPresetId('smoke'), 'grey');
  assert.equal(normalizeFurPresetId('cream'), 'siamese');
  assert.equal(normalizeFurPresetId('unknown_id'), 'ginger');

  const siameseStanding = resolveKittenSprite('normal', {}, {}, 'siamese');
  assert.equal(siameseStanding.src, PS2_STATIC_ASSETS.kittenSiamese);
  assert.equal(siameseStanding.isBasePs2Kitten, true);
  assert.equal(siameseStanding.isCurledSleepSprite, false);

  const sleeping = resolveKittenSprite('sleep', {top: 'thrasher_racing'}, {}, 'black');
  assert.equal(sleeping.src, PS2_STATIC_ASSETS.kittenSleep);
  assert.equal(sleeping.isCurledSleepSprite, true);

  assert.deepEqual(BED_SPOTS.marina, {left: '77%', bottom: '33%', scale: 0.39});
  assert.deepEqual(BED_SPOTS.catboy, {left: '75%', bottom: '35%', scale: 0.44});
});

test('custom tint filter defaults to none and hydrates legacy fur presets safely', () => {
  const def = createDefaultAppearance();
  assert.equal(buildCustomTintFilter(def), 'none');
  assert.equal(
    buildCustomTintFilter({...def, customTintEnabled: true, customHue: 18, customSaturate: 110}),
    'hue-rotate(18deg) saturate(110%)',
  );

  const hydrated = hydrateGameState({
    appearance: {furPresetId: 'panther', customTintEnabled: true, customHue: 999},
  });
  assert.equal(hydrated.appearance.furPresetId, 'black');
  assert.equal(hydrated.appearance.customHue, 30);
});

test('hydrateGameState recovers cleanly from corrupted NaN coins, bad dates, and malformed coupons', () => {
  const now = new Date('2026-07-01T14:00:00');
  const hydrated = hydrateGameState(
    {
      stats: {hunger: Number.NaN, mood: -50, energy: 999},
      economy: {coins: Number.NaN, totalEarnedCoins: -100},
      progression: {
        friendshipLevel: -5,
        xp: Number.POSITIVE_INFINITY,
        streakDays: Number.NaN,
        lastVisitDate: 'not-a-date',
        totalPets: -3,
        totalFeeds: Number.NaN,
      },
      coupons: [
        null,
        {id: '', title: 'bad'},
        {id: 'c1', title: 'Валидный купон', rarity: 'invalid_rarity', used: 1},
      ],
    },
    now,
  );

  assert.equal(hydrated.stats.hunger, 0);
  assert.equal(hydrated.stats.mood, 0);
  assert.equal(hydrated.stats.energy, 100);
  assert.equal(hydrated.economy.coins, INITIAL_COINS);
  assert.equal(hydrated.economy.totalEarnedCoins, 0);
  assert.equal(hydrated.progression.friendshipLevel, 1);
  assert.equal(hydrated.progression.xp, 12);
  assert.equal(hydrated.progression.streakDays, 1);
  assert.equal(hydrated.progression.lastVisitDate, '2026-07-01');
  assert.equal(hydrated.coupons.length, 1);
  assert.equal(hydrated.coupons[0].rarity, 'rare');
  assert.equal(hydrated.coupons[0].used, true);

  // Verify PS1 WebP room backdrops are statically wired
  assert.match(PS2_STATIC_ASSETS.roomMarina, /room-marina-ps1\.webp/);
  assert.match(PS2_STATIC_ASSETS.roomBoy, /room-boy-ps1\.webp/);
});

test('hydrateGameState migrates legacy outfit/glasses IDs, prunes removed SVG items, and resets old calibrationVersion', () => {
  const hydrated = hydrateGameState({
    ownedItems: ['black_zip', 'oversize_sweater', 'y2k_glasses', 'cat_crown', 'garnet_ring'],
    equipped: {
      top: 'black_zip',
      head: 'y2k_glasses',
      special: 'garnet_ring',
    },
    layerCalibration: {
      face: {x: 8, y: -5, scale: 1.3},
      head: {x: 4, y: 6, scale: 1.2},
    },
    appearance: {
      furPresetId: 'white',
      customFurColor: '#C084FC',
      earringSide: 'left',
    },
  });

  assert.ok(hydrated.ownedItems.includes('black_zip_hoodie'));
  assert.ok(hydrated.ownedItems.includes('pink_sweater'));
  assert.equal(hydrated.ownedItems.includes('cat_crown'), false);
  assert.equal(hydrated.ownedItems.includes('garnet_ring'), false);
  assert.equal(hydrated.equipped.top, 'black_zip_hoodie');
  assert.equal(hydrated.equipped.face, 'y2k_glasses');
  assert.equal(hydrated.equipped.head, undefined);
  assert.equal(hydrated.equipped.special, undefined);
  assert.equal(hydrated.appearance.customFurColor, '#C084FC');
  assert.equal(hydrated.appearance.earringSide, 'left');
  // Legacy calibration without current version resets cleanly to defaults
  assert.deepEqual(hydrated.layerCalibration.face, {x: 0, y: 0, scale: 1});
  assert.deepEqual(hydrated.layerCalibration.head, {x: 0, y: 0, scale: 1});

  // Fresh calibration with current calibrationVersion is preserved
  const freshCal = hydrateGameState({
    calibrationVersion: hydrated.calibrationVersion,
    layerCalibration: {
      head: {x: 2, y: -1, scale: 1.05},
    },
  });
  assert.deepEqual(freshCal.layerCalibration.head, {x: 2, y: -1, scale: 1.05});

  const invalid = hydrateGameState({
    appearance: {
      customFurColor: 'not-hex',
      earringSide: 'invalid-side',
    },
  });
  assert.equal(invalid.appearance.customFurColor, null);
  assert.equal(invalid.appearance.earringSide, 'both');

  // Legacy v2 save with ps1Mode: false migrates to crtEnabled: true
  const migratedFromV2 = hydrateGameState({
    schemaVersion: 2,
    preferences: {ps1Mode: false},
  });
  assert.equal(migratedFromV2.schemaVersion, 4);
  assert.equal(migratedFromV2.preferences.crtEnabled, true);
  assert.equal(migratedFromV2.preferences.ps1Mode, true);

  // Current v3 save preserves explicit user toggle crtEnabled: false and defaults 5 experimental prefs
  const explicitCrtOff = hydrateGameState({
    schemaVersion: 3,
    preferences: {crtEnabled: false, ps1Mode: false},
    coupons: [
      {id: 'old-spicy', itemId: 'coupon_truth_dare_18', title: 'Old', rarity: 'rare', used: false},
      {id: 'warm-1', itemId: 'coupon_massage', title: 'Массаж', rarity: 'rare', used: false},
    ],
  });
  assert.equal(explicitCrtOff.preferences.crtEnabled, false);
  assert.equal(explicitCrtOff.preferences.ps1Mode, false);
  assert.equal(explicitCrtOff.preferences.vertexWobble, false);
  assert.equal(explicitCrtOff.preferences.dithering16Bit, false);
  assert.equal(explicitCrtOff.preferences.crtCurvatureRgb, false);
  assert.equal(explicitCrtOff.preferences.dualshockHaptics, true);
  assert.equal(explicitCrtOff.preferences.turboCases, false);
  assert.equal(explicitCrtOff.coupons.length, 1);
  assert.equal(explicitCrtOff.coupons[0].itemId, 'coupon_massage');
});


