import {
  normalizeFurPresetId,
  type KittenEmotionKey,
  type RoomAssetKey,
} from '../config/assets';
import type {FoodItem} from '../data/gameContent';
import {WARDROBE_ITEMS, type CaseId, type Rarity} from '../data/stage2Content';

export type ThemePreference = 'auto' | 'day' | 'night';
export type ResolvedTheme = 'day' | 'night';
export type NavTabId = 'room' | 'fridge' | 'wardrobe' | 'games' | 'mail';
export type SleepPhase = 'awake' | 'walking_to_bed' | 'sleeping' | 'waking_up';
export type RhythmRank = 'S' | 'A' | 'B' | 'C';

export interface KittenStats {
  hunger: number; // 0..100
  mood: number; // 0..100
  energy: number; // 0..100
}

export interface FreeCaseInventory {
  common_case: number;
  legendary_case: number;
}

export interface CaseInventory {
  common: number;
  legendary: number;
}

export type CaseTypeKey = 'common' | 'legendary';

export interface NyGiftBoxesClaimed {
  red: boolean;
  purple: boolean;
  gold: boolean;
}

export interface GameEconomy {
  coins: number;
  totalEarnedCoins: number;
  /** Сколько Мурр-коинов уже выпало за поглаживания сегодня (лимит 25/день) */
  petCoinsEarnedToday: number;
  /** Дата текущего дневного лимита поглаживаний (YYYY-MM-DD) */
  petCoinsDateKey: string;
  /** Время последнего выпадения монетки за поглаживание (epoch ms, кулдаун 10с) */
  lastPetCoinAt: number;
  /** Дата последнего получения бонуса +5 монет от собачки (раз в день) */
  lastDogCoinDateKey: string | null;
  /** Бесплатные кейсы-токены из трофеев и подарков */
  freeCases: FreeCaseInventory;
}

export interface GameProgression {
  friendshipLevel: number;
  xp: number;
  streakDays: number;
  lastVisitDate: string; // YYYY-MM-DD
  totalPets: number;
  totalFeeds: number;
  /** Уникальные ID блюд из холодильника, которыми уже кормили котёнка */
  triedFoodIds: string[];
  /** Сколько раз укладывали котёнка спать на кроватку */
  totalSleeps: number;
}

export type LedStripColorId = 'purple' | 'pink' | 'cyan' | 'amber';

export interface GamePreferences {
  activeRoom: RoomAssetKey;
  themePreference: ThemePreference;
  soundEnabled: boolean;
  isSleeping: boolean;
  /** Постоянный CRT-экран (ретро PS1) — включён по умолчанию, отключается в Настройках */
  crtEnabled: boolean;
  /** Алиас для обратной совместимости со старыми сейвами */
  ps1Mode: boolean;
  /** 1. PS1 Дрожание полигонов (Vertex Wobble) */
  vertexWobble: boolean;
  /** 2. 16-битный PS1-дитеринг */
  dithering16Bit: boolean;
  /** 3. ЭЛТ-линза и RGB-свечение */
  crtCurvatureRgb: boolean;
  /** 4. Вибрация DualShock (Отдача) */
  dualshockHaptics: boolean;
  /** 5. Турбо-открытие кейсов (2.5x быстрее) */
  turboCases: boolean;
  /** Цвет неоновой LED-ленты на потолке в обычной теме */
  ledStripColor?: LedStripColorId;
}

export type EarringSide = 'both' | 'left' | 'right';

export interface KittenAppearance {
  furPresetId: string;
  leftEyeColor: string;
  rightEyeColor: string;
  heterochromia: boolean;
  /** Кастомный hex-цвет шерсти (#RRGGBB) для Canvas-перекраски на базе kitten-white.png */
  customFurColor?: string | null;
  /** На каких ушках отображать серьги-кресты */
  earringSide?: EarringSide;
  customTintEnabled?: boolean;
  customHue?: number; // -30..30 deg
  customSaturate?: number; // 80..125 %
  customBrightness?: number; // 90..115 %
}

export type LayerCalibrationKey = 'eyes' | 'top' | 'neck' | 'ears' | 'face' | 'head';

export interface LayerOffset {
  x: number; // percentage shift -20..20
  y: number; // percentage shift -20..20
  scale: number; // multiplier 0.6..1.5
}

export type LayerCalibrationMap = Record<LayerCalibrationKey, LayerOffset>;

export interface MailboxState {
  lastComplimentIndex: number;
  missYouCount: number;
  lastComplimentText: string | null;
}

export interface EquippedItems {
  top?: string;
  neck?: string;
  ears?: string;
  face?: string;
  head?: string;
  special?: string;
}

export interface OwnedCoupon {
  id: string;
  itemId: string;
  title: string;
  description: string;
  rarity: Rarity;
  wonAt: string;
  used: boolean;
  usedAt?: string;
}

export interface ArcadeBestScores {
  neon_rider: number;
  neon_arkanoid: number;
  suika_food: number;
}

export interface GameStats {
  bestCatcherScore: number;
  memoryWins: number;
  totalCasesOpened: number;
  bestNeonRiderScore: number;
  bestClawScore: number;
  clawPrizesWon: number;
  bestRhythmScore: number;
  rhythmBestRank: RhythmRank | null;
  playedNeonRider: boolean;
  playedClaw: boolean;
  playedRhythm: boolean;
  bestArkanoidScore: number;
  arkanoidBlocksBroken: number;
  arkanoidBestWave: number;
  playedArkanoid: boolean;
  bestSuikaScore: number;
  suikaMaxTier: number;
  playedSuika: boolean;
  bestScores: ArcadeBestScores;
}

export interface AchievementFlags {
  hasSleptOnBed: boolean;
  hasPettedDoggy: boolean;
  playedCatcher: boolean;
  playedMemory: boolean;
  visitedNightMode: boolean;
  hasWonLegendary: boolean;
  hasRevealedMythic: boolean;
  /** Найдена первая пасхалка на обороте polaroid-1 */
  foundFirstEasterEgg?: boolean;
}

export interface ValentineClaimedState {
  d12: boolean;
  d14: boolean;
  d15: boolean;
}

export interface ValentineGameRewardTracker {
  dateKey: string;
  count: number;
}

export interface ValentineBestScores {
  cupid: number;
  catcher: number;
  memoryMoves: number;
}

export interface CouponLastDropMap {
  dodo: number | null;
  marmalade: number | null;
  massage: number | null;
}

/**
 * Единая JSON-структура состояния игры (готова к переносу в Supabase `game_saves` таблицу).
 */
