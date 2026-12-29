import assert from 'node:assert/strict';
import test from 'node:test';
import {isValidProtocolP1Code, PROTOCOL_P1_CODE} from '../config/debug';
import {CAT_PHRASES} from '../data/catPhrases';
import {createInitialGameState, hydrateGameState} from './gameLogic';
import {
  maybePickTeddyWhisper,
  TEDDY_FIRST_TAP_LINE,
  TEDDY_RARE_WHISPER_CHANCE,
  TEDDY_RARE_WHISPERS,
} from './teddyLogic';

test('maybePickTeddyWhisper only whispers in catboy room with 1% probability and picks from the 5 lines', () => {
  assert.equal(TEDDY_RARE_WHISPER_CHANCE, 0.01);
  assert.equal(TEDDY_RARE_WHISPERS.length, 5);
  assert.equal(TEDDY_FIRST_TAP_LINE, 'Тсс… я вообще-то живой, только коту не говори 🧸');

  // Never whispers in Marina's room even on 0.0 roll
  assert.equal(maybePickTeddyWhisper('marina', 0, 0), null);
  assert.equal(maybePickTeddyWhisper('marina', 0.005, 0.2), null);

  // Does not whisper at or above 1% threshold
  assert.equal(maybePickTeddyWhisper('catboy', 0.01, 0), null);
  assert.equal(maybePickTeddyWhisper('catboy', 0.5, 0), null);
  assert.equal(maybePickTeddyWhisper('catboy', 0.99, 0), null);

  // Whispers below 1% threshold and returns each of the 5 exact lines
  const seen = new Set<string>();
  for (let i = 0; i < TEDDY_RARE_WHISPERS.length; i++) {
    const pick = maybePickTeddyWhisper('catboy', 0.0099, (i + 0.01) / TEDDY_RARE_WHISPERS.length);
    assert.ok(pick !== null);
    assert.equal(pick, TEDDY_RARE_WHISPERS[i]);
    seen.add(pick);
  }
  assert.equal(seen.size, 5);
});

test('isValidProtocolP1Code strictly requires 133722', () => {
  assert.equal(PROTOCOL_P1_CODE, '133722');
  assert.equal(isValidProtocolP1Code('133722'), true);
  assert.equal(isValidProtocolP1Code(' 133722 '), true);
  assert.equal(isValidProtocolP1Code(''), false);
  assert.equal(isValidProtocolP1Code('000000'), false);
  assert.equal(isValidProtocolP1Code('13372'), false);
  assert.equal(isValidProtocolP1Code('1337222'), false);
});

test('GameState initializes and hydrates teddyEasterEggFound cleanly and defaults to day theme', () => {
  const now = new Date(2027, 0, 1, 23, 0, 0);
  const fresh = createInitialGameState(now);
  assert.equal(fresh.teddyEasterEggFound, false);
  assert.equal(fresh.preferences.themePreference, 'day');

  const hydratedTrue = hydrateGameState({...fresh, teddyEasterEggFound: true}, now);
  assert.equal(hydratedTrue.teddyEasterEggFound, true);

  const hydratedLegacy = hydrateGameState({economy: {coins: 50}}, now);
  assert.equal(hydratedLegacy.teddyEasterEggFound, false);
});

test('catPhrases contains no mentions of deleted boombox or magic crystal orb', () => {
  assert.equal(CAT_PHRASES.length, 220);
  const forbidden = /бумбокс|хрустальн\S*\s+шар|шар\s+предсказ/i;
  for (const phrase of CAT_PHRASES) {
    assert.equal(
      forbidden.test(phrase.text),
      false,
      `Found removed decor reference in phrase ${phrase.id}: ${phrase.text}`,
    );
  }
});
