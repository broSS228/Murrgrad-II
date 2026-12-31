import {
  ASSETS,
  getFittedGarmentConfig,
  getFurPreset,
  isBundledAsset,
  PS2_STATIC_ASSETS,
  resolveRoomBackdropSrc,
  type RoomAssetKey,
} from '../config/assets';
import type {EquippedItems} from '../game/gameLogic';
import type {EventThemeId} from '../game/newYearEvent';
import {extractFittedGarment} from './garmentExtractor';

export interface BootPreloadProgress {
  loaded: number;
  total: number;
  percent: number;
  stageText: string;
  logs: string[];
}

export interface CriticalBootAssetOptions {
  activeRoom: RoomAssetKey;
  activeEventTheme: EventThemeId;
  isNight: boolean;
  furPresetId: string;
  equipped: EquippedItems;
}

export type AssetPreloadGroup =
  | 'fridge'
  | 'wardrobe'
  | 'games'
  | 'rooms'
  | 'polaroids'
  | 'newyear'
  | 'valentine'
  | 'march8'
  | 'all';

const PER_ASSET_TIMEOUT_MS = 6000;
const CRITICAL_POOL_CONCURRENCY = 5;
const PRIORITY_GROUP_CONCURRENCY = 4;
const BACKGROUND_BATCH_SIZE = 3;
const BACKGROUND_IDLE_TIMEOUT_MS = 600;
const BACKGROUND_FALLBACK_DELAY_MS = 120;

/**
 * Единый глобальный кэш декодированных HTMLImageElement — переиспользуется в
 * SuikaFoodGame, ValentineCatcherGame, garmentExtractor и PS1BootScreen
 * без повторных `new Image()` и дублирования текстур в памяти.
 */
const decodedImageCache = new Map<string, HTMLImageElement>();
const inFlightImageCache = new Map<string, Promise<HTMLImageElement | null>>();
let backgroundPreloadStarted = false;

function dedupeValidUrls(urls: Array<string | undefined | null>): string[] {
  return Array.from(
    new Set(urls.filter((val): val is string => typeof val === 'string' && val.length > 0)),
  );
}

export function isCrossOriginUrl(src: string): boolean {
  if (!src || src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('/')) {
    return false;
  }
  if (!/^https?:\/\//i.test(src)) {
    return false;
  }
  if (typeof window === 'undefined' || !window.location?.origin) {
    return false;
  }
  try {
    return new URL(src, window.location.origin).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function isValidLoadedImage(
  img: HTMLImageElement | null | undefined,
): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
}

export function invalidatePreloadedImage(src: string): void {
  if (!src) return;
  decodedImageCache.delete(src);
  inFlightImageCache.delete(src);
}

export function resetPreloaderImageCachesForTests(): void {
  decodedImageCache.clear();
  inFlightImageCache.clear();
  backgroundPreloadStarted = false;
}

export function getPreloaderCacheSnapshotForTests(): {
  decodedKeys: string[];
  inFlightKeys: string[];
} {
  return {
    decodedKeys: Array.from(decodedImageCache.keys()),
    inFlightKeys: Array.from(inFlightImageCache.keys()),
  };
}

export function getPreloadedImage(src: string): HTMLImageElement | null {
  if (!src) return null;
  const cached = decodedImageCache.get(src);
  if (!cached) return null;
  if (isValidLoadedImage(cached)) {
    return cached;
  }
  // iOS Safari может выгрузить декодированный битмап в фоне (`naturalWidth === 0`) — сразу чистим кэш
  decodedImageCache.delete(src);
  return null;
}

export function preloadPriorityImage(src: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  const ready = getPreloadedImage(src);
  if (ready) return Promise.resolve(ready);

  const pending = inFlightImageCache.get(src);
  if (pending) return pending;

  const setTimer =
    typeof window !== 'undefined' && typeof window.setTimeout === 'function'
      ? window.setTimeout.bind(window)
      : globalThis.setTimeout.bind(globalThis);
  const clearTimer =
    typeof window !== 'undefined' && typeof window.clearTimeout === 'function'
      ? window.clearTimeout.bind(window)
      : globalThis.clearTimeout.bind(globalThis);

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const img = new Image();
    // Единый same-origin режим без лишнего CORS-запроса: убирает двойную загрузку `.webp` в Service Worker
    if (isCrossOriginUrl(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimer(timer);
      inFlightImageCache.delete(src);
      if (ok && isValidLoadedImage(img)) {
        if (!src.startsWith('data:')) {
          decodedImageCache.set(src, img);
        }
        resolve(img);
      } else {
        decodedImageCache.delete(src);
        resolve(null);
      }
    };

    const timer = setTimer(() => finish(false), PER_ASSET_TIMEOUT_MS);

    img.onload = () => {
      void (async () => {
        if (typeof img.decode === 'function') {
          try {
            await img.decode();
          } catch {
            // iOS Safari может бросать EncodingError на валидном .webp — продолжаем, если naturalWidth > 0
          }
        }
        finish(isValidLoadedImage(img));
      })();
    };
    img.onerror = () => finish(false);
    img.src = src;
  });

  inFlightImageCache.set(src, promise);
  return promise;
}

function waitFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return Promise.resolve();
  }
  return Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
  ]);
}

function waitForIdleSlice(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: {timeout: number}) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    return new Promise<void>((resolve) => {
      win.requestIdleCallback!(() => resolve(), {timeout: BACKGROUND_IDLE_TIMEOUT_MS});
    });
  }
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, BACKGROUND_FALLBACK_DELAY_MS);
  });
}

/**
 * Возвращает СТРОГО минимальный набор критичных спрайтов для быстрого старта (1–2 сек):
 * базовый котёнок (+ текущий окрас), фон ТЕКУЩЕЙ комнаты по активной дате/теме
 * и только текущие надетые вещи.
 */
export function getCriticalBootAssets(options: CriticalBootAssetOptions): string[] {
  const urls: Array<string | undefined> = [
    PS2_STATIC_ASSETS.kittenGinger,
    PS2_STATIC_ASSETS.catTurn45,
    PS2_STATIC_ASSETS.catTurn90,
    PS2_STATIC_ASSETS.catTurn135,
    PS2_STATIC_ASSETS.catTurn180,
    getFurPreset(options.furPresetId).sprite,
    resolveRoomBackdropSrc(options.activeRoom, options.isNight, options.activeEventTheme).src,
    PS2_STATIC_ASSETS.decorTeddyBear,
    PS2_STATIC_ASSETS.polaroid1,
  ];

  if (options.activeEventTheme === 'march8') {
    urls.push(PS2_STATIC_ASSETS.itemTulipPs1);
  } else if (options.activeEventTheme === 'valentine') {
    urls.push(PS2_STATIC_ASSETS.itemValentineBox);
  }

  if (options.equipped.top) {
    const garment = getFittedGarmentConfig(options.equipped.top);
    if (garment) {
      urls.push(garment.dressedSrc);
      if (garment.backSrc) urls.push(garment.backSrc);
    }
  }

  const itemMap = ASSETS.items as Record<string, string>;
  const equippedExtraIds = [
    options.equipped.neck,
    options.equipped.ears,
    options.equipped.face,
    options.equipped.head,
    options.equipped.special,
  ];
  for (const id of equippedExtraIds) {
    if (!id) continue;
    const src = itemMap[id];
    if (src && isBundledAsset(src)) {
      urls.push(src);
    }
  }

  return dedupeValidUrls(urls);
}

/**
 * Группы ассетов для приоритетной подгрузки по требованию (Холодильник, Шкаф, Игры, Комнаты, Праздники).
 */
