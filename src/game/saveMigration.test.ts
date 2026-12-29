import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKUP_STORAGE_KEY,
  CURRENT_CALIBRATION_VERSION,
  CURRENT_SCHEMA_VERSION,
  STORAGE_KEY,
  createInitialGameState,
  deepMergeWithDefaults,
  loadStateFromStorage,
  migrateSave,
  wipeAllSaveStorage,
  type StorageLike,
} from './gameLogic';
import {
  LEGACY_SAVE_BACKUP_PREFIX,
  SAVE_BACKUP_PREFIX,
  buildSaveFileName,
  computeSaveChecksum,
  decodeSaveCode,
  encodeSaveCode,
} from './saveBackup';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  map: Map<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('migrateSave deep-merges partial legacy v1/v2 saves with all new defaults without wiping progress', () => {
  const now = new Date('2027-02-14T15:00:00');
  const partialLegacyV2 = {
    schemaVersion: 2,
    stats: {hunger: 73, mood: 81}, // energy missing -> filled from initialState
    economy: {coins: 1337, totalEarnedCoins: 4200},
    progression: {friendshipLevel: 6, streakDays: 14, lastVisitDate: '2027-02-14'},
    ownedItems: ['pink_sweater', 'y2k_glasses'],
    // Missing: couponLastDropAt, valentineClaimed, march8Tulips, savedOutfits, seenPhraseIds, etc.
  };

  const migrated = migrateSave(partialLegacyV2, 2, now);

  assert.equal(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(migrated.economy.coins, 1337);
  assert.equal(migrated.economy.totalEarnedCoins, 4200);
  assert.equal(migrated.progression.friendshipLevel, 6);
  assert.equal(migrated.progression.streakDays, 14);
  assert.equal(migrated.stats.hunger, 73);
  assert.equal(migrated.stats.mood, 81);
  assert.ok(migrated.stats.energy > 0);
  // New nested objects are auto-filled cleanly
  assert.deepEqual(migrated.couponLastDropAt, {dodo: null, marmalade: null, massage: null});
  assert.deepEqual(migrated.valentineClaimed, {d12: false, d14: false, d15: false});
  assert.deepEqual(migrated.valentineBestScores, {cupid: 0, catcher: 0, memoryMoves: 0});
  assert.deepEqual(migrated.nyGiftBoxesClaimed, {red: false, purple: false, gold: false});
  assert.deepEqual(migrated.march8Tulips, []);
  assert.deepEqual(migrated.seenPhraseIds, []);
  assert.deepEqual(migrated.savedOutfits, [null, null, null]);
  assert.equal(migrated.firstLegendaryCouponDone, false);
  assert.equal(migrated.dodoWonOnce, false);
  assert.equal(migrated.massageWonOnce, false);
  assert.equal(migrated.teddyEasterEggFound, false);
  assert.equal(migrated.introSeen, false);
  assert.equal(migrated.starterCasesGranted, true);
  // Legacy v2 -> v3 CRT migration
  assert.equal(migrated.preferences.crtEnabled, true);
});

test('migrateSave deduplicates arrays, safely resets unknown/removed equipped items, and survives broken inputs', () => {
  const now = new Date('2027-03-08T12:00:00');
  const messySave = {
    schemaVersion: 4,
    starterCasesGranted: true,
    ownedItems: [
      'pink_sweater',
      'pink_sweater',
      'black_zip',
      'black_zip_hoodie',
      'cat_crown',
      'thrasher_racing',
    ],
    equipped: {
      top: 'nonexistent_future_sweater_999', // vanished/renamed in future version -> must become undefined
      head: 'deleted_hat_v99',
      face: 'y2k_glasses', // valid item -> must stay!
      ears: 'cross_earrings', // valid item -> must stay!
      neck: 'garnet_ring', // removed SVG item -> must become undefined
    },
    savedOutfits: [
      {top: 'black_zip', head: 'ghost_crown_404', face: 'y2k_glasses'},
      {top: 'totally_removed_outfit'},
      null,
    ],
    claimedAchievementIds: ['first_pet', 'first_pet', 'holiday_vibe', ''],
    seenPhraseIds: ['p1', 'p2', 'p1', 'p3', 'p2'],
    coupons: [
      {
        id: 'dup-1',
        itemId: 'coupon_massage',
        title: 'Массаж',
        rarity: 'rare',
        used: false,
      },
      {
        id: 'dup-1',
        itemId: 'coupon_massage',
        title: 'Массаж дубликат',
        rarity: 'rare',
        used: true,
      },
      {
        id: 'valid-2',
        itemId: 'coupon_dodo',
        title: 'Додо Пицца',
        rarity: 'legendary',
        used: false,
      },
    ],
  };

  const migrated = migrateSave(messySave, 4, now);

  // Deduplication checks
  assert.deepEqual(migrated.ownedItems, ['pink_sweater', 'black_zip_hoodie', 'thrasher_racing']);
  assert.deepEqual(migrated.claimedAchievementIds, ['first_pet', 'holiday_vibe']);
  assert.deepEqual(migrated.seenPhraseIds, ['p1', 'p2', 'p3']);
  assert.equal(migrated.coupons.length, 2);
  assert.equal(migrated.coupons[0].id, 'dup-1');
  assert.equal(migrated.coupons[0].title, 'Массаж');
  assert.equal(migrated.coupons[1].id, 'valid-2');

  // Equipped validation: unknown/removed slots safely cleared so KittenAvatar never crashes
  assert.equal(migrated.equipped.top, undefined);
  assert.equal(migrated.equipped.head, undefined);
  assert.equal(migrated.equipped.neck, undefined);
  assert.equal(migrated.equipped.face, 'y2k_glasses');
  assert.equal(migrated.equipped.ears, 'cross_earrings');

  // Saved outfits 1-3 also sanitized safely
  assert.deepEqual(migrated.savedOutfits?.[0], {top: 'black_zip_hoodie', face: 'y2k_glasses'});
  assert.deepEqual(migrated.savedOutfits?.[1], {});
  assert.equal(migrated.savedOutfits?.[2], null);

  // Completely corrupted/non-object inputs never throw and yield clean initialState
  for (const broken of [null, undefined, 42, 'garbage', [], true]) {
    const recovered = migrateSave(broken, 1, now);
    assert.equal(recovered.schemaVersion, CURRENT_SCHEMA_VERSION);
    assert.ok(recovered.economy.coins >= 0);
  }
});

test('deepMergeWithDefaults preserves nested user fields while filling missing defaults', () => {
  const defaults = {
    a: 1,
    nested: {x: 10, y: 20, deep: {flag: false, label: 'def'}},
    list: ['default'],
  };
  const merged = deepMergeWithDefaults(defaults, {
    nested: {x: 99, deep: {flag: true}},
  });
  assert.deepEqual(merged, {
    a: 1,
    nested: {x: 99, y: 20, deep: {flag: true, label: 'def'}},
    list: ['default'],
  });
});

test('loadStateFromStorage creates murrgrad_backup_last_good before migration and recovers from corrupted JSON', () => {
  const now = new Date('2027-02-14T12:00:00');
  const legacyRaw = JSON.stringify({
    schemaVersion: 2,
    economy: {coins: 888, totalEarnedCoins: 2000},
    progression: {friendshipLevel: 5, streakDays: 9, lastVisitDate: '2027-02-14'},
    ownedItems: ['pink_sweater'],
  });

  const storage = createMemoryStorage({[STORAGE_KEY]: legacyRaw});
  const firstLoad = loadStateFromStorage(storage, now);

  assert.equal(firstLoad.migrated, true);
  assert.equal(firstLoad.backupSaved, true);
  assert.equal(firstLoad.recoveredFromBackup, false);
  assert.equal(firstLoad.state.economy.coins, 888);
  assert.equal(firstLoad.state.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(firstLoad.state.calibrationVersion, CURRENT_CALIBRATION_VERSION);
  // Pre-migration snapshot was safely saved into murrgrad_backup_last_good
  assert.equal(storage.getItem(BACKUP_STORAGE_KEY), legacyRaw);

  // Now simulate truncated/corrupted JSON in main STORAGE_KEY -> must auto-recover from backup!
  storage.setItem(STORAGE_KEY, '{"schemaVersion":4,"economy":{"coins":');
  const recoveredLoad = loadStateFromStorage(storage, now);

  assert.equal(recoveredLoad.recoveredFromBackup, true);
  assert.equal(recoveredLoad.state.economy.coins, 888);
  assert.equal(recoveredLoad.state.progression.friendshipLevel, 5);
  // Main STORAGE_KEY is healed back to valid JSON
  const healedParsed = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}') as Record<string, unknown>;
  assert.equal((healedParsed.economy as Record<string, unknown>)?.coins, 888);

  // Protocol P1 wipe removes BOTH main save and murrgrad_backup_last_good
  wipeAllSaveStorage(storage);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(storage.getItem(BACKUP_STORAGE_KEY), null);

  const freshAfterWipe = loadStateFromStorage(storage, now);
  assert.equal(freshAfterWipe.recoveredFromBackup, false);
  assert.equal(freshAfterWipe.state.economy.coins, 250);
});

test('MURR1 export -> import round-trip preserves ALL progress, validates checksum, and supports legacy MRG1 + JSON files', () => {
  const now = new Date('2027-03-08T14:30:00');
  const base = createInitialGameState(now);
  const fullState = {
    ...base,
    stats: {hunger: 66, mood: 91, energy: 74},
    economy: {
      ...base.economy,
      coins: 2450,
      totalEarnedCoins: 9800,
    },
    progression: {
      ...base.progression,
      friendshipLevel: 12,
      xp: 45,
      streakDays: 21,
      lastVisitDate: '2027-03-08',
      totalPets: 120,
      totalFeeds: 33,
    },
    ownedItems: ['thrasher_racing', 'pink_sweater', 'y2k_glasses', 'valentine_heart_headband'],
    equipped: {
      top: 'pink_sweater',
      face: 'y2k_glasses',
      head: 'valentine_heart_headband',
    },
    savedOutfits: [
      {top: 'pink_sweater', face: 'y2k_glasses'},
      {top: 'thrasher_racing'},
      null,
    ],
    coupons: [
      {
        id: 'cp-dodo-1',
        itemId: 'coupon_dodo',
        title: 'Додо Пицца на двоих 🍕',
        description: 'Любая большая пицца',
        rarity: 'legendary' as const,
        wonAt: now.toISOString(),
        used: false,
      },
    ],
    couponLastDropAt: {
      dodo: 1799000000000,
      marmalade: 1798500000000,
      massage: null,
    },
    firstLegendaryCouponDone: true,
    dodoWonOnce: true,
    massageWonOnce: false,
    claimedAchievementIds: ['first_pet', 'collector_10'],
    achievementFlags: {
      ...base.achievementFlags,
      foundFirstEasterEgg: true,
      hasWonLegendary: true,
    },
    teddyEasterEggFound: true,
    seenPhraseIds: ['phrase_001', 'phrase_042', 'phrase_199'],
    nyGiftBoxesClaimed: {red: true, purple: true, gold: false},
    valentineClaimed: {d12: true, d14: true, d15: false},
    valentineBestScores: {cupid: 340, catcher: 410, memoryMoves: 14},
    march8Tulips: ['boy_window', 'marina_dresser', 'arcade_hall'],
    march8RewardClaimed: false,
    introSeen: true,
    nyWelcomeShown: true,
    gameStats: {
      ...base.gameStats,
      bestNeonRiderScore: 1850,
      bestArkanoidScore: 2400,
      bestSuikaScore: 3120,
      bestScores: {
        neon_rider: 1850,
        neon_arkanoid: 2400,
        suika_food: 3120,
      },
    },
    lastUpdatedAt: now.getTime(),
  };

  const code = encodeSaveCode(fullState);
  assert.ok(code.startsWith(SAVE_BACKUP_PREFIX));
  assert.match(code, /^MURR1:[A-Za-z0-9+/=]+$/);
  assert.equal(buildSaveFileName(now), 'murrgrad-save-2027-03-08.murr');

  // Round-trip with whitespace/line breaks (like pasted from iOS Notes)
  const decoded = decodeSaveCode(`  ${code.slice(0, 32)}\n${code.slice(32)}  `, now);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.format, 'MURR1');
    assert.equal(decoded.fromVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(decoded.state.economy.coins, 2450);
    assert.equal(decoded.state.progression.friendshipLevel, 12);
    assert.equal(decoded.state.progression.streakDays, 21);
    assert.deepEqual(decoded.state.equipped, fullState.equipped);
    assert.deepEqual(decoded.state.savedOutfits, fullState.savedOutfits);
    assert.deepEqual(decoded.state.couponLastDropAt, fullState.couponLastDropAt);
    assert.equal(decoded.state.firstLegendaryCouponDone, true);
    assert.equal(decoded.state.dodoWonOnce, true);
    assert.equal(decoded.state.massageWonOnce, false);
    assert.equal(decoded.state.teddyEasterEggFound, true);
    assert.equal(decoded.state.achievementFlags.foundFirstEasterEgg, true);
    assert.deepEqual(decoded.state.seenPhraseIds, ['phrase_001', 'phrase_042', 'phrase_199']);
    assert.deepEqual(decoded.state.nyGiftBoxesClaimed, {red: true, purple: true, gold: false});
    assert.deepEqual(decoded.state.valentineClaimed, {d12: true, d14: true, d15: false});
    assert.deepEqual(decoded.state.valentineBestScores, {cupid: 340, catcher: 410, memoryMoves: 14});
    assert.deepEqual(decoded.state.march8Tulips, ['boy_window', 'marina_dresser', 'arcade_hall']);
    assert.equal(decoded.state.introSeen, true);
    assert.equal(decoded.state.nyWelcomeShown, true);
    assert.equal(decoded.state.gameStats.bestSuikaScore, 3120);
    assert.equal(decoded.state.coupons[0]?.title, 'Додо Пицца на двоих 🍕');
  }

  // Tampering with payload inside MURR1 envelope MUST fail checksum check!
  const rawEnvelopeJson = Buffer.from(code.slice(SAVE_BACKUP_PREFIX.length), 'base64').toString(
    'utf-8',
  );
  const tamperedEnvelope = JSON.parse(rawEnvelopeJson) as {
    v: number;
    cs: string;
    d: typeof fullState;
  };
  tamperedEnvelope.d.economy.coins = 999999; // tampered without updating checksum
  const tamperedCode = `${SAVE_BACKUP_PREFIX}${Buffer.from(
    JSON.stringify(tamperedEnvelope),
    'utf-8',
  ).toString('base64')}`;

  const tamperedRes = decodeSaveCode(tamperedCode, now);
  assert.equal(tamperedRes.ok, false);
  if (!tamperedRes.ok) {
    assert.match(tamperedRes.error, /Контрольная сумма/i);
  }

  // Importing an older v2 MURR1 code migrates forward cleanly to CURRENT_SCHEMA_VERSION!
  const v2Payload = {
    schemaVersion: 2,
    stats: {hunger: 80, mood: 80, energy: 80},
    economy: {coins: 555},
    progression: {friendshipLevel: 4, streakDays: 5, lastVisitDate: '2027-03-08'},
  };
  const v2Envelope = {
    v: 2,
    cs: computeSaveChecksum(2, v2Payload),
    d: v2Payload,
  };
  const v2MurrCode = `${SAVE_BACKUP_PREFIX}${Buffer.from(
    JSON.stringify(v2Envelope),
    'utf-8',
  ).toString('base64')}`;
  const v2Decoded = decodeSaveCode(v2MurrCode, now);
  assert.equal(v2Decoded.ok, true);
  if (v2Decoded.ok) {
    assert.equal(v2Decoded.fromVersion, 2);
    assert.equal(v2Decoded.state.schemaVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(v2Decoded.state.economy.coins, 555);
    assert.equal(v2Decoded.state.preferences.crtEnabled, true);
  }

  // JSON wrapper import (`.json` file) works through the same checksum check
  const jsonFileRes = decodeSaveCode(JSON.stringify({code}), now);
  assert.equal(jsonFileRes.ok, true);

  // Legacy MRG1: format still decodes cleanly for backward compatibility
  const legacyMrg1 = `${LEGACY_SAVE_BACKUP_PREFIX}${Buffer.from(
    JSON.stringify(v2Payload),
    'utf-8',
  ).toString('base64')}`;
  const legacyDecoded = decodeSaveCode(legacyMrg1, now);
  assert.equal(legacyDecoded.ok, true);
  if (legacyDecoded.ok) {
    assert.equal(legacyDecoded.format, 'MRG1');
    assert.equal(legacyDecoded.state.economy.coins, 555);
  }

  // Corrupt/invalid inputs fail cleanly without throwing
  for (const bad of [
    '',
    '   ',
    'MURR1:',
    'MURR1:@@@',
    `${code.slice(0, -10)}`, // truncated
    '{"broken": true}',
    '{not-json',
  ]) {
    const res = decodeSaveCode(bad, now);
    assert.equal(res.ok, false, `Expected failure for: ${bad}`);
  }
});
