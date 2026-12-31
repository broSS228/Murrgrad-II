import assert from 'node:assert/strict';
import test from 'node:test';
import {ASSETS, PS2_LAYER_ANCHORS} from '../config/assets';
import {
  formatPolaroidDateStamp,
  resolvePhotoBoothLayerPlan,
} from './photoBoothRenderer';

test('Photo Booth resolves real chokers (heart_choker & spike_choker) with exact PS2_LAYER_ANCHORS', () => {
  const heart = resolvePhotoBoothLayerPlan(
    {neck: 'heart_choker'},
    {furPresetId: 'ginger', customFurColor: null},
    false,
  );
  assert.ok(heart.choker, 'heart_choker must resolve');
  assert.equal(heart.choker.src, ASSETS.items.heart_choker);
  assert.equal(heart.choker.topPct, PS2_LAYER_ANCHORS.chokerHeart.top);
  assert.equal(heart.choker.widthPct, PS2_LAYER_ANCHORS.chokerHeart.width);

  const ring = resolvePhotoBoothLayerPlan(
    {neck: 'spike_choker'},
    {furPresetId: 'ginger', customFurColor: null},
    false,
  );
  assert.ok(ring.choker, 'spike_choker must resolve');
  assert.equal(ring.choker.src, ASSETS.items.spike_choker);
  assert.equal(ring.choker.topPct, PS2_LAYER_ANCHORS.chokerRing.top);
});

test('Photo Booth resolves all 4 real glasses sprites and hides face/neck accessories on back view', () => {
  const ids = [
    ['y2k_glasses', ASSETS.items.y2k_glasses, PS2_LAYER_ANCHORS.y2kGlasses],
    ['glasses_pink_y2k', ASSETS.items.glasses_pink_y2k, PS2_LAYER_ANCHORS.glassesPinkY2k],
    ['glasses_round_red', ASSETS.items.glasses_round_red, PS2_LAYER_ANCHORS.glassesRoundRed],
    ['glasses_square_black', ASSETS.items.glasses_square_black, PS2_LAYER_ANCHORS.glassesSquareBlack],
  ] as const;

  for (const [id, expectedSrc, expectedAnchor] of ids) {
    const plan = resolvePhotoBoothLayerPlan(
      {face: id},
      {furPresetId: 'ginger', customFurColor: null},
      false,
    );
    assert.ok(plan.glasses, `${id} must resolve to real glasses sprite`);
    assert.equal(plan.glasses.src, expectedSrc);
    assert.equal(plan.glasses.topPct, expectedAnchor.top);
    assert.equal(plan.glasses.widthPct, expectedAnchor.width);
  }

  const backPlan = resolvePhotoBoothLayerPlan(
    {face: 'y2k_glasses', neck: 'heart_choker'},
    {furPresetId: 'ginger', customFurColor: null},
    true,
  );
  assert.equal(backPlan.glasses, null);
  assert.equal(backPlan.choker, null);
});

test('Photo Booth resolves real 3D aura sprites for mythic_prism_aura and mythic_holo_crystal', () => {
  const prism = resolvePhotoBoothLayerPlan(
    {special: 'mythic_prism_aura'},
    {furPresetId: 'ginger', customFurColor: null},
    false,
  );
  assert.equal(prism.auraBackSrc, ASSETS.items.mythic_prism_aura);
  assert.equal(prism.auraFrontSrc, null);

  const crystal = resolvePhotoBoothLayerPlan(
    {special: 'mythic_holo_crystal'},
    {furPresetId: 'ginger', customFurColor: null},
    false,
  );
  assert.equal(crystal.auraFrontSrc, ASSETS.items.mythic_holo_crystal);
  assert.equal(crystal.auraBackSrc, null);
});

test('Photo Booth renders Thrasher Racing back view as kitten back + isolated back sweatshirt overlay', () => {
  const gingerBack = resolvePhotoBoothLayerPlan(
    {top: 'thrasher_racing'},
    {furPresetId: 'ginger', customFurColor: null},
    true,
  );
  assert.equal(gingerBack.usesBackGarmentOverlay, true);
  assert.equal(gingerBack.useRealGingerBackSprite, true);
  assert.equal(gingerBack.mirrorBaseBody, false);
  assert.ok(gingerBack.backGarmentOverlay);
  assert.equal(gingerBack.backGarmentOverlay.src, ASSETS.items.thrasher_racing_back);
  assert.equal(gingerBack.backGarmentOverlay.topPct, PS2_LAYER_ANCHORS.thrasherRacingBack.top);
  assert.equal(gingerBack.backGarmentOverlay.widthPct, PS2_LAYER_ANCHORS.thrasherRacingBack.width);

  const blackBack = resolvePhotoBoothLayerPlan(
    {top: 'thrasher_racing'},
    {furPresetId: 'black', customFurColor: null},
    true,
  );
  assert.equal(blackBack.usesBackGarmentOverlay, true);
  assert.equal(blackBack.useRealGingerBackSprite, false);
  assert.equal(blackBack.mirrorBaseBody, true);
  assert.ok(blackBack.backGarmentOverlay);
});

test('Photo Booth always composites ВЕРХ tops via extractedGarment + head/chin clip over user fur (striped_outfit, biker_jacket, pink_sweater, y2k_street_set)', () => {
  for (const topId of ['striped_outfit', 'biker_jacket', 'pink_sweater', 'y2k_street_set']) {
    const plan = resolvePhotoBoothLayerPlan(
      {top: topId},
      {furPresetId: 'black', customFurColor: null},
      false,
    );
    assert.ok(plan.extractedGarment, `${topId} must render as extracted garment over base fur`);
    assert.equal(plan.extractedGarment.id, topId);
    assert.equal(plan.shouldClipHeadChin, true, `${topId} must clip base kitten chin over collar`);
    assert.equal(plan.usesBackGarmentOverlay, false);
  }
});

test('formatPolaroidDateStamp formats valid dates as DD.MM.YYYY', () => {
  assert.equal(formatPolaroidDateStamp(new Date(2026, 2, 8, 12, 0, 0)), '08.03.2026');
  assert.equal(formatPolaroidDateStamp(new Date(2026, 11, 31, 23, 59, 0)), '31.12.2026');
});

