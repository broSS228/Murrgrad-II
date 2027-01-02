import assert from 'node:assert/strict';
import test from 'node:test';
import {CAT_PHRASES} from '../data/catPhrases';
import {
  pickEligibleRoomOutfitReaction,
  pickOutfitEquipReaction,
} from '../data/outfitReactions';
import {
  getEligibleCatPhrases,
  getLocalDateKey,
  getSeenPhrasesProgress,
  getSpeechDurationMs,
  getTimeOfDayCategory,
  hasMentionedItemOnDate,
  loadMentionedItemsByDate,
  pickNextCatPhrase,
  pickStatAwareSulkyQuote,
  pushRecentHistory,
  RECENT_ANTI_REPEAT_LIMIT,
  recordMentionedItemOnDate,
  resolveStrictPhraseHoliday,
  saveMentionedItemsByDate,
} from './catPhraseEngine';

function createStats(overrides: Partial<{hunger: number; mood: number; energy: number; cleanliness: number}> = {}) {
  return {
    hunger: 75,
    mood: 70,
    energy: 75,
    cleanliness: 80,
    ...overrides,
  };
}

function makeRng(seed = 1337): () => number {
  let seq = seed;
  return () => {
    seq = (seq * 1664525 + 1013904223) % 4294967296;
    return seq / 4294967296;
  };
}

test('CAT_PHRASES preserves all 220 intact phrases and progress tracks unique valid IDs', () => {
  assert.equal(CAT_PHRASES.length, 220);
  const progress = getSeenPhrasesProgress([
    CAT_PHRASES[0].id,
    CAT_PHRASES[0].id,
    'nonexistent_id',
    CAT_PHRASES[1].id,
  ]);
  assert.deepEqual(progress, {seen: 2, total: 220});
});

test('getSpeechDurationMs uses Math.max(4600, length * 68)', () => {
  assert.equal(getSpeechDurationMs('Мяу'), 4600);
  assert.equal(getSpeechDurationMs('а'.repeat(100)), 6800);
});

test('Audit: ZERO holiday phrases leak into non-holiday pools in CAT_PHRASES', () => {
  const holidayWordRe = /нов(ым|ый)\s+год|ёлоч|(?<![а-яё])ёлк|(?<![а-яё])елк|оливье|мандарин|дед\s+мороз|курант|14\s+феврал|валентин|8\s+март|женск(им|ий)\s+дн|выпускн/i;
  for (const phrase of CAT_PHRASES) {
    if (phrase.category === 'newyear' || phrase.category === 'valentine' || phrase.category === 'march8') {
      continue;
    }
    assert.equal(
      holidayWordRe.test(phrase.text),
      false,
      `Holiday keyword leaked into general phrase ${phrase.id} (${phrase.category}): "${phrase.text}"`,
    );
  }
});

