import React from 'react';
import {Check, Gift, Sparkles} from 'lucide-react';
import {MARCH8_TULIP_IMAGE} from '../../config/assets';
import {WARDROBE_ITEMS} from '../../data/stage2Content';
import {
  MARCH8_FLOWER_CROWN_ITEM_ID,
  MARCH8_FLOWER_CROWN_ITEM_NAME,
  MARCH8_GREETING_BODY,
  MARCH8_GREETING_TITLE,
  MARCH8_REWARD_COINS,
  MARCH8_REWARD_LEGENDARY_CASES,
  MARCH8_TOTAL_TULIPS,
  MARCH8_TULIPS,
  getMarch8FoundCount,
} from '../../game/march8Event';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface March8QuestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CROWN_ITEM = WARDROBE_ITEMS.find((i) => i.id === MARCH8_FLOWER_CROWN_ITEM_ID);

export const March8QuestModal: React.FC<March8QuestModalProps> = ({isOpen, onClose}) => {
  const {state, claimMarch8Reward, setActiveTab} = useGameStore();

  if (!isOpen) return null;

  const sfx = state.preferences.soundEnabled;
  const foundSet = new Set(state.march8Tulips);
  const foundCount = getMarch8FoundCount(state.march8Tulips);
  const allCollected = foundCount >= MARCH8_TOTAL_TULIPS;
  const claimed = state.march8RewardClaimed;
  const remaining = Math.max(0, MARCH8_TOTAL_TULIPS - foundCount);
  const progressPct = Math.min(100, Math.round((foundCount / MARCH8_TOTAL_TULIPS) * 100));

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleClaimPrize = () => {
    const res = claimMarch8Reward();
    if (!res.ok) {
      soundEngine.playUiBack(sfx);
    }
  };

  const handleOpenWardrobe = () => {
    soundEngine.playUiConfirm(sfx);
    onClose();
    setActiveTab('wardrobe');
  };

  return (
    <div
      data-testid="march8-quest-modal"
      className="absolute inset-0 z-[70] flex items-center justify-center bg-[#041411]/78 px-2 pt-[max(env(safe-area-inset-top),28px)] pb-[max(env(safe-area-inset-bottom),14px)] min-[500px]:pt-[40px]"
      role="dialog"
      aria-modal="true"
      aria-label="Весенний квест: 8 тюльпанов"
      onClick={handleClose}
    >
      <div
        className="ps1-window animate-sheet-up flex max-h-[min(86dvh,100%)] w-full flex-col overflow-hidden p-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <Ps1Screws inset="normal" />

        {/* Шапка модалки с рабочей кнопкой [✕] */}
        <div className="ps1-titlebar mb-2 flex shrink-0 items-center justify-between gap-2 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={MARCH8_TULIP_IMAGE}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={{imageRendering: 'pixelated'}}
              className="h-5 w-5 shrink-0 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]"
            />
            <div className="min-w-0">
              <h2 className="font-pixel truncate text-[8.5px] leading-tight text-white uppercase drop-shadow-[0_1px_0_#041411]">
                ВЕСЕННИЙ КВЕСТ: 8 ТЮЛЬПАНОВ 🌷
              </h2>
              <p className="mt-1 truncate font-pixel-body text-[11px] leading-none font-semibold text-[#c5f6e9]">
                Мятный Кристалл · 8 Марта
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="march8-modal-close-btn"
            onClick={handleClose}
            aria-label="Закрыть весенний квест"
            className="ps1-btn pointer-events-auto relative z-30 flex h-8 w-8 shrink-0 items-center justify-center text-[#effef9]"
          >
            <PixelIcon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Скроллируемое тело: прогресс + поздравление + 8 ячеек Карты памяти PS1 */}
        <div className="soft-scroll flex-1 space-y-2.5 overflow-y-auto px-0.5 py-0.5">
          {/* Прогресс-бар весеннего букета */}
          <div className="ps1-module p-2.5">
            <Ps1Screws inset="tight" />
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-pixel-body text-[12px] font-bold text-[#effef9]">
                <Sparkles className="h-3.5 w-3.5 text-[#ff8fb8]" aria-hidden="true" />
                <span>Букет для Марины</span>
              </span>
              <span
                data-testid="march8-modal-progress"
                className="ps1-lcd border-[#66f2ce]/70 px-2 py-0.5 font-pixel text-[9px] text-[#66f2ce] tabular-nums"
              >
                {foundCount}/{MARCH8_TOTAL_TULIPS} 🌷
              </span>
            </div>

            <div className="ps1-lcd mt-2 h-3 w-full overflow-hidden p-[2px]">
              <div
                aria-hidden="true"
                className="h-full bg-gradient-to-r from-[#2dd4bf] via-[#f9a8c4] to-[#fde047] transition-[width] duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>

            <p className="mt-1.5 font-pixel-body text-[11.5px] leading-snug text-[#c5f6e9]">
              {allCollected
                ? claimed
                  ? 'Весь весенний букет собран! С праздником 8 Марта 💐'
                  : 'Все 8 тюльпанов найдены! Нажми кнопку ниже, чтобы забрать весенний приз 💐'
                : 'Нажимай на сияющие 3D-тюльпаны в комнатах, Холодильнике, Шкафу, Играх и Почте!'}
            </p>
          </div>

          {/* Тёплое поздравление с 8 Марта (появляется после получения приза) */}
          {claimed && (
            <div
              data-testid="march8-greeting-card"
              className="ps1-slot animate-sheet-up border-[#f9a8c4] bg-gradient-to-b from-[#204f47]/95 to-[#122e29]/95 p-3 shadow-[0_0_14px_rgba(249,168,196,0.3)]"
            >
              <div className="font-pixel-body text-[13.5px] leading-snug font-extrabold text-[#ffe4ee]">
                {MARCH8_GREETING_TITLE}
              </div>
              <p className="mt-1.5 font-pixel-body text-[12.5px] leading-relaxed font-medium text-[#effef9]">
                {MARCH8_GREETING_BODY}
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-1.5 font-pixel-body text-[11px] font-bold text-[#66f2ce]">
                <span>«{MARCH8_FLOWER_CROWN_ITEM_NAME}» уже в Шкафу → ГОЛОВА</span>
              </div>
            </div>
          )}

          {/* 8 ячеек тюльпанов в стиле Карты памяти PS1 (2×4) */}
          <div className="grid grid-cols-2 gap-1.5">
            {MARCH8_TULIPS.map((tulip) => {
              const isFound = foundSet.has(tulip.id);
              return (
                <div
                  key={tulip.id}
                  data-testid={`march8-cell-${tulip.id}`}
                  data-found={isFound ? 'true' : 'false'}
                  className={`ps1-slot flex items-center gap-2 p-2 transition-colors ${
                    isFound
                      ? 'border-[#66f2ce]/85 bg-gradient-to-b from-[#174a42]/92 to-[#0d2d28]/95 shadow-[0_0_10px_rgba(102,242,206,0.2)]'
                      : 'border-[#5de8c5]/30 bg-[#071c19]/85 opacity-85'
                  }`}
                >
                  <div
                    className={`ps1-lcd flex h-11 w-11 shrink-0 items-center justify-center p-1 ${
                      isFound ? 'border-[#ff8fb8]/80 bg-[#143732]' : 'border-[#2c5c54]/60'
                    }`}
                  >
                    <img
                      src={MARCH8_TULIP_IMAGE}
                      alt={isFound ? `Найденный тюльпан #${tulip.index}` : `Скрытый тюльпан #${tulip.index}`}
                      draggable={false}
                      style={{imageRendering: 'pixelated'}}
                      className={`h-9 w-9 object-contain select-none [image-rendering:pixelated] ${
                        isFound
                          ? 'drop-shadow-[0_0_6px_rgba(255,143,184,0.9)]'
                          : 'opacity-35 brightness-[0.35] grayscale'
                      }`}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-pixel text-[7.5px] leading-none ${
                          isFound ? 'text-[#66f2ce]' : 'text-[#9bd5c7]'
                        }`}
                      >
                        #{tulip.index}
                      </span>
                      {isFound && (
                        <span className="inline-flex items-center gap-0.5 font-pixel-body text-[9.5px] leading-none font-extrabold text-[#86efac]">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                          НАЙДЕН
                        </span>
                      )}
                    </div>

                    {isFound ? (
                      <p className="mt-1 font-pixel-body text-[11px] leading-tight font-bold text-[#effef9]">
                        {tulip.locationName}
                      </p>
                    ) : (
                      <p className="mt-1 font-pixel-body text-[10.5px] leading-tight font-medium text-[#b9e6db]">
                        {tulip.hint}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Нижняя зона приза */}
        <div className="mt-2 shrink-0 space-y-2 border-t-2 border-[#051412] pt-2">
          {/* Состав весеннего приза */}
          <div className="ps1-lcd flex items-center justify-between gap-1.5 px-2 py-1.5 font-pixel-body text-[10.5px] font-bold">
            <span className="inline-flex items-center gap-1 text-[#fde047]">
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>+{MARCH8_REWARD_LEGENDARY_CASES} Лег. кейс</span>
            </span>
            <span className="inline-flex items-center gap-0.5 text-[#fde047] tabular-nums">
              <span>+{MARCH8_REWARD_COINS}</span>
              <MurrCoinIcon className="h-3 w-3 shrink-0" />
            </span>
            <span className="inline-flex min-w-0 items-center gap-1 text-[#ffb3d1]">
              {CROWN_ITEM?.assetPath && (
                <img
                  src={CROWN_ITEM.assetPath}
                  alt=""
                  aria-hidden="true"
                  style={{imageRendering: 'pixelated'}}
                  className="h-4 w-5 shrink-0 object-contain"
                />
              )}
              <span className="truncate">Венок 🌷</span>
            </span>
          </div>

          {allCollected && !claimed ? (
            <button
              type="button"
              data-testid="march8-claim-prize-btn"
              onClick={handleClaimPrize}
              className="ps1-btn-primary march8-prize-pulse flex min-h-[46px] w-full items-center justify-center gap-2 border-[#fde047] px-3 py-2 font-pixel text-[9px] text-white uppercase"
            >
              <Ps1Screws inset="tight" />
              <span>ЗАБРАТЬ ВЕСЕННИЙ ПРИЗ 💐</span>
            </button>
          ) : claimed ? (
            <div className="flex items-center gap-1.5">
              <div
                data-testid="march8-prize-claimed"
                className="ps1-lcd flex min-h-[42px] flex-1 items-center justify-center gap-1.5 border-[#66f2ce] px-2.5 py-1.5 font-pixel-body text-[11.5px] font-extrabold text-[#86efac] uppercase"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>ПРИЗ ПОЛУЧЕН 💐</span>
              </div>
              <button
                type="button"
                data-testid="march8-go-wardrobe-btn"
                onClick={handleOpenWardrobe}
                className="ps1-btn-active flex min-h-[42px] shrink-0 items-center justify-center px-3 py-1.5 font-pixel-body text-[11px] font-extrabold text-[#effef9] uppercase"
              >
                В ШКАФ 🌷
              </button>
            </div>
          ) : (
            <div
              data-testid="march8-remaining-status"
              className="ps1-lcd flex min-h-[40px] items-center justify-center gap-2 border-[#5de8c5]/50 px-3 py-1.5 font-pixel-body text-[11.5px] font-bold text-[#c5f6e9]"
            >
              <span>Осталось найти тюльпанов: {remaining} 🌷</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
