import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  BLINK_EYELASH_OFFSETS,
  buildBaseKittenCacheKey,
  buildGarmentCacheKey,
  buildPixelEyelidBuffer,
  CANONICAL_KITTEN_BOUNDS,
  CHIN_HEAD_CLIP_PATH,
  compositeKittenWithGarmentBuffer,
  computeCanonicalAlignmentTransform,
  computeIrisBlendWeight,
  computeYellowSlipperTopY,
  EYE_IRIS_REGIONS,
  EYELID_REGIONS,
  expandGarmentToCoverBaseEdges,
  extractGarmentPixelsBuffer,
  extractHeadAccessoryBuffer,
  fillGarmentInteriorHoles,
  fillInteriorMaskHoles,
  fitGarmentToBodySilhouette,
  getHeadCutY,
  getJawContourY,
  HAPPY_EYELASH_OFFSETS,
  hexToRgb,
  isExcludedFabricColor,
  isGingerFurCandidate,
  isInsideEarAccessoryZone,
  isInsideHeadAccessoryZone,
  isWarmGingerEarFur,
  JAW_CONTOUR_POINTS,
  NECK_BELOW_JAW_CLIP_PATH,
  recolorKittenEyesBuffer,
  removeIsolatedArtifactPixels,
  rgbDiff,
  rgbToHsl,
  sealInteriorSilhouetteHoles,
  shouldEraseGarmentPixel,
  shouldKeepAccessoryPixel,
  shouldSkipFurRecolorPixel,
  tintFurPixel,
  trimBaseBodyUnderGarment,
} from './garmentExtractor';
import {PS2_LAYER_ANCHORS} from '../config/assets';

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

  // 4. Front paws strictly below cuff line (ny >= 0.674..0.785, nx <= 0.355 || nx >= 0.645)
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.72, 226, 158, 100, 255, 225, 158, 100, 255, false),
    true,
  );
  // Bare cream fingertip strictly below cuff on base paw (`ny = 0.70`, `baseA = 255`) -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.28, 0.7, 228, 206, 178, 255, 224, 198, 170, 255, true),
    true,
  );
  // White flared apron skirt in empty air (`ny = 0.76`, `baseA = 0`) -> KEPT (never mistaken for paw!)
  assert.equal(
    shouldEraseGarmentPixel(0.66, 0.76, 175, 162, 158, 255, 0, 0, 0, 0, {coversLegs: true, shortSleeves: true}),
    false,
  );
  // Warm ginger paw fur below cuff (ny = 0.69) -> ERASED!
  assert.equal(
    shouldEraseGarmentPixel(0.29, 0.69, 202, 140, 88, 255, 0, 0, 0, 0, true),
    true,
  );
  // Light cream knitted cuff (outfit_cream_red_stripe / outfit_cow_cardigan) at ny = 0.66 -> KEPT (zero cuff holes!)
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.66, 212, 202, 186, 255, 200, 130, 75, 255, false),
    false,
  );
  // Dark charcoal hoodie cuff in paw box -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.29, 0.64, 58, 52, 66, 255, 0, 0, 0, 0, true),
    false,
  );
  // Pink sweater cuff -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.65, 215, 140, 155, 255, 225, 158, 100, 255, false),
    false,
  );
  // Burgundy Thrasher cuff -> KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.31, 0.65, 135, 38, 46, 255, 225, 158, 100, 255, false),
    false,
  );

  // 5. Armpit zone (baseA < 30): translucent halo & warm ginger fringe erased, solid light/cream sweater fabric KEPT!
  assert.equal(
    shouldEraseGarmentPixel(0.33, 0.6, 235, 235, 230, 140, 0, 0, 0, 0, false),
    true,
  );
  assert.equal(
    shouldEraseGarmentPixel(0.33, 0.6, 225, 216, 202, 255, 0, 0, 0, 0, false),
    false,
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

  // Happy lash center pixel (EYELID_REGIONS[0] center + dy=-2) must be crisp dark #281818 (40,24,24)
  assert.equal(HAPPY_EYELASH_OFFSETS.length, 11);
  assert.equal(BLINK_EYELASH_OFFSETS.length, 11);
  assert.equal(EYELID_REGIONS.length, 2);

  const leftCx = Math.round(EYELID_REGIONS[0].cx);
  const leftCy = Math.round(EYELID_REGIONS[0].cy);
  const rightCx = Math.round(EYELID_REGIONS[1].cx);
  const rightCy = Math.round(EYELID_REGIONS[1].cy);

  const happyLashIdx = ((leftCy - 2) * size + leftCx) * 4;
  assert.equal(happyBuf[happyLashIdx], 40);
  assert.equal(happyBuf[happyLashIdx + 1], 24);
  assert.equal(happyBuf[happyLashIdx + 2], 24);

  // Blink lash center pixel (EYELID_REGIONS[1] center + dy=+2) must be crisp dark #281818
  const blinkLashIdx = ((rightCy + 2) * size + rightCx) * 4;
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

test('computeCanonicalAlignmentTransform normalizes drifted tops (y2k_street, pink_sweater, biker) and keeps canonical & coversFeet sprites crisp', () => {
  // Canonical sprite -> identity transform (no resampling)
  const canonical = computeCanonicalAlignmentTransform(
    {minX: 136, minY: 40, maxX: 375, maxY: 487},
    255.5,
    512,
    false,
  );
  assert.equal(canonical.needsAlignment, false);
  assert.equal(canonical.scale, 1);

  // yellow_vans_set (coversFeet=true, duck slippers extend +4px down) -> must NOT be shrunk!
  const vans = computeCanonicalAlignmentTransform(
    {minX: 136, minY: 40, maxX: 375, maxY: 491},
    255.5,
    512,
    true,
  );
  assert.equal(vans.needsAlignment, false);

  // cat-y2k-street.webp (topY=19, botY=492, H=474) -> scaled down to canonical 448px & topY=40
  const y2k = computeCanonicalAlignmentTransform(
    {minX: 126, minY: 19, maxX: 381, maxY: 492},
    255.5,
    512,
    false,
  );
  assert.equal(y2k.needsAlignment, true);
  assert.ok(Math.abs(y2k.scale - CANONICAL_KITTEN_BOUNDS.height / 474) < 0.001);
  assert.ok(Math.abs(19 * y2k.scale + y2k.dy - CANONICAL_KITTEN_BOUNDS.minY) < 0.01);
  assert.ok(Math.abs(492 * y2k.scale + y2k.dy - CANONICAL_KITTEN_BOUNDS.maxY) < 1.0);
});

test('sealInteriorSilhouetteHoles patches interior transparent slits & sub-255 holes in base sprites without touching exterior background', () => {
  const w = 9;
  const h = 9;
  const rgba = new Uint8ClampedArray(w * h * 4);

  // Solid black cat cheek block (1..7, 1..7)
  for (let y = 1; y <= 7; y++) {
    for (let x = 1; x <= 7; x++) {
      const p = (y * w + x) * 4;
      rgba[p] = 28;
      rgba[p + 1] = 26;
      rgba[p + 2] = 34;
      rgba[p + 3] = 255;
    }
  }
  // Punch a vertical transparent slit (alpha = 0) inside the cheek at x=5, y=3..5
  for (let y = 3; y <= 5; y++) {
    const p = (y * w + 5) * 4;
    rgba[p] = 0;
    rgba[p + 1] = 0;
    rgba[p + 2] = 0;
    rgba[p + 3] = 0;
  }

  const patched = sealInteriorSilhouetteHoles(rgba, w, h);
  assert.equal(patched, 3);
  for (let y = 3; y <= 5; y++) {
    const p = (y * w + 5) * 4;
    assert.equal(rgba[p + 3], 255);
    assert.equal(rgba[p], 28);
    assert.equal(rgba[p + 1], 26);
    assert.equal(rgba[p + 2], 34);
  }
  // Exterior background pixels remain 100% transparent
  assert.equal(rgba[3], 0);
  assert.equal(rgba[(8 * w + 8) * 4 + 3], 0);
});

test('fillGarmentInteriorHoles closes enclosed light-fabric pinholes while keeping open ginger neck & exterior transparent', () => {
  const w = 20;
  const h = 20;
  const pixels = new Uint8ClampedArray(w * h * 4);
  const orig = new Uint8ClampedArray(w * h * 4);
  const base = new Uint8ClampedArray(w * h * 4);

  // Cream sweater torso covering x=4..15, y=10..16 (ny=0.50..0.80)
  for (let y = 10; y <= 16; y++) {
    for (let x = 4; x <= 15; x++) {
      const p = (y * w + x) * 4;
      orig[p] = 232;
      orig[p + 1] = 224;
      orig[p + 2] = 208;
      orig[p + 3] = 255;

      base[p] = 205;
      base[p + 1] = 128;
      base[p + 2] = 70;
      base[p + 3] = 255;

      pixels[p] = orig[p];
      pixels[p + 1] = orig[p + 1];
      pixels[p + 2] = orig[p + 2];
      pixels[p + 3] = 255;
    }
  }
  // Punch a pinhole in the middle of the cream sweater at (10, 12)
  const holeP = (12 * w + 10) * 4;
  pixels[holeP + 3] = 0;

  const filled = fillGarmentInteriorHoles(pixels, orig, base, w, h);
  assert.equal(filled, 1);
  assert.equal(pixels[holeP + 3], 255);
  assert.equal(pixels[holeP], 232);
  assert.equal(pixels[3], 0);
});

test('pixel-accurate iris-only eye recoloring strictly protects catchlight, sclera, dark pupil, and fur while recoloring left/right irises', () => {
  // 1. Direct weight checks on exact pixel classes inside left eye ROI (cx=0.416, cy=0.3125)
  // Purple iris pixel -> high weight (> 0.8)
  assert.ok(computeIrisBlendWeight(0.416, 0.325, 115, 58, 196, 255, 'left') > 0.8);
  // White specular catchlight -> 0% modification!
  assert.equal(computeIrisBlendWeight(0.422, 0.3, 250, 250, 252, 255, 'left'), 0);
  // White/cool-tinted sclera -> 0% modification!
  assert.equal(computeIrisBlendWeight(0.383, 0.31, 168, 156, 186, 255, 'left'), 0);
  // Dark pupil & eyelashes -> 0% modification!
  assert.equal(computeIrisBlendWeight(0.416, 0.3125, 20, 15, 33, 255, 'left'), 0);
  // Surrounding fur outside eye ROI -> 0% modification!
  assert.equal(computeIrisBlendWeight(0.35, 0.3125, 115, 58, 196, 255, 'left'), 0);
  assert.equal(computeIrisBlendWeight(0.5, 0.36, 115, 58, 196, 255, 'left'), 0);

  // 2. Buffer-level heterochromia test (left=emerald #10B981, right=amber #F59E0B)
  const size = 256;
  const buf = new Uint8ClampedArray(size * size * 4);
  const put = (nx: number, ny: number, r: number, g: number, b: number) => {
    const x = Math.round(nx * size);
    const y = Math.round(ny * size);
    const p = (y * size + x) * 4;
    buf[p] = r;
    buf[p + 1] = g;
    buf[p + 2] = b;
    buf[p + 3] = 255;
    return p;
  };

  const leftIrisP = put(0.416, 0.328, 118, 56, 202);
  const rightIrisP = put(0.582, 0.328, 118, 56, 202);
  const catchlightP = put(0.422, 0.3, 252, 252, 255);
  const scleraP = put(0.386, 0.312, 169, 158, 183);
  const pupilP = put(0.416, 0.312, 21, 16, 34);
  const furP = put(0.34, 0.312, 238, 234, 228);

  const count = recolorKittenEyesBuffer(buf, size, size, '#10B981', '#F59E0B');
  assert.equal(count, 2);

  // Left iris turned emerald green (G > R && G > B)
  assert.ok(buf[leftIrisP + 1] > buf[leftIrisP] && buf[leftIrisP + 1] > buf[leftIrisP + 2]);
  // Right iris turned warm amber (R > G > B)
  assert.ok(buf[rightIrisP] > buf[rightIrisP + 1] && buf[rightIrisP + 1] > buf[rightIrisP + 2]);

  // Catchlight, sclera, pupil, and fur remain 100% IDENTICAL (0% modification)
  assert.deepEqual([buf[catchlightP], buf[catchlightP + 1], buf[catchlightP + 2]], [252, 252, 255]);
  assert.deepEqual([buf[scleraP], buf[scleraP + 1], buf[scleraP + 2]], [169, 158, 183]);
  assert.deepEqual([buf[pupilP], buf[pupilP + 1], buf[pupilP + 2]], [21, 16, 34]);
  assert.deepEqual([buf[furP], buf[furP + 1], buf[furP + 2]], [238, 234, 228]);

  // Cache key includes furId, customFurHex, leftEyeColor, and rightEyeColor
  const kA = buildBaseKittenCacheKey({
    furId: 'black',
    baseSrc: 'b.webp',
    customFurColor: null,
    leftEyeId: 'emerald',
    leftEyeHex: '#10B981',
    rightEyeId: 'amber',
    rightEyeHex: '#F59E0B',
  });
  const kB = buildBaseKittenCacheKey({
    furId: 'black',
    baseSrc: 'b.webp',
    customFurColor: null,
    leftEyeId: 'emerald',
    leftEyeHex: '#10B981',
    rightEyeId: 'sky',
    rightEyeHex: '#38BDF8',
  });
  assert.notEqual(kA, kB);
});

const ASSETS_IMG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/images');

function decodeRealSprite512(filename: string): Uint8ClampedArray {
  const filePath = path.join(ASSETS_IMG_DIR, filename);
  const raw = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    filePath,
    '-vf',
    'scale=512:512:flags=neighbor',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-',
  ]);
  return new Uint8ClampedArray(raw.buffer, raw.byteOffset, raw.byteLength);
}

