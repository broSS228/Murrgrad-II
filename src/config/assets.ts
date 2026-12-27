import blackCapImg from '../assets/images/black-cap.png';
import catAdidasTrackImg from '../assets/images/cat-adidas-track.png';
import catBikerImg from '../assets/images/cat-biker.png';
import catFlannelImg from '../assets/images/cat-flannel.png';
import catGraduationImg from '../assets/images/cat-graduation.png';
import catGreyLongsleeveImg from '../assets/images/cat-grey-longsleeve.png';
import catPinkSweaterImg from '../assets/images/cat-pink-sweater.png';
import catRedAdidasImg from '../assets/images/cat-red-adidas.png';
import catRussiaTeeImg from '../assets/images/cat-russia-tee.png';
import catStripedOutfitImg from '../assets/images/cat-striped-outfit.png';
import catThrasherImg from '../assets/images/cat-thrasher.png';
import catXmasPajamaImg from '../assets/images/cat-xmas-pajama.png';
import catXmasSweaterImg from '../assets/images/cat-xmas-sweater.png';
import catY2kStreetImg from '../assets/images/cat-y2k-street.png';
import catYellowVansSetImg from '../assets/images/cat-yellow-vans-set.png';
import catZipHoodieImg from '../assets/images/cat-zip-hoodie.png';
import chainLayeredCrossImg from '../assets/images/chain-layered-cross.png';
import chokerHeartImg from '../assets/images/choker-heart.png';
import chokerRingImg from '../assets/images/choker-ring.png';
import earringCrossImg from '../assets/images/earring-cross.png';
import foodBurgerImg from '../assets/images/food-burger.png';
import foodCheeseSticksImg from '../assets/images/food-cheese-sticks.png';
import foodChipsImg from '../assets/images/food-chips.png';
import foodChupachupsImg from '../assets/images/food-chupachups.png';
import foodEnergyImg from '../assets/images/food-energy-1.png';
import foodFriesImg from '../assets/images/food-fries.png';
import foodHariboImg from '../assets/images/food-haribo-1.png';
import foodMilkaImg from '../assets/images/food-milka-1.png';
import foodMojitoImg from '../assets/images/food-mojito.png';
import foodPelmeniPlainImg from '../assets/images/food-pelmeni-plain.png';
import foodPelmeniSourcreamImg from '../assets/images/food-pelmeni-sourcream-1.png';
import foodPockyImg from '../assets/images/food-pocky.png';
import fridgeBgPs1Img from '../assets/images/fridge-bg-ps1-1.png';
import giftNyGoldImg from '../assets/images/gift-ny-gold.png';
import giftNyPurpleImg from '../assets/images/gift-ny-purple.png';
import giftNyRedImg from '../assets/images/gift-ny-red.png';
import glassesPinkY2kImg from '../assets/images/glasses-pink-y2k.png';
import glassesRoundRedImg from '../assets/images/glasses-round-red.png';
import glassesSquareBlackImg from '../assets/images/glasses-square-black.png';
import itemTulipPs1Img from '../assets/images/item-tulip-ps1.png';
import itemValentineBoxImg from '../assets/images/item-valentine-box.png';
import kittenBlackImg from '../assets/images/kitten-black.png';
import kittenGingerImg from '../assets/images/kitten-ginger.png';
import kittenGreyImg from '../assets/images/kitten-grey.png';
import kittenSiameseImg from '../assets/images/kitten-siamese.png';
import kittenSleepImg from '../assets/images/kitten-sleep.png';
import kittenWhiteImg from '../assets/images/kitten-white.png';
import pendantBeeImg from '../assets/images/pendant-bee.png';
import pendantCordStoneImg from '../assets/images/pendant-cord-stone.png';
import roomBoyMarch8Img from '../assets/images/room-boy-march8.jpg';
import roomBoyNewYearImg from '../assets/images/room-boy-newyear.jpg';
import roomBoyImg from '../assets/images/room-boy-ps1.png';
import roomBoyValentineImg from '../assets/images/room-boy-valentine.jpg';
import roomMarinaMarch8Img from '../assets/images/room-marina-march8.jpg';
import roomMarinaNewYearImg from '../assets/images/room-marina-newyear.jpg';
import roomMarinaImg from '../assets/images/room-marina-ps1.png';
import roomMarinaValentineImg from '../assets/images/room-marina-valentine.jpg';
import thrasherRacingBackImg from '../assets/images/thrasher-racing-back.png';
import wardrobeStagePs1Img from '../assets/images/wardrobe-stage-ps1.png';
import winterBeanieImg from '../assets/images/winter-beanie.png';
import y2kGlassesImg from '../assets/images/y2k-glasses.png';
import type {EquippedItems, LayerCalibrationMap} from '../game/gameLogic';
import type {EventThemeId} from '../game/newYearEvent';

