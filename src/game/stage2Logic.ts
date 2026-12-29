import {
  CASES,
  COUPON_TEMPLATES,
  RARITY_ORDER,
  toCouponLoot,
  type CaseDefinition,
  type CaseLootEntry,
  type PersonalCouponKey,
  type Rarity,
  type WardrobeSlot,
} from '../data/stage2Content';
import {
  applyIncomeMultiplier,
  applyXpGain,
  caseIdToType,
  clampStat,
  getFreeCaseCount,
  getIncomeMultiplier,
  syncCaseInventory,
  type CaseTypeKey,
  type GameState,
  type OwnedCoupon,
  type RhythmRank,
} from './gameLogic';

export const NEON_RIDER_ENERGY_COST = 10;
export const ARKANOID_ENERGY_COST = 10;
export const SUIKA_ENERGY_COST = 10;
export const MINIGAME_ENERGY_COST = NEON_RIDER_ENERGY_COST;
export const DUPLICATE_REFUND_RATIO = 0.35;
export const ROULETTE_CARD_COUNT = 45;
export const ROULETTE_WIN_INDEX = 36;
export const COUPON_COOLDOWN_DAYS = 30;
export const COUPON_COOLDOWN_MS = COUPON_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export const PERSONAL_COUPON_BASE_CHANCES: Readonly<Record<PersonalCouponKey, number>> = {
  dodo: 0.0003, // 0.03%
  marmalade: 0.0012, // 0.12%
  massage: 0.01, // 1%
};

export function getCouponKeyFromId(itemId: string): PersonalCouponKey | null {
  if (itemId === 'coupon_dodo_pizza') return 'dodo';
  if (itemId === 'coupon_marmalade') return 'marmalade';
  if (itemId === 'coupon_massage') return 'massage';
  const match = COUPON_TEMPLATES.find((c) => c.id === itemId);
  return match?.couponKey ?? null;
}

export function isCouponOnCooldown(
  lastDropAt: number | null | undefined,
  nowMs: number,
): boolean {
  if (typeof lastDropAt !== 'number' || !Number.isFinite(lastDropAt)) return false;
  const elapsed = nowMs - lastDropAt;
  return elapsed >= 0 && elapsed < COUPON_COOLDOWN_MS;
}

/**
 * Внутренний (скрытый от UI) эффективный шанс выпадения каждого личного купона:
 * - Додо Пицца: ×5 (0.15%) пока не выпадет 1 раз, затем 0.03%
 * - Мармеладки: 0.12% (а на 1-м Легендарном кейсе — 100% гарант)
 * - Массаж: ×5 (5%) пока не выпадет 1 раз, затем 1%
 */
export function getEffectiveCouponChance(
  key: PersonalCouponKey,
  state: Pick<GameState, 'dodoWonOnce' | 'massageWonOnce'>,
): number {
  if (key === 'dodo') {
    return state.dodoWonOnce ? PERSONAL_COUPON_BASE_CHANCES.dodo : PERSONAL_COUPON_BASE_CHANCES.dodo * 5;
  }
  if (key === 'massage') {
    return state.massageWonOnce
      ? PERSONAL_COUPON_BASE_CHANCES.massage
      : PERSONAL_COUPON_BASE_CHANCES.massage * 5;
  }
  return PERSONAL_COUPON_BASE_CHANCES.marmalade;
}

/**
 * Ролл Легендарного кейса с учётом 3 личных купонов, индивидуального КД 30 дней и скрытых механик.
 * Для Обычного кейса всегда вызывает стандартный `rollCaseLoot`.
 */