function alignRealSprite512(
  src: Uint8ClampedArray,
  coversFeet: boolean,
  explicitAlign?: {scale: number; dx: number; dy: number},
): Uint8ClampedArray {
  const w = 512;
  const h = 512;
  let scale = 1;
  let dx = 0;
  let dy = 0;
  let needsAlignment = false;

  if (explicitAlign) {
    scale = explicitAlign.scale;
    dx = explicitAlign.dx;
    dy = explicitAlign.dy;
    needsAlignment =
      Math.abs(scale - 1) >= 0.0005 || Math.abs(dx) >= 0.25 || Math.abs(dy) >= 0.25;
  } else {
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    let sumX = 0;
    let cnt = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (src[(y * w + x) * 4 + 3] >= 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (y < Math.round(h * 0.45)) {
            sumX += x;
            cnt++;
          }
        }
      }
    }
    const tr = computeCanonicalAlignmentTransform(
      {minX, minY, maxX, maxY},
      cnt > 0 ? sumX / cnt : w / 2,
      512,
      coversFeet,
    );
    scale = tr.scale;
    dx = tr.dx;
    dy = tr.dy;
    needsAlignment = tr.needsAlignment;
  }

  if (!needsAlignment) return new Uint8ClampedArray(src);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.round((y - dy) / scale);
    if (sy < 0 || sy >= h) continue;
    for (let x = 0; x < w; x++) {
      const sx = Math.round((x - dx) / scale);
      if (sx < 0 || sx >= w) continue;
      const si = (sy * w + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = src[si];
      out[di + 1] = src[si + 1];
      out[di + 2] = src[si + 2];
      out[di + 3] = src[si + 3];
    }
  }
  return out;
}

