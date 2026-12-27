import {hydrateGameState, type GameState} from './gameLogic';

export const SAVE_BACKUP_PREFIX = 'MRG1:';

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Кодирует состояние игры в компактную строку карты памяти PS1 (`MRG1:...`).
 * Поддерживает полную кириллицу (UTF-8) и работает одинаково в браузере и Node.
 */
export function encodeSaveCode(state: GameState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  return `${SAVE_BACKUP_PREFIX}${bytesToBase64(bytes)}`;
}

export type DecodeSaveResult =
  | {ok: true; state: GameState}
  | {ok: false; error: string};

/**
 * Безопасно декодирует и валидирует код сохранения карты памяти PS1.
 * Никогда не бросает исключение на битой, пустой или чужой строке.
 */
export function decodeSaveCode(rawInput: string, now: Date = new Date()): DecodeSaveResult {
  if (typeof rawInput !== 'string') {
    return {ok: false, error: 'Вставь код сохранения карты памяти.'};
  }

  const trimmed = rawInput.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return {ok: false, error: 'Поле пустое — вставь код сохранения.'};
  }

  let payload = trimmed;
  if (payload.startsWith(SAVE_BACKUP_PREFIX)) {
    payload = payload.slice(SAVE_BACKUP_PREFIX.length);
  } else {
    return {
      ok: false,
      error: 'Неверный формат кода (должен начинаться с MRG1:).',
    };
  }

  if (!payload || !/^[A-Za-z0-9+/=]+$/.test(payload)) {
    return {ok: false, error: 'Код повреждён — проверь, что он скопирован полностью.'};
  }

  try {
    const bytes = base64ToBytes(payload);
    const decodedText = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    const parsed: unknown = JSON.parse(decodedText);

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {ok: false, error: 'Некорректная структура сейва.'};
    }

    const candidate = parsed as Record<string, unknown>;
    const hasCoreFields =
      typeof candidate.stats === 'object' &&
      candidate.stats !== null &&
      typeof candidate.economy === 'object' &&
      candidate.economy !== null &&
      typeof candidate.progression === 'object' &&
      candidate.progression !== null;

    if (!hasCoreFields) {
      return {ok: false, error: 'Это не сейв «Муррграда» — не хватает данных игры.'};
    }

    const hydrated = hydrateGameState(parsed, now);
    return {ok: true, state: hydrated};
  } catch {
    return {ok: false, error: 'Не удалось прочитать код сейва — проверь целостность строки.'};
  }
}