export function rollLegendaryCaseWithCoupons(
  caseDef: CaseDefinition,
  state: Pick<
    GameState,
    'couponLastDropAt' | 'firstLegendaryCouponDone' | 'dodoWonOnce' | 'massageWonOnce'
  >,
  nowMs: number = Date.now(),
  couponRand: number = Math.random(),
  rarityRand: number = Math.random(),
  itemRand: number = Math.random(),
): CaseLootEntry {
  if (caseDef.id !== 'legendary_case') {
    return rollCaseLoot(caseDef, rarityRand, itemRand);
  }

  // 1-й Легендарный кейс: 100% гарант «Мармеладки» (запускает КД 30 дней только на мармеладки)
  if (!state.firstLegendaryCouponDone) {
    const marmalade = COUPON_TEMPLATES.find((c) => c.couponKey === 'marmalade');
    if (marmalade) {
      return toCouponLoot(marmalade);
    }
  }

  const clampedCouponRand = Math.max(0, Math.min(0.9999999, Number.isFinite(couponRand) ? couponRand : 0.999));
  let threshold = 0;
  const order: PersonalCouponKey[] = ['dodo', 'marmalade', 'massage'];

  for (const key of order) {
    const lastDropAt = state.couponLastDropAt?.[key] ?? null;
    if (isCouponOnCooldown(lastDropAt, nowMs)) {
      continue;
    }
    const chance = getEffectiveCouponChance(key, state);
    threshold += chance;
    if (clampedCouponRand < threshold) {
      const tpl = COUPON_TEMPLATES.find((c) => c.couponKey === key);
      if (tpl) {
        return toCouponLoot(tpl);
      }
    }
  }

  return rollCaseLoot(caseDef, rarityRand, itemRand);
}

export type ArcadeGameId = 'neon_rider' | 'neon_arkanoid' | 'suika_food';

export function getArcadeEnergyCost(gameId: ArcadeGameId): number {
  switch (gameId) {
    case 'neon_rider':
      return NEON_RIDER_ENERGY_COST;
    case 'neon_arkanoid':
      return ARKANOID_ENERGY_COST;
    case 'suika_food':
      return SUIKA_ENERGY_COST;
  }
}

export function canStartMiniGame(
  energy: number,
  energyCost: number = MINIGAME_ENERGY_COST,
): boolean {
  const safeEnergy = Number(energy);
  const safeCost = Number(energyCost);
  return Number.isFinite(safeEnergy) && Number.isFinite(safeCost) && safeEnergy >= safeCost;
}

export function applyMiniGameStart(
  state: GameState,
  nowMs: number = Date.now(),
  energyCost: number = MINIGAME_ENERGY_COST,
): {ok: boolean; nextState: GameState} {
  const currentEnergy = Number(state.stats.energy);
  const safeCost = Number(energyCost);
  if (!canStartMiniGame(currentEnergy, safeCost)) {
    return {ok: false, nextState: state};
  }
  return {
    ok: true,
    nextState: {
      ...state,
      stats: {
        ...state.stats,
        energy: clampStat(currentEnergy - safeCost),
      },
      preferences: {
        ...state.preferences,
        isSleeping: false,
      },
      lastUpdatedAt: nowMs,
    },
  };
}

export interface ArcadeFinishResult {
  nextState: GameState;
  baseCoins: number;
  multiplier: number;
  coinsEarned: number;
  xpGain: number;
  isNewRecord: boolean;
  leveledUp: boolean;
}

/**
 * «НЕОН-РАЙДЕР 99»: сбалансированная базовая награда 12..55 Мурр-коинов (далее умножается на множитель уровня).
 */
export function calculateNeonRiderCoins(score: number, coinsCollected: number): number {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeCollected = Number.isFinite(coinsCollected) ? Math.max(0, Math.floor(coinsCollected)) : 0;
  if (safeScore < 80 && safeCollected === 0) return 10;
  const raw = 12 + Math.floor(safeScore / 75) + Math.floor(safeCollected * 1.1);
  return Math.max(12, Math.min(55, raw));
}