function rgbToHueSatLocal(r: number, g: number, b: number): [number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const c = max - min;
  if (max === 0 || c === 0) return [0, 0];
  let h = 0;
  if (max === r) h = ((g - b) / c) % 6;
  else if (max === g) h = (b - r) / c + 2;
  else h = (r - g) / c + 4;
  return [(h * 60 + 360) % 360, c / max];
}

function countInteriorFabricHoles(
  garment: Uint8ClampedArray,
  aligned: Uint8ClampedArray,
  baseGinger: Uint8ClampedArray,
  opts: {coversLegs: boolean; shortSleeves: boolean; coversFeet: boolean},
): number {
  const w = 512;
  const h = 512;
  const total = w * h;
  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (idx: number) => {
    if (exterior[idx] === 1) return;
    if (garment[idx * 4 + 3] < 128) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryEnqueue(x);
    tryEnqueue((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    tryEnqueue(y * w);
    tryEnqueue(y * w + (w - 1));
  }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryEnqueue(idx - 1);
    if (x < w - 1) tryEnqueue(idx + 1);
    if (y > 0) tryEnqueue(idx - w);
    if (y < h - 1) tryEnqueue(idx + w);
  }

  let holes = 0;
  const maxNy = opts.coversLegs ? 0.85 : 0.74;
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    if (ny < 0.44 || ny > maxNy) continue;
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (exterior[idx] === 1) continue;
      const p = idx * 4;
      if (garment[p + 3] >= 128 || aligned[p + 3] < 200) continue;
      const r = aligned[p];
      const g = aligned[p + 1];
      const b = aligned[p + 2];
      if (
        isExcludedFabricColor(r, g, b) &&
        r + g + b < 680 &&
        !isGingerFurCandidate(
          x / w,
          ny,
          r,
          g,
          b,
          aligned[p + 3],
          baseGinger[p],
          baseGinger[p + 1],
          baseGinger[p + 2],
          baseGinger[p + 3],
          opts,
        )
      ) {
        holes++;
      }
    }
  }
  return holes;
}

test('real-sprite pixel audit: outfit_plaid_pajama has 0 orange fur in neckline/shoulders and 0 holes in red plaid shorts', () => {
  const baseGinger = decodeRealSprite512('kitten-ginger.webp');
  const aligned = alignRealSprite512(decodeRealSprite512('outfit-plaid-pajama.webp'), false);
  const opts = {coversLegs: true, shortSleeves: true, coversFeet: false, isTankTop: true};
  const garment = new Uint8ClampedArray(aligned);
  extractGarmentPixelsBuffer(garment, baseGinger, 512, 512, opts);

  let orangeNeckShoulder = 0;
  for (let y = Math.floor(0.44 * 512); y <= Math.floor(0.56 * 512); y++) {
    for (let x = Math.floor(0.28 * 512); x <= Math.floor(0.72 * 512); x++) {
      const p = (y * 512 + x) * 4;
      if (garment[p + 3] < 128) continue;
      const r = garment[p];
      const g = garment[p + 1];
      const b = garment[p + 2];
      const [h, s] = rgbToHueSatLocal(r, g, b);
      if (
        r >= 90 &&
        g >= 55 &&
        b < 140 &&
        h >= 15 &&
        h <= 31 &&
        s >= 0.26 &&
        r > g + 18 &&
        g > b + 14 &&
        !isExcludedFabricColor(r, g, b)
      ) {
        orangeNeckShoulder++;
      }
    }
  }
  const holes = countInteriorFabricHoles(garment, aligned, baseGinger, opts);
  assert.equal(orangeNeckShoulder, 0);
  assert.equal(holes, 0);
});

test('real-sprite pixel audit: yellow_vans_set has 0 holes in yellow tee and 0 protruding white base feet', () => {
  const baseGinger = decodeRealSprite512('kitten-ginger.webp');
  const baseWhite = decodeRealSprite512('kitten-white.webp');
  const aligned = alignRealSprite512(decodeRealSprite512('cat-yellow-vans-set.webp'), true);
  const opts = {coversLegs: true, shortSleeves: true, coversFeet: true};
  const garment = new Uint8ClampedArray(aligned);
  extractGarmentPixelsBuffer(garment, baseGinger, 512, 512, opts);

  const holes = countInteriorFabricHoles(garment, aligned, baseGinger, opts);
  assert.equal(holes, 0);

  const comp = compositeKittenWithGarmentBuffer(baseWhite, garment, 512, 512, opts);
  let whiteFeetProtrusion = 0;
  for (let y = Math.floor(0.906 * 512); y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const p = (y * 512 + x) * 4;
      if (comp[p + 3] >= 128 && garment[p + 3] < 24) {
        whiteFeetProtrusion++;
      }
    }
  }
  assert.equal(whiteFeetProtrusion, 0);
});

test('real-sprite pixel audit: y2k_street_set, striped_outfit, and biker_jacket have 0 orange wrists/armpits/belt-fringe and clean leg silhouette', () => {
  const baseGinger = decodeRealSprite512('kitten-ginger.webp');
  const baseWhite = decodeRealSprite512('kitten-white.webp');

  const cases: Array<{
    file: string;
    opts: {coversLegs: boolean; shortSleeves: boolean; coversFeet: boolean};
    alignTransform?: {scale: number; dx: number; dy: number};
  }> = [
    {
      file: 'cat-y2k-street.webp',
      opts: {coversLegs: true, shortSleeves: false, coversFeet: false},
      alignTransform: {scale: 0.995, dx: 1, dy: 21},
    },
    {file: 'cat-striped-outfit.webp', opts: {coversLegs: true, shortSleeves: true, coversFeet: false}},
    {
      file: 'cat-biker.webp',
      opts: {coversLegs: false, shortSleeves: false, coversFeet: false},
      alignTransform: {scale: 1.005, dx: -1, dy: 5},
    },
  ];

  for (const tc of cases) {
    const aligned = alignRealSprite512(decodeRealSprite512(tc.file), tc.opts.coversFeet, tc.alignTransform);
    const garment = new Uint8ClampedArray(aligned);
    extractGarmentPixelsBuffer(garment, baseGinger, 512, 512, tc.opts);

    let orangeArtifacts = 0;
    for (let y = Math.floor(0.53 * 512); y <= Math.floor(0.78 * 512); y++) {
      const ny = y / 512;
      for (let x = 0; x < 512; x++) {
        const nx = x / 512;
        const inWristOrArmpit =
          (ny >= 0.635 && ny <= 0.74 && (nx <= 0.365 || nx >= 0.635)) ||
          (ny >= 0.53 && ny <= 0.66 && ((nx >= 0.27 && nx <= 0.37) || (nx >= 0.63 && nx <= 0.73))) ||
          (!tc.opts.coversLegs && ny >= 0.715 && ny <= 0.78);
        if (!inWristOrArmpit) continue;
        const p = (y * 512 + x) * 4;
        if (garment[p + 3] < 128) continue;
        const r = garment[p];
        const g = garment[p + 1];
        const b = garment[p + 2];
        const [h, s] = rgbToHueSatLocal(r, g, b);
        if (
          r >= 90 &&
          g >= 55 &&
          b < 140 &&
          h >= 15 &&
          h <= 31 &&
          s >= 0.26 &&
          r > g + 18 &&
          g > b + 14 &&
          !isExcludedFabricColor(r, g, b)
        ) {
          orangeArtifacts++;
        }
      }
    }
    assert.equal(orangeArtifacts, 0, `${tc.file} had ${orangeArtifacts} orange artifacts`);

    if (tc.opts.coversLegs) {
      const comp = compositeKittenWithGarmentBuffer(baseWhite, garment, 512, 512, tc.opts);
      // Pure source-over compositing without outward edge stretching: garment interior is solid, base never gets holes
      let floorHoles = 0;
      for (let y = Math.floor(0.75 * 512); y <= Math.floor(0.85 * 512); y++) {
        for (let x = 0; x < 512; x++) {
          const p = (y * 512 + x) * 4;
          if (baseWhite[p + 3] === 255 && comp[p + 3] < 255) {
            floorHoles++;
          }
        }
      }
      assert.equal(floorHoles, 0, `${tc.file} had ${floorHoles} floor holes in legs`);
    } else if (tc.file === 'cat-biker.webp') {
      // Ensure cropped leather jacket hem never carves a horizontal hip-notch gap below belt (y=370..385)
      const comp = compositeKittenWithGarmentBuffer(baseWhite, garment, 512, 512, tc.opts);
      for (let y = 370; y <= 385; y++) {
        let opaqueWidth = 0;
        for (let x = 175; x <= 337; x++) {
          if (comp[(y * 512 + x) * 4 + 3] >= 24) opaqueWidth++;
        }
        assert.ok(
          opaqueWidth >= 150,
          `cat-biker.webp row y=${y} had carved hip notch (opaqueWidth=${opaqueWidth})`,
        );
      }
    }
  }
});

