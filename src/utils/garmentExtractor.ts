/**
 * Попиксельные Canvas-утилиты для «Муррграда» (нативный стиль PS1/PS2):
 * 1) `extractFittedGarment`: строгая вырезка 3D-одежды из полных моделей `cat-*.png` (512×512)
 *    без агрессивных цветовых эвристик — ноль дыр в свитере/Thrasher, чистка подмышек и одиночных артефактов.
 * 2) `recolorWhiteKitten`: мягкая Canvas-перекраска (multiply 65%) `kitten-white.png` строго по шерсти
 *    (глаза, розовый носик и розовые внутренние ушки всегда остаются чистыми).
 * 3) `generatePixelEyelids`: нативная генерация пиксельных век (128×128, `imageSmoothingEnabled = false`)
 *    с клонированием реальной текстуры лба и щёк текущего окраса + аккуратные пиксельные реснички
 *    для быстрого моргания (`blink`) и счастливых жмурок при поглаживании (`happy`).
 */

import {
  invalidatePreloadedImage,
  isValidLoadedImage,
  preloadPriorityImage,
} from './assetPreloader';

const CANVAS_SIZE = 512;
const EYELID_CANVAS_SIZE = 128;
const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;
export const MAX_SPRITE_CACHE_ENTRIES = 30;
export const MIN_VALID_OPAQUE_PIXELS = 100;

export class LruCache<K, V> {
  private readonly store = new Map<K, V>();
  readonly maxEntries: number;

  constructor(maxEntries: number = MAX_SPRITE_CACHE_ENTRIES) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  get(key: K): V | undefined {
    const value = this.store.get(key);
    if (value === undefined) return undefined;
    // Обновляем порядок использования (LRU)
    this.store.delete(key);
    this.store.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, value);
  }

  delete(key: K): boolean {
    return this.store.delete(key);
  }

  deleteMatching(predicate: (key: K, value: V) => boolean): number {
    let removed = 0;
    for (const [k, v] of Array.from(this.store.entries())) {
      if (predicate(k, v)) {
        this.store.delete(k);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }

  keys(): K[] {
    return Array.from(this.store.keys());
  }
}

export interface PixelEyelidTextures {
  blink: string;
  happy: string;
}

export interface GarmentAlignTransform {
  scale: number;
  dx: number;
  dy: number;
}

export interface ExtractGarmentOptions {
  coversLegs?: boolean;
  shortSleeves?: boolean;
  coversFeet?: boolean;
  isTankTop?: boolean;
  alignTransform?: GarmentAlignTransform;
}

interface NormalizedGarmentOptions {
  coversLegs: boolean;
  shortSleeves: boolean;
  coversFeet: boolean;
  isTankTop: boolean;
  alignTransform?: GarmentAlignTransform;
}

function normalizeGarmentOptions(
  options: boolean | ExtractGarmentOptions = {},
): NormalizedGarmentOptions {
  if (typeof options === 'boolean') {
    return {coversLegs: options, shortSleeves: false, coversFeet: false, isTankTop: false};
  }
  return {
    coversLegs: Boolean(options.coversLegs),
    shortSleeves: Boolean(options.shortSleeves),
    coversFeet: Boolean(options.coversFeet),
    isTankTop: Boolean(options.isTankTop),
    alignTransform: options.alignTransform,
  };
}

const garmentCache = new LruCache<string, string>(MAX_SPRITE_CACHE_ENTRIES);
const garmentInFlight = new Map<string, Promise<string>>();

const compositeCache = new LruCache<string, string>(MAX_SPRITE_CACHE_ENTRIES);
const compositeInFlight = new Map<string, Promise<string>>();

const recolorCache = new LruCache<string, string>(MAX_SPRITE_CACHE_ENTRIES);
const recolorInFlight = new Map<string, Promise<string>>();

const baseKittenCache = new LruCache<string, string>(MAX_SPRITE_CACHE_ENTRIES);
const baseKittenInFlight = new Map<string, Promise<string>>();

const eyelidCache = new LruCache<string, PixelEyelidTextures>(MAX_SPRITE_CACHE_ENTRIES);
const eyelidInFlight = new Map<string, Promise<PixelEyelidTextures>>();

/**
 * Эталонные границы канонического спрайта `kitten-ginger.webp` на холсте 512×512
 * (измерены попиксельно: topY = 40px, botY = 487px, height = 448px, centerX = 255.5px).
 */
export const CANONICAL_KITTEN_BOUNDS = {
  minY: 40,
  maxY: 487,
  height: 448,
  centerX: 255.5,
} as const;

export interface PixelBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CanonicalAlignmentTransform {
  needsAlignment: boolean;
  scale: number;
  dx: number;
  dy: number;
}

/**
 * Вычисляет аффинную нормализацию роста и центровки для спрайта `ВЕРХ` относительно канонического
 * котёнка (`kitten-ginger.webp`).
 * - Если спрайт уже совпадает по `topY`, `centerX` и `botY` (±2px, либо `coversFeet: true` для тапочек),
 *   возвращает единичное преобразование (без пересэмплирования).
 * - Для увеличенных/смещённых спрайтов (`cat-y2k-street`, `cat-pink-sweater`, `cat-biker` и др.)
 *   масштабирует строго к высоте 448px и выравнивает по линии пола и центру головы.
 */
export function computeCanonicalAlignmentTransform(
  srcBounds: PixelBounds,
  headCenterX?: number | null,
  canvasSize: number = CANVAS_SIZE,
  coversFeet: boolean = false,
): CanonicalAlignmentTransform {
  const ratio = canvasSize / CANVAS_SIZE;
  const targetMinY = CANONICAL_KITTEN_BOUNDS.minY * ratio;
  const targetMaxY = CANONICAL_KITTEN_BOUNDS.maxY * ratio;
  const targetHeight = CANONICAL_KITTEN_BOUNDS.height * ratio;
  const targetCenterX = CANONICAL_KITTEN_BOUNDS.centerX * ratio;

  const srcHeight = Math.max(1, srcBounds.maxY - srcBounds.minY + 1);
  const srcCenterX =
    typeof headCenterX === 'number' && Number.isFinite(headCenterX)
      ? headCenterX
      : (srcBounds.minX + srcBounds.maxX) / 2;

  const tolerance = 2 * ratio;
  const topAligned = Math.abs(srcBounds.minY - targetMinY) <= tolerance;
  const botAligned = coversFeet || Math.abs(srcBounds.maxY - targetMaxY) <= tolerance;
  const centerAligned = Math.abs(srcCenterX - targetCenterX) <= tolerance;

  if (topAligned && botAligned && centerAligned) {
    return {needsAlignment: false, scale: 1, dx: 0, dy: 0};
  }

  const scale = targetHeight / srcHeight;
  const dx = targetCenterX - srcCenterX * scale;
  const dy = targetMinY - srcBounds.minY * scale;

  return {needsAlignment: true, scale, dx, dy};
}

export function rgbDiff(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Строгое попиксельное правило вырезки 3D-одежды (координаты `nx, ny ∈ [0, 1]`).
 * НЕ использует агрессивных цветовых эвристик по тёплым оттенкам, чтобы не проедать
/**
 * Вычисляет оттенок HSV hue ∈ [0, 360) и насыщенность S ∈ [0, 1] для строгого
 * разделения рыжей шерсти (12°..32°), жёлтой ткани (33°..65°) и красной/бордовой ткани (< 12° / >= 330°).
 */
function rgbToHueSat(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  if (max === 0 || chroma === 0) return [0, 0, 0];
  let h = 0;
  if (max === r) {
    h = ((g - b) / chroma) % 6;
  } else if (max === g) {
    h = (b - r) / chroma + 2;
  } else {
    h = (r - g) / chroma + 4;
  }
  const hue = (h * 60 + 360) % 360;
  const sat = chroma / max;
  return [hue, sat, chroma];
}

/**
 * Жёсткий «иммунитет ткани»: цвета, которые НИКОГДА не могут быть рыжей шерстью котёнка.
 * Гарантирует 0 дыр в жёлтой футболке (`yellow_vans_set`), красно-чёрных шортах (`outfit_plaid_pajama`),
 * красной олимпийке (`red_adidas`), бордовом Thrasher (`thrasher_racing`), белой майке, розовом свитере и т.д.
 */
export function isExcludedFabricColor(r: number, g: number, b: number): boolean {
  const [hue, sat, chroma] = rgbToHueSat(r, g, b);
  const [, hslS, hslL] = rgbToHsl(r, g, b);

  // Нейтральные: белый, светло-кремовый/серый, тёмно-серый, чёрный (низкая насыщенность)
  if (chroma < 20 || sat < 0.16) {
    return true;
  }

  // Светлая кремово-бежевая вязка (`outfit_cream_red_stripe`, `outfit_cow_cardigan` и светлые свитера)
  if (hslS < 0.25 && hslL > 0.56) {
    return true;
  }

  // Глубокая теневая клетка фланели (`plaid_flannel`: тёмно-коричнево-бордовая ткань, не рыжая шерсть)
  if (r < 62 && g < 36 && r - b < 45) {
    return true;
  }

  // Яркий и приглушённый жёлтый (`yellow_vans_set`: hue 33°..68°, высокий G относительно R и B)
  if (hue >= 33 && hue <= 68 && sat >= 0.28 && g >= 58) {
    return true;
  }
  // Затенённый горчично-жёлтый на складках футболки Vans (`hue 31°..33°`, `g - b > 38`)
  if (hue >= 31 && hue < 33 && g - b > 38 && r - g < (g - b) * 0.56) {
    return true;
  }

  // Насыщенный красный, алый, бордовый (`outfit_plaid_pajama`, `red_adidas`, `thrasher_racing`)
  // Важно: реальная рыжая шерсть (даже в тени под подбородком) имеет hue >= 13° и заметный G > B.
  if ((hue < 11.5 || hue >= 328) && sat >= 0.30 && r >= 42) {
    return true;
  }

  // Холодные и розовые оттенки (зелёный, голубой, синий, фиолетовый, розовый)
  if (hue > 68 && hue < 328) {
    return true;
  }

  return false;
}

/**
 * Определяет, является ли пиксель кандидатом «рыжей шерсти исходника» для связного
 * 4-связного flood-fill удаления от открытых зон тела (с учётом эталонного `kitten-ginger`).
 */
export function isGingerFurCandidate(
  nx: number,
  ny: number,
  r: number,
  g: number,
  b: number,
  a: number,
  baseR: number,
  baseG: number,
  baseB: number,
  baseA: number,
  options: boolean | ExtractGarmentOptions = false,
): boolean {
  if (a < 10) return false;
  const {coversLegs, shortSleeves, coversFeet} = normalizeGarmentOptions(options);

  // 1. Строго ниже линии манжет (`ny >= 0.676..0.752`): открытые кремовые/белые пальчики передних лап
  //    (ниже `ny = 0.752` передних лап уже нет — там юбки/фартуки/ноги; строго внутри силуэта базового кота `baseA > 20`)
  if (ny >= 0.676 && ny <= 0.752 && (nx <= 0.354 || nx >= 0.646)) {
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const baseIsCreamPaw =
      baseA > 20 && baseR > 155 && baseG > 130 && baseB > 100 && baseR - baseB < 75;
    const isCreamFingerTip =
      baseA > 20 &&
      (ny >= 0.678 || (ny >= 0.676 && baseIsCreamPaw)) &&
      luma > 125 &&
      r >= g - 4 &&
      g >= b - 4 &&
      r - g < 44 &&
      r - b >= 8;
    if (isCreamFingerTip) return true;
    if (baseA > 20 && !isExcludedFabricColor(r, g, b) && rgbDiff(r, g, b, baseR, baseG, baseB) < 64) {
      return true;
    }
    if (baseA > 20 && ny >= 0.682 && a < 185) return true;
  }

  // 2. Любая защищённая ткань (жёлтый, красный/бордовый, белый/кремовый, чёрный, синий, розовый) — ТАБУ!
  if (isExcludedFabricColor(r, g, b)) {
    return false;
  }

  const [hue, sat] = rgbToHueSat(r, g, b);
  // Узкий коричнево-оранжевый коридор рыжей кошачьей шерсти (`hue 11.5°..33°`)
  const inGingerHue = hue >= 11.5 && hue <= 33 && sat >= 0.22 && r > g + 10 && g > b + 6 && b < 138;
  if (!inGingerHue) {
    return false;
  }

  // В зоне тапочек-уточек (`coversFeet && ny > 0.872`) тапки не трогаем
  if (coversFeet && ny > 0.872) {
    return false;
  }

  const diff = baseA > 20 ? rgbDiff(r, g, b, baseR, baseG, baseB) : 999;

  // Защита тёпло-кремовой / тауп-вязаной резинки (`outfit_cream_red_stripe`, `outfit_cow_cardigan`):
  // бежевая вязка заметно менее оранжевая по `(r - b)`, чем реальная рыжая шерсть базового котёнка.
  if (sat < 0.43 && r - g < 30 && r - b < 64 && b >= 76 && !(diff < 24 && sat >= 0.36)) {
    return false;
  }
  if (baseA > 20 && diff >= 36 && r - b < baseR - baseB - 22 && sat < 0.48) {
    return false;
  }

  const isStrongGingerTone =
    hue >= 13 &&
    hue <= 31.5 &&
    r >= 52 &&
    r - g >= 14 &&
    g - b >= 8 &&
    r - g >= (g - b) * 0.5 &&
    b < 126;

  // В зоне плеч/декольте/шеи (`0.415..0.565`), коротких рукавов (`shortSleeves`), запястий (`0.63..0.68`)
  // и полосы под ремнём/подолом допускаем теневую рыжую шерсть (сравнение с базой + строгий тон)
  const inExposedTransitionZone =
    (ny >= 0.415 && ny <= 0.565) ||
    (shortSleeves && ny >= 0.51 && ny <= 0.785 && (nx <= 0.38 || nx >= 0.62)) ||
    (ny >= 0.632 && ny <= 0.785 && (nx <= 0.36 || nx >= 0.64)) ||
    (!coversLegs && ny >= 0.715 && ny <= 0.785) ||
    (coversLegs && !coversFeet && ny >= 0.765 && ny <= 0.875);

  if (baseA > 20) {
    if (diff < 78) return true;
    if (inExposedTransitionZone && diff < 155 && isStrongGingerTone) return true;
  } else if (inExposedTransitionZone && isStrongGingerTone && r >= 82 && b < 122) {
    return true;
  }

  return false;
}

/**
 * Плавная U-образная линия среза головы под подбородком (`ny = 0.415` по бокам,
 * плавно опускается к `ny = 0.445` ровно в центре подбородка `nx = 0.5`),
 * синхронизированная с `CHIN_HEAD_CLIP_PATH`.
 */
export function getHeadCutY(nx: number, height: number): number {
  const dx = Math.abs(nx - 0.5);
  const halfSpan = 0.17;
  if (dx >= halfSpan) {
    return Math.floor(0.415 * height);
  }
  const t = dx / halfSpan;
  const u = 0.5 * (1 + Math.cos(Math.PI * t));
  return Math.floor((0.415 + 0.03 * u) * height);
}

/**
 * Канонический нижний контур щёк и подбородка котёнка (в % квадратного холста 512×512).
 * Измерен попиксельно по `kitten-ginger.webp` / `kitten-white.webp`:
 * - по бокам щёк `x = 30%..70%` линия проходит на `y = 42.4%`,
 * - плавно опускается к кончику подбородка `(50%, 46.5%)`.
 * Единый источник истины для `CHIN_HEAD_CLIP_PATH` (голова z-18), `NECK_BELOW_JAW_CLIP_PATH` (шея z-16)
 * и `<canvas>`-клиппинга в `photoBoothRenderer.ts`.
 */
export const JAW_CONTOUR_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 41.0],
  [30, 42.4],
  [42, 45.4],
  [50, 46.5],
  [58, 45.4],
  [70, 42.4],
  [100, 41.0],
];

/**
 * Линия обрезки головы и подбородка (z-18 поверх одежды z-15 и украшений шеи z-16).
 */
export const CHIN_HEAD_CLIP_PATH =
  'polygon(0% 0%, 100% 0%, 100% 41%, 70% 42.4%, 58% 45.4%, 50% 46.5%, 42% 45.4%, 30% 42.4%, 0% 41%)';

/**
 * Точное дополнение `CHIN_HEAD_CLIP_PATH`: разрешает рендер аксессуаров слота `ШЕЯ`
 * (чокеров, цепей и подвесок) СТРОГО ниже контура щёк и подбородка (0 пикселей на щеках!).
 */
export const NECK_BELOW_JAW_CLIP_PATH =
  'polygon(0% 41%, 30% 42.4%, 42% 45.4%, 50% 46.5%, 58% 45.4%, 70% 42.4%, 100% 41%, 100% 100%, 0% 100%)';

/**
 * Возвращает нормализованную координату `ny ∈ [0.41, 0.465]` нижнего контура челюсти/подбородка
 * для заданной горизонтальной координаты `nx ∈ [0, 1]`.
 */
export function getJawContourY(nx: number): number {
  const xPct = Math.max(0, Math.min(100, nx * 100));
  for (let i = 0; i < JAW_CONTOUR_POINTS.length - 1; i++) {
    const [x0, y0] = JAW_CONTOUR_POINTS[i];
    const [x1, y1] = JAW_CONTOUR_POINTS[i + 1];
    if (xPct >= x0 && xPct <= x1) {
      const t = x1 === x0 ? 0 : (xPct - x0) / (x1 - x0);
      return (y0 + (y1 - y0) * t) / 100;
    }
  }
  return 0.41;
}

/**
 * Строгое попиксельное правило вырезки 3D-одежды (координаты `nx, ny ∈ [0, 1]`).
 * Разделяет одежду на 3 строгих анатомических типа:
 * 1) Закрытая длиннорукавная (`!shortSleeves && !isTankTop`): плечи/грудь/рукава НИКОГДА не проедаются.
 * 2) Короткорукавная (`shortSleeves && !isTankTop`): стирает только открытые предплечья и шею.
 * 3) Открытая майка (`isTankTop`): открывает плечи/декольте, 100% защищая белую майку и красные шорты.
 */