export function applyNeonRiderFinish(
  state: GameState,
  score: number,
  coinsCollected: number,
  nowMs: number = Date.now(),
): ArcadeFinishResult {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const baseCoins = calculateNeonRiderCoins(safeScore, coinsCollected);
  const multiplier = getIncomeMultiplier(state.progression.friendshipLevel);
  const coinsEarned = applyIncomeMultiplier(baseCoins, state.progression.friendshipLevel);
  const xpGain = Math.max(8, Math.min(26, Math.round(baseCoins * 0.45)));
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);
  const isNewRecord = safeScore > state.gameStats.bestNeonRiderScore;

  const nextState: GameState = {
    ...state,
    stats: {
      ...state.stats,
      mood: clampStat(state.stats.mood + 8),
    },
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsEarned,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsEarned,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpRes.friendshipLevel,
      xp: xpRes.xp,
    },
    gameStats: {
      ...state.gameStats,
      bestNeonRiderScore: Math.max(state.gameStats.bestNeonRiderScore, safeScore),
      playedNeonRider: true,
      bestScores: {
        ...state.gameStats.bestScores,
        neon_rider: Math.max(
          state.gameStats.bestScores?.neon_rider ?? state.gameStats.bestNeonRiderScore,
          safeScore,
        ),
      },
    },
    lastUpdatedAt: nowMs,
  };

  return {
    nextState,
    baseCoins,
    multiplier,
    coinsEarned,
    xpGain,
    isNewRecord,
    leveledUp: xpRes.leveledUp,
  };
}

/**
 * «НЕОН-АРКАНОИД 99»: сбалансированная награда 15..55 Мурр-коинов (плюс волновые/подобранные монеты в лимите).
 */
export function calculateArkanoidCoins(
  score: number,
  wavesCleared: number,
  bonusCoinsCollected: number,
): number {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeWaves = Number.isFinite(wavesCleared) ? Math.max(0, Math.floor(wavesCleared)) : 0;
  const safeBonus = Number.isFinite(bonusCoinsCollected)
    ? Math.max(0, Math.floor(bonusCoinsCollected))
    : 0;
  if (safeScore < 60 && safeBonus === 0 && safeWaves === 0) return 10;
  const raw = 12 + Math.floor(safeScore / 130) + safeWaves * 10 + safeBonus;
  return Math.max(15, Math.min(55, raw));
}

export function applyArkanoidFinish(
  state: GameState,
  score: number,
  blocksBroken: number,
  waveReached: number,
  bonusCoinsCollected: number,
  nowMs: number = Date.now(),
): ArcadeFinishResult {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeBlocks = Number.isFinite(blocksBroken) ? Math.max(0, Math.floor(blocksBroken)) : 0;
  const safeWave = Number.isFinite(waveReached) ? Math.max(1, Math.floor(waveReached)) : 1;
  const wavesCleared = Math.max(0, safeWave - 1);
  const baseCoins = calculateArkanoidCoins(safeScore, wavesCleared, bonusCoinsCollected);
  const multiplier = getIncomeMultiplier(state.progression.friendshipLevel);
  const coinsEarned = applyIncomeMultiplier(baseCoins, state.progression.friendshipLevel);
  const xpGain = Math.max(8, Math.min(28, Math.round(baseCoins * 0.48)));
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);
  const prevBest = state.gameStats.bestArkanoidScore ?? 0;
  const isNewRecord = safeScore > prevBest;
  const nextBest = Math.max(prevBest, safeScore);

  const nextState: GameState = {
    ...state,
    stats: {
      ...state.stats,
      mood: clampStat(state.stats.mood + 9),
    },
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsEarned,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsEarned,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpRes.friendshipLevel,
      xp: xpRes.xp,
    },
    gameStats: {
      ...state.gameStats,
      bestArkanoidScore: nextBest,
      arkanoidBlocksBroken: (state.gameStats.arkanoidBlocksBroken ?? 0) + safeBlocks,
      arkanoidBestWave: Math.max(state.gameStats.arkanoidBestWave ?? 0, safeWave),
      playedArkanoid: true,
      bestScores: {
        ...state.gameStats.bestScores,
        neon_arkanoid: nextBest,
      },
    },
    lastUpdatedAt: nowMs,
  };

  return {
    nextState,
    baseCoins,
    multiplier,
    coinsEarned,
    xpGain,
    isNewRecord,
    leveledUp: xpRes.leveledUp,
  };
}

/**
 * «СУИКА: ВКУСНЯШКИ 99»: сбалансированная награда ~15..55 Мурр-коинов (+15 бонус за мега-слияние пельмешек).
 */
