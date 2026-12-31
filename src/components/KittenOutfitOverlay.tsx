import React, {useEffect, useState} from 'react';
import {
  ASSETS,
  getEarAccessorySprite,
  getFittedGarmentConfig,
  getHeadAccessoryOffset,
  getHeadAccessorySprite,
  PS2_LAYER_ANCHORS,
  PS2_STATIC_ASSETS,
} from '../config/assets';
import type {EarringSide, EquippedItems, LayerCalibrationMap} from '../game/gameLogic';
import {useGameStore} from '../store/useGameStore';
import {
  extractEarAccessory,
  extractHeadAccessory,
  getCachedEarAccessory,
  getCachedHeadAccessory,
  NECK_BELOW_JAW_CLIP_PATH,
} from '../utils/garmentExtractor';

import {MythicHoloCrystalFloat, MythicPrismAuraBack} from './MythicVisuals';

export type OutfitLayerGroup =
  | 'all'
  | 'auraBack'
  | 'garment'
  | 'underChinChains'
  | 'accessories'
  | 'auraFront';

const UNDER_CHIN_CHAIN_IDS = new Set<string>([
  'heart_choker',
  'spike_choker',
  'chain_layered_cross',
  'pendant_bee',
  'pendant_cord_stone',
]);

export function isUnderChinChain(neckId?: string): boolean {
  return Boolean(neckId && UNDER_CHIN_CHAIN_IDS.has(neckId));
}

interface KittenOutfitOverlayProps {
  equipped: EquippedItems;
  calibration?: LayerCalibrationMap;
  isFlippedBack?: boolean;
  earringSide?: EarringSide;
  /**
   * - `auraBack` (z-8): 3D-аура позади котика (`mythic_prism_aura`)
   * - `garment` (z-15): вырезанный на Canvas слой 3D-одежды (`top`)
   * - `underChinChains` (z-16): ВСЕ аксессуары шеи (чокеры, цепи и подвески)
   *   строго поверх одежды (`z-15`), но строго ПОД слоем головы и подбородка (`z-18`) с жёсткой обрезкой по контуру челюсти
   * - `accessories` (z-35..z-45): `ears` (`z-35`), `face` (`z-40`), `head` (`z-45`)
   * - `auraFront` (z-46): парящий 3D-кристалл сбоку (`mythic_holo_crystal`)
   */
  layerGroup?: OutfitLayerGroup;
  /** Предвырезанный dataURL для 3D-одежды из `extractFittedGarment` */
  extractedGarmentUrl?: string | null;
}

const HEAD_ACCESSORY_META: Record<
  string,
  {alt: string; testId: string; floatClass?: string; glowFilter?: string}
> = {
  valentine_heart_headband: {
    alt: 'Ободок-Сердечки',
    testId: 'layer-valentine-heart-headband',
    glowFilter: 'drop-shadow(0 2px 4px rgba(255, 77, 166, 0.5))',
  },
  march8_flower_crown: {
    alt: 'Цветочный венок',
    testId: 'layer-march8-flower-crown',
    glowFilter: 'drop-shadow(0 2px 4px rgba(15, 45, 41, 0.45))',
  },
  mythic_ps1_halo: {
    alt: 'Нимб Первой Плойки',
    testId: 'layer-mythic-ps1-halo',
    floatClass: 'animate-halo-float',
    glowFilter:
      'drop-shadow(0 0 8px rgba(253, 224, 71, 0.78)) drop-shadow(0 0 14px rgba(251, 191, 36, 0.45))',
  },
  mythic_cyber_crown: {
    alt: 'Корона 1999',
    testId: 'layer-mythic-cyber-crown',
    glowFilter: 'drop-shadow(0 2px 6px rgba(251, 191, 36, 0.6))',
  },
};

const EAR_ACCESSORY_META: Record<string, {alt: string; testId: string}> = {
  acc_earrings_cross: {
    alt: 'Серьги Крестики Y2K',
    testId: 'layer-earrings-cross',
  },
  acc_earrings_hearts: {
    alt: 'Серьги Сердца',
    testId: 'layer-earrings-hearts',
  },
  acc_earrings_stars: {
    alt: 'Серьги Атомные звёзды',
    testId: 'layer-earrings-stars',
  },
};