export interface GameState {
  schemaVersion: number;
  /** Версия дефолтной калибровки слоёв — при повышении старые сдвиги сбрасываются к точным координатам */
  calibrationVersion?: number;
  playerName: string;
  stats: KittenStats;
  economy: GameEconomy;
  progression: GameProgression;
  preferences: GamePreferences;
  appearance: KittenAppearance;
  layerCalibration: LayerCalibrationMap;
  mailbox: MailboxState;
  ownedItems: string[];
  equipped: EquippedItems;
  /** Сохранённые пресеты образов Шкафа (СЕТ 1 / 2 / 3) */
  savedOutfits?: Array<EquippedItems | null>;
  coupons: OwnedCoupon[];
  gameStats: GameStats;
  /** Ключи полученных подарков календаря (YYYY-MM-DD) — защита от повторного сбора */
  claimedHolidayIds: string[];
  /** Даты прочитанных «Писем дня» (YYYY-MM-DD) — архив и защита от повторного бонуса +30 монет */
  readDailyLetterDates: string[];
  /** ID полученных наград за трофеи карты памяти PS1 */
  claimedAchievementIds: string[];
  /** Памятные праздничные значки/статусы */
  holidayBadges: string[];
  /** Флаги прогресса ачивок */
  achievementFlags: AchievementFlags;
  /** Текущий день цикла 7-дневных ежедневных наград (1..7) */
  dailyRewardDay: number;
  /** Дата последнего сбора ежедневной награды (YYYY-MM-DD по getGameDate()) */
  lastDailyClaimDate: string | null;
  /** Количество полностью завершённых 7-дневных циклов */
  dailyCyclesCompleted: number;
  /** Инвентарь хранения кейсов на складе */
  caseInventory: CaseInventory;
  /** Одноразовый флаг выдачи бесплатного стартового пака (5 обычных + 2 легендарных) */
  starterCasesGranted: boolean;
  /** Статус распаковки 3 стартовых новогодних подарков (красная / фиолетовая / золотая коробки) */
  nyGiftBoxesClaimed: NyGiftBoxesClaimed;
  /** Новый игрок ещё не распаковал стартовый пак подарков (показывает кнопку даже вне 31 дек – 7 янв) */
  nyStarterPackPending: boolean;
  /** Статус 3-дневной полосы подарков романтического ивента 12–15 февраля */
  valentineClaimed: ValentineClaimedState;
  /** Счётчик наградных запусков ивентовых мини-игр 14 февраля за текущую дату (макс. 3/день) */
  valentineGameRewards: ValentineGameRewardTracker;
  /** Лучшие рекорды 3 ивентовых мини-игр 14 февраля */
  valentineBestScores: ValentineBestScores;
  /** Список ID найденных тюльпанов квеста М1 «8 Марта» (из 8) */
  march8Tulips: string[];
  /** Получен ли финальный весенний приз за сбор всех 8 тюльпанов */
  march8RewardClaimed: boolean;
  /** ID уже показанных фраз котика для Shuffle-Bag (без повторов до конца колоды из 220 фраз) */
  seenPhraseIds: string[];
  /** Индивидуальные метки последнего выпадения каждого личного купона (epoch ms, КД 30 дней) */
  couponLastDropAt: CouponLastDropMap;
  /** Сработал ли скрытый 100% дроп «Мармеладок» из самого первого Легендарного кейса */
  firstLegendaryCouponDone: boolean;
  /** Выпадал ли купон «Додо Пицца» хотя бы 1 раз */
  dodoWonOnce: boolean;
  /** Выпадал ли купон «Массаж» хотя бы 1 раз */
  massageWonOnce: boolean;
  /** Показано ли атмосферное интро первого запуска «ВАШ ПЕРСОНАЛЬНЫЙ КОТЁНОК» */
  introSeen: boolean;
  /** Показано ли последовательное новогоднее поздравление «С НОВЫМ ГОДОМ!» */
  nyWelcomeShown: boolean;
  /** Явный флаг одноразовой выдачи новогоднего подарка приветствия (синхронизируется с nyWelcomeShown) */
  nyWelcomeClaimed: boolean;
  /** Единый дедуплицированный реестр всех полученных разовых подарков, коробок, писем и пасхалок */
  claimedGiftIds: string[];
  /** Найдена ли пасхалка на плюшевом мишке в комнате Кошкомальчика (после открытия мишка навсегда некликабелен) */
  teddyEasterEggFound: boolean;
  lastUpdatedAt: number; // epoch ms
  lastDogTapAt: number; // epoch ms
}

export function appendUniqueId(list: readonly string[] | undefined, id: string): string[] {
  const base = Array.isArray(list) ? list : [];
  if (base.includes(id)) return [...base];
  return [...base, id];
}

export const INITIAL_COINS = 250;
export const STARTER_COMMON_CASES = 5;
export const STARTER_LEGENDARY_CASES = 2;
export const DOG_TAP_COOLDOWN_MS = 4000;
export const DOG_DAILY_COIN_REWARD = 5;
export const PET_COIN_COOLDOWN_MS = 10_000;
export const PET_DAILY_COIN_CAP = 25;
export const STORAGE_KEY = 'murrgrad_state_v1';
export const BACKUP_STORAGE_KEY = 'murrgrad_backup_last_good';
export const CURRENT_SCHEMA_VERSION = 4;
export const CURRENT_CALIBRATION_VERSION = 5;

const VALID_WARDROBE_ITEM_IDS = new Set<string>(WARDROBE_ITEMS.map((item) => item.id));
export const PS2_STARTER_WARDROBE_IDS = [
  'thrasher_racing',
  'spike_choker',
  'cross_earrings',
] as const;

export function createDefaultAppearance(): KittenAppearance {
  return {
    furPresetId: 'ginger',
    leftEyeColor: 'purple',
    rightEyeColor: 'purple',
    heterochromia: false,
    customFurColor: null,
    earringSide: 'both',
    customTintEnabled: false,
    customHue: 0,
    customSaturate: 100,
    customBrightness: 100,
  };
}

export function buildCustomTintFilter(appearance: KittenAppearance): string {
  if (!appearance.customTintEnabled) return 'none';
  const hue = Math.max(-30, Math.min(30, Math.round(appearance.customHue ?? 0)));
  const sat = Math.max(80, Math.min(125, Math.round(appearance.customSaturate ?? 100)));
  const bright = Math.max(90, Math.min(115, Math.round(appearance.customBrightness ?? 100)));
  if (hue === 0 && sat === 100 && bright === 100) return 'none';
  const parts: string[] = [];
  if (hue !== 0) parts.push(`hue-rotate(${hue}deg)`);
  if (sat !== 100) parts.push(`saturate(${sat}%)`);
  if (bright !== 100) parts.push(`brightness(${bright}%)`);
  return parts.join(' ');
}

export function createDefaultLayerCalibration(): LayerCalibrationMap {
  return {
    eyes: {x: 0, y: 0, scale: 1},
    top: {x: 0, y: 0, scale: 1},
    neck: {x: 0, y: 0, scale: 1},
    ears: {x: 0, y: 0, scale: 1},
    face: {x: 0, y: 0, scale: 1},
    head: {x: 0, y: 0, scale: 1},
  };
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_RARITIES = new Set<Rarity>([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
]);
const VALID_RHYTHM_RANKS = new Set<RhythmRank>(['S', 'A', 'B', 'C']);

const REMOVED_LEGACY_COUPON_IDS = new Set<string>([
  'coupon_truth_dare_18',
  'coupon_private_dance',
  'coupon_catboy_mode',
  'coupon_your_rules_night',
  'coupon_new_experiment',
  'coupon_massage_plus',
  'coupon_secret_wish_18',
  'coupon_kisses_15',
]);

function safeInt(value: unknown, fallback: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return Math.max(min, Math.floor(fallback));
  }
  return Math.max(min, Math.floor(value));
}

export function clampStat(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function formatDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isNightHour(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 21 || hour < 6;
}

export function resolveTheme(pref: ThemePreference, date: Date = new Date()): ResolvedTheme {
  if (pref === 'day' || pref === 'night') return pref;
  return isNightHour(date) ? 'night' : 'day';
}

/**
 * Прогрессивный множитель дохода (ТОЛЬКО для мини-игр и кликов по котёнку):
 * Уровень 1 -> ×1.00, +0.05 за уровень, жёсткий потолок ×2.00 (с 21 уровня).
 */
export function getIncomeMultiplier(level: number): number {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return Math.min(2.0, Number((1 + Math.max(0, safeLevel - 1) * 0.05).toFixed(2)));
}

/**
 * Применяет множитель уровня (используется строго для мини-игр и поглаживаний котёнка).
 */
export function applyIncomeMultiplier(baseCoins: number, level: number): number {
  if (!Number.isFinite(baseCoins) || baseCoins <= 0) return 0;
  return Math.max(1, Math.round(baseCoins * getIncomeMultiplier(level)));
}

/**
 * Прогрессивная кривая опыта: уровни набираются плавно и не упираются в ×2.0 за один день.
 */
export function xpForNextLevel(level: number): number {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return Math.round(120 + (safeLevel - 1) * 75 + Math.pow(safeLevel - 1, 2) * 14);
}

export const getXpForNextLevel = xpForNextLevel;

export function applyXpGain(
  currentLevel: number,
  currentXp: number,
  xpGain: number,
): {friendshipLevel: number; xp: number; leveledUp: boolean} {
  let level = Math.max(1, Math.floor(currentLevel));
  let xp = Math.max(0, Math.floor(currentXp) + Math.max(0, Math.floor(xpGain)));
  let leveledUp = false;

  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }

  return {friendshipLevel: level, xp, leveledUp};
}