export function calculateSuikaCoins(
  score: number,
  maxTier: number,
  pelmeniMerges: number = 0,
): number {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeTier = Number.isFinite(maxTier) ? Math.max(0, Math.min(9, Math.floor(maxTier))) : 0;
  const safePelmeni = Number.isFinite(pelmeniMerges) ? Math.max(0, Math.floor(pelmeniMerges)) : 0;
  if (safeScore < 40 && safePelmeni === 0) return 10;
  const tierBonus = safeTier >= 9 ? 18 : safeTier >= 8 ? 12 : safeTier >= 6 ? 6 : 0;
  const base = Math.max(15, Math.min(55, 13 + Math.floor(safeScore / 110) + tierBonus));
  if (safePelmeni > 0) {
    return Math.min(70, base + safePelmeni * 15);
  }
  return base;
}

export function applySuikaFinish(
  state: GameState,
  score: number,
  maxTier: number,
  pelmeniMerges: number = 0,
  nowMs: number = Date.now(),
): ArcadeFinishResult {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeTier = Number.isFinite(maxTier) ? Math.max(0, Math.min(9, Math.floor(maxTier))) : 0;
  const baseCoins = calculateSuikaCoins(safeScore, safeTier, pelmeniMerges);
  const multiplier = getIncomeMultiplier(state.progression.friendshipLevel);
  const coinsEarned = applyIncomeMultiplier(baseCoins, state.progression.friendshipLevel);
  const xpGain = Math.max(8, Math.min(30, Math.round(baseCoins * 0.5)));
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);
  const prevBest = state.gameStats.bestSuikaScore ?? 0;
  const isNewRecord = safeScore > prevBest;
  const nextBest = Math.max(prevBest, safeScore);

  const nextState: GameState = {
    ...state,
    stats: {
      ...state.stats,
      mood: clampStat(state.stats.mood + 10),
    },
    economy: {
      ...state.economy,
      coins: state.economy.coins + coinsEarned,
      totalEarnedCoins: state.economy.totalEarnedCoins + coinsEarned,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpRes.friendshipLevel,
      xp: xpRes.xp,
    },
    gameStats: {
      ...state.gameStats,
      bestSuikaScore: nextBest,
      suikaMaxTier: Math.max(state.gameStats.suikaMaxTier ?? -1, safeTier),
      playedSuika: true,
      bestScores: {
        ...state.gameStats.bestScores,
        suika_food: nextBest,
      },
    },
    lastUpdatedAt: nowMs,
  };

  return {
    nextState,
    baseCoins,
    multiplier,
    coinsEarned,
    xpGain,
    isNewRecord,
    leveledUp: xpRes.leveledUp,
  };
}

/**
 * Возвращает точные проценты выпадения по редкостям для конкретного кейса.
 */
export function getCaseRarityOdds(caseDef: CaseDefinition): Record<Rarity, number> {
  const result: Record<Rarity, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    mythic: 0,
    event_newyear: 0,
    event_valentine: 0,
    event_march8: 0,
  };
  let totalWeight = 0;
  for (const r of RARITY_ORDER) {
    const w = caseDef.rarityOdds[r] ?? 0;
    if (w > 0 && caseDef.loot.some((item) => item.rarity === r)) {
      totalWeight += w;
    }
  }
  if (totalWeight <= 0) return result;

  for (const r of RARITY_ORDER) {
    const w = caseDef.rarityOdds[r] ?? 0;
    if (w > 0 && caseDef.loot.some((item) => item.rarity === r)) {
      result[r] = Math.round(((w / totalWeight) * 100) * 10) / 10;
    }
  }
  return result;
}

export function rollCaseLoot(
  caseDef: CaseDefinition,
  rarityRand: number = Math.random(),
  itemRand: number = Math.random(),
): CaseLootEntry {
  const activeRarities = RARITY_ORDER.filter(
    (r) => (caseDef.rarityOdds[r] ?? 0) > 0 && caseDef.loot.some((item) => item.rarity === r),
  );
  const totalWeight = activeRarities.reduce((sum, r) => sum + (caseDef.rarityOdds[r] ?? 0), 0);

  const clampedRarityRand = Math.max(0, Math.min(0.999999, rarityRand)) * totalWeight;
  let acc = 0;
  let chosenRarity: Rarity = activeRarities[activeRarities.length - 1] ?? 'common';

  for (const r of activeRarities) {
    acc += caseDef.rarityOdds[r] ?? 0;
    if (clampedRarityRand < acc) {
      chosenRarity = r;
      break;
    }
  }

  const bucket = caseDef.loot.filter((item) => item.rarity === chosenRarity);
  const idx = Math.floor(Math.max(0, Math.min(0.999999, itemRand)) * bucket.length);
  return bucket[idx] ?? caseDef.loot[0];
}

