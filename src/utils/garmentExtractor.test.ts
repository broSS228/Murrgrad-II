import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLINK_EYELASH_OFFSETS,
  buildGarmentCacheKey,
  buildPixelEyelidBuffer,
  EYELID_REGIONS,
  fillInteriorMaskHoles,
  HAPPY_EYELASH_OFFSETS,
  hexToRgb,
  isInsideEarAccessoryZone,
  isInsideHeadAccessoryZone,
  isWarmGingerEarFur,
  removeIsolatedArtifactPixels,
  rgbDiff,
  shouldEraseGarmentPixel,
  shouldKeepAccessoryPixel,
  shouldSkipFurRecolorPixel,
  tintFurPixel,
} from './garmentExtractor';

test('rgbDiff and hexToRgb parse valid/invalid values accurately', () => {
  assert.equal(rgbDiff(10, 20, 30, 10, 20, 30), 0);
  assert.equal(rgbDiff(0, 0, 0, 3, 4, 0), 5);

  assert.deepEqual(hexToRgb('#C084FC'), [192, 132, 252]);
  assert.deepEqual(hexToRgb(' #ff00aa '), [255, 0, 170]);
  assert.equal(hexToRgb('#fff'), null);
  assert.equal(hexToRgb('invalid'), null);
});

test('shouldEraseGarmentPixel uses strict mask with zero holes in pink sweater and burgundy Thrasher', () => {
  // 1. Everything above ny < 0.415 is always erased
  assert.equal(
    shouldEraseGarmentPixel(0.5, 0.3, 20, 20, 20, 255, 220, 150, 90, 255, false),
    true,
  );
  assert.equal(
    shouldEraseGarmentPixel(0.5, 0.41, 140, 40, 50, 255, 220, 150, 90, 255, true),
    true,
  );
  // Collar fabric at ny = 0.43 stays intact (chin overlay z-18 covers neck cleanly)
  assert.equal(
    shouldEraseGarmentPixel(0.4, 0.43, 142, 48, 52, 255, 220, 150, 90, 255, false),
    false,
  );

  // 2. Warm burgundy Thrasher and warm pink/coral sweater stripes on torso MUST NEVER be erased!
  assert.equal(
    shouldEraseGarmentPixel(0.5, 0.56, 155, 58, 52, 255, 225, 155, 95, 255, false),
    false,
  );
  assert.equal(
    shouldEraseGarmentPixel(0.48, 0.62, 225, 150, 145, 255, 225, 155, 95, 255, false),
    false,
  );

  // 3. Lower legs: for tops (!coversLegs), 0.720..0.778 preserves hem fabric (diff >= 42) and erases ginger fur (diff < 42); > 0.778 always erased
  // Pink sweater ribbed hem at ny = 0.76 -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.45, 0.76, 215, 130, 145, 255, 220, 150, 90, 255, false),
    false,
  );
  // Ginger leg fur at ny = 0.76 (diff < 42) -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.45, 0.76, 218, 152, 96, 255, 220, 150, 90, 255, false),
    true,
  );
  // Below absolute bottom limit ny > 0.778 for tops -> ALWAYS ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.45, 0.79, 70, 95, 130, 255, 220, 150, 90, 255, false),
    true,
  );
  // coversLegs jeans kept down to 0.872 and erased below
  assert.equal(
    shouldEraseGarmentPixel(0.45, 0.79, 70, 95, 130, 255, 220, 150, 90, 255, true),
    false,
  );
  assert.equal(
    shouldEraseGarmentPixel(0.45, 0.88, 70, 95, 130, 255, 220, 150, 90, 255, true),
    true,
  );

  // 4. Front paws strictly inside paw boxes (ny ∈ [0.635, 0.785], nx <= 0.355 || nx >= 0.645)
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.72, 226, 158, 100, 255, 225, 158, 100, 255, false),
    true,
  );
  // Outer cream/beige paw tip on cat-y2k-street.png (even where baseGinger has baseA === 0!) -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.28, 0.69, 228, 206, 178, 255, 0, 0, 0, 0, true),
    true,
  );
  // Warm ginger paw fur on cat-y2k-street.png where baseGinger differs in lighting -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.29, 0.66, 202, 140, 88, 255, 0, 0, 0, 0, true),
    true,
  );
  // Dark charcoal hoodie cuff in paw box -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.29, 0.64, 58, 52, 66, 255, 0, 0, 0, 0, true),
    false,
  );
  // Pink sweater cuff in the same paw box has rosy pink (r - g > 48, b > g) -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.65, 215, 140, 155, 255, 225, 158, 100, 255, false),
    false,
  );
  // Burgundy Thrasher cuff in paw box -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.65, 135, 38, 46, 255, 225, 158, 100, 255, false),
    false,
  );

  // 5. Armpit stray white dot where baseGinger is transparent (baseA < 30) -> erased, dark sleeve -> kept
  assert.equal(
    shouldEraseGarmentPixel(0.33, 0.6, 235, 235, 230, 255, 0, 0, 0, 0, false),
    true,
  );
  assert.equal(
    shouldEraseGarmentPixel(0.33, 0.6, 32, 30, 36, 255, 0, 0, 0, 0, false),
    false,
  );
});