export function caseIdToType(caseId: CaseId): CaseTypeKey {
  return caseId === 'legendary_case' ? 'legendary' : 'common';
}

export function caseTypeToId(type: CaseTypeKey): CaseId {
  return type === 'legendary' ? 'legendary_case' : 'common_case';
}

export function syncCaseInventory(state: GameState, nextInventory: CaseInventory): GameState {
  const safeCommon = Math.max(0, Math.floor(Number.isFinite(nextInventory.common) ? nextInventory.common : 0));
  const safeLegendary = Math.max(
    0,
    Math.floor(Number.isFinite(nextInventory.legendary) ? nextInventory.legendary : 0),
  );
  return {
    ...state,
    caseInventory: {
      common: safeCommon,
      legendary: safeLegendary,
    },
    economy: {
      ...state.economy,
      freeCases: {
        common_case: safeCommon,
        legendary_case: safeLegendary,
      },
    },
  };
}

export function createInitialGameState(now: Date = new Date()): GameState {
  const todayKey = formatDateKey(now);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    calibrationVersion: CURRENT_CALIBRATION_VERSION,
    playerName: 'Марина',
    stats: {
      hunger: 78,
      mood: 82,
      energy: 86,
    },
    economy: {
      coins: INITIAL_COINS,
      totalEarnedCoins: INITIAL_COINS,
      petCoinsEarnedToday: 0,
      petCoinsDateKey: todayKey,
      lastPetCoinAt: 0,
      lastDogCoinDateKey: null,
      freeCases: {
        common_case: 0,
        legendary_case: 0,
      },
    },
    progression: {
      friendshipLevel: 1,
      xp: 12,
      streakDays: 1,
      lastVisitDate: todayKey,
      totalPets: 0,
      totalFeeds: 0,
      triedFoodIds: [],
      totalSleeps: 0,
    },
    preferences: {
      activeRoom: 'marina',
      themePreference: 'day',
      soundEnabled: true,
      isSleeping: false,
      crtEnabled: true,
      ps1Mode: true,
      vertexWobble: false,
      dithering16Bit: false,
      crtCurvatureRgb: false,
      dualshockHaptics: true,
      turboCases: false,
      ledStripColor: 'purple',
    },
    appearance: createDefaultAppearance(),
    layerCalibration: createDefaultLayerCalibration(),
    mailbox: {
      lastComplimentIndex: -1,
      missYouCount: 0,
      lastComplimentText: null,
    },
    ownedItems: [...PS2_STARTER_WARDROBE_IDS],
    equipped: {},
    savedOutfits: [null, null, null],
    coupons: [],
    gameStats: {
      bestCatcherScore: 0,
      memoryWins: 0,
      totalCasesOpened: 0,
      bestNeonRiderScore: 0,
      bestClawScore: 0,
      clawPrizesWon: 0,
      bestRhythmScore: 0,
      rhythmBestRank: null,
      playedNeonRider: false,
      playedClaw: false,
      playedRhythm: false,
      bestArkanoidScore: 0,
      arkanoidBlocksBroken: 0,
      arkanoidBestWave: 0,
      playedArkanoid: false,
      bestSuikaScore: 0,
      suikaMaxTier: -1,
      playedSuika: false,
      bestScores: {
        neon_rider: 0,
        neon_arkanoid: 0,
        suika_food: 0,
      },
    },
    claimedHolidayIds: [],
    readDailyLetterDates: [],
    claimedAchievementIds: [],
    holidayBadges: [],
    achievementFlags: {
      hasSleptOnBed: false,
      hasPettedDoggy: false,
      playedCatcher: false,
      playedMemory: false,
      visitedNightMode: false,
      hasWonLegendary: false,
      hasRevealedMythic: false,
      foundFirstEasterEgg: false,
    },
    dailyRewardDay: 1,
    lastDailyClaimDate: null,
    dailyCyclesCompleted: 0,
    caseInventory: {
      common: 0,
      legendary: 0,
    },
    starterCasesGranted: true,
    nyGiftBoxesClaimed: {
      red: false,
      purple: false,
      gold: false,
    },
    nyStarterPackPending: true,
    valentineClaimed: {
      d12: false,
      d14: false,
      d15: false,
    },
    valentineGameRewards: {
      dateKey: todayKey,
      count: 0,
    },
    valentineBestScores: {
      cupid: 0,
      catcher: 0,
      memoryMoves: 0,
    },
    march8Tulips: [],
    march8RewardClaimed: false,
    seenPhraseIds: [],
    couponLastDropAt: {
      dodo: null,
      marmalade: null,
      massage: null,
    },
    firstLegendaryCouponDone: false,
    dodoWonOnce: false,
    massageWonOnce: false,
    introSeen: false,
    nyWelcomeShown: false,
    nyWelcomeClaimed: false,
    claimedGiftIds: [],
    teddyEasterEggFound: false,
    lastUpdatedAt: now.getTime(),
    lastDogTapAt: 0,
  };
}

export function updateDailyStreak(state: GameState, todayDate: Date = new Date()): GameState {
  const todayKey = formatDateKey(todayDate);
  const resetPetCap = state.economy.petCoinsDateKey !== todayKey;
  if (state.progression.lastVisitDate === todayKey && !resetPetCap) {
    return state;
  }

  let nextStreak = state.progression.streakDays;
  let nextLastVisitDate = state.progression.lastVisitDate;
  if (state.progression.lastVisitDate !== todayKey) {
    const prev = new Date(`${state.progression.lastVisitDate}T00:00:00`);
    const curr = new Date(`${todayKey}T00:00:00`);
    const diffMs = curr.getTime() - prev.getTime();
    const diffDays = Number.isFinite(diffMs) ? Math.round(diffMs / (1000 * 60 * 60 * 24)) : 0;
    if (diffDays < 0) {
      // Перевод часов/даты назад не должен сбрасывать или позволять накрутить стрик
      nextStreak = safeInt(state.progression.streakDays, 1, 1);
      nextLastVisitDate = state.progression.lastVisitDate;
    } else {
      nextStreak = diffDays === 1 ? safeInt(state.progression.streakDays, 1, 1) + 1 : 1;
      nextLastVisitDate = todayKey;
    }
  }

  return {
    ...state,
    economy: resetPetCap
      ? {
          ...state.economy,
          petCoinsEarnedToday: 0,
          petCoinsDateKey: todayKey,
        }
      : state.economy,
    progression: {
      ...state.progression,
      streakDays: nextStreak,
      lastVisitDate: nextLastVisitDate,
    },
  };
}

/**
 * Плавное изменение статов со временем.
 * Котёнок НИКОГДА не умирает — при падении ниже 20% он просто дуется и просит внимания.
 */
export function calculateTimeDecay(state: GameState, nowMs: number): GameState {
  const elapsedMs = Math.max(0, nowMs - state.lastUpdatedAt);
  const elapsedMinutes = Math.min(elapsedMs / 60000, 12 * 60); // cap 12h

  if (elapsedMinutes < 1) {
    return state;
  }

  // Soft cozy decay rates: ~4 hunger/hour, ~3 mood/hour, ~3 energy/hour (or +18 energy/hour if sleeping)
  const hungerDrop = elapsedMinutes * (4 / 60);
  const moodDrop = elapsedMinutes * (3 / 60);
  const energyDelta = state.preferences.isSleeping
    ? elapsedMinutes * (18 / 60)
    : -elapsedMinutes * (3 / 60);

  const nextHunger = clampStat(state.stats.hunger - hungerDrop);
  const nextMood = clampStat(state.stats.mood - moodDrop);
  const nextEnergy = clampStat(state.stats.energy + energyDelta);

  if (
    nextHunger === state.stats.hunger &&
    nextMood === state.stats.mood &&
    nextEnergy === state.stats.energy
  ) {
    return {...state, lastUpdatedAt: nowMs};
  }

  return {
    ...state,
    stats: {
      hunger: nextHunger,
      mood: nextMood,
      energy: nextEnergy,
    },
    lastUpdatedAt: nowMs,
  };
}

export function isKittenSulky(stats: KittenStats): boolean {
  return stats.hunger < 20 || stats.mood < 20;
}

