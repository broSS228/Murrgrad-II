import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getActiveHolidayEvent,
  getHolidayCalendarOverview,
} from '../config/calendarEvents';
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  type AchievementId,
} from '../data/achievements';
import {FOOD_ITEMS} from '../data/gameContent';
import {WARDROBE_ITEMS} from '../data/stage2Content';
import {
  DAILY_LETTERS,
  DAILY_LETTER_REWARD_COINS,
  getDailyLetterForDate,
} from '../data/dailyLetters';
import {createInitialGameState, type GameState} from './gameLogic';
import {
  decodeSaveCode,
  encodeSaveCode,
  SAVE_BACKUP_PREFIX,
} from './saveBackup';
import {
  applyClaimAchievement,
  applyClaimDailyReward,
  applyClaimHolidayGift,
  applyReadDailyLetter,
  canClaimDailyReward,
  DAILY_REWARDS_SCHEDULE,
  debugResetDailyRewardClaim,
  debugResetHolidayClaims,
  getUnreadMailBadgeCount,
} from './stage3Logic';

test('getActiveHolidayEvent recognises all 5 holidays across 2026-2027 and returns null on ordinary days', () => {
  const dec31 = getActiveHolidayEvent(new Date(2026, 11, 31, 12, 0, 0));
  assert.ok(dec31);
  assert.equal(dec31.id, 'new_year');
  assert.equal(dec31.claimKey, '2027-01-01');
  assert.equal(dec31.coinReward, 500);
  assert.equal(dec31.atmosphere, 'snow');

  const jan3 = getActiveHolidayEvent(new Date(2027, 0, 3, 12, 0, 0));
  assert.ok(jan3);
  assert.equal(jan3.id, 'new_year');
  assert.equal(jan3.claimKey, '2027-01-01');

  const jan8 = getActiveHolidayEvent(new Date(2027, 0, 8, 12, 0, 0));
  assert.equal(jan8, null);

  const feb12 = getActiveHolidayEvent(new Date(2027, 1, 12, 12, 0, 0));
  assert.ok(feb12);
  assert.equal(feb12.id, 'feb_12');
  assert.equal(feb12.claimKey, '2027-02-12');
  assert.equal(feb12.coinReward, 300);
  assert.equal(feb12.atmosphere, 'hearts');

  const feb14 = getActiveHolidayEvent(new Date(2027, 1, 14, 12, 0, 0));
  assert.ok(feb14);
  assert.equal(feb14.id, 'feb_14');
  assert.equal(feb14.claimKey, '2027-02-14');
  assert.equal(feb14.coinReward, 300);
  assert.equal(feb14.atmosphere, 'hearts');

  const feb15 = getActiveHolidayEvent(new Date(2027, 1, 15, 12, 0, 0));
  assert.ok(feb15);
  assert.equal(feb15.id, 'feb_15');
  assert.equal(feb15.claimKey, '2027-02-15');
  assert.equal(feb15.coinReward, 300);
  assert.equal(feb15.atmosphere, 'hearts');

  const mar8 = getActiveHolidayEvent(new Date(2027, 2, 8, 12, 0, 0));
  assert.ok(mar8);
  assert.equal(mar8.id, 'mar_8');
  assert.equal(mar8.claimKey, '2027-03-08');
  assert.equal(mar8.coinReward, 350);
  assert.equal(mar8.atmosphere, 'petals');

  const ordinary = getActiveHolidayEvent(new Date(2027, 4, 10, 12, 0, 0));
  assert.equal(ordinary, null);

  const overview = getHolidayCalendarOverview(new Date(2027, 1, 14, 12, 0, 0));
  assert.equal(overview.length, 5);
  assert.equal(overview.filter((slot) => slot.isToday).length, 1);
  assert.equal(overview.find((slot) => slot.isToday)?.id, 'feb_14');
});

