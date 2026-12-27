import {
  DECOR_ITEMS,
  WARDROBE_ITEMS,
  type CaseDefinition,
  type CaseId,
  type CaseLootEntry,
  type CouponTemplate,
} from '../data/stage2Content';
import {
  caseIdToType,
  createInitialGameState,
  syncCaseInventory,
  type GameState,
  type OwnedCoupon,
} from './gameLogic';

export function debugAddCoins(state: GameState, delta: number, nowMs: number = Date.now()): GameState {
  const safeDelta = Math.floor(delta);
  const nextCoins = Math.max(0, state.economy.coins + safeDelta);
  return {
    ...state,
    economy: {
      ...state.economy,
      coins: nextCoins,
      totalEarnedCoins: state.economy.totalEarnedCoins + Math.max(0, safeDelta),
    },
    lastUpdatedAt: nowMs,
  };
}

export function debugSetCoins(state: GameState, exactCoins: number, nowMs: number = Date.now()): GameState {
  const safeCoins = Math.max(0, Math.floor(Number.isFinite(exactCoins) ? exactCoins : 0));
  return {
    ...state,
    economy: {
      ...state.economy,
      coins: safeCoins,
      totalEarnedCoins: Math.max(state.economy.totalEarnedCoins, safeCoins),
    },
    lastUpdatedAt: nowMs,
  };
}

export function debugGrantFreeCase(
  state: GameState,
  caseId: CaseId,
  count: number = 1,
  nowMs: number = Date.now(),
): GameState {
  const safeCount = Math.max(1, Math.floor(count));
  const type = caseIdToType(caseId);
  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
  return syncCaseInventory(
    {
      ...state,
      lastUpdatedAt: nowMs,
    },
    {
      common: currentCommon + (type === 'common' ? safeCount : 0),
      legendary: currentLegendary + (type === 'legendary' ? safeCount : 0),
    },
  );
}

export function debugSetAllStats100(state: GameState, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    stats: {hunger: 100, mood: 100, energy: 100},
    preferences: {...state.preferences, isSleeping: false},
    lastUpdatedAt: nowMs,
  };
}

export function debugSetSulkyStats(state: GameState, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    stats: {...state.stats, hunger: 10, mood: 10},
    preferences: {...state.preferences, isSleeping: false},
    lastUpdatedAt: nowMs,
  };
}

export function debugSetZeroEnergy(state: GameState, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    stats: {...state.stats, energy: 0},
    lastUpdatedAt: nowMs,
  };
}

export function debugAddLevel(state: GameState, levels: number = 1, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    progression: {
      ...state.progression,
      friendshipLevel: Math.max(1, state.progression.friendshipLevel + Math.floor(levels)),
    },
    lastUpdatedAt: nowMs,
  };
}

export function debugAddStreakDays(state: GameState, days: number, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    progression: {
      ...state.progression,
      streakDays: Math.max(1, state.progression.streakDays + Math.floor(days)),
    },
    lastUpdatedAt: nowMs,
  };
}

export function debugUnlockAllWardrobe(state: GameState, nowMs: number = Date.now()): GameState {
  const allIds = new Set<string>(state.ownedItems);
  for (const item of WARDROBE_ITEMS) allIds.add(item.id);
  for (const decor of DECOR_ITEMS) allIds.add(decor.id);
  return {
    ...state,
    ownedItems: Array.from(allIds),
    achievementFlags: {
      ...state.achievementFlags,
      hasWonLegendary: true,
      hasRevealedMythic: true,
    },
    lastUpdatedAt: nowMs,
  };
}

export function debugClearCaseInventory(
  state: GameState,
  nowMs: number = Date.now(),
): GameState {
  return syncCaseInventory(
    {
      ...state,
      lastUpdatedAt: nowMs,
    },
    {
      common: 0,
      legendary: 0,
    },
  );
}

