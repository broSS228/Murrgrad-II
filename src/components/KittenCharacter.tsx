import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ASSETS,
  getEyePreset,
  getFittedGarmentConfig,
  getFurPreset,
  PS2_STATIC_ASSETS,
  resolveKittenSprite,
  type KittenEmotionKey,
  type RoomAssetKey,
} from '../config/assets';
import type {EquippedItems, ResolvedTheme, SleepPhase} from '../game/gameLogic';
import {useGameStoreShallow} from '../store/useGameStore';
import {
  CHIN_HEAD_CLIP_PATH,
  compositeKittenWithGarment,
  extractFittedGarment,
  generatePixelEyelids,
  getCachedBaseKittenTexture,
  getCachedCompositeKitten,
  getCachedFittedGarment,
  getCachedPixelEyelids,
  invalidateKittenTextureCaches,
  prepareBaseKittenTexture,
  type PixelEyelidTextures,
} from '../utils/garmentExtractor';
import {isUnderChinChain, KittenOutfitOverlay} from './KittenOutfitOverlay';

export interface BaseKittenProcessingCheckInput {
  isBasePs2Kitten: boolean;
  isCurledSleeping: boolean;
  customFurColor: string | null;
  leftEyeId: string;
  rightEyeId: string;
  isFlippedBack: boolean;
}

/**
 * Для стандартных пресетов шерсти (`FUR_PRESETS`) без кастомного окраса и со стандартными
 * фиолетовыми глазами базовый котёнок рендерится НАПРЯМУЮ из статического Vite-импорта `.webp`
 * без `<canvas>` и без `blob:`/`data:` прослойки.
 */
export function needsBaseKittenCanvasProcessing(input: BaseKittenProcessingCheckInput): boolean {
  if (!input.isBasePs2Kitten || input.isCurledSleeping) return false;
  if (input.customFurColor) return true;
  if (!input.isFlippedBack && (input.leftEyeId !== 'purple' || input.rightEyeId !== 'purple')) {
    return true;
  }
  return false;
}

export interface ResolveKittenBodyDisplaySrcInput {
  useSingleCanvasComposite: boolean;
  compositedBodyUrl: string | null;
  preparedBaseUrl: string | null;
  rawBaseSpriteSrc: string;
  lastValidBodySrc: string | null;
  failedUrls: ReadonlySet<string>;
  emergencyFallbackSrc: string;
}

export interface ResolvedKittenBodyDisplay {
  bodySrc: string;
  baseOverlaySrc: string;
  usingComposite: boolean;
}

/**
 * Железобетонный резолвер `src` для `KittenCharacter`:
 * физически исключает пустой `src`, `null` или зависание на сломанной картинке —
 * при задержке или сбое canvas-композитинга/перекраски мгновенно показывает
 * последнюю валидную текстуру или статический Vite-спрайт базового котёнка.
 */
export function resolveKittenBodyDisplaySrc(
  input: ResolveKittenBodyDisplaySrcInput,
): ResolvedKittenBodyDisplay {
  const isUsable = (url: string | null | undefined): url is string =>
    Boolean(url && url.length > 0 && !input.failedUrls.has(url));

  const fallbackStatic =
    input.rawBaseSpriteSrc && input.rawBaseSpriteSrc.length > 0
      ? input.rawBaseSpriteSrc
      : input.emergencyFallbackSrc;

  const baseOverlaySrc = isUsable(input.preparedBaseUrl)
    ? input.preparedBaseUrl
    : isUsable(input.rawBaseSpriteSrc)
      ? input.rawBaseSpriteSrc
      : isUsable(input.emergencyFallbackSrc)
        ? input.emergencyFallbackSrc
        : fallbackStatic;

  if (input.useSingleCanvasComposite && isUsable(input.compositedBodyUrl)) {
    return {
      bodySrc: input.compositedBodyUrl,
      baseOverlaySrc,
      usingComposite: true,
    };
  }

  if (isUsable(baseOverlaySrc)) {
    return {
      bodySrc: baseOverlaySrc,
      baseOverlaySrc,
      usingComposite: false,
    };
  }

  if (isUsable(input.lastValidBodySrc)) {
    return {
      bodySrc: input.lastValidBodySrc,
      baseOverlaySrc: fallbackStatic,
      usingComposite: false,
    };
  }

  return {
    bodySrc: fallbackStatic,
    baseOverlaySrc: fallbackStatic,
    usingComposite: false,
  };
}

