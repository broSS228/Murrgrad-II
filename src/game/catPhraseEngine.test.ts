import assert from 'node:assert/strict';
import test from 'node:test';
import {CAT_PHRASES} from '../data/catPhrases';
import {
  getSeenPhrasesProgress,
  getSpeechDurationMs,
  getTimeOfDayCategory,
  pickNextCatPhrase,
} from './catPhraseEngine';

function createBaseStats() {
  return {
    hunger: 75,
    mood: 70,
    energy: 75,
    cleanliness: 80,
  };
}

test('CAT_PHRASES contains all 220 intact phrases and progress tracks unique valid IDs', () => {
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

test('Shuffle-Bag never repeats phrases until the entire eligible deck is exhausted', () => {
  const seenBeforeEaster = CAT_PHRASES.length;
  let seen: string[] = [];
  let lastId: string | null = null;
  let seq = 0;
  const deterministicRng = () => {
    seq = (seq * 1664525 + 1013904223) % 4294967296;
    return seq / 4294967296;
  };

  for (let i = 0; i < seenBeforeEaster; i++) {
    const res = pickNextCatPhrase(
      {
        trigger: 'pet',
        activeRoom: 'catboy',
        activeEventTheme: 'default',
        stats: createBaseStats(),
        gameDate: new Date(2027, 5, 10, 14, 0, 0),
        easterEggFound: false,
        seenPhraseIds: seen,
        lastPhraseId: lastId,
      },
      deterministicRng,
    );
    assert.equal(res.deckReset, false, `Unexpected reset at step ${i}`);
    assert.equal(seen.includes(res.phrase.id), false, `Duplicate phrase ${res.phrase.id} at step ${i}`);
    seen = res.nextSeenPhraseIds;
    lastId = res.phrase.id;
  }

  assert.equal(seen.length, seenBeforeEaster);

  // Next pull resets deck and avoids repeating the very last phrase
  const resetPull = pickNextCatPhrase(
    {
      trigger: 'pet',
      activeRoom: 'catboy',
      activeEventTheme: 'default',
      stats: createBaseStats(),
      gameDate: new Date(2027, 5, 10, 14, 0, 0),
      easterEggFound: false,
      seenPhraseIds: seen,
      lastPhraseId: lastId,
    },
    deterministicRng,
  );
  assert.equal(resetPull.deckReset, true);
  assert.notEqual(resetPull.phrase.id, lastId);
  assert.equal(resetPull.nextSeenPhraseIds.length, 1);
});

test('onlyBeforeEasterEgg phrases are excluded once secret_first_easter_egg is found', () => {
  const onlyBeforeIds = new Set(
    CAT_PHRASES.filter((p) => p.onlyBeforeEasterEgg).map((p) => p.id),
  );
  assert.ok(onlyBeforeIds.size > 0, 'Expected at least one onlyBeforeEasterEgg phrase');

  const eligibleCountAfter = CAT_PHRASES.length - onlyBeforeIds.size;
  let seen: string[] = [];
  let seq = 42;
  const rng = () => {
    seq = (seq * 1664525 + 1013904223) % 4294967296;
    return seq / 4294967296;
  };

  for (let i = 0; i < eligibleCountAfter; i++) {
    const res = pickNextCatPhrase(
      {
        trigger: 'idle',
        activeRoom: 'marina',
        activeEventTheme: 'default',
        stats: createBaseStats(),
        gameDate: new Date(2027, 5, 10, 20, 0, 0),
        easterEggFound: true,
        seenPhraseIds: seen,
      },
      rng,
    );
    assert.equal(
      onlyBeforeIds.has(res.phrase.id),
      false,
      `Phrase ${res.phrase.id} should not appear after Easter egg is found`,
    );
    seen = res.nextSeenPhraseIds;
  }
  assert.equal(seen.length, eligibleCountAfter);
});

test('3% rare drop triggers when rng < 0.03 and contextual holiday/room priority works', () => {
  const rarePick = pickNextCatPhrase(
    {
      trigger: 'pet',
      activeRoom: 'catboy',
      activeEventTheme: 'default',
      stats: createBaseStats(),
      gameDate: new Date(2027, 5, 10, 14, 0, 0),
      easterEggFound: false,
      seenPhraseIds: [],
    },
    () => 0.01,
  );
  assert.equal(rarePick.phrase.category, 'rare');

  // Holiday priority (when rng avoids 3% rare drop but triggers 55% holiday bucket)
  const holidayPick = pickNextCatPhrase(
    {
      trigger: 'idle',
      activeRoom: 'catboy',
      activeEventTheme: 'newyear',
      stats: createBaseStats(),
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
      stats: createBaseStats(),
      gameDate: new Date(2027, 5, 10, 14, 0, 0),
      easterEggFound: false,
      seenPhraseIds: [],
    },
    () => 0.2,
  );
  assert.equal(roomPick.phrase.category, 'room_marina');

  assert.equal(getTimeOfDayCategory(new Date(2027, 5, 10, 8, 0, 0)), 'morning');
  assert.equal(getTimeOfDayCategory(new Date(2027, 5, 10, 14, 0, 0)), 'day');
  assert.equal(getTimeOfDayCategory(new Date(2027, 5, 10, 19, 0, 0)), 'evening');
  assert.equal(getTimeOfDayCategory(new Date(2027, 5, 10, 2, 0, 0)), 'night');
});
