import {getActiveHolidayEvent} from '../config/calendarEvents';
import {
  appendUniqueId,
  syncCaseInventory,
  type GameState,
  type NyGiftBoxesClaimed,
} from './gameLogic';

export type EventThemeId = 'default' | 'newyear' | 'valentine' | 'march8';
export type EventThemeOverride = 'auto' | EventThemeId;
export type NyGiftBoxId = 'red' | 'purple' | 'gold';

export const NY_WELCOME_GIFT_ID = 'ny_welcome';
export const NY_WELCOME_OUTFIT_IDS = ['xmas_pajama', 'xmas_sweater', 'thrasher_racing'] as const;

export const NY_GIFT_COMMON_CASES = 5;
export const NY_GIFT_LEGENDARY_CASES = 2;
export const NY_GIFT_GOLD_COINS = 200;
export const NY_GIFT_RED_FALLBACK_COINS = 100;

export const NY_GREETING_TITLE = 'С Новым годом, моя любимая Мариночка! 🎄✨';
export const NY_GREETING_BODY =
  'Котя, пусть этот Новый год принесёт нам ещё больше уютных вечеров под гирляндами, тёплых обнимашек, горячих пельмешек со сметаной и самых светлых моментов вдвоём. Я очень рад, что ты у меня есть — забирай свой праздничный наряд в Шкаф и открывай остальные подарки под ёлкой! 💜';

export function getNyBoxGiftId(boxId: NyGiftBoxId): string {
  return `ny_box_${boxId}`;
}

/**
 * Проверяет, попадает ли дата в новогоднее окно (31 декабря – 7 января).
 */
export function isNewYearDateWindow(gameDate: Date): boolean {
  const holiday = getActiveHolidayEvent(gameDate);
  return holiday?.id === 'new_year';
}

export interface NyGiftClaimResult {
  ok: boolean;
  alreadyClaimed: boolean;
  reason?: 'already_claimed' | 'outside_event_window';
  boxId: NyGiftBoxId;
  nextState: GameState;
  coinsAwarded: number;
  commonCasesAwarded: number;
  legendaryCasesAwarded: number;
  unlockedItemId?: string;
  unlockedItemName?: string;
  greetingTitle?: string;
  greetingBody?: string;
}

export interface NyWelcomeCompleteResult {
  ok: boolean;
  reason?: 'outside_event_window' | 'already_claimed';
  nextState: GameState;
  unlockedItemIds: string[];
}

/**
 * Определяет активную ивентовую тему оформления.
 * В режиме `auto`:
 * - с 31 декабря по 7 января включительно включает «НГ-А» (`newyear`)
 * - с 12 февраля по 15 февраля включительно включает «Atomic Sakura-Pink» (`valentine`)
 * - с 7 марта по 9 марта включительно включает «8 Марта: Мятный Кристалл» (`march8`)
 */
export function resolveEventTheme(
  gameDate: Date,
  override: EventThemeOverride = 'auto',
): EventThemeId {
  if (
    override === 'default' ||
    override === 'newyear' ||
    override === 'valentine' ||
    override === 'march8'
  ) {
    return override;
  }
  const month = gameDate.getMonth() + 1;
  const day = gameDate.getDate();
  if (month === 2 && day >= 12 && day <= 15) {
    return 'valentine';
  }
  if (month === 3 && day >= 7 && day <= 9) {
    return 'march8';
  }
  return isNewYearDateWindow(gameDate) ? 'newyear' : 'default';
}

export function createInitialNyGiftBoxesClaimed(): NyGiftBoxesClaimed {
  return {
    red: false,
    purple: false,
    gold: false,
  };
}

export function isNyGiftBoxClaimed(
  state: Pick<GameState, 'nyGiftBoxesClaimed' | 'claimedGiftIds'>,
  boxId: NyGiftBoxId,
): boolean {
  return (
    Boolean(state.nyGiftBoxesClaimed?.[boxId]) ||
    (Array.isArray(state.claimedGiftIds) && state.claimedGiftIds.includes(getNyBoxGiftId(boxId)))
  );
}

export function getRemainingNyGiftCount(
  claimed: NyGiftBoxesClaimed | undefined,
  claimedGiftIds?: readonly string[],
): number {
  const safe = claimed ?? createInitialNyGiftBoxesClaimed();
  const ids = Array.isArray(claimedGiftIds) ? claimedGiftIds : [];
  return (
    (safe.red || ids.includes(getNyBoxGiftId('red')) ? 0 : 1) +
    (safe.purple || ids.includes(getNyBoxGiftId('purple')) ? 0 : 1) +
    (safe.gold || ids.includes(getNyBoxGiftId('gold')) ? 0 : 1)
  );
}

