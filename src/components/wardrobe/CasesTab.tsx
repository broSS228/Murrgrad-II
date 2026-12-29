import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Gift, Shirt, ShoppingBag, Sparkles, Ticket, Zap} from 'lucide-react';
import {
  CASES,
  COUPON_TEMPLATES,
  RARITY_META,
  type CaseDefinition,
  type CaseLootEntry,
  type Rarity,
} from '../../data/stage2Content';
import {caseIdToType} from '../../game/gameLogic';
import {
  buildRouletteStrip,
  getCaseRarityOdds,
  ROULETTE_CARD_COUNT,
  ROULETTE_WIN_INDEX,
  type CaseOpenOutcome,
} from '../../game/stage2Logic';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {AssetImage} from '../AssetImage';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {
  ExtractedAccessoryThumb,
  MythicClassifiedPreview,
  MythicItemThumbnail,
} from '../MythicVisuals';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface CasesTabProps {
  onGoToWardrobe: () => void;
  onGoToCoupons: () => void;
  onFullscreenOverlayChange?: (active: boolean) => void;
  isShaking?: boolean;
}

const CARD_WIDTH = 92;
const CARD_GAP = 8;
const CARD_PITCH = CARD_WIDTH + CARD_GAP; // 100px
const NORMAL_SPIN_DURATION_MS = 4500;
const TURBO_SPIN_DURATION_MS = 1800;

interface ActiveSpin {
  caseDef: CaseDefinition;
  wonLoot: CaseLootEntry;
  outcome: CaseOpenOutcome;
  strip: CaseLootEntry[];
  jitterPx: number;
  durationMs: number;
}

const CONFETTI_COLORS = ['#a855f7', '#ec4899', '#f59e0b', '#38bdf8', '#fde047', '#fb7185'];

const RARITY_SLOT_CLASS: Record<Rarity, string> = {
  common: 'ps1-rarity-common',
  uncommon: 'ps1-rarity-uncommon',
  rare: 'ps1-rarity-rare',
  epic: 'ps1-rarity-epic',
  legendary: 'ps1-rarity-legendary',
  mythic: 'ps1-rarity-mythic',
  event_newyear: 'ps1-rarity-event-newyear',
  event_valentine: 'ps1-rarity-event-valentine',
  event_march8: 'ps1-rarity-event-march8',
};

const RARITY_TEXT_CLASS: Record<Rarity, string> = {
  common: 'text-[#c4b5fd]',
  uncommon: 'text-[#6ee7b7]',
  rare: 'text-[#7dd3fc]',
  epic: 'text-[#e879f9]',
  legendary: 'text-[#fde047]',
  mythic: 'text-[#fb7185]',
  event_newyear: 'text-[#fde68a]',
  event_valentine: 'text-[#ff9ad5]',
  event_march8: 'text-[#66f2ce]',
};

const CASE_ODDS_DISPLAY: Array<{rarity: Rarity; shortLabel: string}> = [
  {rarity: 'common', shortLabel: 'Обыч.'},
  {rarity: 'rare', shortLabel: 'Редк.'},
  {rarity: 'epic', shortLabel: 'Эпик'},
  {rarity: 'legendary', shortLabel: 'Лег.'},
  {rarity: 'mythic', shortLabel: 'Мифик'},
];

