import {
  ASSETS,
  getEarAccessorySprite,
  getEyePreset,
  getFittedGarmentConfig,
  getHeadAccessoryOffset,
  getHeadAccessorySprite,
  PS2_LAYER_ANCHORS,
  PS2_STATIC_ASSETS,
  resolveKittenSprite,
  type FittedGarmentConfig,
} from '../config/assets';
import {isUnderChinChain} from '../components/KittenOutfitOverlay';
import type {
  EarringSide,
  EquippedItems,
  KittenAppearance,
  LayerCalibrationMap,
} from '../game/gameLogic';
import {
  compositeKittenWithGarment,
  extractEarAccessory,
  extractFittedGarment,
  extractHeadAccessory,
  JAW_CONTOUR_POINTS,
  prepareBaseKittenTexture,
} from './garmentExtractor';
import {getPreloadedImage} from './assetPreloader';

export interface PolaroidPhotoResult {
  dataUrl: string;
  blob: Blob | null;
  filename: string;
}

export interface RenderWardrobePolaroidParams {
  equipped: EquippedItems;
  appearance: KittenAppearance;
  calibration: LayerCalibrationMap;
  gameDate: Date;
  isFlippedBack?: boolean;
}

export interface PhotoBoothAnchoredAsset {
  src: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  mirrorX?: boolean;
}

const UNDER_CHIN_CHAIN_CONFIG: Readonly<Record<string, PhotoBoothAnchoredAsset>> = {
  chain_layered_cross: {
    src: ASSETS.items.chain_layered_cross,
    leftPct: PS2_LAYER_ANCHORS.chainLayeredCross.left,
    topPct: PS2_LAYER_ANCHORS.chainLayeredCross.top,
    widthPct: PS2_LAYER_ANCHORS.chainLayeredCross.width,
  },
  pendant_bee: {
    src: ASSETS.items.pendant_bee,
    leftPct: PS2_LAYER_ANCHORS.pendantBee.left,
    topPct: PS2_LAYER_ANCHORS.pendantBee.top,
    widthPct: PS2_LAYER_ANCHORS.pendantBee.width,
  },
  pendant_cord_stone: {
    src: ASSETS.items.pendant_cord_stone,
    leftPct: PS2_LAYER_ANCHORS.pendantCordStone.left,
    topPct: PS2_LAYER_ANCHORS.pendantCordStone.top,
    widthPct: PS2_LAYER_ANCHORS.pendantCordStone.width,
  },
};

const CHOKER_CONFIG: Readonly<Record<string, PhotoBoothAnchoredAsset>> = {
  heart_choker: {
    src: ASSETS.items.heart_choker,
    leftPct: PS2_LAYER_ANCHORS.chokerHeart.left,
    topPct: PS2_LAYER_ANCHORS.chokerHeart.top,
    widthPct: PS2_LAYER_ANCHORS.chokerHeart.width,
  },
  spike_choker: {
    src: ASSETS.items.spike_choker,
    leftPct: PS2_LAYER_ANCHORS.chokerRing.left,
    topPct: PS2_LAYER_ANCHORS.chokerRing.top,
    widthPct: PS2_LAYER_ANCHORS.chokerRing.width,
  },
};

const GLASSES_CONFIG: Readonly<Record<string, PhotoBoothAnchoredAsset>> = {
  y2k_glasses: {
    src: ASSETS.items.y2k_glasses,
    leftPct: PS2_LAYER_ANCHORS.y2kGlasses.left,
    topPct: PS2_LAYER_ANCHORS.y2kGlasses.top,
    widthPct: PS2_LAYER_ANCHORS.y2kGlasses.width,
  },
  glasses_pink_y2k: {
    src: ASSETS.items.glasses_pink_y2k,
    leftPct: PS2_LAYER_ANCHORS.glassesPinkY2k.left,
    topPct: PS2_LAYER_ANCHORS.glassesPinkY2k.top,
    widthPct: PS2_LAYER_ANCHORS.glassesPinkY2k.width,
  },
  glasses_round_red: {
    src: ASSETS.items.glasses_round_red,
    leftPct: PS2_LAYER_ANCHORS.glassesRoundRed.left,
    topPct: PS2_LAYER_ANCHORS.glassesRoundRed.top,
    widthPct: PS2_LAYER_ANCHORS.glassesRoundRed.width,
  },
  glasses_square_black: {
    src: ASSETS.items.glasses_square_black,
    leftPct: PS2_LAYER_ANCHORS.glassesSquareBlack.left,
    topPct: PS2_LAYER_ANCHORS.glassesSquareBlack.top,
    widthPct: PS2_LAYER_ANCHORS.glassesSquareBlack.width,
  },
};

