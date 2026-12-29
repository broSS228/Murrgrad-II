import {getActiveHolidayEvent, type HolidayEvent} from '../config/calendarEvents';
import {
  evaluateAchievements,
  getClaimableAchievementCount,
  type AchievementId,
} from '../data/achievements';
import {DAILY_LETTER_REWARD_COINS} from '../data/dailyLetters';
import type {CaseId} from '../data/stage2Content';
import {
  appendUniqueId,
  applyXpGain,
  caseIdToType,
  clampStat,
  formatDateKey,
  syncCaseInventory,
  type GameState,
} from './gameLogic';

export interface DailyRewardSlotDef {
  day: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  label: string;
  baseCoins: number;
  commonCases: number;
  legendaryCases: number;
  fullEnergy?: boolean;
  isGrandPrize?: boolean;
  emoji: string;
}

export const DAILY_REWARDS_SCHEDULE: readonly DailyRewardSlotDef[] = [
  {
    day: 1,
    label: '+60 монет',
    baseCoins: 60,
    commonCases: 0,
    legendaryCases: 0,
    emoji: '🪙',
  },
  {
    day: 2,
    label: '+90 монет',
    baseCoins: 90,
    commonCases: 0,
    legendaryCases: 0,
    emoji: '🪙',
  },
  {
    day: 3,
    label: '1× Обычный кейс',
    baseCoins: 0,
    commonCases: 1,
    legendaryCases: 0,
    emoji: '📦',
  },
  {
    day: 4,
    label: '+140 монет',
    baseCoins: 140,
    commonCases: 0,
    legendaryCases: 0,
    emoji: '💰',
  },
  {
    day: 5,
    label: '+180 🪙 + ⚡100',
    baseCoins: 180,
    commonCases: 0,
    legendaryCases: 0,
    fullEnergy: true,
    emoji: '⚡',
  },
  {
    day: 6,
    label: '2× Обычных кейса',
    baseCoins: 0,
    commonCases: 2,
    legendaryCases: 0,
    emoji: '🎁',
  },
  {
    day: 7,
    label: '1× Легендарный кейс + 250 🪙',
    baseCoins: 250,
    commonCases: 0,
    legendaryCases: 1,
    isGrandPrize: true,
    emoji: '👑',
  },
];

export function canClaimDailyReward(state: GameState, gameDate: Date): boolean {
  const todayKey = formatDateKey(gameDate);
  return state.lastDailyClaimDate !== todayKey;
}

export interface ClaimDailyRewardResult {
  ok: boolean;
  alreadyClaimed: boolean;
  nextState: GameState;
  claimedDay: number;
  slot: DailyRewardSlotDef;
  baseCoins: number;
  multiplier: number;
  coinsAwarded: number;
  commonCasesAwarded: number;
  legendaryCasesAwarded: number;
  fullEnergyApplied: boolean;
  leveledUp: boolean;
}

/**
 * Выдаёт ежедневную награду по 7-дневному циклу строго по календарному дню `getGameDate()`.
 * Монеты фиксированные (без множителя уровня), а кейсы начисляются напрямую в `caseInventory`.
 */
export function applyClaimDailyReward(
  state: GameState,
  gameDate: Date,
  nowMs: number = gameDate.getTime(),
): ClaimDailyRewardResult {
  const todayKey = formatDateKey(gameDate);
  const currentDay = Math.max(1, Math.min(7, Math.floor(state.dailyRewardDay || 1)));
  const slot = DAILY_REWARDS_SCHEDULE[currentDay - 1] ?? DAILY_REWARDS_SCHEDULE[0];
  const multiplier = 1;

  if (state.lastDailyClaimDate === todayKey) {
    return {
      ok: false,
      alreadyClaimed: true,
      nextState: state,
      claimedDay: currentDay,
      slot,
      baseCoins: 0,
      multiplier,
      coinsAwarded: 0,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
      fullEnergyApplied: false,
      leveledUp: false,
    };
  }

  const baseCoins = slot.baseCoins;
  const coinsAwarded = baseCoins;
  const xpGain = slot.isGrandPrize ? 28 : 18;
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);

  const nextDay = currentDay >= 7 ? 1 : currentDay + 1;
  const nextCycles = currentDay >= 7 ? (state.dailyCyclesCompleted ?? 0) + 1 : state.dailyCyclesCompleted ?? 0;

  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;

  const rawNext: GameState = {
    ...state,
    stats: {
      ...state.stats,
      energy: slot.fullEnergy ? 100 : state.stats.energy,
      mood: clampStat(state.stats.mood + (slot.isGrandPrize ? 15 : 8)),
    },
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsAwarded,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpRes.friendshipLevel,
      xp: xpRes.xp,
    },
    dailyRewardDay: nextDay,
    lastDailyClaimDate: todayKey,
    dailyCyclesCompleted: nextCycles,
    lastUpdatedAt: nowMs,
  };

  const nextState = syncCaseInventory(rawNext, {
    common: currentCommon + slot.commonCases,
    legendary: currentLegendary + slot.legendaryCases,
  });

  return {
    ok: true,
    alreadyClaimed: false,
    nextState,
    claimedDay: currentDay,
    slot,
    baseCoins,
    multiplier,
    coinsAwarded,
    commonCasesAwarded: slot.commonCases,
    legendaryCasesAwarded: slot.legendaryCases,
    fullEnergyApplied: Boolean(slot.fullEnergy),
    leveledUp: xpRes.leveledUp,
  };
}

