import React, {useEffect, useRef, useState} from 'react';
import {NY_GIFT_BOX_IMAGES} from '../../config/assets';
import {
  getRemainingNyGiftCount,
  NY_GIFT_COMMON_CASES,
  NY_GIFT_GOLD_COINS,
  NY_GIFT_LEGENDARY_CASES,
  NY_GREETING_BODY,
  NY_GREETING_TITLE,
  type NyGiftBoxId,
  type NyGiftClaimResult,
} from '../../game/newYearEvent';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';

interface NewYearGiftsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface GiftBoxCardMeta {
  id: NyGiftBoxId;
  title: string;
  subtitle: string;
  rewardHint: string;
  accentBorder: string;
  accentGlow: string;
  tagText: string;
  fallbackEmoji: string;
}

const GIFT_CARDS: readonly GiftBoxCardMeta[] = [
  {
    id: 'red',
    title: 'От Кошкомальчика',
    subtitle: 'Тёплое письмо и праздничный наряд',
    rewardHint: 'Открытка + Новогодний наряд',
    accentBorder: 'border-[#ff7b89]/70',
    accentGlow: 'shadow-[0_0_14px_rgba(255,94,108,0.28)]',
    tagText: 'ЛИЧНЫЙ ПОДАРОК',
    fallbackEmoji: '🎁',
  },
  {
    id: 'purple',
    title: 'Стартовый пак',
    subtitle: 'Запас на первые крутки в Шкафу',
    rewardHint: `+${NY_GIFT_COMMON_CASES} Обычных кейсов`,
    accentBorder: 'border-[#c084fc]/70',
    accentGlow: 'shadow-[0_0_14px_rgba(192,132,252,0.28)]',
    tagText: 'СТАРТОВЫЙ ПАК',
    fallbackEmoji: '🎀',
  },
  {
    id: 'gold',
    title: 'Главный сюрприз',
    subtitle: 'Золотой запас Муррграда под ёлкой',
    rewardHint: `+${NY_GIFT_LEGENDARY_CASES} Легендарных кейса и +${NY_GIFT_GOLD_COINS} монет`,
    accentBorder: 'border-[#f5c451]/85',
    accentGlow: 'shadow-[0_0_16px_rgba(245,196,81,0.38)]',
    tagText: 'ГЛАВНЫЙ СЮРПРИЗ',
    fallbackEmoji: '✨',
  },
];

interface FireworkSpark {
  id: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
}

const FIREWORK_SPARKS: readonly FireworkSpark[] = [
  {id: 0, dx: -44, dy: -36, color: '#ffcf5c', size: 5},
  {id: 1, dx: -24, dy: -48, color: '#fde047', size: 4},
  {id: 2, dx: 0, dy: -52, color: '#fffbeb', size: 5},
  {id: 3, dx: 26, dy: -46, color: '#f5c451', size: 4},
  {id: 4, dx: 46, dy: -32, color: '#ff9f43', size: 5},
  {id: 5, dx: 52, dy: -6, color: '#ffcf5c', size: 4},
  {id: 6, dx: 42, dy: 24, color: '#5ef2a5', size: 4},
  {id: 7, dx: 18, dy: 38, color: '#f5c451', size: 5},
  {id: 8, dx: -18, dy: 38, color: '#ff5e6c', size: 4},
  {id: 9, dx: -44, dy: 22, color: '#ffcf5c', size: 5},
  {id: 10, dx: -52, dy: -6, color: '#fde047', size: 4},
  {id: 11, dx: -12, dy: -26, color: '#ffffff', size: 3},
  {id: 12, dx: 14, dy: -24, color: '#ffcf5c', size: 3},
  {id: 13, dx: 30, dy: 8, color: '#fde047', size: 3},
];

