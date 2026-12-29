import assert from 'node:assert/strict';
import test from 'node:test';
import {CASES} from '../data/stage2Content';
import {
  appendUniqueId,
  applyDogTapAction,
  BACKUP_STORAGE_KEY,
  createInitialGameState,
  DOG_DAILY_COIN_REWARD,
  loadStateFromStorage,
  migrateSave,
  STORAGE_KEY,
  updateDailyStreak,
  wipeAllSaveStorage,
  type StorageLike,
} from './gameLogic';
import {
  applyClaimMarch8Reward,
  applyCollectMarch8Tulip,
  MARCH8_TULIPS,
} from './march8Event';
import {
  applyClaimNyGiftBox,
  applyCompleteNyWelcome,
  canShowNyWelcome,
  NY_GIFT_RED_FALLBACK_COINS,
  NY_WELCOME_GIFT_ID,
  NY_WELCOME_OUTFIT_IDS,
  resolveEventTheme,
  shouldShowNyGiftsButton,
} from './newYearEvent';
import {decodeSaveCode, encodeSaveCode} from './saveBackup';
import {
  applyCaseOpen,
  applyConsumeCaseFromInventory,
  rollLegendaryCaseWithCoupons,
} from './stage2Logic';
import {
  applyClaimAchievement,
  applyClaimDailyReward,
  applyClaimHolidayGift,
  applyReadDailyLetter,
} from './stage3Logic';
import {applyClaimValentineDay} from './valentineEvent';