test('shouldEraseGarmentPixel handles shortSleeves, skirt ankles (coversLegs), and duck slippers (coversFeet) with distinct cache keys', () => {
  // 1. coversLegs + coversFeet (yellow_vans_set): fluffy yellow duck slippers at ny=0.94 MUST be kept down to ny=1.0
  assert.equal(
    shouldEraseGarmentPixel(0.42, 0.94, 245, 210, 62, 255, 220, 150, 90, 255, {
      coversLegs: true,
      shortSleeves: true,
      coversFeet: true,
    }),
    false,
  );

  // 2. coversLegs + !coversFeet (graduation_dress):
  // - below ny > 0.872 always erased (feet)
  assert.equal(
    shouldEraseGarmentPixel(0.42, 0.9, 220, 150, 90, 255, 220, 150, 90, 255, {
      coversLegs: true,
      shortSleeves: true,
      coversFeet: false,
    }),
    true,
  );
  // - in skirt lower zone 0.770..0.872: exposed ginger ankle matching baseGinger (rgbDiff < 46) -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.42, 0.82, 215, 148, 92, 255, 220, 150, 90, 255, {
      coversLegs: true,
      shortSleeves: true,
      coversFeet: false,
    }),
    true,
  );
  // - in skirt lower zone 0.770..0.872: dark brown/navy skirt or white apron fabric (rgbDiff >= 46) -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.45, 0.8, 52, 36, 32, 255, 220, 150, 90, 255, {
      coversLegs: true,
      shortSleeves: true,
      coversFeet: false,
    }),
    false,
  );

  // 3. shortSleeves: upper-arm bare ginger fur at ny=0.59 (rgbDiff < 52) -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.32, 0.59, 218, 150, 94, 255, 220, 150, 90, 255, {
      coversLegs: false,
      shortSleeves: true,
      coversFeet: false,
    }),
    true,
  );
  // - Yellow Vans short sleeve at ny=0.59 (rgbDiff >= 52 from ginger fur) -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.32, 0.59, 248, 218, 56, 255, 220, 150, 90, 255, {
      coversLegs: true,
      shortSleeves: true,
      coversFeet: true,
    }),
    false,
  );
  // - Long sleeve at ny=0.59 (shortSleeves: false) does NOT trigger short-sleeve erase
  assert.equal(
    shouldEraseGarmentPixel(0.32, 0.59, 218, 150, 94, 255, 220, 150, 90, 255, {
      coversLegs: false,
      shortSleeves: false,
      coversFeet: false,
    }),
    false,
  );

  // 4. Cache keys distinguish all 3 flags
  const k1 = buildGarmentCacheKey('a.png', 'b.png', {coversLegs: true, shortSleeves: false, coversFeet: false});
  const k2 = buildGarmentCacheKey('a.png', 'b.png', {coversLegs: true, shortSleeves: true, coversFeet: false});
  const k3 = buildGarmentCacheKey('a.png', 'b.png', {coversLegs: true, shortSleeves: true, coversFeet: true});
  assert.notEqual(k1, k2);
  assert.notEqual(k2, k3);
  assert.notEqual(k1, k3);
});