test('applyClaimHolidayGift prevents duplicate claims across Dec 31 & Jan 3 and allows claiming Feb 12/14/15 separately', () => {
  const baseDate = new Date(2026, 11, 31, 12, 0, 0);
  let state = createInitialGameState(baseDate);
  const startCoins = state.economy.coins;

  const nyClaim = applyClaimHolidayGift(state, baseDate);
  assert.equal(nyClaim.ok, true);
  assert.equal(nyClaim.alreadyClaimed, false);
  assert.equal(nyClaim.coinsAwarded, 500);
  assert.equal(nyClaim.nextState.economy.coins, startCoins + 500);
  assert.ok(nyClaim.nextState.claimedHolidayIds.includes('2027-01-01'));
  assert.ok(nyClaim.nextState.holidayBadges.some((b) => b.includes('2027')));

  // Duplicate attempt on Jan 3 (same 2027-01-01 New Year window) must be rejected
  const jan3Dup = applyClaimHolidayGift(nyClaim.nextState, new Date(2027, 0, 3, 12, 0, 0));
  assert.equal(jan3Dup.ok, false);
  assert.equal(jan3Dup.alreadyClaimed, true);
  assert.equal(jan3Dup.coinsAwarded, 0);
  assert.equal(jan3Dup.nextState.economy.coins, startCoins + 500);

  // Separate holidays Feb 12, Feb 14, Feb 15, Mar 8 should each be claimable once
  state = nyClaim.nextState;
  const f12 = applyClaimHolidayGift(state, new Date(2027, 1, 12, 12, 0, 0));
  assert.equal(f12.ok, true);
  assert.equal(f12.coinsAwarded, 300);

  const f14 = applyClaimHolidayGift(f12.nextState, new Date(2027, 1, 14, 12, 0, 0));
  assert.equal(f14.ok, true);
  assert.equal(f14.coinsAwarded, 300);

  const f15 = applyClaimHolidayGift(f14.nextState, new Date(2027, 1, 15, 12, 0, 0));
  assert.equal(f15.ok, true);
  assert.equal(f15.coinsAwarded, 300);

  const m8 = applyClaimHolidayGift(f15.nextState, new Date(2027, 2, 8, 12, 0, 0));
  assert.equal(m8.ok, true);
  assert.equal(m8.coinsAwarded, 350);

  assert.equal(m8.nextState.economy.coins, startCoins + 500 + 300 + 300 + 300 + 350);
  assert.equal(m8.nextState.claimedHolidayIds.length, 5);

  // Ordinary day returns ok=false, event=null
  const ordinary = applyClaimHolidayGift(m8.nextState, new Date(2027, 5, 1, 12, 0, 0));
  assert.equal(ordinary.ok, false);
  assert.equal(ordinary.event, null);

  // Debug reset clears claims
  const reset = debugResetHolidayClaims(m8.nextState);
  assert.equal(reset.claimedHolidayIds.length, 0);
  assert.equal(reset.holidayBadges.length, 0);
});

test('daily letters pool has >= 45 notes, is deterministic per date, and awards +30 coins only on first read', () => {
  assert.ok(DAILY_LETTERS.length >= 45);
  assert.equal(DAILY_LETTER_REWARD_COINS, 30);
  const dateA = new Date(2027, 4, 10, 9, 0, 0);
  const dateB = new Date(2027, 4, 10, 22, 30, 0);
  const pickA = getDailyLetterForDate(dateA);
  const pickB = getDailyLetterForDate(dateB);
  assert.equal(pickA.dateKey, '2027-05-10');
  assert.equal(pickA.letter.index, pickB.letter.index);
  assert.equal(pickA.letter.body, pickB.letter.body);

  const state = createInitialGameState(dateA);
  const firstRead = applyReadDailyLetter(state, dateA);
  assert.equal(firstRead.wasFirstRead, true);
  assert.equal(firstRead.coinsAwarded, DAILY_LETTER_REWARD_COINS);
  assert.equal(firstRead.nextState.economy.coins, state.economy.coins + 30);
  assert.deepEqual(firstRead.nextState.readDailyLetterDates, ['2027-05-10']);

  const secondRead = applyReadDailyLetter(firstRead.nextState, dateB);
  assert.equal(secondRead.wasFirstRead, false);
  assert.equal(secondRead.coinsAwarded, 0);
  assert.equal(secondRead.nextState.economy.coins, firstRead.nextState.economy.coins);
  assert.deepEqual(secondRead.nextState.readDailyLetterDates, ['2027-05-10']);
});

