export type BootTurnAssetKey =
  | 'kittenGinger'
  | 'catTurn45'
  | 'catTurn90'
  | 'catTurn135'
  | 'catTurn180';

export interface BootTurntableFrame {
  index: number;
  angleDeg: number;
  assetKey: BootTurnAssetKey;
  mirrorX: boolean;
}

/** Плавный оборот 360° за ~1.92 сек (8 кадров × 240 мс). */
export const BOOT_TURNTABLE_INTERVAL_MS = 240;

/**
 * 8-ракурсная PS1-вертушка котёнка на 360° без CSS rotateY и без затемнения:
 * 0° → 45° → 90° → 135° → 180° (спина с хвостом) → 225° (mirror) → 270° (mirror) → 315° (mirror).
 */
export const BOOT_TURNTABLE_FRAMES: readonly BootTurntableFrame[] = [
  {index: 0, angleDeg: 0, assetKey: 'kittenGinger', mirrorX: false},
  {index: 1, angleDeg: 45, assetKey: 'catTurn45', mirrorX: false},
  {index: 2, angleDeg: 90, assetKey: 'catTurn90', mirrorX: false},
  {index: 3, angleDeg: 135, assetKey: 'catTurn135', mirrorX: false},
  {index: 4, angleDeg: 180, assetKey: 'catTurn180', mirrorX: false},
  {index: 5, angleDeg: 225, assetKey: 'catTurn135', mirrorX: true},
  {index: 6, angleDeg: 270, assetKey: 'catTurn90', mirrorX: true},
  {index: 7, angleDeg: 315, assetKey: 'catTurn45', mirrorX: true},
] as const;

export const BOOT_TURNTABLE_ASSET_KEYS: readonly BootTurnAssetKey[] = [
  'kittenGinger',
  'catTurn45',
  'catTurn90',
  'catTurn135',
  'catTurn180',
] as const;

export function getNextTurntableFrameIndex(currentIndex: number): number {
  const len = BOOT_TURNTABLE_FRAMES.length;
  const safe = Number.isFinite(currentIndex) ? Math.floor(currentIndex) : 0;
  return (((safe + 1) % len) + len) % len;
}
