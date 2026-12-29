import {
  appendUniqueId,
  formatDateKey,
  syncCaseInventory,
  type GameState,
  type ValentineBestScores,
  type ValentineClaimedState,
  type ValentineGameRewardTracker,
} from './gameLogic';

export type ValentineDayId = 'd12' | 'd14' | 'd15';
export type ValentineGameId = 'cupid' | 'catcher' | 'memory';

export function getValentineGiftId(dayId: ValentineDayId): string {
  return `valentine_${dayId}`;
}

export const VALENTINE_HEADBAND_ITEM_ID = 'valentine_heart_headband' as const;
export const VALENTINE_HEADBAND_ITEM_NAME = 'Ободок-Сердечки 💘';
export const VALENTINE_DAILY_REWARD_LIMIT = 3;

export const VALENTINE_D12_COINS = 150;
export const VALENTINE_D14_COINS = 200;
export const VALENTINE_D14_COMMON_CASES = 1;
export const VALENTINE_D15_LEGENDARY_CASES = 1;

export interface ValentineDayConfig {
  id: ValentineDayId;
  dateLabel: string;
  unlockDayOfMonth: number;
  title: string;
  subtitle: string;
  rewardSummary: string;
  letterTitle: string;
  letterBody: string;
}

export const VALENTINE_DAYS: readonly ValentineDayConfig[] = [
  {
    id: 'd12',
    dateLabel: '12 ФЕВРАЛЯ',
    unlockDayOfMonth: 12,
    title: 'Разогрев 💌',
    subtitle: 'Тёплая открытка перед праздником',
    rewardSummary: '+150 🪙',
    letterTitle: 'Мариночка, с началом нашей романтической недели! 💌',
    letterBody:
      'Котя, до 14 февраля осталось совсем чуть-чуть, но мне уже не терпится тебя порадовать. Пусть в нашей комнатке горит мягкий розовый свет, а на душе будет так же тепло, как рядом с тобой. Держи монетки на любимые вкусняшки!',
  },
  {
    id: 'd14',
    dateLabel: '14 ФЕВРАЛЯ',
    unlockDayOfMonth: 14,
    title: 'Коробка конфет 💝',
    subtitle: 'Главный сюрприз Дня влюблённых',
    rewardSummary: '100/100/100 статы · +200 🪙 · +1 Обычный кейс · Ободок-Сердечки 💘',
    letterTitle: 'С Днём всех влюблённых, моя самая лучшая Котя! 💝',
    letterBody:
      'Я собрал для тебя целую коробку любимых конфет, полностью восстановил силы нашему котёнку, положил кейс и эксклюзивный «Ободок-Сердечки 💘» прямо в Шкаф. Спасибо тебе за каждый наш день, улыбку и уют — люблю тебя бесконечно!',
  },
  {
    id: 'd15',
    dateLabel: '15 ФЕВРАЛЯ',
    unlockDayOfMonth: 15,
    title: 'Финал праздника 👑',
    subtitle: 'Нежное послевкусие праздника',
    rewardSummary: '+1 Легендарный кейс',
    letterTitle: 'Праздник не заканчивается, пока мы вместе 👑💖',
    letterBody:
      'Даже когда календарь перелистывает 14 февраля, наша маленькая история только набирает обороты. Забирай Легендарный кейс прямо на склад в Шкафу — пусть из него выпадет что-нибудь по-настоящему особенное!',
  },
];

export interface ValentineClaimResult {
  ok: boolean;
  reason?: 'locked' | 'already_claimed';
  dayId: ValentineDayId;
  nextState: GameState;
  coinsAwarded: number;
  commonCasesAwarded: number;
  legendaryCasesAwarded: number;
  statsRestored: boolean;
  unlockedItemId?: string;
  unlockedItemName?: string;
  letterTitle?: string;
  letterBody?: string;
}

export interface ValentineGameFinishResult {
  nextState: GameState;
  gameId: ValentineGameId;
  metric: number;
  coinsAwarded: number;
  rewardedRun: boolean;
  remainingRewardsToday: number;
  isNewRecord: boolean;
}

export function createInitialValentineClaimed(): ValentineClaimedState {
  return {
    d12: false,
    d14: false,
    d15: false,
  };
}

export function createInitialValentineGameRewards(dateKey = ''): ValentineGameRewardTracker {
  return {
    dateKey,
    count: 0,
  };
}

export function createInitialValentineBestScores(): ValentineBestScores {
  return {
    cupid: 0,
    catcher: 0,
    memoryMoves: 0,
  };
}

/**
 * Проверяет, попадает ли дата в период романтического ивента 12–15 февраля включительно.
 */
export function isValentineDateWindow(date: Date): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return month === 2 && day >= 12 && day <= 15;
}

/**
 * Возвращает карту доступности 3 подарочных дней:
 * - 12–13 фев: доступен День 1 (`d12`)
 * - 14 фев: доступны Дни 1–2 (`d12`, `d14`)
 * - 15 фев: доступны все 3 дня (`d12`, `d14`, `d15`)
 * - При принудительном включении темы в Дебаге (`forceAllUnlocked = true`): открыты сразу все 3 дня.
 */