export function shouldEraseGarmentPixel(
  nx: number,
  ny: number,
  r: number,
  g: number,
  b: number,
  a: number,
  baseR: number,
  baseG: number,
  baseB: number,
  baseA: number,
  options: boolean | ExtractGarmentOptions = false,
): boolean {
  if (a < 10) return true;

  const {coversLegs, shortSleeves, coversFeet, isTankTop} = normalizeGarmentOptions(options);
  const isClosedLongSleeve = !shortSleeves && !isTankTop;

  // 1. Голова и уши: плавная U-дуга под подбородком
  const headCutNy = getHeadCutY(nx, 1000) / 1000;
  if (ny < headCutNy) {
    return true;
  }

  // 2. Жёсткие нижние границы ног (если одежда не покрывает ноги или ступни)
  if (!coversLegs && ny > 0.778) {
    return true;
  }
  if (coversLegs && !coversFeet && ny > 0.872) {
    return true;
  }

  // 3. Зона шеи, плеч и декольте — строго по типу одежды
  if (isTankTop) {
    if (ny >= 0.415 && ny <= 0.57 && nx >= 0.22 && nx <= 0.78) {
      if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
        return true;
      }
    }
  } else if (shortSleeves) {
    if (ny >= 0.415 && ny <= 0.525 && Math.abs(nx - 0.5) < 0.14) {
      if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
        return true;
      }
    }
  } else if (isClosedLongSleeve) {
    // Тип 1: плечи (`nx < 0.445 || nx > 0.555`) НЕПРИКОСНОВЕННЫ! Только крошечный V-вырез строго под подбородком
    if (ny >= 0.415 && ny <= 0.505 && Math.abs(nx - 0.5) <= 0.055) {
      if (
        !isExcludedFabricColor(r, g, b) &&
        baseA > 20 &&
        rgbDiff(r, g, b, baseR, baseG, baseB) < 42 &&
        isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)
      ) {
        return true;
      }
    }
  }

  // 4. Пограничная полоса под подолом/ремнём, лодыжки и хвостик между штанинами
  if (!coversLegs && ny >= 0.715 && ny <= 0.778) {
    if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
      return true;
    }
  } else if (coversLegs && !coversFeet && ny >= 0.77 && ny <= 0.872) {
    if (isTankTop && ny < 0.84 && Math.abs(nx - 0.5) >= 0.055) {
      // Красно-чёрные клетчатые шорты майки 100% защищены
    } else if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
      return true;
    }
  } else if (coversFeet && ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055) {
    if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
      return true;
    }
  }

  // 5. Короткие рукава / майка и открытые запястья/лапки (передние лапы заканчиваются на `ny <= 0.754`)
  if ((shortSleeves || isTankTop) && ny >= 0.505 && ny <= 0.754 && (nx <= 0.39 || nx >= 0.61)) {
    if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
      return true;
    }
  }
  if (ny >= 0.635 && ny <= 0.754 && (nx <= 0.354 || nx >= 0.646)) {
    if (isGingerFurCandidate(nx, ny, r, g, b, a, baseR, baseG, baseB, baseA, options)) {
      return true;
    }
  }

  // 6. Узкая зона подмышек (только в воздухе базового котёнка `baseA < 30`)
  if (
    ny >= 0.54 &&
    ny <= 0.67 &&
    ((nx >= 0.3 && nx <= 0.355) || (nx >= 0.645 && nx <= 0.7))
  ) {
    if (baseA < 30) {
      const isTranslucentHalo = a < 180;
      const isWarmGingerFringe =
        !isExcludedFabricColor(r, g, b) && r > 155 && g > 95 && b < 110 && r - b > 60;
      if (isTranslucentHalo || isWarmGingerFringe) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Аккуратная чистка 1–2 px оранжевого антиалиасинг-ореола (defringe) СТРОГО на границе
 * «удалённая рыжая шерсть ↔ край ткани», чтобы не оставалось рыжих каёмок на манжетах, лямках и ремне,
 * при полной защите жёлтой, красной, бордовой, белой, чёрной тканей и плеч закрытых кофт.
 */
export function defringeGarmentBoundary(
  pixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
  allowedMask?: Uint8Array,
): number {
  let removed = 0;
  const toErase: number[] = [];

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (allowedMask && allowedMask[idx] === 0) continue;
      const p = idx * 4;
      const a = pixels[p + 3];
      if (a < 10) continue;

      // Проверяем, граничит ли пиксель с удалённой рыжей шерстью в радиусе 2 px
      let nearErasedFur = false;
      for (let dy = -2; dy <= 2 && !nearErasedFur; dy++) {
        const cy = y + dy;
        if (cy < 0 || cy >= height) continue;
        const cRow = cy * width;
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue;
          const cx = x + dx;
          if (cx < 0 || cx >= width) continue;
          if (erasedFurMask[cRow + cx] === 1) {
            nearErasedFur = true;
            break;
          }
        }
      }
      if (!nearErasedFur) continue;

      const r = pixels[p];
      const g = pixels[p + 1];
      const b = pixels[p + 2];
      if (isExcludedFabricColor(r, g, b)) continue;

      const [hue, sat] = rgbToHueSat(r, g, b);
      const isWarmOrangeRim =
        hue >= 12.5 &&
        hue <= 34 &&
        sat >= 0.22 &&
        r >= 46 &&
        r - g >= 10 &&
        g - b >= 6 &&
        r - b >= 26 &&
        b < 168;
      const isSemiTransparentWarmHalo = a < 185 && r > g + 8 && g > b + 4 && b < 155;

      if (isWarmOrangeRim || isSemiTransparentWarmHalo) {
        toErase.push(idx);
      }
    }
  }

  for (const idx of toErase) {
    pixels[idx * 4 + 3] = 0;
    erasedFurMask[idx] = 1;
    removed++;
  }
  return removed;
}

/**
 * Удаляет оторванные островки лапок/запястий (`y2k_street_set` и др.) и ВСЕ мелкие
 * отделившиеся ошмётки ткани площадью `< 90 px` выше линии лодыжек (`nyMax < 0.855`).
 * Никогда не затрагивает тапочки-уточки (`ny >= 0.855`) и основной силуэт одежды.
 */
function pruneIsolatedGarmentFragments(
  pixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
): number {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const comp: number[] = [];
  let removed = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i] === 1 || pixels[i * 4 + 3] < 10) continue;

    comp.length = 0;
    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail++] = i;

    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;

    while (head < tail) {
      const idx = queue[head++];
      comp.push(idx);
      const x = idx % width;
      const y = (idx - x) / width;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0) {
        const n = idx - 1;
        if (visited[n] === 0 && pixels[n * 4 + 3] >= 10) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (x < width - 1) {
        const n = idx + 1;
        if (visited[n] === 0 && pixels[n * 4 + 3] >= 10) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (visited[n] === 0 && pixels[n * 4 + 3] >= 10) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y < height - 1) {
        const n = idx + width;
        if (visited[n] === 0 && pixels[n * 4 + 3] >= 10) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    const nyMin = minY / height;
    const nyMax = maxY / height;
    const nxMin = minX / width;
    const nxMax = maxX / width;

    const isDetachedPawOrWrist =
      comp.length <= 900 &&
      nyMin >= 0.635 &&
      nyMax <= 0.795 &&
      (nxMax <= 0.38 || nxMin >= 0.62);

    const isSmallStrayFragment = comp.length < 90 && nyMax < 0.855;

    if (isDetachedPawOrWrist || isSmallStrayFragment) {
      for (let k = 0; k < comp.length; k++) {
        const cIdx = comp[k];
        pixels[cIdx * 4 + 3] = 0;
        erasedFurMask[cIdx] = 1;
      }
      removed += comp.length;
    }
  }

  return removed;
}

/**
 * Морфологическая очистка торчащих 1–2 px «усов»/бахромы (пиксели с `<= 1` ортогональным непрозрачным соседом).
 */
function pruneThinWhiskers(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  passes: number = 2,
): number {
  let removed = 0;
  const toErase: number[] = [];

  for (let pass = 0; pass < passes; pass++) {
    toErase.length = 0;
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        if (pixels[idx * 4 + 3] < 10) continue;
        let ortho = 0;
        if (pixels[(idx - 1) * 4 + 3] >= 10) ortho++;
        if (pixels[(idx + 1) * 4 + 3] >= 10) ortho++;
        if (pixels[(idx - width) * 4 + 3] >= 10) ortho++;
        if (pixels[(idx + width) * 4 + 3] >= 10) ortho++;
        if (ortho <= 1) {
          toErase.push(idx);
        }
      }
    }
    if (toErase.length === 0) break;
    for (let i = 0; i < toErase.length; i++) {
      pixels[toErase[i] * 4 + 3] = 0;
    }
    removed += toErase.length;
  }

  return removed;
}

/**
 * Для короткорукавных топов (`striped_outfit` и др.) стирает две торчащие тёмные вертикальные
 * полоски тени воротника (`width <= 10 px`), изолированные прозрачностью слева и справа
 * в верхней полосе шеи (`ny ∈ [0.415, 0.482]`, `nx ∈ [0.36, 0.64]`).
 */
function eraseShortSleeveCollarBars(
  pixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
): number {
  const yStart = Math.floor(0.415 * height);
  const yEnd = Math.ceil(0.482 * height);
  const xMin = Math.floor(0.35 * width);
  const xMax = Math.ceil(0.65 * width);
  let removed = 0;

  for (let y = yStart; y <= yEnd; y++) {
    const row = y * width;
    let x = xMin;
    while (x <= xMax) {
      if (pixels[(row + x) * 4 + 3] < 10) {
        x++;
        continue;
      }
      const runStart = x;
      let lumaSum = 0;
      while (x <= xMax && pixels[(row + x) * 4 + 3] >= 10) {
        const p = (row + x) * 4;
        lumaSum += 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
        x++;
      }
      const runEnd = x - 1;
      const runWidth = runEnd - runStart + 1;
      const leftClear = runStart > 0 && pixels[(row + runStart - 1) * 4 + 3] < 10;
      const rightClear = runEnd < width - 1 && pixels[(row + runEnd + 1) * 4 + 3] < 10;
      const meanLuma = lumaSum / runWidth;

      if (runWidth <= 10 && leftClear && rightClear && meanLuma < 115) {
        for (let rx = runStart; rx <= runEnd; rx++) {
          const idx = row + rx;
          pixels[idx * 4 + 3] = 0;
          erasedFurMask[idx] = 1;
          removed++;
        }
      }
    }
  }

  // Асимметричная чёрная точка/пик на одном плече-воротнике (`striped_outfit`: y=237..241, x=184..195)
  // Защищаем насыщенную бордовую/красную ленту (`graduation_dress` левая сторона, `r - g > 20`)
  const asymYEnd = Math.ceil(0.473 * height);
  const toClearAsym: number[] = [];
  for (let y = yStart; y <= asymYEnd; y++) {
    const row = y * width;
    for (let x = xMin; x <= xMax; x++) {
      const idx = row + x;
      const p = idx * 4;
      if (pixels[p + 3] < 10) continue;
      const r = pixels[p];
      const g = pixels[p + 1];
      if (r - g > 20) continue;
      const mirrorX = width - 1 - x;
      let mirrorHasFabric = false;
      for (let dx = -2; dx <= 2; dx++) {
        const mx = mirrorX + dx;
        if (mx >= 0 && mx < width && pixels[(row + mx) * 4 + 3] >= 24) {
          mirrorHasFabric = true;
          break;
        }
      }
      if (!mirrorHasFabric) {
        toClearAsym.push(idx);
      }
    }
  }
  for (const idx of toClearAsym) {
    pixels[idx * 4 + 3] = 0;
    erasedFurMask[idx] = 1;
    removed++;
  }

  return removed;
}

/**
 * Морфологическое открытие (erosion → dilation радиуса `radius = 2` по круговой маске)
 * на финальной бинарной маске одежды (`alpha >= 24`).
 * Полностью срезает любые торчащие тонкие 1–4px хвостики, отростки, усы и рваные ошмётки
 * (`graduation_dress` нижний правый хвост, `outfit_cow_cardigan` подмышки/низ, `striped_outfit` края рук),
 * сохраняя тонкие лямки майки (`skipAboveY` при `isTankTop`) и верхние плечи закрытых кофт.
 */
export function morphologicalOpenGarmentMask(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number = 2,
  skipAboveY: number = 0,
  preserveClosedShoulderTop: boolean = false,
): number {
  const total = width * height;
  const srcOpaque = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (pixels[i * 4 + 3] >= 24) {
      srcOpaque[i] = 1;
    }
  }

  const r2 = radius * radius;
  const offsets: Array<[number, number]> = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= r2) {
        offsets.push([dx, dy]);
      }
    }
  }

  // 1. Эрозия
  const eroded = new Uint8Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (srcOpaque[idx] === 0) continue;
      let allInside = true;
      for (let k = 0; k < offsets.length; k++) {
        const nx = x + offsets[k][0];
        const ny = y + offsets[k][1];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height || srcOpaque[ny * width + nx] === 0) {
          allInside = false;
          break;
        }
      }
      if (allInside) {
        eroded[idx] = 1;
      }
    }
  }

  // 2. Дилатация (строго в пределах исходных пикселей `srcOpaque === 1`, чтобы не наращивать фон)
  const opened = new Uint8Array(total);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (eroded[idx] === 0) continue;
      for (let k = 0; k < offsets.length; k++) {
        const nx = x + offsets[k][0];
        const ny = y + offsets[k][1];
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const nIdx = ny * width + nx;
          if (srcOpaque[nIdx] === 1) {
            opened[nIdx] = 1;
          }
        }
      }
    }
  }

  let removed = 0;
  for (let y = 0; y < height; y++) {
    if (y < skipAboveY) continue;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (srcOpaque[idx] === 0 || opened[idx] === 1) continue;
      // Для закрытых длиннорукавных свитеров/пижам сохраняем верхний край плеч у линии среза головы
      if (preserveClosedShoulderTop) {
        const nx = x / width;
        const headCut = getHeadCutY(nx, height);
        if (y <= headCut + 5 && nx >= 0.28 && nx <= 0.72) continue;
      }
      pixels[idx * 4 + 3] = 0;
      removed++;
    }
  }

  return removed;
}

/**
 * Выравнивает нижний срез длинных рукавов (манжет) симметрично между левой и правой рукой
 * (`nx <= 0.342` и `nx >= 0.658`, `ny ∈ [0.64, 0.72]`), убирая торчащие рваные зубцы ниже манжет.
 */
function levelSymmetricSleeveCuffs(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  const yStart = Math.floor(0.645 * height);
  const yEnd = Math.min(height - 1, Math.ceil(0.725 * height));
  const leftMinX = Math.floor(0.24 * width);
  const leftMaxX = Math.floor(0.34 * width);
  const rightMinX = Math.ceil(0.66 * width);
  const rightMaxX = Math.ceil(0.76 * width);

  const findMainCuffBottomY = (xFrom: number, xTo: number): number => {
    let lastSolidY = -1;
    for (let y = yStart; y <= yEnd; y++) {
      const row = y * width;
      let cnt = 0;
      for (let x = xFrom; x <= xTo; x++) {
        if (pixels[(row + x) * 4 + 3] >= 128) cnt++;
      }
      // Настоящая манжета имеет ширину >= 18 px; более узкие ошмётки ниже — рваная бахрома!
      if (cnt >= 18) {
        lastSolidY = y;
      }
    }
    return lastSolidY;
  };

  const leftBot = findMainCuffBottomY(leftMinX, leftMaxX);
  const rightBot = findMainCuffBottomY(rightMinX, rightMaxX);
  if (leftBot < 0 || rightBot < 0) return 0;

  // Симметричная линия манжеты — по более аккуратной (верхней) стороне + 1 px допуска
  const cutY = Math.min(leftBot, rightBot) + 1;
  let removed = 0;
  for (let y = cutY + 1; y <= yEnd; y++) {
    const row = y * width;
    for (let x = leftMinX; x <= leftMaxX; x++) {
      const p = (row + x) * 4;
      if (pixels[p + 3] > 0) {
        pixels[p + 3] = 0;
        removed++;
      }
    }
    for (let x = rightMinX; x <= rightMaxX; x++) {
      const p = (row + x) * 4;
      if (pixels[p + 3] > 0) {
        pixels[p + 3] = 0;
        removed++;
      }
    }
  }
  return removed;
}

/**
 * Жёсткая непрозрачность ткани (`alpha = 255`) для ВСЕХ внутренних пикселей очищенной маски одежды:
 * исключает просвечивание шерсти/живота через полупрозрачные резинки (`outfit_cow_cardigan`) и подмышки.
 * Мягкий антиалиасинг допускается СТРОГО на самом внешнем 1px контуре.
 */
export function enforceHardFabricOpacity(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  const total = width * height;
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (pixels[i * 4 + 3] >= 24) {
      mask[i] = 1;
    } else {
      pixels[i * 4 + 3] = 0;
    }
  }

  let hardened = 0;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (mask[idx] === 0) continue;
      const p = idx * 4;
      const a = pixels[p + 3];

      const isInterior =
        x > 0 &&
        x < width - 1 &&
        y > 0 &&
        y < height - 1 &&
        mask[idx - 1] === 1 &&
        mask[idx + 1] === 1 &&
        mask[idx - width] === 1 &&
        mask[idx + width] === 1;

      if (isInterior) {
        if (a < 255) {
          pixels[p + 3] = 255;
          hardened++;
        }
      } else if (a >= 140) {
        if (a < 255) {
          pixels[p + 3] = 255;
          hardened++;
        }
      } else if (a < 48) {
        pixels[p + 3] = 0;
      }
    }
  }

  return hardened;
}

/**
 * Для короткорукавных футболок и маек (`yellow_vans_set`, `striped_outfit`, `outfit_plaid_pajama`):
 * аккуратно снимает 1–3 px тёмно-коричневой/серой тени подмышек (`luma < 105`) по боковому контуру
 * светлой ткани корпуса (`ny ∈ [0.54, 0.725]`), когда внутренняя ткань в 4–7 px глубже светлая (`luma > 135`).
 * Тёмные футболки/платья (`outfit_acab_tee`, `graduation_dress`) имеют тёмный интерьер и не затрагиваются!
 */
function cleanShortSleeveArmpitShadows(
  pixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
): number {
  const yStart = Math.floor(0.54 * height);
  const yEnd = Math.min(height - 3, Math.ceil(0.725 * height));
  const leftMinX = Math.floor(0.32 * width);
  const leftMaxX = Math.ceil(0.43 * width);
  const rightMinX = Math.floor(0.57 * width);
  const rightMaxX = Math.ceil(0.68 * width);
  let removed = 0;

  const isBrightInteriorInward = (x: number, y: number, inwardDir: number): boolean => {
    let brightCount = 0;
    for (let dy = -2; dy <= 2; dy++) {
      const cy = y + dy;
      if (cy < 0 || cy >= height) continue;
      const cRow = cy * width;
      for (let step = 4; step <= 7; step++) {
        const cx = x + inwardDir * step;
        if (cx < 0 || cx >= width) continue;
        const p = (cRow + cx) * 4;
        if (pixels[p + 3] < 180) continue;
        const luma = 0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2];
        if (luma > 135) {
          brightCount++;
          if (brightCount >= 3) return true;
        }
      }
    }
    return false;
  };

  const hasSleeveOutward = (x: number, row: number, outwardDir: number): boolean => {
    for (let step = 3; step <= 14; step++) {
      const cx = x + outwardDir * step;
      if (cx < 0 || cx >= width) break;
      if (pixels[(row + cx) * 4 + 3] >= 128) return true;
    }
    return false;
  };

  const toErase: number[] = [];
  for (let pass = 0; pass < 3; pass++) {
    toErase.length = 0;
    for (let y = yStart; y <= yEnd; y++) {
      const row = y * width;

      // Левая сторона туловища (`inwardDir = +1`, `outwardDir = -1`)
      for (let x = leftMinX; x <= leftMaxX; x++) {
        const idx = row + x;
        const p = idx * 4;
        if (pixels[p + 3] < 10) continue;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma >= 105) continue;
        const [hue, sat] = rgbToHueSat(r, g, b);
        if (hue >= 31 && hue <= 68 && sat >= 0.45) continue;

        const outwardClear =
          (x > 0 && (pixels[(idx - 1) * 4 + 3] < 10 || erasedFurMask[idx - 1] === 1)) ||
          (x > 1 && (pixels[(idx - 2) * 4 + 3] < 10 || erasedFurMask[idx - 2] === 1));
        if (outwardClear && !hasSleeveOutward(x, row, -1) && isBrightInteriorInward(x, y, 1)) {
          toErase.push(idx);
        }
      }

      // Правая сторона туловища (`inwardDir = -1`, `outwardDir = +1`)
      for (let x = rightMinX; x <= rightMaxX; x++) {
        const idx = row + x;
        const p = idx * 4;
        if (pixels[p + 3] < 10) continue;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma >= 105) continue;
        const [hue, sat] = rgbToHueSat(r, g, b);
        if (hue >= 31 && hue <= 68 && sat >= 0.45) continue;

        const outwardClear =
          (x < width - 1 && (pixels[(idx + 1) * 4 + 3] < 10 || erasedFurMask[idx + 1] === 1)) ||
          (x < width - 2 && (pixels[(idx + 2) * 4 + 3] < 10 || erasedFurMask[idx + 2] === 1));
        if (outwardClear && !hasSleeveOutward(x, row, 1) && isBrightInteriorInward(x, y, -1)) {
          toErase.push(idx);
        }
      }
    }

    if (toErase.length === 0) break;
    for (let i = 0; i < toErase.length; i++) {
      const idx = toErase[i];
      pixels[idx * 4 + 3] = 0;
      erasedFurMask[idx] = 1;
    }
    removed += toErase.length;
  }

  return removed;
}

/**
 * Направленный сверху вниз 4-связный flood-fill в центральном V-вырезе / горловине от линии `headCutY`:
 * - Чистит 100% рыжих треугольников на груди у `outfit_biker_heart`, `black_zip_hoodie`,
 *   `outfit_zemfira_hoodie`, `outfit_idontsmoke_sweater`, `grey_longsleeve` и уголки горловины `xmas_pajama`.
 * - Натыкаясь на сплошной серый/тёмный/красный/зелёный воротник (как у `xmas_pajama` или `xmas_sweater`),
 *   поток мгновенно останавливается и НИКОГДА не проникает на плечи или в принт на груди!
 */
