import {appendUniqueId, syncCaseInventory, type GameState} from './gameLogic';

export const MARCH8_GIFT_ID = 'march8_bouquet';

export type March8TulipId =
  | 'boy_window'
  | 'boy_bed'
  | 'marina_dresser'
  | 'marina_chair'
  | 'fridge_shelf'
  | 'wardrobe_podium'
  | 'arcade_hall'
  | 'mail_screen';

export const MARCH8_FLOWER_CROWN_ITEM_ID = 'march8_flower_crown' as const;
export const MARCH8_FLOWER_CROWN_ITEM_NAME = 'Цветочный венок 🌷';
export const MARCH8_REWARD_COINS = 300;
export const MARCH8_REWARD_LEGENDARY_CASES = 1;
export const MARCH8_TOTAL_TULIPS = 8;

export const MARCH8_GREETING_TITLE = 'С 8 Марта, моя самая прекрасная Мариночка! 🌷💐';
export const MARCH8_GREETING_BODY =
  'Котя, ты собрала весь наш весенний букет из 8 тюльпанов! Пусть эта весна будет такой же нежной, солнечной и волшебной, как твоя улыбка. Забирай свой Легендарный кейс, +300 Мурр-коинов и эксклюзивный «Цветочный венок 🌷» в Шкаф — люблю тебя бесконечно! 💖✨';

export interface March8TulipConfig {
  id: March8TulipId;
  index: number;
  locationName: string;
  hint: string;
}

export const MARCH8_TULIPS: readonly March8TulipConfig[] = [
  {
    id: 'boy_window',
    index: 1,
    locationName: 'Комната Кошкомальчика · Окно',
    hint: 'Загляни к подоконнику в комнате Кошкомальчика',
  },
  {
    id: 'boy_bed',
    index: 2,
    locationName: 'Комната Кошкомальчика · Кровать',
    hint: 'Проверь край кровати в комнате Кошкомальчика',
  },
  {
    id: 'marina_dresser',
    index: 3,
    locationName: 'Комната Марины · Комод',
    hint: 'Поищи на белом комоде рядом с вазой у Марины',
  },
  {
    id: 'marina_chair',
    index: 4,
    locationName: 'Комната Марины · У стула',
    hint: 'Проверь уютный уголок у стула в комнате Марины',
  },
  {
    id: 'fridge_shelf',
    index: 5,
    locationName: 'Холодильник · Нижняя полка',
    hint: 'Загляни в Холодильник на край нижней полки',
  },
  {
    id: 'wardrobe_podium',
    index: 6,
    locationName: 'Шкаф · 3D-подиум',
    hint: 'Поищи в правом нижнем углу подиума в Шкафу',
  },
  {
    id: 'arcade_hall',
    index: 7,
    locationName: 'Зал «PS1 ARCADE» · Игры',
    hint: 'Проверь уголок зала во вкладке «Игры»',
  },
  {
    id: 'mail_screen',
    index: 8,
    locationName: 'Почта Муррграда',
    hint: 'Загляни в уголок панели во вкладке «Почта»',
  },
];

const VALID_TULIP_ID_SET = new Set<string>(MARCH8_TULIPS.map((t) => t.id));

export interface March8EventGuardOptions {
  activeEventTheme?: 'default' | 'newyear' | 'valentine' | 'march8';
  gameDate?: Date;
}

function isMarch8Allowed(options?: March8EventGuardOptions): boolean {
  if (!options) return true;
  if (options.activeEventTheme !== undefined) {
    return options.activeEventTheme === 'march8';
  }
  if (options.gameDate !== undefined) {
    return isMarch8DateWindow(options.gameDate);
  }
  return true;
}

export interface March8TulipCollectResult {
  ok: boolean;
  alreadyFound: boolean;
  reason?: 'already_found' | 'outside_event_window';
  tulipId: March8TulipId;
  nextState: GameState;
  foundCount: number;
  allCollected: boolean;
  toastText: string;
}

export interface March8RewardClaimResult {
  ok: boolean;
  reason?: 'incomplete' | 'already_claimed' | 'outside_event_window';
  nextState: GameState;
  coinsAwarded: number;
  legendaryCasesAwarded: number;
  unlockedItemId?: string;
  unlockedItemName?: string;
  greetingTitle?: string;
  greetingBody?: string;
}

/**
 * Проверяет, попадает ли дата в весенний ивент 8 Марта: 7–9 марта включительно (пик — 8 марта).
 */
export function isMarch8DateWindow(date: Date): boolean {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return month === 3 && day >= 7 && day <= 9;
}

/**
 * Безопасно очищает список найденных тюльпанов (совместимость со старыми сейвами).
 */
export function sanitizeMarch8Tulips(raw: unknown): March8TulipId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<March8TulipId>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_TULIP_ID_SET.has(item)) {
      seen.add(item as March8TulipId);
    }
  }
  return Array.from(seen);
}

export function isMarch8TulipFound(
  foundIds: readonly string[] | undefined,
  tulipId: March8TulipId,
): boolean {
  if (!Array.isArray(foundIds)) return false;
  return foundIds.includes(tulipId);
}

export function getMarch8FoundCount(foundIds: readonly string[] | undefined): number {
  return sanitizeMarch8Tulips(foundIds).length;
}

