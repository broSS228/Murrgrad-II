import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ASSETS} from '../../config/assets';
import {FOOD_ITEMS, FRIDGE_SHELVES, type FoodItem} from '../../data/gameContent';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {AssetImage} from '../AssetImage';
import {March8TulipSpot} from '../March8TulipSpot';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface FridgeSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FeedPopupState {
  id: number;
  foodId: FoodItem['id'];
  hungerBonus: number;
  energyBonus: number;
  triggersHyper?: boolean;
}

/**
 * Вертикальные якоря передней кромки трёх решётчатых полок в `fridge-bg-ps1-1.png` (9:16).
 * Каждый ряд продуктов ставится прямо поверх решётки, а LCD-ценник ложится точно на кромку полки.
 */
const SHELF_FRONT_EDGE_TOP: readonly string[] = ['37.4%', '54.6%', '72.0%'];

const FOOD_BY_ID: Record<FoodItem['id'], FoodItem> = FOOD_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<FoodItem['id'], FoodItem>,
);

const FOOD_GROUNDING_OFFSET: Partial<Record<FoodItem['id'], string>> = {
  pelmeni_smetana: 'translate-y-[3px]',
  pelmeni: 'translate-y-[3px]',
  cheese_sticks: 'translate-y-[3px]',
  milka: 'translate-y-[4px]',
};

const DEFAULT_FOOD_ID: FoodItem['id'] = 'pelmeni_smetana';

