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

import {getPreloadedImage} from './assetPreloader';

const CANVAS_SIZE = 512;
const EYELID_CANVAS_SIZE = 128;
const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;

export interface PixelEyelidTextures {
  blink: string;
  happy: string;
}

export interface ExtractGarmentOptions {
  coversLegs?: boolean;
  shortSleeves?: boolean;
  coversFeet?: boolean;
}

function normalizeGarmentOptions(
  options: boolean | ExtractGarmentOptions = {},
): Required<ExtractGarmentOptions> {
  if (typeof options === 'boolean') {
    return {coversLegs: options, shortSleeves: false, coversFeet: false};
  }
  return {
    coversLegs: Boolean(options.coversLegs),
    shortSleeves: Boolean(options.shortSleeves),
    coversFeet: Boolean(options.coversFeet),
  };
}

const garmentCache = new Map<string, string>();
const garmentInFlight = new Map<string, Promise<string>>();

const recolorCache = new Map<string, string>();
const recolorInFlight = new Map<string, Promise<string>>();

const eyelidCache = new Map<string, PixelEyelidTextures>();
const eyelidInFlight = new Map<string, Promise<PixelEyelidTextures>>();

const imageElementCache = new Map<string, Promise<HTMLImageElement>>();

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
 * дыры в розовом полосатом свитере и бордовом Thrasher!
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

  const {coversLegs, shortSleeves, coversFeet} = normalizeGarmentOptions(options);

  // 1. Голова и уши: всё выше ny < 0.415 всегда стирается (подбородок перекроет слой z-18)
  if (ny < 0.415) {
    return true;
  }

  // 1.5. Открытая шея под подбородком (футболки, платье «Выпускница»):
  // стираем открытую рыжую шерсть шеи строго по совпадению с эталоном `baseGinger` и рыжим соотношением каналов
  // (никогда не задевает жёлтые, розовые, белые, чёрные или бордовые воротники).
  if (ny >= 0.415 && ny <= 0.495 && Math.abs(nx - 0.5) < 0.11) {
    if (
      baseA > 20 &&
      rgbDiff(r, g, b, baseR, baseG, baseB) < 62 &&
      r > 105 &&
      r - g > 18 &&
      g - b > 10 &&
      r - g > (g - b) * 0.6
    ) {
      return true;
    }
  }

  // 2. Нижние ноги, юбка и тапочки (`coversLegs` + `coversFeet`)
  if (!coversLegs) {
    // Абсолютный нижний предел для обычной одежды (свитеры, худи, косуха, фланель, футболки)
    if (ny > 0.778) {
      return true;
    }
    // Пограничная зона низа резинки (0.720..0.778): НЕ режем по прямой линии —
    // стираем пиксель ТОЛЬКО если он совпадает с рыжей шерстью ног эталона `baseGinger`
    // (или затенённой рыжей шерстью бедра r > g + 22 && g > b + 18, что никогда не бывает
    // на розовой резинке свитера, бордовом Thrasher или чёрной косухе).
    if (ny >= 0.72 && ny <= 0.778) {
      const isBaseGingerMatch = baseA > 20 && rgbDiff(r, g, b, baseR, baseG, baseB) < 42;
      const isShadedGingerThigh = r > 115 && r > g + 22 && g > b + 18;
      if (isBaseGingerMatch || isShadedGingerThigh) {
        return true;
      }
    }
  } else if (coversFeet) {
    // Полный сет с тапочками (`cat-yellow-vans-set.png`): НЕ стираем ступни (ny > 0.872),
    // пушистые жёлтые тапки-уточки остаются целыми до ny = 1.0!
    // Между штанин стираем только точное совпадение с рыжей шерстью хвоста эталона `baseGinger`.
    if (ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055) {
      if (baseA > 20 && rgbDiff(r, g, b, baseR, baseG, baseB) < 46) {
        return true;
      }
    }
  } else {
    // Штаны/юбки без тапочек (`cat-y2k-street.png`, `cat-striped-outfit.png`, `cat-xmas-pajama.png`, `cat-graduation.png`)
    if (ny > 0.872) {
      return true;
    }
    // Нижний край юбки/штанов (`0.770 <= ny <= 0.872`): стираем пиксель, если он совпадает с рыжей
    // шерстью ног эталона `baseGinger` (включая мягкую тень от юбки) — открытые лодыжки под юбкой
    // «Выпускницы» идеально меняют окрас на чёрный/белый/серый/сиамский!
    if (ny >= 0.77 && ny <= 0.872 && baseA > 20) {
      const diff = rgbDiff(r, g, b, baseR, baseG, baseB);
      const isDirectGingerLeg = diff < 46;
      const isShadowedGingerLeg =
        diff < 78 && r > 120 && r - g > 24 && g - b > 14 && r - g > (g - b) * 0.65;
      if (isDirectGingerLeg || isShadowedGingerLeg) {
        return true;
      }
    }
    // Хвостик между штанинами джинсов: стираем рыжую шерсть хвоста (совпадение с baseGinger или тёплый рыжий тон)
    if (ny >= 0.78 && ny <= 0.872 && Math.abs(nx - 0.5) < 0.055) {
      const isBaseMatch = baseA > 20 && rgbDiff(r, g, b, baseR, baseG, baseB) < 55;
      const isWarmGingerTail = r > 100 && r > g + 18 && g > b + 14;
      if (isBaseMatch || isWarmGingerTail) {
        return true;
      }
    }
  }

  // 2.5. Короткие рукава (`shortSleeves: true`): расширяем очистку рыжей шерсти на руках вверх
  // (`0.560 <= ny <= 0.785`), сверяясь строго с эталоном `baseGinger`, а в узкой полосе тени
  // прямо под краем короткого рукава (`0.595..0.645`) подчищаем затенённый рыжий мех без вреда для жёлтых/розовых рукавов.
  if (shortSleeves && ny >= 0.56 && ny <= 0.785 && (nx <= 0.355 || nx >= 0.645)) {
    if (baseA > 20) {
      const diff = rgbDiff(r, g, b, baseR, baseG, baseB);
      if (diff < 52) {
        return true;
      }
      if (
        ny >= 0.595 &&
        ny <= 0.645 &&
        diff < 88 &&
        r > 115 &&
        r - g > 26 &&
        g - b > 14 &&
        r - g > (g - b) * 0.65
      ) {
        return true;
      }
    }
  }

  // 3. Кисти передних лап: строго внутри двух боковых зон кистей под манжетами (`ny >= 0.635..0.785`).
  // В `cat-y2k-street.png` кисти чуть смещены наружу (где `baseA === 0`) и имеют рыже-кремовый блик на пальчиках.
  if (ny >= 0.635 && ny <= 0.785 && (nx <= 0.355 || nx >= 0.645)) {
    if (baseA > 20 && rgbDiff(r, g, b, baseR, baseG, baseB) < 55) {
      return true;
    }
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const isWarmGingerPaw = r > 105 && r > g + 14 && g > b + 12;
    const isCreamPawTip =
      ny >= 0.648 && luma > 138 && r >= g - 4 && g >= b - 4 && r - g < 44 && r - b >= 6;
    const isWhitishPawSpot =
      ny >= 0.65 && luma > 165 && Math.max(r, g, b) - Math.min(r, g, b) < 42 && Math.abs(r - g) < 32;
    const isTranslucentPawEdge = ny >= 0.655 && a < 215;
    if (isWarmGingerPaw || isCreamPawTip || isWhitishPawSpot || isTranslucentPawEdge) {
      return true;
    }
  }

  // 4. Узкая зона подмышек (между туловищем и рукавом): убираем светлый/полупрозрачный мусор
  // там, где на базовом котёнке пустой воздух (baseA < 30), не задевая тёмную/цветную ткань одежды
  if (
    ny >= 0.54 &&
    ny <= 0.67 &&
    ((nx >= 0.3 && nx <= 0.355) || (nx >= 0.645 && nx <= 0.7))
  ) {
    if (baseA < 30) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const isTranslucentHalo = a < 210;
      const isBrightWhiteArtifact = luma > 180 && Math.max(r, g, b) - Math.min(r, g, b) < 42;
      const isWarmGingerFringe = r > 165 && g > 105 && b < 105 && r - b > 65;
      if (isTranslucentHalo || isBrightWhiteArtifact || isWarmGingerFringe) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Пост-проход очистки одиночных битых пикселей и 1px белёсого шума на границе манжет:
 * - если у непрозрачного пикселя 6 и более из 8 соседей прозрачные — стираем его;
 * - на границе манжет/кистей лап убираем 1px-выступающие белёсые шумовые пиксели (4+ прозрачных соседа).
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
    const inCuffZoneY = ny >= 0.64 && ny <= 0.795;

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

      // 1px белёсые шумовые пиксели на самой границе манжет
      if (inCuffZoneY && transparentNeighbors >= 4) {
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

export const EYELID_REGIONS: ReadonlyArray<{cx: number; cy: number; rx: number; ry: number}> = [
  {cx: 53, cy: 40, rx: 10, ry: 8.5},
  {cx: 75, cy: 40, rx: 10, ry: 8.5},
];

/**
 * Чистый попиксельный генератор буфера 128×128 для одного состояния век (`blink` | `happy`):
 * - Клонирует реальные пиксели шерсти лба и щёк прямо с базового спрайта котёнка,
 *   чтобы открытые глаза и их чёрная обводка исчезли полностью и бесшовно на любом окрасе.
 * - Поверх рисует строгие 1×1 пиксельные реснички (`#281818` + 1px мягкая тень).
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

    // 1. Заливаем расширенную область глаза реальными пикселями лба и щёк этого же котёнка
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 1.0) continue;

        // Граница мягкого 1px пера на самом краю эллипса
        const feather = dist > 0.87 ? Math.max(0, (1.0 - dist) / 0.13) : 1.0;

        // Сэмплируем СТРОГО выше глаза (лоб: y <= cy - ry - 1.5) и СТРОГО ниже глаза
        // (щека: y >= cy + ry + 1.5), чтобы ни один пиксель открытой радужки не попал на веко!
        const t = Math.max(0, Math.min(1, (py - (cy - ry)) / (2 * ry)));
        const foreheadY = Math.max(12 * scale, cy - ry - 1.5 * scale - (1 - t) * 3.5 * scale);
        const cheekY = Math.min(size - 1, cy + ry + 1.5 * scale + t * 2.5 * scale);

        const topPx = getSrcPixel(px, foreheadY);
        const botPx = getSrcPixel(px, cheekY);

        let r: number;
        let g: number;
        let b: number;
        if (topPx[3] > 180 && botPx[3] > 180) {
          // Плавный вертикальный градиент от лба к щеке с сохранением 3D-светотени
          const wBot = t * 0.58;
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

        const outIdx = (py * size + px) * 4;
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

function loadImageCached(src: string): Promise<HTMLImageElement> {
  const preloaded = getPreloadedImage(src);
  if (preloaded) {
    return Promise.resolve(preloaded);
  }

  const existing = imageElementCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageElementCache.delete(src);
      reject(new Error(`Failed to load image: ${src}`));
    };
    img.src = src;
  });

  imageElementCache.set(src, promise);
  return promise;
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
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.imageSmoothingEnabled = false;
  return {canvas, ctx};
}

/**
 * Быстро сериализует HTMLCanvasElement в blob:-URL вне главного потока (намного
 * быстрее и экономнее по RAM, чем base64 dataURL на iOS Safari / Retina @3x).
 * При отсутствии toBlob или URL.createObjectURL безопасно откатывается на toDataURL.
 */
function canvasToBlobUrl(canvas: HTMLCanvasElement): Promise<string> {
  if (typeof canvas.toBlob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return Promise.resolve(canvas.toDataURL('image/png'));
  }
  return new Promise<string>((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(canvas.toDataURL('image/png'));
          }
        },
        'image/png',
      );
    } catch {
      resolve(canvas.toDataURL('image/png'));
    }
  });
}