export function debugToggleOwnedItem(
  state: GameState,
  itemId: string,
  nowMs: number = Date.now(),
): {nextState: GameState; granted: boolean} {
  const alreadyOwned = state.ownedItems.includes(itemId);
  if (alreadyOwned) {
    const nextOwned = state.ownedItems.filter((id) => id !== itemId);
    const nextEquipped = {...state.equipped};
    for (const key of Object.keys(nextEquipped) as Array<keyof typeof nextEquipped>) {
      if (nextEquipped[key] === itemId) {
        delete nextEquipped[key];
      }
    }
    return {
      granted: false,
      nextState: {
        ...state,
        ownedItems: nextOwned,
        equipped: nextEquipped,
        lastUpdatedAt: nowMs,
      },
    };
  }

  const wardrobeItem = WARDROBE_ITEMS.find((i) => i.id === itemId);
  const decorItem = DECOR_ITEMS.find((i) => i.id === itemId);
  const rarity = wardrobeItem?.rarity ?? decorItem?.rarity;

  return {
    granted: true,
    nextState: {
      ...state,
      ownedItems: [...state.ownedItems, itemId],
      achievementFlags: {
        ...state.achievementFlags,
        hasWonLegendary:
          state.achievementFlags.hasWonLegendary ||
          rarity === 'legendary' ||
          rarity === 'mythic',
        hasRevealedMythic: state.achievementFlags.hasRevealedMythic || rarity === 'mythic',
      },
      lastUpdatedAt: nowMs,
    },
  };
}

export function debugLockAllWardrobe(state: GameState, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    ownedItems: [],
    equipped: {},
    lastUpdatedAt: nowMs,
  };
}

export function debugGrantCoupon(
  state: GameState,
  template: CouponTemplate,
  nowMs: number = Date.now(),
): {nextState: GameState; createdCoupon: OwnedCoupon} {
  const createdCoupon: OwnedCoupon = {
    id: `cpn_dbg_${nowMs}_${Math.floor(Math.random() * 10000)}`,
    itemId: template.id,
    title: template.title,
    description: template.description,
    rarity: template.rarity,
    wonAt: new Date(nowMs).toISOString(),
    used: false,
  };
  return {
    createdCoupon,
    nextState: {
      ...state,
      coupons: [createdCoupon, ...state.coupons],
      achievementFlags: {
        ...state.achievementFlags,
        hasWonLegendary:
          state.achievementFlags.hasWonLegendary ||
          template.rarity === 'legendary' ||
          template.rarity === 'mythic',
        hasRevealedMythic:
          state.achievementFlags.hasRevealedMythic || template.rarity === 'mythic',
      },
      lastUpdatedAt: nowMs,
    },
  };
}

export function debugClearUsedCouponStamps(state: GameState, nowMs: number = Date.now()): GameState {
  return {
    ...state,
    coupons: state.coupons.map((c) => ({
      ...c,
      used: false,
      usedAt: undefined,
    })),
    lastUpdatedAt: nowMs,
  };
}

export function debugFactoryReset(
  currentState: GameState,
  preserveCalibration: boolean,
  now: Date = new Date(),
): GameState {
  const fresh = createInitialGameState(now);
  if (!preserveCalibration) {
    return fresh;
  }
  return {
    ...fresh,
    layerCalibration: {
      eyes: {...currentState.layerCalibration.eyes},
      top: {...currentState.layerCalibration.top},
      neck: {...currentState.layerCalibration.neck},
      ears: {...currentState.layerCalibration.ears},
      face: {...currentState.layerCalibration.face},
      head: {...currentState.layerCalibration.head},
    },
  };
}

export function rollDebugLegendaryLoot(
  caseDef: CaseDefinition,
  itemRand: number = Math.random(),
): CaseLootEntry {
  const legendaries = caseDef.loot.filter((item) => item.rarity === 'legendary');
  const pool =
    legendaries.length > 0
      ? legendaries
      : caseDef.loot.filter((item) => item.rarity === 'epic');
  const finalPool = pool.length > 0 ? pool : caseDef.loot;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, itemRand)) * finalPool.length);
  return finalPool[idx] ?? caseDef.loot[0];
}

export function rollDebugMythicLoot(
  caseDef: CaseDefinition,
  itemRand: number = Math.random(),
): CaseLootEntry {
  const mythics = caseDef.loot.filter((item) => item.rarity === 'mythic');
  if (mythics.length > 0) {
    const idx = Math.floor(Math.max(0, Math.min(0.999999, itemRand)) * mythics.length);
    return mythics[idx] ?? mythics[0];
  }
  return rollDebugLegendaryLoot(caseDef, itemRand);
}
