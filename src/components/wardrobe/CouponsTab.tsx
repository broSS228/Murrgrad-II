import React, {useMemo, useState} from 'react';
import {Gift, Heart, Sparkles, Ticket} from 'lucide-react';
import {COUPON_TEMPLATES, RARITY_META, type Rarity} from '../../data/stage2Content';
import type {OwnedCoupon} from '../../game/gameLogic';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface CouponsTabProps {
  onGoToCases: () => void;
}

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

function formatRussianDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export const CouponsTab: React.FC<CouponsTabProps> = ({onGoToCases}) => {
  const {state, activateCoupon} = useGameStore();
  const [confirmCoupon, setConfirmCoupon] = useState<OwnedCoupon | null>(null);
  const [justStampedId, setJustStampedId] = useState<string | null>(null);
  const [isActivating, setIsActivating] = useState<boolean>(false);
  const sfx = state.preferences.soundEnabled;

  const emojiByItemId = useMemo(() => {
    const map = new Map<string, string>();
    for (const tpl of COUPON_TEMPLATES) {
      map.set(tpl.id, tpl.emoji);
    }
    return map;
  }, []);

  const sortedCoupons = useMemo(() => {
    return [...state.coupons].sort((a, b) => {
      if (a.used !== b.used) return Number(a.used) - Number(b.used);
      return new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime();
    });
  }, [state.coupons]);

  const handleConfirmActivate = async () => {
    if (!confirmCoupon || isActivating) return;
    setIsActivating(true);
    const targetId = confirmCoupon.id;
    const activated = await activateCoupon(targetId);
    setIsActivating(false);
    setConfirmCoupon(null);
    if (activated) {
      soundEngine.playUiConfirm(sfx);
      setJustStampedId(targetId);
    }
  };

  if (sortedCoupons.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-24 text-center">
        <div className="ps1-module mb-3 flex h-16 w-16 items-center justify-center text-4xl">
          <Ps1Screws inset="tight" />
          🎟️
        </div>
        <h3 className="font-pixel text-[11px] text-white uppercase">ТВОИ ЛИЧНЫЕ КУПОНЫ</h3>
        <p className="mt-2 max-w-[290px] font-pixel-body text-[12.5px] leading-relaxed text-[#cbb8eb]">
          Пока пусто! Личные купоны от Кошкомальчика выпадают в «Легендарном кейсе»:
        </p>
        <div
          data-testid="coupons-base-odds-list"
          className="ps1-lcd mt-3 w-full max-w-[300px] space-y-1.5 border-[#a855f7]/40 p-2.5 text-left"
        >
          {COUPON_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex items-center justify-between gap-2 font-pixel-body text-[12px] font-bold"
            >
              <span className="text-[#faf5ff]">
                {tpl.emoji} {tpl.title}
              </span>
              <span className={`tabular-nums ${RARITY_TEXT_CLASS[tpl.rarity]}`}>
                {tpl.baseChancePercent}%
              </span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.playUiTick(sfx);
            onGoToCases();
          }}
          className="ps1-btn-primary mt-4 inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 font-pixel-body text-[13px] font-bold text-white uppercase"
        >
          <Ps1Screws inset="tight" />
          <Gift className="h-4 w-4" />
          <span>Перейти к кейсам</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        data-testid="coupons-base-odds-bar"
        className="ps1-lcd mb-2 flex shrink-0 items-center justify-between gap-1 border-[#a855f7]/40 px-2.5 py-1.5 font-pixel-body text-[10px] font-bold whitespace-nowrap text-[#fde68a] tabular-nums"
      >
        {COUPON_TEMPLATES.map((tpl) => (
          <span key={tpl.id}>
            {tpl.emoji} {tpl.title} {tpl.baseChancePercent}%
          </span>
        ))}
      </div>
      <div className="soft-scroll flex-1 space-y-3 overflow-y-auto px-0.5 pt-0.5 pb-28">
        {sortedCoupons.map((coupon) => {
          const meta = RARITY_META[coupon.rarity];
          const emoji = emojiByItemId.get(coupon.itemId) ?? '🎟️';
          const isFreshStamp = justStampedId === coupon.id;

          return (
            <div
              key={coupon.id}
              className={`ps1-slot relative overflow-hidden p-3 transition ${
                RARITY_SLOT_CLASS[coupon.rarity]
              } ${coupon.used ? 'opacity-72 saturate-75' : ''}`}
            >
              <div className="flex items-start gap-3">
                <div className="ps1-module flex h-12 w-12 shrink-0 items-center justify-center text-2xl">
                  <span aria-hidden="true">{emoji}</span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 font-pixel-body text-[11px] font-bold uppercase ${RARITY_TEXT_CLASS[coupon.rarity]}`}
                    >
                      {(coupon.rarity === 'legendary' || coupon.rarity === 'mythic') && (
                        <Sparkles className="h-3 w-3" />
                      )}
                      {meta.label} купон
                    </span>
                    <span className="font-pixel-body text-[11px] font-medium text-[#b9a2df] tabular-nums">
                      {formatRussianDate(coupon.wonAt)}
                    </span>
                  </div>

                  <h3 className="mt-0.5 font-pixel-body text-[14.5px] leading-snug font-bold text-white">
                    {coupon.title}
                  </h3>
                  <p className="mt-0.5 font-pixel-body text-[12.5px] leading-snug text-[#cbb8eb]">
                    {coupon.description}
                  </p>
                </div>
              </div>

              {/* Ticket dashed tear line */}
              <div className="my-2.5 border-t border-dashed border-[#c4b5fd]/35" />

              {coupon.used ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel-body text-[11.5px] text-[#cbb8eb]">
                    Активирован: {coupon.usedAt ? formatRussianDate(coupon.usedAt) : 'сегодня'}
                  </span>
                  <span
                    className={`ps1-lcd inline-block -rotate-2 border-[#fb7185] px-2.5 py-1 font-pixel-body text-[11px] font-bold text-[#fda4af] uppercase ${
                      isFreshStamp ? 'animate-stamp-slam' : ''
                    }`}
                  >
                    ИСПОЛЬЗОВАНО
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiTick(sfx);
                    setConfirmCoupon(coupon);
                  }}
                  aria-label={`Активировать купон: ${coupon.title}`}
                  className="ps1-btn-primary flex min-h-[42px] w-full items-center justify-center gap-1.5 px-4 py-2 font-pixel-body text-[12.5px] font-bold text-white uppercase"
                >
                  <Ps1Screws inset="tight" />
                  <Ticket className="h-3.5 w-3.5" />
                  <span>Активировать купон</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Confirmation Modal */}
      {confirmCoupon && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#090412]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Подтверждение активации купона"
          onClick={() => {
            if (!isActivating) {
              soundEngine.playUiBack(sfx);
              setConfirmCoupon(null);
            }
          }}
        >
          <div
            className="ps1-window animate-sheet-up relative w-full max-w-[308px] p-3.5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Ps1Screws inset="normal" />
            <button
              type="button"
              disabled={isActivating}
              onClick={() => {
                soundEngine.playUiBack(sfx);
                setConfirmCoupon(null);
              }}
              aria-label="Закрыть подтверждение купона"
              className="ps1-btn pointer-events-auto absolute top-2.5 right-2.5 z-30 flex h-8 w-8 items-center justify-center text-[#f5eeff]"
            >
              <PixelIcon name="close" className="h-3.5 w-3.5" />
            </button>
            <div className="ps1-btn-active mx-auto mb-2.5 flex h-12 w-12 items-center justify-center">
              <Heart className="h-5 w-5 fill-current text-[#fbcfe8]" />
            </div>
            <h3 className="font-pixel text-[10px] leading-relaxed text-white uppercase">
              КИСЯ, ТОЧНО АКТИВИРУЕМ?
            </h3>
            <p className="mt-1.5 font-pixel-body text-xs leading-relaxed text-[#d8c4f4]">
              Кошкомальчик сразу получит сигнал! 💜
            </p>
            <div className="ps1-lcd mt-2.5 px-3 py-2 font-pixel-body text-xs font-bold text-[#f0abfc]">
              «{confirmCoupon.title}»
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={isActivating}
                onClick={() => {
                  soundEngine.playUiBack(sfx);
                  setConfirmCoupon(null);
                }}
                className="ps1-btn flex min-h-[42px] flex-1 items-center justify-center px-3 py-2 font-pixel-body text-xs font-bold uppercase"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={isActivating}
                onClick={() => void handleConfirmActivate()}
                className="ps1-btn-primary flex min-h-[42px] flex-1 items-center justify-center px-3 py-2 font-pixel-body text-xs font-bold text-white uppercase disabled:opacity-60"
              >
                Активировать 💜
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