export function getAssetGroupUrls(group: AssetPreloadGroup): string[] {
  switch (group) {
    case 'fridge':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.fridgeBg,
        ...Object.values(ASSETS.food),
      ]);
    case 'wardrobe':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.wardrobeStage,
        PS2_STATIC_ASSETS.kittenGinger,
        PS2_STATIC_ASSETS.kittenBlack,
        PS2_STATIC_ASSETS.kittenWhite,
        PS2_STATIC_ASSETS.kittenGrey,
        PS2_STATIC_ASSETS.kittenSiamese,
        PS2_STATIC_ASSETS.kittenSleep,
        PS2_STATIC_ASSETS.catThrasher,
        PS2_STATIC_ASSETS.thrasherRacingBack,
        PS2_STATIC_ASSETS.catZipHoodie,
        PS2_STATIC_ASSETS.catBiker,
        PS2_STATIC_ASSETS.catFlannel,
        PS2_STATIC_ASSETS.catPinkSweater,
        PS2_STATIC_ASSETS.catY2kStreet,
        PS2_STATIC_ASSETS.catRussiaTee,
        PS2_STATIC_ASSETS.catStripedOutfit,
        PS2_STATIC_ASSETS.catGreyLongsleeve,
        PS2_STATIC_ASSETS.catAdidasTrack,
        PS2_STATIC_ASSETS.catYellowVansSet,
        PS2_STATIC_ASSETS.catXmasSweater,
        PS2_STATIC_ASSETS.catXmasPajama,
        PS2_STATIC_ASSETS.catRedAdidas,
        PS2_STATIC_ASSETS.catGraduation,
        PS2_STATIC_ASSETS.outfitGrungeStripe,
        PS2_STATIC_ASSETS.outfitCowCardigan,
        PS2_STATIC_ASSETS.outfitFrogHoodie,
        PS2_STATIC_ASSETS.outfitZipStar,
        PS2_STATIC_ASSETS.outfitVarsityStar,
        PS2_STATIC_ASSETS.outfitPlaidPajama,
        PS2_STATIC_ASSETS.outfitAcabTee,
        PS2_STATIC_ASSETS.outfitJersey99,
        PS2_STATIC_ASSETS.outfitPufferViolet,
        PS2_STATIC_ASSETS.outfitZemfiraHoodie,
        PS2_STATIC_ASSETS.outfitCreamRedStripe,
        PS2_STATIC_ASSETS.outfitIdontsmokeSweater,
        PS2_STATIC_ASSETS.outfitBikerHeart,
        PS2_STATIC_ASSETS.accHeartHeadband,
        PS2_STATIC_ASSETS.accFlowerCrown,
        PS2_STATIC_ASSETS.accHaloPs1,
        PS2_STATIC_ASSETS.accCrown1999,
        PS2_STATIC_ASSETS.accEarringsCross,
        PS2_STATIC_ASSETS.accEarringsHearts,
        PS2_STATIC_ASSETS.accEarringsStars,
        PS2_STATIC_ASSETS.accNeonAura99,
        PS2_STATIC_ASSETS.accHoloCrystal,
        PS2_STATIC_ASSETS.chokerRing,
        PS2_STATIC_ASSETS.chokerHeart,
        PS2_STATIC_ASSETS.chainLayeredCross,
        PS2_STATIC_ASSETS.pendantBee,
        PS2_STATIC_ASSETS.pendantCordStone,
        PS2_STATIC_ASSETS.earringCross,
        PS2_STATIC_ASSETS.y2kGlasses,
        PS2_STATIC_ASSETS.glassesPinkY2k,
        PS2_STATIC_ASSETS.glassesRoundRed,
        PS2_STATIC_ASSETS.glassesSquareBlack,
        PS2_STATIC_ASSETS.winterBeanie,
        PS2_STATIC_ASSETS.blackCap,
      ]);
    case 'games':
      return dedupeValidUrls([
        ...Object.values(ASSETS.food),
        PS2_STATIC_ASSETS.itemValentineBox,
        PS2_STATIC_ASSETS.itemTulipPs1,
      ]);
    case 'rooms':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.roomMarina,
        PS2_STATIC_ASSETS.roomBoy,
        PS2_STATIC_ASSETS.kittenSleep,
        PS2_STATIC_ASSETS.decorTeddyBear,
        PS2_STATIC_ASSETS.polaroid1,
      ]);
    case 'polaroids':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.polaroid1,
        PS2_STATIC_ASSETS.polaroid5m,
        PS2_STATIC_ASSETS.polaroid3,
      ]);
    case 'newyear':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.roomMarinaNewYear,
        PS2_STATIC_ASSETS.roomBoyNewYear,
        PS2_STATIC_ASSETS.giftNyRed,
        PS2_STATIC_ASSETS.giftNyPurple,
        PS2_STATIC_ASSETS.giftNyGold,
      ]);
    case 'valentine':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.roomMarinaValentine,
        PS2_STATIC_ASSETS.roomBoyValentine,
        PS2_STATIC_ASSETS.itemValentineBox,
      ]);
    case 'march8':
      return dedupeValidUrls([
        PS2_STATIC_ASSETS.roomMarinaMarch8,
        PS2_STATIC_ASSETS.roomBoyMarch8,
        PS2_STATIC_ASSETS.itemTulipPs1,
      ]);
    case 'all':
    default:
      return dedupeValidUrls([
        ...getAssetGroupUrls('rooms'),
        ...getAssetGroupUrls('polaroids'),
        ...getAssetGroupUrls('fridge'),
        ...getAssetGroupUrls('wardrobe'),
        ...getAssetGroupUrls('newyear'),
        ...getAssetGroupUrls('valentine'),
        ...getAssetGroupUrls('march8'),
        ...Object.values(PS2_STATIC_ASSETS),
      ]);
  }
}

