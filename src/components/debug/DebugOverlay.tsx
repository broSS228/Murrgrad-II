import React, {useEffect, useRef, useState} from 'react';
import {
  Calendar,
  Coins,
  Gift,
  HeartPulse,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEBUG_DATE_PRESETS,
  getGameDate,
  isValidProtocolP1Code,
} from '../../config/debug';
import {
  COUPON_TEMPLATES,
  DECOR_ITEMS,
  RARITY_META,
  WARDROBE_ITEMS,
} from '../../data/stage2Content';
import {getSeenPhrasesProgress} from '../../game/catPhraseEngine';
import {formatDateKey} from '../../game/gameLogic';
import {getMarch8FoundCount, MARCH8_TOTAL_TULIPS} from '../../game/march8Event';
import {
  getRemainingNyGiftCount,
  type EventThemeOverride,
} from '../../game/newYearEvent';
import {
  getValentineRewardsUsedToday,
  VALENTINE_DAILY_REWARD_LIMIT,
} from '../../game/valentineEvent';
import {useGameStore} from '../../store/useGameStore';

type DebugSkinCategory =
  | 'top'
  | 'neck'
  | 'face'
  | 'head'
  | 'ears'
  | 'mythic'
  | 'coupons'
  | 'decor';

const DEBUG_SKIN_TABS: ReadonlyArray<{id: DebugSkinCategory; label: string}> = [
  {id: 'top', label: 'ВЕРХ'},
  {id: 'neck', label: 'ШЕЯ'},
  {id: 'face', label: 'ОЧКИ'},
  {id: 'head', label: 'ГОЛОВА'},
  {id: 'ears', label: 'УШИ'},
  {id: 'mythic', label: 'МИФИК'},
  {id: 'coupons', label: 'КУПОНЫ'},
  {id: 'decor', label: 'ДЕКОР'},
];

