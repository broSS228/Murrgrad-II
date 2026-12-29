import React, {useEffect, useState} from 'react';
import {ASSETS, PS2_STATIC_ASSETS} from '../config/assets';
import {
  extractEarAccessory,
  extractHeadAccessory,
  getCachedEarAccessory,
  getCachedHeadAccessory,
} from '../utils/garmentExtractor';

/**
 * Извлекает и отображает плотно кадрированный 3D-спрайт головы или серёжек
 * для карточек Шкафа, рулетки Кейсов и окна выигрыша (строго `imageRendering: 'pixelated'`).
 */
export const ExtractedAccessoryThumb: React.FC<{
  src: string;
  mode: 'head' | 'ears';
  alt: string;
  className?: string;
}> = React.memo(({src, mode, alt, className = 'h-[86%] w-[86%] object-contain'}) => {
  const baseGinger = PS2_STATIC_ASSETS.kittenGinger;

  const getCachedPreview = (): string | null => {
    const cached =
      mode === 'head'
        ? getCachedHeadAccessory(src, baseGinger)
        : getCachedEarAccessory(src, baseGinger, 'both');
    return cached?.previewUrl ?? null;
  };

  const [previewUrl, setPreviewUrl] = useState<string | null>(() => getCachedPreview());

  useEffect(() => {
    const cached =
      mode === 'head'
        ? getCachedHeadAccessory(src, baseGinger)
        : getCachedEarAccessory(src, baseGinger, 'both');
    if (cached?.previewUrl) {
      setPreviewUrl(cached.previewUrl);
      return;
    }

    let cancelled = false;
    const task =
      mode === 'head'
        ? extractHeadAccessory(src, baseGinger)
        : extractEarAccessory(src, baseGinger, 'both');

    void task
      .then((res) => {
        if (!cancelled) {
          setPreviewUrl(res.previewUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewUrl(src);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [src, mode, baseGinger]);

  const activeUrl = previewUrl ?? src;

  return (
    <img
      src={activeUrl}
      alt={alt}
      draggable={false}
      style={{imageRendering: 'pixelated'}}
      className={`select-none ${className}`}
    />
  );
});

/**
 * 3D-спрайт «Призма-Аура 1999» (`acc-neon-aura-99.webp`):
 * рендерится напрямую за спиной котёнка (`z-[8]`), в ~1.25× крупнее силуэта,
 * с плавным вращением (14s linear infinite) и неоновым `drop-shadow`.
 */
export const MythicPrismAuraBack: React.FC = React.memo(() => (
  <div
    data-testid="layer-mythic-prism-aura-back"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-[8] flex items-center justify-center"
  >
    <img
      src={ASSETS.items.mythic_prism_aura}
      alt=""
      draggable={false}
      style={{
        imageRendering: 'pixelated',
        filter:
          'drop-shadow(0 0 10px rgba(232, 121, 249, 0.72)) drop-shadow(0 0 20px rgba(56, 189, 248, 0.48))',
      }}
      className="animate-aura-spin-14s h-[126%] w-[126%] max-w-none shrink-0 object-contain select-none"
    />
  </div>
));

/**
 * 3D-спрайт второй Мифической ауры «Голо-Кристалл PS1» (`acc-holo-crystal.webp`):
 * прозрачный спрайт без котика, плавно парит чуть выше и сбоку от котёнка с неоновым свечением.
 */
export const MythicHoloCrystalFloat: React.FC = React.memo(() => (
  <div
    data-testid="layer-mythic-holo-crystal"
    aria-hidden="true"
    className="pointer-events-none absolute top-[2%] right-[-10%] z-[46] h-[38%] w-[38%]"
  >
    <img
      src={ASSETS.items.mythic_holo_crystal}
      alt=""
      draggable={false}
      style={{
        imageRendering: 'pixelated',
        filter:
          'drop-shadow(0 0 9px rgba(56, 189, 248, 0.78)) drop-shadow(0 0 16px rgba(232, 121, 249, 0.62))',
      }}
      className="animate-crystal-float h-full w-full object-contain select-none"
    />
  </div>
));

/**
 * Маскированная карточка нераскрытого Мифика (`???`): тёмный PS1 глитч-шум + пульсирующие `???`.
 * Полностью скрывает реальную иконку, название и слот до момента выбивания!
 */
export const MythicClassifiedPreview: React.FC<{compact?: boolean}> = React.memo(
  ({compact = false}) => (
    <div
      data-testid="mythic-classified-preview"
      aria-hidden="true"
      className="ps1-mythic-glitch-bg relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[2px]"
    >
      <span
        className={`animate-mythic-glitch font-pixel leading-none font-bold text-[#fde047] ${
          compact ? 'text-[11px]' : 'text-[14px]'
        }`}
      >
        ???
      </span>
      {!compact && (
        <span className="mt-1 font-pixel text-[6px] tracking-wider text-[#fb7185] uppercase">
          SECRET
        </span>
      )}
    </div>
  ),
);

/**
 * Миниатюра РАСКРЫТОГО мифического предмета (3D-спрайты `imageRendering: 'pixelated'`
 * для Шкафа после разблокировки и окна выигрыша кейса).
 */
export const MythicItemThumbnail: React.FC<{
  itemId: string;
  size?: 'sm' | 'lg';
}> = React.memo(({itemId, size = 'sm'}) => {
  const isLg = size === 'lg';
  const boxClass = isLg ? 'h-20 w-20' : 'h-full w-full';

  if (itemId === 'mythic_cyber_crown') {
    return (
      <div className={`flex items-center justify-center ${boxClass}`}>
        <ExtractedAccessoryThumb
          src={ASSETS.items.mythic_cyber_crown}
          mode="head"
          alt="Корона 1999"
          className="h-[88%] w-[88%] object-contain drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]"
        />
      </div>
    );
  }

  if (itemId === 'mythic_ps1_halo') {
    return (
      <div className={`flex items-center justify-center ${boxClass}`}>
        <ExtractedAccessoryThumb
          src={ASSETS.items.mythic_ps1_halo}
          mode="head"
          alt="Нимб Первой Плойки"
          className="animate-halo-float h-[88%] w-[88%] object-contain drop-shadow-[0_0_8px_rgba(253,224,71,0.85)]"
        />
      </div>
    );
  }

  if (itemId === 'mythic_prism_aura') {
    return (
      <div className={`flex items-center justify-center ${boxClass}`}>
        <img
          src={ASSETS.items.mythic_prism_aura}
          alt="Призма-Аура 1999"
          draggable={false}
          style={{
            imageRendering: 'pixelated',
            filter: 'drop-shadow(0 0 8px rgba(232,121,249,0.75))',
          }}
          className="animate-aura-spin-14s h-[88%] w-[88%] object-contain select-none"
        />
      </div>
    );
  }

  if (itemId === 'mythic_holo_crystal') {
    return (
      <div className={`flex items-center justify-center ${boxClass}`}>
        <img
          src={ASSETS.items.mythic_holo_crystal}
          alt="Голо-Кристалл PS1"
          draggable={false}
          style={{
            imageRendering: 'pixelated',
            filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.8))',
          }}
          className="animate-crystal-float h-[88%] w-[88%] object-contain select-none"
        />
      </div>
    );
  }

  if (itemId === 'graduation_dress') {
    return (
      <div className={`flex items-center justify-center overflow-hidden ${boxClass}`}>
        <img
          src={ASSETS.items.graduation_dress}
          alt="Выпускница"
          draggable={false}
          style={{imageRendering: 'pixelated'}}
          className="h-full w-full origin-[50%_72%] scale-[2.05] object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] select-none"
        />
      </div>
    );
  }

  // coupon_dodo_pizza
  return (
    <div
      className={`ps1-rarity-mythic flex items-center justify-center rounded-[3px] bg-gradient-to-br from-[#3b0d2f] via-[#27104a] to-[#3f2808] ${
        isLg ? 'h-18 w-20 text-4xl' : 'h-11 w-11 text-2xl'
      }`}
    >
      <span aria-hidden="true" className="drop-shadow-[0_0_8px_rgba(253,224,71,0.85)]">
        {itemId === 'coupon_dodo_pizza' ? '🍕' : '💎'}
      </span>
    </div>
  );
});