const HEAD_ANCHORED_CONFIG: Readonly<Record<string, PhotoBoothAnchoredAsset>> = {
  winter_beanie: {
    src: ASSETS.items.winter_beanie,
    leftPct: PS2_LAYER_ANCHORS.winterBeanie.left,
    topPct: PS2_LAYER_ANCHORS.winterBeanie.top,
    widthPct: PS2_LAYER_ANCHORS.winterBeanie.width,
  },
  black_cap: {
    src: ASSETS.items.black_cap,
    leftPct: PS2_LAYER_ANCHORS.blackCap.left,
    topPct: PS2_LAYER_ANCHORS.blackCap.top,
    widthPct: PS2_LAYER_ANCHORS.blackCap.width,
  },
};

/**
 * Единый детерминированный резолвер слоёв фотобудки, синхронизированный с `KittenCharacter` и `KittenOutfitOverlay`.
 * Вынесен как чистая функция для unit-тестирования соответствия всех ID каталога и якорей.
 */
export function resolvePhotoBoothLayerPlan(
  equipped: EquippedItems,
  appearance: Pick<KittenAppearance, 'furPresetId' | 'customFurColor'>,
  isFlippedBack = false,
): {
  auraBackSrc: string | null;
  auraFrontSrc: string | null;
  extractedGarment: FittedGarmentConfig | null;
  usesBackGarmentOverlay: boolean;
  backGarmentOverlay: PhotoBoothAnchoredAsset | null;
  shouldClipHeadChin: boolean;
  mirrorBaseBody: boolean;
  useRealGingerBackSprite: boolean;
  underChinChain: PhotoBoothAnchoredAsset | null;
  choker: PhotoBoothAnchoredAsset | null;
  glasses: PhotoBoothAnchoredAsset | null;
  extractedHeadSrc: string | null;
  anchoredHead: PhotoBoothAnchoredAsset | null;
  extractedEarSrc: string | null;
  useCrossEarrings: boolean;
} {
  const fitted = getFittedGarmentConfig(equipped.top);
  const usesBackGarmentOverlay = Boolean(isFlippedBack && fitted?.backSrc);
  const extractedGarment = fitted && !usesBackGarmentOverlay ? fitted : null;
  const useRealGingerBackSprite = Boolean(
    isFlippedBack &&
      appearance.furPresetId === 'ginger' &&
      !appearance.customFurColor,
  );
  const mirrorBaseBody = Boolean(isFlippedBack && !useRealGingerBackSprite);

  const faceId = equipped.face ?? (equipped.head === 'y2k_glasses' ? 'y2k_glasses' : undefined);
  const underChinChain =
    !isFlippedBack && equipped.neck && isUnderChinChain(equipped.neck)
      ? (UNDER_CHIN_CHAIN_CONFIG[equipped.neck] ?? null)
      : null;
  const choker =
    !isFlippedBack && equipped.neck ? (CHOKER_CONFIG[equipped.neck] ?? null) : null;

  return {
    auraBackSrc: equipped.special === 'mythic_prism_aura' ? ASSETS.items.mythic_prism_aura : null,
    auraFrontSrc:
      equipped.special === 'mythic_holo_crystal' ? ASSETS.items.mythic_holo_crystal : null,
    extractedGarment,
    usesBackGarmentOverlay,
    backGarmentOverlay:
      usesBackGarmentOverlay && fitted?.backSrc
        ? {
            src: fitted.backSrc,
            leftPct: PS2_LAYER_ANCHORS.thrasherRacingBack.left,
            topPct: PS2_LAYER_ANCHORS.thrasherRacingBack.top,
            widthPct: PS2_LAYER_ANCHORS.thrasherRacingBack.width,
          }
        : null,
    shouldClipHeadChin: Boolean(
      !isFlippedBack && (Boolean(extractedGarment) || Boolean(underChinChain) || Boolean(choker)),
    ),
    mirrorBaseBody,
    useRealGingerBackSprite,
    underChinChain,
    choker,
    glasses: !isFlippedBack && faceId ? (GLASSES_CONFIG[faceId] ?? null) : null,
    extractedHeadSrc: getHeadAccessorySprite(equipped.head),
    anchoredHead: equipped.head ? (HEAD_ANCHORED_CONFIG[equipped.head] ?? null) : null,
    extractedEarSrc: getEarAccessorySprite(equipped.ears),
    useCrossEarrings: equipped.ears === 'cross_earrings',
  };
}