export const CasesTab: React.FC<CasesTabProps> = ({
  onGoToWardrobe,
  onGoToCoupons,
  onFullscreenOverlayChange,
  isShaking = false,
}) => {
  const {
    state,
    buyCase,
    openCaseFromInventoryAtomic,
    announceCaseOutcome,
    toggleEquipItem,
    triggerHapticFeedback,
  } = useGameStore();

  const [activeSpin, setActiveSpin] = useState<ActiveSpin | null>(null);
  const [spinStarted, setSpinStarted] = useState<boolean>(false);
  const [targetTranslateX, setTargetTranslateX] = useState<number>(0);
  const [winOutcome, setWinOutcome] = useState<{
    caseDef: CaseDefinition;
    outcome: CaseOpenOutcome;
  } | null>(null);
  const [coinHintPrice, setCoinHintPrice] = useState<number | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const coinHintTimerRef = useRef<number | null>(null);
  const tickRafRef = useRef<number | null>(null);
  const isSpinningRef = useRef<boolean>(false);
  const winOutcomeRef = useRef(winOutcome);
  winOutcomeRef.current = winOutcome;
  const lastBuyAtRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(state.preferences.soundEnabled);
  soundEnabledRef.current = state.preferences.soundEnabled;
  const announceOutcomeRef = useRef(announceCaseOutcome);
  announceOutcomeRef.current = announceCaseOutcome;
  const hapticRef = useRef(triggerHapticFeedback);
  hapticRef.current = triggerHapticFeedback;

  const sfx = state.preferences.soundEnabled;
  const turboCases = state.preferences.turboCases;

  const cleanupSpinTimers = useCallback(() => {
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (tickRafRef.current !== null) {
      window.cancelAnimationFrame(tickRafRef.current);
      tickRafRef.current = null;
    }
    isSpinningRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      cleanupSpinTimers();
      if (coinHintTimerRef.current !== null) {
        window.clearTimeout(coinHintTimerRef.current);
        coinHintTimerRef.current = null;
      }
    };
  }, [cleanupSpinTimers]);

  useEffect(() => {
    onFullscreenOverlayChange?.(Boolean(activeSpin || winOutcome));
    return () => onFullscreenOverlayChange?.(false);
  }, [activeSpin, onFullscreenOverlayChange, winOutcome]);

  const handleBuyCase = useCallback(
    (caseDef: CaseDefinition) => {
      if (isSpinningRef.current || winOutcomeRef.current !== null) return;
      const nowMs = Date.now();
      if (nowMs - lastBuyAtRef.current < 240) return;
      lastBuyAtRef.current = nowMs;

      const caseType = caseIdToType(caseDef.id);
      const res = buyCase(caseType, 1);
      if (!res.ok) {
        soundEngine.playUiBack(soundEnabledRef.current);
        setCoinHintPrice(caseDef.price);
        if (coinHintTimerRef.current !== null) {
          window.clearTimeout(coinHintTimerRef.current);
        }
        coinHintTimerRef.current = window.setTimeout(() => {
          setCoinHintPrice(null);
          coinHintTimerRef.current = null;
        }, 3000);
        return;
      }
      setCoinHintPrice(null);
      soundEngine.playCoin(soundEnabledRef.current);
      triggerHapticFeedback('light');
    },
    [buyCase, triggerHapticFeedback],
  );

  const startCaseRollFromInventory = useCallback(
    (caseDef: CaseDefinition, options?: {allowFromWinModal?: boolean}) => {
      if (isSpinningRef.current) return;
      if (!options?.allowFromWinModal && winOutcomeRef.current !== null) return;
      isSpinningRef.current = true;

      const atomicResult = openCaseFromInventoryAtomic(caseDef);
      if (!atomicResult.ok) {
        isSpinningRef.current = false;
        soundEngine.playUiBack(soundEnabledRef.current);
        return;
      }

      const {wonLoot, outcome} = atomicResult;
      soundEngine.playUiConfirm(soundEnabledRef.current);
      cleanupSpinTimers();
      isSpinningRef.current = true;
      winOutcomeRef.current = null;
      setCoinHintPrice(null);
      setWinOutcome(null);
      setSpinStarted(false);

      const strip = buildRouletteStrip(caseDef, wonLoot, ROULETTE_CARD_COUNT, ROULETTE_WIN_INDEX);
      const jitterPx = Math.round((Math.random() - 0.5) * 40);
      const durationMs = turboCases ? TURBO_SPIN_DURATION_MS : NORMAL_SPIN_DURATION_MS;

      setActiveSpin({caseDef, wonLoot, outcome, strip, jitterPx, durationMs});
    },
    [cleanupSpinTimers, openCaseFromInventoryAtomic, turboCases],
  );

  // Trigger CSS transition & rAF tick audio synced with real strip position
  useEffect(() => {
    if (!activeSpin) return;

    const spinDurationMs = activeSpin.durationMs;
    let outerRaf = 0;
    let innerRaf = 0;

    outerRaf = window.requestAnimationFrame(() => {
      const vpWidth = viewportRef.current?.clientWidth ?? 330;
      const winCardEl = stripRef.current?.children[ROULETTE_WIN_INDEX] as HTMLElement | undefined;
      const measuredCardWidth = winCardEl?.offsetWidth || CARD_WIDTH;
      const measuredCardLeft =
        typeof winCardEl?.offsetLeft === 'number' && winCardEl.offsetLeft > 0
          ? winCardEl.offsetLeft
          : ROULETTE_WIN_INDEX * CARD_PITCH;
      const maxSafeJitter = Math.floor(measuredCardWidth * 0.24);
      const clampedJitter = Math.max(-maxSafeJitter, Math.min(maxSafeJitter, activeSpin.jitterPx));
      const winCenterX = measuredCardLeft + measuredCardWidth / 2 + clampedJitter;
      const offset = Math.max(0, Math.round(winCenterX - vpWidth / 2));
      setTargetTranslateX(offset);

      innerRaf = window.requestAnimationFrame(() => {
        setSpinStarted(true);

        let lastCrossedIndex = -1;
        const spinStartMs = performance.now();

        const monitorTicks = () => {
          const stripEl = stripRef.current;
          const vpEl = viewportRef.current;
          if (!stripEl || !vpEl) return;

          const style = window.getComputedStyle(stripEl);
          const matrix = new DOMMatrixReadOnly(
            style.transform === 'none' ? undefined : style.transform,
          );
          const currentOffset = -matrix.m41;
          const centerPos = currentOffset + vpEl.clientWidth / 2;
          const cardIdx = Math.floor(centerPos / CARD_PITCH);

          if (cardIdx !== lastCrossedIndex && cardIdx >= 0 && cardIdx < ROULETTE_CARD_COUNT) {
            lastCrossedIndex = cardIdx;
            const progress = Math.min(1, (performance.now() - spinStartMs) / spinDurationMs);
            const pitch = 1.2 - progress * 0.35;
            soundEngine.playTick(soundEnabledRef.current, pitch);
          }

          if (performance.now() - spinStartMs < spinDurationMs + 80) {
            tickRafRef.current = window.requestAnimationFrame(monitorTicks);
          }
        };

        tickRafRef.current = window.requestAnimationFrame(monitorTicks);

        finishTimerRef.current = window.setTimeout(() => {
          finishTimerRef.current = null;
          if (tickRafRef.current !== null) {
            window.cancelAnimationFrame(tickRafRef.current);
            tickRafRef.current = null;
          }
          isSpinningRef.current = false;
          const outcome = activeSpin.outcome;
          announceOutcomeRef.current(outcome);
          soundEngine.playWinFanfare(soundEnabledRef.current, activeSpin.wonLoot.rarity);
          if (
            activeSpin.wonLoot.rarity === 'mythic' ||
            activeSpin.wonLoot.rarity === 'legendary' ||
            activeSpin.wonLoot.rarity === 'epic'
          ) {
            hapticRef.current('heavy');
          } else if (activeSpin.wonLoot.rarity === 'rare') {
            hapticRef.current('medium');
          }
          setActiveSpin(null);
          setSpinStarted(false);
          if (outcome.ok) {
            setWinOutcome({caseDef: activeSpin.caseDef, outcome});
          }
        }, spinDurationMs + 140);
      });
    });

    return () => {
      window.cancelAnimationFrame(outerRaf);
      window.cancelAnimationFrame(innerRaf);
      cleanupSpinTimers();
    };
  }, [activeSpin, cleanupSpinTimers]);

  const confettiPieces = useMemo(
    () =>
      Array.from({length: 26}).map((_, idx) => ({
        id: idx,
        left: `${5 + ((idx * 17) % 90)}%`,
        delay: `${(idx % 6) * 0.1}s`,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        size: idx % 2 === 0 ? 'h-2.5 w-2' : 'h-2 w-2',
      })),
    [],
  );

  const handleEquipWonItem = () => {
    const loot = winOutcome?.outcome.wonLoot;
    if (!loot || loot.kind !== 'wardrobe' || !loot.slot) return;
    soundEngine.playUiConfirm(sfx);
    if (state.equipped[loot.slot] !== loot.id) {
      toggleEquipItem(loot.id, loot.slot);
    }
    setWinOutcome(null);
    onGoToWardrobe();
  };

  const commonStock = state.caseInventory?.common ?? state.economy.freeCases?.common_case ?? 0;
  const legendaryStock =
    state.caseInventory?.legendary ?? state.economy.freeCases?.legendary_case ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Склад кейсов сверху */}
      <div
        data-testid="case-inventory-bar"
        className="ps1-lcd mb-2 flex shrink-0 items-center justify-center gap-2 border-[#c084fc]/50 px-2.5 py-2 font-pixel-body text-[11.5px] font-bold text-[#f5eeff] tabular-nums"
      >
        <span className="text-[#c084fc] uppercase">СКЛАД:</span>
        <span className="text-[#e9ddff]">
          📦 Обычных: <span className="text-[#86efac]">{commonStock}</span>
        </span>
        <span className="text-[#a855f7]">•</span>
        <span className="text-[#e9ddff]">
          👑 Легендарных: <span className="text-[#fde047]">{legendaryStock}</span>
        </span>
      </div>

      {coinHintPrice !== null && (
        <div
          role="status"
          className="ps1-lcd mb-2.5 shrink-0 border-[#fb7185] px-3 py-2 text-center font-pixel-body text-xs font-bold text-[#fda4af]"
        >
          Нужно {coinHintPrice} <MurrCoinIcon className="h-3.5 w-3.5" /> — загляни в «PS1 Arcade»
          или погладь котёнка 💜
        </div>
      )}

      {/* Два кейса: «Обычный кейс» (180) и «Легендарный кейс» (600) с точными шансами выпадения */}
      <div className="soft-scroll flex-1 space-y-3 overflow-y-auto px-0.5 pt-0.5 pb-28">
        {CASES.map((caseDef) => {
          const isLegendaryCase = caseDef.id === 'legendary_case';
          const stockCount = isLegendaryCase ? legendaryStock : commonStock;
          const canAffordBuy = state.economy.coins >= caseDef.price;
          const hasStock = stockCount > 0;
          const odds = getCaseRarityOdds(caseDef);
          const visibleOdds = CASE_ODDS_DISPLAY.filter(({rarity}) => odds[rarity] > 0);

          return (
            <div
              key={caseDef.id}
              data-testid={`case-card-${caseDef.id}`}
              className={`ps1-slot relative overflow-hidden p-3 ${
                isLegendaryCase ? 'ps1-rarity-legendary' : 'ps1-rarity-epic'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`ps1-module flex h-14 w-14 shrink-0 items-center justify-center bg-gradient-to-br text-3xl ${caseDef.accentGradient}`}
                >
                  <Ps1Screws inset="tight" />
                  <span aria-hidden="true">{caseDef.emoji}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-pixel-body text-[15px] leading-tight font-bold text-white">
                      {caseDef.name}
                    </h3>
                    <span
                      data-testid={`case-stock-badge-${caseDef.id}`}
                      className={`ps1-lcd inline-flex shrink-0 items-center gap-1 px-2 py-1 font-pixel text-[8px] leading-none tabular-nums ${
                        hasStock
                          ? 'border-[#34d399] text-[#86efac]'
                          : 'border-white/20 text-[#cbb8eb]'
                      }`}
                    >
                      В ЗАПАСЕ: {stockCount}
                    </span>
                  </div>
                  <p className="mt-1 font-pixel-body text-[12px] leading-snug font-medium text-[#cbb8eb]">
                    {caseDef.subtitle}
                  </p>
                </div>
              </div>

              {/* Точные шансы выпадения редкостей — в одну чёткую строку без переносов */}
              <div
                data-testid={`case-odds-${caseDef.id}`}
                className="ps1-lcd mt-2.5 flex items-center justify-between gap-1 border-[#a855f7]/35 px-2 py-1.5 font-pixel-body text-[9.5px] leading-none font-bold whitespace-nowrap tabular-nums"
              >
                {visibleOdds.map(({rarity, shortLabel}) => (
                  <span key={rarity} className={RARITY_TEXT_CLASS[rarity]}>
                    {shortLabel} {odds[rarity]}%
                  </span>
                ))}
              </div>

              {/* Базовые шансы 3 личных купонов в Легендарном кейсе */}
              {isLegendaryCase && (
                <div
                  data-testid="legendary-coupon-odds-bar"
                  className="ps1-lcd mt-1.5 flex items-center justify-between gap-1 border-[#fbbf24]/35 px-2 py-1 font-pixel-body text-[9px] leading-none font-bold whitespace-nowrap text-[#fde68a] tabular-nums"
                >
                  {COUPON_TEMPLATES.map((tpl) => (
                    <span key={tpl.id}>
                      {tpl.emoji} {tpl.title} {tpl.baseChancePercent}%
                    </span>
                  ))}
                </div>
              )}

              {/* Раздельные кнопки: КУПИТЬ (+1) на склад и ОТКРЫТЬ со склада */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid={`buy-case-btn-${caseDef.id}`}
                  disabled={Boolean(activeSpin)}
                  onClick={() => handleBuyCase(caseDef)}
                  aria-label={`Купить 1 ${caseDef.name} за ${caseDef.price} Мурр-коинов`}
                  className={`ps1-btn flex min-h-[46px] flex-col items-center justify-center gap-0.5 px-2 py-1 font-pixel-body uppercase disabled:pointer-events-none ${
                    !canAffordBuy ? 'opacity-65' : ''
                  }`}
                >
                  <span className="inline-flex items-center gap-1 text-[11px] leading-none font-bold text-[#f5eeff]">
                    <ShoppingBag className="h-3 w-3 shrink-0 text-[#fde047]" />
                    <span>КУПИТЬ (+1)</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-pixel text-[9px] leading-none text-[#fde047] tabular-nums">
                    <span>{caseDef.price}</span>
                    <MurrCoinIcon className="h-3 w-3 shrink-0" />
                  </span>
                </button>

                <button
                  type="button"
                  data-testid={`open-case-btn-${caseDef.id}`}
                  disabled={Boolean(activeSpin) || !hasStock}
                  onClick={() => startCaseRollFromInventory(caseDef)}
                  aria-label={
                    hasStock
                      ? `Открыть ${caseDef.name} из запаса (осталось ${stockCount})`
                      : `${caseDef.name} нет в запасе`
                  }
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 px-2 font-pixel-body text-[12px] font-bold uppercase disabled:pointer-events-none ${
                    hasStock
                      ? 'ps1-btn-primary text-white'
                      : 'ps1-btn text-[#9d88bd] opacity-60'
                  }`}
                >
                  <Ps1Screws inset="tight" />
                  <Gift className="h-4 w-4 shrink-0" />
                  <span>{hasStock ? `ОТКРЫТЬ (${stockCount})` : 'НЕТ В ЗАПАСЕ'}</span>
                </button>
              </div>
            </div>
          );
        })}

        {/* Статус-панель кейсов */}
        <div className="ps1-lcd flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3 py-2.5 text-center font-pixel-body text-[12px] font-semibold text-[#cbb8eb]">
          <span>
            Открыто:{' '}
            <span className="font-pixel text-[10px] text-white tabular-nums">
              {state.gameStats.totalCasesOpened}
            </span>
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1 font-bold whitespace-nowrap text-[#fde047]">
            Дубликат: возврат 35% <MurrCoinIcon className="h-3.5 w-3.5" />
          </span>
          {turboCases && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5 font-bold text-[#f0abfc]">
                <Zap className="h-3 w-3" />
                ТУРБО 2.5x
              </span>
            </>
          )}
        </div>
      </div>

      {/* CS-Style Roulette Spin Overlay inside recessed PS1 LCD hardware window */}
      {activeSpin && (
        <div
          data-testid="case-roulette-overlay"
          className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090412]/94 px-3 pt-[max(env(safe-area-inset-top),28px)] pb-[max(20px,var(--safe-bottom))] min-[500px]:pt-[42px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Открытие кейса ${activeSpin.caseDef.name}`}
        >
          <div className={`ps1-window w-full p-3 ${isShaking ? 'ps1-dualshock-shake' : ''}`}>
            <Ps1Screws inset="normal" />
            <div className="ps1-titlebar mb-3 px-3 py-2 text-center">
              <div className="font-pixel-body text-[11.5px] font-bold text-[#f0abfc] uppercase">
                {turboCases ? 'ТУРБО-РУЛЕТКА 2.5x...' : 'КРУТИМ РУЛЕТКУ...'}
              </div>
              <h3 className="mt-1 font-pixel-body text-[16px] font-bold text-white">
                {activeSpin.caseDef.emoji} {activeSpin.caseDef.name}
              </h3>
            </div>

            {/* Утопленное тёмное LCD-окно рулетки с чётким пиксельным указателем */}
            <div ref={viewportRef} className="ps1-lcd relative w-full overflow-hidden py-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[3px] -translate-x-1/2 bg-[#f0abfc] shadow-[0_0_12px_#e879f9]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/2 z-20 h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[9px] border-x-transparent border-t-[#fde047]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/2 z-20 h-0 w-0 -translate-x-1/2 border-x-[7px] border-b-[9px] border-x-transparent border-b-[#fde047]"
              />

              {/* Side Vignette Fade */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-9 bg-gradient-to-r from-[#0a0612] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-9 bg-gradient-to-l from-[#0a0612] to-transparent"
              />

              {/* Sliding Card Strip — МИФИКИ всегда маскируются как секретные «???» до раскрытия! */}
              <div
                ref={stripRef}
                data-testid="roulette-strip"
                data-win-index={ROULETTE_WIN_INDEX}
                className="flex items-center will-change-transform"
                style={{
                  gap: `${CARD_GAP}px`,
                  transform: spinStarted ? `translateX(-${targetTranslateX}px)` : 'translateX(0px)',
                  transition: spinStarted
                    ? `transform ${activeSpin.durationMs}ms cubic-bezier(0.12, 0.88, 0.18, 1)`
                    : 'none',
                }}
              >
                {activeSpin.strip.map((card, idx) => {
                  const meta = RARITY_META[card.rarity];
                  const isMythicCard = card.rarity === 'mythic';

                  if (isMythicCard) {
                    return (
                      <div
                        key={`mythic_mask_${idx}`}
                        data-card-index={idx}
                        data-mythic-masked="true"
                        style={{width: `${CARD_WIDTH}px`}}
                        className="ps1-slot ps1-rarity-mythic flex h-[112px] shrink-0 flex-col items-center justify-between p-1.5 text-center"
                      >
                        <div className="h-1.5 w-12 bg-gradient-to-r from-[#fb7185] via-[#fde047] to-[#e879f9]" />
                        <div className="h-14 w-full overflow-hidden rounded-[2px]">
                          <MythicClassifiedPreview compact />
                        </div>
                        <div className="w-full font-pixel text-[9px] leading-tight text-[#fde047]">
                          ???
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={`${card.id}_${idx}`}
                      data-card-index={idx}
                      style={{width: `${CARD_WIDTH}px`}}
                      className={`ps1-slot flex h-[112px] shrink-0 flex-col items-center justify-between p-2 text-center ${RARITY_SLOT_CLASS[card.rarity]}`}
                    >
                      <div className="h-1.5 w-10" style={{backgroundColor: meta.color}} />
                      <div className="flex h-11 w-11 items-center justify-center overflow-hidden text-3xl">
                        {card.assetPath &&
                        (card.previewMode === 'head' || card.previewMode === 'ears') ? (
                          <ExtractedAccessoryThumb
                            src={card.assetPath}
                            mode={card.previewMode}
                            alt={card.name}
                            className="h-10 w-10 object-contain"
                          />
                        ) : card.assetPath ? (
                          <AssetImage
                            src={card.assetPath}
                            alt={card.name}
                            className={
                              card.isTorsoPreview
                                ? 'h-full w-full origin-[50%_74%] scale-[2.25] object-contain [image-rendering:pixelated]'
                                : 'h-10 w-10 object-contain [image-rendering:pixelated]'
                            }
                            fallback={<span aria-hidden="true">{card.emoji}</span>}
                          />
                        ) : (
                          <span aria-hidden="true">{card.emoji}</span>
                        )}
                      </div>
                      <div className="line-clamp-2 w-full font-pixel-body text-[10.5px] leading-tight font-bold text-[#faf5ff]">
                        {card.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-3 text-center font-pixel-body text-xs font-bold text-[#d8c4f4]">
              Держим лапки на удачу... ✨
            </p>
          </div>
        </div>
      )}

      {/* Win Result Celebration Modal — гарантированная кнопка [✕] + клик по фону */}
      {winOutcome && winOutcome.outcome.wonLoot && (
        <div
          data-testid="case-win-modal"
          className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#090412]/88 px-3.5 pt-[max(16px,var(--safe-top))] pb-[max(20px,var(--safe-bottom))] min-[500px]:pt-11"
          role="dialog"
          aria-modal="true"
          aria-label="Выигрыш из кейса"
          onClick={() => {
            soundEngine.playUiBack(sfx);
            setWinOutcome(null);
          }}
        >
          {(winOutcome.outcome.wonLoot.rarity === 'epic' ||
            winOutcome.outcome.wonLoot.rarity === 'legendary' ||
            winOutcome.outcome.wonLoot.rarity === 'mythic') && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {confettiPieces.map((p) => (
                <span
                  key={p.id}
                  style={{
                    left: p.left,
                    top: '-10px',
                    backgroundColor: p.color,
                    animationDelay: p.delay,
                  }}
                  className={`animate-confetti absolute ${p.size}`}
                />
              ))}
            </div>
          )}

          {(() => {
            const loot = winOutcome.outcome.wonLoot!;
            const meta = RARITY_META[loot.rarity];
            const isMythic = loot.rarity === 'mythic';
            const isHighTier = isMythic || loot.rarity === 'legendary';
            const remainingStock =
              winOutcome.caseDef.id === 'legendary_case' ? legendaryStock : commonStock;

            return (
              <div
                style={{boxShadow: meta.glowShadow}}
                onClick={(e) => e.stopPropagation()}
                className={`ps1-window animate-sheet-up relative w-full max-w-[320px] p-3.5 text-center ${RARITY_SLOT_CLASS[loot.rarity]} ${
                  isShaking ? 'ps1-dualshock-shake' : ''
                }`}
              >
                <Ps1Screws inset="normal" />

                {/* Защищённая кнопка закрытия [✕] */}
                <button
                  type="button"
                  data-testid="case-win-close-btn"
                  onClick={() => {
                    soundEngine.playUiBack(sfx);
                    setWinOutcome(null);
                  }}
                  aria-label="Закрыть окно выигрыша"
                  className="ps1-btn pointer-events-auto absolute top-2.5 right-2.5 z-30 flex h-8 w-8 items-center justify-center text-[#f5eeff]"
                >
                  <PixelIcon name="close" className="h-3.5 w-3.5" />
                </button>

                {isMythic && (
                  <div className="mb-2 font-pixel text-[8px] tracking-wider text-[#fde047] uppercase drop-shadow-[0_0_8px_rgba(253,224,71,0.85)]">
                    ⚡ СЕКРЕТНЫЙ МИФИК РАСКРЫТ! ⚡
                  </div>
                )}

                <div
                  className={`ps1-lcd mx-auto inline-flex items-center gap-1 px-3 py-1 font-pixel-body text-[11.5px] font-bold uppercase ${RARITY_SLOT_CLASS[loot.rarity]} ${RARITY_TEXT_CLASS[loot.rarity]}`}
                >
                  {isHighTier && <Sparkles className="h-3.5 w-3.5" />}
                  <span>{meta.label} дроп</span>
                </div>

                <div
                  className={`ps1-lcd mx-auto mt-3 flex h-24 w-24 items-center justify-center overflow-hidden text-5xl ${RARITY_SLOT_CLASS[loot.rarity]}`}
                >
                  {isMythic ? (
                    <MythicItemThumbnail itemId={loot.id} size="lg" />
                  ) : loot.assetPath &&
                    (loot.previewMode === 'head' || loot.previewMode === 'ears') ? (
                    <ExtractedAccessoryThumb
                      src={loot.assetPath}
                      mode={loot.previewMode}
                      alt={loot.name}
                      className="h-20 w-20 object-contain"
                    />
                  ) : loot.assetPath ? (
                    <AssetImage
                      src={loot.assetPath}
                      alt={loot.name}
                      className={
                        loot.isTorsoPreview
                          ? 'h-full w-full origin-[50%_74%] scale-[2.25] object-contain [image-rendering:pixelated]'
                          : 'h-20 w-20 object-contain [image-rendering:pixelated]'
                      }
                      fallback={<span aria-hidden="true">{loot.emoji}</span>}
                    />
                  ) : (
                    <span aria-hidden="true">{loot.emoji}</span>
                  )}
                </div>

                <h3 className="mt-3 font-pixel-body text-[16px] leading-snug font-bold text-white">
                  {loot.name}
                </h3>
                <p className="mt-1 font-pixel-body text-[12.5px] leading-snug text-[#cbb8eb]">
                  {loot.description}
                </p>

                {winOutcome.outcome.isDuplicate && (
                  <div className="ps1-lcd mt-2.5 inline-flex items-center justify-center gap-1 border-[#fbbf24] px-3 py-1.5 font-pixel-body text-xs font-bold text-[#fde047]">
                    <span>Дубликат! Вернули +{winOutcome.outcome.refundCoins}</span>
                    <MurrCoinIcon className="h-3.5 w-3.5" />
                  </div>
                )}

                {loot.kind === 'food_pack' && winOutcome.outcome.bonusCoinsAwarded > 0 && (
                  <div className="ps1-lcd mt-2.5 inline-flex items-center justify-center gap-1 border-[#fbbf24] px-3 py-1.5 font-pixel-body text-xs font-bold text-[#fde047]">
                    <span>Получено +{winOutcome.outcome.bonusCoinsAwarded}</span>
                    <MurrCoinIcon className="h-3.5 w-3.5" />
                  </div>
                )}

                {loot.kind === 'decor' && !winOutcome.outcome.isDuplicate && (
                  <div className="ps1-lcd mt-2.5 border-[#c084fc] px-3 py-1.5 font-pixel-body text-xs font-bold text-[#e9d5ff]">
                    Декор автоматически появился в комнате! ✨
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-2">
                  {loot.kind === 'wardrobe' && !winOutcome.outcome.isDuplicate && (
                    <button
                      type="button"
                      onClick={handleEquipWonItem}
                      className="ps1-btn-primary flex min-h-[44px] w-full items-center justify-center gap-1.5 px-4 py-2 font-pixel-body text-[13px] font-bold text-white uppercase"
                    >
                      <Ps1Screws inset="tight" />
                      <Shirt className="h-4 w-4" />
                      <span>Надеть сразу ✨</span>
                    </button>
                  )}

                  {loot.kind === 'coupon' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiConfirm(sfx);
                        setWinOutcome(null);
                        onGoToCoupons();
                      }}
                      className="ps1-btn-primary flex min-h-[44px] w-full items-center justify-center gap-1.5 px-4 py-2 font-pixel-body text-[13px] font-bold text-white uppercase"
                    >
                      <Ps1Screws inset="tight" />
                      <Ticket className="h-4 w-4" />
                      <span>Открыть в Купонах</span>
                    </button>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiBack(sfx);
                        setWinOutcome(null);
                      }}
                      className="ps1-btn flex min-h-[42px] flex-1 items-center justify-center px-3 py-2 font-pixel-body text-xs font-bold uppercase"
                    >
                      Забрать
                    </button>
                    {remainingStock > 0 && (
                      <button
                        type="button"
                        data-testid="case-win-open-more-btn"
                        onClick={() => {
                          const target = winOutcome.caseDef;
                          winOutcomeRef.current = null;
                          setWinOutcome(null);
                          startCaseRollFromInventory(target, {allowFromWinModal: true});
                        }}
                        className="ps1-btn-primary flex min-h-[42px] flex-[1.35] items-center justify-center gap-1 px-2.5 py-2 font-pixel-body text-[11.5px] font-bold text-white uppercase"
                      >
                        <Gift className="h-3.5 w-3.5 shrink-0" />
                        <span>ОТКРЫТЬ ЕЩЁ ({remainingStock})</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