export const KittenOutfitOverlay: React.FC<KittenOutfitOverlayProps> = React.memo(({
  equipped,
  calibration,
  isFlippedBack = false,
  earringSide = 'both',
  layerGroup = 'all',
  extractedGarmentUrl = null,
}) => {
  const {state} = useGameStore();
  const cal = calibration ?? state.layerCalibration;
  const baseGinger = PS2_STATIC_ASSETS.kittenGinger;

  const includeAuraBack = layerGroup === 'all' || layerGroup === 'auraBack';
  const includeGarment = layerGroup === 'all' || layerGroup === 'garment';
  const includeUnderChinChains = layerGroup === 'all' || layerGroup === 'underChinChains';
  const includeAccessories = layerGroup === 'all' || layerGroup === 'accessories';
  const includeAuraFront = layerGroup === 'all' || layerGroup === 'auraFront';

  // Вырезаем 3D-аксессуары головы (ободок, венок, нимб, корона) поверх любой одежды и окраса
  const headAccSrc = includeAccessories ? getHeadAccessorySprite(equipped.head) : null;
  const [extractedHeadUrl, setExtractedHeadUrl] = useState<string | null>(() =>
    headAccSrc ? (getCachedHeadAccessory(headAccSrc, baseGinger)?.layerUrl ?? null) : null,
  );

  useEffect(() => {
    if (!headAccSrc) {
      setExtractedHeadUrl(null);
      return;
    }
    const cached = getCachedHeadAccessory(headAccSrc, baseGinger);
    if (cached?.layerUrl) {
      setExtractedHeadUrl(cached.layerUrl);
      return;
    }
    let cancelled = false;
    void extractHeadAccessory(headAccSrc, baseGinger)
      .then((res) => {
        if (!cancelled) setExtractedHeadUrl(res.layerUrl);
      })
      .catch(() => {
        if (!cancelled) setExtractedHeadUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [headAccSrc, baseGinger]);

  // Вырезаем 3D-серёжки в слоте `УШИ` (поддерживает левое/правое/оба ушка)
  const earAccSrc = includeAccessories ? getEarAccessorySprite(equipped.ears) : null;
  const [extractedEarUrl, setExtractedEarUrl] = useState<string | null>(() =>
    earAccSrc ? (getCachedEarAccessory(earAccSrc, baseGinger, earringSide)?.layerUrl ?? null) : null,
  );

  useEffect(() => {
    if (!earAccSrc) {
      setExtractedEarUrl(null);
      return;
    }
    const cached = getCachedEarAccessory(earAccSrc, baseGinger, earringSide);
    if (cached?.layerUrl) {
      setExtractedEarUrl(cached.layerUrl);
      return;
    }
    let cancelled = false;
    void extractEarAccessory(earAccSrc, baseGinger, earringSide)
      .then((res) => {
        if (!cancelled) setExtractedEarUrl(res.layerUrl);
      })
      .catch(() => {
        if (!cancelled) setExtractedEarUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [earAccSrc, baseGinger, earringSide]);

  // --- z-15: Вырезанный на Canvas слой 3D-одежды (или вид со спины Thrasher Racing) ---
  const renderFittedGarment = () => {
    if (!includeGarment || !equipped.top) return null;
    const garmentCfg = getFittedGarmentConfig(equipped.top);
    if (!garmentCfg) return null;

    const off = cal.top;

    // Вид со спины в 3D-примерочной для Бордового Thrasher Racing
    if (isFlippedBack && garmentCfg.backSrc) {
      const anchor = PS2_LAYER_ANCHORS.thrasherRacingBack;
      return (
        <div
          data-testid={`layer-garment-${garmentCfg.id}`}
          className="pointer-events-none absolute z-[15]"
          style={{
            left: `${anchor.left + off.x}%`,
            top: `${anchor.top + off.y}%`,
            width: `${anchor.width * off.scale}%`,
            transform: 'translate(-50%, -50%) translateZ(3px)',
          }}
        >
          <img
            src={garmentCfg.backSrc}
            alt="Бордовый Thrasher Racing (спина)"
            draggable={false}
            style={{
              imageRendering: 'pixelated',
              filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.26))',
            }}
            className="ps1-pixel-target h-auto w-full object-contain select-none"
          />
        </div>
      );
    }

    if (!extractedGarmentUrl) return null;

    const hasCalShift = off.x !== 0 || off.y !== 0 || off.scale !== 1;
    const transformStr = hasCalShift
      ? `translate3d(${off.x}%, ${off.y}%, 3px) scale(${off.scale})${isFlippedBack ? ' scaleX(-1)' : ''}`
      : isFlippedBack
        ? 'translateZ(3px) scaleX(-1)'
        : 'translateZ(3px)';

    return (
      <div
        data-testid={`layer-garment-${garmentCfg.id}`}
        className="pointer-events-none absolute inset-0 z-[15]"
        style={{transform: transformStr}}
      >
        <img
          src={extractedGarmentUrl}
          alt={`Одежда котёнка: ${garmentCfg.id}`}
          draggable={false}
          style={{
            imageRendering: 'pixelated',
            filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.26))',
          }}
          className="ps1-pixel-target h-full w-full object-contain select-none"
        />
      </div>
    );
  };

  // --- z-16: ВСЕ украшения шеи (чокеры, подвески и цепи)
  // Строго ПОВЕРХ одежды (`z-15`), но строго ПОД слоем головы и подбородка (`z-18`)
  // с жёсткой обрезкой по каноническому контуру челюсти (`NECK_BELOW_JAW_CLIP_PATH`) ---
  const renderUnderChinChains = () => {
    if (!includeUnderChinChains || isFlippedBack || !equipped.neck) return null;

    const neckConfigMap: Record<
      string,
      {
        anchor: {left: number; top: number; width: number};
        src: string;
        alt: string;
        testId: string;
      }
    > = {
      heart_choker: {
        anchor: PS2_LAYER_ANCHORS.chokerHeart,
        src: ASSETS.items.heart_choker,
        alt: 'Чокер с сердечком',
        testId: 'layer-choker-heart',
      },
      spike_choker: {
        anchor: PS2_LAYER_ANCHORS.chokerRing,
        src: ASSETS.items.spike_choker,
        alt: 'Чёрный чокер с кольцом',
        testId: 'layer-choker-ring',
      },
      chain_layered_cross: {
        anchor: PS2_LAYER_ANCHORS.chainLayeredCross,
        src: ASSETS.items.chain_layered_cross,
        alt: 'Двойная цепь с замком и крестом',
        testId: 'layer-chain-layered-cross',
      },
      pendant_bee: {
        anchor: PS2_LAYER_ANCHORS.pendantBee,
        src: ASSETS.items.pendant_bee,
        alt: 'Серебряная подвеска-пчёлка',
        testId: 'layer-pendant-bee',
      },
      pendant_cord_stone: {
        anchor: PS2_LAYER_ANCHORS.pendantCordStone,
        src: ASSETS.items.pendant_cord_stone,
        alt: 'Чёрный шнурок с камнем',
        testId: 'layer-pendant-cord-stone',
      },
    };

    const neckCfg = neckConfigMap[equipped.neck];
    if (!neckCfg) return null;

    const off = cal.neck;

    return (
      <div
        data-testid="layer-neck-jaw-clip"
        className="pointer-events-none absolute inset-0 z-[16]"
        style={{
          clipPath: NECK_BELOW_JAW_CLIP_PATH,
          transform: 'translateZ(3.5px)',
        }}
      >
        <div
          data-testid={neckCfg.testId}
          className="pointer-events-none absolute flex items-center justify-center"
          style={{
            left: `${neckCfg.anchor.left + off.x}%`,
            top: `${neckCfg.anchor.top + off.y}%`,
            width: `${neckCfg.anchor.width * off.scale}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <img
            src={neckCfg.src}
            alt={neckCfg.alt}
            draggable={false}
            style={{imageRendering: 'pixelated'}}
            className="ps1-pixel-target h-auto w-full object-contain drop-shadow-[0_2px_2px_rgba(12,6,18,0.45)] select-none"
          />
        </div>
      </div>
    );
  };

  // --- z-35: Серьги (вырезанные 3D-серёжки + классические `cross_earrings`) ---
  const renderPs2Earrings = () => {
    if (!includeAccessories || !equipped.ears) return null;

    const off = cal.ears;

    // 3 новые вырезанные 3D-серёжки (`acc_earrings_cross`, `acc_earrings_hearts`, `acc_earrings_stars`)
    if (earAccSrc) {
      if (!extractedEarUrl) return null;
      const meta = EAR_ACCESSORY_META[equipped.ears] ?? {
        alt: '3D-серьги',
        testId: `layer-${equipped.ears}`,
      };
      const hasCalShift = off.x !== 0 || off.y !== 0 || off.scale !== 1;
      const transformStr = hasCalShift
        ? `translate3d(${off.x}%, ${off.y}%, 8px) scale(${off.scale})${isFlippedBack ? ' scaleX(-1)' : ''}`
        : isFlippedBack
          ? 'translateZ(8px) scaleX(-1)'
          : 'translateZ(8px)';

      return (
        <div
          data-testid={meta.testId}
          className="pointer-events-none absolute inset-0 z-[35]"
          style={{transform: transformStr}}
        >
          <img
            src={extractedEarUrl}
            alt={meta.alt}
            draggable={false}
            style={{
              imageRendering: 'pixelated',
              filter: 'drop-shadow(0 2px 3px rgba(15, 8, 24, 0.45))',
            }}
            className="ps1-pixel-target h-full w-full object-contain select-none"
          />
        </div>
      );
    }

    if (equipped.ears !== 'cross_earrings') return null;

    const anchor = PS2_LAYER_ANCHORS.earringCross;
    const widthPct = anchor.width * off.scale;
    const showLeft = earringSide === 'both' || earringSide === 'left';
    const showRight = earringSide === 'both' || earringSide === 'right';

    return (
      <>
        {showLeft && (
          <div
            data-testid="layer-earring-left"
            className="pointer-events-none absolute z-[35]"
            style={{
              left: `${anchor.leftX - off.x}%`,
              top: `${anchor.top + off.y}%`,
              width: `${widthPct}%`,
              transform: 'translate(-50%, -50%) translateZ(8px)',
            }}
          >
            <img
              src={ASSETS.items.cross_earrings}
              alt="Серьга с крестом (левая)"
              draggable={false}
              style={{imageRendering: 'pixelated'}}
              className="ps1-pixel-target h-auto w-full object-contain drop-shadow-[0_2px_3px_rgba(15,8,24,0.45)] select-none"
            />
          </div>
        )}
        {showRight && (
          <div
            data-testid="layer-earring-right"
            className="pointer-events-none absolute z-[35]"
            style={{
              left: `${anchor.rightX + off.x}%`,
              top: `${anchor.top + off.y}%`,
              width: `${widthPct}%`,
              transform: 'translate(-50%, -50%) translateZ(8px)',
            }}
          >
            <img
              src={ASSETS.items.cross_earrings}
              alt="Серьга с крестом (правая)"
              draggable={false}
              style={{imageRendering: 'pixelated'}}
              className="ps1-pixel-target h-auto w-full -scale-x-100 object-contain drop-shadow-[0_2px_3px_rgba(15,8,24,0.45)] select-none"
            />
          </div>
        )}
      </>
    );
  };

  // --- z-40: Реальные PS1-очки ---
  const renderPs2Glasses = () => {
    if (!includeAccessories || isFlippedBack) return null;
    const faceId = equipped.face ?? (equipped.head === 'y2k_glasses' ? 'y2k_glasses' : undefined);
    if (!faceId) return null;

    const glassesConfigMap: Record<
      string,
      {
        anchor: {left: number; top: number; width: number};
        src: string;
        alt: string;
        testId: string;
      }
    > = {
      y2k_glasses: {
        anchor: PS2_LAYER_ANCHORS.y2kGlasses,
        src: ASSETS.items.y2k_glasses,
        alt: 'Тёмные Y2K-очки',
        testId: 'layer-y2k-glasses',
      },
      glasses_pink_y2k: {
        anchor: PS2_LAYER_ANCHORS.glassesPinkY2k,
        src: ASSETS.items.glasses_pink_y2k,
        alt: 'Розовые Y2K-очки со звёздами',
        testId: 'layer-glasses-pink-y2k',
      },
      glasses_round_red: {
        anchor: PS2_LAYER_ANCHORS.glassesRoundRed,
        src: ASSETS.items.glasses_round_red,
        alt: 'Красные круглые ретро-очки',
        testId: 'layer-glasses-round-red',
      },
      glasses_square_black: {
        anchor: PS2_LAYER_ANCHORS.glassesSquareBlack,
        src: ASSETS.items.glasses_square_black,
        alt: 'Чёрные квадратные очки',
        testId: 'layer-glasses-square-black',
      },
    };

    const glassesCfg = glassesConfigMap[faceId];
    if (!glassesCfg) return null;

    const off = cal.face;

    return (
      <div
        data-testid={glassesCfg.testId}
        className="pointer-events-none absolute z-40 flex items-center justify-center"
        style={{
          left: `${glassesCfg.anchor.left + off.x}%`,
          top: `${glassesCfg.anchor.top + off.y}%`,
          width: `${glassesCfg.anchor.width * off.scale}%`,
          transform: 'translate(-50%, -50%) translateZ(9px)',
        }}
      >
        <img
          src={glassesCfg.src}
          alt={glassesCfg.alt}
          draggable={false}
          style={{imageRendering: 'pixelated'}}
          className="ps1-pixel-target h-auto w-full object-contain drop-shadow-[0_2px_2px_rgba(12,6,22,0.42)] select-none"
        />
      </div>
    );
  };

  // --- z-45: Головные уборы (4 вырезанных 3D-аксессуара головы + шапка / кепка) ---
  const renderPs2Headwear = () => {
    if (!includeAccessories || !equipped.head) return null;

    const off = cal.head;

    // 4 вырезанных 3D-аксессуара головы: Ободок-Сердечки, Цветочный венок, Нимб Первой Плойки, Корона 1999
    if (headAccSrc) {
      if (!extractedHeadUrl) return null;
      const meta = HEAD_ACCESSORY_META[equipped.head] ?? {
        alt: 'Головной аксессуар',
        testId: `layer-${equipped.head}`,
      };
      const baseOff = getHeadAccessoryOffset(equipped.head);
      const totalX = baseOff.x + off.x;
      const totalY = baseOff.y + off.y;
      const totalScale = baseOff.scale * off.scale;
      const hasCalShift = totalX !== 0 || totalY !== 0 || totalScale !== 1;
      const transformStr = hasCalShift
        ? `translate3d(${totalX}%, ${totalY}%, 10px) scale(${totalScale})${isFlippedBack ? ' scaleX(-1)' : ''}`
        : isFlippedBack
          ? 'translateZ(10px) scaleX(-1)'
          : 'translateZ(10px)';

      return (
        <div
          data-testid={meta.testId}
          className="pointer-events-none absolute inset-0 z-[45]"
          style={{transform: transformStr}}
        >
          <img
            src={extractedHeadUrl}
            alt={meta.alt}
            draggable={false}
            style={{
              imageRendering: 'pixelated',
              filter: meta.glowFilter,
            }}
            className={`ps1-pixel-target h-full w-full object-contain select-none ${meta.floatClass ?? ''}`}
          />
        </div>
      );
    }

    if (equipped.head !== 'winter_beanie' && equipped.head !== 'black_cap') return null;

    const isCap = equipped.head === 'black_cap';
    const anchor = isCap ? PS2_LAYER_ANCHORS.blackCap : PS2_LAYER_ANCHORS.winterBeanie;
    const src = isCap ? ASSETS.items.black_cap : ASSETS.items.winter_beanie;
    const alt = isCap ? 'Чёрная кепка назад' : 'Зимняя шапка из Муррграда';
    const testId = isCap ? 'layer-black-cap' : 'layer-winter-beanie';

    return (
      <div
        data-testid={testId}
        className="pointer-events-none absolute z-[45] flex items-center justify-center"
        style={{
          left: `${anchor.left + off.x}%`,
          top: `${anchor.top + off.y}%`,
          width: `${anchor.width * off.scale}%`,
          transform: `translate(-50%, -50%) translateZ(10px)${isFlippedBack ? ' scaleX(-1)' : ''}`,
        }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{imageRendering: 'pixelated'}}
          className="ps1-pixel-target h-auto w-full object-contain drop-shadow-[0_2px_3px_rgba(15,8,24,0.38)] select-none"
        />
      </div>
    );
  };

  const renderMythicAuraBack = () => {
    if (!includeAuraBack || equipped.special !== 'mythic_prism_aura') return null;
    return <MythicPrismAuraBack />;
  };

  const renderMythicAuraFront = () => {
    if (!includeAuraFront || equipped.special !== 'mythic_holo_crystal') return null;
    return <MythicHoloCrystalFloat />;
  };

  const containerZClass =
    layerGroup === 'auraBack'
      ? 'z-[8]'
      : layerGroup === 'garment'
        ? 'z-[15]'
        : layerGroup === 'underChinChains'
          ? 'z-[16]'
          : layerGroup === 'auraFront'
            ? 'z-[46]'
            : 'z-30';

  return (
    <div className={`kitten-3d-preserve pointer-events-none absolute inset-0 ${containerZClass}`}>
      {renderMythicAuraBack()}
      {renderFittedGarment()}
      {renderUnderChinChains()}
      {renderPs2Earrings()}
      {renderPs2Glasses()}
      {renderPs2Headwear()}
      {renderMythicAuraFront()}
    </div>
  );
});