export const FridgeSheet: React.FC<FridgeSheetProps> = ({isOpen, onClose}) => {
  const {state, feedKitten} = useGameStore();
  const [selectedFoodId, setSelectedFoodId] = useState<FoodItem['id']>(DEFAULT_FOOD_ID);
  const [feedPopup, setFeedPopup] = useState<FeedPopupState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isFeeding, setIsFeeding] = useState<boolean>(false);

  const errorTimerRef = useRef<number | null>(null);
  const feedCommitTimerRef = useRef<number | null>(null);
  const popupCounterRef = useRef<number>(1);
  const feedingLockRef = useRef<boolean>(false);

  const sfx = state.preferences.soundEnabled;

  useEffect(() => {
    if (!isOpen) {
      feedingLockRef.current = false;
      setIsFeeding(false);
      setFeedPopup(null);
      setErrorMsg(null);
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
      if (feedCommitTimerRef.current !== null) {
        window.clearTimeout(feedCommitTimerRef.current);
        feedCommitTimerRef.current = null;
      }
    }
    return () => {
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
        errorTimerRef.current = null;
      }
      if (feedCommitTimerRef.current !== null) {
        window.clearTimeout(feedCommitTimerRef.current);
        feedCommitTimerRef.current = null;
      }
    };
  }, [isOpen]);

  const shelves = useMemo(
    () =>
      FRIDGE_SHELVES.map((row) =>
        row.map((id) => FOOD_BY_ID[id]).filter((item): item is FoodItem => Boolean(item)),
      ),
    [],
  );

  if (!isOpen) return null;

  const selectedFood = FOOD_BY_ID[selectedFoodId] ?? FOOD_ITEMS[0];
  const canAfford = state.economy.coins >= selectedFood.price;

  const currentHunger = Math.round(state.stats.hunger);
  const currentEnergy = Math.round(state.stats.energy);
  const previewHunger = Math.min(100, currentHunger + selectedFood.hungerBonus);
  const previewEnergy = Math.min(100, currentEnergy + selectedFood.energyBonus);

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleSelectShelfItem = (food: FoodItem) => {
    if (feedingLockRef.current) return;
    if (food.id !== selectedFoodId) {
      soundEngine.playUiTick(sfx);
      setSelectedFoodId(food.id);
      setErrorMsg(null);
    } else {
      soundEngine.playUiTick(sfx);
    }
  };

  const showTransientError = (msg: string) => {
    setErrorMsg(msg);
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setErrorMsg(null);
      errorTimerRef.current = null;
    }, 2400);
  };

  const handleFeedSelected = () => {
    if (feedingLockRef.current || !canAfford) return;

    feedingLockRef.current = true;
    setIsFeeding(true);
    setErrorMsg(null);
    soundEngine.playUiConfirm(sfx);

    const popupId = popupCounterRef.current++;
    setFeedPopup({
      id: popupId,
      foodId: selectedFood.id,
      hungerBonus: selectedFood.hungerBonus,
      energyBonus: selectedFood.energyBonus,
      triggersHyper: selectedFood.triggersHyper,
    });

    if (feedCommitTimerRef.current !== null) {
      window.clearTimeout(feedCommitTimerRef.current);
    }

    // Даём проиграться всплывающему поп-апу `+XX СЫТ!` прямо над выбранным блюдом на полке,
    // затем запускаем стандартную логику кормления, ачивок и полёта вкусняшки к котёнку.
    feedCommitTimerRef.current = window.setTimeout(() => {
      feedCommitTimerRef.current = null;
      const res = feedKitten(selectedFood);
      if (!res.ok) {
        feedingLockRef.current = false;
        setIsFeeding(false);
        setFeedPopup(null);
        soundEngine.playUiBack(sfx);
        showTransientError(res.message ?? 'Не хватает Мурр-коинов!');
      }
    }, 650);
  };

  return (
    <div
      data-testid="fridge-screen"
      className="absolute inset-0 z-40 flex h-full w-full flex-col overflow-hidden bg-[#12091f] pb-[calc(68px+max(10px,var(--safe-bottom)))]"
      role="dialog"
      aria-modal="true"
      aria-label="Холодильник вкусняшек"
    >
      {/* 1. ВЕРХНЯЯ ЗАКРЕПЛЁННАЯ PS1-ШАПКА (Atomic Purple Hardware + 2 мини-шкалы) */}
      <header className="relative z-20 shrink-0 border-b-2 border-[#090410] bg-[#1a0d2e] px-2 pt-[max(env(safe-area-inset-top),28px)] pb-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.65)] min-[500px]:pt-[40px]">
        <div className="ps1-titlebar relative flex items-center justify-between gap-2 px-2.5 py-1.5">
          <Ps1Screws inset="tight" />

          <div className="flex min-w-0 items-center gap-2 pl-1">
            <PixelIcon name="fridge" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
            <h2 className="font-pixel truncate text-[10.5px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
              ХОЛОДИЛЬНИК
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div
              data-testid="fridge-coins-lcd"
              className="ps1-lcd flex h-8 items-center gap-1.5 px-2"
            >
              <MurrCoinIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="font-pixel text-[10px] leading-none text-[#fde047] tabular-nums">
                {state.economy.coins}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Закрыть холодильник"
              className="ps1-btn pointer-events-auto relative z-30 flex h-8 w-8 items-center justify-center text-[#f5eeff]"
            >
              <PixelIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Компактная полоса из 2 мини-шкал: Сытость и Энергия с подсветкой прироста */}
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {/* Сытость */}
          <div className="ps1-module px-2 py-1.5">
            <div className="flex items-center justify-between gap-1 font-pixel-body text-[11px] leading-none font-bold tabular-nums">
              <span className="flex items-center gap-1 text-[#f5eeff]">
                <PixelIcon name="hunger" className="h-3 w-3 shrink-0 text-[#fda4af]" />
                <span>Сытость</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="text-[#e9dcff]">{currentHunger}/100</span>
                {selectedFood.hungerBonus > 0 && (
                  <span className="text-[#86efac]">+{selectedFood.hungerBonus}</span>
                )}
              </span>
            </div>
            <div className="ps1-lcd relative mt-1 h-[8px] w-full overflow-hidden p-[1px]">
              {/* Подсветка прироста */}
              <div
                aria-hidden="true"
                className="absolute inset-y-[1px] left-[1px] bg-[#86efac]/75 transition-all duration-200"
                style={{width: `calc(${previewHunger}% - 2px)`}}
              />
              {/* Текущее значение */}
              <div
                aria-hidden="true"
                className="relative h-full bg-gradient-to-r from-[#e11d48] to-[#fda4af] transition-all duration-200"
                style={{width: `${isFeeding ? previewHunger : currentHunger}%`}}
              />
            </div>
          </div>

          {/* Энергия */}
          <div className="ps1-module px-2 py-1.5">
            <div className="flex items-center justify-between gap-1 font-pixel-body text-[11px] leading-none font-bold tabular-nums">
              <span className="flex items-center gap-1 text-[#f5eeff]">
                <PixelIcon name="energy" className="h-3 w-3 shrink-0 text-[#7dd3fc]" />
                <span>Энергия</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="text-[#e9dcff]">{currentEnergy}/100</span>
                {selectedFood.energyBonus > 0 && (
                  <span className="text-[#7dd3fc]">+{selectedFood.energyBonus}</span>
                )}
              </span>
            </div>
            <div className="ps1-lcd relative mt-1 h-[8px] w-full overflow-hidden p-[1px]">
              {/* Подсветка прироста */}
              <div
                aria-hidden="true"
                className="absolute inset-y-[1px] left-[1px] bg-[#bae6fd]/80 transition-all duration-200"
                style={{width: `calc(${previewEnergy}% - 2px)`}}
              />
              {/* Текущее значение */}
              <div
                aria-hidden="true"
                className="relative h-full bg-gradient-to-r from-[#0284c7] to-[#38bdf8] transition-all duration-200"
                style={{width: `${isFeeding ? previewEnergy : currentEnergy}%`}}
              />
            </div>
          </div>
        </div>
      </header>

      {/* 2. СРЕДНЯЯ ЗОНА — ИНТЕРАКТИВНЫЙ ОТКРЫТЫЙ PS1-ХОЛОДИЛЬНИК С 3 ПОЛКАМИ */}
      <section
        aria-label="Полки холодильника"
        className="relative min-h-0 w-full flex-1 overflow-hidden bg-[#12091f]"
      >
        {/* Единый 9:16-холст по центру: фон `fridge-bg-ps1-1.png` и 3 полки жёстко синхронизированы по координатам */}
        <div className="absolute top-1/2 left-1/2 aspect-[9/16] min-h-full w-full -translate-x-1/2 -translate-y-1/2">
          <img
            src={ASSETS.fridge.bg}
            alt="Открытый PS1-холодильник"
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none h-full w-full object-cover object-center select-none"
            style={{imageRendering: 'pixelated'}}
          />

          {/* 3 горизонтальные решётчатые полки (по 4 предмета в ряд) */}
          {shelves.map((shelfItems, shelfIndex) => {
            const edgeTop = SHELF_FRONT_EDGE_TOP[shelfIndex] ?? '54.6%';
            return (
              <div
                key={`shelf-${shelfIndex + 1}`}
                data-testid={`fridge-shelf-${shelfIndex + 1}`}
                className="absolute right-[12.2%] left-[11.2%] z-10 grid grid-cols-4 items-end gap-0.5"
                style={{
                  top: edgeTop,
                  transform: 'translateY(calc(-100% + 19px))',
                }}
              >
                {shelfItems.map((food) => {
                  const isSelected = food.id === selectedFood.id;
                  const canAffordItem = state.economy.coins >= food.price;
                  const showPopupHere = feedPopup !== null && feedPopup.foodId === food.id;
                  const groundingOffset = FOOD_GROUNDING_OFFSET[food.id] ?? '';

                  return (
                    <button
                      key={food.id}
                      type="button"
                      data-testid={`fridge-item-${food.id}`}
                      aria-pressed={isSelected}
                      aria-label={`${food.name}, цена ${food.price} Мурр-коинов`}
                      onClick={() => handleSelectShelfItem(food)}
                      className="group relative flex min-h-[72px] w-full flex-col items-center justify-end focus-visible:outline-none"
                    >
                      {/* Плотный контейнер строго по размеру самой 3D-иконки еды (прицел не тянется вверх!) */}
                      <div
                        className={`relative flex h-[54px] w-[58px] items-center justify-center p-0.5 transition-transform duration-150 ${
                          isSelected ? 'rounded-[2px] bg-[#9333ea]/16' : ''
                        }`}
                      >
                        {/* Всплывающий поп-ап `+XX СЫТ!` прямо над выбранным блюдом */}
                        {showPopupHere && (
                          <div
                            key={feedPopup.id}
                            data-testid="fridge-feed-popup"
                            className="animate-float-up pointer-events-none absolute -top-5 left-1/2 z-30 flex flex-col items-center whitespace-nowrap"
                          >
                            <span className="rounded-[2px] border border-[#86efac] bg-[#120722]/96 px-1.5 py-0.5 font-pixel text-[8.5px] leading-tight text-[#86efac] shadow-[0_0_12px_rgba(134,239,172,0.85)]">
                              +{feedPopup.hungerBonus} СЫТ!
                            </span>
                            {feedPopup.triggersHyper && (
                              <span className="mt-0.5 rounded-[2px] border border-[#38bdf8] bg-[#0a192c]/95 px-1 py-0.5 font-pixel text-[7.5px] leading-none text-[#7dd3fc]">
                                +{feedPopup.energyBonus} ⚡
                              </span>
                            )}
                          </div>
                        )}

                        {/* Аккуратный PS1-прицел выделения: 4 чёткие неоново-фиолетовые угловые скобки ┌ ┐ └ ┘ */}
                        {isSelected && (
                          <span
                            data-testid="fridge-selection-reticle"
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-20 drop-shadow-[0_0_2px_rgba(18,9,31,0.95)]"
                          >
                            <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t-[2.5px] border-l-[2.5px] border-[#d946ef] shadow-[0_0_7px_rgba(217,70,239,0.95)]" />
                            <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t-[2.5px] border-r-[2.5px] border-[#d946ef] shadow-[0_0_7px_rgba(217,70,239,0.95)]" />
                            <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-[2.5px] border-l-[2.5px] border-[#d946ef] shadow-[0_0_7px_rgba(217,70,239,0.95)]" />
                            <span className="absolute right-0 bottom-0 h-2.5 w-2.5 border-r-[2.5px] border-b-[2.5px] border-[#d946ef] shadow-[0_0_7px_rgba(217,70,239,0.95)]" />
                          </span>
                        )}

                        {/* 3D-спрайт еды прямо на решётке с контактной тенью */}
                        <AssetImage
                          src={ASSETS.food[food.id]}
                          alt={food.name}
                          className={`h-[52px] w-[54px] object-contain drop-shadow-[0_4px_3px_rgba(0,0,0,0.6)] transition-transform duration-150 [image-rendering:pixelated] ${groundingOffset} ${
                            showPopupHere
                              ? '-translate-y-2 scale-110'
                              : isSelected
                                ? 'scale-105'
                                : 'group-active:scale-95'
                          }`}
                          fallback={
                            <span className="text-[32px] leading-none" aria-hidden="true">
                              {food.emoji}
                            </span>
                          }
                        />
                      </div>

                      {/* Компактный тёмный LCD-ценник строго на передней кромке полки */}
                      <div
                        className={`mt-[1px] flex h-[18px] min-w-[46px] items-center justify-center gap-0.5 rounded-[2px] border px-1.5 font-pixel-body text-[11px] leading-none font-bold tabular-nums shadow-[0_2px_4px_rgba(0,0,0,0.75)] ${
                          isSelected
                            ? 'border-[#f0abfc] bg-[#17092a]/96 shadow-[0_0_8px_rgba(232,121,249,0.7)]'
                            : 'border-[#a78bfa]/65 bg-[#0d0718]/94'
                        } ${canAffordItem ? 'text-[#fde047]' : 'text-[#fda4af]'}`}
                      >
                        {food.triggersHyper ? (
                          <>
                            <span aria-hidden="true" className="text-[10px] leading-none text-[#38bdf8]">
                              ⚡
                            </span>
                            <span>{food.price}</span>
                          </>
                        ) : (
                          <>
                            <MurrCoinIcon className="h-2.5 w-2.5 shrink-0" />
                            <span>{food.price}</span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Спрятанный весенний тюльпан квеста 8 Марта у края нижней решётки холодильника */}
        <March8TulipSpot tulipId="fridge_shelf" className="right-2 bottom-2 z-20" sizeClass="h-9 w-9" />
      </section>

      {/* 3. НИЖНЯЯ ПАНЕЛЬ ДЕЙСТВИЙ ATOMIC PURPLE (над нижней навигацией) */}
      <footer className="relative z-20 shrink-0 border-t-2 border-[#090410] bg-[#160b28] px-2 pt-2 pb-1.5 shadow-[0_-6px_18px_rgba(0,0,0,0.65)]">
        <div className="ps1-window relative p-2.5">
          <Ps1Screws inset="tight" />

          {errorMsg && (
            <div
              role="status"
              className="ps1-lcd mb-2 border-[#fb7185] px-2.5 py-1.5 text-center font-pixel-body text-[12px] font-bold text-[#fda4af]"
            >
              {errorMsg}
            </div>
          )}

          {/* Выбранное блюдо: слева LCD-слот со спрайтом, справа название, описание и бейджи статов */}
          <div className="flex items-center gap-2.5">
            <div className="ps1-lcd flex h-[62px] w-[62px] shrink-0 items-center justify-center p-1.5">
              <AssetImage
                src={ASSETS.food[selectedFood.id]}
                alt={selectedFood.name}
                className="h-full w-full object-contain drop-shadow-[0_3px_3px_rgba(0,0,0,0.65)] [image-rendering:pixelated]"
                fallback={
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {selectedFood.emoji}
                  </span>
                }
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3
                  data-testid="fridge-selected-title"
                  className="font-pixel-body truncate text-[14px] leading-tight font-bold text-[#faf5ff]"
                >
                  {selectedFood.name}
                </h3>
                {selectedFood.isHit && (
                  <span className="shrink-0 font-pixel-body text-[11px] leading-none font-extrabold text-[#f0abfc] uppercase">
                    ХИТ
                  </span>
                )}
                {selectedFood.triggersHyper && (
                  <span className="shrink-0 font-pixel-body text-[11px] leading-none font-extrabold text-[#38bdf8] uppercase">
                    ТУРБО ⚡
                  </span>
                )}
              </div>

              <p className="mt-0.5 truncate font-pixel-body text-[11.5px] leading-snug text-[#d4c0f0]">
                {selectedFood.shortNote}
              </p>

              {/* Читаемые бейджи статов (минимум 11.5px) */}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-pixel-body text-[11.5px] leading-none font-bold tabular-nums">
                <span className="rounded-[2px] border border-[#fb7185]/50 bg-[#2a0c1e]/95 px-1.5 py-1 text-[#fda4af]">
                  +{selectedFood.hungerBonus} сыт
                </span>
                <span className="rounded-[2px] border border-[#e879f9]/50 bg-[#260c30]/95 px-1.5 py-1 text-[#f0abfc]">
                  +{selectedFood.moodBonus} ❤️
                </span>
                {selectedFood.energyBonus > 0 && (
                  <span className="rounded-[2px] border border-[#38bdf8]/50 bg-[#0b1f33]/95 px-1.5 py-1 text-[#7dd3fc]">
                    +{selectedFood.energyBonus} ⚡
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Крупная рельефная 3D-кнопка действия */}
          <button
            type="button"
            data-testid="fridge-feed-btn"
            disabled={!canAfford || isFeeding}
            onClick={handleFeedSelected}
            className={`mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 px-3 uppercase ${
              canAfford
                ? 'ps1-btn-primary text-white'
                : 'ps1-btn cursor-not-allowed text-[#d4c0f0] opacity-65'
            }`}
          >
            {canAfford ? (
              <>
                <span className="font-pixel text-[10.5px] leading-none tracking-wide drop-shadow-[0_1px_0_#1e0433]">
                  ПОКОРМИТЬ • {selectedFood.price}
                </span>
                <MurrCoinIcon className="h-4 w-4 shrink-0" />
              </>
            ) : (
              <span className="font-pixel text-[10.5px] leading-none tracking-wide">
                МАЛО МОНЕТ
              </span>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};