function createMemoryStorage(): StorageLike & {map: Map<string, string>} {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('NY Welcome modal & NY gift boxes NEVER appear or grant outside NY dates (e.g. July 15, Feb 14, March 8)', () => {
  const july15 = new Date('2026-07-15T12:00:00');
  const feb14 = new Date('2026-02-14T12:00:00');
  const mar8 = new Date('2026-03-08T12:00:00');
  const state = createInitialGameState(july15);

  for (const dt of [july15, feb14, mar8]) {
    const theme = resolveEventTheme(dt, 'auto');
    assert.notEqual(theme, 'newyear');
    assert.equal(canShowNyWelcome(state, theme), false);
    assert.equal(shouldShowNyGiftsButton(state, theme), false);

    const welcomeRes = applyCompleteNyWelcome(state, theme, dt.getTime());
    assert.equal(welcomeRes.ok, false);
    assert.equal(welcomeRes.reason, 'outside_event_window');
    assert.equal(welcomeRes.nextState.nyWelcomeClaimed, false);
    assert.equal(welcomeRes.nextState.ownedItems.includes('xmas_pajama'), false);

    const boxRes = applyClaimNyGiftBox(state, 'red', dt.getTime(), {activeEventTheme: theme});
    assert.equal(boxRes.ok, false);
    assert.equal(boxRes.reason, 'outside_event_window');
    assert.equal(boxRes.nextState.nyGiftBoxesClaimed.red, false);
  }
});

test('NY Welcome is strictly one-time, idempotent, deduplicates ownedItems, and never duplicates Red Box outfits', () => {
  const dec31 = new Date('2026-12-31T20:00:00');
  const theme = resolveEventTheme(dec31, 'auto');
  assert.equal(theme, 'newyear');

  const initial = createInitialGameState(dec31);
  assert.equal(canShowNyWelcome(initial, theme), true);

  const first = applyCompleteNyWelcome(initial, theme, dec31.getTime());
  assert.equal(first.ok, true);
  assert.equal(first.nextState.nyWelcomeShown, true);
  assert.equal(first.nextState.nyWelcomeClaimed, true);
  assert.ok(first.nextState.claimedGiftIds.includes(NY_WELCOME_GIFT_ID));
  for (const id of NY_WELCOME_OUTFIT_IDS) {
    assert.equal(
      first.nextState.ownedItems.filter((item) => item === id).length,
      1,
      `ownedItems must contain ${id} strictly once`,
    );
  }

  // Repeat call is rejected cleanly with 0 mutations
  assert.equal(canShowNyWelcome(first.nextState, theme), false);
  const second = applyCompleteNyWelcome(first.nextState, theme, dec31.getTime() + 100);
  assert.equal(second.ok, false);
  assert.equal(second.reason, 'already_claimed');
  assert.deepEqual(second.nextState.ownedItems, first.nextState.ownedItems);

  // Opening Red Box after NY Welcome awards fallback coins instead of duplicating xmas_pajama/xmas_sweater
  const redBox = applyClaimNyGiftBox(first.nextState, 'red', dec31.getTime() + 200, {
    activeEventTheme: theme,
  });
  assert.equal(redBox.ok, true);
  assert.equal(redBox.unlockedItemId, undefined);
  assert.equal(redBox.coinsAwarded, NY_GIFT_RED_FALLBACK_COINS);
  assert.ok(redBox.nextState.claimedGiftIds.includes('ny_box_red'));

  // Double-tap on Red Box is rejected
  const redBoxDup = applyClaimNyGiftBox(redBox.nextState, 'red', dec31.getTime() + 250, {
    activeEventTheme: theme,
  });
  assert.equal(redBoxDup.ok, false);
  assert.equal(redBoxDup.alreadyClaimed, true);
  assert.equal(redBoxDup.nextState.economy.coins, redBox.nextState.economy.coins);
});

test('Valentine (Feb 12-15) and March 8 (Mar 7-9) enforce strict date windows and block duplicate claims', () => {
  const july15 = new Date('2026-07-15T12:00:00');
  const mar8 = new Date('2026-03-08T12:00:00');
  const feb14 = new Date('2026-02-14T12:00:00');

  let state = createInitialGameState(july15);

  // Outside Feb 12-15 -> Valentine locked
  const valOutside = applyClaimValentineDay(state, 'd14', july15, false, july15.getTime());
  assert.equal(valOutside.ok, false);
  assert.equal(valOutside.reason, 'locked');

  // Inside Feb 14 -> d14 succeeds once, duplicate rejected
  const valInside = applyClaimValentineDay(state, 'd14', feb14, false, feb14.getTime());
  assert.equal(valInside.ok, true);
  assert.ok(valInside.nextState.claimedGiftIds.includes('valentine_d14'));
  const valDup = applyClaimValentineDay(valInside.nextState, 'd14', feb14, false, feb14.getTime() + 50);
  assert.equal(valDup.ok, false);
  assert.equal(valDup.reason, 'already_claimed');

  // Outside March 7-9 -> March 8 tulips & prize rejected
  const tulipOutside = applyCollectMarch8Tulip(state, 'boy_window', july15.getTime(), {
    activeEventTheme: resolveEventTheme(july15, 'auto'),
    gameDate: july15,
  });
  assert.equal(tulipOutside.ok, false);
  assert.equal(tulipOutside.reason, 'outside_event_window');

  // Inside March 8 -> collect all 8 tulips and claim prize strictly once
  const marTheme = resolveEventTheme(mar8, 'auto');
  assert.equal(marTheme, 'march8');
  for (const tulip of MARCH8_TULIPS) {
    const res = applyCollectMarch8Tulip(state, tulip.id, mar8.getTime(), {
      activeEventTheme: marTheme,
      gameDate: mar8,
    });
    assert.equal(res.ok, true);
    state = res.nextState;
  }

  // Attempting to claim March 8 prize after switching back to July 15 is rejected
  const prizeOutside = applyClaimMarch8Reward(state, july15.getTime(), {
    activeEventTheme: 'default',
    gameDate: july15,
  });
  assert.equal(prizeOutside.ok, false);
  assert.equal(prizeOutside.reason, 'outside_event_window');

  // Claim inside March 8 succeeds once, second tap rejected
  const prizeInside = applyClaimMarch8Reward(state, mar8.getTime(), {
    activeEventTheme: marTheme,
    gameDate: mar8,
  });
  assert.equal(prizeInside.ok, true);
  assert.ok(prizeInside.nextState.claimedGiftIds.includes('march8_bouquet'));

  const prizeDup = applyClaimMarch8Reward(prizeInside.nextState, mar8.getTime() + 100, {
    activeEventTheme: marTheme,
    gameDate: mar8,
  });
  assert.equal(prizeDup.ok, false);
  assert.equal(prizeDup.reason, 'already_claimed');
});

test('Easter eggs (Teddy, Doggy, Polaroid), Mail daily/holiday letters, Daily Rewards, and Streak cannot be farmed', () => {
  const day1 = new Date('2026-07-15T12:00:00');
  let state = createInitialGameState(day1);

  // 1. Sleeping doggy: +5 coins once per day + secret achievement (+50) strictly once
  const dog1 = applyDogTapAction(state, day1.getTime());
  assert.equal(dog1.triggered, true);
  assert.equal(dog1.coinsAwarded, DOG_DAILY_COIN_REWARD);
  const dogAch1 = applyClaimAchievement(dog1.nextState, 'pet_marina_dog', day1.getTime());
  assert.equal(dogAch1.ok, true);
  assert.equal(dogAch1.coinsAwarded, 50);
  const dogAch2 = applyClaimAchievement(dogAch1.nextState, 'pet_marina_dog', day1.getTime() + 5000);
  assert.equal(dogAch2.ok, false);

  // Same-day repeat tap after cooldown -> mood triggers, 0 coins
  const dog2 = applyDogTapAction(dogAch1.nextState, day1.getTime() + 10_000);
  assert.equal(dog2.triggered, true);
  assert.equal(dog2.coinsAwarded, 0);
  state = dog2.nextState;

  // 2. Teddy bear Easter egg strictly once
  const teddyMarked = {
    ...state,
    teddyEasterEggFound: true,
    claimedGiftIds: appendUniqueId(state.claimedGiftIds, 'easter_teddy'),
  };
  const teddyAch1 = applyClaimAchievement(teddyMarked, 'secret_teddy_bear', day1.getTime());
  assert.equal(teddyAch1.ok, true);
  assert.equal(teddyAch1.coinsAwarded, 100);
  const teddyAch2 = applyClaimAchievement(teddyAch1.nextState, 'secret_teddy_bear', day1.getTime() + 10);
  assert.equal(teddyAch2.ok, false);
  state = teddyAch1.nextState;

  // 3. Daily letter & Daily reward strictly once per YYYY-MM-DD
  const letter1 = applyReadDailyLetter(state, day1, day1.getTime());
  assert.equal(letter1.wasFirstRead, true);
  const letter2 = applyReadDailyLetter(letter1.nextState, day1, day1.getTime() + 100);
  assert.equal(letter2.wasFirstRead, false);
  assert.equal(letter2.nextState.readDailyLetterDates.length, 1);

  const daily1 = applyClaimDailyReward(letter2.nextState, day1, day1.getTime());
  assert.equal(daily1.ok, true);
  const daily2 = applyClaimDailyReward(daily1.nextState, day1, day1.getTime() + 100);
  assert.equal(daily2.ok, false);
  assert.equal(daily2.alreadyClaimed, true);

  // 4. Holiday letter (Jan 1) strictly once and recorded in claimedGiftIds
  const jan1 = new Date('2027-01-01T12:00:00');
  const hol1 = applyClaimHolidayGift(daily1.nextState, jan1, jan1.getTime());
  assert.equal(hol1.ok, true);
  assert.ok(hol1.nextState.claimedGiftIds.includes('holiday_2027-01-01'));
  const hol2 = applyClaimHolidayGift(hol1.nextState, jan1, jan1.getTime() + 100);
  assert.equal(hol2.ok, false);
  assert.equal(hol2.alreadyClaimed, true);

  // 5. Backward date jump must NOT reset lastVisitDate backward to farm streak
  const streakDay1 = createInitialGameState(new Date('2026-07-15T12:00:00'));
  const streakDay2 = updateDailyStreak(streakDay1, new Date('2026-07-16T12:00:00'));
  assert.equal(streakDay2.progression.streakDays, 2);
  const jumpedBack = updateDailyStreak(streakDay2, new Date('2026-07-14T12:00:00'));
  assert.equal(jumpedBack.progression.streakDays, 2);
  assert.equal(jumpedBack.progression.lastVisitDate, '2026-07-16');
  const jumpedBackTo16 = updateDailyStreak(jumpedBack, new Date('2026-07-16T13:00:00'));
  assert.equal(jumpedBackTo16.progression.streakDays, 2);
});

test('Legendary case atomic open commits firstLegendaryCouponDone & 30-day couponLastDropAt immediately', () => {
  const now = new Date('2026-07-15T12:00:00');
  const legendaryCase = CASES.find((c) => c.id === 'legendary_case')!;
  let state = createInitialGameState(now);
  state = {
    ...state,
    caseInventory: {common: 0, legendary: 2},
    economy: {
      ...state.economy,
      freeCases: {common_case: 0, legendary_case: 2},
    },
  };

  // First legendary case roll -> guaranteed Marmalade coupon
  const c1 = applyConsumeCaseFromInventory(state, 'legendary', now.getTime());
  assert.equal(c1.ok, true);
  const loot1 = rollLegendaryCaseWithCoupons(legendaryCase, state, now.getTime(), 0.99);
  assert.equal(loot1.kind, 'coupon');
  assert.equal(loot1.id, 'coupon_marmalade');

  const out1 = applyCaseOpen(c1.nextState, legendaryCase, loot1, now.getTime(), {
    preConsumedFromInventory: true,
  });
  assert.equal(out1.ok, true);
  assert.equal(out1.nextState.firstLegendaryCouponDone, true);
  assert.equal(out1.nextState.couponLastDropAt.marmalade, now.getTime());
  assert.equal(out1.nextState.caseInventory.legendary, 1);

  // Second legendary case right after -> firstLegendaryCouponDone is ALREADY true, Marmalade is on 30d cooldown
  const loot2 = rollLegendaryCaseWithCoupons(
    legendaryCase,
    out1.nextState,
    now.getTime() + 1000,
    0.0001,
  );
  assert.notEqual(loot2.id, 'coupon_marmalade');
});

test('Memory Card PS1 transfer preserves ALL claimed flags without re-triggering gifts, and Protocol P1 wipes cleanly', () => {
  const dec31 = new Date('2026-12-31T21:00:00');
  let state = createInitialGameState(dec31);
  state = {...state, introSeen: true};
  state = applyCompleteNyWelcome(state, 'newyear', dec31.getTime()).nextState;
  state = applyClaimNyGiftBox(state, 'red', dec31.getTime(), {activeEventTheme: 'newyear'}).nextState;
  state = applyClaimNyGiftBox(state, 'purple', dec31.getTime(), {activeEventTheme: 'newyear'}).nextState;
  state = applyClaimNyGiftBox(state, 'gold', dec31.getTime(), {activeEventTheme: 'newyear'}).nextState;
  state = {
    ...state,
    teddyEasterEggFound: true,
    firstLegendaryCouponDone: true,
    dodoWonOnce: true,
    massageWonOnce: true,
    couponLastDropAt: {dodo: dec31.getTime(), marmalade: dec31.getTime(), massage: null},
    achievementFlags: {...state.achievementFlags, foundFirstEasterEgg: true},
    claimedGiftIds: appendUniqueId(
      appendUniqueId(state.claimedGiftIds, 'easter_teddy'),
      'easter_polaroid',
    ),
  };

  // Round-trip through MURR1 Memory Card export/import
  const code = encodeSaveCode(state);
  const decoded = decodeSaveCode(code, dec31);
  assert.equal(decoded.ok, true);
  if (!decoded.ok) return;

  const imported = decoded.state;
  assert.equal(imported.introSeen, true);
  assert.equal(imported.nyWelcomeShown, true);
  assert.equal(imported.nyWelcomeClaimed, true);
  assert.equal(canShowNyWelcome(imported, 'newyear'), false);
  assert.equal(shouldShowNyGiftsButton(imported, 'newyear'), false);
  assert.equal(imported.teddyEasterEggFound, true);
  assert.equal(imported.achievementFlags.foundFirstEasterEgg, true);
  assert.equal(imported.firstLegendaryCouponDone, true);
  assert.equal(imported.dodoWonOnce, true);
  assert.equal(imported.massageWonOnce, true);
  assert.equal(imported.couponLastDropAt.marmalade, dec31.getTime());
  assert.ok(imported.claimedGiftIds.includes('ny_welcome'));
  assert.ok(imported.claimedGiftIds.includes('ny_box_red'));
  assert.ok(imported.claimedGiftIds.includes('easter_teddy'));
  assert.ok(imported.claimedGiftIds.includes('easter_polaroid'));

  // Legacy migration backfills claimedGiftIds & nyWelcomeClaimed so old saves never re-trigger gifts
  const legacyMigrated = migrateSave(
    {
      schemaVersion: 3,
      introSeen: true,
      nyWelcomeShown: true,
      nyGiftBoxesClaimed: {red: true, purple: true, gold: true},
      valentineClaimed: {d12: true, d14: false, d15: false},
      march8RewardClaimed: true,
      claimedHolidayIds: ['2027-01-01'],
      teddyEasterEggFound: true,
      achievementFlags: {foundFirstEasterEgg: true},
    },
    3,
    dec31,
  );
  assert.equal(legacyMigrated.nyWelcomeClaimed, true);
  assert.equal(canShowNyWelcome(legacyMigrated, 'newyear'), false);
  assert.equal(shouldShowNyGiftsButton(legacyMigrated, 'newyear'), false);
  assert.ok(legacyMigrated.claimedGiftIds.includes('ny_welcome'));
  assert.ok(legacyMigrated.claimedGiftIds.includes('ny_box_red'));
  assert.ok(legacyMigrated.claimedGiftIds.includes('valentine_d12'));
  assert.ok(legacyMigrated.claimedGiftIds.includes('march8_bouquet'));
  assert.ok(legacyMigrated.claimedGiftIds.includes('holiday_2027-01-01'));
  assert.ok(legacyMigrated.claimedGiftIds.includes('easter_teddy'));
  assert.ok(legacyMigrated.claimedGiftIds.includes('easter_polaroid'));

  // Protocol P1 wipe removes both primary & backup storage cleanly
  const storage = createMemoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify(imported));
  storage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(imported));
  wipeAllSaveStorage(storage);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(storage.getItem(BACKUP_STORAGE_KEY), null);

  const afterWipe = loadStateFromStorage(storage, dec31);
  assert.equal(afterWipe.state.introSeen, false);
  assert.equal(afterWipe.state.nyWelcomeShown, false);
  assert.equal(afterWipe.state.nyWelcomeClaimed, false);
  assert.deepEqual(afterWipe.state.claimedGiftIds, []);
  assert.equal(canShowNyWelcome(afterWipe.state, 'newyear'), true);
});
