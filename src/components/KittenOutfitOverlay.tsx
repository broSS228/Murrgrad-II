import React from 'react';
import {
  ASSETS,
  getFittedGarmentConfig,
  PS2_LAYER_ANCHORS,
} from '../config/assets';
import type {EarringSide, EquippedItems, LayerCalibrationMap} from '../game/gameLogic';
import {useGameStore} from '../store/useGameStore';

import {
  MythicCyberCrownCanvas,
  MythicPrismAuraBack,
  MythicPrismAuraFront,
  MythicPs1Halo,
} from './MythicVisuals';

export type OutfitLayerGroup =
  | 'all'
  | 'auraBack'
  | 'garment'
  | 'underChinChains'
  | 'accessories'
  | 'auraFront';

const UNDER_CHIN_CHAIN_IDS = new Set<string>([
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
   * - `garment` (z-15): вырезанный на Canvas слой 3D-одежды (`top`)
   * - `underChinChains` (z-16): цепи и подвески (`chain_layered_cross`, `pendant_bee`, `pendant_cord_stone`)
   *   строго поверх одежды (`z-15`), но строго ПОД слоем головы и подбородка (`z-18`)
   * - `accessories` (z-30..z-45): чокеры (`z-30`), `ears` (`z-35`), `face` (`z-40`), `head` (`z-45`)
   */
  layerGroup?: OutfitLayerGroup;
  /** Предвырезанный dataURL для 3D-одежды из `extractFittedGarment` */
  extractedGarmentUrl?: string | null;
}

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

  const includeAuraBack = layerGroup === 'all' || layerGroup === 'auraBack';
  const includeGarment = layerGroup === 'all' || layerGroup === 'garment';
  const includeUnderChinChains = layerGroup === 'all' || layerGroup === 'underChinChains';
  const includeAccessories = layerGroup === 'all' || layerGroup === 'accessories';
  const includeAuraFront = layerGroup === 'all' || layerGroup === 'auraFront';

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

  // --- z-16: Подвески и цепи (`chain_layered_cross`, `pendant_bee`, `pendant_cord_stone`)
  // Строго ПОВЕРХ одежды (`z-15`), но строго ПОД слоем головы и подбородка (`z-18`),
  // чтобы верхние концы дуги физически уходили за челюсть и щёки котёнка ---
  const renderUnderChinChains = () => {
    if (!includeUnderChinChains || isFlippedBack || !equipped.neck) return null;

    const chainConfigMap: Record<
      string,
      {
        anchor: {left: number; top: number; width: number};
        src: string;
        alt: string;
        testId: string;
      }
    > = {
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

    const chainCfg = chainConfigMap[equipped.neck];
    if (!chainCfg) return null;

    const off = cal.neck;

    return (
      <div
        data-testid={chainCfg.testId}
        className="pointer-events-none absolute z-[16] flex items-center justify-center"
        style={{
          left: `${chainCfg.anchor.left + off.x}%`,
          top: `${chainCfg.anchor.top + off.y}%`,
          width: `${chainCfg.anchor.width * off.scale}%`,
          transform: 'translate(-50%, -50%) translateZ(3.5px)',
        }}
      >
        <img
          src={chainCfg.src}
          alt={chainCfg.alt}
          draggable={false}
          style={{imageRendering: 'pixelated'}}
          className="ps1-pixel-target h-auto w-full object-contain drop-shadow-[0_2px_2px_rgba(12,6,18,0.45)] select-none"
        />
      </div>
    );
  };

  // --- z-30: Реальные PS1-чокеры (`choker-ring.png` и `choker-heart.png`) ---
  const renderPs2Choker = () => {
    if (!includeAccessories || isFlippedBack || !equipped.neck) return null;
    if (equipped.neck !== 'spike_choker' && equipped.neck !== 'heart_choker') return null;

    const isHeart = equipped.neck === 'heart_choker';
    const anchor = isHeart ? PS2_LAYER_ANCHORS.chokerHeart : PS2_LAYER_ANCHORS.chokerRing;
    const src = isHeart ? ASSETS.items.heart_choker : ASSETS.items.spike_choker;
    const alt = isHeart ? 'Чокер с сердечком' : 'Чёрный чокер с кольцом';
    const testId = isHeart ? 'layer-choker-heart' : 'layer-choker-ring';
    const off = cal.neck;

    return (
      <div
        data-testid={testId}
        className="pointer-events-none absolute z-30 flex items-center justify-center"
        style={{
          left: `${anchor.left + off.x}%`,
          top: `${anchor.top + off.y}%`,
          width: `${anchor.width * off.scale}%`,
          transform: 'translate(-50%, -50%) translateZ(7px)',
        }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          style={{imageRendering: 'pixelated'}}
          className="ps1-pixel-target h-auto w-full object-contain drop-shadow-[0_2px_2px_rgba(12,6,18,0.45)] select-none"
        />
      </div>
    );
  };

  // --- z-35: Серьги с крестами (`earring-cross.png`, аккуратно по внешнему краю ушек) ---
  const renderPs2Earrings = () => {
    if (!includeAccessories || equipped.ears !== 'cross_earrings') return null;
    const anchor = PS2_LAYER_ANCHORS.earringCross;
    const off = cal.ears;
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

  // --- z-40: Реальные PS1-очки (`y2k_glasses`, `glasses_pink_y2k`, `glasses_round_red`, `glasses_square_black`) ---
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

  // --- z-45: Головные уборы (`winter-beanie.png`, `black-cap.png` и мифические PS1-артефакты) ---
  const renderPs2Headwear = () => {
    if (!includeAccessories || !equipped.head) return null;

    const off = cal.head;

    if (equipped.head === 'mythic_ps1_halo') {
      return (
        <div
          className="pointer-events-none absolute z-[45] flex items-center justify-center"
          style={{
            left: `${50 + off.x}%`,
            top: `${9 + off.y}%`,
            width: `${44 * off.scale}%`,
            height: `${22 * off.scale}%`,
            transform: 'translate(-50%, -50%) translateZ(10px)',
          }}
        >
          <MythicPs1Halo />
        </div>
      );
    }

    if (equipped.head === 'mythic_cyber_crown') {
      return (
        <div
          data-testid="layer-mythic-cyber-crown"
          className="pointer-events-none absolute z-[45] flex items-center justify-center"
          style={{
            left: `${50 + off.x}%`,
            top: `${14.5 + off.y}%`,
            width: `${34 * off.scale}%`,
            transform: `translate(-50%, -50%) translateZ(10px)${isFlippedBack ? ' scaleX(-1)' : ''}`,
          }}
        >
          <MythicCyberCrownCanvas className="h-auto w-full" />
        </div>
      );
    }

    if (equipped.head === 'valentine_heart_headband') {
      return (
        <div
          data-testid="layer-valentine-heart-headband"
          className="pointer-events-none absolute z-[45] flex items-center justify-center"
          style={{
            left: `${50 + off.x}%`,
            top: `${13.2 + off.y}%`,
            width: `${38 * off.scale}%`,
            transform: `translate(-50%, -50%) translateZ(10px)${isFlippedBack ? ' scaleX(-1)' : ''}`,
          }}
        >
          <svg
            viewBox="0 0 36 24"
            shapeRendering="crispEdges"
            aria-label="Ободок-Сердечки"
            className="h-auto w-full drop-shadow-[0_2px_4px_rgba(255,77,166,0.65)]"
          >
            {/* Тёмный контур дуги ободка */}
            <rect x="6" y="14" width="24" height="4" fill="#2c0e22" />
            <rect x="4" y="16" width="5" height="6" fill="#2c0e22" />
            <rect x="27" y="16" width="5" height="6" fill="#2c0e22" />
            {/* Глянцевый розовый корпус ободка */}
            <rect x="7" y="15" width="22" height="2" fill="#ff4da6" />
            <rect x="5" y="17" width="3" height="4" fill="#d9267a" />
            <rect x="28" y="17" width="3" height="4" fill="#d9267a" />
            <rect x="9" y="14" width="18" height="1" fill="#ff9ad5" />
            {/* Пружинки-антеннки */}
            <rect x="11" y="10" width="2" height="5" fill="#ffd1eb" />
            <rect x="23" y="10" width="2" height="5" fill="#ffd1eb" />
            {/* Левое пиксельное сердечко */}
            <rect x="7" y="2" width="3" height="2" fill="#ff4da6" />
            <rect x="12" y="2" width="3" height="2" fill="#ff4da6" />
            <rect x="6" y="4" width="10" height="3" fill="#ff69b4" />
            <rect x="8" y="7" width="6" height="2" fill="#ff4da6" />
            <rect x="10" y="9" width="2" height="2" fill="#d9267a" />
            <rect x="8" y="3" width="2" height="1" fill="#ffd1eb" />
            <rect x="7" y="4" width="1" height="1" fill="#ffffff" />
            {/* Правое пиксельное сердечко */}
            <rect x="21" y="2" width="3" height="2" fill="#ff4da6" />
            <rect x="26" y="2" width="3" height="2" fill="#ff4da6" />
            <rect x="20" y="4" width="10" height="3" fill="#ff69b4" />
            <rect x="22" y="7" width="6" height="2" fill="#ff4da6" />
            <rect x="24" y="9" width="2" height="2" fill="#d9267a" />
            <rect x="22" y="3" width="2" height="1" fill="#ffd1eb" />
            <rect x="21" y="4" width="1" height="1" fill="#ffffff" />
            {/* Крошечный золотой бантик в центре дуги */}
            <rect x="16" y="13" width="4" height="3" fill="#ffd1eb" />
            <rect x="17" y="14" width="2" height="1" fill="#ff4da6" />
          </svg>
        </div>
      );
    }

    if (equipped.head === 'march8_flower_crown') {
      return (
        <div
          data-testid="layer-march8-flower-crown"
          className="pointer-events-none absolute z-[45] flex items-center justify-center"
          style={{
            left: `${50 + off.x}%`,
            top: `${16.5 + off.y}%`,
            width: `${40 * off.scale}%`,
            transform: `translate(-50%, -50%) translateZ(10px)${isFlippedBack ? ' scaleX(-1)' : ''}`,
          }}
        >
          <svg
            viewBox="0 0 40 22"
            shapeRendering="crispEdges"
            aria-label="Цветочный венок 8 Марта"
            className="h-auto w-full drop-shadow-[0_2px_4px_rgba(15,45,41,0.55)]"
          >
            {/* Мятно-изумрудная основа венка и листочки */}
            <rect x="4" y="12" width="32" height="5" fill="#0f2d29" />
            <rect x="2" y="14" width="5" height="4" fill="#0f2d29" />
            <rect x="33" y="14" width="5" height="4" fill="#0f2d29" />
            <rect x="5" y="13" width="30" height="3" fill="#1d9a7c" />
            <rect x="7" y="12" width="26" height="2" fill="#5de8c5" />
            <rect x="3" y="15" width="4" height="2" fill="#34d399" />
            <rect x="33" y="15" width="4" height="2" fill="#34d399" />
            {/* Дополнительные мятные лепестки */}
            <rect x="9" y="16" width="3" height="2" fill="#5de8c5" />
            <rect x="28" y="16" width="3" height="2" fill="#5de8c5" />
            <rect x="18" y="16" width="4" height="2" fill="#34d399" />
            {/* Левый розовый тюльпан */}
            <rect x="5" y="6" width="7" height="6" fill="#be185d" />
            <rect x="6" y="7" width="5" height="4" fill="#ff6aa9" />
            <rect x="6" y="5" width="2" height="2" fill="#ff8fb8" />
            <rect x="10" y="5" width="2" height="2" fill="#ff8fb8" />
            <rect x="7" y="7" width="2" height="1" fill="#ffe4f0" />
            {/* Центральный крупный тюльпан */}
            <rect x="16" y="4" width="8" height="7" fill="#be185d" />
            <rect x="17" y="5" width="6" height="5" fill="#ff4d94" />
            <rect x="17" y="3" width="2" height="2" fill="#ff8fb8" />
            <rect x="21" y="3" width="2" height="2" fill="#ff8fb8" />
            <rect x="19" y="4" width="2" height="2" fill="#ffe4f0" />
            <rect x="19" y="7" width="2" height="2" fill="#fde047" />
            {/* Правый розовый тюльпан */}
            <rect x="28" y="6" width="7" height="6" fill="#be185d" />
            <rect x="29" y="7" width="5" height="4" fill="#ff6aa9" />
            <rect x="29" y="5" width="2" height="2" fill="#ff8fb8" />
            <rect x="33" y="5" width="2" height="2" fill="#ff8fb8" />
            <rect x="30" y="7" width="2" height="1" fill="#ffe4f0" />
            {/* Белые пиксельные ромашки между тюльпанами */}
            <rect x="12" y="9" width="4" height="4" fill="#fff7fb" />
            <rect x="13" y="10" width="2" height="2" fill="#fde047" />
            <rect x="24" y="9" width="4" height="4" fill="#fff7fb" />
            <rect x="25" y="10" width="2" height="2" fill="#fde047" />
          </svg>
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
    if (!includeAuraFront || equipped.special !== 'mythic_prism_aura') return null;
    return <MythicPrismAuraFront />;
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
      {renderPs2Choker()}
      {renderPs2Earrings()}
      {renderPs2Glasses()}
      {renderPs2Headwear()}
      {renderMythicAuraFront()}
    </div>
  );
});