test('real-sprite pixel audit: blinking & happy squint on white and black kittens leave 0 purple iris bleed-through and 0 cheek overflow', () => {
  const downsample128 = (rgba512: Uint8ClampedArray): Uint8ClampedArray => {
    const out = new Uint8ClampedArray(128 * 128 * 4);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        for (let dy = 0; dy < 4; dy++) {
          for (let dx = 0; dx < 4; dx++) {
            const p = ((y * 4 + dy) * 512 + (x * 4 + dx)) * 4;
            r += rgba512[p];
            g += rgba512[p + 1];
            b += rgba512[p + 2];
            a += rgba512[p + 3];
          }
        }
        const di = (y * 128 + x) * 4;
        out[di] = Math.round(r / 16);
        out[di + 1] = Math.round(g / 16);
        out[di + 2] = Math.round(b / 16);
        out[di + 3] = Math.round(a / 16);
      }
    }
    return out;
  };

  for (const file of ['kitten-white.webp', 'kitten-black.webp']) {
    const base512 = decodeRealSprite512(file);
    const base128 = downsample128(base512);

    for (const mode of ['blink', 'happy'] as const) {
      const lid128 = buildPixelEyelidBuffer(base128, 128, mode);
      let purpleIrisLeft = 0;
      let cheekOverflow = 0;

      for (let y = 132; y <= 198; y++) {
        for (let x = 166; x <= 346; x++) {
          if (x >= 244 && x <= 268 && y >= 178) continue; // nose
          const bp = (y * 512 + x) * 4;
          const lp = (Math.floor(y / 4) * 128 + Math.floor(x / 4)) * 4;
          const la = lid128[lp + 3] / 255;
          if (la > 0.1 && base512[bp + 3] < 24) cheekOverflow++;
          const r = Math.round(base512[bp] * (1 - la) + lid128[lp] * la);
          const g = Math.round(base512[bp + 1] * (1 - la) + lid128[lp + 1] * la);
          const b = Math.round(base512[bp + 2] * (1 - la) + lid128[lp + 2] * la);
          if (b > g + 22 && r > g + 8 && base512[bp + 3] >= 200) {
            purpleIrisLeft++;
          }
        }
      }
      assert.equal(purpleIrisLeft, 0, `${file} ${mode}: ${purpleIrisLeft} purple iris pixels bled through`);
      assert.equal(cheekOverflow, 0, `${file} ${mode}: ${cheekOverflow} eyelid pixels leaked outside face`);
    }
  }
});

test('trimBaseBodyUnderGarment preserves 100% of base silhouette above ankles while expandGarmentToCoverBaseEdges covers narrow pant overhang', () => {
  const w = 100;
  const h = 100;
  const base = new Uint8ClampedArray(w * h * 4);
  const garment = new Uint8ClampedArray(w * h * 4);

  // Base legs span x=32..68 across y=76..92; narrower pants span x=36..64 across y=76..84
  for (let y = 76; y <= 92; y++) {
    for (let x = 32; x <= 68; x++) {
      const p = (y * w + x) * 4;
      base[p] = 240;
      base[p + 1] = 238;
      base[p + 2] = 236;
      base[p + 3] = 255;
    }
    if (y <= 84) {
      for (let x = 36; x <= 64; x++) {
        const p = (y * w + x) * 4;
        garment[p] = 40;
        garment[p + 1] = 55;
        garment[p + 2] = 85;
        garment[p + 3] = 255;
      }
    }
  }

  // Without coversFeet: 0 base pixels are ever erased!
  const baseNoFeet = new Uint8ClampedArray(base);
  const trimmedNoFeet = trimBaseBodyUnderGarment(baseNoFeet, garment, w, h, {coversLegs: true, coversFeet: false});
  assert.equal(trimmedNoFeet, 0);
  assert.equal(baseNoFeet[(80 * w + 33) * 4 + 3], 255);
  assert.equal(baseNoFeet[(90 * w + 40) * 4 + 3], 255);

  // With coversFeet: ONLY feet strictly below ankleY (y >= 90) are erased; above ankleY stays 100% alpha=255!
  const baseWithFeet = new Uint8ClampedArray(base);
  const trimmedWithFeet = trimBaseBodyUnderGarment(baseWithFeet, garment, w, h, {coversLegs: true, coversFeet: true});
  assert.ok(trimmedWithFeet > 0);
  assert.equal(baseWithFeet[(80 * w + 33) * 4 + 3], 255);
  assert.equal(baseWithFeet[(88 * w + 40) * 4 + 3], 255);
  assert.equal(baseWithFeet[(92 * w + 40) * 4 + 3], 0);

  // Expanding garment covers the 4px protruding base leg with pant fabric (40, 55, 85, 255) & zero holes!
  const expanded = expandGarmentToCoverBaseEdges(garment, base, w, h, {coversLegs: true});
  assert.equal(expanded[(80 * w + 33) * 4], 40);
  assert.equal(expanded[(80 * w + 33) * 4 + 3], 255);
  assert.equal(expanded[(80 * w + 67) * 4], 40);
  assert.equal(expanded[(80 * w + 67) * 4 + 3], 255);

  // compositeKittenWithGarmentBuffer applies fitGarmentToBodySilhouette so narrow torso/pants
  // smoothly cover protruding base edges (x=33, x=67) while keeping 0 floor holes (alpha=255)!
  const comp = compositeKittenWithGarmentBuffer(base, garment, w, h, {coversLegs: true});
  assert.equal(comp[(80 * w + 40) * 4], 40);
  assert.equal(comp[(80 * w + 40) * 4 + 3], 255);
  assert.equal(comp[(76 * w + 33) * 4], 40);
  assert.equal(comp[(76 * w + 33) * 4 + 3], 255);
  assert.equal(comp[(76 * w + 67) * 4], 40);
  assert.equal(comp[(76 * w + 67) * 4 + 3], 255);
});