export function resolveKittenMood(
  state: GameState,
  transientMood: KittenEmotionKey | null,
): KittenEmotionKey {
  if (transientMood) return transientMood;
  if (state.preferences.isSleeping) return 'sleep';
  if (isKittenSulky(state.stats)) return 'sulky';
  if (state.stats.mood >= 88 && state.stats.hunger >= 50) return 'happy';
  return 'normal';
}

export interface PetResult {
  nextState: GameState;
  coinDropped: boolean;
  baseCoinsAwarded: number;
  coinsAwarded: number;
  multiplier: number;
  dailyCapReached: boolean;
  leveledUp: boolean;
  moodGain: number;
}

/**
 * Поглаживание котёнка: всегда даёт +настроение, жмурки, сердечки и мурчание.
 * Монетки падают ТОЛЬКО с кулдауном 10 секунд (+1–2 база × множитель уровня) и дневным лимитом 25 × множитель.
 */
export function applyPetAction(
  state: GameState,
  randomVal: number = Math.random(),
  nowMs: number = Date.now(),
): PetResult {
  const moodGain = 3;
  const todayKey = formatDateKey(new Date(nowMs));
  const multiplier = getIncomeMultiplier(state.progression.friendshipLevel);
  const scaledDailyCap = applyIncomeMultiplier(PET_DAILY_COIN_CAP, state.progression.friendshipLevel);
  const earnedToday =
    state.economy.petCoinsDateKey === todayKey ? state.economy.petCoinsEarnedToday : 0;
  const remainingToday = Math.max(0, scaledDailyCap - earnedToday);
  const cooldownReady =
    state.economy.lastPetCoinAt === 0 || nowMs - state.economy.lastPetCoinAt >= PET_COIN_COOLDOWN_MS;

  let baseCoinsAwarded = 0;
  let coinsAwarded = 0;
  if (remainingToday > 0 && cooldownReady) {
    baseCoinsAwarded = randomVal < 0.38 ? 2 : 1;
    const scaledDrop = applyIncomeMultiplier(baseCoinsAwarded, state.progression.friendshipLevel);
    coinsAwarded = Math.min(remainingToday, scaledDrop);
  }

  const coinDropped = coinsAwarded > 0;
  const nextEarnedToday = earnedToday + coinsAwarded;
  const dailyCapReached = nextEarnedToday >= scaledDailyCap;
  // XP за поглаживание начисляем при сработавшем кулдауне или чуть мягче
  const xpGain = cooldownReady ? 4 : 2;
  const xpResult = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);

  const nextState: GameState = {
    ...state,
    stats: {
      ...state.stats,
      mood: clampStat(state.stats.mood + moodGain),
    },
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsAwarded,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
      petCoinsEarnedToday: nextEarnedToday,
      petCoinsDateKey: todayKey,
      lastPetCoinAt: coinDropped ? nowMs : state.economy.lastPetCoinAt,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpResult.friendshipLevel,
      xp: xpResult.xp,
      totalPets: state.progression.totalPets + 1,
    },
    preferences: {
      ...state.preferences,
      isSleeping: false,
    },
    lastUpdatedAt: nowMs,
  };

  return {
    nextState,
    coinDropped,
    baseCoinsAwarded,
    coinsAwarded,
    multiplier,
    dailyCapReached,
    leveledUp: xpResult.leveledUp,
    moodGain,
  };
}

export interface DogTapResult {
  nextState: GameState;
  triggered: boolean;
  moodGain: number;
  baseCoinsAwarded: number;
  coinsAwarded: number;
  multiplier: number;
  leveledUp: boolean;
}

export function applyDogTapAction(state: GameState, nowMs: number = Date.now()): DogTapResult {
  const multiplier = 1;
  const onCooldown =
    state.lastDogTapAt > 0 && nowMs >= state.lastDogTapAt && nowMs - state.lastDogTapAt < DOG_TAP_COOLDOWN_MS;
  if (onCooldown) {
    return {
      nextState: state,
      triggered: false,
      moodGain: 0,
      baseCoinsAwarded: 0,
      coinsAwarded: 0,
      multiplier,
      leveledUp: false,
    };
  }

  const todayKey = formatDateKey(new Date(nowMs));
  const baseCoinsAwarded =
    state.economy.lastDogCoinDateKey !== todayKey ? DOG_DAILY_COIN_REWARD : 0;
  const coinsAwarded = baseCoinsAwarded;

  const moodGain = 5;
  const xpResult = applyXpGain(state.progression.friendshipLevel, state.progression.xp, 4);

  const nextState: GameState = {
    ...state,
    stats: {
      ...state.stats,
      mood: clampStat(state.stats.mood + moodGain),
    },
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsAwarded,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
      lastDogCoinDateKey: coinsAwarded > 0 ? todayKey : state.economy.lastDogCoinDateKey,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpResult.friendshipLevel,
      xp: xpResult.xp,
    },
    achievementFlags: {
      ...state.achievementFlags,
      hasPettedDoggy: true,
    },
    lastDogTapAt: nowMs,
    lastUpdatedAt: nowMs,
  };

  return {
    nextState,
    triggered: true,
    moodGain,
    baseCoinsAwarded,
    coinsAwarded,
    multiplier,
    leveledUp: xpResult.leveledUp,
  };
}

export interface FeedResult {
  ok: boolean;
  reason?: 'not_enough_coins';
  nextState: GameState;
  leveledUp: boolean;
}

export function applyFeedAction(
  state: GameState,
  food: FoodItem,
  nowMs: number = Date.now(),
): FeedResult {
  if (state.economy.coins < food.price) {
    return {
      ok: false,
      reason: 'not_enough_coins',
      nextState: state,
      leveledUp: false,
    };
  }

  const xpGain = food.isHit ? 14 : 8;
  const xpResult = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);
  const nextTriedFoods = state.progression.triedFoodIds.includes(food.id)
    ? state.progression.triedFoodIds
    : [...state.progression.triedFoodIds, food.id];

  const nextState: GameState = {
    ...state,
    stats: {
      hunger: clampStat(state.stats.hunger + food.hungerBonus),
      mood: clampStat(state.stats.mood + food.moodBonus),
      energy: clampStat(state.stats.energy + food.energyBonus),
    },
    economy: {
      ...state.economy,
      coins: Math.max(0, state.economy.coins - Math.max(0, Math.floor(food.price))),
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpResult.friendshipLevel,
      xp: xpResult.xp,
      totalFeeds: state.progression.totalFeeds + 1,
      triedFoodIds: nextTriedFoods,
    },
    preferences: {
      ...state.preferences,
      isSleeping: false,
    },
    lastUpdatedAt: nowMs,
  };

  return {
    ok: true,
    nextState,
    leveledUp: xpResult.leveledUp,
  };
}

export function getFreeCaseCount(state: GameState, caseId: CaseId): number {
  const invCount =
    caseId === 'legendary_case' ? state.caseInventory?.legendary : state.caseInventory?.common;
  if (typeof invCount === 'number' && Number.isFinite(invCount)) {
    return Math.max(0, Math.floor(invCount));
  }
  return Math.max(0, Math.floor(state.economy.freeCases?.[caseId] ?? 0));
}

