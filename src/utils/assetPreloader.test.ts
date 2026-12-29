import assert from 'node:assert/strict';
import test from 'node:test';
import {PS2_STATIC_ASSETS} from '../config/assets';
import {getAssetGroupUrls, getCriticalBootAssets} from './assetPreloader';

test('getCriticalBootAssets returns strictly minimal active-room subset, not all 61 assets', () => {
  const defaultCritical = getCriticalBootAssets({
    activeRoom: 'marina',
    activeEventTheme: 'default',
    isNight: false,
    furPresetId: 'ginger',
    equipped: {},
  });

  assert.ok(defaultCritical.length <= 10, `Expected <= 10 critical assets, got ${defaultCritical.length}`);
  assert.equal(defaultCritical[0], PS2_STATIC_ASSETS.kittenGinger);
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.catTurn45));
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.catTurn90));
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.catTurn135));
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.catTurn180));
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.roomMarina));
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.decorTeddyBear));
  assert.ok(defaultCritical.includes(PS2_STATIC_ASSETS.polaroid1));
  assert.ok(!defaultCritical.includes(PS2_STATIC_ASSETS.roomBoy));
  assert.ok(!defaultCritical.includes(PS2_STATIC_ASSETS.fridgeBg));
  assert.ok(!defaultCritical.includes(PS2_STATIC_ASSETS.wardrobeStage));
});

test('getCriticalBootAssets includes active coat, holiday room backdrop, and equipped items only', () => {
  const march8Critical = getCriticalBootAssets({
    activeRoom: 'catboy',
    activeEventTheme: 'march8',
    isNight: true,
    furPresetId: 'black',
    equipped: {
      top: 'thrasher_racing',
      face: 'y2k_glasses',
    },
  });

  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.kittenGinger));
  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.kittenBlack));
  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.roomBoyMarch8));
  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.itemTulipPs1));
  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.catThrasher));
  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.thrasherRacingBack));
  assert.ok(march8Critical.includes(PS2_STATIC_ASSETS.y2kGlasses));
  assert.ok(!march8Critical.includes(PS2_STATIC_ASSETS.roomMarinaMarch8));
  assert.ok(!march8Critical.includes(PS2_STATIC_ASSETS.catBiker));
});

test('getAssetGroupUrls covers fridge, wardrobe, games, rooms, and all 3 holiday groups', () => {
  const fridge = getAssetGroupUrls('fridge');
  const wardrobe = getAssetGroupUrls('wardrobe');
  const newyear = getAssetGroupUrls('newyear');
  const valentine = getAssetGroupUrls('valentine');
  const march8 = getAssetGroupUrls('march8');
  const all = getAssetGroupUrls('all');

  assert.ok(fridge.includes(PS2_STATIC_ASSETS.fridgeBg));
  assert.equal(fridge.length, 13); // 1 fridge bg + 12 foods
  assert.ok(wardrobe.includes(PS2_STATIC_ASSETS.wardrobeStage));
  assert.ok(wardrobe.includes(PS2_STATIC_ASSETS.catThrasher));
  assert.ok(newyear.includes(PS2_STATIC_ASSETS.roomMarinaNewYear));
  assert.ok(newyear.includes(PS2_STATIC_ASSETS.giftNyGold));
  assert.ok(valentine.includes(PS2_STATIC_ASSETS.roomBoyValentine));
  assert.ok(valentine.includes(PS2_STATIC_ASSETS.itemValentineBox));
  assert.ok(march8.includes(PS2_STATIC_ASSETS.roomMarinaMarch8));
  assert.ok(march8.includes(PS2_STATIC_ASSETS.itemTulipPs1));
  assert.ok(all.length >= 55, `Expected full background pool >= 55 assets, got ${all.length}`);
});