export interface ReadDailyLetterResult {
  nextState: GameState;
  wasFirstRead: boolean;
  baseCoins: number;
  multiplier: number;
  coinsAwarded: number;
  leveledUp: boolean;
  dateKey: string;
}

/**
 * Отмечает «Письмо дня» как прочитанное; за первое прочтение за день начисляет фиксированные +30 монет и XP.
 */
export function applyReadDailyLetter(
  state: GameState,
  gameDate: Date,
  nowMs: number = gameDate.getTime(),
): ReadDailyLetterResult {
  const dateKey = formatDateKey(gameDate);
  const multiplier = 1;
  if (state.readDailyLetterDates.includes(dateKey)) {
    return {
      nextState: state,
      wasFirstRead: false,
      baseCoins: 0,
      multiplier,
      coinsAwarded: 0,
      leveledUp: false,
      dateKey,
    };
  }

  const baseCoins = DAILY_LETTER_REWARD_COINS;
  const coinsAwarded = baseCoins;
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, 12);

  return {
    nextState: {
      ...state,
      economy: {
        ...state.economy,
        coins: state.economy.coins + coinsAwarded,
        totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
      },
      progression: {
        ...state.progression,
        friendshipLevel: xpRes.friendshipLevel,
        xp: xpRes.xp,
      },
      readDailyLetterDates: [
        dateKey,
        ...state.readDailyLetterDates.filter((d) => d !== dateKey),
      ],
      lastUpdatedAt: nowMs,
    },
    wasFirstRead: true,
    baseCoins,
    multiplier,
    coinsAwarded,
    leveledUp: xpRes.leveledUp,
    dateKey,
  };
}

export interface ClaimHolidayResult {
  ok: boolean;
  alreadyClaimed: boolean;
  nextState: GameState;
  event: HolidayEvent | null;
  baseCoins: number;
  multiplier: number;
  coinsAwarded: number;
  leveledUp: boolean;
}

/**
 * Выдаёт праздничный подарок по календарю для указанной даты с защитой от дублей (`claimedHolidayIds`).
 * Монеты фиксированные (без множителя уровня).
 */
export function applyClaimHolidayGift(
  state: GameState,
  gameDate: Date,
  nowMs: number = gameDate.getTime(),
): ClaimHolidayResult {
  const multiplier = 1;
  const event = getActiveHolidayEvent(gameDate);
  if (!event) {
    return {
      ok: false,
      alreadyClaimed: false,
      nextState: state,
      event: null,
      baseCoins: 0,
      multiplier,
      coinsAwarded: 0,
      leveledUp: false,
    };
  }

  const holidayGiftId = `holiday_${event.claimKey}`;
  if (
    state.claimedHolidayIds.includes(event.claimKey) ||
    (Array.isArray(state.claimedGiftIds) && state.claimedGiftIds.includes(holidayGiftId))
  ) {
    return {
      ok: false,
      alreadyClaimed: true,
      nextState: state,
      event,
      baseCoins: 0,
      multiplier,
      coinsAwarded: 0,
      leveledUp: false,
    };
  }

  const baseCoins = event.coinReward;
  const coinsAwarded = baseCoins;
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, 20);
  const nextBadges = state.holidayBadges.includes(event.badgeLabel)
    ? state.holidayBadges
    : [event.badgeLabel, ...state.holidayBadges];

  return {
    ok: true,
    alreadyClaimed: false,
    event,
    baseCoins,
    multiplier,
    coinsAwarded,
    leveledUp: xpRes.leveledUp,
    nextState: {
      ...state,
      stats: {
        ...state.stats,
        mood: clampStat(state.stats.mood + 25),
      },
      economy: {
        ...state.economy,
        coins: state.economy.coins + coinsAwarded,
        totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
      },
      progression: {
        ...state.progression,
        friendshipLevel: xpRes.friendshipLevel,
        xp: xpRes.xp,
      },
      claimedHolidayIds: [
        event.claimKey,
        ...state.claimedHolidayIds.filter((k) => k !== event.claimKey),
      ],
      claimedGiftIds: appendUniqueId(state.claimedGiftIds, holidayGiftId),
      holidayBadges: nextBadges,
      lastUpdatedAt: nowMs,
    },
  };
}