/**
 * Новогоднее приветствие («С Новым годом!» + праздничная одежда + Thrasher Racing)
 * показывается СТРОГО 1 раз за жизнь сейва и ТОЛЬКО в новогодний период
 * (31 дек – 7 янв или явный override `newyear`).
 */
export function canShowNyWelcome(
  state: Pick<GameState, 'nyWelcomeShown' | 'nyWelcomeClaimed' | 'claimedGiftIds'>,
  activeEventTheme: EventThemeId,
): boolean {
  if (activeEventTheme !== 'newyear') return false;
  if (state.nyWelcomeShown || state.nyWelcomeClaimed) return false;
  if (Array.isArray(state.claimedGiftIds) && state.claimedGiftIds.includes(NY_WELCOME_GIFT_ID)) {
    return false;
  }
  return true;
}

/**
 * Атомарная и идемпотентная выдача новогоднего подарка приветствия.
 * Блокирует повторный вызов и выдачу вне новогоднего окна.
 */
export function applyCompleteNyWelcome(
  state: GameState,
  activeEventTheme: EventThemeId,
  nowMs: number = Date.now(),
): NyWelcomeCompleteResult {
  if (activeEventTheme !== 'newyear') {
    return {
      ok: false,
      reason: 'outside_event_window',
      nextState: state,
      unlockedItemIds: [],
    };
  }
  if (
    state.nyWelcomeShown ||
    state.nyWelcomeClaimed ||
    (Array.isArray(state.claimedGiftIds) && state.claimedGiftIds.includes(NY_WELCOME_GIFT_ID))
  ) {
    return {
      ok: false,
      reason: 'already_claimed',
      nextState: state,
      unlockedItemIds: [],
    };
  }

  const ownedSet = new Set(state.ownedItems);
  const unlockedItemIds: string[] = [];
  for (const itemId of NY_WELCOME_OUTFIT_IDS) {
    if (!ownedSet.has(itemId)) {
      ownedSet.add(itemId);
      unlockedItemIds.push(itemId);
    }
  }

  return {
    ok: true,
    unlockedItemIds,
    nextState: {
      ...state,
      nyWelcomeShown: true,
      nyWelcomeClaimed: true,
      claimedGiftIds: appendUniqueId(state.claimedGiftIds, NY_WELCOME_GIFT_ID),
      ownedItems: Array.from(ownedSet),
      lastUpdatedAt: nowMs,
    },
  };
}

/**
 * Кнопка «🎁 ПОДАРКИ (X)» отображается в комнате СТРОГО при активной новогодней теме (`newyear`)
 * и пока есть хотя бы 1 нераспакованная коробка.
 */
export function shouldShowNyGiftsButton(
  state: Pick<GameState, 'nyGiftBoxesClaimed' | 'claimedGiftIds'>,
  activeEventTheme: EventThemeId,
): boolean {
  if (activeEventTheme !== 'newyear') return false;
  return getRemainingNyGiftCount(state.nyGiftBoxesClaimed, state.claimedGiftIds) > 0;
}

export interface ClaimNyGiftBoxOptions {
  activeEventTheme?: EventThemeId;
}

/**
 * Распаковка одной из 3 стартовых новогодних коробок под ёлкой:
 * - `red`: поздравление + «Пряничная пижама» (`xmas_pajama`), если уже есть → «Новогодний зелёный свитер» (`xmas_sweater`), если оба есть → `+100 🪙`.
 * - `purple`: `+5 Обычных кейсов` на склад `caseInventory.common`.
 * - `gold`: `+2 Легендарных кейса` на склад `caseInventory.legendary` + `+200 🪙`.
 */