function clearDirectionalNeckOpening(
  pixels: Uint8ClampedArray,
  basePixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
): number {
  const total = width * height;
  const maxNeckY = Math.min(height - 1, Math.floor(0.565 * height));
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const neckErased = new Uint8Array(total);
  let head = 0;
  let tail = 0;

  const isInsideVNeckFunnel = (x: number, y: number): boolean => {
    const nx = x / width;
    const ny = y / height;
    if (y < getHeadCutY(nx, height) || y > maxNeckY) return false;
    const t = Math.max(0, Math.min(1, (ny - 0.44) / 0.125));
    const maxHalfW = 0.138 - 0.046 * t;
    return Math.abs(nx - 0.5) <= maxHalfW;
  };

  const isWarmNeckGinger = (idx: number, checkSymmetry: boolean = true): boolean => {
    const p = idx * 4;
    if (pixels[p + 3] < 10) return false;
    const r = pixels[p];
    const g = pixels[p + 1];
    const b = pixels[p + 2];
    if (isExcludedFabricColor(r, g, b)) return false;

    const [hue, sat] = rgbToHueSat(r, g, b);
    if (hue < 10 || hue > 38 || sat < 0.21) return false;
    if (r <= g + 6 || g <= b + 3 || b >= 158) return false;

    // За пределами узкого центрального подбородка (`|nx - 0.5| > 0.058`) требуем горизонтальную
    // симметрию открытой шеи: одиночные асимметричные эмблемы (золотой значок-корона на левой ленте
    // `graduation_dress`) имеют тёмную ткань с зеркальной стороны и НИКОГДА не стираются!
    if (checkSymmetry) {
      const x = idx % width;
      const y = (idx - x) / width;
      if (Math.abs(x / width - 0.5) > 0.058) {
        const mirrorX = width - 1 - x;
        const row = y * width;
        let mirrorHasNeckOrEmpty = false;
        for (let dx = -3; dx <= 3; dx++) {
          const mx = mirrorX + dx;
          if (mx < 0 || mx >= width) continue;
          const mIdx = row + mx;
          const mp = mIdx * 4;
          if (pixels[mp + 3] < 10) {
            mirrorHasNeckOrEmpty = true;
            break;
          }
          const mr = pixels[mp];
          const mg = pixels[mp + 1];
          const mb = pixels[mp + 2];
          if (!isExcludedFabricColor(mr, mg, mb)) {
            const [mh, ms] = rgbToHueSat(mr, mg, mb);
            if (mh >= 10 && mh <= 39 && ms >= 0.20 && mr > mg + 5 && mb < 160) {
              mirrorHasNeckOrEmpty = true;
              break;
            }
          }
        }
        if (!mirrorHasNeckOrEmpty) return false;
      }
    }

    // Не трогаем тёплую светлую кремовую вязку, сильно отличающуюся от рыжей шерсти
    const ba = basePixels[p + 3];
    if (ba > 20) {
      const diff = rgbDiff(r, g, b, basePixels[p], basePixels[p + 1], basePixels[p + 2]);
      if (diff < 120) return true;
      // В глубокой тени под подбородком рыжая шерсть темнее базовой, но имеет чистый оранжевый тон
      return hue >= 12 && hue <= 35 && sat >= 0.32 && r - g >= 10 && g - b >= 6 && b < 128;
    }
    return false;
  };

  // Засеиваем строго вдоль верхней линии среза `headCutY .. headCutY + 2`
  const xMinSeed = Math.floor(0.36 * width);
  const xMaxSeed = Math.ceil(0.64 * width);
  for (let x = xMinSeed; x <= xMaxSeed; x++) {
    const startY = getHeadCutY(x / width, height);
    for (let dy = 0; dy <= 2; dy++) {
      const y = startY + dy;
      if (y > maxNeckY) break;
      const idx = y * width + x;
      if (visited[idx] === 1) continue;
      if (pixels[idx * 4 + 3] < 10 || isWarmNeckGinger(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  let removed = 0;
  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    if (pixels[p + 3] >= 10) {
      pixels[p + 3] = 0;
      erasedFurMask[idx] = 1;
      neckErased[idx] = 1;
      removed++;
    }

    const x = idx % width;
    const y = (idx - x) / width;

    // Разрешаем движение влево, вправо и ВНИЗ (и на 1 шаг вверх внутри уже открытой полости)
    const neighbors = [idx - 1, idx + 1, idx + width, idx - width];
    for (let k = 0; k < 4; k++) {
      const nIdx = neighbors[k];
      if (nIdx < 0 || nIdx >= total || visited[nIdx] === 1) continue;
      const nx = nIdx % width;
      const ny = (nIdx - nx) / width;
      if (Math.abs(nx - x) > 1) continue;
      if (!isInsideVNeckFunnel(nx, ny)) continue;
      if (pixels[nIdx * 4 + 3] < 10 || isWarmNeckGinger(nIdx)) {
        visited[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  // 1px оранжевый defringe строго по контуру вычищенного V-выреза (защищая ткань воротника)
  if (removed > 0) {
    const toDefringe: number[] = [];
    for (let y = Math.floor(0.415 * height); y <= maxNeckY; y++) {
      const row = y * width;
      for (let x = xMinSeed; x <= xMaxSeed; x++) {
        const idx = row + x;
        if (!isInsideVNeckFunnel(x, y)) continue;
        const p = idx * 4;
        if (pixels[p + 3] < 10) continue;
        let touchesNeck = false;
        for (let dy = -1; dy <= 1 && !touchesNeck; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cx = x + dx;
            const cy = y + dy;
            if (cx >= 0 && cx < width && cy >= 0 && cy < height && neckErased[cy * width + cx] === 1) {
              touchesNeck = true;
              break;
            }
          }
        }
        if (!touchesNeck) continue;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        if (isExcludedFabricColor(r, g, b)) continue;
        const [hue, sat] = rgbToHueSat(r, g, b);
        if (hue >= 11 && hue <= 37 && sat >= 0.20 && r > g + 6 && g > b + 3 && b < 165) {
          toDefringe.push(idx);
        }
      }
    }
    for (const idx of toDefringe) {
      pixels[idx * 4 + 3] = 0;
      erasedFurMask[idx] = 1;
      removed++;
    }
  }

  return removed;
}

/**
 * Убирает светлую полосу чужого белого подбородка под шеей (`cat-xmas-sweater.webp`, y=238..245),
 * срабатывая СТРОГО когда прямо под ней лежит насыщенный зелёный воротник свитера (`g > r + 8 && g > b + 5`).
 * Никогда не трогает белые воротники (`graduation_dress`, `outfit_cow_cardigan`) и белые узоры на манжетах!
 */
function eraseGreenCollarPaleChinStrip(
  pixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
): number {
  const xMin = Math.floor(0.39 * width);
  const xMax = Math.ceil(0.61 * width);
  const collarYMin = Math.floor(0.468 * height);
  const collarYMax = Math.ceil(0.518 * height);

  let greenCollarPx = 0;
  for (let y = collarYMin; y <= collarYMax; y++) {
    const row = y * width;
    for (let x = xMin; x <= xMax; x++) {
      const p = (row + x) * 4;
      if (pixels[p + 3] < 24) continue;
      const r = pixels[p];
      const g = pixels[p + 1];
      const b = pixels[p + 2];
      if (g > r + 8 && g > b + 5 && g >= 30 && r < 110) {
        greenCollarPx++;
      }
    }
  }
  if (greenCollarPx < 60) return 0;

  const maxChinY = Math.ceil(0.492 * height);
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isPaleChinPixel = (idx: number): boolean => {
    const p = idx * 4;
    if (pixels[p + 3] < 10) return false;
    const r = pixels[p];
    const g = pixels[p + 1];
    const b = pixels[p + 2];
    // Останавливаемся на зелёной вязке свитера
    if (g > r + 5 && g > b + 4) return false;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const [, sat] = rgbToHueSat(r, g, b);
    return luma > 88 && sat < 0.24;
  };

  for (let x = xMin; x <= xMax; x++) {
    const cutY = getHeadCutY(x / width, height);
    for (let dy = 0; dy <= 3; dy++) {
      const y = cutY + dy;
      if (y > maxChinY) break;
      const idx = y * width + x;
      if (visited[idx] === 1) continue;
      if (pixels[idx * 4 + 3] < 10 || isPaleChinPixel(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  let removed = 0;
  while (head < tail) {
    const idx = queue[head++];
    if (pixels[idx * 4 + 3] >= 10) {
      pixels[idx * 4 + 3] = 0;
      erasedFurMask[idx] = 1;
      removed++;
    }
    const x = idx % width;
    const y = (idx - x) / width;
    const neighbors = [idx - 1, idx + 1, idx + width];
    for (let k = 0; k < 3; k++) {
      const nIdx = neighbors[k];
      const nx = nIdx % width;
      const ny = (nIdx - nx) / width;
      if (nx < xMin || nx > xMax || ny > maxChinY || visited[nIdx] === 1) continue;
      if (pixels[nIdx * 4 + 3] < 10 || isPaleChinPixel(nIdx)) {
        visited[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  return removed;
}

/**
 * Вычисляет для каждого столбца `x` верхнюю границу жёлтого плюша тапок-уточек `slipperTopY(x)`
 * (строго для комплекта с обувью `yellow_vans_set`, `coversFeet === true`).
 * Возвращает массив длины `width`, где `-1` означает отсутствие жёлтого тапка в данном столбце.
 */
export function computeYellowSlipperTopY(
  origPixels: Uint8ClampedArray,
  width: number,
  height: number,
): Int32Array {
  const topY = new Int32Array(width);
  topY.fill(-1);
  const yScanStart = Math.floor(0.858 * height);
  const yScanEnd = Math.min(height - 1, Math.ceil(0.955 * height));

  for (let x = 0; x < width; x++) {
    for (let y = yScanStart; y <= yScanEnd; y++) {
      const p = (y * width + x) * 4;
      if (origPixels[p + 3] < 24) continue;
      const r = origPixels[p];
      const g = origPixels[p + 1];
      const b = origPixels[p + 2];
      const [hue, sat] = rgbToHueSat(r, g, b);
      // Жёлтый плюш тапок-уточек (`hue ∈ [41°..68°]`, высокая яркость и насыщенность)
      if (hue >= 41 && hue <= 68 && sat >= 0.22 && r >= 110 && g >= 95) {
        topY[x] = y;
        break;
      }
    }
  }

  return topY;
}

/**
 * Для сетов с обувью (`yellow_vans_set`, `coversFeet === true`):
 * 1) 100% защищает оба тапка-уточки (`y >= slipperTopY[x]`): восстанавливает жёлтый плюш,
 *    оранжевые клювы и чёрные глазки напрямую из выровненного исходника (`alpha = 255`) и
 *    прогоняет `fillInteriorMaskHoles` строго внутри нижней зоны тапок — 0 дыр в мордочках уток!
 * 2) Удаляет рыжую шерсть щиколоток СТРОГО выше `slipperTopY[x]` (в узкой щели между чёрными шортами
 *    и верхним краем тапок + мелкие рыжие артефакты хвоста по центру под шортами).
 */
function eraseCoveredFeetAnkleFur(
  pixels: Uint8ClampedArray,
  origPixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
): number {
  const slipperTopY = computeYellowSlipperTopY(origPixels, width, height);
  const yStart = Math.floor(0.84 * height);
  const yAnkleEnd = Math.min(height - 1, Math.floor(0.904 * height));
  const ySlipperSlice = Math.floor(0.858 * height);
  const xMin = Math.floor(0.32 * width);
  const xMax = Math.ceil(0.68 * width);
  const ankleErased = new Uint8Array(width * height);
  let removed = 0;

  // 1. 100% восстановление тапок-уточек (`y >= slipperTopY[x]`) из выровненного исходника —
  //    оранжевые клювы, чёрные глазки и жёлтый плюш неприкосновенны (`alpha = 255`)!
  for (let x = 0; x < width; x++) {
    const sTop = slipperTopY[x];
    if (sTop < 0) continue;
    for (let y = sTop; y < height; y++) {
      const idx = y * width + x;
      const p = idx * 4;
      const oa = origPixels[p + 3];
      if (oa < 20) continue;
      pixels[p] = origPixels[p];
      pixels[p + 1] = origPixels[p + 1];
      pixels[p + 2] = origPixels[p + 2];
      pixels[p + 3] = oa >= 128 ? 255 : oa;
      erasedFurMask[idx] = 0;
    }
  }

  // Защищаем 1–3px затенённую вертикальную боковину тапок ниже линии щиколотки (`y >= 0.902 * height`)
  const yRimStart = Math.floor(0.902 * height);
  for (let y = yRimStart; y < height; y++) {
    const row = y * width;
    for (let x = xMin; x <= xMax; x++) {
      if (slipperTopY[x] >= 0) continue;
      const idx = row + x;
      const p = idx * 4;
      const oa = origPixels[p + 3];
      if (oa < 24) continue;
      let nearSlipper = false;
      for (let dx = -4; dx <= 4; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < width && slipperTopY[nx] >= 0 && y >= slipperTopY[nx]) {
          nearSlipper = true;
          break;
        }
      }
      if (nearSlipper) {
        pixels[p] = origPixels[p];
        pixels[p + 1] = origPixels[p + 1];
        pixels[p + 2] = origPixels[p + 2];
        pixels[p + 3] = oa >= 128 ? 255 : oa;
        erasedFurMask[idx] = 0;
      }
    }
  }

  // Прогоняем `fillInteriorMaskHoles` строго по нижней полосе тапок, чтобы в мордочках уток было 0 дыр
  const slipperSliceHeight = height - ySlipperSlice;
  if (slipperSliceHeight > 0) {
    const sliceOffset = ySlipperSlice * width * 4;
    fillInteriorMaskHoles(
      pixels.subarray(sliceOffset),
      origPixels.subarray(sliceOffset),
      width,
      slipperSliceHeight,
    );
  }

  // 2. Чистка рыжих щиколоток СТРОГО выше `slipperTopY[x]` (между чёрными шортами и верхним краем тапка)
  //    + одиночные рыжие артефакты хвоста по центру под шортами
  for (let y = yStart; y <= yAnkleEnd; y++) {
    const row = y * width;
    for (let x = xMin; x <= xMax; x++) {
      // ЖЁСТКАЯ ЗАЩИТА ТАПКОВ: ниже или на уровне `slipperTopY[x]` не стираем ни одного пикселя!
      if (slipperTopY[x] >= 0 && y >= slipperTopY[x]) continue;
      const idx = row + x;
      const p = idx * 4;
      if (pixels[p + 3] < 10) continue;
      const r = pixels[p];
      const g = pixels[p + 1];
      const b = pixels[p + 2];
      const [hue, sat] = rgbToHueSat(r, g, b);
      // Сохраняем чёрные шорты (низкая яркость `r < 42`) и жёлтый плюш (`hue >= 41.5°`)
      if (hue >= 8 && hue < 41.5 && sat >= 0.16 && r >= 42 && r > g + 5 && g > b + 3 && b < 165) {
        pixels[p + 3] = 0;
        erasedFurMask[idx] = 1;
        ankleErased[idx] = 1;
        removed++;
      }
    }
  }

  // 1px чистка тёплой каймы на стыке шорт/щиколотки — СТРОГО выше `slipperTopY[x]`!
  if (removed > 0) {
    const toErase: number[] = [];
    for (let y = yStart; y <= yAnkleEnd; y++) {
      const row = y * width;
      for (let x = xMin; x <= xMax; x++) {
        if (slipperTopY[x] >= 0 && y >= slipperTopY[x]) continue;
        const idx = row + x;
        const p = idx * 4;
        if (pixels[p + 3] < 10) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cx = x + dx;
            const cy = y + dy;
            if (cx >= 0 && cx < width && cy >= 0 && cy < height && ankleErased[cy * width + cx] === 1) {
              near = true;
              break;
            }
          }
        }
        if (!near) continue;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        const [hue, sat] = rgbToHueSat(r, g, b);
        if (hue >= 8 && hue < 42 && sat >= 0.14 && r > g + 4 && b < 165) {
          toErase.push(idx);
        }
      }
    }
    for (const idx of toErase) {
      pixels[idx * 4 + 3] = 0;
      erasedFurMask[idx] = 1;
      removed++;
    }
  }

  return removed;
}

/**
 * Точечная зачистка одиночных артефактов на 2 конкретных спрайтах:
 * 1) `outfit_varsity_star`: рыже-коричневое пятно складки подмышки внутри белого левого рукава
 *    (нейтрализуется в чистый тон соседней белой ткани, когда вокруг белая ткань рукава).
 * 2) `outfit_plaid_pajama` (`isTankTop`): 1–2px жёлто-оранжевая кайма на левом краю белой майки.
 */
function cleanTargetedSingleSpots(
  pixels: Uint8ClampedArray,
  erasedFurMask: Uint8Array,
  width: number,
  height: number,
  isTankTop: boolean,
): number {
  let fixed = 0;

  // 1) Для открытой майки (`isTankTop`): 1–2 px тёпло-бежевая/оранжевая кайма по краю белой ткани у подмышки
  if (isTankTop) {
    const yStart = Math.floor(0.47 * height);
    const yEnd = Math.ceil(0.65 * height);
    const xStart = Math.floor(0.37 * width);
    const xEnd = Math.ceil(0.63 * width);
    const toErase: number[] = [];
    for (let y = yStart; y <= yEnd; y++) {
      const row = y * width;
      for (let x = xStart; x <= xEnd; x++) {
        const idx = row + x;
        const p = idx * 4;
        if (pixels[p + 3] < 10) continue;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        // Красные клетчатые шорты и тёмные полосы защищены
        if (r > 100 && g < 65) continue;
        if (r - b < 24 || r <= g + 6) continue;
        // Проверяем, что пиксель лежит строго на границе с удалённой рыжей шерстью (в радиусе 2 px)
        let nearErased = false;
        for (let dy = -2; dy <= 2 && !nearErased; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const cx = x + dx;
            const cy = y + dy;
            if (cx >= 0 && cx < width && cy >= 0 && cy < height && erasedFurMask[cy * width + cx] === 1) {
              nearErased = true;
              break;
            }
          }
        }
        if (nearErased) {
          toErase.push(idx);
        }
      }
    }
    for (const idx of toErase) {
      pixels[idx * 4 + 3] = 0;
      erasedFurMask[idx] = 1;
      fixed++;
    }
    return fixed;
  }

  // 2) Внутреннее рыже-коричневое пятно на белом левом рукаве (`outfit_varsity_star`: x=180..202, y=268..326)
  // Срабатывает ТОЛЬКО если левый рукав вокруг этой зоны — чистая белая/серая ткань!
  const sleeveXMin = Math.floor(0.32 * width);
  const sleeveXMax = Math.floor(0.365 * width);
  const sleeveYMin = Math.floor(0.54 * height);
  const sleeveYMax = Math.floor(0.64 * height);
  let whiteSleevePx = 0;
  let totalSleevePx = 0;
  for (let y = sleeveYMin; y <= sleeveYMax; y++) {
    const row = y * width;
    for (let x = sleeveXMin; x <= sleeveXMax; x++) {
      const p = (row + x) * 4;
      if (pixels[p + 3] < 128) continue;
      totalSleevePx++;
      const r = pixels[p];
      const g = pixels[p + 1];
      const b = pixels[p + 2];
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > 155 && chroma < 28) whiteSleevePx++;
    }
  }
  if (totalSleevePx > 120 && whiteSleevePx / totalSleevePx > 0.72) {
    const spotXMin = Math.floor(0.355 * width);
    const spotXMax = Math.ceil(0.398 * width);
    const spotYMin = Math.floor(0.525 * height);
    const spotYMax = Math.ceil(0.645 * height);
    for (let y = spotYMin; y <= spotYMax; y++) {
      const row = y * width;
      for (let x = spotXMin; x <= spotXMax; x++) {
        const p = (row + x) * 4;
        if (pixels[p + 3] < 24) continue;
        const r = pixels[p];
        const g = pixels[p + 1];
        const b = pixels[p + 2];
        const [hue, sat] = rgbToHueSat(r, g, b);
        if (hue >= 10 && hue <= 42 && sat >= 0.22 && r - b >= 28 && r > g + 6) {
          // Смягчаем тёплое пятно подмышки в нейтральную тень белого рукава с сохранением яркости
          const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          pixels[p] = luma;
          pixels[p + 1] = luma;
          pixels[p + 2] = Math.min(255, luma + 4);
          fixed++;
        }
      }
    }
  }

  return fixed;
}

/**
 * Основной попиксельный конвейер вырезки одежды `ВЕРХ` (чистая функция, 100% тестируемая на реальных `.webp`).
 * Строго разделён на 3 анатомических типа:
 * - Тип 1 (`!shortSleeves && !isTankTop`): закрытые свитера/пижамы/куртки — 0% цветовой эрозии плеч/груди/рукавов!
 * - Тип 2 (`shortSleeves && !isTankTop`): короткорукавные футболки/платья — чистые предплечья, воротник и подмышки!
 * - Тип 3 (`isTankTop`): открытая майка (`outfit_plaid_pajama`) — чистые плечи/декольте + 100% защита майки и красных шорт!
 */
export function extractGarmentPixelsBuffer(
  dPixels: Uint8ClampedArray,
  bPixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: boolean | ExtractGarmentOptions = {},
): Uint8Array {
  const normalized = normalizeGarmentOptions(options);
  const {coversLegs, shortSleeves, coversFeet, isTankTop} = normalized;
  const isClosedLongSleeve = !shortSleeves && !isTankTop;
  const total = width * height;
  const origPixels = new Uint8ClampedArray(dPixels);

  const erasedFurMask = new Uint8Array(total);
  const candidateMask = new Uint8Array(total);
  const defringeAllowedMask = isClosedLongSleeve ? new Uint8Array(total) : undefined;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const hardBotY = !coversLegs
    ? Math.floor(0.778 * height)
    : coversFeet
      ? height
      : Math.floor(0.872 * height);

  const enqueueFur = (idx: number) => {
    if (erasedFurMask[idx] === 1) return;
    erasedFurMask[idx] = 1;
    queue[tail++] = idx;
  };

  // Проход 1: плавный U-срез головы + нижний срез + строго типизированная разметка кандидатов/сидов
  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const row = y * width;

    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const p = idx * 4;
      const a = dPixels[p + 3];
      if (a < 10) {
        dPixels[p + 3] = 0;
        continue;
      }

      const nx = x / width;
      const headCutY = getHeadCutY(nx, height);
      if (y < headCutY) {
        dPixels[p + 3] = 0;
        continue;
      }

      if (y > hardBotY) {
        dPixels[p + 3] = 0;
        erasedFurMask[idx] = 1;
        continue;
      }

      const r = dPixels[p];
      const g = dPixels[p + 1];
      const b = dPixels[p + 2];
      const br = bPixels[p];
      const bg = bPixels[p + 1];
      const bb = bPixels[p + 2];
      const ba = bPixels[p + 3];

      // Срезаем торчащие из-под щёк серые ошмётки капюшона строго в воздухе снаружи силуэта головы (`ba < 24`)
      if (ny < 0.465 && (nx < 0.39 || nx > 0.61) && ba < 24) {
        dPixels[p + 3] = 0;
        erasedFurMask[idx] = 1;
        continue;
      }

      // Воздушная щель в подмышках (`baseA < 30`)
      const inArmpitAirGap =
        ny >= 0.54 &&
        ny <= 0.67 &&
        ((nx >= 0.3 && nx <= 0.355) || (nx >= 0.645 && nx <= 0.7)) &&
        ba < 30;
      if (inArmpitAirGap) {
        const isTranslucentHalo = a < 180;
        const isWarmGingerFringe =
          !isExcludedFabricColor(r, g, b) && r > 155 && g > 95 && b < 110 && r - b > 60;
        if (isTranslucentHalo || isWarmGingerFringe) {
          dPixels[p + 3] = 0;
          erasedFurMask[idx] = 1;
          continue;
        }
      }

      // === ТИП 1: ЗАКРЫТАЯ ДЛИННОРУКАВНАЯ ОДЕЖДА (`!shortSleeves && !isTankTop`) ===
      if (isClosedLongSleeve) {
        const inTinyChinNotch = ny <= 0.486 && Math.abs(nx - 0.5) <= 0.058;
        const inPawBox = ny >= 0.635 && ny <= 0.754 && (nx <= 0.354 || nx >= 0.646);
        const inBelowHemOrAnkle =
          (!coversLegs && ny >= 0.715 && ny <= 0.778) ||
          (coversLegs && !coversFeet && ny >= 0.77 && ny <= 0.872) ||
          (coversFeet && ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055);

        if (defringeAllowedMask) {
          if (
            inTinyChinNotch ||
            (ny >= 0.62 && ny <= 0.756 && (nx <= 0.358 || nx >= 0.642)) ||
            (!coversLegs && ny >= 0.705 && ny <= 0.785) ||
            (coversLegs && ny >= 0.76 && ny <= 0.875) ||
            inArmpitAirGap
          ) {
            defringeAllowedMask[idx] = 1;
          }
        }

        if (!inTinyChinNotch && !inPawBox && !inBelowHemOrAnkle) {
          // Плечи, грудь, рукава и основной корпус — 100% НЕПРИКОСНОВЕННЫ!
          continue;
        }

        if (inTinyChinNotch) {
          if (
            !isExcludedFabricColor(r, g, b) &&
            ba > 20 &&
            rgbDiff(r, g, b, br, bg, bb) < 125 &&
            isGingerFurCandidate(nx, ny, r, g, b, a, br, bg, bb, ba, normalized)
          ) {
            candidateMask[idx] = 1;
            enqueueFur(idx);
          }
          continue;
        }

        if (!isGingerFurCandidate(nx, ny, r, g, b, a, br, bg, bb, ba, normalized)) {
          continue;
        }
        candidateMask[idx] = 1;

        const isPawSeed = inPawBox;
        const isLowerSeed =
          (!coversLegs && ny >= 0.742 && ny <= 0.778) ||
          (coversLegs && !coversFeet && ny >= 0.815 && ny <= 0.872) ||
          (coversLegs && ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055);
        if (isPawSeed || isLowerSeed) {
          enqueueFur(idx);
        }
        continue;
      }

      // === ТИП 3: ОТКРЫТАЯ МАЙКА (`isTankTop`, например `outfit_plaid_pajama`) ===
      if (isTankTop) {
        // 100% защита всей ткани красных клетчатых шорт (`ny >= 0.70`, кроме центрального хвостика и низа лодыжек)
        const inProtectedShorts = ny >= 0.70 && ny < 0.84 && Math.abs(nx - 0.5) >= 0.055;
        if (inProtectedShorts) {
          continue;
        }
        const inOpenShoulderChest = ny <= 0.57 && nx >= 0.22 && nx <= 0.78;
        const inBareArm = ny >= 0.46 && ny <= 0.754 && (nx <= 0.38 || nx >= 0.62);
        const inTailOrAnkle =
          (ny >= 0.76 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055) ||
          (ny >= 0.835 && ny <= 0.872);

        if (!inOpenShoulderChest && !inBareArm && !inTailOrAnkle) {
          continue;
        }
        if (!isGingerFurCandidate(nx, ny, r, g, b, a, br, bg, bb, ba, normalized)) {
          continue;
        }
        candidateMask[idx] = 1;
        enqueueFur(idx);
        continue;
      }

      // === ТИП 2: КОРОТКОРУКАВНАЯ ОДЕЖДА (`shortSleeves && !isTankTop`) ===
      // В боковых частях шеи (`|nx - 0.5| > 0.058`) проверяем симметрию, чтобы не задеть
      // асимметричную золотую эмблему на левой ленте `graduation_dress` (`x=200..219, y=242..261`).
      let inNeckOpening = ny <= 0.525 && Math.abs(nx - 0.5) < 0.14;
      if (inNeckOpening && Math.abs(nx - 0.5) > 0.058) {
        const mx = width - 1 - x;
        const mp = (row + mx) * 4;
        const mr = dPixels[mp];
        const mg = dPixels[mp + 1];
        const mb = dPixels[mp + 2];
        const ma = dPixels[mp + 3];
        if (ma >= 10 && (isExcludedFabricColor(mr, mg, mb) || mr <= mg + 5 || mb >= 158)) {
          inNeckOpening = false;
        }
      }
      const inBareForearm = ny >= 0.505 && ny <= 0.754 && (nx <= 0.39 || nx >= 0.61);
      const inLowerZone =
        (!coversLegs && ny >= 0.715 && ny <= 0.778) ||
        (coversLegs && !coversFeet && ny >= 0.77 && ny <= 0.872) ||
        (coversFeet && ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055);

      if (!inNeckOpening && !inBareForearm && !inLowerZone) {
        continue;
      }
      if (!isGingerFurCandidate(nx, ny, r, g, b, a, br, bg, bb, ba, normalized)) {
        continue;
      }
      candidateMask[idx] = 1;

      const isNeckSeed = inNeckOpening && ny <= 0.495;
      const isArmSeed = inBareForearm && ny >= 0.515;
      const isLowerSeed =
        (!coversLegs && ny >= 0.748 && ny <= 0.778) ||
        (coversLegs && !coversFeet && ny >= 0.82 && ny <= 0.872) ||
        (coversLegs && ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055);
      if (isNeckSeed || isArmSeed || isLowerSeed) {
        enqueueFur(idx);
      }
    }
  }

  // Подхватываем кандидатов, примыкающих к жёсткому нижнему срезу (`y === hardBotY`)
  if (hardBotY >= 0 && hardBotY < height) {
    const row = hardBotY * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (candidateMask[idx] === 1) {
        enqueueFur(idx);
      }
    }
  }

  // Проход 2: 4-связный flood-fill СТРОГО по разрешённым кандидатам рыжей шерсти
  while (head < tail) {
    const idx = queue[head++];
    dPixels[idx * 4 + 3] = 0;

    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0 && candidateMask[idx - 1] === 1) enqueueFur(idx - 1);
    if (x < width - 1 && candidateMask[idx + 1] === 1) enqueueFur(idx + 1);
    if (y > 0 && candidateMask[idx - width] === 1) enqueueFur(idx - width);
    if (y < hardBotY && candidateMask[idx + width] === 1) enqueueFur(idx + width);
  }

  // Проход 2.1: направленный сверху вниз flood-fill для чистых V-вырезов и горловин
  if (!isTankTop) {
    clearDirectionalNeckOpening(dPixels, bPixels, erasedFurMask, width, height);
    eraseGreenCollarPaleChinStrip(dPixels, erasedFurMask, width, height);
  }

  // Проход 2.2: для короткорукавных топов (`striped_outfit` и др.) убираем торчащие тёмные палочки и асимметричный пик воротника
  if (shortSleeves && !isTankTop) {
    eraseShortSleeveCollarBars(dPixels, erasedFurMask, width, height);
  }

  // Проход 2.4: для коротких рукавов и маек снимаем 1–3 px тёмно-коричневой тени в подмышках
  if (shortSleeves || isTankTop) {
    cleanShortSleeveArmpitShadows(dPixels, erasedFurMask, width, height);
  }

  // Проход 2.5: удаляем оторванные островки лап и ВСЕ мелкие отделившиеся фрагменты (`< 90 px`)
  pruneIsolatedGarmentFragments(dPixels, erasedFurMask, width, height);

  // Проход 3: 1–2 px оранжевый defringe строго на границе «удалённая шерсть ↔ край ткани»
  defringeGarmentBoundary(dPixels, erasedFurMask, width, height, defringeAllowedMask);
  defringeGarmentBoundary(dPixels, erasedFurMask, width, height, defringeAllowedMask);

  // Проход 3.5: точечная чистка одиночных пятен (`outfit_varsity_star`, `outfit_plaid_pajama`)
  cleanTargetedSingleSpots(dPixels, erasedFurMask, width, height, isTankTop);

  // Проход 4: безусловное заполнение ЛЮБЫХ замкнутых внутренних дыр в ткани закрытых аутфитов
  // (например, 249-px дыра на золотом значке-короне `graduation_dress`) и шумовых проколов (<= 60 px) для майки
  fillGarmentInteriorHoles(
    dPixels,
    origPixels,
    bPixels,
    width,
    height,
    isTankTop ? 60 : Number.POSITIVE_INFINITY,
  );

  // Проход 4.2: для сетов с обувью (`yellow_vans_set`) чистим рыжие щиколотки СТРОГО выше `slipperTopY(x)`
  // и 100% восстанавливаем тапки-уточки (оранжевые клювы + чёрные глазки + жёлтый плюш) без единой дыры!
  if (coversFeet) {
    eraseCoveredFeetAnkleFur(dPixels, origPixels, erasedFurMask, width, height);
  }

  // Проход 4.5: симметричное выравнивание линии манжет для длинных рукавов
  if (isClosedLongSleeve) {
    levelSymmetricSleeveCuffs(dPixels, width, height);
  }

  // Проход 5: деликатная очистка 1px усов и ошмётков БЕЗ глобальной эрозии краёв корпуса и нижних резинок
  pruneThinWhiskers(dPixels, width, height, 1);
  removeIsolatedArtifactPixels(dPixels, width, height);
  pruneIsolatedGarmentFragments(dPixels, erasedFurMask, width, height);

  // Проход 6: жёсткая непрозрачность (`alpha = 255`) для всей внутренней ткани (0 полупрозрачных резинок!)
  enforceHardFabricOpacity(dPixels, width, height);

  return erasedFurMask;
}

/**
 * Подрезает базового котёнка (`basePixels`) СТРОГО ниже линии щиколоток (`ankleY = floor(0.906 * height)`)
 * и ТОЛЬКО когда `coversFeet === true` (тапки-уточки `yellow_vans_set`).
 *
 * ЖЁСТКИЙ ИНВАРИАНТ: ни один непрозрачный пиксель базового котёнка выше `ankleY` НИКОГДА не стирается —
 * родные белые/чёрные щиколотки (`y = 442..463`) видны чисто между чёрными шортами и тапочками,
 * а ступни/пальцы ниже `y = 464` не вылезают из-под жёлтых тапочек!
 */
export function trimBaseBodyUnderGarment(
  basePixels: Uint8ClampedArray,
  _garmentPixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: boolean | ExtractGarmentOptions = {},
): number {
  const {coversFeet} = normalizeGarmentOptions(options);
  if (!coversFeet) {
    return 0;
  }

  let trimmed = 0;
  const ankleY = Math.floor(0.906 * height);
  for (let y = ankleY; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const p = (row + x) * 4;
      if (basePixels[p + 3] > 0) {
        basePixels[p + 3] = 0;
        trimmed++;
      }
    }
  }
  return trimmed;
}

/**
 * Вместо стирания базового кота (которое раньше пробивало дыры в подмышках!),
 * мягко расширяет внешний край ткани одежды на 1–8 px поверх выпирающей базовой шерсти:
 * - По штанинам/шортам (`coversLegs === true`, `ny >= 0.752..legBotY`, пропуская центральный хвостик `[0.455..0.545]`).
 * - По бокам закрытых длиннорукавных кофт (`!shortSleeves && !isTankTop`, `ny ∈ [0.48..0.635]` рукава и `[0.54..0.72]` корпус).
 * Никогда не наползает на открытые руки короткорукавных футболок/маек или на открытые кисти лап.
 */
export function expandGarmentToCoverBaseEdges(
  garmentPixels: Uint8ClampedArray,
  basePixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: boolean | ExtractGarmentOptions = {},
): Uint8ClampedArray {
  const {coversLegs, shortSleeves, coversFeet, isTankTop} = normalizeGarmentOptions(options);
  const isClosedLongSleeve = !shortSleeves && !isTankTop;
  const out = new Uint8ClampedArray(garmentPixels);

  const maxExpandPx = 8;
  const copyFabricPixel = (srcIdx: number, dstIdx: number) => {
    const sp = srcIdx * 4;
    const dp = dstIdx * 4;
    out[dp] = garmentPixels[sp];
    out[dp + 1] = garmentPixels[sp + 1];
    out[dp + 2] = garmentPixels[sp + 2];
    out[dp + 3] = 255;
  };

  // 1. Внешние и внутренние края штанин/шорт (`coversLegs === true`, `ny >= 0.752..legBotY`)
  if (coversLegs) {
    const legMaxScanY = coversFeet ? height - 1 : Math.floor(0.872 * height);
    let legBotY = -1;
    const colStart = Math.floor(0.32 * width);
    const colEnd = Math.ceil(0.68 * width);
    for (let y = legMaxScanY; y >= Math.floor(0.752 * height); y--) {
      const row = y * width;
      let minX = width;
      let maxX = -1;
      for (let x = colStart; x <= colEnd; x++) {
        if (garmentPixels[(row + x) * 4 + 3] >= 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
      if (maxX - minX >= width * 0.14) {
        legBotY = y;
        break;
      }
    }

    if (legBotY >= 0) {
      const legStartY = Math.floor(0.748 * height);
      const tailMinX = Math.floor(0.455 * width);
      const tailMaxX = Math.ceil(0.545 * width);
      const scanLeftLimit = Math.floor(0.30 * width);
      const scanRightLimit = Math.ceil(0.70 * width);

      for (let y = legStartY; y <= legBotY; y++) {
        const row = y * width;
        for (let x = scanLeftLimit; x <= scanRightLimit; x++) {
          if (x >= tailMinX && x <= tailMaxX) continue; // не закрашиваем хвостик
          const idx = row + x;
          if (basePixels[idx * 4 + 3] < 24 || garmentPixels[idx * 4 + 3] >= 24) continue;

          // Ищем ближайший плотный пиксель ткани в пределах <= 8 px на этой строке
          let nearestSrc = -1;
          for (let d = 1; d <= maxExpandPx; d++) {
            const rx = x + d;
            if (rx < width && garmentPixels[(row + rx) * 4 + 3] >= 128) {
              nearestSrc = row + rx;
              break;
            }
            const lx = x - d;
            if (lx >= 0 && garmentPixels[(row + lx) * 4 + 3] >= 128) {
              nearestSrc = row + lx;
              break;
            }
          }
          if (nearestSrc >= 0) {
            copyFabricPixel(nearestSrc, idx);
          }
        }
      }
    }
  }

  // 2. Внешние края длинных рукавов и боков корпуса (`!shortSleeves && !isTankTop`)
  if (isClosedLongSleeve) {
    const upperStartY = Math.floor(0.48 * height);
    const sleeveEndY = Math.floor(0.635 * height);
    const torsoEndY = Math.floor((coversLegs ? 0.752 : 0.715) * height);
    const torsoMinX = Math.floor(0.345 * width);
    const torsoMaxX = Math.ceil(0.655 * width);

    for (let y = upperStartY; y <= torsoEndY; y++) {
      const row = y * width;
      const inUpperSleeves = y <= sleeveEndY;
      const xFrom = inUpperSleeves ? 0 : torsoMinX;
      const xTo = inUpperSleeves ? width - 1 : torsoMaxX;

      let gMinX = width;
      let gMaxX = -1;
      for (let x = xFrom; x <= xTo; x++) {
        if (garmentPixels[(row + x) * 4 + 3] >= 128) {
          if (x < gMinX) gMinX = x;
          if (x > gMaxX) gMaxX = x;
        }
      }
      if (gMaxX - gMinX < width * 0.16) continue;

      // Слева от левого края ткани (в пределах 1..8 px)
      for (let d = 1; d <= maxExpandPx; d++) {
        const lx = gMinX - d;
        if (lx < xFrom) break;
        const idx = row + lx;
        if (basePixels[idx * 4 + 3] >= 24 && garmentPixels[idx * 4 + 3] < 24) {
          copyFabricPixel(row + gMinX, idx);
        }
      }
      // Справа от правого края ткани (в пределах 1..8 px)
      for (let d = 1; d <= maxExpandPx; d++) {
        const rx = gMaxX + d;
        if (rx > xTo) break;
        const idx = row + rx;
        if (basePixels[idx * 4 + 3] >= 24 && garmentPixels[idx * 4 + 3] < 24) {
          copyFabricPixel(row + gMaxX, idx);
        }
      }
    }
  }

  return out;
}

/**
 * Плавная симметричная посадка ткани по силуэту туловища, бёдер и штанин базового котёнка:
 * - НИКОГДА не стирает пиксели базового кота (`basePixels` остаются 100% непрозрачными выше щиколоток!).
 * - На каждой активной строке корпуса/бёдер/штанин, где одежда охватывает тело, но оказывается
 *   уже силуэта базового кота на 1..18 px (из-за разной посадки 3D-моделей), плавно пересэмплирует
 *   текстуру этой строки по горизонтали от центра наружу так, чтобы 100% живота/боков/бёдер были укрыты тканью.
 * - Не растягивает короткорукавные футболки/майки на голые предплечья и не создаёт искусственных полос
 *   на узком закруглённом кончике нижнего подола.
 */
export function fitGarmentToBodySilhouette(
  garmentPixels: Uint8ClampedArray,
  basePixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: boolean | ExtractGarmentOptions = {},
): Uint8ClampedArray {
  const {coversLegs, shortSleeves, coversFeet, isTankTop} = normalizeGarmentOptions(options);
  const isClosedLongSleeve = !shortSleeves && !isTankTop;
  const out = new Uint8ClampedArray(garmentPixels);
  const centerX = Math.floor(width / 2);

  const resampleRowSegment = (
    row: number,
    srcL: number,
    srcR: number,
    dstL: number,
    dstR: number,
  ) => {
    const srcSpan = srcR - srcL;
    const dstSpan = dstR - dstL;
    if (srcSpan < 6 || dstSpan <= srcSpan) return;
    for (let x = dstL; x <= dstR; x++) {
      const t = (x - dstL) / dstSpan;
      const sx = Math.max(srcL, Math.min(srcR, Math.round(srcL + t * srcSpan)));
      const sp = (row + sx) * 4;
      const dp = (row + x) * 4;
      if (garmentPixels[sp + 3] < 24) continue;
      out[dp] = garmentPixels[sp];
      out[dp + 1] = garmentPixels[sp + 1];
      out[dp + 2] = garmentPixels[sp + 2];
      out[dp + 3] = 255;
    }
  };

  // 1. Верхние рукава + корпус (строго для закрытой длиннорукавной одежды до отделения рук от туловища)
  if (isClosedLongSleeve) {
    const upperStartY = Math.floor(0.49 * height);
    const upperEndY = Math.floor(0.625 * height);
    for (let y = upperStartY; y <= upperEndY; y++) {
      const row = y * width;
      if (basePixels[(row + centerX) * 4 + 3] < 24 || garmentPixels[(row + centerX) * 4 + 3] < 24) {
        continue;
      }
      let bL = centerX;
      while (bL > 0 && basePixels[(row + bL - 1) * 4 + 3] >= 24) bL--;
      let bR = centerX;
      while (bR < width - 1 && basePixels[(row + bR + 1) * 4 + 3] >= 24) bR++;

      let gL = centerX;
      while (gL > 0 && garmentPixels[(row + gL - 1) * 4 + 3] >= 24) gL--;
      let gR = centerX;
      while (gR < width - 1 && garmentPixels[(row + gR + 1) * 4 + 3] >= 24) gR++;

      const bSpan = bR - bL + 1;
      const gSpan = gR - gL + 1;
      if (bSpan < 40 || gSpan < bSpan * 0.78) continue;

      const lGap = Math.max(0, gL - bL);
      const rGap = Math.max(0, bR - gR);
      if ((lGap > 0 && lGap <= 12) || (rGap > 0 && rGap <= 12)) {
        const dstL = lGap > 0 && lGap <= 12 ? Math.max(0, bL) : gL;
        const dstR = rGap > 0 && rGap <= 12 ? Math.min(width - 1, bR) : gR;
        resampleRowSegment(row, gL, gR, dstL, dstR);
      }
    }
  }

  // 2. Центральный корпус, живот и бёдра (для ВСЕХ 28 образов ниже линии подмышечного зазора)
  const torsoStartY = Math.floor((isClosedLongSleeve ? 0.62 : 0.63) * height);
  const torsoEndY = Math.floor((coversLegs ? 0.785 : 0.778) * height);
  const minTorsoX = Math.floor(0.32 * width);
  const maxTorsoX = Math.ceil(0.68 * width);
  const minBaseSpan = Math.max(12, Math.round(0.115 * width));
  const minGarmentSpan = Math.max(10, Math.round(0.085 * width));
  const maxSideGap = Math.max(6, Math.round(0.046 * width));

  for (let y = torsoStartY; y <= torsoEndY; y++) {
    const row = y * width;
    if (basePixels[(row + centerX) * 4 + 3] < 24) continue;

    // Непрерывный центральный прогон живота/бёдер базового котёнка (не перепрыгивает через подмышечный воздух на руки!)
    let bL = centerX;
    while (bL > minTorsoX && basePixels[(row + bL - 1) * 4 + 3] >= 24) bL--;
    let bR = centerX;
    while (bR < maxTorsoX && basePixels[(row + bR + 1) * 4 + 3] >= 24) bR++;
    const bSpan = bR - bL + 1;
    if (bSpan < minBaseSpan) continue;

    // Строго связный прогон ткани корпуса наружу от `centerX` внутри `[bL - 1, bR + 1]`
    // (0 перепрыгиваний через 2px подмышечный зазор в соседний рукав!)
    if (garmentPixels[(row + centerX) * 4 + 3] < 24) continue;
    const scanMinX = Math.max(minTorsoX, bL - 1);
    const scanMaxX = Math.min(maxTorsoX, bR + 1);
    let gL = centerX;
    while (gL > scanMinX && garmentPixels[(row + gL - 1) * 4 + 3] >= 24) gL--;
    let gR = centerX;
    while (gR < scanMaxX && garmentPixels[(row + gR + 1) * 4 + 3] >= 24) gR++;

    const gSpan = gR - gL + 1;
    if (gSpan < minGarmentSpan) continue;
    // Закруглённый самый нижний кончик свитера (`gSpan < 0.72 * bSpan`) не растягиваем в плоскую полку!
    if (gSpan < bSpan * 0.72) continue;

    const lGap = Math.max(0, gL - bL);
    const rGap = Math.max(0, bR - gR);
    if ((lGap > 0 && lGap <= maxSideGap) || (rGap > 0 && rGap <= maxSideGap)) {
      const dstL = lGap > 0 && lGap <= maxSideGap ? bL : gL;
      const dstR = rGap > 0 && rGap <= maxSideGap ? bR : gR;
      resampleRowSegment(row, gL, gR, dstL, dstR);
    }
  }

  // 3. Штанины и юбки (`coversLegs === true`, раздельно левая и правая половины с защитой хвостика по центру)
  if (coversLegs) {
    const legStartY = Math.floor(0.75 * height);
    const legEndY = coversFeet ? Math.floor(0.868 * height) : Math.floor(0.872 * height);
    const halves: Array<[number, number]> = [
      [Math.floor(0.30 * width), Math.floor(0.478 * width)],
      [Math.ceil(0.522 * width), Math.ceil(0.70 * width)],
    ];

    for (let y = legStartY; y <= legEndY; y++) {
      const row = y * width;
      for (const [hxMin, hxMax] of halves) {
        let bL = width;
        let bR = -1;
        for (let x = hxMin; x <= hxMax; x++) {
          if (basePixels[(row + x) * 4 + 3] >= 24) {
            if (x < bL) bL = x;
            if (x > bR) bR = x;
          }
        }
        if (bR <= bL) continue;
        const bSpan = bR - bL + 1;
        if (bSpan < 20) continue;

        let gL = width;
        let gR = -1;
        let gOpaque = 0;
        for (let x = Math.max(hxMin - 6, 0); x <= Math.min(hxMax + 6, width - 1); x++) {
          if (garmentPixels[(row + x) * 4 + 3] >= 128) {
            if (x < gL) gL = x;
            if (x > gR) gR = x;
            gOpaque++;
          }
        }
        if (gR <= gL || gOpaque < bSpan * 0.62) continue;
        const lGap = Math.max(0, gL - bL);
        const rGap = Math.max(0, bR - gR);
        if ((lGap > 0 && lGap <= 16) || (rGap > 0 && rGap <= 16)) {
          const dstL = lGap > 0 && lGap <= 16 ? bL : gL;
          const dstR = rGap > 0 && rGap <= 16 ? bR : gR;
          resampleRowSegment(row, gL, gR, dstL, dstR);
        }
      }
    }
  }

  return out;
}

/**
 * Склеивает базового котёнка (`basePixels`) и вырезанную одежду (`garmentPixels`) в один буфер RGBA:
 * 1) НИКОГДА не стирает пиксели базового тела выше щиколоток (`ankleY`) — 0 дыр пола и 0 оторванных рук!
 * 2) При `coversFeet === true` стирает ступни строго ниже `ankleY = 0.906 * height`.
 * 3) Применяет плавную посадку ткани по силуэту корпуса/бёдер/штанин (`fitGarmentToBodySilhouette`),
 *    чтобы на белом и чёрном коте по бокам одежды было 0 торчащих пикселей живота!
 */
export function compositeKittenWithGarmentBuffer(
  basePixels: Uint8ClampedArray,
  garmentPixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: boolean | ExtractGarmentOptions = {},
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(basePixels);
  trimBaseBodyUnderGarment(out, garmentPixels, width, height, options);
  const fittedGarment = fitGarmentToBodySilhouette(garmentPixels, out, width, height, options);

  const total = width * height;
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const sa = fittedGarment[p + 3] / 255;
    if (sa <= 0) continue;

    if (sa >= 0.996) {
      out[p] = fittedGarment[p];
      out[p + 1] = fittedGarment[p + 1];
      out[p + 2] = fittedGarment[p + 2];
      out[p + 3] = 255;
      continue;
    }

    const da = out[p + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0) continue;
    out[p] = Math.round((fittedGarment[p] * sa + out[p] * da * (1 - sa)) / outA);
    out[p + 1] = Math.round((fittedGarment[p + 1] * sa + out[p + 1] * da * (1 - sa)) / outA);
    out[p + 2] = Math.round((fittedGarment[p + 2] * sa + out[p + 2] * da * (1 - sa)) / outA);
    out[p + 3] = Math.round(outA * 255);
  }

  return out;
}

/**
 * Пост-проход очистки одиночных битых пикселей и 1px белёсого шума на границе кистей лап:
 * - если у непрозрачного пикселя 6 и более из 8 соседей прозрачные — стираем его;
 * - ниже линии манжет (`ny >= 0.68`) убираем 1px-выступающие белёсые шумовые пиксели (4+ прозрачных соседа),
 *   не задевая кремовые/белые рукава и манжеты свитеров.
 */
export function removeIsolatedArtifactPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): void {
  const alphaCopy = new Uint8Array(width * height);
  for (let i = 0; i < alphaCopy.length; i++) {
    alphaCopy[i] = rgba[i * 4 + 3];
  }

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    const ny = y / height;
    const inPawEdgeZoneY = ny >= 0.68 && ny <= 0.795;

    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x;
      if (alphaCopy[idx] < 10) continue;

      let transparentNeighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const cy = y + dy;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const cx = x + dx;
          if (cx < 0 || cx >= width || cy < 0 || cy >= height) {
            transparentNeighbors++;
          } else if (alphaCopy[cy * width + cx] < 10) {
            transparentNeighbors++;
          }
        }
      }

      if (transparentNeighbors >= 6) {
        rgba[idx * 4 + 3] = 0;
        continue;
      }

      // 1px белёсые шумовые пиксели строго ниже манжет (на границе кистей лап)
      if (inPawEdgeZoneY && transparentNeighbors >= 4) {
        const nx = x / width;
        if (nx <= 0.365 || nx >= 0.635) {
          const pIdx = idx * 4;
          const r = rgba[pIdx];
          const g = rgba[pIdx + 1];
          const b = rgba[pIdx + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          if (luma > 165 && chroma < 38) {
            rgba[pIdx + 3] = 0;
          }
        }
      }
    }
  }
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const match = HEX_COLOR_RE.exec(hex.trim());
  if (!match) return null;
  const num = parseInt(match[1], 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsvSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  if (max === 0) return 0;
  const min = Math.min(r, g, b);
  return (max - min) / max;
}

/**
 * Определяет пиксели, которые НЕЛЬЗЯ перекрашивать на `kitten-white.png`:
 * пиксели самих глаз, розовый носик и розовые внутренние ушки.
 */
export function shouldSkipFurRecolorPixel(
  nx: number,
  ny: number,
  r: number,
  g: number,
  b: number,
  a: number,
): boolean {
  if (a < 10) return true;

  // Глаза: пропускаем ТОЛЬКО пиксели самих глаз (фиолетовая радужка, тёмный зрачок/ресницы
  // и яркий белый блик строго внутри зрачка), чтобы шерсть вокруг глаз перекрашивалась без белых колец
  if (ny >= 0.27 && ny <= 0.368 && nx >= 0.35 && nx <= 0.65) {
    const lx = (nx - 0.415) / 0.055;
    const ly = (ny - 0.315) / 0.044;
    const rx = (nx - 0.585) / 0.055;
    const ry = (ny - 0.315) / 0.044;
    const inEye = lx * lx + ly * ly < 1 || rx * rx + ry * ry < 1;

    if (inEye) {
      const isPurpleIris = b > g + 10 && b >= r - 12;
      const isDarkPupilOrLash = r < 115 && g < 115 && b < 115;
      const innerLx = (nx - 0.415) / 0.042;
      const innerLy = (ny - 0.315) / 0.032;
      const innerRx = (nx - 0.585) / 0.042;
      const innerRy = (ny - 0.315) / 0.032;
      const inInnerEye =
        innerLx * innerLx + innerLy * innerLy < 1 || innerRx * innerRx + innerRy * innerRy < 1;
      const isSpecularCatchlight = inInnerEye && r > 236 && g > 236 && b > 236;

      if (isPurpleIris || isDarkPupilOrLash || isSpecularCatchlight) {
        return true;
      }
    }
  }

  // Розовый треугольник носика
  if (ny >= 0.345 && ny <= 0.398 && Math.abs(nx - 0.5) < 0.042) {
    if (r - g > 16 && r - b > 10) {
      return true;
    }
  }

  // Розовые внутренние ушки
  if (ny >= 0.08 && ny <= 0.245 && (nx < 0.41 || nx > 0.59)) {
    if (r - g > 16 && r - b > 12) {
      return true;
    }
  }

  // Общая защита насыщенных цветных деталей
  if (rgbToHsvSaturation(r, g, b) > 0.24) {
    return true;
  }

  return false;
}

/**
 * Мягкий multiply-перекрас одного пикселя шерсти (по умолчанию сила 65%).
 */
export function tintFurPixel(
  r: number,
  g: number,
  b: number,
  tintR: number,
  tintG: number,
  tintB: number,
  strength: number = 0.65,
): [number, number, number] {
  const s = Math.max(0, Math.min(1, strength));
  const inv = 1 - s;
  const outR = Math.round(r * inv + ((r * tintR) / 255) * s);
  const outG = Math.round(g * inv + ((g * tintG) / 255) * s);
  const outB = Math.round(b * inv + ((b * tintB) / 255) * s);
  return [
    Math.max(0, Math.min(255, outR)),
    Math.max(0, Math.min(255, outG)),
    Math.max(0, Math.min(255, outB)),
  ];
}

/**
 * Координаты пиксельных ресничек на сетке 128×128 относительно центра глаза `(cx, cy)`.
 * Ширина 11px (`dx ∈ [-5, 5]`), без сглаживания — чистый PS1 pixel-art.
 */
export const HAPPY_EYELASH_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-5, 1],
  [-4, 0],
  [-3, -1],
  [-2, -2],
  [-1, -2],
  [0, -2],
  [1, -2],
  [2, -2],
  [3, -1],
  [4, 0],
  [5, 1],
];