export function buildRouletteStrip(
  caseDef: CaseDefinition,
  winningLoot: CaseLootEntry,
  length: number = ROULETTE_CARD_COUNT,
  winIndex: number = ROULETTE_WIN_INDEX,
): CaseLootEntry[] {
  const strip: CaseLootEntry[] = [];
  for (let i = 0; i < length; i++) {
    if (i === winIndex) {
      strip.push(winningLoot);
    } else {
      strip.push(rollCaseLoot(caseDef, Math.random(), Math.random()));
    }
  }
  return strip;
}

export interface BuyCaseResult {
  ok: boolean;
  reason?: 'not_enough_coins';
  nextState: GameState;
  totalPrice: number;
  qty: number;
  caseType: CaseTypeKey;
}

/**
 * Покупает кейс(ы) и кладёт их прямо на склад `caseInventory`, НЕ запуская рулетку.
 */
export function applyBuyCase(
  state: GameState,
  caseType: CaseTypeKey,
  qty: number = 1,
  nowMs: number = Date.now(),
): BuyCaseResult {
  const safeQty = Math.max(1, Math.floor(Number.isFinite(qty) ? qty : 1));
  const caseId = caseType === 'legendary' ? 'legendary_case' : 'common_case';
  const def = CASES.find((c) => c.id === caseId);
  const unitPrice = def?.price ?? (caseType === 'legendary' ? 600 : 180);
  const totalPrice = unitPrice * safeQty;

  if (state.economy.coins < totalPrice) {
    return {
      ok: false,
      reason: 'not_enough_coins',
      nextState: state,
      totalPrice,
      qty: safeQty,
      caseType,
    };
  }

  const nextInventory = {
    common: (state.caseInventory?.common ?? 0) + (caseType === 'common' ? safeQty : 0),
    legendary: (state.caseInventory?.legendary ?? 0) + (caseType === 'legendary' ? safeQty : 0),
  };

  const withCoins: GameState = {
    ...state,
    economy: {
      ...state.economy,
      coins: Math.max(0, state.economy.coins - totalPrice),
    },
    lastUpdatedAt: nowMs,
  };

  return {
    ok: true,
    nextState: syncCaseInventory(withCoins, nextInventory),
    totalPrice,
    qty: safeQty,
    caseType,
  };
}

/**
 * Списывает 1 кейс со склада `caseInventory` перед запуском рулетки.
 */
export function applyConsumeCaseFromInventory(
  state: GameState,
  caseType: CaseTypeKey,
  nowMs: number = Date.now(),
): {ok: boolean; nextState: GameState} {
  const currentCount =
    caseType === 'legendary'
      ? Math.max(0, state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0)
      : Math.max(0, state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0);

  if (currentCount <= 0) {
    return {ok: false, nextState: state};
  }

  const nextInventory = {
    common:
      caseType === 'common'
        ? currentCount - 1
        : Math.max(0, state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0),
    legendary:
      caseType === 'legendary'
        ? currentCount - 1
        : Math.max(
            0,
            state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0,
          ),
  };

  return {
    ok: true,
    nextState: syncCaseInventory({...state, lastUpdatedAt: nowMs}, nextInventory),
  };
}

export interface CaseOpenOutcome {
  ok: boolean;
  reason?: 'not_enough_coins';
  nextState: GameState;
  wonLoot?: CaseLootEntry;
  usedFreeToken: boolean;
  isDuplicate: boolean;
  baseRefundCoins: number;
  refundCoins: number;
  baseBonusCoins: number;
  bonusCoinsAwarded: number;
  multiplier: number;
  leveledUp: boolean;
  createdCoupon?: OwnedCoupon;
}