test('all 30 PS1 Memory Card achievements unlock, award coins + free cases (40d, 67d & easter egg), and reject double claims', () => {
  assert.equal(ACHIEVEMENTS.length, 30);

  const now = new Date(2027, 1, 14, 12, 0, 0);
  const base = createInitialGameState(now);
  const initialEval = evaluateAchievements(base);
  assert.equal(initialEval.length, 30);
  assert.equal(initialEval.filter((a) => a.unlocked).length, 0);

  // Claiming locked achievement fails cleanly
  const lockedClaim = applyClaimAchievement(base, 'first_pelmeni', now.getTime());
  assert.equal(lockedClaim.ok, false);
  assert.equal(lockedClaim.coinsAwarded, 0);

  // Construct state meeting all 27 conditions
  const maxed: GameState = {
    ...base,
    progression: {
      ...base.progression,
      totalFeeds: 20,
      totalPets: 220,
      totalSleeps: 6,
      streakDays: 365,
      triedFoodIds: FOOD_ITEMS.map((f) => f.id),
    },
    preferences: {
      ...base.preferences,
      isSleeping: true,
      themePreference: 'night',
    },
    ownedItems: WARDROBE_ITEMS.slice(0, 20).map((item) => item.id),
    savedOutfits: [{top: 'pink_sweater'}, {top: 'biker_jacket'}, {head: 'black_cap'}],
    gameStats: {
      ...base.gameStats,
      bestNeonRiderScore: 1650,
      bestArkanoidScore: 1400,
      arkanoidBlocksBroken: 110,
      arkanoidBestWave: 2,
      playedArkanoid: true,
      bestSuikaScore: 2200,
      suikaMaxTier: 8,
      playedSuika: true,
      playedNeonRider: true,
      bestScores: {
        neon_rider: 1650,
        neon_arkanoid: 1400,
        suika_food: 2200,
      },
      totalCasesOpened: 25,
    },
    coupons: [
      {
        id: 'c1',
        itemId: 'coupon_movie_night',
        title: 'Вечер кино и плед 🎬',
        description: 'Уютный вечер вдвоём',
        rarity: 'legendary',
        wonAt: now.toISOString(),
        used: false,
      },
    ],
    readDailyLetterDates: Array.from({length: 14}, (_, i) => `2027-02-${String(i + 1).padStart(2, '0')}`),
    claimedHolidayIds: ['2027-02-14'],
    lastDogTapAt: now.getTime(),
    teddyEasterEggFound: true,
    achievementFlags: {
      hasSleptOnBed: true,
      hasPettedDoggy: true,
      playedCatcher: false,
      playedMemory: false,
      visitedNightMode: true,
      hasWonLegendary: true,
      hasRevealedMythic: true,
      foundFirstEasterEgg: true,
    },
  };

  const fullEval = evaluateAchievements(maxed);
  assert.equal(fullEval.filter((a) => a.unlocked).length, 30);
  const dogAch = fullEval.find((a) => a.definition.id === 'pet_marina_dog');
  assert.ok(dogAch);
  assert.equal(dogAch.definition.secret, true);
  assert.equal(dogAch.definition.coinReward, 50);
  assert.equal(dogAch.unlocked, true);

  const teddyAch = fullEval.find((a) => a.definition.id === 'secret_teddy_bear');
  assert.ok(teddyAch);
  assert.equal(teddyAch.definition.secret, true);
  assert.equal(teddyAch.definition.coinReward, 100);
  assert.equal(teddyAch.unlocked, true);

  let state = maxed;
  let totalExpectedReward = 0;
  for (const def of ACHIEVEMENTS) {
    const res = applyClaimAchievement(state, def.id as AchievementId, now.getTime());
    assert.equal(res.ok, true, `Achievement ${def.id} should be claimable`);
    assert.equal(res.multiplier, 1);
    assert.equal(res.coinsAwarded, def.coinReward);
    totalExpectedReward += def.coinReward;
    state = res.nextState;

    const dup = applyClaimAchievement(state, def.id as AchievementId, now.getTime());
    assert.equal(dup.ok, false, `Achievement ${def.id} must not allow double claim`);
  }

  assert.equal(state.economy.coins, maxed.economy.coins + totalExpectedReward);
  assert.equal(state.economy.freeCases.common_case, 2); // 0 initial + 1 from streak_40 + 1 from secret_first_easter_egg
  assert.equal(state.economy.freeCases.legendary_case, 1); // 0 initial + 1 from streak_67 «Легендарные 67»
  assert.equal(state.caseInventory.common, 2);
  assert.equal(state.caseInventory.legendary, 1);
  assert.equal(state.claimedAchievementIds.length, 30);
});