interface KittenCharacterProps {
  mood: KittenEmotionKey;
  sleepPhase?: SleepPhase;
  bounceTick?: number;
  celebrateSpinTick?: number;
  wakeStretchTick?: number;
  onPet?: (relX: number, relY: number) => void;
  onWakeUp?: () => void;
  equippedOverride?: EquippedItems;
  interactive?: boolean;
  inspectMode?: boolean;
  isFlippedBack?: boolean;
  showFloorIntegration?: boolean;
  roomContext?: RoomAssetKey;
  themeContext?: ResolvedTheme;
  sizeClass?: string;
}

export const KittenCharacter: React.FC<KittenCharacterProps> = React.memo(({
  mood,
  sleepPhase,
  bounceTick = 0,
  celebrateSpinTick = 0,
  wakeStretchTick = 0,
  onPet,
  onWakeUp,
  equippedOverride,
  interactive = true,
  inspectMode = false,
  isFlippedBack = false,
  showFloorIntegration = false,
  themeContext,
  sizeClass = 'h-[44dvh] min-h-[320px] max-h-[380px] aspect-square',
}) => {
  const {equipped, appearance, layerCalibration, resolvedTheme, customSprites} = useGameStoreShallow(
    (s) => ({
      equipped: s.state.equipped,
      appearance: s.state.appearance,
      layerCalibration: s.state.layerCalibration,
      resolvedTheme: s.resolvedTheme,
      customSprites: s.customSprites,
    }),
  );
  const activeEquipped = equippedOverride ?? equipped;
  const activeTheme = themeContext ?? resolvedTheme;
  const isNight = activeTheme === 'night';

  const effectiveSleepPhase: SleepPhase =
    sleepPhase ?? (mood === 'sleep' ? 'sleeping' : 'awake');
  const isCurledSleeping = effectiveSleepPhase === 'sleeping';
  const isWalkingBed =
    effectiveSleepPhase === 'walking_to_bed' || effectiveSleepPhase === 'waking_up';
  const isDimmed = isNight || isCurledSleeping;

  const isPointerDownRef = useRef(false);
  const lastStrokeAtRef = useRef(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bodyImgRef = useRef<HTMLImageElement | null>(null);
  const headChinImgRef = useRef<HTMLImageElement | null>(null);
  const lastValidBodySrcRef = useRef<string | null>(null);
  const retryCountsRef = useRef<Map<string, number>>(new Map());
  const inspectStartXRef = useRef<number>(0);
  const inspectBaseYawRef = useRef<number>(0);
  const tiltTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tiltTimerRef.current !== null) {
        window.clearTimeout(tiltTimerRef.current);
        tiltTimerRef.current = null;
      }
    };
  }, []);

  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const [recoveryNonce, setRecoveryNonce] = useState<number>(0);
  const [tilt, setTilt] = useState<{rx: number; ry: number; squished: boolean}>({
    rx: 0,
    ry: 0,
    squished: false,
  });
  const [isJumpSpinning, setIsJumpSpinning] = useState(false);
  const [isWakeStretching, setIsWakeStretching] = useState(false);

  // Живое автоматическое моргание (каждые 4–6с на 110мс) и жмурки от поглаживания (на 1с)
  const [isBlinking, setIsBlinking] = useState(false);
  const [isHappySquint, setIsHappySquint] = useState(false);

  const resolvedMood: KittenEmotionKey = isCurledSleeping ? 'sleep' : mood;
  const resolved = resolveKittenSprite(
    resolvedMood,
    activeEquipped,
    customSprites,
    appearance.furPresetId,
  );

  // --- 1. Базовый слой котёнка (z-10): ВСЕГДА выбранный окрас + кастомный цвет + попиксельная радужка глаз ---
  const customFurColor =
    resolved.isBasePs2Kitten && !isCurledSleeping
      ? (appearance.customFurColor ?? null)
      : null;

  const fittedGarment =
    !resolved.isFullOutfitSprite && !isCurledSleeping
      ? getFittedGarmentConfig(activeEquipped.top)
      : null;

  // Отдельный спрайт спины (например, thrasher-racing-back.webp) накладывается поверх спинки котёнка в режиме «↻ СПИНА»
  const usesBackGarmentOverlay = Boolean(isFlippedBack && fittedGarment?.backSrc);
  const useRealGingerBackSprite = Boolean(
    isFlippedBack &&
      !isCurledSleeping &&
      resolved.isBasePs2Kitten &&
      appearance.furPresetId === 'ginger' &&
      !customFurColor,
  );
  const usesDedicatedBackSprite = useRealGingerBackSprite;

  const leftEyePreset = getEyePreset(appearance.leftEyeColor);
  const rightEyePreset = getEyePreset(
    appearance.heterochromia ? appearance.rightEyeColor : appearance.leftEyeColor,
  );

  const rawBaseSpriteSrc = useRealGingerBackSprite
    ? PS2_STATIC_ASSETS.catTurn180
    : customFurColor
      ? PS2_STATIC_ASSETS.kittenWhite
      : resolved.src;

  const shouldProcessBaseTexture = needsBaseKittenCanvasProcessing({
    isBasePs2Kitten: resolved.isBasePs2Kitten,
    isCurledSleeping,
    customFurColor: useRealGingerBackSprite ? null : customFurColor,
    leftEyeId: leftEyePreset.id,
    rightEyeId: rightEyePreset.id,
    isFlippedBack,
  });

  const basePrepareParams = useMemo(
    () =>
      shouldProcessBaseTexture
        ? {
            furId: appearance.furPresetId,
            baseSrc: rawBaseSpriteSrc,
            customFurColor: useRealGingerBackSprite ? null : customFurColor,
            leftEyeId: leftEyePreset.id,
            leftEyeHex: leftEyePreset.hex,
            rightEyeId: rightEyePreset.id,
            rightEyeHex: rightEyePreset.hex,
            skipEyeRecolor: isFlippedBack,
          }
        : null,
    [
      shouldProcessBaseTexture,
      appearance.furPresetId,
      rawBaseSpriteSrc,
      useRealGingerBackSprite,
      customFurColor,
      leftEyePreset.id,
      leftEyePreset.hex,
      rightEyePreset.id,
      rightEyePreset.hex,
      isFlippedBack,
    ],
  );

  const [preparedBaseUrl, setPreparedBaseUrl] = useState<string | null>(() =>
    basePrepareParams ? getCachedBaseKittenTexture(basePrepareParams) : null,
  );

  useEffect(() => {
    if (!basePrepareParams) {
      setPreparedBaseUrl(null);
      return;
    }
    const cached = getCachedBaseKittenTexture(basePrepareParams);
    if (cached && !failedUrls.has(cached)) {
      setPreparedBaseUrl(cached);
      return;
    }
    let cancelled = false;
    void prepareBaseKittenTexture(basePrepareParams)
      .then((url) => {
        if (!cancelled) setPreparedBaseUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreparedBaseUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [basePrepareParams, recoveryNonce]);

  // --- 2. Канонически выровненный и вырезанный слой одежды `ВЕРХ` (z-15): БЕЗ чужой головы/глаз/очков и БЕЗ дыр ---
  const garmentExtractOpts = useMemo(
    () =>
      fittedGarment
        ? {
            coversLegs: fittedGarment.coversLegs,
            shortSleeves: fittedGarment.shortSleeves,
            coversFeet: fittedGarment.coversFeet,
            isTankTop: fittedGarment.isTankTop,
            alignTransform: fittedGarment.alignTransform,
          }
        : null,
    [fittedGarment],
  );

  const shouldExtractGarment = Boolean(fittedGarment && !usesBackGarmentOverlay);
  const [extractedGarmentUrl, setExtractedGarmentUrl] = useState<string | null>(() =>
    shouldExtractGarment && fittedGarment && garmentExtractOpts
      ? getCachedFittedGarment(
          fittedGarment.dressedSrc,
          PS2_STATIC_ASSETS.kittenGinger,
          garmentExtractOpts,
        )
      : null,
  );

  useEffect(() => {
    if (!shouldExtractGarment || !fittedGarment || !garmentExtractOpts) {
      setExtractedGarmentUrl(null);
      return;
    }
    const cached = getCachedFittedGarment(
      fittedGarment.dressedSrc,
      PS2_STATIC_ASSETS.kittenGinger,
      garmentExtractOpts,
    );
    if (cached && !failedUrls.has(cached)) {
      setExtractedGarmentUrl(cached);
      return;
    }
    let cancelled = false;
    void extractFittedGarment(
      fittedGarment.dressedSrc,
      PS2_STATIC_ASSETS.kittenGinger,
      garmentExtractOpts,
    )
      .then((url) => {
        if (!cancelled) setExtractedGarmentUrl(url);
      })
      .catch(() => {
        if (!cancelled) setExtractedGarmentUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldExtractGarment, fittedGarment, garmentExtractOpts, recoveryNonce]);

  // Базовый спрайт тела для композитинга и оверлеев (статический Vite-импорт по умолчанию или перекрашенный data:image/png)
  const preCompositeDisplay = resolveKittenBodyDisplaySrc({
    useSingleCanvasComposite: false,
    compositedBodyUrl: null,
    preparedBaseUrl,
    rawBaseSpriteSrc,
    lastValidBodySrc: lastValidBodySrcRef.current,
    failedUrls,
    emergencyFallbackSrc: ASSETS.kitten.idle,
  });
  const activeSrc = preCompositeDisplay.baseOverlaySrc;

  // --- 2.5. Единый `<canvas>` композитинг `базовый кот + ВЕРХ` с подрезкой выпирающих боков и низа ---
  const topCal = layerCalibration.top;
  const isDefaultTopCalibration =
    (!topCal || (topCal.x === 0 && topCal.y === 0 && topCal.scale === 1));
  const shouldCompositeSingleCanvas = Boolean(
    shouldExtractGarment &&
      extractedGarmentUrl &&
      garmentExtractOpts &&
      isDefaultTopCalibration &&
      resolved.isBasePs2Kitten &&
      !isCurledSleeping,
  );

  const [compositedBodyUrl, setCompositedBodyUrl] = useState<string | null>(() =>
    shouldCompositeSingleCanvas && extractedGarmentUrl && garmentExtractOpts
      ? getCachedCompositeKitten(activeSrc, extractedGarmentUrl, garmentExtractOpts)
      : null,
  );

  useEffect(() => {
    if (!shouldCompositeSingleCanvas || !extractedGarmentUrl || !garmentExtractOpts) {
      setCompositedBodyUrl(null);
      return;
    }
    const cached = getCachedCompositeKitten(activeSrc, extractedGarmentUrl, garmentExtractOpts);
    if (cached && !failedUrls.has(cached)) {
      setCompositedBodyUrl(cached);
      return;
    }
    let cancelled = false;
    void compositeKittenWithGarment(activeSrc, extractedGarmentUrl, garmentExtractOpts)
      .then((url) => {
        if (!cancelled) setCompositedBodyUrl(url);
      })
      .catch(() => {
        if (!cancelled) setCompositedBodyUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shouldCompositeSingleCanvas, activeSrc, extractedGarmentUrl, garmentExtractOpts, recoveryNonce]);

  const bodyDisplay = resolveKittenBodyDisplaySrc({
    useSingleCanvasComposite: shouldCompositeSingleCanvas,
    compositedBodyUrl,
    preparedBaseUrl,
    rawBaseSpriteSrc,
    lastValidBodySrc: lastValidBodySrcRef.current,
    failedUrls,
    emergencyFallbackSrc: ASSETS.kitten.idle,
  });
  const useSingleCanvasComposite = bodyDisplay.usingComposite;
  const renderedBodySrc = bodyDisplay.bodySrc;

  // Сбрасываем список сбойных URL при смене базового окраса/режима
  useEffect(() => {
    setFailedUrls((prev) => (prev.size > 0 ? new Set() : prev));
    retryCountsRef.current.clear();
  }, [rawBaseSpriteSrc]);

  // Самовосстановление при ошибке загрузки спрайта (очистка битого кэша, мгновенный статический fallback и макс. 1 повтор)
  const handleSpriteImageError = useCallback((erroredSrc: string) => {
    if (!erroredSrc) return;
    invalidateKittenTextureCaches(erroredSrc);
    setFailedUrls((prev) => {
      const next = new Set(prev);
      next.add(erroredSrc);
      return next;
    });
    if (erroredSrc === compositedBodyUrl) {
      setCompositedBodyUrl(null);
    }
    if (erroredSrc === preparedBaseUrl) {
      setPreparedBaseUrl(null);
    }
    const attempts = retryCountsRef.current.get(erroredSrc) ?? 0;
    if (attempts < 1) {
      retryCountsRef.current.set(erroredSrc, attempts + 1);
      setRecoveryNonce((n) => n + 1);
    }
  }, [compositedBodyUrl, preparedBaseUrl]);

  // iOS Safari PWA: при возврате из фона (`visibilitychange` / `pageshow`) проверяем, не выгружен ли декодированный битмап
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const verifyDecodedImages = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const imgs = [bodyImgRef.current, headChinImgRef.current];
      let needsRecovery = false;
      for (const img of imgs) {
        if (img && img.complete && img.naturalWidth === 0) {
          const brokenSrc = img.getAttribute('src') || img.currentSrc;
          if (brokenSrc) {
            invalidateKittenTextureCaches(brokenSrc);
          }
          needsRecovery = true;
        }
      }
      if (needsRecovery) {
        setFailedUrls(new Set());
        setCompositedBodyUrl(null);
        setPreparedBaseUrl(null);
        setRecoveryNonce((n) => n + 1);
      }
    };

    document.addEventListener('visibilitychange', verifyDecodedImages);
    window.addEventListener('pageshow', verifyDecodedImages);
    return () => {
      document.removeEventListener('visibilitychange', verifyDecodedImages);
      window.removeEventListener('pageshow', verifyDecodedImages);
    };
  }, []);

  // --- 3. Нативные 128×128 Canvas пиксельные веки (`blink` и `happy`) из реальной шерсти текущего спрайта ---
  const shouldGenerateEyelids = resolved.isBasePs2Kitten && !isCurledSleeping && !isFlippedBack;
  const [pixelEyelids, setPixelEyelids] = useState<PixelEyelidTextures | null>(() =>
    shouldGenerateEyelids ? getCachedPixelEyelids(activeSrc) : null,
  );

  useEffect(() => {
    if (!shouldGenerateEyelids) {
      setPixelEyelids(null);
      return;
    }
    const cached = getCachedPixelEyelids(activeSrc);
    if (cached) {
      setPixelEyelids(cached);
      return;
    }
    let cancelled = false;
    void generatePixelEyelids(activeSrc)
      .then((textures) => {
        if (!cancelled) setPixelEyelids(textures);
      })
      .catch(() => {
        if (!cancelled) setPixelEyelids(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSrc, shouldGenerateEyelids, recoveryNonce]);

  // Периодическое естественное моргание (каждые 4–6 секунд на 110мс)
  useEffect(() => {
    if (!shouldGenerateEyelids) {
      setIsBlinking(false);
      return;
    }

    let nextTimer: number | null = null;
    let openTimer: number | null = null;

    const scheduleBlink = () => {
      const delayMs = 4000 + Math.random() * 2000;
      nextTimer = window.setTimeout(() => {
        setIsBlinking(true);
        openTimer = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 110);
      }, delayMs);
    };

    scheduleBlink();
    return () => {
      if (nextTimer !== null) window.clearTimeout(nextTimer);
      if (openTimer !== null) window.clearTimeout(openTimer);
    };
  }, [shouldGenerateEyelids]);

  // Довольные жмурки при поглаживании на 1 секунду
  useEffect(() => {
    if (bounceTick <= 0 || isCurledSleeping || isFlippedBack) return;
    setIsHappySquint(true);
    const timer = window.setTimeout(() => {
      setIsHappySquint(false);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [bounceTick, isCurledSleeping, isFlippedBack]);

  // 3D Jump + 360° Spin trigger on feeding / level-up
  useEffect(() => {
    if (celebrateSpinTick <= 0) return;
    setIsJumpSpinning(true);
    const timer = window.setTimeout(() => {
      setIsJumpSpinning(false);
    }, 940);
    return () => window.clearTimeout(timer);
  }, [celebrateSpinTick]);

  // Cute wake-up stretch trigger after hopping off the bed
  useEffect(() => {
    if (wakeStretchTick <= 0) return;
    setIsWakeStretching(true);
    const timer = window.setTimeout(() => {
      setIsWakeStretching(false);
    }, 860);
    return () => window.clearTimeout(timer);
  }, [wakeStretchTick]);

  // Reset inspect tilt when flipping front/back
  useEffect(() => {
    if (inspectMode) {
      setTilt({rx: 0, ry: 0, squished: false});
    }
  }, [isFlippedBack, inspectMode]);

  const computeRelCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return {x: 50, y: 46, normX: 0, normY: 0};
    }
    const normX = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
    const normY = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
    const localX = ((clientX - rect.left) / rect.width) * 44 + 28;
    const localY = ((clientY - rect.top) / rect.height) * 26 + 34;
    return {x: localX, y: localY, normX, normY};
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (inspectMode) {
      isPointerDownRef.current = true;
      inspectStartXRef.current = e.clientX;
      inspectBaseYawRef.current = tilt.ry;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      return;
    }

    if (!interactive) return;
    if (isWalkingBed) return;

    if (isCurledSleeping && onWakeUp) {
      onWakeUp();
      return;
    }

    if (!onPet) return;
    isPointerDownRef.current = true;
    lastStrokeAtRef.current = Date.now();
    const {x, y, normX, normY} = computeRelCoords(e.clientX, e.clientY);
    setTilt({
      ry: normX * 18,
      rx: -normY * 12,
      squished: true,
    });
    onPet(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;

    if (inspectMode) {
      const rect = containerRef.current?.getBoundingClientRect();
      const width = rect?.width || 160;
      const deltaX = e.clientX - inspectStartXRef.current;
      const nextRy = Math.max(-30, Math.min(30, inspectBaseYawRef.current + (deltaX / width) * 75));
      const normY = rect ? Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1)) : 0;
      setTilt({ry: nextRy, rx: -normY * 10, squished: false});
      return;
    }

    if (!interactive || !onPet || isCurledSleeping || isWalkingBed) return;
    const {x, y, normX, normY} = computeRelCoords(e.clientX, e.clientY);
    setTilt({
      ry: normX * 18,
      rx: -normY * 12,
      squished: true,
    });

    const now = Date.now();
    if (now - lastStrokeAtRef.current < 240) return;
    lastStrokeAtRef.current = now;
    onPet(x, y);
  };

  const handlePointerUpOrCancel = () => {
    isPointerDownRef.current = false;
    setTilt({rx: 0, ry: 0, squished: false});
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive || isWalkingBed) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isCurledSleeping && onWakeUp) {
        onWakeUp();
        return;
      }
      if (!onPet) return;
      setTilt({ry: 10, rx: -6, squished: true});
      onPet(50, 44);
      if (tiltTimerRef.current !== null) {
        window.clearTimeout(tiltTimerRef.current);
      }
      tiltTimerRef.current = window.setTimeout(() => {
        tiltTimerRef.current = null;
        setTilt({rx: 0, ry: 0, squished: false});
      }, 240);
    }
  };

  // --- Окрас и чистое освещение комнаты (глаза перекрашиваются строго попиксельно в `prepareBaseKittenTexture`) ---
  const furPreset = getFurPreset(appearance.furPresetId);
  const earringSide = appearance.earringSide ?? 'both';

  // Чистое освещение без лишнего CSS filter в обычном дневном режиме (защита GPU-слоёв iOS WebKit)
  const sceneLightingFilter = isDimmed
    ? 'brightness(0.84) contrast(1.04) saturate(0.96)'
    : undefined;

  const baseFurFilter = (() => {
    const parts: string[] = [];
    if (isCurledSleeping) {
      if (furPreset.sleepFilter !== 'none') parts.push(furPreset.sleepFilter);
    }
    if (isFlippedBack && !isCurledSleeping) {
      parts.push('brightness(0.86)', 'contrast(1.04)');
    }
    return parts.length > 0 ? parts.join(' ') : 'none';
  })();

  const motion3dClass = isCurledSleeping
    ? 'animate-kitten-sleep-curled'
    : isWalkingBed
      ? 'animate-kitten-waddle'
      : isWakeStretching
        ? 'animate-kitten-wake-stretch'
        : isJumpSpinning
          ? 'animate-kitten-3d-jump-spin'
          : mood === 'hyper'
            ? 'animate-kitten-3d-turbo'
            : inspectMode
              ? ''
              : 'animate-kitten-3d-idle';

  const tiltTransform = `rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg) ${
    tilt.squished ? 'scale3d(1.06, 0.93, 1)' : 'scale3d(1, 1, 1)'
  }`;

  const eyesClosed = isHappySquint || isBlinking;
  const activeEyelidSrc = isHappySquint
    ? (pixelEyelids?.happy ?? null)
    : isBlinking
      ? (pixelEyelids?.blink ?? null)
      : null;

  const hasUnderChinChainEquipped = Boolean(
    !resolved.isFullOutfitSprite && !isCurledSleeping && isUnderChinChain(activeEquipped.neck),
  );
  const shouldRenderHeadChinOverlay = Boolean(
    !isFlippedBack &&
      !resolved.isFullOutfitSprite &&
      !isCurledSleeping &&
      (Boolean(fittedGarment) || hasUnderChinChainEquipped),
  );

  return (
    <div
      ref={containerRef}
      data-testid="kitten-character"
      data-sleep-phase={effectiveSleepPhase}
      data-fur-preset={customFurColor ? `custom:${customFurColor}` : furPreset.id}
      data-eye-state={isHappySquint ? 'squint' : isBlinking ? 'blink' : 'open'}
      role={interactive && (onPet || (isCurledSleeping && onWakeUp)) ? 'button' : undefined}
      tabIndex={interactive && (onPet || (isCurledSleeping && onWakeUp)) ? 0 : undefined}
      aria-label={
        inspectMode
          ? 'Покрутить котёнка в 3D свайпом влево или вправо'
          : isCurledSleeping
            ? 'Разбудить спящего котёнка на кровати'
            : interactive && onPet
              ? 'Погладить котёнка из Муррграда'
              : undefined
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerLeave={inspectMode ? undefined : handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onKeyDown={handleKeyDown}
      className={`kitten-3d-stage relative z-10 flex select-none items-end justify-center focus-visible:outline-2 focus-visible:outline-[#1E1626] ${
        interactive || inspectMode ? 'cursor-pointer touch-none' : ''
      } ${sizeClass}`}
    >
      {/* === 1. КОНТАКТНАЯ ТЕНЬ ПОД ЛАПКАМИ === */}
      {isCurledSleeping ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[12%] left-1/2 z-0 h-[18%] w-[78%] -translate-x-1/2 rounded-full bg-[#160b1f]/48 blur-[7px]"
        />
      ) : showFloorIntegration ? (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[2.5%] left-1/2 z-0 h-[13%] w-[64%] -translate-x-1/2 ${
            isJumpSpinning ? 'animate-shadow-jump-sync' : ''
          }`}
        >
          <div className="absolute inset-x-[-14%] inset-y-[-16%] rounded-full bg-[#2a1508]/32 blur-xl" />
          <div
            className="absolute inset-x-[10%] inset-y-[14%] bg-[#1a0f08]/58 blur-[3px]"
            style={{
              clipPath: 'polygon(22% 8%, 78% 8%, 98% 48%, 82% 94%, 18% 94%, 2% 48%)',
            }}
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[2%] left-1/2 z-0 h-[12%] w-[62%] -translate-x-1/2 rounded-full bg-[#1a0f08]/35 blur-[5px]"
        />
      )}

      {/* === 2. ОТРАЖЕНИЕ ЛАПОК НА ЛАКИРОВАННОМ ПАРКЕТЕ === */}
      {showFloorIntegration && !isCurledSleeping && !isWalkingBed && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-[11%] left-1/2 z-0 h-[36%] w-[78%] -translate-x-1/2 overflow-hidden transition-opacity duration-300 ${
            isJumpSpinning ? 'opacity-0' : isDimmed ? 'opacity-[0.11]' : 'opacity-[0.17]'
          }`}
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.22) 48%, transparent 82%)',
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.22) 48%, transparent 82%)',
          }}
        >
          <img
            src={activeSrc}
            alt=""
            draggable={false}
            style={{filter: baseFurFilter === 'none' ? undefined : baseFurFilter}}
            className="h-[260%] w-full origin-top -translate-y-[61%] -scale-y-100 object-contain object-bottom blur-[4px] select-none"
          />
        </div>
      )}

      {/* === 3. ЕДИНЫЙ КВАДРАТНЫЙ 3D-КОНТЕЙНЕР СЛОЁВ (z-10 .. z-45) === */}
      <div
        className="kitten-3d-preserve relative z-10 h-full w-full transition-transform duration-200 ease-out"
        style={{transform: tiltTransform}}
      >
        <div
          key={
            celebrateSpinTick > 0 && isJumpSpinning
              ? `spin-${celebrateSpinTick}`
              : wakeStretchTick > 0 && isWakeStretching
                ? `stretch-${wakeStretchTick}`
                : 'stay'
          }
          className={`kitten-3d-preserve relative h-full w-full ${motion3dClass}`}
        >
          <div
            key={bounceTick > 0 && !isJumpSpinning ? `pet-${bounceTick}` : 'rest'}
            className={`kitten-3d-preserve relative h-full w-full transition-[filter] duration-500 ${
              bounceTick > 0 && !isJumpSpinning && !isCurledSleeping ? 'animate-kitten-spring' : ''
            }`}
            style={{filter: sceneLightingFilter}}
          >
            <div
              data-kitten-wobble-target="true"
              className="kitten-3d-preserve relative h-full w-full"
            >
            {/* z-8: 3D-аура позади котёнка (`mythic_prism_aura`) */}
            {!isCurledSleeping && activeEquipped.special === 'mythic_prism_aura' && (
              <KittenOutfitOverlay
                equipped={activeEquipped}
                calibration={layerCalibration}
                layerGroup="auraBack"
              />
            )}

            {/* z-10: Базовый слой тела (статический Vite-импорт по умолчанию либо единый `<canvas>` композит с гарантированным fallback) */}
            <div
              data-testid="kitten-base-body-layer"
              className="pointer-events-none absolute inset-0 z-10"
              style={{transform: 'translateZ(0px)'}}
            >
              <img
                ref={bodyImgRef}
                key={`body-${recoveryNonce}`}
                src={renderedBodySrc}
                alt={isCurledSleeping ? 'Спящий калачиком котёнок из Муррграда' : 'Котёнок из Муррграда'}
                draggable={false}
                onLoad={(e) => {
                  if (e.currentTarget.naturalWidth > 0) {
                    lastValidBodySrcRef.current = renderedBodySrc;
                  }
                }}
                onError={() => handleSpriteImageError(renderedBodySrc)}
                style={{
                  opacity: 1,
                  imageRendering: 'pixelated',
                  filter: baseFurFilter !== 'none' ? baseFurFilter : undefined,
                  transform:
                    isFlippedBack && !isCurledSleeping && !usesDedicatedBackSprite
                      ? 'scaleX(-1)'
                      : undefined,
                }}
                className="ps1-pixel-target h-full w-full object-contain select-none"
              />
            </div>

            {/* z-15: Отдельный слой одежды `ВЕРХ` (используется только для спинки Thrasher Racing, ручной калибровки или до готовности композита) */}
            {!resolved.isFullOutfitSprite &&
              !isCurledSleeping &&
              fittedGarment &&
              !useSingleCanvasComposite && (
                <KittenOutfitOverlay
                  equipped={activeEquipped}
                  calibration={layerCalibration}
                  isFlippedBack={isFlippedBack}
                  earringSide={earringSide}
                  layerGroup="garment"
                  extractedGarmentUrl={extractedGarmentUrl}
                />
              )}

            {/* z-16: Цепи и подвески (`chain_layered_cross`, `pendant_bee`, `pendant_cord_stone`)
                строго поверх одежды (`z-15`), но строго ПОД слоем головы и подбородка (`z-18`) */}
            {!resolved.isFullOutfitSprite && !isCurledSleeping && (
              <KittenOutfitOverlay
                equipped={activeEquipped}
                calibration={layerCalibration}
                isFlippedBack={isFlippedBack}
                earringSide={earringSide}
                layerGroup="underChinChains"
              />
            )}

            {/* z-18: Слой головы и подбородка текущего окраса (включая кастомную перекраску и глаза)
                поверх воротника одежды и верхних концов цепей — рендерится всегда при одежде или цепи! */}
            {shouldRenderHeadChinOverlay && (
              <div
                data-testid="kitten-head-chin-overlay"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[18]"
                style={{
                  transform: 'translateZ(4px)',
                  clipPath: CHIN_HEAD_CLIP_PATH,
                }}
              >
                <img
                  ref={headChinImgRef}
                  key={`chin-${recoveryNonce}`}
                  src={activeSrc}
                  alt=""
                  draggable={false}
                  onError={() => handleSpriteImageError(activeSrc)}
                  style={{
                    opacity: 1,
                    imageRendering: 'pixelated',
                    filter: baseFurFilter === 'none' ? undefined : baseFurFilter,
                  }}
                  className="ps1-pixel-target h-full w-full object-contain select-none"
                />
              </div>
            )}

            {/* z-22: Нативный 128×128 Canvas PS1-спрайт закрытых/довольных глаз из шерсти этого окраса */}
            {shouldGenerateEyelids && eyesClosed && activeEyelidSrc && (
              <div
                data-testid={isHappySquint ? 'kitten-eyelid-happy' : 'kitten-eyelid-blink'}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[22]"
                style={{transform: 'translateZ(4.2px)'}}
              >
                <img
                  src={activeEyelidSrc}
                  alt=""
                  draggable={false}
                  style={{
                    imageRendering: 'pixelated',
                    filter: baseFurFilter === 'none' ? undefined : baseFurFilter,
                  }}
                  className="ps1-pixel-target h-full w-full object-contain select-none"
                />
              </div>
            )}

            {/* z-30 (чокеры), z-35 (серьги), z-40 (Y2K-очки), z-45 (шапка / кепка / мифик-головные) */}
            {!resolved.isFullOutfitSprite && !isCurledSleeping && (
              <KittenOutfitOverlay
                equipped={activeEquipped}
                calibration={layerCalibration}
                isFlippedBack={isFlippedBack}
                earringSide={earringSide}
                layerGroup="accessories"
              />
            )}

            {/* z-46: Парящий 3D-кристалл сбоку (`mythic_holo_crystal`) */}
            {!isCurledSleeping && activeEquipped.special === 'mythic_holo_crystal' && (
              <KittenOutfitOverlay
                equipped={activeEquipped}
                calibration={layerCalibration}
                layerGroup="auraFront"
              />
            )}
            </div>
          </div>
        </div>
      </div>

      {/* Плавающие ретро-Zzz во сне на кровати */}
      {isCurledSleeping && (
        <div
          data-testid="kitten-sleep-zzz"
          aria-hidden="true"
          className="pointer-events-none absolute top-[12%] right-[18%] z-50"
        >
          <span className="animate-zzz inline-block font-display text-3xl font-black text-[#E9D5FF] drop-shadow-[0_2px_0_#1E1626]">
            z
          </span>
          <span
            className="animate-zzz ml-1 inline-block font-display text-xl font-black text-[#F9A8D4] drop-shadow-[0_2px_0_#1E1626]"
            style={{animationDelay: '0.65s'}}
          >
            Z
          </span>
          <span
            className="animate-zzz ml-0.5 inline-block font-display text-sm font-black text-[#FDE68A] drop-shadow-[0_2px_0_#1E1626]"
            style={{animationDelay: '1.25s'}}
          >
            z
          </span>
        </div>
      )}
    </div>
  );
});

export const KittenAvatar = KittenCharacter;