export function pickNextCompliment(
  compliments: readonly string[],
  lastIndex: number,
  randomVal: number = Math.random(),
): {index: number; text: string} {
  if (compliments.length === 0) {
    return {index: -1, text: ''};
  }
  if (compliments.length === 1) {
    return {index: 0, text: compliments[0]};
  }

  const clampedRand = Math.max(0, Math.min(0.999999, randomVal));
  let idx = Math.floor(clampedRand * compliments.length);
  if (idx === lastIndex) {
    idx = (idx + 1) % compliments.length;
  }

  return {index: idx, text: compliments[idx]};
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Рекурсивное безопасное слияние (deep merge) сохранённого объекта с актуальным initialState.
 * Новые поля и вложенные объекты дозаполняются дефолтами без затирания старого прогресса.
 */
export function deepMergeWithDefaults<T>(defaults: T, source: unknown): T {
  if (!isPlainObject(defaults)) {
    return (source === undefined ? defaults : source) as T;
  }
  if (!isPlainObject(source)) {
    return defaults;
  }
  const result: Record<string, unknown> = {...defaults};
  for (const key of Object.keys(defaults)) {
    const defVal = (defaults as Record<string, unknown>)[key];
    const srcVal = source[key];
    if (srcVal === undefined || srcVal === null) {
      if (srcVal === null && defVal === null) {
        result[key] = null;
      }
      continue;
    }
    if (isPlainObject(defVal) && isPlainObject(srcVal)) {
      result[key] = deepMergeWithDefaults(defVal, srcVal);
    } else if (Array.isArray(defVal)) {
      result[key] = Array.isArray(srcVal) ? srcVal : defVal;
    } else {
      result[key] = srcVal;
    }
  }
  return result as T;
}

/**
 * Версионная миграция сохранения «Муррграда» с глубоким слиянием, дедупликацией массивов
 * и безопасным сбросом несуществующих/переименованных надетых предметов.
 */
export function migrateSave(
  rawState: unknown,
  fromVersion?: number,
  now: Date = new Date(),
): GameState {
  const base = createInitialGameState(now);
  if (!isPlainObject(rawState)) return base;

  const rawObj = rawState as Partial<GameState>;
  const savedSchemaVersion =
    typeof fromVersion === 'number' && Number.isFinite(fromVersion)
      ? Math.max(0, Math.floor(fromVersion))
      : typeof rawObj.schemaVersion === 'number' && Number.isFinite(rawObj.schemaVersion)
        ? Math.max(0, Math.floor(rawObj.schemaVersion))
        : 1;

  // Глубокое слияние с актуальным initialState гарантирует наличие всех новых вложенных веток
  const obj = deepMergeWithDefaults(base, rawObj);

  const rawOwned = Array.isArray(rawObj.ownedItems)
    ? rawObj.ownedItems.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const mergedOwnedSet = new Set<string>(rawOwned);
  if (savedSchemaVersion < 2) {
    for (const id of PS2_STARTER_WARDROBE_IDS) {
      mergedOwnedSet.add(id);
    }
  }

  const defaultCal = createDefaultLayerCalibration();
  const sanitizeOffset = (rawOff?: Partial<LayerOffset>): LayerOffset => ({
    x:
      typeof rawOff?.x === 'number' && Number.isFinite(rawOff.x)
        ? Math.max(-20, Math.min(20, rawOff.x))
        : 0,
    y:
      typeof rawOff?.y === 'number' && Number.isFinite(rawOff.y)
        ? Math.max(-20, Math.min(20, rawOff.y))
        : 0,
    scale:
      typeof rawOff?.scale === 'number' && Number.isFinite(rawOff.scale)
        ? Math.max(0.6, Math.min(1.5, rawOff.scale))
        : 1,
  });

  const rawLastVisit = rawObj.progression?.lastVisitDate;
  const validLastVisit =
    typeof rawLastVisit === 'string' && DATE_KEY_RE.test(rawLastVisit)
      ? rawLastVisit
      : base.progression.lastVisitDate;

  const sanitizeCoupons = (list: unknown): OwnedCoupon[] => {
    if (!Array.isArray(list)) return [];
    const out: OwnedCoupon[] = [];
    const seenCouponIds = new Set<string>();
    for (const rawItem of list) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const c = rawItem as Partial<OwnedCoupon>;
      if (typeof c.id !== 'string' || !c.id.trim() || typeof c.title !== 'string' || !c.title.trim()) {
        continue;
      }
      const normalizedId = c.id.trim();
      if (seenCouponIds.has(normalizedId)) {
        continue;
      }
      const itemId = typeof c.itemId === 'string' && c.itemId ? c.itemId : normalizedId;
      if (REMOVED_LEGACY_COUPON_IDS.has(itemId)) {
        continue;
      }
      seenCouponIds.add(normalizedId);
      const rarity: Rarity =
        typeof c.rarity === 'string' && VALID_RARITIES.has(c.rarity as Rarity)
          ? (c.rarity as Rarity)
          : 'rare';
      out.push({
        id: normalizedId,
        itemId,
        title: c.title,
        description: typeof c.description === 'string' ? c.description : '',
        rarity,
        wonAt: typeof c.wonAt === 'string' && c.wonAt ? c.wonAt : now.toISOString(),
        used: Boolean(c.used),
        ...(typeof c.usedAt === 'string' && c.usedAt ? {usedAt: c.usedAt} : {}),
      });
    }
    return out;
  };

  const LEGACY_ITEM_ID_MAP: Record<string, string> = {
    black_zip: 'black_zip_hoodie',
    oversize_sweater: 'pink_sweater',
    thrasher_hoodie: 'thrasher_racing',
  };
  const REMOVED_SVG_ITEM_IDS = new Set([
    'garnet_ring',
    'cat_crown',
    'marina_item_1',
    'marina_item_2',
    'marina_item_3',
  ]);
  const mapLegacyItemId = (id: string): string => LEGACY_ITEM_ID_MAP[id] ?? id;

  const migratedOwned = Array.from(mergedOwnedSet)
    .map(mapLegacyItemId)
    .filter((id) => !REMOVED_SVG_ITEM_IDS.has(id));
  const finalOwnedItems = Array.from(new Set(migratedOwned));

  const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  const rawCustomFur = rawObj.appearance?.customFurColor;
  const sanitizedCustomFur =
    typeof rawCustomFur === 'string' && HEX_COLOR_RE.test(rawCustomFur.trim())
      ? rawCustomFur.trim().toUpperCase()
      : null;

  const rawEarringSide = rawObj.appearance?.earringSide;
  const sanitizedEarringSide: EarringSide =
    rawEarringSide === 'left' || rawEarringSide === 'right' || rawEarringSide === 'both'
      ? rawEarringSide
      : 'both';

  // Если надетый ID предмета исчез или переименовался без маппинга в будущей версии —
  // безопасно сбрасываем слот (undefined), чтобы KittenAvatar никогда не падал.
  const mapEquippedSlot = (val: unknown): string | undefined => {
    if (typeof val !== 'string' || !val.trim()) return undefined;
    const mapped = mapLegacyItemId(val.trim());
    if (REMOVED_SVG_ITEM_IDS.has(mapped)) return undefined;
    if (!VALID_WARDROBE_ITEM_IDS.has(mapped)) return undefined;
    return mapped;
  };

  const sanitizeEquippedRecord = (rawRec: unknown): EquippedItems => {
    const rec = rawRec && typeof rawRec === 'object' ? (rawRec as Record<string, unknown>) : {};
    const topEq = mapEquippedSlot(rec.top);
    const neckEq = mapEquippedSlot(rec.neck);
    const earsEq = mapEquippedSlot(rec.ears);
    const faceEq = mapEquippedSlot(rec.face);
    const headEq = mapEquippedSlot(rec.head);
    const specialEq = mapEquippedSlot(rec.special);

    const out: EquippedItems = {
      ...(topEq ? {top: topEq} : {}),
      ...(neckEq ? {neck: neckEq} : {}),
      ...(earsEq ? {ears: earsEq} : {}),
      ...(faceEq ? {face: faceEq} : {}),
      ...(headEq ? {head: headEq} : {}),
      ...(specialEq ? {special: specialEq} : {}),
    };
    if (out.head === 'y2k_glasses') {
      if (!out.face) {
        out.face = 'y2k_glasses';
      }
      delete out.head;
    }
    return out;
  };

  const hydratedEquipped = sanitizeEquippedRecord(rawObj.equipped);

  const hydratedSavedOutfits: Array<EquippedItems | null> = [0, 1, 2].map((idx) => {
    const rawSlot = Array.isArray(rawObj.savedOutfits) ? rawObj.savedOutfits[idx] : null;
    if (!rawSlot || typeof rawSlot !== 'object') return null;
    return sanitizeEquippedRecord(rawSlot);
  });

  const shouldKeepSavedCalibration = rawObj.calibrationVersion === CURRENT_CALIBRATION_VERSION;

  const hydratedCrtEnabled =
    savedSchemaVersion < 3
      ? true
      : typeof rawObj.preferences?.crtEnabled === 'boolean'
        ? rawObj.preferences.crtEnabled
        : typeof rawObj.preferences?.ps1Mode === 'boolean'
          ? rawObj.preferences.ps1Mode
          : true;

  const sanitizedCoupons = sanitizeCoupons(obj.coupons);
  const rawPetDate = obj.economy?.petCoinsDateKey;
  const validPetDate =
    typeof rawPetDate === 'string' && DATE_KEY_RE.test(rawPetDate)
      ? rawPetDate
      : base.economy.petCoinsDateKey;

  const rawDogCoinDate = obj.economy?.lastDogCoinDateKey;
  const validDogCoinDate =
    typeof rawDogCoinDate === 'string' && DATE_KEY_RE.test(rawDogCoinDate)
      ? rawDogCoinDate
      : null;

  const rawRank = obj.gameStats?.rhythmBestRank;
  const validRhythmRank: RhythmRank | null =
    typeof rawRank === 'string' && VALID_RHYTHM_RANKS.has(rawRank as RhythmRank)
      ? (rawRank as RhythmRank)
      : null;

  const hasMythicOwned =
    finalOwnedItems.some((id) => id.startsWith('mythic_')) ||
    sanitizedCoupons.some((c) => c.rarity === 'mythic' || c.itemId.startsWith('mythic_'));

  const hydratedLevel = safeInt(obj.progression?.friendshipLevel, base.progression.friendshipLevel, 1);
  const scaledPetCap = applyIncomeMultiplier(PET_DAILY_COIN_CAP, hydratedLevel);

  // Инвентарь кейсов и одноразовая миграция стартового пака (5 обычных + 2 легендарных)
  // Читаем из rawObj, чтобы deepMerge не подставил starterCasesGranted=true для старого сейва
  const rawCommonCases =
    typeof rawObj.caseInventory?.common === 'number' && Number.isFinite(rawObj.caseInventory.common)
      ? Math.max(0, Math.floor(rawObj.caseInventory.common))
      : safeInt(rawObj.economy?.freeCases?.common_case, 0, 0);
  const rawLegendaryCases =
    typeof rawObj.caseInventory?.legendary === 'number' &&
    Number.isFinite(rawObj.caseInventory.legendary)
      ? Math.max(0, Math.floor(rawObj.caseInventory.legendary))
      : safeInt(rawObj.economy?.freeCases?.legendary_case, 0, 0);

  const alreadyGrantedStarter = rawObj.starterCasesGranted === true;
  const finalCommonCases = alreadyGrantedStarter
    ? rawCommonCases
    : rawCommonCases + STARTER_COMMON_CASES;
  const finalLegendaryCases = alreadyGrantedStarter
    ? rawLegendaryCases
    : rawLegendaryCases + STARTER_LEGENDARY_CASES;

  const rawDailyDay = rawObj.dailyRewardDay;
  const validDailyDay =
    typeof rawDailyDay === 'number' && Number.isFinite(rawDailyDay)
      ? Math.max(1, Math.min(7, Math.floor(rawDailyDay)))
      : 1;
  const rawLastDaily = rawObj.lastDailyClaimDate;
  const validLastDaily =
    typeof rawLastDaily === 'string' && DATE_KEY_RE.test(rawLastDaily) ? rawLastDaily : null;
  const validDailyCycles = safeInt(rawObj.dailyCyclesCompleted, 0, 0);

  const merged: GameState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    calibrationVersion: CURRENT_CALIBRATION_VERSION,
    playerName:
      typeof obj.playerName === 'string' && obj.playerName.trim()
        ? obj.playerName
        : base.playerName,
    stats: {
      hunger: clampStat(typeof obj.stats?.hunger === 'number' ? obj.stats.hunger : base.stats.hunger),
      mood: clampStat(typeof obj.stats?.mood === 'number' ? obj.stats.mood : base.stats.mood),
      energy: clampStat(typeof obj.stats?.energy === 'number' ? obj.stats.energy : base.stats.energy),
    },
    economy: {
      coins: safeInt(obj.economy?.coins, base.economy.coins, 0),
      totalEarnedCoins: safeInt(obj.economy?.totalEarnedCoins, base.economy.totalEarnedCoins, 0),
      petCoinsEarnedToday: Math.min(
        scaledPetCap,
        safeInt(obj.economy?.petCoinsEarnedToday, 0, 0),
      ),
      petCoinsDateKey: validPetDate,
      lastPetCoinAt: safeInt(obj.economy?.lastPetCoinAt, 0, 0),
      lastDogCoinDateKey: validDogCoinDate,
      freeCases: {
        common_case: finalCommonCases,
        legendary_case: finalLegendaryCases,
      },
    },
    progression: {
      friendshipLevel: hydratedLevel,
      xp: safeInt(obj.progression?.xp, base.progression.xp, 0),
      streakDays: safeInt(obj.progression?.streakDays, base.progression.streakDays, 1),
      lastVisitDate: validLastVisit,
      totalPets: safeInt(obj.progression?.totalPets, 0, 0),
      totalFeeds: safeInt(obj.progression?.totalFeeds, 0, 0),
      triedFoodIds: Array.isArray(obj.progression?.triedFoodIds)
        ? Array.from(
            new Set(
              obj.progression.triedFoodIds.filter((x): x is string => typeof x === 'string' && x.length > 0),
            ),
          )
        : [],
      totalSleeps: safeInt(
        obj.progression?.totalSleeps,
        obj.achievementFlags?.hasSleptOnBed ? 1 : 0,
        0,
      ),
    },
    preferences: {
      activeRoom: obj.preferences?.activeRoom === 'catboy' ? 'catboy' : 'marina',
      themePreference:
        obj.preferences?.themePreference === 'day' || obj.preferences?.themePreference === 'night'
          ? obj.preferences.themePreference
          : 'auto',
      soundEnabled: typeof obj.preferences?.soundEnabled === 'boolean' ? obj.preferences.soundEnabled : true,
      isSleeping: Boolean(obj.preferences?.isSleeping),
      crtEnabled: hydratedCrtEnabled,
      ps1Mode: hydratedCrtEnabled,
      vertexWobble: Boolean(obj.preferences?.vertexWobble),
      dithering16Bit: Boolean(obj.preferences?.dithering16Bit),
      crtCurvatureRgb: Boolean(obj.preferences?.crtCurvatureRgb),
      dualshockHaptics:
        typeof obj.preferences?.dualshockHaptics === 'boolean'
          ? obj.preferences.dualshockHaptics
          : true,
      turboCases: Boolean(obj.preferences?.turboCases),
      ledStripColor:
        obj.preferences?.ledStripColor === 'pink' ||
        obj.preferences?.ledStripColor === 'cyan' ||
        obj.preferences?.ledStripColor === 'amber' ||
        obj.preferences?.ledStripColor === 'purple'
          ? obj.preferences.ledStripColor
          : 'purple',
    },
    appearance: {
      furPresetId:
        typeof obj.appearance?.furPresetId === 'string'
          ? normalizeFurPresetId(obj.appearance.furPresetId)
          : base.appearance.furPresetId,
      leftEyeColor:
        typeof obj.appearance?.leftEyeColor === 'string'
          ? obj.appearance.leftEyeColor
          : base.appearance.leftEyeColor,
      rightEyeColor:
        typeof obj.appearance?.rightEyeColor === 'string'
          ? obj.appearance.rightEyeColor
          : base.appearance.rightEyeColor,
      heterochromia: Boolean(obj.appearance?.heterochromia),
      customFurColor: sanitizedCustomFur,
      earringSide: sanitizedEarringSide,
      customTintEnabled: Boolean(obj.appearance?.customTintEnabled),
      customHue:
        typeof obj.appearance?.customHue === 'number' && Number.isFinite(obj.appearance.customHue)
          ? Math.max(-30, Math.min(30, Math.round(obj.appearance.customHue)))
          : 0,
      customSaturate:
        typeof obj.appearance?.customSaturate === 'number' &&
        Number.isFinite(obj.appearance.customSaturate)
          ? Math.max(80, Math.min(125, Math.round(obj.appearance.customSaturate)))
          : 100,
      customBrightness:
        typeof obj.appearance?.customBrightness === 'number' &&
        Number.isFinite(obj.appearance.customBrightness)
          ? Math.max(90, Math.min(115, Math.round(obj.appearance.customBrightness)))
          : 100,
    },
    layerCalibration: shouldKeepSavedCalibration
      ? {
          eyes: sanitizeOffset(obj.layerCalibration?.eyes ?? defaultCal.eyes),
          top: sanitizeOffset(obj.layerCalibration?.top ?? defaultCal.top),
          neck: sanitizeOffset(obj.layerCalibration?.neck ?? defaultCal.neck),
          ears: sanitizeOffset(obj.layerCalibration?.ears ?? defaultCal.ears),
          face: sanitizeOffset(obj.layerCalibration?.face ?? defaultCal.face),
          head: sanitizeOffset(obj.layerCalibration?.head ?? defaultCal.head),
        }
      : defaultCal,
    mailbox: {
      lastComplimentIndex:
        typeof obj.mailbox?.lastComplimentIndex === 'number' &&
        Number.isFinite(obj.mailbox.lastComplimentIndex)
          ? Math.floor(obj.mailbox.lastComplimentIndex)
          : -1,
      missYouCount: safeInt(obj.mailbox?.missYouCount, 0, 0),
      lastComplimentText:
        typeof obj.mailbox?.lastComplimentText === 'string' ? obj.mailbox.lastComplimentText : null,
    },
    ownedItems: finalOwnedItems,
    equipped: hydratedEquipped,
    savedOutfits: hydratedSavedOutfits,
    coupons: sanitizedCoupons,
    gameStats: (() => {
      const bestNeonRider = Math.max(
        safeInt(obj.gameStats?.bestNeonRiderScore, 0, 0),
        safeInt(obj.gameStats?.bestScores?.neon_rider, 0, 0),
      );
      const bestArkanoid = Math.max(
        safeInt(obj.gameStats?.bestArkanoidScore, 0, 0),
        safeInt(obj.gameStats?.bestScores?.neon_arkanoid, 0, 0),
      );
      const bestSuika = Math.max(
        safeInt(obj.gameStats?.bestSuikaScore, 0, 0),
        safeInt(obj.gameStats?.bestScores?.suika_food, 0, 0),
      );
      const rawSuikaTier = obj.gameStats?.suikaMaxTier;
      const suikaMaxTier =
        typeof rawSuikaTier === 'number' && Number.isFinite(rawSuikaTier)
          ? Math.max(-1, Math.min(9, Math.floor(rawSuikaTier)))
          : -1;
      return {
        bestCatcherScore: safeInt(obj.gameStats?.bestCatcherScore, 0, 0),
        memoryWins: safeInt(obj.gameStats?.memoryWins, 0, 0),
        totalCasesOpened: safeInt(obj.gameStats?.totalCasesOpened, 0, 0),
        bestNeonRiderScore: bestNeonRider,
        bestClawScore: safeInt(obj.gameStats?.bestClawScore, 0, 0),
        clawPrizesWon: safeInt(obj.gameStats?.clawPrizesWon, 0, 0),
        bestRhythmScore: safeInt(obj.gameStats?.bestRhythmScore, 0, 0),
        rhythmBestRank: validRhythmRank,
        playedNeonRider: Boolean(obj.gameStats?.playedNeonRider || bestNeonRider > 0),
        playedClaw: Boolean(
          obj.gameStats?.playedClaw || (obj.gameStats?.bestClawScore ?? 0) > 0,
        ),
        playedRhythm: Boolean(
          obj.gameStats?.playedRhythm || (obj.gameStats?.bestRhythmScore ?? 0) > 0,
        ),
        bestArkanoidScore: bestArkanoid,
        arkanoidBlocksBroken: safeInt(obj.gameStats?.arkanoidBlocksBroken, 0, 0),
        arkanoidBestWave: safeInt(obj.gameStats?.arkanoidBestWave, 0, 0),
        playedArkanoid: Boolean(obj.gameStats?.playedArkanoid || bestArkanoid > 0),
        bestSuikaScore: bestSuika,
        suikaMaxTier,
        playedSuika: Boolean(obj.gameStats?.playedSuika || bestSuika > 0),
        bestScores: {
          neon_rider: bestNeonRider,
          neon_arkanoid: bestArkanoid,
          suika_food: bestSuika,
        },
      };
    })(),
    claimedHolidayIds: Array.isArray(obj.claimedHolidayIds)
      ? Array.from(
          new Set(
            obj.claimedHolidayIds.filter((x): x is string => typeof x === 'string' && DATE_KEY_RE.test(x)),
          ),
        )
      : [],
    readDailyLetterDates: Array.isArray(obj.readDailyLetterDates)
      ? Array.from(
          new Set(
            obj.readDailyLetterDates.filter(
              (x): x is string => typeof x === 'string' && DATE_KEY_RE.test(x),
            ),
          ),
        )
      : [],
    claimedAchievementIds: Array.isArray(obj.claimedAchievementIds)
      ? Array.from(
          new Set(obj.claimedAchievementIds.filter((x): x is string => typeof x === 'string' && x.length > 0)),
        )
      : [],
    holidayBadges: Array.isArray(obj.holidayBadges)
      ? Array.from(
          new Set(obj.holidayBadges.filter((x): x is string => typeof x === 'string' && x.length > 0)),
        )
      : [],
    achievementFlags: {
      hasSleptOnBed: Boolean(obj.achievementFlags?.hasSleptOnBed || obj.preferences?.isSleeping),
      hasPettedDoggy: Boolean(obj.achievementFlags?.hasPettedDoggy || (obj.lastDogTapAt ?? 0) > 0),
      playedCatcher: Boolean(
        obj.achievementFlags?.playedCatcher || (obj.gameStats?.bestCatcherScore ?? 0) > 0,
      ),
      playedMemory: Boolean(
        obj.achievementFlags?.playedMemory || (obj.gameStats?.memoryWins ?? 0) > 0,
      ),
      visitedNightMode: Boolean(
        obj.achievementFlags?.visitedNightMode || obj.preferences?.themePreference === 'night',
      ),
      hasWonLegendary: Boolean(
        obj.achievementFlags?.hasWonLegendary ||
          sanitizedCoupons.some((c) => c.rarity === 'legendary') ||
          finalOwnedItems.some((id) =>
            ['y2k_street_set', 'yellow_vans_set', 'xmas_pajama', 'graduation_dress', 'decor_garnet_lamp'].includes(
              id,
            ),
          ),
      ),
      hasRevealedMythic: Boolean(obj.achievementFlags?.hasRevealedMythic || hasMythicOwned),
      foundFirstEasterEgg: Boolean(obj.achievementFlags?.foundFirstEasterEgg),
    },
    dailyRewardDay: validDailyDay,
    lastDailyClaimDate: validLastDaily,
    dailyCyclesCompleted: validDailyCycles,
    caseInventory: {
      common: finalCommonCases,
      legendary: finalLegendaryCases,
    },
    starterCasesGranted: true,
    nyGiftBoxesClaimed: {
      red: Boolean(obj.nyGiftBoxesClaimed?.red),
      purple: Boolean(obj.nyGiftBoxesClaimed?.purple),
      gold: Boolean(obj.nyGiftBoxesClaimed?.gold),
    },
    nyStarterPackPending:
      typeof rawObj.nyStarterPackPending === 'boolean' ? rawObj.nyStarterPackPending : false,
    valentineClaimed: {
      d12: Boolean(obj.valentineClaimed?.d12),
      d14: Boolean(obj.valentineClaimed?.d14),
      d15: Boolean(obj.valentineClaimed?.d15),
    },
    valentineGameRewards: {
      dateKey:
        typeof obj.valentineGameRewards?.dateKey === 'string' &&
        DATE_KEY_RE.test(obj.valentineGameRewards.dateKey)
          ? obj.valentineGameRewards.dateKey
          : '',
      count: Math.min(3, safeInt(obj.valentineGameRewards?.count, 0, 0)),
    },
    valentineBestScores: {
      cupid: safeInt(obj.valentineBestScores?.cupid, 0, 0),
      catcher: safeInt(obj.valentineBestScores?.catcher, 0, 0),
      memoryMoves: safeInt(obj.valentineBestScores?.memoryMoves, 0, 0),
    },
    march8Tulips: Array.isArray(obj.march8Tulips)
      ? Array.from(
          new Set(
            obj.march8Tulips.filter(
              (id): id is string =>
                typeof id === 'string' &&
                [
                  'boy_window',
                  'boy_bed',
                  'marina_dresser',
                  'marina_chair',
                  'fridge_shelf',
                  'wardrobe_podium',
                  'arcade_hall',
                  'mail_screen',
                ].includes(id),
            ),
          ),
        )
      : [],
    march8RewardClaimed: Boolean(obj.march8RewardClaimed),
    seenPhraseIds: Array.isArray(obj.seenPhraseIds)
      ? Array.from(
          new Set(
            obj.seenPhraseIds.filter((id): id is string => typeof id === 'string' && id.length > 0),
          ),
        )
      : [],
    couponLastDropAt: {
      dodo:
        typeof obj.couponLastDropAt?.dodo === 'number' &&
        Number.isFinite(obj.couponLastDropAt.dodo)
          ? obj.couponLastDropAt.dodo
          : null,
      marmalade:
        typeof obj.couponLastDropAt?.marmalade === 'number' &&
        Number.isFinite(obj.couponLastDropAt.marmalade)
          ? obj.couponLastDropAt.marmalade
          : null,
      massage:
        typeof obj.couponLastDropAt?.massage === 'number' &&
        Number.isFinite(obj.couponLastDropAt.massage)
          ? obj.couponLastDropAt.massage
          : null,
    },
    firstLegendaryCouponDone: Boolean(obj.firstLegendaryCouponDone),
    dodoWonOnce: Boolean(obj.dodoWonOnce),
    massageWonOnce: Boolean(obj.massageWonOnce),
    introSeen: Boolean(obj.introSeen),
    nyWelcomeShown: Boolean(obj.nyWelcomeShown || obj.nyWelcomeClaimed),
    nyWelcomeClaimed: Boolean(obj.nyWelcomeClaimed || obj.nyWelcomeShown),
    claimedGiftIds: (() => {
      const ids = new Set<string>();
      if (Array.isArray(obj.claimedGiftIds)) {
        for (const rawId of obj.claimedGiftIds) {
          if (typeof rawId === 'string' && rawId.trim().length > 0) {
            ids.add(rawId.trim());
          }
        }
      }
      if (obj.nyWelcomeShown || obj.nyWelcomeClaimed) ids.add('ny_welcome');
      if (obj.nyGiftBoxesClaimed?.red) ids.add('ny_box_red');
      if (obj.nyGiftBoxesClaimed?.purple) ids.add('ny_box_purple');
      if (obj.nyGiftBoxesClaimed?.gold) ids.add('ny_box_gold');
      if (obj.valentineClaimed?.d12) ids.add('valentine_d12');
      if (obj.valentineClaimed?.d14) ids.add('valentine_d14');
      if (obj.valentineClaimed?.d15) ids.add('valentine_d15');
      if (obj.march8RewardClaimed) ids.add('march8_bouquet');
      if (Array.isArray(obj.claimedHolidayIds)) {
        for (const hKey of obj.claimedHolidayIds) {
          if (typeof hKey === 'string' && DATE_KEY_RE.test(hKey)) {
            ids.add(`holiday_${hKey}`);
          }
        }
      }
      if (obj.teddyEasterEggFound) ids.add('easter_teddy');
      if (obj.achievementFlags?.foundFirstEasterEgg) ids.add('easter_polaroid');
      if (
        Array.isArray(obj.claimedAchievementIds) &&
        obj.claimedAchievementIds.includes('pet_marina_dog')
      ) {
        ids.add('easter_doggy');
      }
      return Array.from(ids);
    })(),
    teddyEasterEggFound: Boolean(obj.teddyEasterEggFound),
    lastUpdatedAt:
      typeof obj.lastUpdatedAt === 'number' && Number.isFinite(obj.lastUpdatedAt)
        ? obj.lastUpdatedAt
        : now.getTime(),
    lastDogTapAt:
      typeof obj.lastDogTapAt === 'number' && Number.isFinite(obj.lastDogTapAt)
        ? obj.lastDogTapAt
        : 0,
  };

  const decayed = calculateTimeDecay(merged, now.getTime());
  return updateDailyStreak(decayed, now);
}

