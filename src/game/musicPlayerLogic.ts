export type CdPlayerStatus = 'idle' | 'buffering' | 'playing' | 'paused' | 'error';

export const CD_PLAYER_DEFAULT_VOLUME = 0.45;

export const CD_PLAYER_FOOTNOTE =
  'Тут могло бы быть больше треков, если бы ты слушала чуть менее нишевых артистов';

export const CD_PLAYER_STATUS_LABELS: Record<CdPlayerStatus, string> = {
  idle: '8-BIT CD · НАЖМИ PLAY',
  buffering: 'БУФЕРИЗАЦИЯ...',
  playing: 'ИГРАЕТ 8-BIT · STEREO',
  paused: 'ПАУЗА',
  error: 'ДИСК НЕ ВСТАВЛЕН',
};

export function getCdPlayerStatusLabel(status: CdPlayerStatus): string {
  return CD_PLAYER_STATUS_LABELS[status];
}

export function getNextTrackIndex(currentIndex: number, totalTracks: number): number {
  if (totalTracks <= 0) return 0;
  const safe = Number.isFinite(currentIndex) ? Math.floor(currentIndex) : 0;
  return ((safe + 1) % totalTracks + totalTracks) % totalTracks;
}

export function getPrevTrackIndex(currentIndex: number, totalTracks: number): number {
  if (totalTracks <= 0) return 0;
  const safe = Number.isFinite(currentIndex) ? Math.floor(currentIndex) : 0;
  return ((safe - 1) % totalTracks + totalTracks) % totalTracks;
}

export function clampSeekTime(targetSec: number, durationSec: number): number {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (!Number.isFinite(targetSec) || targetSec <= 0) return 0;
  if (safeDuration <= 0) return 0;
  return Math.min(safeDuration, Math.max(0, targetSec));
}

export function computeSeekTimeFromRatio(ratio: number, durationSec: number): number {
  if (!Number.isFinite(ratio)) return 0;
  const clampedRatio = Math.min(1, Math.max(0, ratio));
  return clampSeekTime(clampedRatio * durationSec, durationSec);
}

export function formatTrackTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const safe = Math.floor(sec);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function resolvePublicAudioPath(fileName: string, baseUrl: string = '/'): string {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const cleanFile = fileName.replace(/^\/+/, '');
  return `${normalizedBase}audio/${cleanFile}`;
}
