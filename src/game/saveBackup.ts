import {
  CURRENT_SCHEMA_VERSION,
  formatDateKey,
  migrateSave,
  type GameState,
} from './gameLogic';

export const SAVE_BACKUP_PREFIX = 'MURR1:';
export const LEGACY_SAVE_BACKUP_PREFIX = 'MRG1:';

interface Murr1Envelope {
  v: number;
  cs: string;
  d: GameState;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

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
 * Детерминированная каноническая сериализация JSON с сортировкой ключей,
 * чтобы контрольная сумма всегда совпадала между iOS Safari, Chrome и Node.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalizeJson(item))).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(record[k])}`).join(',')}}`;
}

/**
 * Вычисляет 32-битную контрольную сумму CRC32 (8 hex-символов) для версии схемы и данных сейва.
 */
export function computeSaveChecksum(version: number, payload: unknown): string {
  const canonical = typeof payload === 'string' ? payload : canonicalizeJson(payload);
  const bytes = new TextEncoder().encode(`v${Math.floor(version)}:${canonical}`);
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

/**
 * Кодирует полное состояние игры в компактную строку карты памяти PS1 (`MURR1:<base64>`)
 * с версией схемы (`v`) и контрольной суммой (`cs`).
 * Поддерживает полную кириллицу (UTF-8) и работает одинаково в браузере и Node.
 */
export function encodeSaveCode(state: GameState): string {
  const version =
    typeof state.schemaVersion === 'number' && Number.isFinite(state.schemaVersion)
      ? Math.max(1, Math.floor(state.schemaVersion))
      : CURRENT_SCHEMA_VERSION;
  const normalizedState: GameState = {
    ...state,
    schemaVersion: version,
  };
  const envelope: Murr1Envelope = {
    v: version,
    cs: computeSaveChecksum(version, normalizedState),
    d: normalizedState,
  };
  const json = JSON.stringify(envelope);
  const bytes = new TextEncoder().encode(json);
  return `${SAVE_BACKUP_PREFIX}${bytesToBase64(bytes)}`;
}

export function buildSaveFileName(now: Date = new Date()): string {
  return `murrgrad-save-${formatDateKey(now)}.murr`;
}

export type DecodeSaveResult =
  | {ok: true; state: GameState; fromVersion: number; format: 'MURR1' | 'MRG1' | 'json'}
  | {ok: false; error: string};

function hasCoreGameFields(candidate: Record<string, unknown>): boolean {
  return (
    typeof candidate.stats === 'object' &&
    candidate.stats !== null &&
    typeof candidate.economy === 'object' &&
    candidate.economy !== null &&
    typeof candidate.progression === 'object' &&
    candidate.progression !== null
  );
}

function decodeMurr1Envelope(
  parsed: unknown,
  now: Date,
  format: 'MURR1' | 'json',
): DecodeSaveResult {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {ok: false, error: 'Некорректная структура сохранения.'};
  }
  const env = parsed as Record<string, unknown>;
  const version = env.v;
  const checksum = env.cs;
  const data = env.d;

  if (
    typeof version !== 'number' ||
    !Number.isFinite(version) ||
    version < 1 ||
    typeof checksum !== 'string' ||
    !/^[0-9a-f]{8}$/i.test(checksum)
  ) {
    return {
      ok: false,
      error: 'Повреждён заголовок карты памяти — проверь целостность кода.',
    };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {ok: false, error: 'В коде отсутствуют данные игры.'};
  }

  const candidate = data as Record<string, unknown>;
  if (!hasCoreGameFields(candidate)) {
    return {ok: false, error: 'Это не сейв «Муррграда» — не хватает данных игры.'};
  }

  const expectedChecksum = computeSaveChecksum(version, candidate);
  if (expectedChecksum.toLowerCase() !== checksum.toLowerCase()) {
    return {
      ok: false,
      error: 'Контрольная сумма не совпадает — код повреждён или скопирован не полностью.',
    };
  }

  const migrated = migrateSave(candidate, Math.floor(version), now);
  return {ok: true, state: migrated, fromVersion: Math.floor(version), format};
}

/**
 * Безопасно декодирует, проверяет контрольную сумму и мигрирует код сохранения
 * карты памяти PS1 (`MURR1:<base64>`, устаревший `MRG1:<base64>` или JSON-файл `.murr`/`.json`).
 * Никогда не бросает исключение на битой, пустой или чужой строке.
 */
export function decodeSaveCode(rawInput: string, now: Date = new Date()): DecodeSaveResult {
  if (typeof rawInput !== 'string') {
    return {ok: false, error: 'Вставь код сохранения карты памяти.'};
  }

  const strippedOuter = rawInput.trim();
  if (!strippedOuter) {
    return {ok: false, error: 'Поле пустое — вставь код сохранения.'};
  }

  // Поддержка импорта из JSON-файла (`.json` / `.murr`), содержащего `{ code: "MURR1:..." }` или конверт `{ v, cs, d }`
  if (strippedOuter.startsWith('{')) {
    try {
      const parsedJson: unknown = JSON.parse(strippedOuter);
      if (!parsedJson || typeof parsedJson !== 'object' || Array.isArray(parsedJson)) {
        return {ok: false, error: 'Некорректный файл сохранения.'};
      }
      const obj = parsedJson as Record<string, unknown>;
      if (typeof obj.code === 'string') {
        return decodeSaveCode(obj.code, now);
      }
      if ('v' in obj && 'cs' in obj && 'd' in obj) {
        return decodeMurr1Envelope(obj, now, 'json');
      }
      return {
        ok: false,
        error: 'Файл не содержит контрольной суммы MURR1 — используй актуальный экспорт.',
      };
    } catch {
      return {ok: false, error: 'Файл сохранения повреждён — не удалось прочитать JSON.'};
    }
  }

  const compact = strippedOuter.replace(/\s+/g, '');

  // Новый формат MURR1:<base64> с версией схемы и контрольной суммой
  if (compact.startsWith(SAVE_BACKUP_PREFIX)) {
    const payload = compact.slice(SAVE_BACKUP_PREFIX.length);
    if (!payload || !/^[A-Za-z0-9+/=]+$/.test(payload)) {
      return {ok: false, error: 'Код повреждён — проверь, что он скопирован полностью.'};
    }
    try {
      const bytes = base64ToBytes(payload);
      const decodedText = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
      const parsed: unknown = JSON.parse(decodedText);
      return decodeMurr1Envelope(parsed, now, 'MURR1');
    } catch {
      return {ok: false, error: 'Не удалось прочитать код сейва — проверь целостность строки.'};
    }
  }

  // Обратная совместимость со старым форматом MRG1:<base64>
  if (compact.startsWith(LEGACY_SAVE_BACKUP_PREFIX)) {
    const payload = compact.slice(LEGACY_SAVE_BACKUP_PREFIX.length);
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
      if (!hasCoreGameFields(candidate)) {
        return {ok: false, error: 'Это не сейв «Муррграда» — не хватает данных игры.'};
      }
      const fromVersion =
        typeof candidate.schemaVersion === 'number' && Number.isFinite(candidate.schemaVersion)
          ? Math.max(1, Math.floor(candidate.schemaVersion))
          : 1;
      const migrated = migrateSave(candidate, fromVersion, now);
      return {ok: true, state: migrated, fromVersion, format: 'MRG1'};
    } catch {
      return {ok: false, error: 'Не удалось прочитать код сейва — проверь целостность строки.'};
    }
  }

  return {
    ok: false,
    error: 'Неверный формат кода (должен начинаться с MURR1:).',
  };
}