test('removeIsolatedArtifactPixels deletes specks with >= 6 transparent neighbors and 1px whitish cuff-edge noise while keeping solid regions', () => {
  const w = 10;
  const h = 10;
  const buf = new Uint8ClampedArray(w * h * 4);

  // Isolated 1px speck at (1, 1) -> 8 transparent neighbors -> erased
  const speckIdx = (1 * w + 1) * 4;
  buf[speckIdx] = 255;
  buf[speckIdx + 3] = 255;

  // Solid 2x2 dark cuff block at x=2..3, y=7..8 (ny=0.7..0.8, nx=0.2..0.3) -> kept!
  for (let y = 7; y <= 8; y++) {
    for (let x = 2; x <= 3; x++) {
      const idx = (y * w + x) * 4;
      buf[idx] = 45;
      buf[idx + 1] = 44;
      buf[idx + 2] = 48;
      buf[idx + 3] = 255;
    }
  }
  // 1px whitish fringe pixel sticking out at (1, 7) with 5+ transparent neighbors -> erased!
  const fringeIdx = (7 * w + 1) * 4;
  buf[fringeIdx] = 220;
  buf[fringeIdx + 1] = 216;
  buf[fringeIdx + 2] = 210;
  buf[fringeIdx + 3] = 255;

  removeIsolatedArtifactPixels(buf, w, h);
  assert.equal(buf[speckIdx + 3], 0);
  assert.equal(buf[fringeIdx + 3], 0);
  assert.equal(buf[(7 * w + 2) * 4 + 3], 255);
  assert.equal(buf[(8 * w + 3) * 4 + 3], 255);
});

test('buildPixelEyelidBuffer clones real coat fur over both eyes without leaking open-eye pixels and draws crisp PS1 lashes', () => {
  const size = 128;
  const src = new Uint8ClampedArray(size * size * 4);
  // Fill entire 128x128 dummy coat with warm grey fur (180, 172, 168)
  for (let i = 0; i < size * size; i++) {
    src[i * 4] = 180;
    src[i * 4 + 1] = 172;
    src[i * 4 + 2] = 168;
    src[i * 4 + 3] = 255;
  }
  // Paint bright neon purple open eyes strictly inside (cx=53, cy=40) & (cx=75, cy=40)
  for (let y = 34; y <= 46; y++) {
    for (let x = 46; x <= 60; x++) {
      const idx = (y * size + x) * 4;
      src[idx] = 150;
      src[idx + 1] = 20;
      src[idx + 2] = 255;
    }
  }

  const happyBuf = buildPixelEyelidBuffer(src, size, 'happy');
  const blinkBuf = buildPixelEyelidBuffer(src, size, 'blink');

  // Outside eye regions must stay transparent
  assert.equal(happyBuf[(10 * size + 10) * 4 + 3], 0);
  assert.equal(blinkBuf[(10 * size + 10) * 4 + 3], 0);

  // Lower eyelid probe (y=45, x=53): MUST be pure fur (180,172,168), ZERO purple eye leakage!
  const lowerLidIdx = (45 * size + 53) * 4;
  assert.equal(happyBuf[lowerLidIdx + 3], 255);
  assert.equal(happyBuf[lowerLidIdx], 180);
  assert.equal(happyBuf[lowerLidIdx + 1], 172);
  assert.equal(happyBuf[lowerLidIdx + 2], 168);

  // Happy lash center pixel (cx=53, cy=40 + dy=-2 => y=38) must be crisp dark #281818 (40,24,24)
  assert.equal(HAPPY_EYELASH_OFFSETS.length, 11);
  assert.equal(BLINK_EYELASH_OFFSETS.length, 11);
  assert.equal(EYELID_REGIONS.length, 2);

  const happyLashIdx = (38 * size + 53) * 4;
  assert.equal(happyBuf[happyLashIdx], 40);
  assert.equal(happyBuf[happyLashIdx + 1], 24);
  assert.equal(happyBuf[happyLashIdx + 2], 24);

  // Blink lash center pixel (cx=75, cy=40 + dy=+2 => y=42) must be crisp dark #281818
  const blinkLashIdx = (42 * size + 75) * 4;
  assert.equal(blinkBuf[blinkLashIdx], 40);
  assert.equal(blinkBuf[blinkLashIdx + 1], 24);
  assert.equal(blinkBuf[blinkLashIdx + 2], 24);
});

test('shouldSkipFurRecolorPixel protects eyes, pink nose, and pink inner ears while tinting white fur', () => {
  assert.equal(shouldSkipFurRecolorPixel(0.5, 0.58, 238, 234, 228, 255), false);
  assert.equal(shouldSkipFurRecolorPixel(0.35, 0.36, 224, 218, 212, 255), false);
  assert.equal(shouldSkipFurRecolorPixel(0.415, 0.272, 224, 218, 212, 255), false);

  assert.equal(shouldSkipFurRecolorPixel(0.415, 0.315, 255, 255, 255, 255), true);
  assert.equal(shouldSkipFurRecolorPixel(0.585, 0.315, 130, 82, 210, 255), true);
  assert.equal(shouldSkipFurRecolorPixel(0.585, 0.315, 32, 28, 36, 255), true);
  assert.equal(shouldSkipFurRecolorPixel(0.5, 0.37, 235, 160, 175, 255), true);
  assert.equal(shouldSkipFurRecolorPixel(0.35, 0.17, 232, 175, 185, 255), true);
  assert.equal(shouldSkipFurRecolorPixel(0.5, 0.58, 238, 234, 228, 0), true);
});