const ALL_28_OUTFITS: ReadonlyArray<{
  id: string;
  file: string;
  coversLegs: boolean;
  shortSleeves: boolean;
  coversFeet: boolean;
  isTankTop?: boolean;
  alignTransform?: {scale: number; dx: number; dy: number};
}> = [
  {id: 'thrasher_racing', file: 'cat-thrasher.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'black_zip_hoodie', file: 'cat-zip-hoodie.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'biker_jacket', file: 'cat-biker.webp', coversLegs: false, shortSleeves: false, coversFeet: false, alignTransform: {scale: 1.005, dx: -1, dy: 5}},
  {id: 'plaid_flannel', file: 'cat-flannel.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'pink_sweater', file: 'cat-pink-sweater.webp', coversLegs: false, shortSleeves: false, coversFeet: false, alignTransform: {scale: 1.0, dx: 0, dy: 11}},
  {id: 'y2k_street_set', file: 'cat-y2k-street.webp', coversLegs: true, shortSleeves: false, coversFeet: false, alignTransform: {scale: 0.995, dx: 1, dy: 21}},
  {id: 'russia_tee', file: 'cat-russia-tee.webp', coversLegs: false, shortSleeves: true, coversFeet: false},
  {id: 'striped_outfit', file: 'cat-striped-outfit.webp', coversLegs: true, shortSleeves: true, coversFeet: false},
  {id: 'grey_longsleeve', file: 'cat-grey-longsleeve.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'adidas_track', file: 'cat-adidas-track.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'yellow_vans_set', file: 'cat-yellow-vans-set.webp', coversLegs: true, shortSleeves: true, coversFeet: true},
  {id: 'xmas_sweater', file: 'cat-xmas-sweater.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'xmas_pajama', file: 'cat-xmas-pajama.webp', coversLegs: true, shortSleeves: false, coversFeet: false},
  {id: 'red_adidas', file: 'cat-red-adidas.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'graduation_dress', file: 'cat-graduation.webp', coversLegs: true, shortSleeves: true, coversFeet: false},
  {id: 'outfit_grunge_stripe', file: 'outfit-grunge-stripe.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_cow_cardigan', file: 'outfit-cow-cardigan.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_frog_hoodie', file: 'outfit-frog-hoodie.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_zip_star', file: 'outfit-zip-star.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_varsity_star', file: 'outfit-varsity-star.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_plaid_pajama', file: 'outfit-plaid-pajama.webp', coversLegs: true, shortSleeves: true, coversFeet: false, isTankTop: true},
  {id: 'outfit_acab_tee', file: 'outfit-acab-tee.webp', coversLegs: false, shortSleeves: true, coversFeet: false},
  {id: 'outfit_jersey_99', file: 'outfit-jersey-99.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_puffer_violet', file: 'outfit-puffer-violet.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_zemfira_hoodie', file: 'outfit-zemfira-hoodie.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_cream_red_stripe', file: 'outfit-cream-red-stripe.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_idontsmoke_sweater', file: 'outfit-idontsmoke-sweater.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
  {id: 'outfit_biker_heart', file: 'outfit-biker-heart.webp', coversLegs: false, shortSleeves: false, coversFeet: false},
];

function countSmallDisconnectedFragments(pixels: Uint8ClampedArray, width: number, height: number): number {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let smallCount = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i] === 1 || pixels[i * 4 + 3] < 10) continue;
    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail++] = i;
    let maxY = -1;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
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

    if (tail < 90 && maxY / height < 0.855) {
      smallCount++;
    }
  }

  return smallCount;
}

test('full 28-outfit real-sprite pixel audit over kitten-white.webp satisfies all 4 strict mathematical invariants', () => {
  assert.equal(ALL_28_OUTFITS.length, 28);
  const baseGinger = decodeRealSprite512('kitten-ginger.webp');
  const baseWhite = decodeRealSprite512('kitten-white.webp');
  const ankleY = Math.floor(0.855 * 512); // 437

  let totalFloorHolesAboveAnkles = 0;
  let totalHeadFurDrifted = 0;
  let totalOrangeOpenPawPx = 0;
  let totalSmallFragments = 0;
  let xmasPajamaEatenShoulderPx = 0;
  let xmasPajamaIntactShoulderPx = 0;
  let stripedCollarBarPx = 0;

  for (const outfit of ALL_28_OUTFITS) {
    const raw = decodeRealSprite512(outfit.file);
    const aligned = alignRealSprite512(raw, outfit.coversFeet, outfit.alignTransform);
    const garment = new Uint8ClampedArray(aligned);
    extractGarmentPixelsBuffer(garment, baseGinger, 512, 512, outfit);
    const comp = compositeKittenWithGarmentBuffer(baseWhite, garment, 512, 512, outfit);

    // ИНВАРИАНТ 1: 0 прозрачных дыр пола выше линии лодыжек (`y < ankleY`)!
    let floorHoles = 0;
    for (let y = 0; y < ankleY; y++) {
      const row = y * 512;
      for (let x = 0; x < 512; x++) {
        const p = (row + x) * 4;
        if (baseWhite[p + 3] === 255 && comp[p + 3] < 255) {
          floorHoles++;
        }
      }
    }
    totalFloorHolesAboveAnkles += floorHoles;
    assert.equal(floorHoles, 0, `${outfit.id}: ${floorHoles} transparent floor holes above ankleY=${ankleY}`);

    // ИНВАРИАНТ 2: 0 сбросов окраса шерсти (голова y=60..195 и открытые кисти лап y=358..382 остаются белыми!)
    let headDrifted = 0;
    for (let y = 60; y <= 195; y++) {
      const row = y * 512;
      for (let x = 140; x <= 372; x++) {
        const p = (row + x) * 4;
        if (baseWhite[p + 3] === 255) {
          if (comp[p] !== baseWhite[p] || comp[p + 1] !== baseWhite[p + 1] || comp[p + 2] !== baseWhite[p + 2]) {
            headDrifted++;
          }
        }
      }
    }
    totalHeadFurDrifted += headDrifted;
    assert.equal(headDrifted, 0, `${outfit.id}: ${headDrifted} head pixels modified (fur-color reset!)`);

    let orangePawPx = 0;
    for (let y = 358; y <= 382; y++) {
      const row = y * 512;
      for (let x = 120; x <= 392; x++) {
        if (x > 176 && x < 336) continue;
        const p = (row + x) * 4;
        if (baseWhite[p + 3] < 200 || comp[p + 3] < 200) continue;
        const r = comp[p];
        const g = comp[p + 1];
        const b = comp[p + 2];
        const [h, s] = rgbToHueSatLocal(r, g, b);
        if (r >= 95 && g >= 55 && b < 135 && h >= 14 && h <= 32 && s >= 0.28 && r > g + 18 && g > b + 14) {
          orangePawPx++;
        }
      }
    }
    totalOrangeOpenPawPx += orangePawPx;
    assert.equal(orangePawPx, 0, `${outfit.id}: ${orangePawPx} orange fur pixels leaked onto open white paws`);

    // ИНВАРИАНТ 3: 0 съеденных плеч на `xmas_pajama` (серые плечи ниже линии рыжей горловины: y=241..295)
    if (outfit.id === 'xmas_pajama') {
      for (let y = 241; y <= 295; y++) {
        const row = y * 512;
        for (let x = 155; x <= 357; x++) {
          if (x > 225 && x < 287) continue;
          if (y < getHeadCutY(x / 512, 512)) continue;
          const p = (row + x) * 4;
          if (aligned[p + 3] >= 128) {
            if (garment[p + 3] < 128) {
              xmasPajamaEatenShoulderPx++;
            } else {
              xmasPajamaIntactShoulderPx++;
            }
          }
        }
      }
      assert.ok(xmasPajamaIntactShoulderPx > 4000, `xmas_pajama shoulder intact pixels too low: ${xmasPajamaIntactShoulderPx}`);
      assert.equal(
        xmasPajamaEatenShoulderPx,
        0,
        `xmas_pajama had ${xmasPajamaEatenShoulderPx} eaten shoulder pixels`,
      );
    }

    // ИНВАРИАНТ 4: 0 мелких отделившихся ошмётков (`< 90 px` выше `ny < 0.855`)
    const smallFrags = countSmallDisconnectedFragments(garment, 512, 512);
    totalSmallFragments += smallFrags;
    assert.equal(smallFrags, 0, `${outfit.id}: ${smallFrags} stray small disconnected fragments (< 90 px)`);

    // Доп. проверка: 0 торчащих чёрных палочек воротника на `striped_outfit` (`y = 228..241`, `x = 205..307`)
    if (outfit.id === 'striped_outfit') {
      for (let y = 228; y <= 241; y++) {
        for (let x = 205; x <= 307; x++) {
          const p = (y * 512 + x) * 4;
          if (garment[p + 3] >= 10) {
            stripedCollarBarPx++;
          }
        }
      }
      assert.equal(stripedCollarBarPx, 0, `striped_outfit had ${stripedCollarBarPx} sticking collar bar pixels`);
    }
  }

  assert.equal(totalFloorHolesAboveAnkles, 0);
  assert.equal(totalHeadFurDrifted, 0);
  assert.equal(totalOrangeOpenPawPx, 0);
  assert.equal(xmasPajamaEatenShoulderPx, 0);
  assert.equal(totalSmallFragments, 0);
  assert.equal(stripedCollarBarPx, 0);
});