test('1) Strict holiday calendar: 0% holiday phrases outside Dec 31/Jan 1, Feb 14, Mar 8 (unless Debug override)', () => {
  // Exact holiday dates
  assert.equal(resolveStrictPhraseHoliday(new Date(2026, 11, 31, 20, 0)), 'newyear');
  assert.equal(resolveStrictPhraseHoliday(new Date(2027, 0, 1, 14, 0)), 'newyear');
  assert.equal(resolveStrictPhraseHoliday(new Date(2027, 1, 14, 15, 0)), 'valentine');
  assert.equal(resolveStrictPhraseHoliday(new Date(2027, 2, 8, 12, 0)), 'march8');

  // Strict non-holiday dates (including adjacent theme window dates!)
  const nonHolidayDates = [
    new Date(2027, 0, 2, 14, 0), // 2 января
    new Date(2027, 1, 13, 14, 0), // 13 февраля
    new Date(2027, 1, 15, 14, 0), // 15 февраля
    new Date(2027, 2, 7, 14, 0), // 7 марта
    new Date(2027, 2, 9, 14, 0), // 9 марта
    new Date(2027, 5, 10, 14, 0), // 10 июня
  ];

  const rng = makeRng(99);
  for (const date of nonHolidayDates) {
    assert.equal(resolveStrictPhraseHoliday(date, 'auto'), null, `Expected null holiday for ${date.toISOString()}`);
    let seen: string[] = [];
    let recent: string[] = [];
    for (let i = 0; i < 150; i++) {
      const res = pickNextCatPhrase(
        {
          trigger: i % 2 === 0 ? 'pet' : 'idle',
          activeRoom: 'marina',
          activeEventTheme: 'newyear', // even if UI theme window is still active (e.g. Jan 2), phrases stay strictly 0%!
          debugEventOverride: 'auto',
          stats: createStats(),
          gameDate: date,
          easterEggFound: false,
          seenPhraseIds: seen,
          recentPhraseIds: recent,
        },
        rng,
      );
      assert.notEqual(res.phrase.category, 'newyear', `New Year phrase leaked on ${date.toDateString()}`);
      assert.notEqual(res.phrase.category, 'valentine', `Valentine phrase leaked on ${date.toDateString()}`);
      assert.notEqual(res.phrase.category, 'march8', `March 8 phrase leaked on ${date.toDateString()}`);
      seen = res.nextSeenPhraseIds;
      recent = pushRecentHistory(recent, res.phrase.id);
    }
  }

  // Explicit Debug override allows holiday phrases on any date
  assert.equal(resolveStrictPhraseHoliday(new Date(2027, 5, 10, 14, 0), 'march8'), 'march8');
  const debugMarch8 = pickNextCatPhrase(
    {
      trigger: 'idle',
      activeRoom: 'marina',
      activeEventTheme: 'march8',
      debugEventOverride: 'march8',
      stats: createStats(),
      gameDate: new Date(2027, 5, 10, 14, 0),
      easterEggFound: false,
      seenPhraseIds: [],
    },
    () => 0.2,
  );
  assert.equal(debugMarch8.phrase.category, 'march8');

  // Explicit Debug override 'default' suppresses holiday even on Jan 1
  assert.equal(resolveStrictPhraseHoliday(new Date(2027, 0, 1, 14, 0), 'default'), null);
});

test('2) Anti-spam on equipped accessories/outfits: max 1 room mention per itemId per calendar day + reload persistence', () => {
  const mem = new Map<string, string>();
  const fakeStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  const today = getLocalDateKey(new Date(2027, 5, 10, 14, 0));
  const tomorrow = getLocalDateKey(new Date(2027, 5, 11, 14, 0));
  const equipped = {ears: 'acc_earrings_stars'};

  let map = loadMentionedItemsByDate(fakeStorage);
  assert.equal(hasMentionedItemOnDate(map, today, 'acc_earrings_stars'), false);

  // First room mention today succeeds
  const firstPick = pickEligibleRoomOutfitReaction(equipped, {
    mentionedItemIdsToday: map[today] ?? [],
    stats: createStats({hunger: 90, energy: 90}),
    timeOfDay: 'day',
    rand: 0.1,
  });
  assert.ok(firstPick);
  assert.equal(firstPick.itemId, 'acc_earrings_stars');

  // Record & persist
  map = recordMentionedItemOnDate(map, today, firstPick.itemId);
  saveMentionedItemsByDate(map, fakeStorage);

  // Simulate app restart (reload from storage)
  const reloadedMap = loadMentionedItemsByDate(fakeStorage);
  assert.equal(hasMentionedItemOnDate(reloadedMap, today, 'acc_earrings_stars'), true);

  // Second room mention same day MUST be blocked (0% for the rest of the day)
  const secondPickSameDay = pickEligibleRoomOutfitReaction(equipped, {
    mentionedItemIdsToday: reloadedMap[today] ?? [],
    stats: createStats({hunger: 90, energy: 90}),
    timeOfDay: 'day',
    rand: 0.1,
  });
  assert.equal(secondPickSameDay, null, 'Same itemId must NEVER be mentioned twice in room on the same day');

  // Next calendar day unlocks 1 fresh mention again
  const nextDayPick = pickEligibleRoomOutfitReaction(equipped, {
    mentionedItemIdsToday: reloadedMap[tomorrow] ?? [],
    stats: createStats({hunger: 90, energy: 90}),
    timeOfDay: 'day',
    rand: 0.1,
  });
  assert.ok(nextDayPick);
  assert.equal(nextDayPick.itemId, 'acc_earrings_stars');

  // Instant Wardrobe equip reaction always works immediately
  const equipReaction = pickOutfitEquipReaction('acc_earrings_stars', 0);
  assert.ok(equipReaction && equipReaction.length > 5);

  // Room pajama reaction never yawns when energy > 40
  for (let i = 0; i < 20; i++) {
    const pajamaPick = pickEligibleRoomOutfitReaction(
      {top: 'outfit_plaid_pajama'},
      {
        stats: createStats({energy: 95, hunger: 95}),
        timeOfDay: 'day',
        rand: i / 20,
      },
    );
    assert.ok(pajamaPick);
    assert.equal(/зева|подушк/i.test(pajamaPick.text), false, `Sleepy pajama line leaked at 95 energy: ${pajamaPick.text}`);
  }
});