test('tintFurPixel applies 65% multiply blend accurately', () => {
  assert.deepEqual(tintFurPixel(255, 255, 255, 192, 132, 252, 0.65), [214, 175, 253]);
});

test('head & ear accessory extraction masks strictly isolate headpieces and earrings without body/face fur leaks', () => {
  // Head accessory zone: top of head & crown above eyes (ny <= 0.25) is inside; eyes/torso are outside
  assert.equal(isInsideHeadAccessoryZone(0.5, 0.08), true);
  assert.equal(isInsideHeadAccessoryZone(0.35, 0.22), true);
  assert.equal(isInsideHeadAccessoryZone(0.5, 0.34), false);
  assert.equal(isInsideHeadAccessoryZone(0.5, 0.6), false);

  // Ear accessory zone: left/right outer ear rims inside (nx 0.14..0.38 or 0.62..0.86, ny 0.14..0.41)
  assert.equal(isInsideEarAccessoryZone(0.24, 0.26, 'both'), true);
  assert.equal(isInsideEarAccessoryZone(0.76, 0.26, 'both'), true);
  assert.equal(isInsideEarAccessoryZone(0.24, 0.26, 'left'), true);
  assert.equal(isInsideEarAccessoryZone(0.76, 0.26, 'left'), false);
  assert.equal(isInsideEarAccessoryZone(0.76, 0.26, 'right'), true);
  assert.equal(isInsideEarAccessoryZone(0.24, 0.26, 'right'), false);
  // Center face & torso are never in ear zone
  assert.equal(isInsideEarAccessoryZone(0.5, 0.26, 'both'), false);
  assert.equal(isInsideEarAccessoryZone(0.24, 0.65, 'both'), false);

  // Pixel filter: keeps opaque pixels with clear diff or overhanging transparent base; erases matching fur
  assert.equal(shouldKeepAccessoryPixel(255, 0, false, 48), true);
  assert.equal(shouldKeepAccessoryPixel(255, 85, true, 48), true);
  assert.equal(shouldKeepAccessoryPixel(255, 14, true, 48), false);
  assert.equal(shouldKeepAccessoryPixel(10, 99, false, 48), false);

  // Ginger ear-rim fur rejected while metallic silver, crimson hearts, and violet stars are preserved
  assert.equal(isWarmGingerEarFur(205, 136, 78), true);
  assert.equal(isWarmGingerEarFur(135, 84, 52), true);
  assert.equal(isWarmGingerEarFur(212, 214, 222), false); // silver cross/star
  assert.equal(isWarmGingerEarFur(220, 38, 92), false); // crimson heart
  assert.equal(isWarmGingerEarFur(168, 96, 232), false); // violet star crystal
});

test('fillInteriorMaskHoles fills enclosed pale holes inside accessories while preserving exterior transparency', () => {
  const w = 7;
  const h = 7;
  const pixels = new Uint8ClampedArray(w * h * 4);
  const source = new Uint8ClampedArray(w * h * 4);

  // Build an opaque 5x5 ring from (1,1)..(5,5) with a 3x3 enclosed hole at (2,2)..(4,4)
  for (let y = 1; y <= 5; y++) {
    for (let x = 1; x <= 5; x++) {
      const idx = (y * w + x) * 4;
      source[idx] = 248;
      source[idx + 1] = 240;
      source[idx + 2] = 245;
      source[idx + 3] = 255;

      const isBorder = x === 1 || x === 5 || y === 1 || y === 5;
      if (isBorder) {
        pixels[idx] = 210;
        pixels[idx + 1] = 40;
        pixels[idx + 2] = 90;
        pixels[idx + 3] = 255;
      }
    }
  }

  fillInteriorMaskHoles(pixels, source, w, h, 24);

  // Center enclosed hole (3,3) MUST be filled from sourcePixels!
  const centerIdx = (3 * w + 3) * 4;
  assert.equal(pixels[centerIdx + 3], 255);
  assert.equal(pixels[centerIdx], 248);
  assert.equal(pixels[centerIdx + 1], 240);
  assert.equal(pixels[centerIdx + 2], 245);

  // Exterior background pixel (0,0) MUST stay transparent!
  assert.equal(pixels[3], 0);
  assert.equal(pixels[(6 * w + 6) * 4 + 3], 0);
});