test('v1.0a architectural pixel audit: cow cardigan opaque solid hem, graduation dress unbroken apron, y2k hood clean, flower crown 0 islands, red eyes 0 violet rim', () => {
  const baseGinger = decodeRealSprite512('kitten-ginger.webp');

  // 1. outfit_cow_cardigan: 0 semi-transparent interior pixels (0 < alpha < 250) & solid continuous bottom hem (y=369..380)
  {
    const cow = decodeRealSprite512('outfit-cow-cardigan.webp');
    extractGarmentPixelsBuffer(cow, baseGinger, 512, 512, {
      coversLegs: false,
      shortSleeves: false,
      coversFeet: false,
    });
    let interiorSemiTransparent = 0;
    for (let y = 1; y < 511; y++) {
      for (let x = 1; x < 511; x++) {
        const p = (y * 512 + x) * 4;
        const a = cow[p + 3];
        if (a > 0 && a < 250) {
          const isInterior =
            cow[((y - 1) * 512 + x) * 4 + 3] >= 24 &&
            cow[((y + 1) * 512 + x) * 4 + 3] >= 24 &&
            cow[(y * 512 + x - 1) * 4 + 3] >= 24 &&
            cow[(y * 512 + x + 1) * 4 + 3] >= 24;
          if (isInterior) interiorSemiTransparent++;
        }
      }
    }
    assert.equal(
      interiorSemiTransparent,
      0,
      `outfit_cow_cardigan had ${interiorSemiTransparent} interior semi-transparent pixels`,
    );

    // Verify bottom ribbed hem across torso center (x=196..312, y=369..379) has 0 vertical slit holes
    let hemSlitGaps = 0;
    for (let y = 369; y <= 379; y++) {
      for (let x = 196; x <= 312; x++) {
        if (cow[(y * 512 + x) * 4 + 3] < 250) {
          hemSlitGaps++;
        }
      }
    }
    assert.equal(hemSlitGaps, 0, `outfit_cow_cardigan bottom ribbed hem had ${hemSlitGaps} slit gap pixels`);
  }

  // 2. graduation_dress: smooth unbroken white apron & brown hem on lower right (y=382..414), 0 detached tail runs
  {
    const grad = decodeRealSprite512('cat-graduation.webp');
    extractGarmentPixelsBuffer(grad, baseGinger, 512, 512, {
      coversLegs: true,
      shortSleeves: true,
      coversFeet: false,
    });
    for (let y = 382; y <= 414; y++) {
      let runs = 0;
      let inRun = false;
      for (let x = 290; x <= 370; x++) {
        const solid = grad[(y * 512 + x) * 4 + 3] >= 24;
        if (solid && !inRun) {
          runs++;
          inRun = true;
        } else if (!solid) {
          inRun = false;
        }
      }
      assert.equal(
        runs,
        1,
        `graduation_dress row y=${y} had ${runs} split runs on right skirt (expected 1 continuous silhouette)`,
      );
    }
  }

  // 3. y2k_street_set: 0 grey cheek-protruding hood pixels in midair (`ny < 0.465 && (nx < 0.39 || nx > 0.61) && baseA < 24`)
  {
    const y2k = alignRealSprite512(decodeRealSprite512('cat-y2k-street.webp'), false, {
      scale: 0.995,
      dx: 1,
      dy: 21,
    });
    extractGarmentPixelsBuffer(y2k, baseGinger, 512, 512, {
      coversLegs: true,
      shortSleeves: false,
      coversFeet: false,
    });
    let cheekHoodPx = 0;
    for (let y = 0; y < Math.floor(0.465 * 512); y++) {
      for (let x = 0; x < 512; x++) {
        const nx = x / 512;
        if (nx >= 0.39 && nx <= 0.61) continue;
        const p = (y * 512 + x) * 4;
        if (baseGinger[p + 3] < 24 && y2k[p + 3] >= 10) {
          cheekHoodPx++;
        }
      }
    }
    assert.equal(cheekHoodPx, 0, `y2k_street_set had ${cheekHoodPx} cheek-protruding hood pixels in midair`);
  }

  // 4. march8_flower_crown: 0 floating small disconnected islands (< 45 px) between/around ears
  {
    const crown = decodeRealSprite512('acc-flower-crown.webp');
    extractHeadAccessoryBuffer(crown, baseGinger, 512, 512);
    const visited = new Uint8Array(512 * 512);
    const queue = new Int32Array(512 * 512);
    let smallIslands = 0;
    let totalKept = 0;
    for (let i = 0; i < 512 * 512; i++) {
      if (visited[i] === 1 || crown[i * 4 + 3] < 10) continue;
      let head = 0;
      let tail = 0;
      visited[i] = 1;
      queue[tail++] = i;
      while (head < tail) {
        const idx = queue[head++];
        const x = idx % 512;
        const y = (idx - x) / 512;
        if (x > 0 && visited[idx - 1] === 0 && crown[(idx - 1) * 4 + 3] >= 10) {
          visited[idx - 1] = 1;
          queue[tail++] = idx - 1;
        }
        if (x < 511 && visited[idx + 1] === 0 && crown[(idx + 1) * 4 + 3] >= 10) {
          visited[idx + 1] = 1;
          queue[tail++] = idx + 1;
        }
        if (y > 0 && visited[idx - 512] === 0 && crown[(idx - 512) * 4 + 3] >= 10) {
          visited[idx - 512] = 1;
          queue[tail++] = idx - 512;
        }
        if (y < 511 && visited[idx + 512] === 0 && crown[(idx + 512) * 4 + 3] >= 10) {
          visited[idx + 512] = 1;
          queue[tail++] = idx + 512;
        }
      }
      totalKept += tail;
      if (tail < 45) smallIslands++;
    }
    assert.ok(totalKept > 3600, `march8_flower_crown kept too few pixels: ${totalKept}`);
    assert.equal(smallIslands, 0, `march8_flower_crown had ${smallIslands} floating small islands (< 45 px)`);
  }

  // 5. Eye iris recoloring to #ff1a4b across all 3 base sprites: 0 noticeable purple rim pixels, 0 sclera/catchlight drift
  for (const spriteFile of ['kitten-white.webp', 'kitten-black.webp', 'kitten-ginger.webp']) {
    const raw = decodeRealSprite512(spriteFile);
    const recolored = new Uint8ClampedArray(raw);
    const changed = recolorKittenEyesBuffer(recolored, 512, 512, '#ff1a4b', '#ff1a4b');
    assert.ok(changed > 1200, `${spriteFile} recolored too few iris pixels: ${changed}`);

    let leftoverPurpleRim = 0;
    let scleraDrifted = 0;
    let catchlightDrifted = 0;

    for (const side of ['left', 'right'] as const) {
      const roi = EYE_IRIS_REGIONS[side];
      const minX = Math.floor((roi.cx - roi.rx) * 512);
      const maxX = Math.ceil((roi.cx + roi.rx) * 512);
      const minY = Math.floor((roi.cy - roi.ry) * 512);
      const maxY = Math.ceil((roi.cy + roi.ry) * 512);

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const i = (y * 512 + x) * 4;
          if (raw[i + 3] < 180) continue;

          const or = raw[i];
          const og = raw[i + 1];
          const ob = raw[i + 2];
          const r = recolored[i];
          const g = recolored[i + 1];
          const b = recolored[i + 2];

          const oMax = Math.max(or, og, ob);
          const oMin = Math.min(or, og, ob);
          const oSat = oMax > 0 ? (oMax - oMin) / oMax : 0;
          const oLuma = 0.299 * or + 0.587 * og + 0.114 * ob;

          if (oLuma > 196 && oSat < 0.26) {
            if (r !== or || g !== og || b !== ob) catchlightDrifted++;
          }
          if (oMin > 152 && oSat < 0.29) {
            if (r !== or || g !== og || b !== ob) scleraDrifted++;
          }

          const dx = (x / 512 - roi.cx) / roi.rx;
          const dy = (y / 512 - roi.cy) / roi.ry;
          if (dx * dx + dy * dy <= 1.0) {
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const sat = mx > 0 ? (mx - mn) / mx : 0;
            const [h] = rgbToHsl(r, g, b);
            // Noticeable iris purple (strictly above near-black pupil `max >= 44`)
            if (mx >= 44 && h >= 232 && h <= 315 && b - g >= 18 && sat >= 0.26 && b > r + 4) {
              leftoverPurpleRim++;
            }
          }
        }
      }
    }

    assert.equal(scleraDrifted, 0, `${spriteFile}: ${scleraDrifted} sclera pixels modified`);
    assert.equal(catchlightDrifted, 0, `${spriteFile}: ${catchlightDrifted} catchlight pixels modified`);
    assert.equal(
      leftoverPurpleRim,
      0,
      `${spriteFile}: ${leftoverPurpleRim} noticeable purple rim pixels remained after #ff1a4b recolor`,
    );
  }
});