export const BLINK_EYELASH_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-5, 0],
  [-4, 1],
  [-3, 1],
  [-2, 2],
  [-1, 2],
  [0, 2],
  [1, 2],
  [2, 2],
  [3, 1],
  [4, 1],
  [5, 0],
];

/**
 * Полные зоны век на сетке 128×128 (масштаб ×4 к 512×512):
 * Расширены на +5..6 px вокруг всей области каждого глаза (склера, радужка, зрачок и верхние/нижние ресницы),
 * строго клиппируются по непрозрачному силуэту мордочки (zero cheek leak / zero eye bleed-through).
 */
export const EYELID_REGIONS: ReadonlyArray<{cx: number; cy: number; rx: number; ry: number}> = [
  {cx: 52.2, cy: 41.4, rx: 11.2, ry: 8.6},
  {cx: 75.8, cy: 41.4, rx: 11.2, ry: 8.6},
];

/**
 * Чистый попиксельный генератор буфера 128×128 для одного состояния век (`blink` | `happy`):
 * - Клонирует реальные пиксели чистой шерсти лба и щёк с уже перекрашенного базового спрайта котёнка
 *   с 3-точечным сглаживанием и 100% непрозрачным перекрытием (`alpha = 255`) всей области глаза и ресниц.
 * - Строго обрезается по силуэту мордочки (`srcRgba[alpha] >= 180`), чтобы веки никогда не выходили за щёки.
 * - Поверх рисует чёткие 1×1 пиксельные реснички (`#281818` + мягкая тень / блик на чёрном окрасе).
 */