test('2b) Global 15-phrase anti-repeat buffer + Shuffle-Bag never repeats within 15 turns or before eligible deck exhausts', () => {
  const ctxBase = {
    trigger: 'pet' as const,
    activeRoom: 'catboy' as const,
    activeEventTheme: 'default' as const,
    debugEventOverride: 'auto' as const,
    stats: createStats(),
    gameDate: new Date(2027, 5, 10, 14, 0, 0),
    easterEggFound: false,
  };
  const eligibleCount = getEligibleCatPhrases(ctxBase).length;
  assert.ok(eligibleCount >= 80, `Expected rich eligible pool, got ${eligibleCount}`);

  let seen: string[] = [];
  let recent: string[] = [];
  let lastId: string | null = null;
  const rng = makeRng(2027);

  // Run 2 full cycles + 20 extra draws and verify zero repeats in every 15-phrase sliding window
  const history: string[] = [];
  for (let i = 0; i < eligibleCount + 30; i++) {
    const res = pickNextCatPhrase(
      {
        ...ctxBase,
        seenPhraseIds: seen,
        lastPhraseId: lastId,
        recentPhraseIds: recent,
      },
      rng,
    );
    if (i < eligibleCount) {
      assert.equal(res.deckReset, false, `Unexpected deck reset at step ${i}`);
      assert.equal(seen.includes(res.phrase.id), false, `Duplicate before deck exhaust: ${res.phrase.id}`);
    }
    const window15 = history.slice(-RECENT_ANTI_REPEAT_LIMIT);
    assert.equal(
      window15.includes(res.phrase.id),
      false,
      `Repeated phrase ${res.phrase.id} within last ${RECENT_ANTI_REPEAT_LIMIT} turns at step ${i}`,
    );
    history.push(res.phrase.id);
    seen = res.nextSeenPhraseIds;
    lastId = res.phrase.id;
    recent = pushRecentHistory(recent, res.phrase.id);
  }
});