export function formatPolaroidDateStamp(date: Date): string {
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const dd = String(safe.getDate()).padStart(2, '0');
  const mm = String(safe.getMonth() + 1).padStart(2, '0');
  const yyyy = String(safe.getFullYear());
  return `${dd}.${mm}.${yyyy}`;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  const preloaded = getPreloadedImage(src);
  if (preloaded && preloaded.complete && preloaded.naturalWidth > 0) {
    return Promise.resolve(preloaded);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

async function tryLoadImg(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try {
    return await loadImg(src);
  } catch {
    return null;
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  alignX = 0.5,
  alignY = 0.6,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = Math.max(0, (iw - sw) * alignX);
  const sy = Math.max(0, (ih - sh) * alignY);
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawAnchoredSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxSize: number,
  anchor: {leftPct: number; topPct: number; widthPct: number; rotateDeg?: number; mirrorX?: boolean},
  cal: {x: number; y: number; scale: number},
): void {
  const cx = boxX + ((anchor.leftPct + cal.x) / 100) * boxSize;
  const cy = boxY + ((anchor.topPct + cal.y) / 100) * boxSize;
  const w = (anchor.widthPct / 100) * boxSize * cal.scale;
  const aspect = img.naturalHeight && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
  const h = w * aspect;

  ctx.save();
  ctx.translate(cx, cy);
  if (anchor.rotateDeg) {
    ctx.rotate((anchor.rotateDeg * Math.PI) / 180);
  }
  if (anchor.mirrorX) {
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawFullBoxSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxSize: number,
  cal: {x: number; y: number; scale: number},
  mirrorX = false,
): void {
  const cx = boxX + boxSize / 2 + (cal.x / 100) * boxSize;
  const cy = boxY + boxSize / 2 + (cal.y / 100) * boxSize;
  const drawSize = boxSize * cal.scale;

  ctx.save();
  ctx.translate(cx, cy);
  if (mirrorX) {
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
}

function drawPrismAuraFallback(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius);
  grad.addColorStop(0, 'rgba(253,224,71,0.55)');
  grad.addColorStop(0.35, 'rgba(232,121,249,0.52)');
  grad.addColorStop(0.68, 'rgba(56,189,248,0.34)');
  grad.addColorStop(1, 'rgba(168,85,247,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHoloCrystalFallback(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  const grad = ctx.createLinearGradient(0, -size, 0, size);
  grad.addColorStop(0, '#a5f3fc');
  grad.addColorStop(0.5, '#e879f9');
  grad.addColorStop(1, '#fde047');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.62, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.62, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Рендерит квадратный Полароид «Муррград 99» на `<canvas>` с текущим образом котёнка
 * на фоне 3D-подиума шкафа, подписью и датой-штампом.
 */
export async function renderWardrobePolaroid({
  equipped,
  appearance,
  calibration,
  gameDate,
  isFlippedBack = false,
}: RenderWardrobePolaroidParams): Promise<PolaroidPhotoResult> {
  const CARD_W = 900;
  const CARD_H = 1040;
  const PAD = 40;
  const PHOTO_SIZE = CARD_W - PAD * 2; // 820×820 квадратное окно

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const plan = resolvePhotoBoothLayerPlan(equipped, appearance, isFlippedBack);

  // 1. Белая тёплая рамка Полароида
  ctx.fillStyle = '#f6f1e7';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = '#d6c8e8';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, CARD_W - 6, CARD_H - 6);

  // 2. Квадратное фото-окно с фоном 3D-подиума
  ctx.save();
  ctx.beginPath();
  ctx.rect(PAD, PAD, PHOTO_SIZE, PHOTO_SIZE);
  ctx.clip();

  ctx.fillStyle = '#12091f';
  ctx.fillRect(PAD, PAD, PHOTO_SIZE, PHOTO_SIZE);

  const stageImg = await tryLoadImg(ASSETS.wardrobe.stageBg);
  if (stageImg) {
    ctx.imageSmoothingEnabled = false;
    drawCoverImage(ctx, stageImg, PAD, PAD, PHOTO_SIZE, PHOTO_SIZE, 0.5, 0.6);
  }

  // Область котёнка на подиуме
  const kittenSize = Math.round(PHOTO_SIZE * 0.78);
  const kittenX = Math.round(PAD + (PHOTO_SIZE - kittenSize) / 2);
  const kittenY = Math.round(PAD + PHOTO_SIZE * 0.84 - kittenSize);

  // Мягкая контактная тень под лапами
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(
    PAD + PHOTO_SIZE / 2,
    kittenY + kittenSize * 0.94,
    kittenSize * 0.24,
    kittenSize * 0.04,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  // z-8: Реальная 3D-аура позади котёнка (`mythic_prism_aura`)
  if (plan.auraBackSrc) {
    const auraImg = await tryLoadImg(plan.auraBackSrc);
    if (auraImg) {
      const auraSize = kittenSize * 1.26;
      const auraX = kittenX + (kittenSize - auraSize) / 2;
      const auraY = kittenY + (kittenSize - auraSize) / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(232, 121, 249, 0.72)';
      ctx.shadowBlur = 18;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(auraImg, auraX, auraY, auraSize, auraSize);
      ctx.restore();
    } else {
      drawPrismAuraFallback(
        ctx,
        PAD + PHOTO_SIZE / 2,
        kittenY + kittenSize * 0.52,
        kittenSize * 0.44,
      );
    }
  }

  // z-10: Базовый спрайт тела (ВСЕГДА окрас + кастомная шерсть + попиксельные глаза + защита от дыр)
  const resolved = resolveKittenSprite('normal', equipped, {}, appearance.furPresetId);
  const leftEyePreset = getEyePreset(appearance.leftEyeColor);
  const rightEyePreset = getEyePreset(
    appearance.heterochromia ? appearance.rightEyeColor : appearance.leftEyeColor,
  );
  const rawBodySrc = plan.useRealGingerBackSprite
    ? PS2_STATIC_ASSETS.catTurn180
    : appearance.customFurColor
      ? PS2_STATIC_ASSETS.kittenWhite
      : resolved.src;

  let bodySrc = rawBodySrc;
  try {
    bodySrc = await prepareBaseKittenTexture({
      furId: appearance.furPresetId,
      baseSrc: rawBodySrc,
      customFurColor: plan.useRealGingerBackSprite ? null : appearance.customFurColor,
      leftEyeId: leftEyePreset.id,
      leftEyeHex: leftEyePreset.hex,
      rightEyeId: rightEyePreset.id,
      rightEyeHex: rightEyePreset.hex,
      skipEyeRecolor: isFlippedBack,
    });
  } catch {
    bodySrc = rawBodySrc;
  }

  const bodyImg = await tryLoadImg(bodySrc);

  // z-10 + z-15: При стандартной калибровке `top` склеиваем `базовый кот + ВЕРХ` на одном `<canvas>`
  // с подрезкой выпирающих боков/штанин/ступней базового котёнка (1-в-1 с `KittenCharacter.tsx`).
  const isDefaultTopCal =
    !calibration.top ||
    (calibration.top.x === 0 && calibration.top.y === 0 && calibration.top.scale === 1);

  let drewCompositedBody = false;
  if (!plan.backGarmentOverlay && plan.extractedGarment && isDefaultTopCal) {
    try {
      const garmentOpts = {
        coversLegs: plan.extractedGarment.coversLegs,
        shortSleeves: plan.extractedGarment.shortSleeves,
        coversFeet: plan.extractedGarment.coversFeet,
        isTankTop: plan.extractedGarment.isTankTop,
        alignTransform: plan.extractedGarment.alignTransform,
      };
      const garmentUrl = await extractFittedGarment(
        plan.extractedGarment.dressedSrc,
        PS2_STATIC_ASSETS.kittenGinger,
        garmentOpts,
      );
      const compositedUrl = await compositeKittenWithGarment(bodySrc, garmentUrl, garmentOpts);
      const compositedImg = await tryLoadImg(compositedUrl);
      if (compositedImg) {
        drawFullBoxSprite(
          ctx,
          compositedImg,
          kittenX,
          kittenY,
          kittenSize,
          {x: 0, y: 0, scale: 1},
          plan.mirrorBaseBody,
        );
        drewCompositedBody = true;
      }
    } catch {
      drewCompositedBody = false;
    }
  }

  if (!drewCompositedBody) {
    if (bodyImg) {
      drawFullBoxSprite(
        ctx,
        bodyImg,
        kittenX,
        kittenY,
        kittenSize,
        {x: 0, y: 0, scale: 1},
        plan.mirrorBaseBody,
      );
    }

    // z-15: Канонически выровненный и вырезанный слой одежды `ВЕРХ` (или спинка Thrasher Racing)
    if (plan.backGarmentOverlay) {
      const backImg = await tryLoadImg(plan.backGarmentOverlay.src);
      if (backImg) {
        drawAnchoredSprite(
          ctx,
          backImg,
          kittenX,
          kittenY,
          kittenSize,
          plan.backGarmentOverlay,
          calibration.top,
        );
      }
    } else if (plan.extractedGarment) {
      try {
        const garmentUrl = await extractFittedGarment(
          plan.extractedGarment.dressedSrc,
          PS2_STATIC_ASSETS.kittenGinger,
          {
            coversLegs: plan.extractedGarment.coversLegs,
            shortSleeves: plan.extractedGarment.shortSleeves,
            coversFeet: plan.extractedGarment.coversFeet,
            isTankTop: plan.extractedGarment.isTankTop,
            alignTransform: plan.extractedGarment.alignTransform,
          },
        );
        const garmentImg = await tryLoadImg(garmentUrl);
        if (garmentImg) {
          drawFullBoxSprite(
            ctx,
            garmentImg,
            kittenX,
            kittenY,
            kittenSize,
            calibration.top,
            isFlippedBack,
          );
        }
      } catch {
        // Ignore optional extraction failure
      }
    }
  }

  // z-16: ВСЕ украшения шеи (чокеры, подвески и цепи) — строго поверх одежды (`z-15`),
  // но строго ПОД слоем головы и подбородка (`z-18`), с жёстким клиппингом ниже контура челюсти!
  const activeNeckAsset = plan.underChinChain ?? plan.choker;
  if (activeNeckAsset) {
    const neckImg = await tryLoadImg(activeNeckAsset.src);
    if (neckImg) {
      ctx.save();
      ctx.beginPath();
      const [firstX, firstY] = JAW_CONTOUR_POINTS[0];
      ctx.moveTo(kittenX + (firstX / 100) * kittenSize, kittenY + (firstY / 100) * kittenSize);
      for (let i = 1; i < JAW_CONTOUR_POINTS.length; i++) {
        const [px, py] = JAW_CONTOUR_POINTS[i];
        ctx.lineTo(kittenX + (px / 100) * kittenSize, kittenY + (py / 100) * kittenSize);
      }
      ctx.lineTo(kittenX + kittenSize, kittenY + kittenSize);
      ctx.lineTo(kittenX, kittenY + kittenSize);
      ctx.closePath();
      ctx.clip();
      drawAnchoredSprite(
        ctx,
        neckImg,
        kittenX,
        kittenY,
        kittenSize,
        activeNeckAsset,
        calibration.neck,
      );
      ctx.restore();
    }
  }

  // z-18: Слой головы и подбородка базового котёнка (1-в-1 с CHIN_HEAD_CLIP_PATH из KittenCharacter)
  if (plan.shouldClipHeadChin && bodyImg) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(kittenX, kittenY);
    ctx.lineTo(kittenX + kittenSize, kittenY);
    for (let i = JAW_CONTOUR_POINTS.length - 1; i >= 0; i--) {
      const [px, py] = JAW_CONTOUR_POINTS[i];
      ctx.lineTo(kittenX + (px / 100) * kittenSize, kittenY + (py / 100) * kittenSize);
    }
    ctx.closePath();
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bodyImg, kittenX, kittenY, kittenSize, kittenSize);
    ctx.restore();
  }

  // z-35: Серьги (`ears` — рендерятся и со спины, как в `KittenOutfitOverlay`)
  if (plan.extractedEarSrc) {
    const earSide: EarringSide = appearance.earringSide ?? 'both';
    try {
      const extracted = await extractEarAccessory(
        plan.extractedEarSrc,
        PS2_STATIC_ASSETS.kittenGinger,
        earSide,
      );
      const earImg = await tryLoadImg(extracted.layerUrl);
      if (earImg) {
        drawFullBoxSprite(ctx, earImg, kittenX, kittenY, kittenSize, calibration.ears, isFlippedBack);
      }
    } catch {
      // Ignore optional extraction failure
    }
  } else if (plan.useCrossEarrings) {
    const earSide: EarringSide = appearance.earringSide ?? 'both';
    const crossImg = await tryLoadImg(ASSETS.items.cross_earrings);
    if (crossImg) {
      const earAnchor = PS2_LAYER_ANCHORS.earringCross;
      if (earSide === 'both' || earSide === 'left') {
        drawAnchoredSprite(
          ctx,
          crossImg,
          kittenX,
          kittenY,
          kittenSize,
          {
            leftPct: earAnchor.leftX - calibration.ears.x,
            topPct: earAnchor.top,
            widthPct: earAnchor.width,
          },
          {x: 0, y: calibration.ears.y, scale: calibration.ears.scale},
        );
      }
      if (earSide === 'both' || earSide === 'right') {
        drawAnchoredSprite(
          ctx,
          crossImg,
          kittenX,
          kittenY,
          kittenSize,
          {
            leftPct: earAnchor.rightX + calibration.ears.x,
            topPct: earAnchor.top,
            widthPct: earAnchor.width,
            mirrorX: true,
          },
          {x: 0, y: calibration.ears.y, scale: calibration.ears.scale},
        );
      }
    }
  }

  // z-40: Реальные PS1-очки (`face`)
  if (plan.glasses) {
    const glassesImg = await tryLoadImg(plan.glasses.src);
    if (glassesImg) {
      drawAnchoredSprite(
        ctx,
        glassesImg,
        kittenX,
        kittenY,
        kittenSize,
        plan.glasses,
        calibration.face,
      );
    }
  }

  // z-45: Головной убор (`head`)
  if (plan.extractedHeadSrc) {
    try {
      const extracted = await extractHeadAccessory(
        plan.extractedHeadSrc,
        PS2_STATIC_ASSETS.kittenGinger,
      );
      const headImg = await tryLoadImg(extracted.layerUrl);
      if (headImg) {
        const baseHeadOff = getHeadAccessoryOffset(equipped.head);
        drawFullBoxSprite(
          ctx,
          headImg,
          kittenX,
          kittenY,
          kittenSize,
          {
            x: baseHeadOff.x + calibration.head.x,
            y: baseHeadOff.y + calibration.head.y,
            scale: baseHeadOff.scale * calibration.head.scale,
          },
          isFlippedBack,
        );
      }
    } catch {
      // Ignore extraction failure
    }
  } else if (plan.anchoredHead) {
    const capImg = await tryLoadImg(plan.anchoredHead.src);
    if (capImg) {
      drawAnchoredSprite(
        ctx,
        capImg,
        kittenX,
        kittenY,
        kittenSize,
        {...plan.anchoredHead, mirrorX: isFlippedBack},
        calibration.head,
      );
    }
  }

  // z-46: Реальный парящий 3D-кристалл (`mythic_holo_crystal`)
  if (plan.auraFrontSrc) {
    const crystalImg = await tryLoadImg(plan.auraFrontSrc);
    if (crystalImg) {
      const crystalSize = kittenSize * 0.38;
      const crystalX = kittenX + kittenSize * 0.72;
      const crystalY = kittenY + kittenSize * 0.02;
      ctx.save();
      ctx.shadowColor = 'rgba(56, 189, 248, 0.78)';
      ctx.shadowBlur = 16;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(crystalImg, crystalX, crystalY, crystalSize, crystalSize);
      ctx.restore();
    } else {
      drawHoloCrystalFallback(ctx, kittenX + kittenSize * 0.84, kittenY + kittenSize * 0.34, 34);
    }
  }

  // Деликатные PS1 CRT-сканлайны и виньетка внутри фото-окна
  ctx.fillStyle = 'rgba(12, 5, 24, 0.08)';
  for (let y = PAD; y < PAD + PHOTO_SIZE; y += 6) {
    ctx.fillRect(PAD, y, PHOTO_SIZE, 2);
  }
  const vig = ctx.createRadialGradient(
    PAD + PHOTO_SIZE / 2,
    PAD + PHOTO_SIZE / 2,
    PHOTO_SIZE * 0.34,
    PAD + PHOTO_SIZE / 2,
    PAD + PHOTO_SIZE / 2,
    PHOTO_SIZE * 0.72,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,4,20,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(PAD, PAD, PHOTO_SIZE, PHOTO_SIZE);

  // Ретро-штамп даты в правом нижнем углу снимка (как на плёнке 1999)
  const dateStamp = formatPolaroidDateStamp(gameDate);
  ctx.save();
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(255, 115, 0, 0.85)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ff9d3b';
  ctx.fillText(dateStamp, PAD + PHOTO_SIZE - 22, PAD + PHOTO_SIZE - 18);
  ctx.restore();

  // Внутренняя тонкая рамка фото-окна
  ctx.strokeStyle = '#1e1033';
  ctx.lineWidth = 4;
  ctx.strokeRect(PAD, PAD, PHOTO_SIZE, PHOTO_SIZE);
  ctx.restore();

  // 3. Нижняя белая полоса Полароида с подписью «Муррград 99»
  ctx.save();
  ctx.fillStyle = '#25143b';
  ctx.font = 'bold 46px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Муррград 99', CARD_W / 2, PAD + PHOTO_SIZE + 74);

  ctx.fillStyle = '#7e5ba6';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText(`PS1 PHOTO BOOTH  •  ${dateStamp}`, CARD_W / 2, PAD + PHOTO_SIZE + 128);
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });

  const safeDateName = dateStamp.replace(/\./g, '-');
  return {
    dataUrl,
    blob,
    filename: `murrgrad-99-${safeDateName}.png`,
  };
}
