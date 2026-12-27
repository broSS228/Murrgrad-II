import {getActiveHolidayEvent} from '../config/calendarEvents';
import {
  syncCaseInventory,
  type GameState,
  type NyGiftBoxesClaimed,
} from './gameLogic';

export type EventThemeId = 'default' | 'newyear' | 'valentine' | 'march8';
export type EventThemeOverride = 'auto' | EventThemeId;
export type NyGiftBoxId = 'red' | 'purple' | 'gold';

export const NY_GIFT_COMMON_CASES = 5;
export const NY_GIFT_LEGENDARY_CASES = 2;
export const NY_GIFT_GOLD_COINS = 200;
export const NY_GIFT_RED_FALLBACK_COINS = 100;

export const NY_GREETING_TITLE = 'С Новым годом, моя любимая Мариночка! 🎄✨';
export const NY_GREETING_BODY =
  'Котя, пусть этот Новый год принесёт нам ещё больше уютных вечеров под гирляндами, тёплых обнимашек, горячих пельмешек со сметаной и самых светлых моментов вдвоём. Я очень рад, что ты у меня есть — забирай свой праздничный наряд в Шкаф и открывай остальные подарки под ёлкой! 💜';

export interface NyGiftClaimResult {
  ok: boolean;
  alreadyClaimed: boolean;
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
  const holiday = getActiveHolidayEvent(gameDate);
  return holiday?.id === 'new_year' ? 'newyear' : 'default';
}

export function createInitialNyGiftBoxesClaimed(): NyGiftBoxesClaimed {
  return {
    red: false,
    purple: false,
    gold: false,
  };
}

export function getRemainingNyGiftCount(claimed: NyGiftBoxesClaimed | undefined): number {
  if (!claimed) return 3;
  return (claimed.red ? 0 : 1) + (claimed.purple ? 0 : 1) + (claimed.gold ? 0 : 1);
}

/**
 * Кнопка «🎁 ПОДАРКИ (X)» отображается в комнате, пока есть хотя бы 1 нераспакованная коробка:
 * - всегда при активной новогодней теме (`newyear`), ИЛИ
 * - при первом старте нового игрока в любую дату (`nyStarterPackPending === true`).
 */
export function shouldShowNyGiftsButton(
  state: Pick<GameState, 'nyGiftBoxesClaimed' | 'nyStarterPackPending'>,
  activeEventTheme: EventThemeId,
): boolean {
  const remaining = getRemainingNyGiftCount(state.nyGiftBoxesClaimed);
  if (remaining <= 0) return false;
  return activeEventTheme === 'newyear' || Boolean(state.nyStarterPackPending);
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
): NyGiftClaimResult {
  const currentClaimed: NyGiftBoxesClaimed = state.nyGiftBoxesClaimed ?? createInitialNyGiftBoxesClaimed();
  if (currentClaimed[boxId]) {
    return {
      ok: false,
      alreadyClaimed: true,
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
  const allClaimedNow = nextClaimed.red && nextClaimed.purple && nextClaimed.gold;

  let nextState: GameState = {
    ...state,
    nyGiftBoxesClaimed: nextClaimed,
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
      nextState = {
        ...nextState,
        ownedItems: [...state.ownedItems, 'xmas_pajama'],
        achievementFlags: {
          ...state.achievementFlags,
          hasWonLegendary: true,
        },
      };
    } else if (!owned.has('xmas_sweater')) {
      unlockedItemId = 'xmas_sweater';
      unlockedItemName = 'Новогодний зелёный свитер';
      nextState = {
        ...nextState,
        ownedItems: [...state.ownedItems, 'xmas_sweater'],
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
  return {
    ...state,
    nyGiftBoxesClaimed: createInitialNyGiftBoxesClaimed(),
    nyStarterPackPending: true,
    lastUpdatedAt: nowMs,
  };
}