test('v1.0a MAX sniper pixel regression over BOTH kitten-white.webp and kitten-black.webp', () => {
  const baseGinger = decodeRealSprite512('kitten-ginger.webp');
  const baseWhite = decodeRealSprite512('kitten-white.webp');
  const baseBlack = decodeRealSprite512('kitten-black.webp');

  // 1. Neck/jaw contour & all 5 neck anchors sit strictly below cheeks/chin
  assert.ok(JAW_CONTOUR_POINTS.length >= 7);
  assert.ok(CHIN_HEAD_CLIP_PATH.startsWith('polygon('));
  assert.ok(NECK_BELOW_JAW_CLIP_PATH.startsWith('polygon('));
  assert.ok(getJawContourY(0.5) * 512 >= 234 && getJawContourY(0.5) * 512 <= 242);
  assert.ok(Math.abs(getJawContourY(0.35) - getJawContourY(0.65)) * 512 <= 1);
  assert.ok(getJawContourY(0.35) < getJawContourY(0.5));
  for (const key of ['chokerRing', 'chokerHeart', 'chainLayeredCross', 'pendantBee', 'pendantCordStone'] as const) {
    const anchor = PS2_LAYER_ANCHORS[key];
    assert.ok(anchor.top >= 48.0, `${key} top=${anchor.top} should sit cleanly below jaw`);
    assert.ok(anchor.width <= 24.0, `${key} width=${anchor.width} should not flare onto cheeks`);
  }

  // 2. ALL 28 outfits over BOTH kitten-white.webp AND kitten-black.webp:
  //    0 protruding belly pixels on active torso rows, 0 floor holes above ankleY
  const ankleY = Math.floor(0.906 * 512); // 463
  for (const outfit of ALL_28_OUTFITS) {
    const raw = decodeRealSprite512(outfit.file);
    const aligned = alignRealSprite512(raw, outfit.coversFeet, outfit.alignTransform);
    const garment = new Uint8ClampedArray(aligned);
    extractGarmentPixelsBuffer(garment, baseGinger, 512, 512, outfit);

    for (const [baseName, baseBuf] of [
      ['kitten-white.webp', baseWhite],
      ['kitten-black.webp', baseBlack],
    ] as const) {
      const comp = compositeKittenWithGarmentBuffer(baseBuf, garment, 512, 512, outfit);

      // 0 floor holes above ankleY
      let floorHoles = 0;
      for (let y = 0; y < ankleY; y++) {
        const row = y * 512;
        for (let x = 0; x < 512; x++) {
          const p = (row + x) * 4;
          if (baseBuf[p + 3] === 255 && comp[p + 3] < 255) floorHoles++;
        }
      }
      assert.equal(floorHoles, 0, `${outfit.id} on ${baseName}: ${floorHoles} floor holes above y=${ankleY}`);

      // 0 protruding base belly/hip pixels where garment actively spans torso
      let protrudingBelly = 0;
      const fitted = fitGarmentToBodySilhouette(garment, baseBuf, 512, 512, outfit);
      for (let y = 325; y <= 392; y++) {
        const row = y * 512;
        if (baseBuf[(row + 256) * 4 + 3] < 24 || garment[(row + 256) * 4 + 3] < 128) continue;
        let bL = 256;
        while (bL > 164 && baseBuf[(row + bL - 1) * 4 + 3] >= 24) bL--;
        let bR = 256;
        while (bR < 348 && baseBuf[(row + bR + 1) * 4 + 3] >= 24) bR++;
        let gL = 256;
        while (gL > bL && garment[(row + gL - 1) * 4 + 3] >= 24) gL--;
        let gR = 256;
        while (gR < bR && garment[(row + gR + 1) * 4 + 3] >= 24) gR++;
        if (gR - gL + 1 < (bR - bL + 1) * 0.75) continue;
        for (let x = bL; x <= bR; x++) {
          const p = (row + x) * 4;
          if (baseBuf[p + 3] >= 200 && fitted[p + 3] < 24) protrudingBelly++;
        }
      }
      assert.equal(
        protrudingBelly,
        0,
        `${outfit.id} on ${baseName}: ${protrudingBelly} protruding belly pixels on active torso rows`,
      );
    }
  }

  // 3. graduation_dress gold crown badge (x=200..219, y=242..261): 100% opaque (0 holes!)
  {
    const raw = decodeRealSprite512('cat-graduation.webp');
    const g = new Uint8ClampedArray(raw);
    extractGarmentPixelsBuffer(g, baseGinger, 512, 512, {coversLegs: true, shortSleeves: true, coversFeet: false});
    let badgeOpaque = 0;
    let badgeHoles = 0;
    for (let y = 242; y <= 261; y++) {
      for (let x = 200; x <= 219; x++) {
        const p = (y * 512 + x) * 4;
        if (raw[p + 3] >= 128) {
          if (g[p + 3] >= 128) badgeOpaque++;
          else badgeHoles++;
        }
      }
    }
    assert.equal(badgeOpaque, 400, `graduation_dress gold badge expected 400 opaque px, got ${badgeOpaque}`);
    assert.equal(badgeHoles, 0, `graduation_dress gold badge had ${badgeHoles} interior holes`);
  }

  // 4. V-necks clean (0 orange V-neck px), xmas_sweater pale chin (0 px), yellow_vans_set ankles & toes
  for (const [id, file] of [
    ['outfit_biker_heart', 'outfit-biker-heart.webp'],
    ['black_zip_hoodie', 'cat-zip-hoodie.webp'],
    ['outfit_zemfira_hoodie', 'outfit-zemfira-hoodie.webp'],
    ['outfit_idontsmoke_sweater', 'outfit-idontsmoke-sweater.webp'],
    ['grey_longsleeve', 'cat-grey-longsleeve.webp'],
  ] as const) {
    const g = new Uint8ClampedArray(decodeRealSprite512(file));
    extractGarmentPixelsBuffer(g, baseGinger, 512, 512, {coversLegs: false, shortSleeves: false, coversFeet: false});
    let orangeV = 0;
    for (let y = 230; y <= 278; y++) {
      for (let x = 215; x <= 297; x++) {
        const p = (y * 512 + x) * 4;
        if (g[p + 3] >= 24 && g[p] > 110 && g[p] - g[p + 1] > 18 && g[p + 1] - g[p + 2] > 12 && g[p + 2] < 125) {
          orangeV++;
        }
      }
    }
    assert.equal(orangeV, 0, `${id} V-neck still has ${orangeV} orange fur pixels`);
  }

  {
    const g = new Uint8ClampedArray(decodeRealSprite512('cat-xmas-sweater.webp'));
    extractGarmentPixelsBuffer(g, baseGinger, 512, 512, {coversLegs: false, shortSleeves: false, coversFeet: false});
    let paleChin = 0;
    for (let y = 224; y <= 242; y++) {
      for (let x = 218; x <= 294; x++) {
        const p = (y * 512 + x) * 4;
        if (g[p + 3] >= 24 && g[p] > 185 && g[p + 1] > 185 && g[p + 2] > 175) paleChin++;
      }
    }
    assert.equal(paleChin, 0, `xmas_sweater still has ${paleChin} pale white chin-strip pixels`);
  }

  {
    const opts = {coversLegs: true, shortSleeves: true, coversFeet: true};
    const aligned = alignRealSprite512(decodeRealSprite512('cat-yellow-vans-set.webp'), true);
    const g = new Uint8ClampedArray(aligned);
    extractGarmentPixelsBuffer(g, baseGinger, 512, 512, opts);
    const compW = compositeKittenWithGarmentBuffer(baseWhite, g, 512, 512, opts);
    const compB = compositeKittenWithGarmentBuffer(baseBlack, g, 512, 512, opts);
    const slipperTopY = computeYellowSlipperTopY(aligned, 512, 512);

    // 1) Внутри силуэта ОБОИХ тапок-уточек (`y >= slipperTopY[x]`):
    //    0 прозрачных дыр и сохранены оранжевые клювы обеих уточек!
    let slipperHoles = 0;
    let leftBeakOrange = 0;
    let rightBeakOrange = 0;
    for (let x = 0; x < 512; x++) {
      const sTop = slipperTopY[x];
      if (sTop < 0) continue;
      for (let y = sTop; y < 512; y++) {
        const p = (y * 512 + x) * 4;
        if (aligned[p + 3] < 128) continue;
        if (g[p + 3] < 255) {
          slipperHoles++;
        } else {
          const [h, s] = rgbToHueSatLocal(g[p], g[p + 1], g[p + 2]);
          if (h >= 10 && h <= 40 && s >= 0.25 && g[p] >= 95 && g[p] > g[p + 1] + 10) {
            if (x < 256) leftBeakOrange++;
            else rightBeakOrange++;
          }
        }
      }
    }
    assert.equal(slipperHoles, 0, `yellow_vans_set had ${slipperHoles} transparent holes inside duck slippers`);
    assert.ok(leftBeakOrange >= 40, `yellow_vans_set left duck beak missing orange pixels: ${leftBeakOrange}`);
    assert.ok(rightBeakOrange >= 40, `yellow_vans_set right duck beak missing orange pixels: ${rightBeakOrange}`);

    // 2) В узком зазоре щиколоток СТРОГО выше `slipperTopY[x]`:
    //    0 оранжевых пикселей + чисто видны белые и чёрные родные щиколотки + 0 пальцев ниже y=464!
    let orangeAnkleAboveSlipper = 0;
    let whiteAnkle = 0;
    let blackAnkle = 0;
    let toesBelow464W = 0;
    let toesBelow464B = 0;
    for (let y = 438; y <= 462; y++) {
      for (let x = 150; x <= 362; x++) {
        if (slipperTopY[x] >= 0 && y >= slipperTopY[x]) continue;
        const p = (y * 512 + x) * 4;
        if (g[p + 3] >= 24) {
          const [h, s] = rgbToHueSatLocal(g[p], g[p + 1], g[p + 2]);
          if (h >= 12 && h <= 40 && s >= 0.22 && g[p] >= 55) orangeAnkleAboveSlipper++;
        } else if (baseWhite[p + 3] >= 200) {
          if (compW[p + 3] >= 200 && compW[p] === baseWhite[p] && compW[p + 1] === baseWhite[p + 1] && compW[p + 2] === baseWhite[p + 2]) {
            whiteAnkle++;
          }
          if (compB[p + 3] >= 200 && compB[p] === baseBlack[p] && compB[p + 1] === baseBlack[p + 1] && compB[p + 2] === baseBlack[p + 2]) {
            blackAnkle++;
          }
        }
      }
    }
    for (let y = 464; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const p = (y * 512 + x) * 4;
        if (compW[p + 3] >= 128 && g[p + 3] < 24) toesBelow464W++;
        if (compB[p + 3] >= 128 && g[p + 3] < 24) toesBelow464B++;
      }
    }
    assert.equal(
      orangeAnkleAboveSlipper,
      0,
      `yellow_vans_set still has ${orangeAnkleAboveSlipper} orange ankle pixels strictly above slipperTopY(x)`,
    );
    assert.ok(whiteAnkle >= 100, `yellow_vans_set native white ankles not visible: ${whiteAnkle}`);
    assert.ok(blackAnkle >= 100, `yellow_vans_set native black ankles not visible: ${blackAnkle}`);
    assert.equal(toesBelow464W, 0, `yellow_vans_set white toes below y=464: ${toesBelow464W}`);
    assert.equal(toesBelow464B, 0, `yellow_vans_set black toes below y=464: ${toesBelow464B}`);
  }

  // 5. Head accessories: 0 left-ear pink scrap on flower crown & 0 brown forehead shadows on all 3
  {
    const fc = new Uint8ClampedArray(decodeRealSprite512('acc-flower-crown.webp'));
    extractHeadAccessoryBuffer(fc, baseGinger, 512, 512);
    let leftEarScrap = 0;
    let brownForeheadBelowCrown = 0;
    for (let y = 65; y <= 92; y++) {
      for (let x = 135; x <= 178; x++) {
        const p = (y * 512 + x) * 4;
        if (fc[p + 3] >= 24 && fc[p] > 150 && fc[p] > fc[p + 1] + 20 && fc[p + 2] > 85) leftEarScrap++;
      }
    }
    for (let y = 116; y <= 136; y++) {
      for (let x = 185; x <= 325; x++) {
        const p = (y * 512 + x) * 4;
        if (fc[p + 3] >= 24 && fc[p] < 135 && fc[p] > fc[p + 1] + 8 && fc[p + 1] > fc[p + 2] + 4 && fc[p + 2] < 85) {
          brownForeheadBelowCrown++;
        }
      }
    }
    assert.equal(leftEarScrap, 0, `acc-flower-crown still has ${leftEarScrap} left-ear pink scrap pixels`);
    assert.equal(brownForeheadBelowCrown, 0, `acc-flower-crown still has ${brownForeheadBelowCrown} brown forehead shadow pixels`);
  }

  for (const file of ['acc-heart-headband.webp', 'acc-crown-1999.webp'] as const) {
    const h = new Uint8ClampedArray(decodeRealSprite512(file));
    extractHeadAccessoryBuffer(h, baseGinger, 512, 512);
    let brownForehead = 0;
    for (let y = 102; y <= 136; y++) {
      for (let x = 185; x <= 325; x++) {
        const p = (y * 512 + x) * 4;
        if (h[p + 3] >= 24 && h[p] < 135 && h[p] > h[p + 1] + 8 && h[p + 1] > h[p + 2] + 4 && h[p + 2] < 85) {
          brownForehead++;
        }
      }
    }
    assert.equal(brownForehead, 0, `${file} still has ${brownForehead} brown forehead shadow pixels`);
  }
});