export interface ClaimAchievementResult {
  ok: boolean;
  nextState: GameState;
  baseCoins: number;
  multiplier: number;
  coinsAwarded: number;
  freeCaseAwarded?: CaseId;
  freeCaseLabel?: string;
  title?: string;
  leveledUp: boolean;
}

/**
 * Выдаёт награду за выполненный трофей PS1 Memory Card (фиксированные монеты + кейс прямо на склад `caseInventory`).
 */
export function applyClaimAchievement(
  state: GameState,
  achievementId: AchievementId,
  nowMs: number = Date.now(),
): ClaimAchievementResult {
  const multiplier = 1;
  const evaluated = evaluateAchievements(state).find((a) => a.definition.id === achievementId);
  if (!evaluated || !evaluated.unlocked || evaluated.claimed) {
    return {
      ok: false,
      nextState: state,
      baseCoins: 0,
      multiplier,
      coinsAwarded: 0,
      leveledUp: false,
    };
  }

  const baseCoins = evaluated.definition.coinReward;
  const coinsAwarded = baseCoins;
  const freeCaseReward = evaluated.definition.freeCaseReward;
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, 15);

  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
  const addType = freeCaseReward ? caseIdToType(freeCaseReward.caseId) : null;

  const rawNext: GameState = {
    ...state,
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsAwarded,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpRes.friendshipLevel,
      xp: xpRes.xp,
    },
    claimedAchievementIds: appendUniqueId(state.claimedAchievementIds, achievementId),
    lastUpdatedAt: nowMs,
  };

  const nextState = syncCaseInventory(rawNext, {
    common: currentCommon + (addType === 'common' ? 1 : 0),
    legendary: currentLegendary + (addType === 'legendary' ? 1 : 0),
  });

  return {
    ok: true,
    baseCoins,
    multiplier,
    coinsAwarded,
    freeCaseAwarded: freeCaseReward?.caseId,
    freeCaseLabel: freeCaseReward?.label,
    title: evaluated.definition.title,
    leveledUp: xpRes.leveledUp,
    nextState,
  };
}

/**
 * Подсчитывает количество непрочитанных/незабранных уведомлений для бейджа на кнопке «ПОЧТА».
 * Включает: письмо дня, ежедневную награду, активный праздник и готовые трофеи.
 */
export function getUnreadMailBadgeCount(state: GameState, gameDate: Date): number {
  const todayKey = formatDateKey(gameDate);
  const unreadDaily = state.readDailyLetterDates.includes(todayKey) ? 0 : 1;
  const unclaimedDailyReward = canClaimDailyReward(state, gameDate) ? 1 : 0;
  const activeHoliday = getActiveHolidayEvent(gameDate);
  const unclaimedHoliday =
    activeHoliday && !state.claimedHolidayIds.includes(activeHoliday.claimKey) ? 1 : 0;
  const claimableTrophies = getClaimableAchievementCount(state);
  return unreadDaily + unclaimedDailyReward + unclaimedHoliday + claimableTrophies;
}

/**
 * Дебаг-хелпер: сбрасывает полученные подарки праздников.
 */
export function debugResetHolidayClaims(state: GameState): GameState {
  return {
    ...state,
    claimedHolidayIds: [],
    claimedGiftIds: (state.claimedGiftIds ?? []).filter((id) => !id.startsWith('holiday_')),
    holidayBadges: [],
  };
}

/**
 * Дебаг-хелпер: сбрасывает отметку сбора сегодняшней ежедневной награды для повторного теста.
 */
export function debugResetDailyRewardClaim(state: GameState): GameState {
  return {
    ...state,
    lastDailyClaimDate: null,
  };
}