/**
 * Этап 1 (Критичная очередь на экране загрузки PS1BootScreen):
 * Загружает ТОЛЬКО шрифты, базового котёнка, фон ТЕКУЩЕЙ комнаты и надетую одежду,
 * чтобы вход в игру занимал 1–2 секунды без блокировки на всех 61 ассетах.
 */
export async function preloadCriticalAssets(
  options: CriticalBootAssetOptions,
  onProgress: (progress: BootPreloadProgress) => void,
): Promise<void> {
  const criticalImages = getCriticalBootAssets(options);
  const prioritySrc = criticalImages[0] ?? PS2_STATIC_ASSETS.kittenGinger;
  const remainingCritical = criticalImages.slice(1);

  const hasEquippedTop = Boolean(options.equipped.top && getFittedGarmentConfig(options.equipped.top));
  const totalSteps = criticalImages.length + 1 + (hasEquippedTop ? 1 : 0);
  let completed = 0;
  let loadedImages = 0;
  const logs: string[] = ['CHECKING MEMORY CARD... OK'];

  const emit = (stageText: string, newLog?: string) => {
    if (newLog) {
      logs.push(newLog);
      if (logs.length > 5) logs.shift();
    }
    const percent = Math.min(100, Math.round((completed / Math.max(1, totalSteps)) * 100));
    onProgress({
      loaded: Math.min(loadedImages, criticalImages.length),
      total: criticalImages.length,
      percent,
      stageText,
      logs: [...logs],
    });
  };

  emit('LOADING 3D KITTEN MODEL...', 'FAST BOOT: KITTEN BASE MODEL');
  await preloadPriorityImage(prioritySrc);
  loadedImages += 1;
  completed += 1;

  emit('LOADING FONTS...', 'MOUNTING CYRILLIC BIOS FONTS...');
  await waitFontsReady();
  completed += 1;
  emit(
    `LOADING ROOM SCENE [${loadedImages}/${criticalImages.length}]...`,
    'FONTS READY (PRESS START 2P + JETBRAINS)',
  );

  let cursor = 0;
  const worker = async () => {
    while (cursor < remainingCritical.length) {
      const idx = cursor++;
      await preloadPriorityImage(remainingCritical[idx]);
      loadedImages += 1;
      completed += 1;
      emit(
        `LOADING ROOM SCENE [${loadedImages}/${criticalImages.length}]...`,
        loadedImages === criticalImages.length
          ? `CRITICAL SCENE PACK [${loadedImages}/${criticalImages.length}] READY`
          : undefined,
      );
    }
  };

  if (remainingCritical.length > 0) {
    const workers = Array.from(
      {length: Math.min(CRITICAL_POOL_CONCURRENCY, remainingCritical.length)},
      () => worker(),
    );
    await Promise.all(workers);
  }

  if (hasEquippedTop && options.equipped.top) {
    emit('DECODING OUTFIT LAYER...', 'WARMING UP ACTIVE OUTFIT LAYER...');
    const cfg = getFittedGarmentConfig(options.equipped.top);
    if (cfg) {
      await extractFittedGarment(cfg.dressedSrc, PS2_STATIC_ASSETS.kittenGinger, {
        coversLegs: cfg.coversLegs,
        shortSleeves: cfg.shortSleeves,
        coversFeet: cfg.coversFeet,
        isTankTop: cfg.isTankTop,
        alignTransform: cfg.alignTransform,
      }).catch(() => {});
    }
    completed += 1;
  }

  completed = totalSteps;
  emit('AUDIO DSP READY', 'AUDIO DSP READY · PRESS START');
}

