import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAYLIST_TRACKS} from '../data/gameContent';
import {ASSETS} from '../config/assets';
import {
  CD_PLAYER_DEFAULT_VOLUME,
  CD_PLAYER_FOOTNOTE,
  clampSeekTime,
  computeSeekTimeFromRatio,
  formatTrackTime,
  getCdPlayerStatusLabel,
  getNextTrackIndex,
  getPrevTrackIndex,
  resolvePublicAudioPath,
} from './musicPlayerLogic';

test('CD-Player has strictly 5 real 8-bit tracks without track6 (Тина Кароль)', () => {
  assert.equal(PLAYLIST_TRACKS.length, 5);
  assert.deepEqual(
    PLAYLIST_TRACKS.map((t) => [t.id, t.artist, t.title]),
    [
      ['track1', 'Animal ДжаZ', 'Три полоски'],
      ['track2', 'Joost', 'Europapa'],
      ['track3', 'Земфира', 'Искала'],
      ['track4', 'Тату', 'Нас не догонят'],
      ['track5', 'Потап и Настя', 'Чумачечая весна'],
    ],
  );
  assert.equal(
    PLAYLIST_TRACKS.some((t) => t.artist.includes('Тина') || String(t.id) === 'track6'),
    false,
  );
  assert.equal(Object.keys(ASSETS.audio.tracks).length, 5);
  for (let i = 1; i <= 5; i += 1) {
    assert.ok(PLAYLIST_TRACKS[i - 1].src.endsWith(`audio/track${i}.mp3`));
  }
});

test('CD-Player circular track navigation wraps 5 -> 1 and 1 -> 5 cleanly', () => {
  assert.equal(getNextTrackIndex(0, 5), 1);
  assert.equal(getNextTrackIndex(4, 5), 0);
  assert.equal(getPrevTrackIndex(0, 5), 4);
  assert.equal(getPrevTrackIndex(2, 5), 1);
  assert.equal(getNextTrackIndex(Number.NaN, 5), 1);
  assert.equal(getNextTrackIndex(0, 0), 0);
});

test('CD-Player seek clamping, time formatting, statuses, volume, and footnote match spec', () => {
  assert.equal(CD_PLAYER_DEFAULT_VOLUME, 0.45);
  assert.equal(
    CD_PLAYER_FOOTNOTE,
    'Тут могло бы быть больше треков, если бы ты слушала чуть менее нишевых артистов',
  );
  assert.equal(getCdPlayerStatusLabel('idle'), '8-BIT CD · НАЖМИ PLAY');
  assert.equal(getCdPlayerStatusLabel('playing'), 'ИГРАЕТ 8-BIT · STEREO');
  assert.equal(getCdPlayerStatusLabel('buffering'), 'БУФЕРИЗАЦИЯ...');
  assert.equal(getCdPlayerStatusLabel('paused'), 'ПАУЗА');
  assert.equal(getCdPlayerStatusLabel('error'), 'ДИСК НЕ ВСТАВЛЕН');

  assert.equal(clampSeekTime(-10, 180), 0);
  assert.equal(clampSeekTime(45, 180), 45);
  assert.equal(clampSeekTime(999, 180), 180);
  assert.equal(clampSeekTime(Number.NaN, 180), 0);
  assert.equal(computeSeekTimeFromRatio(0.5, 200), 100);
  assert.equal(computeSeekTimeFromRatio(1.5, 200), 200);
  assert.equal(computeSeekTimeFromRatio(-0.2, 200), 0);

  assert.equal(formatTrackTime(0), '0:00');
  assert.equal(formatTrackTime(65), '1:05');
  assert.equal(formatTrackTime(238), '3:58');
  assert.equal(formatTrackTime(-5), '0:00');

  assert.equal(resolvePublicAudioPath('track1.mp3', '/'), '/audio/track1.mp3');
  assert.equal(resolvePublicAudioPath('track5.mp3', '/murrgrad/'), '/murrgrad/audio/track5.mp3');
  assert.equal(resolvePublicAudioPath('/track2.mp3', '/sub'), '/sub/audio/track2.mp3');
});