test('save backup encode/decode preserves UTF-8 Cyrillic state and safely rejects invalid codes', () => {
  const now = new Date(2027, 2, 8, 15, 0, 0);
  const sampleItemId = WARDROBE_ITEMS[0].id;
  let state = createInitialGameState(now);
  state = applyReadDailyLetter(state, now).nextState;
  state = applyClaimHolidayGift(state, now).nextState;
  state = {
    ...state,
    ownedItems: [...state.ownedItems, sampleItemId],
    coupons: [
      {
        id: 'coupon-test-1',
        itemId: 'coupon_massage',
        title: 'Массаж для Мариночки 💜',
        description: 'Расслабляющий массаж спины и плеч',
        rarity: 'rare',
        wonAt: now.toISOString(),
        used: false,
      },
    ],
  };

  const code = encodeSaveCode(state);
  assert.ok(code.startsWith(SAVE_BACKUP_PREFIX));

  const decoded = decodeSaveCode(`  ${code.slice(0, 20)}\n${code.slice(20)}  `, now);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.state.economy.coins, state.economy.coins);
    assert.deepEqual(decoded.state.claimedHolidayIds, ['2027-03-08']);
    assert.deepEqual(decoded.state.readDailyLetterDates, ['2027-03-08']);
    assert.equal(decoded.state.holidayBadges[0], 'Весна Марины 🌸');
    assert.equal(decoded.state.coupons[0]?.title, 'Массаж для Мариночки 💜');
    assert.ok(decoded.state.ownedItems.includes(sampleItemId));
  }

  // Invalid inputs must never throw and must return ok=false with a Russian message
  const badInputs = [
    '',
    '   ',
    'NOT_A_CODE',
    'MRG1:',
    'MRG1:!!!not-base64!!!',
    'MRG1:e30=', // valid base64 "{}" but missing core fields
    'MRG1:W10=', // valid base64 "[]"
    'MRG1:YWJj', // non-JSON "abc"
  ];

  for (const input of badInputs) {
    const res = decodeSaveCode(input, now);
    assert.equal(res.ok, false, `Expected invalid save to fail: ${JSON.stringify(input)}`);
    if (!res.ok) {
      assert.ok(res.error.length > 0);
    }
  }
});