export function applyClaimNyGiftBox(
  state: GameState,
  boxId: NyGiftBoxId,
  nowMs: number = Date.now(),
  options?: ClaimNyGiftBoxOptions,
): NyGiftClaimResult {
  if (options?.activeEventTheme !== undefined && options.activeEventTheme !== 'newyear') {
    return {
      ok: false,
      alreadyClaimed: false,
      reason: 'outside_event_window',
      boxId,
      nextState: state,
      coinsAwarded: 0,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
    };
  }

  const currentClaimed: NyGiftBoxesClaimed =
    state.nyGiftBoxesClaimed ?? createInitialNyGiftBoxesClaimed();
  if (isNyGiftBoxClaimed(state, boxId)) {
    return {
      ok: false,
      alreadyClaimed: true,
      reason: 'already_claimed',
      boxId,
      nextState: state,
      coinsAwarded: 0,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
    };
  }

  const nextClaimed: NyGiftBoxesClaimed = {
    ...currentClaimed,
    [boxId]: true,
  };
  const nextClaimedGiftIds = appendUniqueId(state.claimedGiftIds, getNyBoxGiftId(boxId));
  const allClaimedNow = getRemainingNyGiftCount(nextClaimed, nextClaimedGiftIds) === 0;

  let nextState: GameState = {
    ...state,
    nyGiftBoxesClaimed: nextClaimed,
    claimedGiftIds: nextClaimedGiftIds,
    nyStarterPackPending: allClaimedNow ? false : state.nyStarterPackPending,
    lastUpdatedAt: nowMs,
  };

  if (boxId === 'red') {
    const owned = new Set(state.ownedItems);
    let unlockedItemId: string | undefined;
    let unlockedItemName: string | undefined;
    let coinsAwarded = 0;

    if (!owned.has('xmas_pajama')) {
      unlockedItemId = 'xmas_pajama';
      unlockedItemName = 'Пряничная пижама';
      owned.add('xmas_pajama');
      nextState = {
        ...nextState,
        ownedItems: Array.from(owned),
        achievementFlags: {
          ...state.achievementFlags,
          hasWonLegendary: true,
        },
      };
    } else if (!owned.has('xmas_sweater')) {
      unlockedItemId = 'xmas_sweater';
      unlockedItemName = 'Новогодний зелёный свитер';
      owned.add('xmas_sweater');
      nextState = {
        ...nextState,
        ownedItems: Array.from(owned),
      };
    } else {
      coinsAwarded = NY_GIFT_RED_FALLBACK_COINS;
      nextState = {
        ...nextState,
        economy: {
          ...state.economy,
          coins: state.economy.coins + coinsAwarded,
          totalEarnedCoins: state.economy.totalEarnedCoins + coinsAwarded,
        },
      };
    }

    return {
      ok: true,
      alreadyClaimed: false,
      boxId,
      nextState,
      coinsAwarded,
      commonCasesAwarded: 0,
      legendaryCasesAwarded: 0,
      unlockedItemId,
      unlockedItemName,
      greetingTitle: NY_GREETING_TITLE,
      greetingBody: NY_GREETING_BODY,
    };
  }

  if (boxId === 'purple') {
    const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
    const currentLegendary =
      state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
    nextState = syncCaseInventory(nextState, {
      common: currentCommon + NY_GIFT_COMMON_CASES,
      legendary: currentLegendary,
    });
    return {
      ok: true,
      alreadyClaimed: false,
      boxId,
      nextState,
      coinsAwarded: 0,
      commonCasesAwarded: NY_GIFT_COMMON_CASES,
      legendaryCasesAwarded: 0,
    };
  }

  // boxId === 'gold'
  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
  nextState = syncCaseInventory(
    {
      ...nextState,
      economy: {
        ...nextState.economy,
        coins: nextState.economy.coins + NY_GIFT_GOLD_COINS,
        totalEarnedCoins: nextState.economy.totalEarnedCoins + NY_GIFT_GOLD_COINS,
      },
    },
    {
      common: currentCommon,
      legendary: currentLegendary + NY_GIFT_LEGENDARY_CASES,
    },
  );
  return {
    ok: true,
    alreadyClaimed: false,
    boxId,
    nextState,
    coinsAwarded: NY_GIFT_GOLD_COINS,
    commonCasesAwarded: 0,
    legendaryCasesAwarded: NY_GIFT_LEGENDARY_CASES,
  };
}

/**
 * Дебаг-сброс 3 стартовых новогодних коробок, чтобы заново проверить распаковку.
 */
export function debugResetNyGiftBoxes(
  state: GameState,
  nowMs: number = Date.now(),
): GameState {
  const boxIds = new Set([getNyBoxGiftId('red'), getNyBoxGiftId('purple'), getNyBoxGiftId('gold')]);
  return {
    ...state,
    nyGiftBoxesClaimed: createInitialNyGiftBoxesClaimed(),
    claimedGiftIds: (state.claimedGiftIds ?? []).filter((id) => !boxIds.has(id)),
    nyStarterPackPending: true,
    lastUpdatedAt: nowMs,
  };
}