export function buildPixelEyelidBuffer(
  srcRgba: Uint8ClampedArray,
  size: number,
  mode: 'blink' | 'happy',
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const scale = size / EYELID_CANVAS_SIZE;

  const getSrcPixel = (x: number, y: number): [number, number, number, number] => {
    const cx = Math.max(0, Math.min(size - 1, Math.round(x)));
    const cy = Math.max(0, Math.min(size - 1, Math.round(y)));
    const idx = (cy * size + cx) * 4;
    return [srcRgba[idx], srcRgba[idx + 1], srcRgba[idx + 2], srcRgba[idx + 3]];
  };

  const sampleSmoothOpaqueFur = (
    px: number,
    py: number,
    regionCx: number,
  ): [number, number, number, number] => {
    // 3-точечное горизонтальное сглаживание по чистой шерсти (убирает вертикальные швы)
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    for (let dx = -1; dx <= 1; dx++) {
      const s = getSrcPixel(px + dx * scale, py);
      if (s[3] > 180) {
        sumR += s[0];
        sumG += s[1];
        sumB += s[2];
        count++;
      }
    }
    if (count > 0) {
      return [Math.round(sumR / count), Math.round(sumG / count), Math.round(sumB / count), 255];
    }
    // Если крайняя точка попала за край щеки, мягко сдвигаем сэмплинг внутрь к центру глаза
    const dir = px > regionCx ? -1 : 1;
    for (let step = 1; step <= 6; step++) {
      const s = getSrcPixel(px + dir * step * scale, py);
      if (s[3] > 180) return s;
    }
    return [0, 0, 0, 0];
  };

  for (const region of EYELID_REGIONS) {
    const cx = region.cx * scale;
    const cy = region.cy * scale;
    const rx = region.rx * scale;
    const ry = region.ry * scale;

    const minX = Math.max(0, Math.floor(cx - rx - 1));
    const maxX = Math.min(size - 1, Math.ceil(cx + rx + 1));
    const minY = Math.max(0, Math.floor(cy - ry - 1));
    const maxY = Math.min(size - 1, Math.ceil(cy + ry + 1));

    let lumaSum = 0;
    let lumaCount = 0;

    // 1. Заливаем всю область глаза + ресниц реальной шерстью лба и щёк этого же окраса (`alpha = 255`)
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const outIdx = (py * size + px) * 4;
        // Никогда не рисуем веки за пределами непрозрачного контура мордочки!
        if (srcRgba[outIdx + 3] < 180) continue;

        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 1.0) continue;

        // 100% непрозрачное ядро (`dist <= 0.90`) гарантирует 0% просвечивания радужки/склеры/ресниц,
        // а плавный 1px стык (`0.90..1.0`) лежит строго на чистой шерсти снаружи глаза!
        const feather = dist > 0.9 ? Math.max(0, (1.0 - dist) / 0.1) : 1.0;

        // Сэмплируем СТРОГО выше расширенной области глаза (чистый лоб) и СТРОГО ниже (чистая щека)
        const t = Math.max(0, Math.min(1, (py - (cy - ry)) / (2 * ry)));
        const foreheadY = Math.max(10 * scale, cy - ry - 1.3 * scale - (1 - t) * 1.8 * scale);
        const cheekY = Math.min(size - 1, cy + ry + 1.3 * scale + t * 1.6 * scale);

        const topPx = sampleSmoothOpaqueFur(px, foreheadY, cx);
        const botPx = sampleSmoothOpaqueFur(px, cheekY, cx);

        let r: number;
        let g: number;
        let b: number;
        if (topPx[3] > 180 && botPx[3] > 180) {
          const wBot = t * 0.56;
          const wTop = 1 - wBot;
          r = Math.round(topPx[0] * wTop + botPx[0] * wBot);
          g = Math.round(topPx[1] * wTop + botPx[1] * wBot);
          b = Math.round(topPx[2] * wTop + botPx[2] * wBot);
        } else if (topPx[3] > 180) {
          [r, g, b] = topPx;
        } else if (botPx[3] > 180) {
          [r, g, b] = botPx;
        } else {
          continue;
        }

        out[outIdx] = r;
        out[outIdx + 1] = g;
        out[outIdx + 2] = b;
        out[outIdx + 3] = Math.round(255 * feather);

        lumaSum += 0.299 * r + 0.587 * g + 0.114 * b;
        lumaCount++;
      }
    }

    // 2. Поверх родной шерсти рисуем аккуратные 1×1 пиксельные PS1-реснички
    const avgLuma = lumaCount > 0 ? lumaSum / lumaCount : 140;
    const isVeryDarkCoat = avgLuma < 62;
    const lashR = isVeryDarkCoat ? 14 : 40;
    const lashG = isVeryDarkCoat ? 10 : 24;
    const lashB = isVeryDarkCoat ? 18 : 24;

    const offsets = mode === 'happy' ? HAPPY_EYELASH_OFFSETS : BLINK_EYELASH_OFFSETS;
    const baseCx = Math.round(cx);
    const baseCy = Math.round(cy);

    const blendPixel = (x: number, y: number, r: number, g: number, b: number, alpha: number) => {
      if (x < 0 || x >= size || y < 0 || y >= size) return;
      const idx = (y * size + x) * 4;
      const dstA = out[idx + 3] / 255;
      if (dstA <= 0) {
        out[idx] = r;
        out[idx + 1] = g;
        out[idx + 2] = b;
        out[idx + 3] = Math.round(alpha * 255);
        return;
      }
      out[idx] = Math.round(out[idx] * (1 - alpha) + r * alpha);
      out[idx + 1] = Math.round(out[idx + 1] * (1 - alpha) + g * alpha);
      out[idx + 2] = Math.round(out[idx + 2] * (1 - alpha) + b * alpha);
      out[idx + 3] = Math.max(out[idx + 3], Math.round(alpha * 255));
    };

    // Сначала 1px мягкая тень / блик под ресничкой
    for (const [dx, dy] of offsets) {
      const px = baseCx + dx;
      const py = baseCy + dy;
      if (isVeryDarkCoat) {
        // На чёрной пантере тонкий мягкий фиолетово-пепельный блик сверху, чтобы жмурки читались!
        blendPixel(px, py - 1, 96, 86, 118, 0.55);
      } else {
        blendPixel(px, py + 1, lashR, lashG, lashB, 0.36);
      }
    }

    // Основная чёткая пиксельная линия ресничек (#281818)
    for (const [dx, dy] of offsets) {
      const px = baseCx + dx;
      const py = baseCy + dy;
      blendPixel(px, py, lashR, lashG, lashB, 1.0);
    }
  }

  return out;
}