/**
 * Централизованный конфиг графики и звуков «Муррграда» (ретро-стиль PS1/PS2 low-poly 3D).
 *
 * Все ключевые ретро-ассеты подключены напрямую через статические ES-импорты из `src/assets/images/`:
 * - 5 реальных окрасов котёнка с идентичным силуэтом:
 *   `kitten-ginger.png`, `kitten-black.png`, `kitten-white.png`, `kitten-grey.png`, `kitten-siamese.png`
 * - 6 полных 3D-моделей котёнка в одежде (для попиксельной Canvas-вырезки на любой окрас):
 *   `cat-thrasher.png`, `cat-zip-hoodie.png`, `cat-biker.png`,
 *   `cat-flannel.png`, `cat-pink-sweater.png`, `cat-y2k-street.png`
 * - `kitten-sleep.png` — спящий калачиком котёнок для сна на кровати
 * - `room-marina-ps1.png` / `room-boy-ps1.png` — пиксельные PS1-комнаты с широким паркетом
 * - Реальные PS1-аксессуары: `choker-ring.png`, `choker-heart.png`, `earring-cross.png`,
 *   `y2k-glasses.png`, `winter-beanie.png`, `black-cap.png`
 */

export type RoomAssetKey = 'marina' | 'catboy';
export type KittenEmotionKey = 'normal' | 'happy' | 'sleep' | 'eat' | 'sulky' | 'hyper';

export const PS2_STATIC_ASSETS = {
  kittenIdle: kittenGingerImg,
  kittenGinger: kittenGingerImg,
  kittenBlack: kittenBlackImg,
  kittenWhite: kittenWhiteImg,
  kittenGrey: kittenGreyImg,
  kittenSiamese: kittenSiameseImg,
  kittenSleep: kittenSleepImg,
  roomMarina: roomMarinaImg,
  roomBoy: roomBoyImg,
  roomMarinaNewYear: roomMarinaNewYearImg,
  roomBoyNewYear: roomBoyNewYearImg,
  roomMarinaValentine: roomMarinaValentineImg,
  roomBoyValentine: roomBoyValentineImg,
  itemValentineBox: itemValentineBoxImg,
  roomMarinaMarch8: roomMarinaMarch8Img,
  roomBoyMarch8: roomBoyMarch8Img,
  itemTulipPs1: itemTulipPs1Img,
  giftNyRed: giftNyRedImg,
  giftNyPurple: giftNyPurpleImg,
  giftNyGold: giftNyGoldImg,
  catThrasher: catThrasherImg,
  catZipHoodie: catZipHoodieImg,
  catBiker: catBikerImg,
  catFlannel: catFlannelImg,
  catPinkSweater: catPinkSweaterImg,
  catY2kStreet: catY2kStreetImg,
  catRussiaTee: catRussiaTeeImg,
  catStripedOutfit: catStripedOutfitImg,
  catGreyLongsleeve: catGreyLongsleeveImg,
  catAdidasTrack: catAdidasTrackImg,
  catYellowVansSet: catYellowVansSetImg,
  catXmasSweater: catXmasSweaterImg,
  catXmasPajama: catXmasPajamaImg,
  catRedAdidas: catRedAdidasImg,
  catGraduation: catGraduationImg,
  thrasherRacingFront: catThrasherImg,
  thrasherRacingBack: thrasherRacingBackImg,
  chokerRing: chokerRingImg,
  chokerHeart: chokerHeartImg,
  chainLayeredCross: chainLayeredCrossImg,
  pendantBee: pendantBeeImg,
  pendantCordStone: pendantCordStoneImg,
  earringCross: earringCrossImg,
  y2kGlasses: y2kGlassesImg,
  glassesPinkY2k: glassesPinkY2kImg,
  glassesRoundRed: glassesRoundRedImg,
  glassesSquareBlack: glassesSquareBlackImg,
  winterBeanie: winterBeanieImg,
  blackCap: blackCapImg,
  fridgeBg: fridgeBgPs1Img,
  foodPelmeniSourcream: foodPelmeniSourcreamImg,
  foodPelmeniPlain: foodPelmeniPlainImg,
  foodBurger: foodBurgerImg,
  foodFries: foodFriesImg,
  foodCheeseSticks: foodCheeseSticksImg,
  foodChips: foodChipsImg,
  foodMilka: foodMilkaImg,
  foodHaribo: foodHariboImg,
  foodEnergy: foodEnergyImg,
  foodMojito: foodMojitoImg,
  foodPocky: foodPockyImg,
  foodChupachups: foodChupachupsImg,
  wardrobeStage: wardrobeStagePs1Img,
} as const;