test('3) Strict stat gating: 0% hunger/food begs when hunger > 45, 0% yawn/sleep when energy > 40 (even at 3 AM), 0% boredom when mood > 45', () => {
  const rng = makeRng(777);
  const fullStats = createStats({hunger: 85, energy: 90, mood: 85});

  // Test across all 4 times of day (including 3 AM night!) and both rooms
  const times = [
    new Date(2027, 5, 10, 8, 0),
    new Date(2027, 5, 10, 14, 0),
    new Date(2027, 5, 10, 19, 0),
    new Date(2027, 5, 10, 3, 0), // 3 AM with 90 energy!
  ];

  const sleepLeakRe = /зева|глаза\s+слип|батарейк|жми\s+«спать»|спать\s+пора|ложимся|свернулся\s+калачиком|валяться\s+бревном|энергосбережен|где\s+бы\s+ещё\s+поспать|дневного\s+сна/i;
  const hungerLeakRe = /хочу\s+жрать|животик\s+урчит|проголодался|умер\s+с\s+голоду|сабвуфер\s+замыкает|худею\s+прямо|жалобу\s+в\s+техподдерж|требуется\s+пельмень|покормишь\s+меня/i;

  for (const date of times) {
    for (const room of ['marina', 'catboy'] as const) {
      let seen: string[] = [];
      let recent: string[] = [];
      for (let i = 0; i < 120; i++) {
        const res = pickNextCatPhrase(
          {
            trigger: i % 2 === 0 ? 'idle' : 'pet',
            activeRoom: room,
            activeEventTheme: 'default',
            stats: fullStats,
            gameDate: date,
            easterEggFound: false,
            seenPhraseIds: seen,
            recentPhraseIds: recent,
          },
          rng,
        );
        assert.notEqual(res.phrase.category, 'hungry', `Hungry phrase leaked at hunger=85`);
        assert.notEqual(res.phrase.category, 'sleepy', `Sleepy phrase leaked at energy=90`);
        assert.equal(
          sleepLeakRe.test(res.phrase.text),
          false,
          `Sleep/yawn phrase leaked at energy=90 (${date.getHours()}:00): ${res.phrase.id} "${res.phrase.text}"`,
        );
        assert.equal(
          hungerLeakRe.test(res.phrase.text),
          false,
          `Hunger phrase leaked at hunger=85: ${res.phrase.id} "${res.phrase.text}"`,
        );
        assert.notEqual(res.phrase.id, 'pet_5', 'Low-mood pet_5 leaked at mood=85');
        assert.notEqual(res.phrase.id, 'day_128', 'Low-mood day_128 leaked at mood=85');
        seen = res.nextSeenPhraseIds;
        recent = pushRecentHistory(recent, res.phrase.id);
      }
    }
  }

  // Verify hungry phrases ARE eligible when hunger <= 45, and sleepy phrases ARE eligible when energy <= 40
  const hungryEligible = getEligibleCatPhrases({
    trigger: 'idle',
    activeRoom: 'marina',
    activeEventTheme: 'default',
    stats: createStats({hunger: 40, energy: 80, mood: 60}),
    gameDate: new Date(2027, 5, 10, 14, 0),
    easterEggFound: false,
  });
  assert.ok(hungryEligible.some((p) => p.category === 'hungry'), 'Expected hungry phrases when hunger <= 45');
  assert.equal(hungryEligible.some((p) => p.category === 'sleepy'), false, 'No sleepy phrases when energy=80');
  assert.equal(hungryEligible.some((p) => p.category === 'full'), false, 'No full phrases when hunger=40');

  const sleepyEligible = getEligibleCatPhrases({
    trigger: 'idle',
    activeRoom: 'marina',
    activeEventTheme: 'default',
    stats: createStats({hunger: 80, energy: 35, mood: 60}),
    gameDate: new Date(2027, 5, 10, 2, 0),
    easterEggFound: false,
  });
  assert.ok(sleepyEligible.some((p) => p.category === 'sleepy'), 'Expected sleepy phrases when energy <= 40');
  assert.equal(sleepyEligible.some((p) => p.category === 'hungry'), false, 'No hungry phrases when hunger=80');

  // Stat-aware sulky quotes NEVER complain about food/stomach when hunger > 45
  for (let i = 0; i < 30; i++) {
    const q = pickStatAwareSulkyQuote(createStats({hunger: 90, mood: 10}), [], () => i / 30);
    assert.equal(/пельмеш|животик|вкусняш/i.test(q), false, `Sulky food quote leaked at hunger=90: ${q}`);
  }
});