/**
 * Подсчитывает количество непрозрачных пикселей (`alpha >= minAlpha`) в RGBA-буфере.
 * Используется как страховка от кэширования пустого/битого холста на iOS Safari.
 */
export function countOpaquePixels(rgba: Uint8ClampedArray, minAlpha: number = 20): number {
  let count = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] >= minAlpha) {
      count++;
    }
  }
  return count;
}

/**
 * Явно освобождает GPU-буфер временного `<canvas>` (критично для iOS Safari WebKit,
 * где превышение лимита ~224–384MB на холсты тихо превращает последующие рендеры в пустоту).
 */
export function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Игнорируем возможные ограничения окружения
  }
}

async function loadImageCached(src: string): Promise<HTMLImageElement> {
  const img = await preloadPriorityImage(src);
  if (!isValidLoadedImage(img)) {
    invalidatePreloadedImage(src);
    throw new Error(`Invalid or unloaded image: ${src}`);
  }
  return img;
}

function createCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  if (!ctx) {
    releaseCanvas(canvas);
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.imageSmoothingEnabled = false;
  return {canvas, ctx};
}

/**
 * Безопасно сериализует `<canvas>` в стабильный `data:image/png` (без протухающих `blob:` URL на iOS Safari),
 * проверяя, что итоговый буфер не пустой (`opaqueCount > minOpaquePixels`).
 * При провале проверки бросает исключение — пустая/битая картинка НИКОГДА не попадает в кэш.
 */
export function canvasToSafeDataUrl(
  canvas: HTMLCanvasElement,
  rgba?: Uint8ClampedArray,
  minOpaquePixels: number = MIN_VALID_OPAQUE_PIXELS,
): string {
  if (rgba) {
    const opaqueCount = countOpaquePixels(rgba);
    if (opaqueCount <= minOpaquePixels) {
      throw new Error(
        `Refusing to cache empty or transparent canvas (opaque=${opaqueCount}, min=${minOpaquePixels})`,
      );
    }
  }
  const dataUrl = canvas.toDataURL('image/png');
  if (!dataUrl || !dataUrl.startsWith('data:image/png') || dataUrl.length < 64) {
    throw new Error('Canvas serialization produced an empty PNG data URL');
  }
  return dataUrl;
}

/**
 * Принудительно очищает все записи кэша, связанные со сломанным/протухшим `src`,
 * чтобы `KittenCharacter` мог мгновенно самовосстановиться при `onError` или `visibilitychange`.
 */
export function invalidateKittenTextureCaches(targetSrc?: string): void {
  if (!targetSrc) {
    baseKittenCache.clear();
    compositeCache.clear();
    garmentCache.clear();
    recolorCache.clear();
    eyelidCache.clear();
    headAccessoryCache.clear();
    earAccessoryCache.clear();
    return;
  }
  invalidatePreloadedImage(targetSrc);
  const matches = (k: string, v: string) => k.includes(targetSrc) || v === targetSrc;
  baseKittenCache.deleteMatching(matches);
  compositeCache.deleteMatching(matches);
  garmentCache.deleteMatching(matches);
  recolorCache.deleteMatching(matches);
  eyelidCache.deleteMatching(
    (k, v) => k.includes(targetSrc) || v.blink === targetSrc || v.happy === targetSrc,
  );
  headAccessoryCache.deleteMatching(
    (k, v) => k.includes(targetSrc) || v.layerUrl === targetSrc || v.previewUrl === targetSrc,
  );
  earAccessoryCache.deleteMatching(
    (k, v) => k.includes(targetSrc) || v.layerUrl === targetSrc || v.previewUrl === targetSrc,
  );
}

export function resetSpriteCachesForTests(): void {
  invalidateKittenTextureCaches();
  garmentInFlight.clear();
  compositeInFlight.clear();
  recolorInFlight.clear();
  baseKittenInFlight.clear();
  eyelidInFlight.clear();
  headAccessoryInFlight.clear();
  earAccessoryInFlight.clear();
}

export function getSpriteCacheStatsForTests(): {
  garment: number;
  composite: number;
  recolor: number;
  baseKitten: number;
  eyelid: number;
  headAccessory: number;
  earAccessory: number;
} {
  return {
    garment: garmentCache.size,
    composite: compositeCache.size,
    recolor: recolorCache.size,
    baseKitten: baseKittenCache.size,
    eyelid: eyelidCache.size,
    headAccessory: headAccessoryCache.size,
    earAccessory: earAccessoryCache.size,
  };
}

export function buildGarmentCacheKey(
  dressedSrc: string,
  baseGingerSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): string {
  const {coversLegs, shortSleeves, coversFeet, isTankTop, alignTransform} =
    normalizeGarmentOptions(options);
  const alignPart = alignTransform
    ? `${alignTransform.scale.toFixed(4)}:${alignTransform.dx.toFixed(1)}:${alignTransform.dy.toFixed(1)}`
    : 'auto';
  return `v10|${dressedSrc}|${baseGingerSrc}|${coversLegs ? '1' : '0'}|${shortSleeves ? '1' : '0'}|${coversFeet ? '1' : '0'}|${isTankTop ? '1' : '0'}|${alignPart}`;
}

export function getCachedFittedGarment(
  dressedSrc: string,
  baseGingerSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): string | null {
  return garmentCache.get(buildGarmentCacheKey(dressedSrc, baseGingerSrc, options)) ?? null;
}

/**
 * Выравнивает спрайт `ВЕРХ` строго по зоне головы/мордочки (`y ∈ [8%, 42%]`) к каноническому
 * котёнку `kitten-ginger.webp`:
 * - Если в конфиге задан детерминированный `alignTransform`, применяет его напрямую (1-в-1 с калибровкой).
 * - Иначе определяет границы головы и при необходимости нормализует спрайт без влияния пышных юбок/пуховиков.
 */
function alignCanvasToCanonicalKitten(
  srcCanvas: HTMLCanvasElement,
  srcCtx: CanvasRenderingContext2D,
  coversFeet: boolean,
  explicitAlign?: GarmentAlignTransform,
): {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D} {
  if (explicitAlign) {
    const isIdentity =
      Math.abs(explicitAlign.scale - 1) < 0.0005 &&
      Math.abs(explicitAlign.dx) < 0.25 &&
      Math.abs(explicitAlign.dy) < 0.25;
    if (isIdentity) {
      return {canvas: srcCanvas, ctx: srcCtx};
    }
    const aligned = createCanvas(CANVAS_SIZE);
    aligned.ctx.imageSmoothingEnabled = false;
    aligned.ctx.drawImage(
      srcCanvas,
      explicitAlign.dx,
      explicitAlign.dy,
      CANVAS_SIZE * explicitAlign.scale,
      CANVAS_SIZE * explicitAlign.scale,
    );
    return aligned;
  }

  const imgData = srcCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  const pixels = imgData.data;

  let minX = CANVAS_SIZE;
  let maxX = -1;
  let minY = CANVAS_SIZE;
  let maxY = -1;
  let headMinX = CANVAS_SIZE;
  let headMaxX = -1;
  const headStartY = Math.round(CANVAS_SIZE * 0.08);
  const headLimitY = Math.round(CANVAS_SIZE * 0.42);

  for (let y = 0; y < CANVAS_SIZE; y++) {
    const row = y * CANVAS_SIZE;
    for (let x = 0; x < CANVAS_SIZE; x++) {
      if (pixels[(row + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (y >= headStartY && y <= headLimitY) {
          if (x < headMinX) headMinX = x;
          if (x > headMaxX) headMaxX = x;
        }
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {canvas: srcCanvas, ctx: srcCtx};
  }

  const headCenterX = headMaxX >= headMinX ? (headMinX + headMaxX) / 2 : null;
  const transform = computeCanonicalAlignmentTransform(
    {minX, minY, maxX, maxY},
    headCenterX,
    CANVAS_SIZE,
    coversFeet,
  );

  if (!transform.needsAlignment) {
    return {canvas: srcCanvas, ctx: srcCtx};
  }

  const aligned = createCanvas(CANVAS_SIZE);
  aligned.ctx.imageSmoothingEnabled = false;
  aligned.ctx.drawImage(
    srcCanvas,
    transform.dx,
    transform.dy,
    CANVAS_SIZE * transform.scale,
    CANVAS_SIZE * transform.scale,
  );
  return aligned;
}

/**
 * Заполняет ТОЛЬКО мелкие замкнутые внутренние шумовые проколы в вырезанной одежде
 * (связные компоненты площадью <= `maxHoleArea`, по умолчанию 60 px):
 * - Восстанавливает мелкие проколотые пиксели ткани из `origPixels` (`alpha = 255`).
 * - НИКОГДА не заливает обратно большие открытые участки кожи (например, вырез груди у майки
 *   `outfit_plaid_pajama`), открытую шею под воротником или хвостик между штанинами.
 */
export function fillGarmentInteriorHoles(
  pixels: Uint8ClampedArray,
  origPixels: Uint8ClampedArray,
  basePixels: Uint8ClampedArray,
  width: number,
  height: number,
  maxHoleArea: number = 60,
): number {
  const total = width * height;
  if (total <= 0) return 0;

  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (idx: number) => {
    if (exterior[idx] === 1) return;
    if (pixels[idx * 4 + 3] < 20) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x);
    tryEnqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(y * width);
    tryEnqueue(y * width + (width - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) tryEnqueue(idx - 1);
    if (x < width - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - width);
    if (y < height - 1) tryEnqueue(idx + width);
  }

  // Группируем внутренние прозрачные/полупрозрачные дыры в 4-связные компоненты
  const visited = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  let filledCount = 0;

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (exterior[startIdx] === 1 || visited[startIdx] === 1) continue;
    if (pixels[startIdx * 4 + 3] >= 245) continue;

    let cHead = 0;
    let cTail = 0;
    visited[startIdx] = 1;
    compQueue[cTail++] = startIdx;

    while (cHead < cTail) {
      const idx = compQueue[cHead++];
      const x = idx % width;
      const y = (idx - x) / width;

      const checkNeighbor = (nIdx: number) => {
        if (exterior[nIdx] === 1 || visited[nIdx] === 1) return;
        if (pixels[nIdx * 4 + 3] < 245) {
          visited[nIdx] = 1;
          compQueue[cTail++] = nIdx;
        }
      };

      if (x > 0) checkNeighbor(idx - 1);
      if (x < width - 1) checkNeighbor(idx + 1);
      if (y > 0) checkNeighbor(idx - width);
      if (y < height - 1) checkNeighbor(idx + width);
    }

    // Большие открытые участки кожи (например, декольте майки > 60 px) НИКОГДА не заливаем!
    if (cTail > maxHoleArea) {
      continue;
    }

    for (let i = 0; i < cTail; i++) {
      const idx = compQueue[i];
      const p = idx * 4;
      if (origPixels[p + 3] < 20) continue;

      const x = idx % width;
      const y = (idx - x) / width;
      const nx = x / width;
      const ny = y / height;

      const isClosedOutfit = !Number.isFinite(maxHoleArea);
      // Хвостик/промежуток между штанинами никогда не заливаем
      if (ny >= 0.78 && Math.abs(nx - 0.5) < 0.055) continue;

      if (!isClosedOutfit) {
        const isProtectedFabric = isExcludedFabricColor(
          origPixels[p],
          origPixels[p + 1],
          origPixels[p + 2],
        );

        // Для открытой майки не возвращаем обратно открытую рыжую шею и пиксели рыжей шерсти
        if (!isProtectedFabric && ny <= 0.555 && Math.abs(nx - 0.5) < 0.145) continue;
        if (
          !isProtectedFabric &&
          basePixels[p + 3] > 20 &&
          rgbDiff(
            origPixels[p],
            origPixels[p + 1],
            origPixels[p + 2],
            basePixels[p],
            basePixels[p + 1],
            basePixels[p + 2],
          ) < 42
        ) {
          continue;
        }
      }

      pixels[p] = origPixels[p];
      pixels[p + 1] = origPixels[p + 1];
      pixels[p + 2] = origPixels[p + 2];
      pixels[p + 3] = 255;
      filledCount++;
    }
  }

  return filledCount;
}

/**
 * Асинхронно нормализует рост/центровку и вырезает чистый слой одежды (строго БЕЗ головы, чужих глаз/очков,
 * БЕЗ кусков рыжей шерсти и БЕЗ дыр в жёлтой/красной/светлой ткани) на `<canvas>` 512×512 с кэшированием.
 */
export async function extractFittedGarment(
  dressedSrc: string,
  baseGingerSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): Promise<string> {
  const normalized = normalizeGarmentOptions(options);
  const key = buildGarmentCacheKey(dressedSrc, baseGingerSrc, normalized);
  const cached = garmentCache.get(key);
  if (cached) return cached;

  const inFlight = garmentInFlight.get(key);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return dressedSrc;
    }

    const [dressedImg, baseImg] = await Promise.all([
      loadImageCached(dressedSrc),
      loadImageCached(baseGingerSrc),
    ]);

    const rawDressed = createCanvas(CANVAS_SIZE);
    const {canvas: baseCanvas, ctx: baseCtx} = createCanvas(CANVAS_SIZE);
    let alignedCanvas: HTMLCanvasElement | null = null;

    try {
      rawDressed.ctx.drawImage(dressedImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // 1. Автонормализация по голове к каноническому котёнку ДО вырезки ткани
      const {canvas: dressedCanvas, ctx: dressedCtx} = alignCanvasToCanonicalKitten(
        rawDressed.canvas,
        rawDressed.ctx,
        normalized.coversFeet,
        normalized.alignTransform,
      );
      if (dressedCanvas !== rawDressed.canvas) {
        alignedCanvas = dressedCanvas;
      }

      const dressedData = dressedCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // 2. 4-связный flood-fill удаления рыжей шерсти + морфологическое открытие + жёсткая непрозрачность ткани
      extractGarmentPixelsBuffer(
        dressedData.data,
        baseData.data,
        CANVAS_SIZE,
        CANVAS_SIZE,
        normalized,
      );

      dressedCtx.putImageData(dressedData, 0, 0);
      const dataUrl = canvasToSafeDataUrl(dressedCanvas, dressedData.data, MIN_VALID_OPAQUE_PIXELS);
      garmentCache.set(key, dataUrl);
      return dataUrl;
    } finally {
      releaseCanvas(rawDressed.canvas);
      releaseCanvas(baseCanvas);
      releaseCanvas(alignedCanvas);
    }
  })();

  garmentInFlight.set(key, task);
  try {
    return await task;
  } finally {
    garmentInFlight.delete(key);
  }
}

export function buildCompositeKittenCacheKey(
  baseSrc: string,
  garmentSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): string {
  const {coversLegs, shortSleeves, coversFeet, isTankTop} = normalizeGarmentOptions(options);
  return `comp-v4|${baseSrc}|${garmentSrc}|${coversLegs ? '1' : '0'}|${shortSleeves ? '1' : '0'}|${coversFeet ? '1' : '0'}|${isTankTop ? '1' : '0'}`;
}

export function getCachedCompositeKitten(
  baseSrc: string,
  garmentSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): string | null {
  return compositeCache.get(buildCompositeKittenCacheKey(baseSrc, garmentSrc, options)) ?? null;
}

/**
 * Выполняет финальный композитинг `базовый котёнок + слой ВЕРХ` на ОДНОМ `<canvas>` 512×512
 * с построчной подрезкой выпирающих боков/штанин/ступней базового котёнка (`trimBaseBodyUnderGarment`),
 * чтобы на белом/чёрном/розовом коте по краям джинсов, шорт и футболок не торчало ни единого пикселя шерсти.
 */
export async function compositeKittenWithGarment(
  baseSrc: string,
  garmentSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): Promise<string> {
  const normalized = normalizeGarmentOptions(options);
  const key = buildCompositeKittenCacheKey(baseSrc, garmentSrc, normalized);
  const cached = compositeCache.get(key);
  if (cached) return cached;

  const inFlight = compositeInFlight.get(key);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return baseSrc;
    }

    const [baseImg, garmentImg] = await Promise.all([
      loadImageCached(baseSrc),
      loadImageCached(garmentSrc),
    ]);

    const {canvas: baseCanvas, ctx: baseCtx} = createCanvas(CANVAS_SIZE);
    const {canvas: garmentCanvas, ctx: garmentCtx} = createCanvas(CANVAS_SIZE);

    try {
      baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      garmentCtx.drawImage(garmentImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const garmentData = garmentCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const composited = compositeKittenWithGarmentBuffer(
        baseData.data,
        garmentData.data,
        CANVAS_SIZE,
        CANVAS_SIZE,
        normalized,
      );

      baseData.data.set(composited);
      baseCtx.putImageData(baseData, 0, 0);

      const dataUrl = canvasToSafeDataUrl(baseCanvas, baseData.data, MIN_VALID_OPAQUE_PIXELS);
      compositeCache.set(key, dataUrl);
      return dataUrl;
    } finally {
      releaseCanvas(baseCanvas);
      releaseCanvas(garmentCanvas);
    }
  })();

  compositeInFlight.set(key, task);
  try {
    return await task;
  } finally {
    compositeInFlight.delete(key);
  }
}

function buildRecolorKey(whiteSrc: string, hexColor: string, strength: number): string {
  return `v2|${whiteSrc}|${hexColor.toLowerCase()}|${strength.toFixed(2)}`;
}

export function getCachedRecoloredKitten(
  whiteSrc: string,
  hexColor: string,
  strength: number = 0.65,
): string | null {
  return recolorCache.get(buildRecolorKey(whiteSrc, hexColor, strength)) ?? null;
}

/**
 * Перекрашивает `kitten-white.png` в выбранный кастомный оттенок (multiply 65%)
 * строго по пикселям шерсти — глаза, нос и розовые ушки всегда остаются чистыми!
 */