export function getUnlockedValentineDays(
  gameDate: Date,
  forceAllUnlocked: boolean = false,
): Record<ValentineDayId, boolean> {
  if (forceAllUnlocked) {
    return {d12: true, d14: true, d15: true};
  }
  const month = gameDate.getMonth() + 1;
  const day = gameDate.getDate();
  if (month !== 2 || day < 12 || day > 15) {
    return {d12: false, d14: false, d15: false};
  }
  return {
    d12: day >= 12,
    d14: day >= 14,
    d15: day >= 15,
  };
}

export function getUnclaimedUnlockedValentineCount(
  claimed: ValentineClaimedState | undefined,
  gameDate: Date,
  forceAllUnlocked: boolean = false,
): number {
  const safeClaimed = claimed ?? createInitialValentineClaimed();
  const unlocked = getUnlockedValentineDays(gameDate, forceAllUnlocked);
  return (
    (unlocked.d12 && !safeClaimed.d12 ? 1 : 0) +
    (unlocked.d14 && !safeClaimed.d14 ? 1 : 0) +
    (unlocked.d15 && !safeClaimed.d15 ? 1 : 0)
  );
}

/**
 * Забирает один из 3 подарков полосы 12 → 14 → 15 февраля.
 */
export function applyClaimValentineDay(
  state: GameState,
  dayId: ValentineDayId,
  gameDate: Date,
  forceAllUnlocked: boolean = false,
  nowMs: number = gameDate.getTime(),
): ValentineClaimResult {
  const currentClaimed = state.valentineClaimed ?? createInitialValentineClaimed();
  const giftId = getValentineGiftId(dayId);
  if (
    currentClaimed[dayId] ||
    (Array.isArray(state.claimedGiftIds) && state.claimedGiftIds.includes(giftId))
  ) {
    return {
      ok: false,
      reason: 'already_claimed',
      dayId,
      nextState: state,
      coinsAwarded: 0,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
      statsRestored: false,
    };
  }

  const unlocked = getUnlockedValentineDays(gameDate, forceAllUnlocked);
  if (!unlocked[dayId]) {
    return {
      ok: false,
      reason: 'locked',
      dayId,
      nextState: state,
      coinsAwarded: 0,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
      statsRestored: false,
    };
  }

  const cfg = VALENTINE_DAYS.find((d) => d.id === dayId)!;
  const nextClaimed: ValentineClaimedState = {
    ...currentClaimed,
    [dayId]: true,
  };

  let nextState: GameState = {
    ...state,
    valentineClaimed: nextClaimed,
    claimedGiftIds: appendUniqueId(state.claimedGiftIds, giftId),
    lastUpdatedAt: nowMs,
  };

  if (dayId === 'd12') {
    nextState = {
      ...nextState,
      economy: {
        ...nextState.economy,
        coins: nextState.economy.coins + VALENTINE_D12_COINS,
        totalEarnedCoins: nextState.economy.totalEarnedCoins + VALENTINE_D12_COINS,
      },
    };
    return {
      ok: true,
      dayId,
      nextState,
      coinsAwarded: VALENTINE_D12_COINS,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
      statsRestored: false,
      letterTitle: cfg.letterTitle,
      letterBody: cfg.letterBody,
    };
  }

  if (dayId === 'd14') {
    const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
    const currentLegendary =
      state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
    const nextOwned = appendUniqueId(state.ownedItems, VALENTINE_HEADBAND_ITEM_ID);

    nextState = syncCaseInventory(
      {
        ...nextState,
        stats: {
          hunger: 100,
          mood: 100,
          energy: 100,
        },
        economy: {
          ...nextState.economy,
          coins: nextState.economy.coins + VALENTINE_D14_COINS,
          totalEarnedCoins: nextState.economy.totalEarnedCoins + VALENTINE_D14_COINS,
        },
        ownedItems: nextOwned,
      },
      {
        common: currentCommon + VALENTINE_D14_COMMON_CASES,
        legendary: currentLegendary,
      },
    );

    return {
      ok: true,
      dayId,
      nextState,
      coinsAwarded: VALENTINE_D14_COINS,
      commonCasesAwarded: VALENTINE_D14_COMMON_CASES,
      legendaryCasesAwarded: 0,
      statsRestored: true,
      unlockedItemId: VALENTINE_HEADBAND_ITEM_ID,
      unlockedItemName: VALENTINE_HEADBAND_ITEM_NAME,
      letterTitle: cfg.letterTitle,
      letterBody: cfg.letterBody,
    };
  }

  // dayId === 'd15'
  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
  nextState = syncCaseInventory(nextState, {
    common: currentCommon,
    legendary: currentLegendary + VALENTINE_D15_LEGENDARY_CASES,
  });

  return {
    ok: true,
    dayId,
    nextState,
    coinsAwarded: 0,
    commonCasesAwarded: 0,
    legendaryCasesAwarded: VALENTINE_D15_LEGENDARY_CASES,
    statsRestored: false,
    letterTitle: cfg.letterTitle,
    letterBody: cfg.letterBody,
  };
}