export interface ApplyCaseOpenOptions {
  /** true, если кейс уже списан со склада через consumeCaseFromInventory перед запуском рулетки */
  preConsumedFromInventory?: boolean;
}

/**
 * Применяет открытие кейса (со склада `caseInventory` либо напрямую за монеты в легаси-вызовах).
 * Возврат за дубликат шмота/декора — фиксированные 35% от стоимости кейса (без множителя уровня).
 */
export function applyCaseOpen(
  state: GameState,
  caseDef: CaseDefinition,
  wonLoot: CaseLootEntry,
  nowMs: number = Date.now(),
  options: ApplyCaseOpenOptions = {},
): CaseOpenOutcome {
  const safePrice = Math.max(0, Math.floor(caseDef.price));
  const multiplier = 1;
  const preConsumed = Boolean(options.preConsumedFromInventory);
  const stockCount = getFreeCaseCount(state, caseDef.id);
  const usedFreeToken = preConsumed || stockCount > 0;

  if (!usedFreeToken && state.economy.coins < safePrice) {
    return {
      ok: false,
      reason: 'not_enough_coins',
      nextState: state,
      usedFreeToken: false,
      isDuplicate: false,
      baseRefundCoins: 0,
      refundCoins: 0,
      baseBonusCoins: 0,
      bonusCoinsAwarded: 0,
      multiplier,
      leveledUp: false,
    };
  }

  let nextCoins = usedFreeToken ? state.economy.coins : Math.max(0, state.economy.coins - safePrice);
  let nextTotalEarned = state.economy.totalEarnedCoins;
  let nextOwnedItems = state.ownedItems;
  let nextCoupons = state.coupons;
  let nextHunger = state.stats.hunger;
  let nextMood = state.stats.mood;

  let isDuplicate = false;
  let baseRefundCoins = 0;
  let refundCoins = 0;
  let baseBonusCoins = 0;
  let bonusCoinsAwarded = 0;
  let createdCoupon: OwnedCoupon | undefined;

  if (wonLoot.kind === 'wardrobe' || wonLoot.kind === 'decor') {
    if (state.ownedItems.includes(wonLoot.id)) {
      isDuplicate = true;
      baseRefundCoins = Math.round(caseDef.price * DUPLICATE_REFUND_RATIO);
      refundCoins = baseRefundCoins;
      nextCoins += refundCoins;
      nextTotalEarned += refundCoins;
    } else {
      nextOwnedItems = [...state.ownedItems, wonLoot.id];
      nextMood = clampStat(nextMood + (wonLoot.rarity === 'mythic' ? 20 : 6));
    }
  } else if (wonLoot.kind === 'food_pack') {
    baseBonusCoins = wonLoot.bonusCoins ?? 95;
    bonusCoinsAwarded = baseBonusCoins;
    nextCoins += bonusCoinsAwarded;
    nextTotalEarned += bonusCoinsAwarded;
    nextHunger = clampStat(nextHunger + (wonLoot.hungerBonus ?? 15));
    nextMood = clampStat(nextMood + (wonLoot.moodBonus ?? 15));
  } else if (wonLoot.kind === 'coupon') {
    createdCoupon = {
      id: `cpn_${nowMs}_${Math.floor(Math.random() * 10000)}`,
      itemId: wonLoot.id,
      title: wonLoot.name,
      description: wonLoot.description,
      rarity: wonLoot.rarity,
      wonAt: new Date(nowMs).toISOString(),
      used: false,
    };
    nextCoupons = [createdCoupon, ...state.coupons];
    nextMood = clampStat(nextMood + (wonLoot.rarity === 'mythic' ? 25 : 10));
  }

  const typeKey = caseIdToType(caseDef.id);
  const currentCommon = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const currentLegendary =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;
  const shouldDecrementNow = !preConsumed && stockCount > 0;
  const nextInventory = {
    common: shouldDecrementNow && typeKey === 'common' ? Math.max(0, currentCommon - 1) : currentCommon,
    legendary:
      shouldDecrementNow && typeKey === 'legendary'
        ? Math.max(0, currentLegendary - 1)
        : currentLegendary,
  };

  const xpGain = wonLoot.rarity === 'mythic' ? 40 : wonLoot.rarity === 'legendary' ? 22 : 12;
  const xpRes = applyXpGain(state.progression.friendshipLevel, state.progression.xp, xpGain);

  const prevCouponDrops = state.couponLastDropAt ?? {
    dodo: null,
    marmalade: null,
    massage: null,
  };
  const wonCouponKey = wonLoot.kind === 'coupon' ? getCouponKeyFromId(wonLoot.id) : null;
  const nextCouponLastDropAt = wonCouponKey
    ? {
        ...prevCouponDrops,
        [wonCouponKey]: nowMs,
      }
    : prevCouponDrops;
  const nextFirstLegendaryCouponDone =
    state.firstLegendaryCouponDone || caseDef.id === 'legendary_case';
  const nextDodoWonOnce = state.dodoWonOnce || wonCouponKey === 'dodo';
  const nextMassageWonOnce = state.massageWonOnce || wonCouponKey === 'massage';

  const rawNextState: GameState = {
    ...state,
    stats: {
      ...state.stats,
      hunger: nextHunger,
      mood: nextMood,
    },
    economy: {
      ...state.economy,
      coins: nextCoins,
      totalEarnedCoins: nextTotalEarned,
    },
    progression: {
      ...state.progression,
      friendshipLevel: xpRes.friendshipLevel,
      xp: xpRes.xp,
    },
    ownedItems: nextOwnedItems,
    coupons: nextCoupons,
    couponLastDropAt: nextCouponLastDropAt,
    firstLegendaryCouponDone: nextFirstLegendaryCouponDone,
    dodoWonOnce: nextDodoWonOnce,
    massageWonOnce: nextMassageWonOnce,
    gameStats: {
      ...state.gameStats,
      totalCasesOpened: state.gameStats.totalCasesOpened + 1,
    },
    achievementFlags: {
      ...state.achievementFlags,
      hasWonLegendary:
        state.achievementFlags.hasWonLegendary ||
        wonLoot.rarity === 'legendary' ||
        wonLoot.rarity === 'mythic',
      hasRevealedMythic:
        state.achievementFlags.hasRevealedMythic || wonLoot.rarity === 'mythic',
    },
    lastUpdatedAt: nowMs,
  };

  const nextState = syncCaseInventory(rawNextState, nextInventory);

  return {
    ok: true,
    nextState,
    wonLoot,
    usedFreeToken,
    isDuplicate,
    baseRefundCoins,
    refundCoins,
    baseBonusCoins,
    bonusCoinsAwarded,
    multiplier,
    leveledUp: xpRes.leveledUp,
    createdCoupon,
  };
}