export async function recolorWhiteKitten(
  whiteSrc: string,
  hexColor: string,
  strength: number = 0.65,
): Promise<string> {
  const rgb = hexToRgb(hexColor);
  if (!rgb) return whiteSrc;

  const key = buildRecolorKey(whiteSrc, hexColor, strength);
  const cached = recolorCache.get(key);
  if (cached) return cached;

  const inFlight = recolorInFlight.get(key);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return whiteSrc;
    }

    const whiteImg = await loadImageCached(whiteSrc);
    const {canvas, ctx} = createCanvas(CANVAS_SIZE);

    try {
      ctx.drawImage(whiteImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const imgData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const pixels = imgData.data;
      const [tintR, tintG, tintB] = rgb;

      for (let y = 0; y < CANVAS_SIZE; y++) {
        const ny = y / CANVAS_SIZE;
        const rowOffset = y * CANVAS_SIZE;
        for (let x = 0; x < CANVAS_SIZE; x++) {
          const idx = (rowOffset + x) * 4;
          const a = pixels[idx + 3];
          if (a === 0) continue;

          const nx = x / CANVAS_SIZE;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];

          if (shouldSkipFurRecolorPixel(nx, ny, r, g, b, a)) {
            continue;
          }

          const [nr, ng, nb] = tintFurPixel(r, g, b, tintR, tintG, tintB, strength);
          pixels[idx] = nr;
          pixels[idx + 1] = ng;
          pixels[idx + 2] = nb;
        }
      }

      ctx.putImageData(imgData, 0, 0);
      const dataUrl = canvasToSafeDataUrl(canvas, pixels, MIN_VALID_OPAQUE_PIXELS);
      recolorCache.set(key, dataUrl);
      return dataUrl;
    } finally {
      releaseCanvas(canvas);
    }
  })();

  recolorInFlight.set(key, task);
  try {
    return await task;
  } finally {
    recolorInFlight.delete(key);
  }
}

/* ============================================================================
 * ЗАПЕЧАТЫВАНИЕ ДЫР БАЗОВЫХ СПРАЙТОВ + ПОПИКСЕЛЬНАЯ РАСКРАСКА ТОЛЬКО РАДУЖКИ ГЛАЗ
 * ============================================================================ */

/**
 * 4-связный flood-fill от внешнего периметра холста: любой пиксель внутри силуэта
 * базового спрайта с `alpha < 255`, до которого нельзя добраться снаружи, заливается
 * ближайшими непрозрачными пикселями шерсти с `alpha = 255`.
 */
export function sealInteriorSilhouetteHoles(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  const total = width * height;
  if (total <= 0) return 0;

  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (idx: number) => {
    if (exterior[idx] === 1) return;
    if (rgba[idx * 4 + 3] < 255) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x);
    tryEnqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(y * width);
    tryEnqueue(y * width + (width - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) tryEnqueue(idx - 1);
    if (x < width - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - width);
    if (y < height - 1) tryEnqueue(idx + width);
  }

  // Собираем список внутренних дыр (`!exterior && alpha < 255`)
  const holes: number[] = [];
  for (let i = 0; i < total; i++) {
    if (exterior[i] === 0 && rgba[i * 4 + 3] < 255) {
      holes.push(i);
    }
  }
  if (holes.length === 0) return 0;

  // Итеративное заполнение от ближайших непрозрачных соседей (8-связно) с `alpha = 255`
  const sealed = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (rgba[i * 4 + 3] === 255) sealed[i] = 1;
  }

  let remaining = holes;
  let patched = 0;
  for (let pass = 0; pass < 32 && remaining.length > 0; pass++) {
    const nextRemaining: number[] = [];
    const filledThisPass: Array<{idx: number; r: number; g: number; b: number}> = [];

    for (const idx of remaining) {
      const p = idx * 4;
      const x = idx % width;
      const y = (idx - x) / width;

      // Если пиксель почти непрозрачный (`alpha >= 200`), сохраняем его цвет и поднимаем альфу до 255
      if (rgba[p + 3] >= 200) {
        filledThisPass.push({idx, r: rgba[p], g: rgba[p + 1], b: rgba[p + 2]});
        continue;
      }

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let nCount = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = ny * width + nx;
          if (sealed[nIdx] === 1) {
            const np = nIdx * 4;
            rSum += rgba[np];
            gSum += rgba[np + 1];
            bSum += rgba[np + 2];
            nCount++;
          }
        }
      }

      if (nCount > 0) {
        filledThisPass.push({
          idx,
          r: Math.round(rSum / nCount),
          g: Math.round(gSum / nCount),
          b: Math.round(bSum / nCount),
        });
      } else {
        nextRemaining.push(idx);
      }
    }

    if (filledThisPass.length === 0) break;
    for (const item of filledThisPass) {
      const p = item.idx * 4;
      rgba[p] = item.r;
      rgba[p + 1] = item.g;
      rgba[p + 2] = item.b;
      rgba[p + 3] = 255;
      sealed[item.idx] = 1;
      patched++;
    }
    remaining = nextRemaining;
  }

  return patched;
}

/**
 * Точные нормализованные ROI радужки левого и правого глаза канонического спрайта (512×512):
 * плотно обхватывают только кольцо радужки, не выходя на белок (sclera) и шерсть вокруг глаз.
 */
export const EYE_IRIS_REGIONS = {
  left: {cx: 0.414, cy: 0.315, rx: 0.041, ry: 0.039},
  right: {cx: 0.584, cy: 0.315, rx: 0.041, ry: 0.039},
} as const;

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [h * 60, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s <= 0) {
    const v = Math.round(Math.max(0, Math.min(1, l)) * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(Math.max(0, Math.min(1, hue2rgb(hn + 1 / 3))) * 255),
    Math.round(Math.max(0, Math.min(1, hue2rgb(hn))) * 255),
    Math.round(Math.max(0, Math.min(1, hue2rgb(hn - 1 / 3))) * 255),
  ];
}

/**
 * Вычисляет мягкий вес принадлежности пикселя к фиолетово-пурпурной радужке глаза (`0..1`),
 * включая тёмно-сиреневый и приглушённый внешний ободок радужки (0% фиолетового ореола по краям!).
 * Гарантирует 0% изменения для:
 * - белого спекулярного блика (catchlight),
 * - белка глаза (sclera),
 * - тёмного зрачка и ресниц/обводки,
 * - всей шерсти вокруг глаз.
 */
export function computeIrisBlendWeight(
  nx: number,
  ny: number,
  r: number,
  g: number,
  b: number,
  a: number,
  side: 'left' | 'right',
): number {
  if (a < 180) return 0;

  const roi = EYE_IRIS_REGIONS[side];
  const dx = (nx - roi.cx) / roi.rx;
  const dy = (ny - roi.cy) / roi.ry;
  const d2 = dx * dx + dy * dy;
  if (d2 > 1.0) return 0;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // Тёмный чёрный зрачок и обводка -> 0% изменения
  if (max < 35) return 0;

  const sHsv = (max - min) / max;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  // Белый спекулярный блик (catchlight) -> 0% изменения
  if (luma > 196 && sHsv < 0.26) return 0;
  // Белок глаза (sclera, включая лёгкую лавандовую тень) -> 0% изменения
  if (min > 152 && sHsv < 0.29) return 0;

  const bg = b - g;
  // Зрачок в тёмной зоне (`max < 44`) не трогаем, но глубокий сине-фиолетовый ободок радужки (`bg >= 19`) красим!
  if (max < 44 && bg < 19) return 0;

  const [h] = rgbToHsl(r, g, b);
  // Строго исходная фиолетово-пурпурная радужка канонических базовых спрайтов
  if (h < 232 || h > 320) return 0;
  // Отсекаем серо-коричневые нижние ресницы (где `b <= r + 4` и невысокая насыщенность)
  if (b <= r + 4 && sHsv < 0.36) return 0;

  if (bg < 13 || sHsv < 0.18) return 0;

  const wSat = Math.min(1, (sHsv - 0.18) / 0.14);
  const wBg = Math.min(1, (bg - 13) / 14);
  return wSat * wBg;
}

/**
 * Переносит целевой оттенок радужки с сохранением исходной глубины/светотени и мягкого края.
 */
export function recolorEyeIrisPixel(
  r: number,
  g: number,
  b: number,
  targetRgb: readonly [number, number, number],
  weight: number,
): [number, number, number] {
  if (weight <= 0) return [r, g, b];
  const [, origS, origL] = rgbToHsl(r, g, b);
  const [targetH, targetS, targetL] = rgbToHsl(targetRgb[0], targetRgb[1], targetRgb[2]);

  const outL = Math.max(0.08, Math.min(0.86, origL * (0.86 + targetL * 0.28)));
  const outS = Math.max(0, Math.min(1, targetS * (0.55 + origS * 0.55)));
  const [nr, ng, nb] = hslToRgb(targetH, outS, outL);

  const w = Math.max(0, Math.min(1, weight));
  return [
    Math.round(r * (1 - w) + nr * w),
    Math.round(g * (1 - w) + ng * w),
    Math.round(b * (1 - w) + nb * w),
  ];
}

/**
 * Попиксельно перекрашивает ТОЛЬКО радужки левого и/или правого глаза в RGBA-буфере базового котёнка.
 * Поддерживает гетерохромию (разные hex для левого и правого глаза); `null` оставляет родной фиолет.
 */
export function recolorKittenEyesBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  leftEyeHex: string | null,
  rightEyeHex: string | null,
): number {
  const leftRgb = leftEyeHex ? hexToRgb(leftEyeHex) : null;
  const rightRgb = rightEyeHex ? hexToRgb(rightEyeHex) : null;
  if (!leftRgb && !rightRgb) return 0;

  let recoloredCount = 0;
  const sides: Array<{side: 'left' | 'right'; rgb: [number, number, number]}> = [];
  if (leftRgb) sides.push({side: 'left', rgb: leftRgb});
  if (rightRgb) sides.push({side: 'right', rgb: rightRgb});

  for (const {side, rgb} of sides) {
    const roi = EYE_IRIS_REGIONS[side];
    const minX = Math.max(0, Math.floor((roi.cx - roi.rx) * width) - 1);
    const maxX = Math.min(width - 1, Math.ceil((roi.cx + roi.rx) * width) + 1);
    const minY = Math.max(0, Math.floor((roi.cy - roi.ry) * height) - 1);
    const maxY = Math.min(height - 1, Math.ceil((roi.cy + roi.ry) * height) + 1);

    for (let y = minY; y <= maxY; y++) {
      const ny = y / height;
      const rowOffset = y * width;
      for (let x = minX; x <= maxX; x++) {
        const idx = (rowOffset + x) * 4;
        const a = rgba[idx + 3];
        if (a < 180) continue;

        const w = computeIrisBlendWeight(
          x / width,
          ny,
          rgba[idx],
          rgba[idx + 1],
          rgba[idx + 2],
          a,
          side,
        );
        if (w <= 0) continue;

        const [nr, ng, nb] = recolorEyeIrisPixel(rgba[idx], rgba[idx + 1], rgba[idx + 2], rgb, w);
        rgba[idx] = nr;
        rgba[idx + 1] = ng;
        rgba[idx + 2] = nb;
        recoloredCount++;
      }
    }
  }

  return recoloredCount;
}

export interface PrepareBaseKittenParams {
  furId: string;
  baseSrc: string;
  customFurColor?: string | null;
  leftEyeId: string;
  leftEyeHex: string;
  rightEyeId: string;
  rightEyeHex: string;
  skipEyeRecolor?: boolean;
}

export function buildBaseKittenCacheKey(params: PrepareBaseKittenParams): string {
  const furHex = params.customFurColor?.trim().toLowerCase() ?? '';
  const eyeKey = params.skipEyeRecolor
    ? 'noeye'
    : `${params.leftEyeId}:${params.leftEyeHex.toLowerCase()}|${params.rightEyeId}:${params.rightEyeHex.toLowerCase()}`;
  return `base-v2|${params.furId}|${params.baseSrc}|${furHex}|${eyeKey}`;
}

export function getCachedBaseKittenTexture(params: PrepareBaseKittenParams): string | null {
  return baseKittenCache.get(buildBaseKittenCacheKey(params)) ?? null;
}

/**
 * Единый кэшированный пайплайн подготовки базового спрайта котёнка (512×512):
 * 1) Запечатывает любые внутренние дыры силуэта (`sealInteriorSilhouetteHoles`).
 * 2) Применяет кастомный оттенок шерсти (если задан `customFurColor`), защищая глаза/нос/ушки.
 * 3) Попиксельно перекрашивает строго радужки глаз (поддерживает гетерохромию, 0% влияния на блик/белок/зрачок/шерсть).
 */
export async function prepareBaseKittenTexture(params: PrepareBaseKittenParams): Promise<string> {
  const key = buildBaseKittenCacheKey(params);
  const cached = baseKittenCache.get(key);
  if (cached) return cached;

  const inFlight = baseKittenInFlight.get(key);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return params.baseSrc;
    }

    const baseImg = await loadImageCached(params.baseSrc);
    const {canvas, ctx} = createCanvas(CANVAS_SIZE);

    try {
      ctx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const imgData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const pixels = imgData.data;

      // 1. Закрываем любые внутренние прозрачные/полупрозрачные дыры в базовом силуэте
      sealInteriorSilhouetteHoles(pixels, CANVAS_SIZE, CANVAS_SIZE);

      // 2. Кастомная перекраска белой шерсти (multiply 65%)
      const customRgb = params.customFurColor ? hexToRgb(params.customFurColor) : null;
      if (customRgb) {
        const [tintR, tintG, tintB] = customRgb;
        for (let y = 0; y < CANVAS_SIZE; y++) {
          const ny = y / CANVAS_SIZE;
          const rowOffset = y * CANVAS_SIZE;
          for (let x = 0; x < CANVAS_SIZE; x++) {
            const idx = (rowOffset + x) * 4;
            const a = pixels[idx + 3];
            if (a === 0) continue;
            const r = pixels[idx];
            const g = pixels[idx + 1];
            const b = pixels[idx + 2];
            if (shouldSkipFurRecolorPixel(x / CANVAS_SIZE, ny, r, g, b, a)) continue;
            const [nr, ng, nb] = tintFurPixel(r, g, b, tintR, tintG, tintB, 0.65);
            pixels[idx] = nr;
            pixels[idx + 1] = ng;
            pixels[idx + 2] = nb;
          }
        }
      }

      // 3. Попиксельная перекраска строго радужек глаз (0% изменения бликов, белка, зрачка и шерсти)
      if (!params.skipEyeRecolor) {
        const leftHex = params.leftEyeId !== 'purple' ? params.leftEyeHex : null;
        const rightHex = params.rightEyeId !== 'purple' ? params.rightEyeHex : null;
        if (leftHex || rightHex) {
          recolorKittenEyesBuffer(pixels, CANVAS_SIZE, CANVAS_SIZE, leftHex, rightHex);
        }
      }

      ctx.putImageData(imgData, 0, 0);
      const dataUrl = canvasToSafeDataUrl(canvas, pixels, MIN_VALID_OPAQUE_PIXELS);
      baseKittenCache.set(key, dataUrl);
      return dataUrl;
    } finally {
      releaseCanvas(canvas);
    }
  })();

  baseKittenInFlight.set(key, task);
  try {
    return await task;
  } finally {
    baseKittenInFlight.delete(key);
  }
}

export function getCachedPixelEyelids(baseFurSrc: string): PixelEyelidTextures | null {
  return eyelidCache.get(baseFurSrc) ?? null;
}

/**
 * Генерирует и кэширует пару нативных 128×128 PS1-спрайтов век (`blink` и `happy`),
 * клонируя реальную текстуру шерсти лба и щёк текущего окраса котёнка.
 */
export async function generatePixelEyelids(baseFurSrc: string): Promise<PixelEyelidTextures> {
  const cached = eyelidCache.get(baseFurSrc);
  if (cached) return cached;

  const inFlight = eyelidInFlight.get(baseFurSrc);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return {blink: '', happy: ''};
    }

    const baseImg = await loadImageCached(baseFurSrc);
    const {canvas: srcCanvas, ctx: srcCtx} = createCanvas(EYELID_CANVAS_SIZE);
    let srcRgba: Uint8ClampedArray;
    try {
      srcCtx.drawImage(baseImg, 0, 0, EYELID_CANVAS_SIZE, EYELID_CANVAS_SIZE);
      srcRgba = srcCtx.getImageData(0, 0, EYELID_CANVAS_SIZE, EYELID_CANVAS_SIZE).data;
    } finally {
      releaseCanvas(srcCanvas);
    }

    const renderMode = (mode: 'blink' | 'happy'): string => {
      const {canvas, ctx} = createCanvas(EYELID_CANVAS_SIZE);
      try {
        const buf = buildPixelEyelidBuffer(srcRgba, EYELID_CANVAS_SIZE, mode);
        const outImg = ctx.createImageData(EYELID_CANVAS_SIZE, EYELID_CANVAS_SIZE);
        outImg.data.set(buf);
        ctx.putImageData(outImg, 0, 0);
        return canvasToSafeDataUrl(canvas, buf, MIN_VALID_OPAQUE_PIXELS);
      } finally {
        releaseCanvas(canvas);
      }
    };

    const blinkUrl = renderMode('blink');
    const happyUrl = renderMode('happy');
    const result: PixelEyelidTextures = {
      blink: blinkUrl,
      happy: happyUrl,
    };
    eyelidCache.set(baseFurSrc, result);
    return result;
  })();

  eyelidInFlight.set(baseFurSrc, task);
  try {
    return await task;
  } finally {
    eyelidInFlight.delete(baseFurSrc);
  }
}

/* ============================================================================
 * ВЫРЕЗКА 3D-АКСЕССУАРОВ ГОЛОВЫ И УШЕЙ (НА БАЗЕ ПОЛНЫХ СПРАЙТОВ КОТА)
 * ============================================================================ */

export type AccessoryEarringSide = 'both' | 'left' | 'right';

export interface ExtractedAccessoryAsset {
  /** Полноразмерный 512×512 вырезанный слой, выровненный пиксель-в-пиксель по котику */
  layerUrl: string;
  /** Плотно кадрированный 192×192 спрайт-превью для карточек Шкафа и рулетки Кейсов */
  previewUrl: string;
}

const ACCESSORY_PREVIEW_SIZE = 192;
const headAccessoryCache = new LruCache<string, ExtractedAccessoryAsset>(MAX_SPRITE_CACHE_ENTRIES);
const headAccessoryInFlight = new Map<string, Promise<ExtractedAccessoryAsset>>();
const earAccessoryCache = new LruCache<string, ExtractedAccessoryAsset>(MAX_SPRITE_CACHE_ENTRIES);
const earAccessoryInFlight = new Map<string, Promise<ExtractedAccessoryAsset>>();

/**
 * Допустимая зона для 3D-аксессуаров головы (ободок, венок, нимб, корона).
 * Исключает глаза/лицо ниже лба (`ny > 0.255` в центре), но оставляет виски до `ny <= 0.315`
 * для боковых дуг ободка и крайних тюльпанов венка.
 */
export function isInsideHeadAccessoryZone(nx: number, ny: number): boolean {
  if (ny < 0 || ny > 0.318) return false;
  if (ny > 0.255 && nx > 0.345 && nx < 0.655) return false;
  return true;
}

/**
 * Допустимая зона для 3D-серёжек в слоте `УШИ` (внешние края левого и правого уха).
 */
export function isInsideEarAccessoryZone(
  nx: number,
  ny: number,
  side: AccessoryEarringSide = 'both',
): boolean {
  if (ny < 0.17 || ny > 0.37) return false;
  const inLeft = nx >= 0.23 && nx <= 0.358;
  const inRight = nx >= 0.642 && nx <= 0.77;
  if (side === 'left') return inLeft;
  if (side === 'right') return inRight;
  return inLeft || inRight;
}

/**
 * Чистый предикат сохранения пикселя аксессуара:
 * сохраняет пиксели вне базового силуэта котёнка ИЛИ пиксели, чей RGB сильно
 * отличается от ближайшего пикселя рыжего оригинала в окне 5×5 (убирает сдвиг 1–2px).
 */
export function shouldKeepAccessoryPixel(
  a: number,
  minNeighborDiff: number,
  anyBaseOpaque: boolean,
  colorDiffThreshold: number,
): boolean {
  if (a < 22) return false;
  if (!anyBaseOpaque) return true;
  return minNeighborDiff > colorDiffThreshold;
}

function computeNeighborhoodBaseDiff(
  dPixels: Uint8ClampedArray,
  bPixels: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  radius: number,
): {minDiff: number; anyBaseOpaque: boolean} {
  const idx = (y * width + x) * 4;
  const r = dPixels[idx];
  const g = dPixels[idx + 1];
  const b = dPixels[idx + 2];

  let minDiff = 999;
  let anyBaseOpaque = false;
  const yMin = Math.max(0, y - radius);
  const yMax = Math.min(height - 1, y + radius);
  const xMin = Math.max(0, x - radius);
  const xMax = Math.min(width - 1, x + radius);

  for (let yy = yMin; yy <= yMax; yy++) {
    const row = yy * width;
    for (let xx = xMin; xx <= xMax; xx++) {
      const bi = (row + xx) * 4;
      if (bPixels[bi + 3] >= 30) {
        anyBaseOpaque = true;
        const diff =
          Math.abs(r - bPixels[bi]) +
          Math.abs(g - bPixels[bi + 1]) +
          Math.abs(b - bPixels[bi + 2]);
        if (diff < minDiff) {
          minDiff = diff;
          if (minDiff === 0) return {minDiff: 0, anyBaseOpaque: true};
        }
      }
    }
  }

  return {minDiff, anyBaseOpaque};
}