/**
 * Приоритетная подгрузка нужной группы ассетов по требованию (когда игрок
 * открывает Еду / Шкаф / Игры или переключает комнату/праздник до завершения фона).
 */
export async function prioritizeAssetGroup(group: AssetPreloadGroup): Promise<void> {
  if (typeof Image === 'undefined') return;
  const urls = getAssetGroupUrls(group).filter((src) => !getPreloadedImage(src));
  if (urls.length === 0) return;

  let cursor = 0;
  const worker = async () => {
    while (cursor < urls.length) {
      const idx = cursor++;
      await preloadPriorityImage(urls[idx]);
    }
  };

  const workers = Array.from(
    {length: Math.min(PRIORITY_GROUP_CONCURRENCY, urls.length)},
    () => worker(),
  );
  await Promise.all(workers);
}

/**
 * Этап 2 (Тихая фоновая очередь ПОСЛЕ входа в комнату):
 * Незаметно догружает все оставшиеся спрайты пачками по 3 картинки с паузами
 * через requestIdleCallback / setTimeout, не просаживая FPS.
 */
export function startBackgroundAssetPreload(): void {
  if (backgroundPreloadStarted || typeof window === 'undefined' || typeof Image === 'undefined') {
    return;
  }
  backgroundPreloadStarted = true;

  const queue = getAssetGroupUrls('all');

  const run = async () => {
    await waitForIdleSlice();

    let cursor = 0;
    while (cursor < queue.length) {
      const batch: string[] = [];
      while (cursor < queue.length && batch.length < BACKGROUND_BATCH_SIZE) {
        const candidate = queue[cursor++];
        if (!getPreloadedImage(candidate) && !inFlightImageCache.has(candidate)) {
          batch.push(candidate);
        }
      }

      if (batch.length > 0) {
        await Promise.all(batch.map((src) => preloadPriorityImage(src)));
        await waitForIdleSlice();
      }
    }
  };

  void run();
}

/**
 * Совместимый алиас для возможного внешнего вызова.
 */
export async function preloadAllGameAssets(
  equippedTopId: string | undefined,
  onProgress: (progress: BootPreloadProgress) => void,
): Promise<void> {
  return preloadCriticalAssets(
    {
      activeRoom: 'marina',
      activeEventTheme: 'default',
      isNight: false,
      furPresetId: 'ginger',
      equipped: equippedTopId ? {top: equippedTopId} : {},
    },
    onProgress,
  );
}