/**
 * Расчёт награды для Ф1 «Купидон 99»: строго в диапазоне 15–45 🪙.
 */
export function calculateCupidReward(score: number): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(score) ? score : 0));
  return Math.max(15, Math.min(45, Math.round(15 + (safe / 360) * 30)));
}

/**
 * Расчёт награды для Ф2 «Ловец валентинок 99»: строго в диапазоне 15–45 🪙.
 */
export function calculateCatcherReward(score: number): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(score) ? score : 0));
  return Math.max(15, Math.min(45, Math.round(15 + (safe / 400) * 30)));
}

/**
 * Расчёт награды для Ф3 «Пары памяти PS1»: строго в диапазоне 25–55 🪙 (меньше ходов → больше награда).
 * 8 пар идеально = 8–10 ходов (55 🪙), 28+ ходов = 25 🪙.
 */
export function calculateMemoryReward(moves: number): number {
  const safeMoves = Math.max(8, Math.floor(Number.isFinite(moves) ? moves : 28));
  const extraMoves = Math.max(0, safeMoves - 10);
  const raw = Math.round(55 - extraMoves * 1.7);
  return Math.max(25, Math.min(55, raw));
}

export function getValentineRewardsUsedToday(
  state: Pick<GameState, 'valentineGameRewards'>,
  gameDate: Date,
): number {
  const todayKey = formatDateKey(gameDate);
  const tracker = state.valentineGameRewards;
  if (!tracker || tracker.dateKey !== todayKey) return 0;
  return Math.max(0, Math.min(VALENTINE_DAILY_REWARD_LIMIT, Math.floor(tracker.count)));
}

export function getRemainingValentineGameRewards(
  state: Pick<GameState, 'valentineGameRewards'>,
  gameDate: Date,
): number {
  return Math.max(0, VALENTINE_DAILY_REWARD_LIMIT - getValentineRewardsUsedToday(state, gameDate));
}

/**
 * Завершение одной из 3 ивентовых мини-игр (0 расхода энергии!).
 * До 3 наградных запусков в день начисляют монеты; после исчерпания лимита игрок может
 * играть бесконечно на рекорды (награда 0 🪙).
 */
export function applyValentineGameFinish(
  state: GameState,
  gameId: ValentineGameId,
  metric: number,
  gameDate: Date,
  nowMs: number = gameDate.getTime(),
): ValentineGameFinishResult {
  const safeMetric = Math.max(0, Math.floor(Number.isFinite(metric) ? metric : 0));
  const todayKey = formatDateKey(gameDate);
  const usedToday = getValentineRewardsUsedToday(state, gameDate);
  const canReward = usedToday < VALENTINE_DAILY_REWARD_LIMIT;

  const potentialCoins =
    gameId === 'cupid'
      ? calculateCupidReward(safeMetric)
      : gameId === 'catcher'
        ? calculateCatcherReward(safeMetric)
        : calculateMemoryReward(safeMetric);

  const coinsAwarded = canReward ? potentialCoins : 0;
  const nextCount = canReward ? usedToday + 1 : usedToday;
  const remainingRewardsToday = Math.max(0, VALENTINE_DAILY_REWARD_LIMIT - nextCount);

  const prevBest = state.valentineBestScores ?? createInitialValentineBestScores();
  let nextBest: ValentineBestScores = {...prevBest};
  let isNewRecord = false;

  if (gameId === 'cupid') {
    if (safeMetric > prevBest.cupid) {
      nextBest = {...prevBest, cupid: safeMetric};
      isNewRecord = safeMetric > 0;
    }
  } else if (gameId === 'catcher') {
    if (safeMetric > prevBest.catcher) {
      nextBest = {...prevBest, catcher: safeMetric};
      isNewRecord = safeMetric > 0;
    }
  } else {
    // memory: fewer moves is better!
    if (safeMetric > 0 && (prevBest.memoryMoves === 0 || safeMetric < prevBest.memoryMoves)) {
      nextBest = {...prevBest, memoryMoves: safeMetric};
      isNewRecord = true;
    }
  }

  const nextState: GameState = {
    ...state,
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsAwarded,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
    },
    valentineGameRewards: {
      dateKey: todayKey,
      count: nextCount,
    },
    valentineBestScores: nextBest,
    lastUpdatedAt: nowMs,
  };

  return {
    nextState,
    gameId,
    metric: safeMetric,
    coinsAwarded,
    rewardedRun: canReward,
    remainingRewardsToday,
    isNewRecord,
  };
}

/**
 * Дебаг-сброс ивента 14 февраля: обнуляет полосу подарков и дневной лимит наградных игр.
 */
export function debugResetValentineEvent(
  state: GameState,
  nowMs: number = Date.now(),
): GameState {
  const valIds = new Set([
    getValentineGiftId('d12'),
    getValentineGiftId('d14'),
    getValentineGiftId('d15'),
  ]);
  return {
    ...state,
    valentineClaimed: createInitialValentineClaimed(),
    claimedGiftIds: (state.claimedGiftIds ?? []).filter((id) => !valIds.has(id)),
    valentineGameRewards: createInitialValentineGameRewards(''),
    lastUpdatedAt: nowMs,
  };
}