export interface FittedGarmentConfig {
  id: string;
  dressedSrc: string;
  backSrc?: string;
  coversLegs: boolean;
  shortSleeves?: boolean;
  coversFeet?: boolean;
}

/**
 * Карта 15 полных 3D-образов одежды для попиксельной Canvas-вырезки (`extractFittedGarment`).
 * Также включает алиасы старых ID (`black_zip`, `oversize_sweater`) для обратной совместимости сейвов.
 */
export const FITTED_GARMENTS: Record<string, FittedGarmentConfig> = {
  thrasher_racing: {
    id: 'thrasher_racing',
    dressedSrc: catThrasherImg,
    backSrc: thrasherRacingBackImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  black_zip_hoodie: {
    id: 'black_zip_hoodie',
    dressedSrc: catZipHoodieImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  black_zip: {
    id: 'black_zip_hoodie',
    dressedSrc: catZipHoodieImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  biker_jacket: {
    id: 'biker_jacket',
    dressedSrc: catBikerImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  plaid_flannel: {
    id: 'plaid_flannel',
    dressedSrc: catFlannelImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  pink_sweater: {
    id: 'pink_sweater',
    dressedSrc: catPinkSweaterImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  oversize_sweater: {
    id: 'pink_sweater',
    dressedSrc: catPinkSweaterImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  y2k_street_set: {
    id: 'y2k_street_set',
    dressedSrc: catY2kStreetImg,
    coversLegs: true,
    shortSleeves: false,
    coversFeet: false,
  },
  russia_tee: {
    id: 'russia_tee',
    dressedSrc: catRussiaTeeImg,
    coversLegs: false,
    shortSleeves: true,
    coversFeet: false,
  },
  striped_outfit: {
    id: 'striped_outfit',
    dressedSrc: catStripedOutfitImg,
    coversLegs: true,
    shortSleeves: true,
    coversFeet: false,
  },
  grey_longsleeve: {
    id: 'grey_longsleeve',
    dressedSrc: catGreyLongsleeveImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  adidas_track: {
    id: 'adidas_track',
    dressedSrc: catAdidasTrackImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  yellow_vans_set: {
    id: 'yellow_vans_set',
    dressedSrc: catYellowVansSetImg,
    coversLegs: true,
    shortSleeves: true,
    coversFeet: true,
  },
  xmas_sweater: {
    id: 'xmas_sweater',
    dressedSrc: catXmasSweaterImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  xmas_pajama: {
    id: 'xmas_pajama',
    dressedSrc: catXmasPajamaImg,
    coversLegs: true,
    shortSleeves: false,
    coversFeet: false,
  },
  red_adidas: {
    id: 'red_adidas',
    dressedSrc: catRedAdidasImg,
    coversLegs: false,
    shortSleeves: false,
    coversFeet: false,
  },
  graduation_dress: {
    id: 'graduation_dress',
    dressedSrc: catGraduationImg,
    coversLegs: true,
    shortSleeves: true,
    coversFeet: false,
  },
};

export function getFittedGarmentConfig(itemId?: string): FittedGarmentConfig | null {
  if (!itemId) return null;
  return FITTED_GARMENTS[itemId] ?? null;
}

const BUNDLED_SRC_SET = new Set<string>(Object.values(PS2_STATIC_ASSETS));

export function isBundledAsset(src: string): boolean {
  return BUNDLED_SRC_SET.has(src);
}

export const DEFAULT_ROOM_IMAGES: Record<RoomAssetKey, string> = {
  marina: roomMarinaImg,
  catboy: roomBoyImg,
};

export const NEW_YEAR_ROOM_IMAGES: Record<RoomAssetKey, string> = {
  marina: roomMarinaNewYearImg,
  catboy: roomBoyNewYearImg,
};

export const VALENTINE_ROOM_IMAGES: Record<RoomAssetKey, string> = {
  marina: roomMarinaValentineImg,
  catboy: roomBoyValentineImg,
};

export const VALENTINE_BOX_IMAGE = itemValentineBoxImg;

export const MARCH8_ROOM_IMAGES: Record<RoomAssetKey, string> = {
  marina: roomMarinaMarch8Img,
  catboy: roomBoyMarch8Img,
};

export const MARCH8_TULIP_IMAGE = itemTulipPs1Img;

export const NY_GIFT_BOX_IMAGES = {
  red: giftNyRedImg,
  purple: giftNyPurpleImg,
  gold: giftNyGoldImg,
} as const;

/**
 * Координаты кровати в каждой комнате для плавной анимации похода котёнка спать.
 */
export const BED_SPOTS: Record<RoomAssetKey, {left: string; bottom: string; scale: number}> = {
  marina: {left: '77%', bottom: '33%', scale: 0.39},
  catboy: {left: '75%', bottom: '35%', scale: 0.44},
};

/**
 * Базовые координаты слоёв на квадратном холсте лоу-поли PS2-котёнка (в %).
 * Пользователь может точно подстраивать их в Шкафу («Подгонка слоёв»).
 */
export const PS2_LAYER_ANCHORS = {
  leftEye: {left: 41.5, top: 31, size: 7.4},
  rightEye: {left: 58.5, top: 31, size: 7.4},
  thrasherRacing: {left: 50, top: 50, width: 100},
  thrasherRacingBack: {left: 50, top: 62, width: 58},
  chokerRing: {left: 50, top: 46.8, width: 24},
  chokerHeart: {left: 50, top: 47.0, width: 24},
  chainLayeredCross: {left: 50, top: 53.5, width: 25},
  pendantBee: {left: 50, top: 47.0, width: 26},
  pendantCordStone: {left: 50, top: 49.5, width: 23.5},
  earringCross: {leftX: 31.2, rightX: 68.8, top: 21, width: 7.5},
  y2kGlasses: {left: 50, top: 31.8, width: 35},
  glassesPinkY2k: {left: 50, top: 31.6, width: 34},
  glassesRoundRed: {left: 50, top: 31.8, width: 34},
  glassesSquareBlack: {left: 50, top: 31.8, width: 36},
  winterBeanie: {left: 50, top: 15.2, width: 31.5},
  blackCap: {left: 50, top: 14.2, width: 35},
} as const;

export const DEFAULT_LAYER_CALIBRATION: LayerCalibrationMap = {
  eyes: {x: 0, y: 0, scale: 1},
  top: {x: 0, y: 0, scale: 1},
  neck: {x: 0, y: 0, scale: 1},
  ears: {x: 0, y: 0, scale: 1},
  face: {x: 0, y: 0, scale: 1},
  head: {x: 0, y: 0, scale: 1},
};

export interface FurPreset {
  id: string;
  label: string;
  swatch: string;
  sprite: string;
  /** Цвет век для живого моргания, точно попадающий в тон шерсти */
  eyelidColor: string;
  /** Всегда 'none' для 5 реальных PNG-окрасов (никакого грязного hue-rotate!) */
  filter: string;
  /** Мягкая тональная подстройка для универсального спрайта сна kitten-sleep.png */
  sleepFilter: string;
}

export const FUR_PRESETS: FurPreset[] = [
  {
    id: 'ginger',
    label: 'Рыжий оригинал',
    swatch: '#E7A96D',
    sprite: kittenGingerImg,
    eyelidColor: '#D99352',
    filter: 'none',
    sleepFilter: 'none',
  },
  {
    id: 'black',
    label: 'Чёрная пантера',
    swatch: '#231D2B',
    sprite: kittenBlackImg,
    eyelidColor: '#2A2433',
    filter: 'none',
    sleepFilter: 'saturate(0.16) brightness(0.46) contrast(1.26)',
  },
  {
    id: 'white',
    label: 'Снежно-белый',
    swatch: '#F8FAFC',
    sprite: kittenWhiteImg,
    eyelidColor: '#E4DDD6',
    filter: 'none',
    sleepFilter: 'saturate(0.08) brightness(1.24) contrast(1.04)',
  },
  {
    id: 'grey',
    label: 'Серый британец',
    swatch: '#94A3B8',
    sprite: kittenGreyImg,
    eyelidColor: '#8C919B',
    filter: 'none',
    sleepFilter: 'saturate(0.12) brightness(0.86) contrast(1.08)',
  },
  {
    id: 'siamese',
    label: 'Сиамский крем',
    swatch: '#F3DFC1',
    sprite: kittenSiameseImg,
    eyelidColor: '#E6D2B5',
    filter: 'none',
    sleepFilter: 'saturate(0.42) brightness(1.12) contrast(0.98)',
  },
];

export interface CustomFurColorPreset {
  id: string;
  label: string;
  hex: string;
}

/**
 * Дополнительные пастельные оттенки для кэшированной Canvas-перекраски из `kitten-white.png`
 * (multiply 65% только по шерсти, розовый носик, ушки и глаза всегда остаются чистыми).
 */
export const CUSTOM_FUR_COLOR_PRESETS: CustomFurColorPreset[] = [
  {id: 'lavender', label: 'Лаванда', hex: '#C084FC'},
  {id: 'strawberry', label: 'Клубника', hex: '#F9A8D4'},
  {id: 'mint', label: 'Мята', hex: '#6EE7B7'},
  {id: 'sky', label: 'Небо', hex: '#7DD3FC'},
  {id: 'peach', label: 'Персик', hex: '#FDBA74'},
];

const LEGACY_FUR_ID_MAP: Record<string, string> = {
  panther: 'black',
  snow: 'white',
  smoke: 'grey',
  cream: 'siamese',
  lilac: 'white',
  sakura: 'white',
};

export function normalizeFurPresetId(id: string): string {
  const mapped = LEGACY_FUR_ID_MAP[id] ?? id;
  return FUR_PRESETS.some((f) => f.id === mapped) ? mapped : 'ginger';
}

export interface EyeColorPreset {
  id: string;
  label: string;
  hex: string;
  glow: string;
}

export const EYE_COLOR_PRESETS: EyeColorPreset[] = [
  {id: 'purple', label: 'Фиолет', hex: '#A855F7', glow: 'rgba(192, 132, 252, 0.9)'},
  {id: 'emerald', label: 'Изумруд', hex: '#10B981', glow: 'rgba(52, 211, 153, 0.9)'},
  {id: 'sky', label: 'Неон-лёд', hex: '#38BDF8', glow: 'rgba(56, 189, 248, 0.9)'},
  {id: 'amber', label: 'Янтарь', hex: '#F59E0B', glow: 'rgba(251, 191, 36, 0.9)'},
  {id: 'pink', label: 'Розовый', hex: '#EC4899', glow: 'rgba(244, 114, 182, 0.9)'},
  {id: 'garnet', label: 'Гранат', hex: '#E11D48', glow: 'rgba(251, 113, 133, 0.92)'},
];

export function getFurPreset(id: string): FurPreset {
  const normalized = normalizeFurPresetId(id);
  return FUR_PRESETS.find((f) => f.id === normalized) ?? FUR_PRESETS[0];
}

export function getEyePreset(id: string): EyeColorPreset {
  return EYE_COLOR_PRESETS.find((e) => e.id === id) ?? EYE_COLOR_PRESETS[0];
}

export const ASSETS = {
  rooms: {
    marina: {
      photo: roomMarinaImg,
      newyear: roomMarinaNewYearImg,
      valentine: roomMarinaValentineImg,
      march8: roomMarinaMarch8Img,
      day: '/assets/rooms/marina_day.png',
      night: '/assets/rooms/marina_night.png',
    },
    catboy: {
      photo: roomBoyImg,
      newyear: roomBoyNewYearImg,
      valentine: roomBoyValentineImg,
      march8: roomBoyMarch8Img,
      day: '/assets/rooms/catboy_day.png',
      night: '/assets/rooms/catboy_night.png',
    },
  },
  gifts: {
    red: giftNyRedImg,
    purple: giftNyPurpleImg,
    gold: giftNyGoldImg,
    valentineBox: itemValentineBoxImg,
    march8Tulip: itemTulipPs1Img,
  },
  /**
   * Базовые ретро PS2-спрайты котёнка (прямые ES-импорты) + опциональные эмоции из `public/assets/`.
   */
  kitten: {
    idle: kittenGingerImg,
    normal: kittenGingerImg,
    happy: '/assets/kitten-happy.png',
    sleep: kittenSleepImg,
    eat: '/assets/kitten-eat.png',
    sulky: '/assets/kitten-grumpy.png',
    grumpy: '/assets/kitten-grumpy.png',
    hyper: '/assets/kitten-happy.png',
    cap: '/assets/kitten-cap.png',
    meme: '/assets/kitten-meme.png',
    thrasher: '/assets/kitten-thrasher.png',
  },
  /**
   * Полные PNG-образы котёнка в конкретной одежде (если пользователь сам положил их в `public/assets/`).
   */
  kittenOutfits: {
    thrasher_hoodie: '/assets/kitten-thrasher.png',
    winter_beanie: '/assets/kitten-cap.png',
    oversize_sweater: '/assets/kitten-sweater.png',
    black_zip: '/assets/kitten-zip.png',
    cat_crown: '/assets/kitten-crown.png',
    y2k_glasses: '/assets/kitten-glasses.png',
    heart_choker: '/assets/kitten-choker.png',
    garnet_ring: '/assets/kitten-ring.png',
    marina_item_1: '/assets/kitten-marina-1.png',
    marina_item_2: '/assets/kitten-marina-2.png',
    marina_item_3: '/assets/kitten-marina-3.png',
  } as Record<string, string>,
  pets: {
    doggy: '/assets/pets/doggy.png',
  },
  fridge: {
    bg: fridgeBgPs1Img,
  },
  wardrobe: {
    stageBg: wardrobeStagePs1Img,
  },
  food: {
    pelmeni: foodPelmeniPlainImg,
    pelmeni_smetana: foodPelmeniSourcreamImg,
    haribo: foodHariboImg,
    milka: foodMilkaImg,
    energy_drink: foodEnergyImg,
    strawberry_mojito: foodMojitoImg,
    cheese_sticks: foodCheeseSticksImg,
    burger: foodBurgerImg,
    fries: foodFriesImg,
    chupa_chups: foodChupachupsImg,
    pocky: foodPockyImg,
    lays: foodChipsImg,
  },
  /**
   * Отдельные PNG-накладки гардероба и декора.
   * Ретро PS2-вещи подключены прямыми ES-импортами!
   */
  items: {
    thrasher_racing: catThrasherImg,
    thrasher_racing_back: thrasherRacingBackImg,
    black_zip_hoodie: catZipHoodieImg,
    biker_jacket: catBikerImg,
    plaid_flannel: catFlannelImg,
    pink_sweater: catPinkSweaterImg,
    y2k_street_set: catY2kStreetImg,
    russia_tee: catRussiaTeeImg,
    striped_outfit: catStripedOutfitImg,
    grey_longsleeve: catGreyLongsleeveImg,
    adidas_track: catAdidasTrackImg,
    yellow_vans_set: catYellowVansSetImg,
    xmas_sweater: catXmasSweaterImg,
    xmas_pajama: catXmasPajamaImg,
    red_adidas: catRedAdidasImg,
    graduation_dress: catGraduationImg,
    cross_earrings: earringCrossImg,
    heart_choker: chokerHeartImg,
    spike_choker: chokerRingImg,
    chain_layered_cross: chainLayeredCrossImg,
    pendant_bee: pendantBeeImg,
    pendant_cord_stone: pendantCordStoneImg,
    winter_beanie: winterBeanieImg,
    black_cap: blackCapImg,
    y2k_glasses: y2kGlassesImg,
    glasses_pink_y2k: glassesPinkY2kImg,
    glasses_round_red: glassesRoundRedImg,
    glasses_square_black: glassesSquareBlackImg,
    decor_tupa_mi_sticker: '/assets/items/decor_tupa_mi_sticker.png',
    decor_plush_bear: '/assets/items/decor_plush_bear.png',
    decor_neon_heart: '/assets/items/decor_neon_heart.png',
    decor_vinyl_poster: '/assets/items/decor_vinyl_poster.png',
    decor_star_garland: '/assets/items/decor_star_garland.png',
    decor_garnet_lamp: '/assets/items/decor_garnet_lamp.png',
  },
  audio: {
    sfx: {
      purr: '/audio/purr.mp3',
      bark: '/audio/bark.mp3',
      chomp: '/audio/chomp.mp3',
      coin: '/audio/coin.mp3',
      click: '/audio/click.mp3',
      hyper: '/audio/hyper.mp3',
      heart: '/audio/heart.mp3',
      tick: '/audio/tick.mp3',
      win: '/audio/win.mp3',
    },
    tracks: {
      track1: '/audio/track1.mp3',
      track2: '/audio/track2.mp3',
      track3: '/audio/track3.mp3',
      track4: '/audio/track4.mp3',
      track5: '/audio/track5.mp3',
      track6: '/audio/track6.mp3',
    },
  },
} as const;

export type ItemAssetId = keyof typeof ASSETS.items;

export interface KittenCustomSlotOption {
  key: string;
  label: string;
  fileHint: string;
}

export const KITTEN_CUSTOM_SLOTS: KittenCustomSlotOption[] = [
  {key: 'idle', label: 'Базовый котёнок (idle)', fileHint: '/assets/kitten-idle.png'},
  {key: 'thrasher_racing', label: 'В Thrasher Racing', fileHint: '/assets/kitten-thrasher-racing.png'},
  {key: 'winter_beanie', label: 'В зимней шапке', fileHint: '/assets/kitten-cap.png'},
  {key: 'black_cap', label: 'В чёрной кепке назад', fileHint: '/assets/kitten-black-cap.png'},
  {key: 'happy', label: 'Радостный (погладили)', fileHint: '/assets/kitten-happy.png'},
  {key: 'eat', label: 'Кушает вкусняшку', fileHint: '/assets/kitten-eat.png'},
  {key: 'sleep', label: 'Спит (Zzz)', fileHint: '/assets/kitten-sleep.png'},
  {key: 'sulky', label: 'Дуется (grumpy)', fileHint: '/assets/kitten-grumpy.png'},
  {key: 'meme', label: 'Мемный образ', fileHint: '/assets/kitten-meme.png'},
];

let manifestFiles: Set<string> | null = null;
let manifestPromise: Promise<Set<string>> | null = null;

export async function loadPublicAssetsManifest(): Promise<Set<string>> {
  if (manifestFiles) return manifestFiles;
  if (manifestPromise) return manifestPromise;

  manifestPromise = fetch('/public-assets-manifest.json', {cache: 'no-store'})
    .then(async (res) => {
      if (!res.ok) return new Set<string>();
      const data = (await res.json()) as {files?: string[]};
      return new Set<string>(Array.isArray(data.files) ? data.files : []);
    })
    .catch(() => new Set<string>())
    .then((set) => {
      manifestFiles = set;
      return set;
    });

  return manifestPromise;
}

export function hasCustomAssetSync(assetPath: string): boolean {
  if (isBundledAsset(assetPath)) return true;
  return manifestFiles ? manifestFiles.has(assetPath) : false;
}

/**
 * Выбирает фон комнаты:
 * 1) Новогодний фон (`room-marina-newyear.jpg` / `room-boy-newyear.jpg`), когда активен ивент `newyear`
 * 2) Опциональный ручной оверрайд в `public/assets/rooms/{room}_{theme}.png`
 * 3) Статический ES-импорт `src/assets/images/room-marina-ps1.png` / `room-boy-ps1.png`
 */
export function resolveRoomBackdropSrc(
  room: RoomAssetKey,
  isNight: boolean,
  eventTheme: EventThemeId = 'default',
): {
  src: string;
  isNativeNightAsset: boolean;
} {
  if (eventTheme === 'newyear') {
    return {
      src: NEW_YEAR_ROOM_IMAGES[room] || DEFAULT_ROOM_IMAGES[room],
      isNativeNightAsset: false,
    };
  }
  if (eventTheme === 'valentine') {
    return {
      src: VALENTINE_ROOM_IMAGES[room] || DEFAULT_ROOM_IMAGES[room],
      isNativeNightAsset: false,
    };
  }
  if (eventTheme === 'march8') {
    return {
      src: MARCH8_ROOM_IMAGES[room] || DEFAULT_ROOM_IMAGES[room],
      isNativeNightAsset: false,
    };
  }
  const cfg = ASSETS.rooms[room];
  const legacyThemePath = isNight ? cfg.night : cfg.day;
  if (hasCustomAssetSync(legacyThemePath)) {
    return {src: legacyThemePath, isNativeNightAsset: isNight};
  }
  return {src: DEFAULT_ROOM_IMAGES[room], isNativeNightAsset: false};
}

/**
 * Разрешает спрайт котёнка с приоритетом:
 * 1) Спящий калачиком PNG (`kitten-sleep.png`) в фазе сна
 * 2) Загруженный через Шкаф пользовательский PNG (одежда -> эмоция -> idle)
 * 3) Полный PNG-образ в одежде из `public/assets/kitten-{outfit}.png`
 * 4) PNG-эмоция из `public/assets/kitten-{mood}.png`
 * 5) Выбранный реальный PNG-окрас (рыжий / чёрный / белый / серый / сиамский)
 */
export function resolveKittenSprite(
  mood: KittenEmotionKey,
  equipped: EquippedItems,
  customSprites: Record<string, string>,
  furPresetId: string = 'ginger',
): {
  src: string;
  isFullOutfitSprite: boolean;
  isBasePs2Kitten: boolean;
  isCurledSleepSprite: boolean;
} {
  // 0. Curled-up sleeping kitten sprite on the bed
  if (mood === 'sleep') {
    if (customSprites.sleep) {
      return {
        src: customSprites.sleep,
        isFullOutfitSprite: true,
        isBasePs2Kitten: false,
        isCurledSleepSprite: true,
      };
    }
    return {
      src: kittenSleepImg,
      isFullOutfitSprite: true,
      isBasePs2Kitten: false,
      isCurledSleepSprite: true,
    };
  }

  const outfitOrder = [
    equipped.top,
    equipped.head,
    equipped.face,
    equipped.special,
    equipped.neck,
    equipped.ears,
  ].filter((id): id is string => Boolean(id));

  // 1. Custom uploaded PNG in Wardrobe matching equipped outfit
  for (const itemId of outfitOrder) {
    if (customSprites[itemId]) {
      return {
        src: customSprites[itemId],
        isFullOutfitSprite: true,
        isBasePs2Kitten: false,
        isCurledSleepSprite: false,
      };
    }
  }

  // 2. Public folder full-outfit PNG sprite
  for (const itemId of outfitOrder) {
    const outfitPath = ASSETS.kittenOutfits[itemId];
    if (outfitPath && hasCustomAssetSync(outfitPath)) {
      return {
        src: outfitPath,
        isFullOutfitSprite: true,
        isBasePs2Kitten: false,
        isCurledSleepSprite: false,
      };
    }
  }

  // 3. Custom uploaded PNG for current emotion or idle
  if (customSprites[mood]) {
    return {
      src: customSprites[mood],
      isFullOutfitSprite: false,
      isBasePs2Kitten: false,
      isCurledSleepSprite: false,
    };
  }
  if (mood === 'hyper' && customSprites.meme) {
    return {
      src: customSprites.meme,
      isFullOutfitSprite: false,
      isBasePs2Kitten: false,
      isCurledSleepSprite: false,
    };
  }
  if (customSprites.idle) {
    return {
      src: customSprites.idle,
      isFullOutfitSprite: false,
      isBasePs2Kitten: false,
      isCurledSleepSprite: false,
    };
  }

  // 4. Public folder emotion PNG override if user dropped one
  const emotionPath = ASSETS.kitten[mood];
  if (emotionPath && !isBundledAsset(emotionPath) && hasCustomAssetSync(emotionPath)) {
    return {
      src: emotionPath,
      isFullOutfitSprite: false,
      isBasePs2Kitten: false,
      isCurledSleepSprite: false,
    };
  }

  // 5. Real PNG coat sprite (direct static ES import — zero hue-rotate!)
  const furPreset = getFurPreset(furPresetId);
  return {
    src: furPreset.sprite,
    isFullOutfitSprite: false,
    isBasePs2Kitten: true,
    isCurledSleepSprite: false,
  };
}