export function applyToggleEquip(
  state: GameState,
  itemId: string,
  slot: WardrobeSlot,
  nowMs: number = Date.now(),
): {ok: boolean; equippedNow: boolean; nextState: GameState} {
  if (!state.ownedItems.includes(itemId)) {
    return {ok: false, equippedNow: false, nextState: state};
  }

  const currentlyEquipped = state.equipped[slot] === itemId;
  const nextEquipped = {...state.equipped};

  if (currentlyEquipped) {
    delete nextEquipped[slot];
  } else {
    nextEquipped[slot] = itemId;
  }

  return {
    ok: true,
    equippedNow: !currentlyEquipped,
    nextState: {
      ...state,
      equipped: nextEquipped,
      lastUpdatedAt: nowMs,
    },
  };
}

export function applyActivateCoupon(
  state: GameState,
  couponId: string,
  nowIso: string = new Date().toISOString(),
  nowMs: number = Date.now(),
): {ok: boolean; activatedCoupon?: OwnedCoupon; nextState: GameState} {
  const target = state.coupons.find((c) => c.id === couponId);
  if (!target || target.used) {
    return {ok: false, nextState: state};
  }

  const updatedCoupon: OwnedCoupon = {
    ...target,
    used: true,
    usedAt: nowIso,
  };

  const nextCoupons = state.coupons.map((c) => (c.id === couponId ? updatedCoupon : c));

  return {
    ok: true,
    activatedCoupon: updatedCoupon,
    nextState: {
      ...state,
      coupons: nextCoupons,
      lastUpdatedAt: nowMs,
    },
  };
}