/**
 * Алиас обратной совместимости: всегда делегирует в версионную `migrateSave()`.
 */
export function hydrateGameState(raw: unknown, now: Date = new Date()): GameState {
  return migrateSave(raw, undefined, now);
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LoadStorageResult {
  state: GameState;
  migrated: boolean;
  recoveredFromBackup: boolean;
  backupSaved: boolean;
}

function tryParsePlainObject(raw: string | null): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Загружает сохранение из хранилища с авто-резервной копией (`murrgrad_backup_last_good`)
 * перед каждой миграцией и автоматическим восстановлением, если основной JSON повреждён.
 */
export function loadStateFromStorage(
  storage: StorageLike | null | undefined,
  now: Date = new Date(),
): LoadStorageResult {
  if (!storage) {
    return {
      state: createInitialGameState(now),
      migrated: false,
      recoveredFromBackup: false,
      backupSaved: false,
    };
  }

  let rawMain: string | null = null;
  try {
    rawMain = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createInitialGameState(now),
      migrated: false,
      recoveredFromBackup: false,
      backupSaved: false,
    };
  }

  const parsedMain = tryParsePlainObject(rawMain);
  if (rawMain !== null && parsedMain) {
    const rawVersion =
      typeof parsedMain.schemaVersion === 'number' && Number.isFinite(parsedMain.schemaVersion)
        ? Math.floor(parsedMain.schemaVersion)
        : 1;
    const needsMigration =
      rawVersion !== CURRENT_SCHEMA_VERSION ||
      parsedMain.starterCasesGranted !== true ||
      parsedMain.calibrationVersion !== CURRENT_CALIBRATION_VERSION;

    let backupSaved = false;
    if (needsMigration) {
      try {
        storage.setItem(BACKUP_STORAGE_KEY, rawMain);
        backupSaved = true;
      } catch {
        // Ignore storage quota errors
      }
    }

    const migratedState = migrateSave(parsedMain, rawVersion, now);
    if (needsMigration) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(migratedState));
      } catch {
        // Ignore storage write errors
      }
    } else {
      // Гарантируем наличие последнего валидного бэкапа, если его ещё нет
      try {
        if (!storage.getItem(BACKUP_STORAGE_KEY)) {
          storage.setItem(BACKUP_STORAGE_KEY, rawMain);
        }
      } catch {
        // Ignore storage errors
      }
    }

    return {
      state: migratedState,
      migrated: needsMigration,
      recoveredFromBackup: false,
      backupSaved,
    };
  }

  // Если основной ключ отсутствует или битый — пробуем авто-восстановление из last_good бэкапа
  let rawBackup: string | null = null;
  try {
    rawBackup = storage.getItem(BACKUP_STORAGE_KEY);
  } catch {
    rawBackup = null;
  }

  const parsedBackup = tryParsePlainObject(rawBackup);
  if (parsedBackup) {
    const backupVersion =
      typeof parsedBackup.schemaVersion === 'number' && Number.isFinite(parsedBackup.schemaVersion)
        ? Math.floor(parsedBackup.schemaVersion)
        : 1;
    const recovered = migrateSave(parsedBackup, backupVersion, now);
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(recovered));
    } catch {
      // Ignore storage write errors
    }
    return {
      state: recovered,
      migrated: true,
      recoveredFromBackup: true,
      backupSaved: false,
    };
  }

  return {
    state: createInitialGameState(now),
    migrated: false,
    recoveredFromBackup: false,
    backupSaved: false,
  };
}

/**
 * Полностью удаляет основной сейв и автобэкап (используется Протоколом П1 «133722»).
 */
export function wipeAllSaveStorage(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  try {
    storage.removeItem(BACKUP_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