test('4) Strict time-of-day and room matching: 0% cross-leakage across morning/day/evening/night and marina/catboy', () => {
  const cases: Array<{hour: number; expected: 'morning' | 'day' | 'evening' | 'night'}> = [
    {hour: 8, expected: 'morning'},
    {hour: 14, expected: 'day'},
    {hour: 19, expected: 'evening'},
    {hour: 2, expected: 'night'},
  ];
  const allTimes = ['morning', 'day', 'evening', 'night'] as const;

  for (const {hour, expected} of cases) {
    const d = new Date(2027, 5, 10, hour, 0);
    assert.equal(getTimeOfDayCategory(d), expected);

    const eligibleMarina = getEligibleCatPhrases({
      trigger: 'idle',
      activeRoom: 'marina',
      activeEventTheme: 'default',
      stats: createStats({hunger: 30, energy: 30, mood: 30}),
      gameDate: d,
      easterEggFound: false,
    });
    for (const t of allTimes) {
      const hasCat = eligibleMarina.some((p) => p.category === t);
      assert.equal(hasCat, t === expected, `Time category ${t} mismatch at ${hour}:00`);
    }
    assert.equal(eligibleMarina.some((p) => p.category === 'room_boy'), false, 'room_boy leaked into marina');
    assert.ok(eligibleMarina.some((p) => p.category === 'room_marina'), 'room_marina missing in marina');

    const eligibleBoy = getEligibleCatPhrases({
      trigger: 'idle',
      activeRoom: 'catboy',
      activeEventTheme: 'default',
      stats: createStats(),
      gameDate: d,
      easterEggFound: false,
    });
    assert.equal(eligibleBoy.some((p) => p.category === 'room_marina'), false, 'room_marina leaked into catboy');
    assert.ok(eligibleBoy.some((p) => p.category === 'room_boy'), 'room_boy missing in catboy');
  }
});

test('onlyBeforeEasterEgg phrases are excluded once secret_first_easter_egg is found', () => {
  const onlyBeforeIds = new Set(
    CAT_PHRASES.filter((p) => p.onlyBeforeEasterEgg).map((p) => p.id),
  );
  assert.ok(onlyBeforeIds.size > 0, 'Expected at least one onlyBeforeEasterEgg phrase');

  const eligibleAfter = getEligibleCatPhrases({
    trigger: 'idle',
    activeRoom: 'catboy',
    activeEventTheme: 'default',
    stats: createStats(),
    gameDate: new Date(2027, 5, 10, 20, 0, 0),
    easterEggFound: true,
  });
  assert.equal(
    eligibleAfter.some((p) => onlyBeforeIds.has(p.id)),
    false,
    'onlyBeforeEasterEgg phrase must be excluded once easterEggFound is true',
  );
});

test('3% rare drop triggers when rng < 0.03 and contextual holiday/room priority works', () => {
  const rarePick = pickNextCatPhrase(
    {
      trigger: 'pet',
      activeRoom: 'catboy',
      activeEventTheme: 'default',
      stats: createStats(),
      gameDate: new Date(2027, 5, 10, 14, 0, 0),
      easterEggFound: false,
      seenPhraseIds: [],
    },
    () => 0.01,
  );
  assert.equal(rarePick.phrase.category, 'rare');

  // Holiday priority on Jan 1 (strict New Year date!)
  const holidayPick = pickNextCatPhrase(
    {
      trigger: 'idle',
      activeRoom: 'catboy',
      activeEventTheme: 'newyear',
      stats: createStats(),
      gameDate: new Date(2027, 0, 1, 14, 0, 0),
      easterEggFound: false,
      seenPhraseIds: [],
    },
    () => 0.2,
  );
  assert.equal(holidayPick.phrase.category, 'newyear');

  // Room switch prioritizes target room category
  const roomPick = pickNextCatPhrase(
    {
      trigger: 'room_switch',
      activeRoom: 'marina',
      activeEventTheme: 'default',
      stats: createStats(),
      gameDate: new Date(2027, 5, 10, 14, 0, 0),
      easterEggFound: false,
      seenPhraseIds: [],
    },
    () => 0.2,
  );
  assert.equal(roomPick.phrase.category, 'room_marina');
});