function findOpaqueBounds(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  xStart: number = 0,
  xEnd: number = width - 1,
): {minX: number; minY: number; maxX: number; maxY: number} | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = xStart; x <= xEnd; x++) {
      if (pixels[(row + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {minX, minY, maxX, maxY};
}

function buildTightSquarePreview(
  srcCanvas: HTMLCanvasElement,
  bounds: {minX: number; minY: number; maxX: number; maxY: number} | null,
): string {
  if (!bounds) {
    return canvasToSafeDataUrl(srcCanvas);
  }
  const {canvas, ctx} = createCanvas(ACCESSORY_PREVIEW_SIZE);
  try {
    const bw = Math.max(1, bounds.maxX - bounds.minX + 1);
    const bh = Math.max(1, bounds.maxY - bounds.minY + 1);
    const pad = Math.round(ACCESSORY_PREVIEW_SIZE * 0.1);
    const avail = ACCESSORY_PREVIEW_SIZE - pad * 2;
    const scale = Math.min(avail / bw, avail / bh);
    const dw = Math.round(bw * scale);
    const dh = Math.round(bh * scale);
    const dx = Math.round((ACCESSORY_PREVIEW_SIZE - dw) / 2);
    const dy = Math.round((ACCESSORY_PREVIEW_SIZE - dh) / 2);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(srcCanvas, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
    return canvasToSafeDataUrl(canvas);
  } finally {
    releaseCanvas(canvas);
  }
}

function buildEarringsPairPreview(
  srcCanvas: HTMLCanvasElement,
  pixels: Uint8ClampedArray,
  side: AccessoryEarringSide,
): string {
  const midX = Math.floor(CANVAS_SIZE / 2);
  const leftBounds = side !== 'right' ? findOpaqueBounds(pixels, CANVAS_SIZE, CANVAS_SIZE, 0, midX - 1) : null;
  const rightBounds = side !== 'left' ? findOpaqueBounds(pixels, CANVAS_SIZE, CANVAS_SIZE, midX, CANVAS_SIZE - 1) : null;

  if (leftBounds && rightBounds) {
    const {canvas, ctx} = createCanvas(ACCESSORY_PREVIEW_SIZE);
    try {
      const lw = Math.max(1, leftBounds.maxX - leftBounds.minX + 1);
      const lh = Math.max(1, leftBounds.maxY - leftBounds.minY + 1);
      const rw = Math.max(1, rightBounds.maxX - rightBounds.minX + 1);
      const rh = Math.max(1, rightBounds.maxY - rightBounds.minY + 1);

      const padX = 14;
      const gap = 14;
      const padY = 16;
      const slotW = (ACCESSORY_PREVIEW_SIZE - padX * 2 - gap) / 2;
      const slotH = ACCESSORY_PREVIEW_SIZE - padY * 2;
      const scale = Math.min(slotW / Math.max(lw, rw), slotH / Math.max(lh, rh));

      const dlw = Math.round(lw * scale);
      const dlh = Math.round(lh * scale);
      const drw = Math.round(rw * scale);
      const drh = Math.round(rh * scale);

      const totalW = dlw + gap + drw;
      const startX = Math.round((ACCESSORY_PREVIEW_SIZE - totalW) / 2);
      const leftY = Math.round((ACCESSORY_PREVIEW_SIZE - dlh) / 2);
      const rightY = Math.round((ACCESSORY_PREVIEW_SIZE - drh) / 2);

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(srcCanvas, leftBounds.minX, leftBounds.minY, lw, lh, startX, leftY, dlw, dlh);
      ctx.drawImage(
        srcCanvas,
        rightBounds.minX,
        rightBounds.minY,
        rw,
        rh,
        startX + dlw + gap,
        rightY,
        drw,
        drh,
      );
      return canvasToSafeDataUrl(canvas);
    } finally {
      releaseCanvas(canvas);
    }
  }

  return buildTightSquarePreview(srcCanvas, leftBounds ?? rightBounds);
}

/**
 * Заполняет замкнутые внутренние «дыры» в вырезанной маске аксессуара (4-связный BFS от краёв холста):
 * любой прозрачный пиксель, до которого нельзя добраться снаружи, восстанавливается из `sourcePixels`,
 * чтобы светлые/тёплые детали внутри ободка, короны, нимба или серёжек не просвечивали насквозь.
 */
export function fillInteriorMaskHoles(
  pixels: Uint8ClampedArray,
  sourcePixels: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold: number = 20,
): number {
  const total = width * height;
  if (total <= 0) return 0;

  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (idx: number) => {
    if (exterior[idx] === 1) return;
    if (pixels[idx * 4 + 3] < alphaThreshold) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x);
    tryEnqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(y * width);
    tryEnqueue(y * width + (width - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) tryEnqueue(idx - 1);
    if (x < width - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - width);
    if (y < height - 1) tryEnqueue(idx + width);
  }

  let filledCount = 0;
  for (let idx = 0; idx < total; idx++) {
    if (exterior[idx] === 1) continue;
    const p = idx * 4;
    if (pixels[p + 3] < alphaThreshold && sourcePixels[p + 3] >= alphaThreshold) {
      pixels[p] = sourcePixels[p];
      pixels[p + 1] = sourcePixels[p + 1];
      pixels[p + 2] = sourcePixels[p + 2];
      pixels[p + 3] = sourcePixels[p + 3];
      filledCount++;
    }
  }

  return filledCount;
}

/**
 * Удаляет ВСЕ мелкие изолированные островки-артефакты (`< minArea` пикселей) из маски аксессуара,
 * например летающие жёлто-оранжевые точки шерсти между ушами над цветочным венком (`march8_flower_crown`).
 */
export function pruneSmallAccessoryIslands(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  minArea: number = 45,
): number {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let removed = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i] === 1 || pixels[i * 4 + 3] < 10) continue;
    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail++] = i;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0 && visited[idx - 1] === 0 && pixels[(idx - 1) * 4 + 3] >= 10) {
        visited[idx - 1] = 1;
        queue[tail++] = idx - 1;
      }
      if (x < width - 1 && visited[idx + 1] === 0 && pixels[(idx + 1) * 4 + 3] >= 10) {
        visited[idx + 1] = 1;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && visited[idx - width] === 0 && pixels[(idx - width) * 4 + 3] >= 10) {
        visited[idx - width] = 1;
        queue[tail++] = idx - width;
      }
      if (y < height - 1 && visited[idx + width] === 0 && pixels[(idx + width) * 4 + 3] >= 10) {
        visited[idx + width] = 1;
        queue[tail++] = idx + width;
      }
    }

    if (tail < minArea) {
      for (let k = 0; k < tail; k++) {
        pixels[queue[k] * 4 + 3] = 0;
      }
      removed += tail;
    }
  }

  return removed;
}

/**
 * Удаляет отделившиеся фрагменты внутренней розовой раковины уха (`area < 260`),
 * например 114-px розовый ошмёток на левом ухе у `acc-flower-crown.webp`.
 */
function pruneInnerEarScrapComponents(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let removed = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i] === 1 || pixels[i * 4 + 3] < 10) continue;
    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail++] = i;
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0 && visited[idx - 1] === 0 && pixels[(idx - 1) * 4 + 3] >= 10) {
        visited[idx - 1] = 1;
        queue[tail++] = idx - 1;
      }
      if (x < width - 1 && visited[idx + 1] === 0 && pixels[(idx + 1) * 4 + 3] >= 10) {
        visited[idx + 1] = 1;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && visited[idx - width] === 0 && pixels[(idx - width) * 4 + 3] >= 10) {
        visited[idx - width] = 1;
        queue[tail++] = idx - width;
      }
      if (y < height - 1 && visited[idx + width] === 0 && pixels[(idx + width) * 4 + 3] >= 10) {
        visited[idx + width] = 1;
        queue[tail++] = idx + width;
      }
    }

    const nxMin = minX / width;
    const nxMax = maxX / width;
    const nyMin = minY / height;
    const nyMax = maxY / height;
    const inInnerEarZone =
      nyMin >= 0.09 &&
      nyMax <= 0.245 &&
      ((nxMin >= 0.29 && nxMax <= 0.41) || (nxMin >= 0.59 && nxMax <= 0.71));

    if (tail < 260 && inInnerEarZone) {
      for (let k = 0; k < tail; k++) {
        pixels[queue[k] * 4 + 3] = 0;
      }
      removed += tail;
    }
  }

  return removed;
}

/**
 * Направленный СНИЗУ ВВЕРХ flood-fill от нижней прозрачной границы вырезанного головного аксессуара:
 * - Стирает тёмно-коричневую/рыжую тень лба под ободком (`acc-heart-headband.webp`), короной
 *   (`acc-crown-1999.webp`) и коричневые тени/веточки под зелёными листьями венка (`acc-flower-crown.webp`).
 * - Мгновенно останавливается на золоте короны (`hue >= 40°`), зелёных листьях (`hue ∈ [65°..165°]`),
 *   розовом ободке/цветах (`hue >= 318° || hue < 8°`), белых лепестках и фиолетовом бархате!
 */
export function cleanHeadAccessoryForeheadShadow(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const yMinBand = Math.floor(0.135 * height);
  const yMaxBand = Math.ceil(0.30 * height);
  const xMinBand = Math.floor(0.27 * width);
  const xMaxBand = Math.ceil(0.73 * width);

  const isForeheadShadowBrown = (idx: number): boolean => {
    const p = idx * 4;
    if (pixels[p + 3] < 10) return false;
    const r = pixels[p];
    const g = pixels[p + 1];
    const b = pixels[p + 2];
    const [hue, sat] = rgbToHueSat(r, g, b);
    const [, , hslL] = rgbToHsl(r, g, b);

    // Защищаем белые лепестки, розовый/красный/фиолетовый, зелёные листья и яркое золото (`hue >= 40°`)
    if (sat < 0.16 && hslL > 0.64) return false;
    if (hue >= 60 && hue < 318) return false;
    if (hue >= 318 || hue < 8) return false;
    if (hue >= 40 && hslL >= 0.30) return false;

    // Коричнево-рыжая тень на лбу и веточки под венком (`hue ∈ [8°..39.5°]`, `hslL < 0.62`)
    return hue >= 8 && hue <= 39.5 && sat >= 0.16 && hslL < 0.62 && r > b + 10;
  };

  // Засеиваем строго нижнюю границу непрозрачной маски (пиксели, под которыми y+1 прозрачный)
  for (let y = yMinBand; y <= yMaxBand; y++) {
    const row = y * width;
    for (let x = xMinBand; x <= xMaxBand; x++) {
      const idx = row + x;
      if (pixels[idx * 4 + 3] < 10) continue;
      const belowTransparent = y >= height - 1 || pixels[(idx + width) * 4 + 3] < 10;
      if (!belowTransparent) continue;
      if (isForeheadShadowBrown(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  let removed = 0;
  while (head < tail) {
    const idx = queue[head++];
    pixels[idx * 4 + 3] = 0;
    removed++;

    const x = idx % width;
    const y = (idx - x) / width;

    // Двигаемся влево, вправо и вверх (никогда не пробивая нижнюю золотую кромку короны или зелёные листья)
    const neighbors = [idx - 1, idx + 1, idx - width, idx + width];
    for (let k = 0; k < 4; k++) {
      const nIdx = neighbors[k];
      if (nIdx < 0 || nIdx >= total || visited[nIdx] === 1) continue;
      const nx = nIdx % width;
      const ny = (nIdx - nx) / width;
      if (Math.abs(nx - x) > 1 || ny < yMinBand || ny > yMaxBand) continue;
      if (nx < xMinBand || nx > xMaxBand) continue;
      if (isForeheadShadowBrown(nIdx)) {
        visited[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  return removed;
}

/**
 * Чистый попиксельный конвейер вырезки 3D-аксессуара головы (`extractHeadAccessoryBuffer`),
 * 100% тестируемый на реальных `.webp` спрайтах:
 * - вырезает аксессуар в зоне головы без рыжей шерсти ушей;
 * - удаляет коричневую тень лба снизу вверх (`cleanHeadAccessoryForeheadShadow`);
 * - удаляет оторванный розовый ошмёток внутреннего уха (`pruneInnerEarScrapComponents`) и мелкие островки `< 45 px`.
 */
export function extractHeadAccessoryBuffer(
  dPixels: Uint8ClampedArray,
  bPixels: Uint8ClampedArray,
  width: number,
  height: number,
): void {
  const origPixels = new Uint8ClampedArray(dPixels);

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (rowOffset + x) * 4;
      const a = dPixels[idx + 3];
      if (a === 0) continue;

      const nx = x / width;
      if (!isInsideHeadAccessoryZone(nx, ny)) {
        dPixels[idx + 3] = 0;
        continue;
      }

      const {minDiff, anyBaseOpaque} = computeNeighborhoodBaseDiff(
        dPixels,
        bPixels,
        width,
        height,
        x,
        y,
        2,
      );
      if (!shouldKeepAccessoryPixel(a, minDiff, anyBaseOpaque, 76)) {
        dPixels[idx + 3] = 0;
      }
    }
  }

  fillInteriorMaskHoles(dPixels, origPixels, width, height);
  cleanHeadAccessoryForeheadShadow(dPixels, width, height);
  pruneInnerEarScrapComponents(dPixels, width, height);
  removeIsolatedArtifactPixels(dPixels, width, height);
  pruneSmallAccessoryIslands(dPixels, width, height, 45);
  pruneThinWhiskers(dPixels, width, height, 1);
  pruneSmallAccessoryIslands(dPixels, width, height, 45);
}

function buildHeadAccessoryKey(src: string, baseGingerSrc: string): string {
  return `head-v4|${src}|${baseGingerSrc}`;
}

export function getCachedHeadAccessory(
  src: string,
  baseGingerSrc: string,
): ExtractedAccessoryAsset | null {
  return headAccessoryCache.get(buildHeadAccessoryKey(src, baseGingerSrc)) ?? null;
}

/**
 * Вырезает 3D-аксессуар головы (ободок, венок, нимб, корона) из полного спрайта на рыжем котёнке,
 * возвращая выровненный 512×512 слой поверх любого окраса/одежды + плотное превью 192×192.
 */
export async function extractHeadAccessory(
  src: string,
  baseGingerSrc: string,
): Promise<ExtractedAccessoryAsset> {
  const key = buildHeadAccessoryKey(src, baseGingerSrc);
  const cached = headAccessoryCache.get(key);
  if (cached) return cached;

  const inFlight = headAccessoryInFlight.get(key);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return {layerUrl: src, previewUrl: src};
    }

    const [accImg, baseImg] = await Promise.all([
      loadImageCached(src),
      loadImageCached(baseGingerSrc),
    ]);

    const {canvas: accCanvas, ctx: accCtx} = createCanvas(CANVAS_SIZE);
    const {canvas: baseCanvas, ctx: baseCtx} = createCanvas(CANVAS_SIZE);

    try {
      accCtx.drawImage(accImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const accData = accCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const dPixels = accData.data;

      extractHeadAccessoryBuffer(dPixels, baseData.data, CANVAS_SIZE, CANVAS_SIZE);
      accCtx.putImageData(accData, 0, 0);

      const bounds = findOpaqueBounds(dPixels, CANVAS_SIZE, CANVAS_SIZE);
      const layerUrl = canvasToSafeDataUrl(accCanvas, dPixels, MIN_VALID_OPAQUE_PIXELS);
      const previewUrl = buildTightSquarePreview(accCanvas, bounds);

      const result: ExtractedAccessoryAsset = {layerUrl, previewUrl};
      headAccessoryCache.set(key, result);
      return result;
    } finally {
      releaseCanvas(accCanvas);
      releaseCanvas(baseCanvas);
    }
  })();

  headAccessoryInFlight.set(key, task);
  try {
    return await task;
  } finally {
    headAccessoryInFlight.delete(key);
  }
}

function buildEarAccessoryKey(
  src: string,
  baseGingerSrc: string,
  side: AccessoryEarringSide,
): string {
  return `ear-v4|${src}|${baseGingerSrc}|${side}`;
}

export function isWarmGingerEarFur(r: number, g: number, b: number): boolean {
  return r >= 90 && r <= 240 && r - g >= 22 && g - b >= 18 && b <= 136;
}

export function getCachedEarAccessory(
  src: string,
  baseGingerSrc: string,
  side: AccessoryEarringSide = 'both',
): ExtractedAccessoryAsset | null {
  return earAccessoryCache.get(buildEarAccessoryKey(src, baseGingerSrc, side)) ?? null;
}

/**
 * Чистый попиксельный конвейер вырезки 3D-серёжек (`extractEarAccessoryBuffer`).
 */
export function extractEarAccessoryBuffer(
  dPixels: Uint8ClampedArray,
  bPixels: Uint8ClampedArray,
  width: number,
  height: number,
  side: AccessoryEarringSide = 'both',
): void {
  const origPixels = new Uint8ClampedArray(dPixels);

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      const idx = (rowOffset + x) * 4;
      const a = dPixels[idx + 3];
      if (a === 0) continue;

      const nx = x / width;
      if (!isInsideEarAccessoryZone(nx, ny, side)) {
        dPixels[idx + 3] = 0;
        continue;
      }

      const r = dPixels[idx];
      const g = dPixels[idx + 1];
      const b = dPixels[idx + 2];
      if (isWarmGingerEarFur(r, g, b)) {
        dPixels[idx + 3] = 0;
        continue;
      }

      const {minDiff, anyBaseOpaque} = computeNeighborhoodBaseDiff(
        dPixels,
        bPixels,
        width,
        height,
        x,
        y,
        4,
      );
      if (!shouldKeepAccessoryPixel(a, minDiff, anyBaseOpaque, 68)) {
        dPixels[idx + 3] = 0;
      }
    }
  }

  fillInteriorMaskHoles(dPixels, origPixels, width, height);
  removeIsolatedArtifactPixels(dPixels, width, height);
  pruneSmallAccessoryIslands(dPixels, width, height, 30);
}

/**
 * Вырезает 3D-серёжки из полного спрайта на рыжем котёнке (поддерживает левое/правое/оба уха),
 * возвращая выровненный 512×512 слой + увеличенную карточку-превью 192×192 с парой серёжек.
 */
export async function extractEarAccessory(
  src: string,
  baseGingerSrc: string,
  side: AccessoryEarringSide = 'both',
): Promise<ExtractedAccessoryAsset> {
  const key = buildEarAccessoryKey(src, baseGingerSrc, side);
  const cached = earAccessoryCache.get(key);
  if (cached) return cached;

  const inFlight = earAccessoryInFlight.get(key);
  if (inFlight) return inFlight;

  const task = (async () => {
    if (typeof document === 'undefined') {
      return {layerUrl: src, previewUrl: src};
    }

    const [accImg, baseImg] = await Promise.all([
      loadImageCached(src),
      loadImageCached(baseGingerSrc),
    ]);

    const {canvas: accCanvas, ctx: accCtx} = createCanvas(CANVAS_SIZE);
    const {canvas: baseCanvas, ctx: baseCtx} = createCanvas(CANVAS_SIZE);

    try {
      accCtx.drawImage(accImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
      baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const accData = accCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      const dPixels = accData.data;

      extractEarAccessoryBuffer(dPixels, baseData.data, CANVAS_SIZE, CANVAS_SIZE, side);
      accCtx.putImageData(accData, 0, 0);

      // Для одиночной тонкой серьги (`left`/`right`) достаточно > 20 непрозрачных пикселей, но пустой холст (0 px) всегда отклоняется
      const layerUrl = canvasToSafeDataUrl(accCanvas, dPixels, side === 'both' ? MIN_VALID_OPAQUE_PIXELS : 20);
      const previewUrl = buildEarringsPairPreview(accCanvas, dPixels, side);

      const result: ExtractedAccessoryAsset = {layerUrl, previewUrl};
      earAccessoryCache.set(key, result);
      return result;
    } finally {
      releaseCanvas(accCanvas);
      releaseCanvas(baseCanvas);
    }
  })();

  earAccessoryInFlight.set(key, task);
  try {
    return await task;
  } finally {
    earAccessoryInFlight.delete(key);
  }
}

