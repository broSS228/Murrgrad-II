import {
  getFittedGarmentConfig,
  PS2_STATIC_ASSETS,
} from '../config/assets';
import {extractFittedGarment} from './garmentExtractor';

export interface BootPreloadProgress {
  loaded: number;
  total: number;
  percent: number;
  stageText: string;
  logs: string[];
}

const PER_ASSET_TIMEOUT_MS = 8000;
const POOL_CONCURRENCY = 7;

/**
 * Глобальный кэш декодированных HTMLImageElement — переиспользуется в
 * SuikaFoodGame, garmentExtractor и PS1BootScreen для мгновенного (0 мс) старта
 * без повторных `new Image()` и повторного декодирования PNG.
 */
const decodedImageCache = new Map<string, HTMLImageElement>();
const inFlightImageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function getPreloadedImage(src: string): HTMLImageElement | null {
  if (!src) return null;
  const cached = decodedImageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return cached;
  }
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

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      inFlightImageCache.delete(src);
      if (ok && img.naturalWidth > 0) {
        decodedImageCache.set(src, img);
        resolve(img);
      } else {
        resolve(null);
      }
    };

    const timer = window.setTimeout(() => finish(false), PER_ASSET_TIMEOUT_MS);

    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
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

/**
 * Реальный блокирующий прелоадер всех статических PNG-ассетов `PS2_STATIC_ASSETS`,
 * веб-шрифтов (`Press Start 2P`, `JetBrains Mono`) и прогрева вырезки текущей надетой одежды.
 * В первые ~50 мс приоритетно загружает базовый спрайт котёнка для 3D-превью на экране загрузки.
 */
export async function preloadAllGameAssets(
  equippedTopId: string | undefined,
  onProgress: (progress: BootPreloadProgress) => void,
): Promise<void> {
  const prioritySrc = PS2_STATIC_ASSETS.kittenGinger;
  const newYearEventAssets = [
    PS2_STATIC_ASSETS.roomMarinaNewYear,
    PS2_STATIC_ASSETS.roomBoyNewYear,
    PS2_STATIC_ASSETS.giftNyRed,
    PS2_STATIC_ASSETS.giftNyPurple,
    PS2_STATIC_ASSETS.giftNyGold,
  ];
  const valentineEventAssets = [
    PS2_STATIC_ASSETS.roomMarinaValentine,
    PS2_STATIC_ASSETS.roomBoyValentine,
    PS2_STATIC_ASSETS.itemValentineBox,
  ];
  const march8EventAssets = [
    PS2_STATIC_ASSETS.roomMarinaMarch8,
    PS2_STATIC_ASSETS.roomBoyMarch8,
    PS2_STATIC_ASSETS.itemTulipPs1,
  ];
  const allUnique = Array.from(
    new Set(
      [
        ...newYearEventAssets,
        ...valentineEventAssets,
        ...march8EventAssets,
        ...Object.values(PS2_STATIC_ASSETS),
      ].filter((val): val is string => typeof val === 'string' && val.length > 0),
    ),
  );
  // Гарантируем, что базовый котёнок идёт самым первым, а новогодние фоны и коробки — сразу в пуле
  const uniqueImages = [
    prioritySrc,
    ...allUnique.filter((src) => src !== prioritySrc),
  ].filter(Boolean);

  const totalSteps = uniqueImages.length + 2; // +1 fonts, +1 equipped garment warmup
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
      loaded: Math.min(loadedImages, uniqueImages.length),
      total: uniqueImages.length,
      percent,
      stageText,
      logs: [...logs],
    });
  };

  // Приоритетная загрузка базового 3D-котёнка (чтобы он сразу крутился на экране загрузки)
  emit('LOADING 3D KITTEN MODEL...', 'PRIORITY PRELOAD: KITTEN BASE MODEL');
  await preloadPriorityImage(prioritySrc);
  loadedImages += 1;
  completed += 1;

  emit('LOADING FONTS...', 'MOUNTING CYRILLIC BIOS FONTS...');
  await waitFontsReady();
  completed += 1;
  emit(
    `LOADING VRAM SPRITES [${loadedImages}/${uniqueImages.length}]...`,
    'FONTS READY (PRESS START 2P + JETBRAINS)',
  );

  // Concurrent pool для всех остальных статических спрайтов
  const remainingImages = uniqueImages.slice(1);
  let cursor = 0;

  const worker = async () => {
    while (cursor < remainingImages.length) {
      const idx = cursor++;
      const src = remainingImages[idx];
      await preloadPriorityImage(src);
      loadedImages += 1;
      completed += 1;
      const shouldLog =
        loadedImages === Math.floor(uniqueImages.length / 2) ||
        loadedImages === uniqueImages.length;
      emit(
        `LOADING VRAM SPRITES [${loadedImages}/${uniqueImages.length}]...`,
        shouldLog
          ? `VRAM TEXTURE PACK [${loadedImages}/${uniqueImages.length}] DECODED`
          : undefined,
      );
    }
  };

  const workers = Array.from(
    {length: Math.min(POOL_CONCURRENCY, Math.max(1, remainingImages.length))},
    () => worker(),
  );
  await Promise.all(workers);

  // Warm up garmentExtractor ONLY for the currently equipped top outfit
  emit('DECODING TEXTURES...', 'WARMING UP ACTIVE OUTFIT LAYER...');
  if (equippedTopId) {
    const cfg = getFittedGarmentConfig(equippedTopId);
    if (cfg) {
      await extractFittedGarment(cfg.dressedSrc, PS2_STATIC_ASSETS.kittenGinger, {
        coversLegs: cfg.coversLegs,
        shortSleeves: cfg.shortSleeves,
        coversFeet: cfg.coversFeet,
      }).catch(() => {});
    }
  }
  completed = totalSteps;
  emit('AUDIO DSP READY', 'AUDIO DSP READY · PRESS START');
}