test('getUnreadMailBadgeCount tracks unread daily letter, daily reward, holiday gift, and claimable trophies', () => {
  const feb14 = new Date(2027, 1, 14, 12, 0, 0);
  let state = createInitialGameState(feb14);

  // Unread daily letter (1) + unclaimed daily reward (1) + unclaimed Feb 14 holiday (1) = 3
  assert.equal(getUnreadMailBadgeCount(state, feb14), 3);

  // Read daily letter -> 2 left
  state = applyReadDailyLetter(state, feb14).nextState;
  assert.equal(getUnreadMailBadgeCount(state, feb14), 2);

  // Claim daily reward -> 1 left (Feb 14 holiday)
  state = applyClaimDailyReward(state, feb14).nextState;
  assert.equal(getUnreadMailBadgeCount(state, feb14), 1);

  // Claim Feb 14 holiday -> unlocks 'holiday_vibe' achievement! So count is 1 (the claimable trophy)
  state = applyClaimHolidayGift(state, feb14).nextState;
  assert.equal(getUnreadMailBadgeCount(state, feb14), 1);

  // Claim 'holiday_vibe' trophy -> 0 unread/unclaimed left
  state = applyClaimAchievement(state, 'holiday_vibe', feb14.getTime()).nextState;
  assert.equal(getUnreadMailBadgeCount(state, feb14), 0);
});

test('7-day Daily Rewards calendar awards coins/energy/cases cyclically, prevents same-day duplicates, and scales with level', () => {
  assert.equal(DAILY_REWARDS_SCHEDULE.length, 7);
  let state = createInitialGameState(new Date(2027, 4, 1, 12, 0, 0));
  state = {...state, stats: {...state.stats, energy: 25}};

  // Claim Day 1..7 across 7 distinct dates
  const expectedCommonDelta = [0, 0, 1, 0, 0, 2, 0];
  const expectedLegendaryDelta = [0, 0, 0, 0, 0, 0, 1];
  let expectedCommon = state.caseInventory.common;
  let expectedLegendary = state.caseInventory.legendary;

  for (let d = 1; d <= 7; d++) {
    const dt = new Date(2027, 4, d, 12, 0, 0);
    assert.equal(canClaimDailyReward(state, dt), true);
    const res = applyClaimDailyReward(state, dt);
    assert.equal(res.ok, true);
    assert.equal(res.claimedDay, d);

    // Same-day duplicate must fail
    const dup = applyClaimDailyReward(res.nextState, dt);
    assert.equal(dup.ok, false);
    assert.equal(dup.alreadyClaimed, true);

    expectedCommon += expectedCommonDelta[d - 1];
    expectedLegendary += expectedLegendaryDelta[d - 1];
    assert.equal(res.nextState.caseInventory.common, expectedCommon);
    assert.equal(res.nextState.caseInventory.legendary, expectedLegendary);

    if (d === 5) {
      assert.equal(res.fullEnergyApplied, true);
      assert.equal(res.nextState.stats.energy, 100);
    }
    state = res.nextState;
  }

  // After Day 7, wraps cleanly back to Day 1 and increments cycle count
  assert.equal(state.dailyRewardDay, 1);
  assert.equal(state.dailyCyclesCompleted, 1);

  // Debug reset clears lastDailyClaimDate so today's reward can be tested again
  const reset = debugResetDailyRewardClaim(state);
  assert.equal(canClaimDailyReward(reset, new Date(2027, 4, 7, 12, 0, 0)), true);

  // Even at Level 25, Daily Reward, Daily Letter, and Holiday Gift stay fixed (multiplier === 1)
  const lvl25State = {
    ...reset,
    progression: {...reset.progression, friendshipLevel: 25},
  };
  const fixedDay1 = applyClaimDailyReward(lvl25State, new Date(2027, 4, 8, 12, 0, 0));
  assert.equal(fixedDay1.ok, true);
  assert.equal(fixedDay1.multiplier, 1);
  assert.equal(fixedDay1.coinsAwarded, 60);

  const fixedLetter = applyReadDailyLetter(lvl25State, new Date(2027, 4, 8, 12, 0, 0));
  assert.equal(fixedLetter.multiplier, 1);
  assert.equal(fixedLetter.coinsAwarded, DAILY_LETTER_REWARD_COINS);

  const fixedHoliday = applyClaimHolidayGift(lvl25State, new Date(2027, 1, 14, 12, 0, 0));
  assert.equal(fixedHoliday.ok, true);
  assert.equal(fixedHoliday.multiplier, 1);
  assert.equal(fixedHoliday.coinsAwarded, 300);
});