/**
 * Засчитывает найденный тюльпан в квесте М1 «Собери 8 тюльпанов 🌷».
 */
export function applyCollectMarch8Tulip(
  state: GameState,
  tulipId: March8TulipId,
  nowMs: number = Date.now(),
  options?: March8EventGuardOptions,
): March8TulipCollectResult {
  const current = sanitizeMarch8Tulips(state.march8Tulips);
  if (!isMarch8Allowed(options)) {
    return {
      ok: false,
      alreadyFound: false,
      reason: 'outside_event_window',
      tulipId,
      nextState: state,
      foundCount: current.length,
      allCollected: current.length >= MARCH8_TOTAL_TULIPS,
      toastText: '',
    };
  }
  if (current.includes(tulipId)) {
    return {
      ok: false,
      alreadyFound: true,
      reason: 'already_found',
      tulipId,
      nextState: state,
      foundCount: current.length,
      allCollected: current.length >= MARCH8_TOTAL_TULIPS,
      toastText: `🌷 Тюльпан уже в букете (${current.length}/${MARCH8_TOTAL_TULIPS})`,
    };
  }

  const nextTulips: March8TulipId[] = [...current, tulipId];
  const foundCount = nextTulips.length;
  const allCollected = foundCount >= MARCH8_TOTAL_TULIPS;
  const toastText = allCollected
    ? '💐 ВСЕ 8 ТЮЛЬПАНОВ СОБРАНЫ! ЗАБЕРИ ПРИЗ!'
    : `🌷 Найден тюльпан ${foundCount}/${MARCH8_TOTAL_TULIPS}!`;

  return {
    ok: true,
    alreadyFound: false,
    tulipId,
    nextState: {
      ...state,
      march8Tulips: nextTulips,
      lastUpdatedAt: nowMs,
    },
    foundCount,
    allCollected,
    toastText,
  };
}

/**
 * Выдаёт весенний приз за собранные 8/8 тюльпанов:
 * - `+1 Легендарный кейс` прямо на склад `caseInventory.legendary` (синхронно с `economy.freeCases`)
 * - `+300 🪙`
 * - Разблокирует в Шкафу эксклюзивный аксессуар «Цветочный венок 🌷» (`march8_flower_crown`)
 * - Возвращает тёплое поздравление с 8 Марта от Кошкомальчика.
 */
export function applyClaimMarch8Reward(
  state: GameState,
  nowMs: number = Date.now(),
  options?: March8EventGuardOptions,
): March8RewardClaimResult {
  if (!isMarch8Allowed(options)) {
    return {
      ok: false,
      reason: 'outside_event_window',
      nextState: state,
      coinsAwarded: 0,
      legendaryCasesAwarded: 0,
    };
  }
  if (
    state.march8RewardClaimed ||
    (Array.isArray(state.claimedGiftIds) && state.claimedGiftIds.includes(MARCH8_GIFT_ID))
  ) {
    return {
      ok: false,
      reason: 'already_claimed',
      nextState: state,
      coinsAwarded: 0,
      legendaryCasesAwarded: 0,
    };
  }

  const foundCount = getMarch8FoundCount(state.march8Tulips);
  if (foundCount < MARCH8_TOTAL_TULIPS) {
    return {
      ok: false,
      reason: 'incomplete',
      nextState: state,
      coinsAwarded: 0,
      legendaryCasesAwarded: 0,
    };
  }

  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;

  const nextOwned = appendUniqueId(state.ownedItems, MARCH8_FLOWER_CROWN_ITEM_ID);

  const nextState = syncCaseInventory(
    {
      ...state,
      march8RewardClaimed: true,
      claimedGiftIds: appendUniqueId(state.claimedGiftIds, MARCH8_GIFT_ID),
      economy: {
        ...state.economy,
        coins: state.economy.coins + MARCH8_REWARD_COINS,
        totalEarnedCoins: state.economy.totalEarnedCoins + MARCH8_REWARD_COINS,
      },
      ownedItems: nextOwned,
      lastUpdatedAt: nowMs,
    },
    {
      common: currentCommon,
      legendary: currentLegendary + MARCH8_REWARD_LEGENDARY_CASES,
    },
  );

  return {
    ok: true,
    nextState,
    coinsAwarded: MARCH8_REWARD_COINS,
    legendaryCasesAwarded: MARCH8_REWARD_LEGENDARY_CASES,
    unlockedItemId: MARCH8_FLOWER_CROWN_ITEM_ID,
    unlockedItemName: MARCH8_FLOWER_CROWN_ITEM_NAME,
    greetingTitle: MARCH8_GREETING_TITLE,
    greetingBody: MARCH8_GREETING_BODY,
  };
}

/**
 * Дебаг-сброс квеста 8 Марта: очищает найденные тюльпаны и флаг получения приза.
 */
export function debugResetMarch8Quest(
  state: GameState,
  nowMs: number = Date.now(),
): GameState {
  return {
    ...state,
    march8Tulips: [],
    march8RewardClaimed: false,
    claimedGiftIds: (state.claimedGiftIds ?? []).filter((id) => id !== MARCH8_GIFT_ID),
    lastUpdatedAt: nowMs,
  };
}
