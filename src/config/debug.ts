import type {EventThemeOverride} from '../game/newYearEvent';

/**
 * Скрытый конфиг дебаг/чит-меню «Муррграда».
 */
export const DEBUG_ACCESS_KEY = 'MrrG#9x!kP72_vQ4$';
export const DEBUG_TAP_REQUIRED = 7;
export const DEBUG_TAP_WINDOW_MS = 4000;
export const DEBUG_KEYBOARD_SECRET = 'devmode';
export const DEBUG_DATE_STORAGE_KEY = 'murrgrad_debug_date_v1';
export const DEBUG_EVENT_THEME_STORAGE_KEY = 'murrgrad_debug_event_theme_v1';
export const PROTOCOL_P1_CODE = '133722';

export interface DebugDatePreset {
  id: string;
  label: string;
  isoDate: string | null; // YYYY-MM-DD or null for real clock
}

export const DEBUG_DATE_PRESETS: DebugDatePreset[] = [
  {id: 'dec31', label: '31 дек', isoDate: '2026-12-31'},
  {id: 'feb12', label: '12 фев', isoDate: '2027-02-12'},
  {id: 'feb14', label: '14 фев', isoDate: '2027-02-14'},
  {id: 'feb15', label: '15 фев', isoDate: '2027-02-15'},
  {id: 'mar8', label: '8 мар', isoDate: '2027-03-08'},
  {id: 'real', label: 'Реальная дата', isoDate: null},
];

let simulatedIsoDate: string | null = loadInitialSimulatedDate();
let debugEventThemeOverride: EventThemeOverride = loadInitialEventThemeOverride();

function loadInitialSimulatedDate(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEBUG_DATE_STORAGE_KEY);
    if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

function loadInitialEventThemeOverride(): EventThemeOverride {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(DEBUG_EVENT_THEME_STORAGE_KEY);
    if (
      raw === 'default' ||
      raw === 'newyear' ||
      raw === 'valentine' ||
      raw === 'march8' ||
      raw === 'auto'
    ) {
      return raw;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function getDebugEventThemeOverride(): EventThemeOverride {
  return debugEventThemeOverride;
}

export function setDebugEventThemeOverride(mode: EventThemeOverride): EventThemeOverride {
  const normalized: EventThemeOverride =
    mode === 'default' || mode === 'newyear' || mode === 'valentine' || mode === 'march8'
      ? mode
      : 'auto';
  debugEventThemeOverride = normalized;
  if (typeof window !== 'undefined') {
    try {
      if (normalized === 'auto') {
        window.localStorage.removeItem(DEBUG_EVENT_THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(DEBUG_EVENT_THEME_STORAGE_KEY, normalized);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return normalized;
}

export function getDebugSimulatedDate(): string | null {
  return simulatedIsoDate;
}

export function setDebugSimulatedDate(isoDate: string | null): string | null {
  const normalized =
    isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim()) ? isoDate.trim() : null;
  simulatedIsoDate = normalized;
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(DEBUG_DATE_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(DEBUG_DATE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return normalized;
}

/**
 * Единый хелпер текущей игровой даты (учитывает симулятор даты из Дебаг-меню).
 * Сохраняет текущие часы/минуты реального времени, подменяя календарный день.
 */
export function getGameDate(realNow: Date = new Date()): Date {
  if (!simulatedIsoDate) {
    return new Date(realNow.getTime());
  }
  const [yStr, mStr, dStr] = simulatedIsoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return new Date(realNow.getTime());
  }
  const simulated = new Date(realNow.getTime());
  simulated.setFullYear(year, month - 1, day);
  return simulated;
}

export function isValidDebugKey(candidate: string): boolean {
  return candidate === DEBUG_ACCESS_KEY;
}

export function isValidProtocolP1Code(candidate: string): boolean {
  return candidate.trim() === PROTOCOL_P1_CODE;
}

/**
 * Регистрирует тап по скрытой зоне и возвращает true ровно на 7-м тапе в пределах 4 секунд.
 */
export function recordDebugTap(
  prevTimestamps: readonly number[],
  nowMs: number,
  requiredCount: number = DEBUG_TAP_REQUIRED,
  windowMs: number = DEBUG_TAP_WINDOW_MS,
): {nextTimestamps: number[]; unlocked: boolean} {
  const recent = prevTimestamps.filter((ts) => nowMs - ts <= windowMs);
  recent.push(nowMs);
  if (recent.length >= requiredCount) {
    return {nextTimestamps: [], unlocked: true};
  }
  return {nextTimestamps: recent, unlocked: false};
}

/**
 * Накапливает последовательность нажатых клавиш и возвращает true при наборе `devmode`.
 */
export function advanceDevModeSequence(
  prevBuffer: string,
  key: string,
  secret: string = DEBUG_KEYBOARD_SECRET,
): {nextBuffer: string; matched: boolean} {
  if (key.length !== 1) {
    return {nextBuffer: prevBuffer, matched: false};
  }
  const lower = key.toLowerCase();
  if (!/^[a-z]$/.test(lower)) {
    return {nextBuffer: '', matched: false};
  }
  const next = (prevBuffer + lower).slice(-secret.length);
  if (next === secret) {
    return {nextBuffer: '', matched: true};
  }
  return {nextBuffer: next, matched: false};
}