export const DebugOverlay: React.FC = () => {
  const {
    state,
    debugFlags,
    activeEventTheme,
    isDebugAuthOpen,
    isDebugMenuOpen,
    closeDebugAuth,
    submitDebugKey,
    closeDebugMenu,
    setDebugFlag,
    setDebugEventTheme,
    setSimulatedGameDate,
    runDebugAddCoins,
    runDebugSetCoins,
    runDebugStatsPreset,
    runDebugAddLevel,
    runDebugAddStreak,
    runDebugUnlockAllWardrobe,
    runDebugLockAllWardrobe,
    runDebugToggleOwnedItem,
    runDebugGrantCoupon,
    runDebugGrantFreeCase,
    runDebugClearCaseInventory,
    runDebugClearCouponStamps,
    runDebugResetHolidays,
    runDebugResetDailyReward,
    runDebugResetNyGiftBoxes,
    runDebugResetValentineEvent,
    runDebugResetMarch8Quest,
    runDebugResetEasterEgg,
    runDebugResetIntroAndWelcome,
    runDebugResetCouponsState,
    runDebugTriggerAnim,
    runDebugFactoryReset,
    runProtocolP1Wipe,
  } = useGameStore();

  const [passwordInput, setPasswordInput] = useState('');
  const [exactCoinsInput, setExactCoinsInput] = useState(String(state.economy.coins));
  const [selectedCouponId, setSelectedCouponId] = useState(COUPON_TEMPLATES[0].id);
  const [skinCategory, setSkinCategory] = useState<DebugSkinCategory>('top');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [preserveCalibration, setPreserveCalibration] = useState(true);
  const [protocolP1Open, setProtocolP1Open] = useState(false);
  const [protocolP1Code, setProtocolP1Code] = useState('');
  const [protocolP1Error, setProtocolP1Error] = useState<string | null>(null);
  const [debugStatusNote, setDebugStatusNote] = useState<string | null>(null);

  const passwordRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const focusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isDebugAuthOpen) {
      setPasswordInput('');
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current);
      }
      focusTimerRef.current = window.setTimeout(() => {
        passwordRef.current?.focus();
        focusTimerRef.current = null;
      }, 40);
    }
  }, [isDebugAuthOpen]);

  useEffect(() => {
    if (isDebugMenuOpen) {
      setExactCoinsInput(String(state.economy.coins));
      setConfirmResetOpen(false);
      setProtocolP1Open(false);
      setProtocolP1Code('');
      setProtocolP1Error(null);
    }
  }, [isDebugMenuOpen, state.economy.coins]);

  const flashNote = (msg: string) => {
    setDebugStatusNote(msg);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setDebugStatusNote(null);
      statusTimerRef.current = null;
    }, 2000);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = passwordInput;
    setPasswordInput('');
    // Неверный пароль — молча закрывается, верный — открывает Дебаг-меню
    submitDebugKey(val);
  };

  const handleSetExactCoins = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(exactCoinsInput);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    runDebugSetCoins(parsed);
    flashNote(`Монеты: ${Math.floor(parsed)}`);
  };

  const handleProtocolP1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidProtocolP1Code(protocolP1Code)) {
      setProtocolP1Error('НЕВЕРНЫЙ КОД');
      return;
    }
    setProtocolP1Error(null);
    runProtocolP1Wipe();
  };

  const activeGameDateKey = formatDateKey(getGameDate());
  const usedCouponsCount = state.coupons.filter((c) => c.used).length;
  const ownedSet = new Set(state.ownedItems);

  const filteredSkinItems = (() => {
    if (skinCategory === 'coupons' || skinCategory === 'decor') return [];
    if (skinCategory === 'mythic') {
      return WARDROBE_ITEMS.filter((item) => item.rarity === 'mythic');
    }
    return WARDROBE_ITEMS.filter(
      (item) => item.slot === skinCategory && item.rarity !== 'mythic',
    );
  })();

  return (
    <>
      {/* 1. Минимальная тёмная модалка ввода ключа */}
      {isDebugAuthOpen && (
        <div
          data-testid="debug-auth-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Доступ"
          className="absolute inset-0 z-[96] flex items-center justify-center bg-black/75 px-6 backdrop-blur-[2px]"
          onClick={closeDebugAuth}
        >
          <form
            onSubmit={handlePasswordSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[290px] rounded-2xl border border-white/15 bg-[#120e1b] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-xs font-bold tracking-wider text-slate-400">
                ACCESS
              </span>
              <button
                type="button"
                onClick={closeDebugAuth}
                aria-label="Закрыть"
                className="pointer-events-auto relative z-30 flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={passwordRef}
                data-testid="debug-password-input"
                type="password"
                autoComplete="off"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                aria-label="Ключ доступа"
                placeholder="••••••••"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#09070f] px-3 py-2 font-mono text-sm text-white outline-none focus:border-purple-400"
              />
              <button
                type="submit"
                data-testid="debug-password-submit"
                className="shrink-0 rounded-xl bg-purple-600 px-3.5 py-2 font-mono text-xs font-bold text-white active:scale-95"
              >
                OK
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. Полноэкранная шторка Дебаг-меню */}
      {isDebugMenuOpen && (
        <div
          data-testid="debug-menu-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Дебаг-меню Муррграда"
          className="absolute inset-0 z-[95] flex flex-col bg-[#0e0a16]/98 text-slate-100"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3.5 pt-[max(12px,var(--safe-top))] pb-2.5 min-[500px]:pt-10">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-purple-400" aria-hidden="true" />
              <h2 className="font-display text-sm font-black tracking-wide text-white">
                Дебаг-меню
              </h2>
              {debugStatusNote && (
                <span className="rounded-md bg-purple-500/25 px-2 py-0.5 text-[10px] font-bold text-purple-200">
                  {debugStatusNote}
                </span>
              )}
            </div>
            <button
              type="button"
              data-testid="debug-menu-close"
              onClick={closeDebugMenu}
              aria-label="Закрыть дебаг-меню"
              className="pointer-events-auto relative z-30 flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable compact sections */}
          <div className="soft-scroll flex-1 space-y-3 overflow-y-auto px-3.5 pt-3 pb-[max(28px,var(--safe-bottom))]">
            {/* Секция 1: Монеты */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-amber-300">
                  <Coins className="h-3.5 w-3.5" />
                  Монеты
                </span>
                <span className="font-mono text-xs font-bold text-amber-200 tabular-nums">
                  {state.economy.coins}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[100, 1000, 10000].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => {
                      runDebugAddCoins(amount);
                      flashNote(`+${amount} монет`);
                    }}
                    className="rounded-xl border border-amber-400/30 bg-amber-500/15 py-1.5 font-mono text-xs font-bold text-amber-200 active:scale-95"
                  >
                    +{amount}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSetExactCoins} className="mt-2 flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-label="Точное количество монет"
                  value={exactCoinsInput}
                  onChange={(e) => setExactCoinsInput(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#09070f] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-[#120d1a] active:scale-95"
                >
                  Задать
                </button>
              </form>
            </section>

            {/* Секция 2: Статы */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-pink-300">
                  <HeartPulse className="h-3.5 w-3.5" />
                  Статы, уровень и стрик
                </span>
                <span className="font-mono text-[10.5px] text-slate-300 tabular-nums">
                  Ур.{state.progression.friendshipLevel} · 🔥{state.progression.streakDays}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    runDebugStatsPreset('full');
                    flashNote('Статы 100%');
                  }}
                  className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-2 py-1.5 text-[11px] font-bold text-emerald-200 active:scale-95"
                >
                  Всё 100%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    runDebugStatsPreset('sulky');
                    flashNote('Обиделся (10%)');
                  }}
                  className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-2 py-1.5 text-[11px] font-bold text-rose-200 active:scale-95"
                >
                  Обиделся (10%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    runDebugStatsPreset('zero_energy');
                    flashNote('Энергия 0%');
                  }}
                  className="rounded-xl border border-sky-400/30 bg-sky-500/15 px-2 py-1.5 text-[11px] font-bold text-sky-200 active:scale-95"
                >
                  0% энергии
                </button>
              </div>

              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    runDebugAddLevel();
                    flashNote('+1 Уровень');
                  }}
                  className="rounded-xl border border-purple-400/30 bg-purple-500/15 px-2 py-1.5 text-[11px] font-bold text-purple-200 active:scale-95"
                >
                  +1 Уровень
                </button>
                <button
                  type="button"
                  onClick={() => {
                    runDebugAddStreak(1);
                    flashNote('+1 день стрика');
                  }}
                  className="rounded-xl border border-orange-400/30 bg-orange-500/15 px-2 py-1.5 text-[11px] font-bold text-orange-200 active:scale-95"
                >
                  +1 дн. стрика
                </button>
                <button
                  type="button"
                  onClick={() => {
                    runDebugAddStreak(10);
                    flashNote('+10 дней стрика');
                  }}
                  className="rounded-xl border border-orange-400/30 bg-orange-500/15 px-2 py-1.5 text-[11px] font-bold text-orange-200 active:scale-95"
                >
                  +10 дн. стрика
                </button>
              </div>
            </section>

            {/* Секция 3: Кейсы и Шкаф */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-fuchsia-300">
                  <Gift className="h-3.5 w-3.5" />
                  Кейсы, Шкаф и Купоны
                </span>
                <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                  Вещей: {state.ownedItems.length} · Куп: {state.coupons.length}
                </span>
              </div>

              {/* Тумблер 100% Легендарка */}
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#09070f] px-2.5 py-2">
                <span className="text-[11.5px] font-bold text-amber-200">
                  100% Легендарка в следующем кейсе
                </span>
                <input
                  type="checkbox"
                  data-testid="debug-toggle-legendary"
                  checked={debugFlags.forceNextLegendary}
                  onChange={(e) => setDebugFlag('forceNextLegendary', e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              {/* Тумблер 100% Мифик */}
              <label className="mt-1.5 flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-[#190814] px-2.5 py-2">
                <span className="text-[11.5px] font-bold text-rose-200">
                  100% Мифик в следующем кейсе ✨
                </span>
                <input
                  type="checkbox"
                  data-testid="debug-toggle-mythic"
                  checked={debugFlags.forceNextMythic}
                  onChange={(e) => setDebugFlag('forceNextMythic', e.target.checked)}
                  className="h-4 w-4 accent-rose-400"
                />
              </label>

              {/* Склад кейсов: +1, +5, +10 + Очистить запас */}
              <div
                data-testid="debug-case-inventory-controls"
                className="mt-2 space-y-2 rounded-xl border border-white/10 bg-[#09070f] p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-bold tracking-wide text-fuchsia-200 uppercase">
                    ВЫДАТЬ КЕЙСЫ В ЗАПАС
                  </span>
                  <button
                    type="button"
                    data-testid="debug-clear-cases-btn"
                    onClick={() => {
                      runDebugClearCaseInventory();
                      flashNote('Запас кейсов очищен');
                    }}
                    className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-extrabold text-rose-200 active:scale-95"
                  >
                    ОЧИСТИТЬ ЗАПАС
                  </button>
                </div>

                {/* Обычные кейсы */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-fuchsia-200">
                    <span>📦 Обычные кейсы</span>
                    <span
                      data-testid="debug-common-case-count"
                      className="font-mono text-emerald-300 tabular-nums"
                    >
                      В запасе: {state.caseInventory?.common ?? 0}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 5, 10].map((qty) => (
                      <button
                        key={`common-${qty}`}
                        type="button"
                        data-testid={
                          qty === 1
                            ? 'debug-grant-common-case'
                            : `debug-grant-${qty}-common-cases`
                        }
                        onClick={() => {
                          runDebugGrantFreeCase('common_case', qty);
                          flashNote(`+${qty} обычн. в запас`);
                        }}
                        className="rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/20 py-1.5 font-mono text-[11px] font-bold text-fuchsia-100 active:scale-95"
                      >
                        +{qty}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Легендарные кейсы */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-amber-200">
                    <span>👑 Легендарные кейсы</span>
                    <span
                      data-testid="debug-legendary-case-count"
                      className="font-mono text-amber-300 tabular-nums"
                    >
                      В запасе: {state.caseInventory?.legendary ?? 0}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 5, 10].map((qty) => (
                      <button
                        key={`legendary-${qty}`}
                        type="button"
                        data-testid={
                          qty === 1
                            ? 'debug-grant-legendary-case'
                            : `debug-grant-${qty}-legendary-cases`
                        }
                        onClick={() => {
                          runDebugGrantFreeCase('legendary_case', qty);
                          flashNote(`+${qty} легенд. в запас`);
                        }}
                        className="rounded-xl border border-amber-400/40 bg-amber-500/20 py-1.5 font-mono text-[11px] font-bold text-amber-100 active:scale-95"
                      >
                        +{qty}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Точечная выдача и отзыв конкретного скина / предмета */}
              <div
                data-testid="debug-grant-skin-section"
                className="mt-2 space-y-2 rounded-xl border border-white/10 bg-[#09070f] p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] font-bold tracking-wide text-purple-200 uppercase">
                    ВЫДАТЬ СКИН / ПРЕДМЕТ
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {state.ownedItems.length} шт.
                  </span>
                </div>

                {/* Категории */}
                <div className="flex flex-wrap gap-1">
                  {DEBUG_SKIN_TABS.map((tab) => {
                    const active = skinCategory === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-testid={`debug-skin-tab-${tab.id}`}
                        onClick={() => setSkinCategory(tab.id)}
                        className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-bold transition-colors ${
                          active
                            ? 'border-fuchsia-400 bg-fuchsia-600/35 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Список предметов выбранной категории */}
                <div className="soft-scroll max-h-[210px] space-y-1.5 overflow-y-auto pr-0.5">
                  {skinCategory === 'coupons'
                    ? COUPON_TEMPLATES.map((tpl) => {
                        const count = state.coupons.filter((c) => c.itemId === tpl.id).length;
                        return (
                          <div
                            key={tpl.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="text-sm">{tpl.emoji}</span>
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-bold text-slate-100">
                                  {tpl.title}
                                </div>
                                <div className="font-mono text-[9.5px] text-slate-400">
                                  {RARITY_META[tpl.rarity].label} · есть: {count}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              data-testid={`debug-coupon-grant-${tpl.id}`}
                              onClick={() => {
                                runDebugGrantCoupon(tpl);
                                flashNote(`Выдан купон: ${tpl.title}`);
                              }}
                              className="shrink-0 rounded-lg bg-fuchsia-600 px-2 py-1 font-mono text-[10px] font-extrabold text-white active:scale-95"
                            >
                              ВЫДАТЬ
                            </button>
                          </div>
                        );
                      })
                    : skinCategory === 'decor'
                      ? DECOR_ITEMS.map((item) => {
                          const owned = ownedSet.has(item.id);
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="text-sm">{item.emoji}</span>
                                <div className="min-w-0">
                                  <div className="truncate text-[11px] font-bold text-slate-100">
                                    {item.name}
                                  </div>
                                  <div className="flex items-center gap-1 font-mono text-[9.5px] text-slate-400">
                                    <span
                                      className="inline-block h-2 w-2 rounded-full"
                                      style={{backgroundColor: RARITY_META[item.rarity].color}}
                                    />
                                    <span>{RARITY_META[item.rarity].label}</span>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`debug-item-toggle-${item.id}`}
                                onClick={() => {
                                  const granted = runDebugToggleOwnedItem(item.id);
                                  flashNote(
                                    granted ? `Выдано: ${item.name}` : `Забрано: ${item.name}`,
                                  );
                                }}
                                className={`shrink-0 rounded-lg px-2 py-1 font-mono text-[10px] font-extrabold active:scale-95 ${
                                  owned
                                    ? 'border border-rose-400/40 bg-rose-500/20 text-rose-200'
                                    : 'bg-emerald-600 text-white'
                                }`}
                              >
                                {owned ? 'ЗАБРАТЬ' : 'ВЫДАТЬ'}
                              </button>
                            </div>
                          );
                        })
                      : filteredSkinItems.map((item) => {
                          const owned = ownedSet.has(item.id);
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5"
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                <span className="text-sm">{item.emoji}</span>
                                <div className="min-w-0">
                                  <div className="truncate text-[11px] font-bold text-slate-100">
                                    {item.name}
                                  </div>
                                  <div className="flex items-center gap-1 font-mono text-[9.5px] text-slate-400">
                                    <span
                                      className="inline-block h-2 w-2 rounded-full"
                                      style={{backgroundColor: RARITY_META[item.rarity].color}}
                                    />
                                    <span>{RARITY_META[item.rarity].label}</span>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`debug-item-toggle-${item.id}`}
                                onClick={() => {
                                  const granted = runDebugToggleOwnedItem(item.id);
                                  flashNote(
                                    granted ? `Выдано: ${item.name}` : `Забрано: ${item.name}`,
                                  );
                                }}
                                className={`shrink-0 rounded-lg px-2 py-1 font-mono text-[10px] font-extrabold active:scale-95 ${
                                  owned
                                    ? 'border border-rose-400/40 bg-rose-500/20 text-rose-200'
                                    : 'bg-emerald-600 text-white'
                                }`}
                              >
                                {owned ? 'ЗАБРАТЬ' : 'ВЫДАТЬ'}
                              </button>
                            </div>
                          );
                        })}
                </div>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    runDebugUnlockAllWardrobe();
                    flashNote('Весь шмот открыт');
                  }}
                  className="rounded-xl border border-purple-400/30 bg-purple-500/20 px-2.5 py-1.5 text-[11px] font-bold text-purple-100 active:scale-95"
                >
                  Открыть весь шмот
                </button>
                <button
                  type="button"
                  onClick={() => {
                    runDebugLockAllWardrobe();
                    flashNote('Весь шмот скрыт');
                  }}
                  className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 active:scale-95"
                >
                  Скрыть весь шмот
                </button>
              </div>

              {/* Выдача любого купона */}
              <div className="mt-2 flex items-center gap-1.5">
                <select
                  aria-label="Выбрать купон для выдачи"
                  value={selectedCouponId}
                  onChange={(e) => setSelectedCouponId(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#09070f] px-2 py-1.5 text-[11px] font-bold text-slate-100 outline-none"
                >
                  {COUPON_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.emoji} {tpl.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const tpl = COUPON_TEMPLATES.find((c) => c.id === selectedCouponId);
                    if (tpl) {
                      runDebugGrantCoupon(tpl);
                      flashNote('Купон выдан');
                    }
                  }}
                  className="shrink-0 rounded-xl bg-fuchsia-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white active:scale-95"
                >
                  Выдать
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  runDebugClearCouponStamps();
                  flashNote('Штампы сняты');
                }}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/5 py-1.5 text-[11px] font-bold text-slate-200 active:scale-95"
              >
                Снять штампы ИСПОЛЬЗОВАНО ({usedCouponsCount})
              </button>

              <button
                type="button"
                data-testid="debug-reset-coupons-btn"
                onClick={() => {
                  runDebugResetCouponsState();
                  flashNote('КД и флаги купонов сброшены');
                }}
                className="mt-1.5 w-full rounded-xl border border-amber-400/40 bg-amber-500/15 py-1.5 text-[11px] font-extrabold text-amber-200 active:scale-95"
              >
                Сбросить КД и флаги купонов (1-й лег:{' '}
                {state.firstLegendaryCouponDone ? 'да' : 'нет'})
              </button>
            </section>

            {/* Секция 4: Анимации и отладка */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-extrabold text-sky-300">
                <Sparkles className="h-3.5 w-3.5" />
                Анимации и отладка
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => runDebugTriggerAnim('jump_spin')}
                  className="rounded-xl border border-sky-400/30 bg-sky-500/15 px-2 py-1.5 text-[11px] font-bold text-sky-200 active:scale-95"
                >
                  Прыжок 360°
                </button>
                <button
                  type="button"
                  onClick={() => runDebugTriggerAnim('turbo')}
                  className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-2 py-1.5 text-[11px] font-bold text-fuchsia-200 active:scale-95"
                >
                  Тряска энерг.
                </button>
                <button
                  type="button"
                  onClick={() => runDebugTriggerAnim('sleep')}
                  className="rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-2 py-1.5 text-[11px] font-bold text-indigo-200 active:scale-95"
                >
                  Сон
                </button>
              </div>

              <div className="mt-2 space-y-1.5">
                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#09070f] px-2.5 py-2">
                  <span className="text-[11.5px] font-bold text-slate-200">
                    Показать Подгонку слоёв в Шкафу
                  </span>
                  <input
                    type="checkbox"
                    data-testid="debug-toggle-calibration"
                    checked={debugFlags.showLayerCalibration}
                    onChange={(e) => setDebugFlag('showLayerCalibration', e.target.checked)}
                    className="h-4 w-4 accent-purple-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#09070f] px-2.5 py-2">
                  <span className="text-[11.5px] font-bold text-slate-200">
                    Подсветить хитбокс собачки
                  </span>
                  <input
                    type="checkbox"
                    data-testid="debug-toggle-doggy-hitbox"
                    checked={debugFlags.highlightDoggyHitbox}
                    onChange={(e) => setDebugFlag('highlightDoggyHitbox', e.target.checked)}
                    className="h-4 w-4 accent-pink-500"
                  />
                </label>

                {(() => {
                  const phrasesProgress = getSeenPhrasesProgress(state.seenPhraseIds ?? []);
                  return (
                    <div
                      data-testid="debug-phrases-counter"
                      className="flex items-center justify-between rounded-xl border border-purple-400/25 bg-[#09070f] px-2.5 py-2 font-mono text-[11px] font-bold text-purple-200"
                    >
                      <span>Открыто фраз:</span>
                      <span className="tabular-nums text-fuchsia-300">
                        {phrasesProgress.seen} / {phrasesProgress.total}
                      </span>
                    </div>
                  );
                })()}

                <button
                  type="button"
                  data-testid="debug-reset-easter-egg-btn"
                  onClick={() => {
                    runDebugResetEasterEgg();
                    flashNote('Пасхалка полароида сброшена');
                  }}
                  className="w-full rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-2 text-[11px] font-extrabold text-amber-200 active:scale-95"
                >
                  СБРОСИТЬ ПАСХАЛКУ (
                  {state.achievementFlags.foundFirstEasterEgg ? 'найдена 💌' : 'не найдена'})
                </button>

                <button
                  type="button"
                  data-testid="debug-reset-intro-btn"
                  onClick={() => {
                    runDebugResetIntroAndWelcome();
                    flashNote('Интро и НГ-поздравление сброшены');
                  }}
                  className="w-full rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-2.5 py-2 text-[11px] font-extrabold text-fuchsia-200 active:scale-95"
                >
                  СБРОСИТЬ ИНТРО И НГ-ПОЗДРАВЛЕНИЕ (интро:{' '}
                  {state.introSeen ? 'да' : 'нет'} · НГ: {state.nyWelcomeShown ? 'да' : 'нет'})
                </button>
              </div>
            </section>

            {/* Секция 4.5: Ивенты и Подарки */}
            <section
              data-testid="debug-events-gifts-section"
              className="rounded-2xl border border-amber-400/25 bg-emerald-950/25 p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-amber-300">
                  <Gift className="h-3.5 w-3.5" />
                  Ивенты и Подарки
                </span>
                <span
                  data-testid="debug-active-event-theme"
                  className="font-mono text-[10.5px] font-bold text-emerald-200"
                >
                  Сейчас:{' '}
                  {activeEventTheme === 'newyear'
                    ? 'НГ-А 🎄'
                    : activeEventTheme === 'valentine'
                      ? '14 ФЕВ 💘'
                      : activeEventTheme === 'march8'
                        ? '8 МАРТА 🌷'
                        : 'Обычная'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {id: 'auto', label: 'АВТО (ПО ДАТЕ)'},
                    {id: 'default', label: 'ОБЫЧНАЯ'},
                    {id: 'newyear', label: 'НОВЫЙ ГОД (НГ-А)'},
                    {id: 'valentine', label: '14 ФЕВРАЛЯ'},
                    {id: 'march8', label: '8 МАРТА (М1)'},
                  ] as const satisfies ReadonlyArray<{id: EventThemeOverride; label: string}>
                ).map((opt) => {
                  const isActive = debugFlags.eventThemeOverride === opt.id;
                  const activeClasses =
                    opt.id === 'valentine'
                      ? 'border-pink-400 bg-pink-500/25 text-pink-100'
                      : opt.id === 'march8'
                        ? 'border-teal-300 bg-teal-500/25 text-teal-100'
                        : 'border-amber-400 bg-amber-500/25 text-amber-100';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`debug-event-theme-${opt.id}`}
                      onClick={() => {
                        setDebugEventTheme(opt.id);
                        flashNote(`Тема: ${opt.label}`);
                      }}
                      className={`rounded-xl border px-1.5 py-2 text-[10px] leading-tight font-extrabold active:scale-95 ${
                        opt.id === 'march8' ? 'col-span-2' : ''
                      } ${
                        isActive
                          ? activeClasses
                          : 'border-white/15 bg-white/5 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="debug-reset-ny-gifts-btn"
                onClick={() => {
                  runDebugResetNyGiftBoxes();
                  flashNote('3 новогодние коробки сброшены');
                }}
                className="mt-2 w-full rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-2 text-[11px] font-extrabold text-amber-200 active:scale-95"
              >
                СБРОСИТЬ 3 НОВОГОДНИЕ КОРОБКИ (осталось{' '}
                {getRemainingNyGiftCount(state.nyGiftBoxesClaimed)}/3)
              </button>

              {(() => {
                const vc = state.valentineClaimed;
                const claimedDays =
                  (vc?.d12 ? 1 : 0) + (vc?.d14 ? 1 : 0) + (vc?.d15 ? 1 : 0);
                const usedGames = getValentineRewardsUsedToday(state, getGameDate());
                return (
                  <button
                    type="button"
                    data-testid="debug-reset-valentine-btn"
                    onClick={() => {
                      runDebugResetValentineEvent();
                      flashNote('Ивент 14 февраля сброшен');
                    }}
                    className="mt-1.5 w-full rounded-xl border border-pink-400/45 bg-pink-500/15 px-2.5 py-2 text-[11px] font-extrabold text-pink-200 active:scale-95"
                  >
                    СБРОСИТЬ ИВЕНТ 14 ФЕВРАЛЯ (подарки {claimedDays}/3 · игры{' '}
                    {usedGames}/{VALENTINE_DAILY_REWARD_LIMIT})
                  </button>
                );
              })()}

              <button
                type="button"
                data-testid="debug-reset-march8-btn"
                onClick={() => {
                  runDebugResetMarch8Quest();
                  flashNote('Квест 8 тюльпанов сброшен');
                }}
                className="mt-1.5 w-full rounded-xl border border-teal-300/45 bg-teal-500/15 px-2.5 py-2 text-[11px] font-extrabold text-teal-100 active:scale-95"
              >
                СБРОСИТЬ КВЕСТ 8 ТЮЛЬПАНОВ (найдено{' '}
                {getMarch8FoundCount(state.march8Tulips)}/{MARCH8_TOTAL_TULIPS}
                {state.march8RewardClaimed ? ' · приз забран' : ''})
              </button>
            </section>

            {/* Секция 5: Симулятор даты */}
            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-emerald-300">
                  <Calendar className="h-3.5 w-3.5" />
                  Симулятор даты
                </span>
                <span
                  data-testid="debug-active-date"
                  className="font-mono text-[10.5px] font-bold text-emerald-200 tabular-nums"
                >
                  {activeGameDateKey}
                  {debugFlags.simulatedDate ? ' (сим.)' : ' (реал.)'}
                </span>
              </div>

              <input
                type="date"
                aria-label="Выбор игровой даты"
                value={debugFlags.simulatedDate ?? activeGameDateKey}
                onChange={(e) => {
                  setSimulatedGameDate(e.target.value || null);
                  flashNote(`Дата: ${e.target.value || 'реальная'}`);
                }}
                className="w-full rounded-xl border border-white/15 bg-[#09070f] px-2.5 py-1.5 font-mono text-xs text-white outline-none [color-scheme:dark] focus:border-emerald-400"
              />

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {DEBUG_DATE_PRESETS.map((preset) => {
                  const isActive = debugFlags.simulatedDate === preset.isoDate;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`debug-date-preset-${preset.id}`}
                      onClick={() => {
                        setSimulatedGameDate(preset.isoDate);
                        flashNote(preset.label);
                      }}
                      className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold active:scale-95 ${
                        isActive
                          ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                          : 'border-white/15 bg-white/5 text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="debug-reset-holidays-btn"
                  onClick={() => {
                    runDebugResetHolidays();
                    flashNote('Подарки праздников сброшены');
                  }}
                  className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-2 py-1.5 text-[11px] font-bold text-emerald-200 active:scale-95"
                >
                  Сбросить праздники ({state.claimedHolidayIds.length})
                </button>
                <button
                  type="button"
                  data-testid="debug-reset-daily-reward-btn"
                  onClick={() => {
                    runDebugResetDailyReward();
                    flashNote('Ежедневная награда сброшена');
                  }}
                  className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-2 py-1.5 text-[11px] font-bold text-amber-200 active:scale-95"
                >
                  Сбросить награду дня (Д.{state.dailyRewardDay})
                </button>
              </div>
            </section>

            {/* Секция 6: Сброс (Factory Reset) */}
            <section className="rounded-2xl border border-rose-500/25 bg-rose-950/20 p-3">
              <div className="mb-2 flex items-center gap-1.5 font-display text-xs font-extrabold text-rose-300">
                <RotateCcw className="h-3.5 w-3.5" />
                Сброс сейва
              </div>

              {!confirmResetOpen ? (
                <button
                  type="button"
                  data-testid="debug-factory-reset-open"
                  onClick={() => setConfirmResetOpen(true)}
                  className="w-full rounded-xl border border-rose-500/40 bg-rose-600/25 py-2 text-xs font-extrabold text-rose-100 active:scale-95"
                >
                  Полный сброс сейва (Factory Reset)
                </button>
              ) : (
                <div className="space-y-2 rounded-xl border border-rose-500/35 bg-[#120912] p-2.5">
                  <p className="text-[11px] font-bold text-rose-200">
                    Сбросить монеты, статы, вещи и купоны к начальному состоянию?
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] font-bold text-slate-200">
                    <input
                      type="checkbox"
                      data-testid="debug-preserve-calibration"
                      checked={preserveCalibration}
                      onChange={(e) => setPreserveCalibration(e.target.checked)}
                      className="h-4 w-4 accent-purple-500"
                    />
                    <span>Сохранить калибровку слоёв</span>
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="flex-1 rounded-xl border border-white/15 bg-white/5 py-1.5 text-[11px] font-bold text-slate-300"
                    >
                      Отмена
                    </button>
                    <button
                      type="button"
                      data-testid="debug-factory-reset-confirm"
                      onClick={() => {
                        runDebugFactoryReset(preserveCalibration);
                        setConfirmResetOpen(false);
                        flashNote('Сейв сброшен');
                      }}
                      className="flex-1 rounded-xl bg-rose-600 py-1.5 text-[11px] font-extrabold text-white active:scale-95"
                    >
                      Подтвердить сброс
                    </button>
                  </div>
                </div>
              )}

              {/* Заметная красная кнопка полной очистки перед подарком */}
              <button
                type="button"
                data-testid="debug-protocol-p1-btn"
                onClick={() => {
                  setProtocolP1Code('');
                  setProtocolP1Error(null);
                  setProtocolP1Open(true);
                }}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-red-400 bg-red-600 py-2.5 font-mono text-xs font-black tracking-widest text-white uppercase shadow-[0_0_18px_rgba(239,68,68,0.45)] active:scale-95"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                ПРОТОКОЛ П1
              </button>
            </section>
          </div>

          {/* Модальное окно ввода кода для ПРОТОКОЛ П1 */}
          {protocolP1Open && (
            <div
              data-testid="protocol-p1-modal"
              role="dialog"
              aria-modal="true"
              aria-label="ПРОТОКОЛ П1"
              className="absolute inset-0 z-[99] flex items-center justify-center bg-black/80 px-5 backdrop-blur-[2px]"
              onClick={() => setProtocolP1Open(false)}
            >
              <form
                onSubmit={handleProtocolP1Submit}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[310px] rounded-2xl border-2 border-red-500/80 bg-[#18090d] p-4 shadow-[0_0_32px_rgba(239,68,68,0.35)]"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-black tracking-wider text-red-400">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    ПРОТОКОЛ П1
                  </span>
                  <button
                    type="button"
                    data-testid="protocol-p1-close"
                    onClick={() => setProtocolP1Open(false)}
                    aria-label="Закрыть окно Протокола П1"
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mb-3 text-[11px] leading-snug font-semibold text-rose-200/90">
                  Полная очистка всего прогресса, ачивок, настроек и симуляции даты перед
                  подарком. Введите код доступа:
                </p>

                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  data-testid="protocol-p1-input"
                  aria-label="Код доступа Протокола П1"
                  placeholder="Код доступа"
                  value={protocolP1Code}
                  onChange={(e) => {
                    setProtocolP1Code(e.target.value);
                    if (protocolP1Error) setProtocolP1Error(null);
                  }}
                  className="w-full rounded-xl border border-red-400/45 bg-[#0c0507] px-3 py-2 font-mono text-sm font-bold tracking-widest text-white outline-none focus:border-red-400"
                />

                {protocolP1Error && (
                  <p
                    data-testid="protocol-p1-error"
                    role="alert"
                    className="mt-2 rounded-lg border border-red-500/50 bg-red-600/20 px-2.5 py-1.5 text-center font-mono text-xs font-black tracking-wider text-red-300"
                  >
                    {protocolP1Error}
                  </p>
                )}

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    data-testid="protocol-p1-cancel"
                    onClick={() => setProtocolP1Open(false)}
                    className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-slate-300 active:scale-95"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    data-testid="protocol-p1-submit"
                    className="flex-1 rounded-xl bg-red-600 py-2 font-mono text-xs font-black tracking-wider text-white uppercase active:scale-95"
                  >
                    СБРОСИТЬ ВСЁ
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </>
  );
};