export function buildGarmentCacheKey(
  dressedSrc: string,
  baseGingerSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): string {
  const {coversLegs, shortSleeves, coversFeet} = normalizeGarmentOptions(options);
  return `v5|${dressedSrc}|${baseGingerSrc}|${coversLegs ? '1' : '0'}|${shortSleeves ? '1' : '0'}|${coversFeet ? '1' : '0'}`;
}

export function getCachedFittedGarment(
  dressedSrc: string,
  baseGingerSrc: string,
  options: boolean | ExtractGarmentOptions = {},
): string | null {
  return garmentCache.get(buildGarmentCacheKey(dressedSrc, baseGingerSrc, options)) ?? null;
}

/**
 * Асинхронно вырезает чистый слой одежды из полной 3D-модели `cat-*.png`
 * на скрытых `<canvas>` 512×512, чистит одиночные артефакты и кэширует результат в `dataURL`.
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

    const {canvas: dressedCanvas, ctx: dressedCtx} = createCanvas(CANVAS_SIZE);
    const {ctx: baseCtx} = createCanvas(CANVAS_SIZE);

    dressedCtx.drawImage(dressedImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const dressedData = dressedCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const dPixels = dressedData.data;
    const bPixels = baseData.data;

    for (let y = 0; y < CANVAS_SIZE; y++) {
      const ny = y / CANVAS_SIZE;
      const rowOffset = y * CANVAS_SIZE;
      for (let x = 0; x < CANVAS_SIZE; x++) {
        const idx = (rowOffset + x) * 4;
        const a = dPixels[idx + 3];
        if (a === 0) continue;

        const nx = x / CANVAS_SIZE;
        if (
          shouldEraseGarmentPixel(
            nx,
            ny,
            dPixels[idx],
            dPixels[idx + 1],
            dPixels[idx + 2],
            a,
            bPixels[idx],
            bPixels[idx + 1],
            bPixels[idx + 2],
            bPixels[idx + 3],
            normalized,
          )
        ) {
          dPixels[idx + 3] = 0;
        }
      }
    }

    // Пост-проход удаления одиночных битых пикселей (6+ прозрачных соседей из 8)
    removeIsolatedArtifactPixels(dPixels, CANVAS_SIZE, CANVAS_SIZE);

    dressedCtx.putImageData(dressedData, 0, 0);
    const objectUrl = await canvasToBlobUrl(dressedCanvas);
    garmentCache.set(key, objectUrl);
    return objectUrl;
  })();

  garmentInFlight.set(key, task);
  try {
    return await task;
  } finally {
    garmentInFlight.delete(key);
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
    const objectUrl = await canvasToBlobUrl(canvas);
    recolorCache.set(key, objectUrl);
    return objectUrl;
  })();

  recolorInFlight.set(key, task);
  try {
    return await task;
  } finally {
    recolorInFlight.delete(key);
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
    const {ctx: srcCtx} = createCanvas(EYELID_CANVAS_SIZE);
    srcCtx.drawImage(baseImg, 0, 0, EYELID_CANVAS_SIZE, EYELID_CANVAS_SIZE);
    const srcRgba = srcCtx.getImageData(0, 0, EYELID_CANVAS_SIZE, EYELID_CANVAS_SIZE).data;

    const renderMode = async (mode: 'blink' | 'happy'): Promise<string> => {
      const {canvas, ctx} = createCanvas(EYELID_CANVAS_SIZE);
      const buf = buildPixelEyelidBuffer(srcRgba, EYELID_CANVAS_SIZE, mode);
      const outImg = ctx.createImageData(EYELID_CANVAS_SIZE, EYELID_CANVAS_SIZE);
      outImg.data.set(buf);
      ctx.putImageData(outImg, 0, 0);
      return canvasToBlobUrl(canvas);
    };

    const [blinkUrl, happyUrl] = await Promise.all([renderMode('blink'), renderMode('happy')]);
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
const headAccessoryCache = new Map<string, ExtractedAccessoryAsset>();
const headAccessoryInFlight = new Map<string, Promise<ExtractedAccessoryAsset>>();
const earAccessoryCache = new Map<string, ExtractedAccessoryAsset>();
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

async function buildTightSquarePreview(
  srcCanvas: HTMLCanvasElement,
  bounds: {minX: number; minY: number; maxX: number; maxY: number} | null,
): Promise<string> {
  if (!bounds) {
    return canvasToBlobUrl(srcCanvas);
  }
  const {canvas, ctx} = createCanvas(ACCESSORY_PREVIEW_SIZE);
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
  return canvasToBlobUrl(canvas);
}

async function buildEarringsPairPreview(
  srcCanvas: HTMLCanvasElement,
  pixels: Uint8ClampedArray,
  side: AccessoryEarringSide,
): Promise<string> {
  const midX = Math.floor(CANVAS_SIZE / 2);
  const leftBounds = side !== 'right' ? findOpaqueBounds(pixels, CANVAS_SIZE, CANVAS_SIZE, 0, midX - 1) : null;
  const rightBounds = side !== 'left' ? findOpaqueBounds(pixels, CANVAS_SIZE, CANVAS_SIZE, midX, CANVAS_SIZE - 1) : null;

  if (leftBounds && rightBounds) {
    const {canvas, ctx} = createCanvas(ACCESSORY_PREVIEW_SIZE);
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
    return canvasToBlobUrl(canvas);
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

function buildHeadAccessoryKey(src: string, baseGingerSrc: string): string {
  return `head-v2|${src}|${baseGingerSrc}`;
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
    const {ctx: baseCtx} = createCanvas(CANVAS_SIZE);

    accCtx.drawImage(accImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const accData = accCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const dPixels = accData.data;
    const origPixels = new Uint8ClampedArray(dPixels);
    const bPixels = baseData.data;

    for (let y = 0; y < CANVAS_SIZE; y++) {
      const ny = y / CANVAS_SIZE;
      const rowOffset = y * CANVAS_SIZE;
      for (let x = 0; x < CANVAS_SIZE; x++) {
        const idx = (rowOffset + x) * 4;
        const a = dPixels[idx + 3];
        if (a === 0) continue;

        const nx = x / CANVAS_SIZE;
        if (!isInsideHeadAccessoryZone(nx, ny)) {
          dPixels[idx + 3] = 0;
          continue;
        }

        const {minDiff, anyBaseOpaque} = computeNeighborhoodBaseDiff(
          dPixels,
          bPixels,
          CANVAS_SIZE,
          CANVAS_SIZE,
          x,
          y,
          2,
        );
        if (!shouldKeepAccessoryPixel(a, minDiff, anyBaseOpaque, 76)) {
          dPixels[idx + 3] = 0;
        }
      }
    }

    fillInteriorMaskHoles(dPixels, origPixels, CANVAS_SIZE, CANVAS_SIZE);
    removeIsolatedArtifactPixels(dPixels, CANVAS_SIZE, CANVAS_SIZE);
    accCtx.putImageData(accData, 0, 0);

    const bounds = findOpaqueBounds(dPixels, CANVAS_SIZE, CANVAS_SIZE);
    const [layerUrl, previewUrl] = await Promise.all([
      canvasToBlobUrl(accCanvas),
      buildTightSquarePreview(accCanvas, bounds),
    ]);

    const result: ExtractedAccessoryAsset = {layerUrl, previewUrl};
    headAccessoryCache.set(key, result);
    return result;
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
  return `ear-v3|${src}|${baseGingerSrc}|${side}`;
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
    const {ctx: baseCtx} = createCanvas(CANVAS_SIZE);

    accCtx.drawImage(accImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    baseCtx.drawImage(baseImg, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const accData = accCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const baseData = baseCtx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    const dPixels = accData.data;
    const origPixels = new Uint8ClampedArray(dPixels);
    const bPixels = baseData.data;

    for (let y = 0; y < CANVAS_SIZE; y++) {
      const ny = y / CANVAS_SIZE;
      const rowOffset = y * CANVAS_SIZE;
      for (let x = 0; x < CANVAS_SIZE; x++) {
        const idx = (rowOffset + x) * 4;
        const a = dPixels[idx + 3];
        if (a === 0) continue;

        const nx = x / CANVAS_SIZE;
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
          CANVAS_SIZE,
          CANVAS_SIZE,
          x,
          y,
          4,
        );
        if (!shouldKeepAccessoryPixel(a, minDiff, anyBaseOpaque, 68)) {
          dPixels[idx + 3] = 0;
        }
      }
    }

    fillInteriorMaskHoles(dPixels, origPixels, CANVAS_SIZE, CANVAS_SIZE);
    removeIsolatedArtifactPixels(dPixels, CANVAS_SIZE, CANVAS_SIZE);
    accCtx.putImageData(accData, 0, 0);

    const [layerUrl, previewUrl] = await Promise.all([
      canvasToBlobUrl(accCanvas),
      buildEarringsPairPreview(accCanvas, dPixels, side),
    ]);

    const result: ExtractedAccessoryAsset = {layerUrl, previewUrl};
    earAccessoryCache.set(key, result);
    return result;
  })();

  earAccessoryInFlight.set(key, task);
  try {
    return await task;
  } finally {
    earAccessoryInFlight.delete(key);
  }
}