export const NewYearGiftsModal: React.FC<NewYearGiftsModalProps> = ({isOpen, onClose}) => {
  const {state, claimNyGiftBox, setActiveTab} = useGameStore();
  const sfx = state.preferences.soundEnabled;

  const [shakingBoxId, setShakingBoxId] = useState<NyGiftBoxId | null>(null);
  const [burstBoxId, setBurstBoxId] = useState<NyGiftBoxId | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [lastClaim, setLastClaim] = useState<NyGiftClaimResult | null>(null);
  const [showGreetingCard, setShowGreetingCard] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const shakeTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const openingBoxRef = useRef<NyGiftBoxId | null>(null);

  useEffect(() => {
    return () => {
      openingBoxRef.current = null;
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      openingBoxRef.current = null;
      setShakingBoxId(null);
      setBurstBoxId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const claimed = state.nyGiftBoxesClaimed ?? {red: false, purple: false, gold: false};
  const remainingCount = getRemainingNyGiftCount(claimed, state.claimedGiftIds);
  const allClaimed = remainingCount === 0;

  const handleClose = () => {
    if (openingBoxRef.current || shakingBoxId) return;
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleOpenBox = (boxId: NyGiftBoxId) => {
    if (openingBoxRef.current || shakingBoxId || claimed[boxId]) return;
    openingBoxRef.current = boxId;

    soundEngine.playUiTick(sfx);
    setShakingBoxId(boxId);

    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }

    shakeTimerRef.current = window.setTimeout(() => {
      shakeTimerRef.current = null;
      openingBoxRef.current = null;
      setShakingBoxId(null);

      const res = claimNyGiftBox(boxId);
      if (res.ok) {
        setLastClaim(res);
        if (boxId === 'red') {
          setShowGreetingCard(true);
        }
        setBurstBoxId(boxId);
        setBurstKey((k) => k + 1);
        soundEngine.vibrate(state.preferences.dualshockHaptics, boxId === 'gold' ? [20, 28, 30] : 20);
        soundEngine.playWinFanfare(sfx, boxId === 'gold' ? 'legendary' : 'epic');

        if (burstTimerRef.current !== null) {
          window.clearTimeout(burstTimerRef.current);
        }
        burstTimerRef.current = window.setTimeout(() => {
          setBurstBoxId(null);
          burstTimerRef.current = null;
        }, 720);
      }
    }, 350);
  };

  const handleGoToCases = () => {
    soundEngine.playUiConfirm(sfx);
    onClose();
    setActiveTab('wardrobe');
  };

  return (
    <div
      data-event-theme="newyear"
      data-testid="ny-gifts-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Подарки под ёлкой"
      className="absolute inset-0 z-[88] flex items-center justify-center bg-black/78 px-3 pt-[max(12px,var(--safe-top))] pb-[max(14px,var(--safe-bottom))] backdrop-blur-[2px]"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ps1-window animate-sheet-up relative flex max-h-[88dvh] w-full max-w-[368px] flex-col overflow-hidden p-2.5"
      >
        <Ps1Screws />

        {/* Шапка окна */}
        <div className="ps1-titlebar mb-2.5 flex shrink-0 items-center justify-between gap-2 px-2.5 py-2">
          <div className="min-w-0">
            <h2 className="font-pixel text-[10.5px] leading-snug text-[#ffe082] drop-shadow-[0_1px_0_#040d0a]">
              С НОВЫМ ГОДОМ! 🎄
            </h2>
            <p className="font-pixel-body mt-0.5 text-[11px] font-bold text-[#cbe4d7]">
              Подарки под ёлкой · {3 - remainingCount}/3 открыто
            </p>
          </div>
          <button
            type="button"
            data-testid="ny-gifts-close-btn"
            onClick={handleClose}
            aria-label="Закрыть окно подарков"
            className="ps1-btn pointer-events-auto relative z-30 flex h-8 w-8 shrink-0 items-center justify-center font-pixel text-[11px] text-[#fff8e7]"
          >
            ✕
          </button>
        </div>

        {/* Контент со скроллом */}
        <div className="soft-scroll flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {/* Вводный LCD-баннер */}
          <div className="ps1-lcd flex items-center justify-between gap-2 px-2.5 py-2">
            <p className="font-pixel-body text-[11.5px] leading-snug font-semibold text-[#fff8e7]">
              {allClaimed
                ? 'Все 3 новогодних подарка открыты! Кейсы и наряд уже ждут тебя в Шкафу ✨'
                : 'Нажми «Открыть» на каждой коробке — внутри поздравление, наряд и стартовые кейсы!'}
            </p>
            <span className="shrink-0 rounded-[2px] border border-[#f5c451]/60 bg-[#0d261f] px-1.5 py-0.5 font-pixel text-[9px] text-[#ffe082] tabular-nums">
              {remainingCount} 🎁
            </span>
          </div>

          {/* Плашка только что полученной награды */}
          {lastClaim && lastClaim.ok && (
            <div
              data-testid="ny-gift-reward-banner"
              className="ps1-slot border-[#f5c451] bg-[#0b231b]/95 p-2.5 shadow-[0_0_14px_rgba(245,196,81,0.32)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[9px] text-[#ffe082] uppercase">
                  ✨ ПОДАРОК РАСПАКОВАН!
                </span>
                <button
                  type="button"
                  onClick={() => setLastClaim(null)}
                  className="font-pixel-body text-[10px] font-bold text-[#cbe4d7] underline"
                >
                  Скрыть
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-pixel-body text-[12px] font-bold text-[#fff8e7]">
                {lastClaim.unlockedItemName && (
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#ff7b89]/70 bg-[#3a121b] px-2 py-0.5 text-[#ffd2d7]">
                    🧥 {lastClaim.unlockedItemName}
                  </span>
                )}
                {lastClaim.commonCasesAwarded > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#c084fc]/70 bg-[#26123c] px-2 py-0.5 text-[#f3e8ff]">
                    📦 +{lastClaim.commonCasesAwarded} Обычных кейсов
                  </span>
                )}
                {lastClaim.legendaryCasesAwarded > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#f5c451]/80 bg-[#322206] px-2 py-0.5 text-[#fef08a]">
                    👑 +{lastClaim.legendaryCasesAwarded} Легендарных кейса
                  </span>
                )}
                {lastClaim.coinsAwarded > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#f5c451]/80 bg-[#322206] px-2 py-0.5 text-[#fde047] tabular-nums">
                    +{lastClaim.coinsAwarded}
                    <MurrCoinIcon className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Новогодняя открытка от Кошкомальчика (открывается при распаковке Красной коробки) */}
          {showGreetingCard && (
            <div
              data-testid="ny-greeting-card"
              className="ps1-module border-[#f5c451]/80 p-3 shadow-[0_0_16px_rgba(245,196,81,0.28)]"
            >
              <Ps1Screws inset="tight" />
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-pixel-body text-[12.5px] leading-snug font-extrabold text-[#ffe082]">
                  {NY_GREETING_TITLE}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGreetingCard(false)}
                  aria-label="Свернуть открытку"
                  className="shrink-0 font-pixel-body text-[10px] font-bold text-[#cbe4d7] underline"
                >
                  Свернуть
                </button>
              </div>
              <p className="font-pixel-body mt-1.5 text-[11.5px] leading-relaxed font-medium text-[#fff8e7]">
                {NY_GREETING_BODY}
              </p>
            </div>
          )}

          {/* 3 интерактивные коробки подарков */}
          <div className="space-y-2">
            {GIFT_CARDS.map((card) => {
              const isClaimed = claimed[card.id];
              const isShaking = shakingBoxId === card.id;
              const isBursting = burstBoxId === card.id;
              const imgSrc = NY_GIFT_BOX_IMAGES[card.id];
              const isImageBroken = brokenImages[card.id];

              return (
                <div
                  key={card.id}
                  data-testid={`ny-gift-card-${card.id}`}
                  data-claimed={isClaimed ? 'true' : 'false'}
                  className={`ps1-slot relative overflow-visible p-2.5 ${
                    isClaimed ? 'border-[#5ef2a5]/45 opacity-92' : `${card.accentBorder} ${card.accentGlow}`
                  }`}
                >
                  {/* Пиксельный золотой фейерверк при распаковке */}
                  {isBursting && (
                    <div
                      key={burstKey}
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-[46px] z-30 h-0 w-0"
                    >
                      {FIREWORK_SPARKS.map((spark) => (
                        <span
                          key={spark.id}
                          style={
                            {
                              width: `${spark.size}px`,
                              height: `${spark.size}px`,
                              backgroundColor: spark.color,
                              boxShadow: `0 0 6px ${spark.color}`,
                              '--fw-x': `${spark.dx}px`,
                              '--fw-y': `${spark.dy}px`,
                            } as React.CSSProperties
                          }
                          className="ny-firework-spark absolute top-0 left-0 block"
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    {/* Иконка коробки 68x68 с покачиванием и тряской 350ms */}
                    <div className="ps1-lcd relative flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden p-1.5">
                      {!isImageBroken ? (
                        <img
                          src={imgSrc}
                          alt={card.title}
                          draggable={false}
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [card.id]: true,
                            }))
                          }
                          style={{imageRendering: 'pixelated'}}
                          className={`h-full w-full object-contain transition-all duration-200 ${
                            isShaking
                              ? 'ny-gift-shake'
                              : isClaimed
                                ? 'scale-95 opacity-60 saturate-75'
                                : 'ny-gift-rock drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]'
                          }`}
                        />
                      ) : (
                        <span
                          className={`text-3xl ${
                            isShaking ? 'ny-gift-shake' : isClaimed ? 'opacity-60' : 'ny-gift-rock'
                          }`}
                        >
                          {card.fallbackEmoji}
                        </span>
                      )}
                    </div>

                    {/* Описание и кнопка */}
                    <div className="min-w-0 flex-1">
                      <span className="font-pixel block text-[7.5px] tracking-wide text-[#f5c451] uppercase">
                        {card.tagText}
                      </span>
                      <h3 className="font-pixel-body mt-0.5 text-[13px] leading-tight font-extrabold text-[#fff8e7]">
                        {card.title}
                      </h3>
                      <p className="font-pixel-body mt-0.5 text-[11px] leading-snug text-[#cbe4d7]">
                        {card.rewardHint}
                      </p>

                      <div className="mt-2 flex items-center gap-2">
                        {isClaimed ? (
                          <>
                            <span
                              data-testid={`ny-gift-claimed-${card.id}`}
                              className="inline-flex min-h-[30px] items-center rounded-[2px] border border-[#5ef2a5]/60 bg-[#0d3326] px-2.5 font-pixel-body text-[11px] font-extrabold text-[#7cf7b8] uppercase"
                            >
                              ОТКРЫТО ✓
                            </span>
                            {card.id === 'red' && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playUiTick(sfx);
                                  setShowGreetingCard((prev) => !prev);
                                }}
                                className="ps1-btn min-h-[30px] px-2.5 font-pixel-body text-[11px] font-bold text-[#ffe082]"
                              >
                                {showGreetingCard ? 'Скрыть открытку' : 'Открытка 💌'}
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            data-testid={`ny-gift-open-${card.id}`}
                            disabled={shakingBoxId !== null}
                            onClick={() => handleOpenBox(card.id)}
                            className="ps1-btn-primary min-h-[34px] px-4 font-pixel text-[9px] tracking-wide uppercase disabled:opacity-60"
                          >
                            {isShaking ? 'ОТКРЫВАЕМ...' : 'ОТКРЫТЬ'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Нижняя панель действий */}
        <div className="mt-2.5 flex shrink-0 items-center gap-2 pt-1">
          {allClaimed ? (
            <>
              <button
                type="button"
                data-testid="ny-gifts-goto-cases-btn"
                onClick={handleGoToCases}
                className="ps1-btn-primary flex-1 py-2.5 font-pixel text-[9px] uppercase"
              >
                В ШКАФ К КЕЙСАМ 🎁
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="ps1-btn px-3.5 py-2.5 font-pixel-body text-[11.5px] font-bold text-[#fff8e7] uppercase"
              >
                Закрыть
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="ps1-btn w-full py-2 font-pixel-body text-[11.5px] font-bold text-[#fff8e7] uppercase"
            >
              Открыть позже
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
