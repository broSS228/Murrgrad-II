import type {RoomAssetKey} from '../config/assets';

export const TEDDY_FIRST_TAP_LINE = 'Тсс… я вообще-то живой, только коту не говори 🧸';

export const TEDDY_RARE_WHISPERS: readonly string[] = [
  'Эй, а меня погладить?',
  'Я всё вижу с кровати 👀',
  'Он опять про пельмени думает',
  'Котя, он тебя реально обожает, отвечаю',
  'Никому не говори, что я умею разговаривать',
];

export const TEDDY_RARE_WHISPER_CHANCE = 0.01;
export const TEDDY_WHISPER_DURATION_MS = 3500;
export const TEDDY_FIRST_TAP_DURATION_MS = 4500;

/**
 * При каждом тапе по котику в комнате Кошкомальчика с шансом 1% (0.01)
 * возвращает короткий шёпот плюшевого мишки с кровати.
 */
export function maybePickTeddyWhisper(
  activeRoom: RoomAssetKey,
  rollRand: number = Math.random(),
  pickRand: number = Math.random(),
): string | null {
  if (activeRoom !== 'catboy') return null;
  if (!Number.isFinite(rollRand) || rollRand >= TEDDY_RARE_WHISPER_CHANCE) {
    return null;
  }
  const safePick = Math.max(0, Math.min(0.999999, Number.isFinite(pickRand) ? pickRand : 0));
  const idx = Math.floor(safePick * TEDDY_RARE_WHISPERS.length);
  return TEDDY_RARE_WHISPERS[idx] ?? TEDDY_RARE_WHISPERS[0];
}
