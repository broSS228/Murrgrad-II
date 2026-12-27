import {ASSETS, type ItemAssetId} from '../config/assets';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type WardrobeSlot = 'top' | 'neck' | 'ears' | 'face' | 'head' | 'special';
export type CaseId = 'common_case' | 'legendary_case';
export type LootKind = 'wardrobe' | 'decor' | 'food_pack' | 'coupon';
export type MythicVisualId = 'mythic_ps1_halo' | 'mythic_prism_aura' | 'mythic_cyber_crown';
export type EventVisualId = 'valentine_heart_headband' | 'march8_flower_crown';

const VALENTINE_HEADBAND_PREVIEW_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 24" shape-rendering="crispEdges">' +
      '<rect x="6" y="13" width="20" height="3" fill="#ff4da6"/>' +
      '<rect x="4" y="15" width="4" height="5" fill="#d9267a"/>' +
      '<rect x="24" y="15" width="4" height="5" fill="#d9267a"/>' +
      '<rect x="8" y="12" width="16" height="2" fill="#ff9ad5"/>' +
      '<rect x="10" y="9" width="2" height="4" fill="#ffd1eb"/>' +
      '<rect x="20" y="9" width="2" height="4" fill="#ffd1eb"/>' +
      '<rect x="6" y="3" width="3" height="2" fill="#ff4da6"/>' +
      '<rect x="11" y="3" width="3" height="2" fill="#ff4da6"/>' +
      '<rect x="5" y="5" width="10" height="3" fill="#ff69b4"/>' +
      '<rect x="7" y="8" width="6" height="2" fill="#ff4da6"/>' +
      '<rect x="9" y="10" width="2" height="1" fill="#d9267a"/>' +
      '<rect x="7" y="4" width="2" height="1" fill="#ffd1eb"/>' +
      '<rect x="18" y="3" width="3" height="2" fill="#ff4da6"/>' +
      '<rect x="23" y="3" width="3" height="2" fill="#ff4da6"/>' +
      '<rect x="17" y="5" width="10" height="3" fill="#ff69b4"/>' +
      '<rect x="19" y="8" width="6" height="2" fill="#ff4da6"/>' +
      '<rect x="21" y="10" width="2" height="1" fill="#d9267a"/>' +
      '<rect x="19" y="4" width="2" height="1" fill="#ffd1eb"/>' +
    '</svg>',
  );

const MARCH8_FLOWER_CROWN_PREVIEW_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 22" shape-rendering="crispEdges">' +
      '<rect x="3" y="11" width="30" height="4" fill="#134e4a"/>' +
      '<rect x="5" y="10" width="26" height="4" fill="#2dd4bf"/>' +
      '<rect x="7" y="12" width="22" height="2" fill="#5de8c5"/>' +
      '<rect x="2" y="12" width="4" height="3" fill="#34d399"/>' +
      '<rect x="30" y="12" width="4" height="3" fill="#34d399"/>' +
      '<rect x="5" y="6" width="6" height="5" fill="#ff6aa9"/>' +
      '<rect x="6" y="5" width="2" height="2" fill="#ffd1e6"/>' +
      '<rect x="9" y="5" width="2" height="2" fill="#ff8fb8"/>' +
      '<rect x="15" y="4" width="6" height="6" fill="#ff4d94"/>' +
      '<rect x="16" y="3" width="2" height="2" fill="#ffe4f0"/>' +
      '<rect x="19" y="3" width="2" height="2" fill="#ff8fb8"/>' +
      '<rect x="17" y="6" width="2" height="2" fill="#fde047"/>' +
      '<rect x="25" y="6" width="6" height="5" fill="#ff6aa9"/>' +
      '<rect x="26" y="5" width="2" height="2" fill="#ffd1e6"/>' +
      '<rect x="29" y="5" width="2" height="2" fill="#ff8fb8"/>' +
      '<rect x="11" y="8" width="4" height="4" fill="#ffffff"/>' +
      '<rect x="12" y="9" width="2" height="2" fill="#fde047"/>' +
      '<rect x="21" y="8" width="4" height="4" fill="#ffffff"/>' +
      '<rect x="22" y="9" width="2" height="2" fill="#fde047"/>' +
    '</svg>',
  );

export interface RarityMeta {
  id: Rarity;
  label: string;
  baseWeight: number;
  color: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
  glowShadow: string;
}

export const RARITY_ORDER: readonly Rarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export const RARITY_META: Record<Rarity, RarityMeta> = {
  common: {
    id: 'common',
    label: 'Обычный',
    baseWeight: 58,
    color: '#94a3b8',
    borderClass: 'border-slate-300/80 dark:border-slate-400/50',
    bgClass: 'from-slate-200/85 to-sky-100/80 dark:from-slate-800/85 dark:to-slate-900/90',
    textClass: 'text-slate-700 dark:text-slate-200',
    glowShadow: '0 0 16px rgba(148, 163, 184, 0.35)',
  },
  uncommon: {
    id: 'uncommon',
    label: 'Необычный',
    baseWeight: 27,
    color: '#34d399',
    borderClass: 'border-emerald-400/85 dark:border-emerald-400/75',
    bgClass: 'from-emerald-100/90 to-teal-100/85 dark:from-emerald-950/90 dark:to-teal-950/90',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    glowShadow: '0 0 20px rgba(52, 211, 153, 0.48)',
  },
  rare: {
    id: 'rare',
    label: 'Редкий',
    baseWeight: 12,
    color: '#3b82f6',
    borderClass: 'border-blue-400/80 dark:border-blue-400/70',
    bgClass: 'from-blue-100/90 to-sky-100/85 dark:from-blue-950/90 dark:to-indigo-950/90',
    textClass: 'text-blue-700 dark:text-blue-300',
    glowShadow: '0 0 22px rgba(59, 130, 246, 0.5)',
  },
  epic: {
    id: 'epic',
    label: 'Эпический',
    baseWeight: 3,
    color: '#a855f7',
    borderClass: 'border-purple-400/90 dark:border-fuchsia-400/80',
    bgClass: 'from-purple-100/90 to-fuchsia-100/85 dark:from-purple-950/90 dark:to-fuchsia-950/90',
    textClass: 'text-purple-700 dark:text-fuchsia-300',
    glowShadow: '0 0 26px rgba(168, 85, 247, 0.6)',
  },
  legendary: {
    id: 'legendary',
    label: 'Легендарный',
    baseWeight: 3.5,
    color: '#f59e0b',
    borderClass: 'border-amber-400 dark:border-amber-300',
    bgClass: 'from-amber-100/95 to-yellow-100/90 dark:from-amber-950/90 dark:to-yellow-950/85',
    textClass: 'text-amber-700 dark:text-amber-300',
    glowShadow: '0 0 32px rgba(245, 158, 11, 0.72)',
  },
  mythic: {
    id: 'mythic',
    label: 'Мифический',
    baseWeight: 1.0,
    color: '#fb7185',
    borderClass: 'border-rose-400 dark:border-amber-300',
    bgClass: 'from-rose-950/95 via-fuchsia-950/90 to-amber-950/90',
    textClass: 'text-rose-200 dark:text-amber-200',
    glowShadow: '0 0 38px rgba(251, 113, 133, 0.85)',
  },
};

export const SLOT_LABELS: Record<WardrobeSlot, string> = {
  top: 'Одежда',
  neck: 'Шея',
  ears: 'Уши',
  face: 'Лицо',
  head: 'Голова',
  special: 'Аура',
};

export interface WardrobeItem {
  id: ItemAssetId | MythicVisualId | EventVisualId;
  name: string;
  description: string;
  slot: WardrobeSlot;
  rarity: Rarity;
  emoji: string;
  assetPath: string;
  backAssetPath?: string;
  /** Кроп на торс для превью полных 3D-моделей `cat-*.png` в квадратных карточках */
  isTorsoPreview?: boolean;
  /** Полный сет с брюками/джинсами/юбкой (покрывает лапки до щиколоток) */
  coversLegs?: boolean;
  /** Короткие рукава (открывают предплечья базового окраса котёнка) */
  shortSleeves?: boolean;
  /** Покрывает ступни (например, пушистые тапки-уточки до низа кадра) */
  coversFeet?: boolean;
  /** Чисто программный Canvas/CSS-визуал для Мифических предметов (без PNG) */
  isMythicVisual?: boolean;
  /** Эксклюзивный ивентовый предмет (не падает из обычных/легендарных кейсов) */
  isEventVisual?: boolean;
}

export interface DecorItem {
  id: ItemAssetId;
  name: string;
  description: string;
  rarity: Rarity;
  emoji: string;
  assetPath: string;
}

export interface FoodPackItem {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  emoji: string;
  bonusCoins: number;
  hungerBonus: number;
  moodBonus: number;
}

export interface CouponTemplate {
  id: string;
  title: string;
  description: string;
  rarity: Exclude<Rarity, 'common'>;
  emoji: string;
  isPlatinumMythic?: boolean;
}

export interface CaseLootEntry {
  id: string;
  kind: LootKind;
  name: string;
  description: string;
  rarity: Rarity;
  emoji: string;
  assetPath?: string;
  isTorsoPreview?: boolean;
  isMythicVisual?: boolean;
  slot?: WardrobeSlot;
  bonusCoins?: number;
  hungerBonus?: number;
  moodBonus?: number;
}

export interface CaseDefinition {
  id: CaseId;
  name: string;
  subtitle: string;
  price: number;
  accentGradient: string;
  emoji: string;
  /** Явная таблица шансов выпадения по редкостям (сумма = 100) */
  rarityOdds: Record<Rarity, number>;
  loot: CaseLootEntry[];
}

export const MYTHIC_ITEM_IDS = new Set<string>([
  'mythic_ps1_halo',
  'mythic_prism_aura',
  'mythic_cyber_crown',
  'mythic_platinum_coupon',
]);

export function isMythicItemId(id: string): boolean {
  return MYTHIC_ITEM_IDS.has(id);
}

export const WARDROBE_ITEMS: WardrobeItem[] = [
  // --- Обычные (common) ---
  {
    id: 'pink_sweater',
    name: 'Уютный розовый свитер',
    description: 'Мягкий полосатый 3D-свитер для самых нежных и тёплых вечеров.',
    slot: 'top',
    rarity: 'common',
    emoji: '🩷',
    assetPath: ASSETS.items.pink_sweater,
    isTorsoPreview: true,
  },
  {
    id: 'grey_longsleeve',
    name: 'Серый полосатый лонгслив',
    description: 'Уютный серый лонгслив в полоску на каждый день в стиле конца 90-х.',
    slot: 'top',
    rarity: 'common',
    emoji: '👕',
    assetPath: ASSETS.items.grey_longsleeve,
    isTorsoPreview: true,
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'pendant_cord_stone',
    name: 'Чёрный шнурок с камнем',
    description: 'Минималистичный чёрный шнурок с тёмным загадочным камнем-подвеской.',
    slot: 'neck',
    rarity: 'common',
    emoji: '🪨',
    assetPath: ASSETS.items.pendant_cord_stone,
  },
  // --- Необычные (uncommon) ---
  {
    id: 'winter_beanie',
    name: 'Зимняя шапка из Муррграда',
    description: 'Тёплая 3D вязаная шапочка с пушистым помпоном и серебряной звёздочкой.',
    slot: 'head',
    rarity: 'uncommon',
    emoji: '🧶',
    assetPath: ASSETS.items.winter_beanie,
  },
  {
    id: 'black_cap',
    name: 'Чёрная кепка назад',
    description: 'Стильная ретро PS1-кепка козырьком назад — идеально сидит между ушек.',
    slot: 'head',
    rarity: 'uncommon',
    emoji: '🧢',
    assetPath: ASSETS.items.black_cap,
  },
  {
    id: 'plaid_flannel',
    name: 'Клетчатая фланель',
    description: 'Красно-чёрная клетчатая рубашка поверх винтажной футболки.',
    slot: 'top',
    rarity: 'uncommon',
    emoji: '🎸',
    assetPath: ASSETS.items.plaid_flannel,
    isTorsoPreview: true,
  },
  {
    id: 'russia_tee',
    name: 'Футболка РОССИЯ',
    description: 'Культовая футболка с коротким рукавом и принтом РОССИЯ.',
    slot: 'top',
    rarity: 'uncommon',
    emoji: '🔥',
    assetPath: ASSETS.items.russia_tee,
    isTorsoPreview: true,
    shortSleeves: true,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'glasses_round_red',
    name: 'Красные круглые ретро-очки',
    description: 'Винтажные круглые очки с рубиновыми стёклами в духе конца 90-х.',
    slot: 'face',
    rarity: 'uncommon',
    emoji: '🔴',
    assetPath: ASSETS.items.glasses_round_red,
  },
  {
    id: 'pendant_bee',
    name: 'Серебряная подвеска-пчёлка',
    description: 'Изящная тонкая цепочка с блестящей серебряной подвеской-пчёлкой.',
    slot: 'neck',
    rarity: 'uncommon',
    emoji: '🐝',
    assetPath: ASSETS.items.pendant_bee,
  },
  // --- Редкие (rare) ---
  {
    id: 'heart_choker',
    name: 'Чокер с сердечком',
    description: 'Кожаный чокер с шипами и объёмным серебряным сердечком.',
    slot: 'neck',
    rarity: 'rare',
    emoji: '🖤',
    assetPath: ASSETS.items.heart_choker,
  },
  {
    id: 'y2k_glasses',
    name: 'Тёмные Y2K-очки',
    description: 'Узкие low-poly Y2K-очки с фиолетово-розовым бликом.',
    slot: 'face',
    rarity: 'rare',
    emoji: '🕶️',
    assetPath: ASSETS.items.y2k_glasses,
  },
  {
    id: 'black_zip_hoodie',
    name: 'Чёрная Y2K-зипка',
    description: 'Объёмная уличная зипка на молнии со звёздами на рукавах.',
    slot: 'top',
    rarity: 'rare',
    emoji: '🧥',
    assetPath: ASSETS.items.black_zip_hoodie,
    isTorsoPreview: true,
  },
  {
    id: 'striped_outfit',
    name: 'Полосатый топ + Брюки',
    description: 'Стильный летний сет с полосатым топом и свободными брюками.',
    slot: 'top',
    rarity: 'rare',
    emoji: '🦓',
    assetPath: ASSETS.items.striped_outfit,
    isTorsoPreview: true,
    shortSleeves: true,
    coversLegs: true,
    coversFeet: false,
  },
  {
    id: 'glasses_square_black',
    name: 'Чёрные квадратные очки',
    description: 'Стильные оверсайз-очки в массивной чёрной квадратной оправе.',
    slot: 'face',
    rarity: 'rare',
    emoji: '⬛',
    assetPath: ASSETS.items.glasses_square_black,
  },
  // --- Эпические (epic) ---
  {
    id: 'thrasher_racing',
    name: 'Бордовый Thrasher Racing',
    description: 'Лоу-поли PS2 свитшот Thrasher Racing с объёмным принтом спереди и на спине!',
    slot: 'top',
    rarity: 'epic',
    emoji: '🏁',
    assetPath: ASSETS.items.thrasher_racing,
    backAssetPath: ASSETS.items.thrasher_racing_back,
    isTorsoPreview: true,
  },
  {
    id: 'biker_jacket',
    name: 'Косуха Biker',
    description: 'Дерзкая чёрная кожаная косуха с заклёпками, молниями и ремнём.',
    slot: 'top',
    rarity: 'epic',
    emoji: '⚡',
    assetPath: ASSETS.items.biker_jacket,
    isTorsoPreview: true,
  },
  {
    id: 'cross_earrings',
    name: 'Серьги с крестами',
    description: 'Серебряные серьги с крестиками на левое, правое или оба ушка.',
    slot: 'ears',
    rarity: 'epic',
    emoji: '✝️',
    assetPath: ASSETS.items.cross_earrings,
  },
  {
    id: 'spike_choker',
    name: 'Чёрный чокер с кольцом',
    description: 'Дерзкий чёрный чокер с металлическим кольцом.',
    slot: 'neck',
    rarity: 'epic',
    emoji: '⛓️',
    assetPath: ASSETS.items.spike_choker,
  },
  {
    id: 'adidas_track',
    name: 'Чёрная олимпийка 3-Stripes',
    description: 'Классическая чёрная ретро-олимпийка с тремя белыми полосками на рукавах.',
    slot: 'top',
    rarity: 'epic',
    emoji: '🏁',
    assetPath: ASSETS.items.adidas_track,
    isTorsoPreview: true,
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'xmas_sweater',
    name: 'Новогодний зелёный свитер',
    description: 'Тёплый праздничный зелёный свитер с зимним узором для уютных вечеров.',
    slot: 'top',
    rarity: 'epic',
    emoji: '🎄',
    assetPath: ASSETS.items.xmas_sweater,
    isTorsoPreview: true,
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'red_adidas',
    name: 'Красный Adidas Originals',
    description: 'Яркая красная винтажная кофта Originals с белыми акцентами.',
    slot: 'top',
    rarity: 'epic',
    emoji: '❤️',
    assetPath: ASSETS.items.red_adidas,
    isTorsoPreview: true,
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'glasses_pink_y2k',
    name: 'Розовые Y2K-очки со звёздами',
    description: 'Гламурные розовые Y2K-очки со звёздным акцентом на линзах.',
    slot: 'face',
    rarity: 'epic',
    emoji: '🌟',
    assetPath: ASSETS.items.glasses_pink_y2k,
  },
  {
    id: 'chain_layered_cross',
    name: 'Двойная цепь с замком и крестом',
    description: 'Массивная двухслойная серебряная цепь с замком и готическим крестом.',
    slot: 'neck',
    rarity: 'epic',
    emoji: '⛓️',
    assetPath: ASSETS.items.chain_layered_cross,
  },
  {
    id: 'valentine_heart_headband',
    name: 'Ободок-Сердечки 💘',
    description: 'Эксклюзивный лимитированный ободок с двумя неоново-розовыми пиксельными сердечками из ивента 14 февраля!',
    slot: 'head',
    rarity: 'epic',
    emoji: '💘',
    assetPath: VALENTINE_HEADBAND_PREVIEW_SVG,
    isEventVisual: true,
  },
  {
    id: 'march8_flower_crown',
    name: 'Цветочный венок 🌷',
    description: 'Весенний венок из розовых тюльпанов, белых ромашек и мятных листочков за сбор всех 8 тюльпанов к 8 Марта!',
    slot: 'head',
    rarity: 'legendary',
    emoji: '🌷',
    assetPath: MARCH8_FLOWER_CROWN_PREVIEW_SVG,
    isEventVisual: true,
  },
  // --- Легендарные (legendary) ---
  {
    id: 'y2k_street_set',
    name: 'Y2K Стритвир + Джинсы',
    description: 'Легендарный полный сет: объёмное гранж-худи и широкие джинсы с цепью!',
    slot: 'top',
    rarity: 'legendary',
    emoji: '⭐',
    assetPath: ASSETS.items.y2k_street_set,
    isTorsoPreview: true,
    coversLegs: true,
  },
  {
    id: 'yellow_vans_set',
    name: 'Жёлтый Vans + Тапки-уточки',
    description: 'Легендарный домашний полный сет: жёлтая футболка Vans и пушистые тапки-уточки!',
    slot: 'top',
    rarity: 'legendary',
    emoji: '🐤',
    assetPath: ASSETS.items.yellow_vans_set,
    isTorsoPreview: true,
    shortSleeves: true,
    coversLegs: true,
    coversFeet: true,
  },
  {
    id: 'xmas_pajama',
    name: 'Пряничная пижама',
    description: 'Легендарный уютный зимний пижамный сет с пряничными человечками.',
    slot: 'top',
    rarity: 'legendary',
    emoji: '🍪',
    assetPath: ASSETS.items.xmas_pajama,
    isTorsoPreview: true,
    shortSleeves: false,
    coversLegs: true,
    coversFeet: false,
  },
  {
    id: 'graduation_dress',
    name: 'Выпускница',
    description: 'Легендарное платье с белым кружевным фартуком и праздничной лентой выпускницы.',
    slot: 'top',
    rarity: 'legendary',
    emoji: '🎀',
    assetPath: ASSETS.items.graduation_dress,
    isTorsoPreview: true,
    shortSleeves: true,
    coversLegs: true,
    coversFeet: false,
  },
  // --- Мифические (mythic — скрытые объекты с чистой Canvas/CSS графикой) ---
  {
    id: 'mythic_ps1_halo',
    name: 'Нимб Первой Плойки',
    description: 'Парящий неоновый нимб из символов △ ○ ✕ □ с золотым сиянием PS1 над ушками котёнка.',
    slot: 'head',
    rarity: 'mythic',
    emoji: '✨',
    assetPath: '',
    isMythicVisual: true,
  },
  {
    id: 'mythic_prism_aura',
    name: 'Призма-Аура 1999',
    description: 'Голографическая PS1-аура вокруг котёнка с парящими пиксельными звёздами и призматическим переливом.',
    slot: 'special',
    rarity: 'mythic',
    emoji: '🌌',
    assetPath: '',
    isMythicVisual: true,
  },
  {
    id: 'mythic_cyber_crown',
    name: 'Кибер-Корона Муррграда',
    description: 'Пиксельная золотая ретро-корона 1999 года с пульсирующим аметистовым кристаллом в центре.',
    slot: 'head',
    rarity: 'mythic',
    emoji: '👑',
    assetPath: '',
    isMythicVisual: true,
  },
];

export const DECOR_ITEMS: DecorItem[] = [
  {
    id: 'decor_tupa_mi_sticker',
    name: 'Стикер «тупа мi»',
    description: 'Фирменный неоновый стикер на стену комнаты.',
    rarity: 'common',
    emoji: '💜',
    assetPath: ASSETS.items.decor_tupa_mi_sticker,
  },
  {
    id: 'decor_plush_bear',
    name: 'Плюшевый мишка',
    description: 'Уютная плюшевая игрушка в комнату.',
    rarity: 'uncommon',
    emoji: '🧸',
    assetPath: ASSETS.items.decor_plush_bear,
  },
  {
    id: 'decor_neon_heart',
    name: 'Неоновое сердечко',
    description: 'Светящееся розовое сердечко на стене.',
    rarity: 'rare',
    emoji: '💗',
    assetPath: ASSETS.items.decor_neon_heart,
  },
  {
    id: 'decor_vinyl_poster',
    name: 'Постер винила',
    description: 'Коллекционный музыкальный постер для интерьера.',
    rarity: 'rare',
    emoji: '💿',
    assetPath: ASSETS.items.decor_vinyl_poster,
  },
  {
    id: 'decor_star_garland',
    name: 'Звёздная гирлянда',
    description: 'Мерцающие сиреневые звёздочки в комнате.',
    rarity: 'epic',
    emoji: '🌟',
    assetPath: ASSETS.items.decor_star_garland,
  },
  {
    id: 'decor_garnet_lamp',
    name: 'Гранатовый ночник',
    description: 'Редкий хрустальный ночник с тёплым рубиновым светом.',
    rarity: 'legendary',
    emoji: '🔮',
    assetPath: ASSETS.items.decor_garnet_lamp,
  },
];

export const FOOD_PACK_ITEMS: FoodPackItem[] = [
  {
    id: 'pack_sweet_box',
    name: 'Сладкий бокс Haribo & Milka',
    description: 'Мгновенно дарит +95 монет и +18 к настроению котёнка!',
    rarity: 'common',
    emoji: '🍬',
    bonusCoins: 95,
    hungerBonus: 14,
    moodBonus: 18,
  },
  {
    id: 'pack_snack_combo',
    name: 'Ретро-комбо Pocky & Мохито',
    description: 'Дарит +135 монет, +22 к сытости и +20 к настроению!',
    rarity: 'uncommon',
    emoji: '🍓',
    bonusCoins: 135,
    hungerBonus: 22,
    moodBonus: 20,
  },
  {
    id: 'pack_pelmeni_party',
    name: 'Набор «Пельменная вечеринка»',
    description: 'Дарит +185 монет, +32 к сытости и +26 к настроению!',
    rarity: 'rare',
    emoji: '🥟',
    bonusCoins: 185,
    hungerBonus: 32,
    moodBonus: 26,
  },
  {
    id: 'pack_vip_feast',
    name: 'Королевский ужин Муррграда',
    description: 'Дарит +260 монет и полностью радует котёнка!',
    rarity: 'epic',
    emoji: '🍱',
    bonusCoins: 260,
    hungerBonus: 45,
    moodBonus: 35,
  },
];

/**
 * Тёплые романтические купоны от Кошкомальчика (без 18+ контента) + 1 Мифический Платиновый Купон.
 */
export const COUPON_TEMPLATES: CouponTemplate[] = [
  // Необычные (изумрудные)
  {
    id: 'coupon_surprise_snack',
    title: 'Внезапная вкусняшка',
    description: 'Приношу Haribo, Milka, Pocky или чипсы Lay’s на твой выбор.',
    rarity: 'uncommon',
    emoji: '🍫',
  },
  {
    id: 'coupon_warm_tea_blanket',
    title: 'Чай, плед и забота',
    description: 'Делаю тёплый напиток, укрываю пледом и полностью беру заботы на себя.',
    rarity: 'uncommon',
    emoji: '🍵',
  },
  // Редкие (синие)
  {
    id: 'coupon_massage_15',
    title: 'Массаж спины и плеч',
    description: '15 минут честного расслабляющего массажа без единой отмазки.',
    rarity: 'rare',
    emoji: '💆‍♀️',
  },
  {
    id: 'coupon_movie_choice',
    title: 'Киновечер по твоему выбору',
    description: 'Смотрим любой фильм, мультик или сериал без права спорить.',
    rarity: 'rare',
    emoji: '🎬',
  },
  {
    id: 'coupon_pelmeni_smetana',
    title: 'Пельмешки со сметаной',
    description: 'Готовлю тебе идеальную горячую порцию пельмешек с заботой.',
    rarity: 'rare',
    emoji: '🥟',
  },
  {
    id: 'coupon_walk_route',
    title: 'Прогулка по твоему маршруту',
    description: 'Идём гулять куда захочешь, держимся за ручки и фоткаемся.',
    rarity: 'rare',
    emoji: '🌙',
  },
  // Эпические (фиолетовые)
  {
    id: 'coupon_pizza_sushi',
    title: 'Заказ пиццы или суши',
    description: 'Оформляю вкусный ужин из твоего любимого места в любой день.',
    rarity: 'epic',
    emoji: '🍣',
  },
  {
    id: 'coupon_cuddle_247',
    title: 'Обнимашки 24/7',
    description: 'Весь вечер без телефонов — только уют, мягкие обнимашки и тёплые слова.',
    rarity: 'epic',
    emoji: '🫂',
  },
  {
    id: 'coupon_breakfast_bed',
    title: 'Завтрак в постель',
    description: 'Утром просыпаешься, а вкусный завтрак и напиток уже ждут тебя.',
    rarity: 'epic',
    emoji: '🥐',
  },
  // Легендарные (золотые)
  {
    id: 'coupon_dream_date',
    title: 'Свидание-сюрприз мечты',
    description: 'Полностью организую для нас особенное красивое свидание от и до.',
    rarity: 'legendary',
    emoji: '🌹',
  },
  {
    id: 'coupon_day_of_yes',
    title: 'День твоих правил',
    description: 'Весь день выбираешь планы, музыку, еду и развлечения только ты.',
    rarity: 'legendary',
    emoji: '👑',
  },
  {
    id: 'coupon_cozy_gift',
    title: 'Милый подарок без повода',
    description: 'Дарую тебе приятный сюрприз или вещь из твоего вишлиста просто так.',
    rarity: 'legendary',
    emoji: '🎁',
  },
  // Мифический (малиново-золотой)
  {
    id: 'mythic_platinum_coupon',
    title: 'Платиновый Купон: Абсолютно Любое Желание',
    description: 'Главная реликвия Муррграда! Одно абсолютно любое твоё желание — исполняю без вопросов.',
    rarity: 'mythic',
    emoji: '💎',
    isPlatinumMythic: true,
  },
];

function toWardrobeLoot(item: WardrobeItem): CaseLootEntry {
  return {
    id: item.id,
    kind: 'wardrobe',
    name: item.name,
    description: item.description,
    rarity: item.rarity,
    emoji: item.emoji,
    assetPath: item.assetPath || undefined,
    isTorsoPreview: item.isTorsoPreview,
    isMythicVisual: item.isMythicVisual,
    slot: item.slot,
  };
}

function toDecorLoot(item: DecorItem): CaseLootEntry {
  return {
    id: item.id,
    kind: 'decor',
    name: item.name,
    description: item.description,
    rarity: item.rarity,
    emoji: item.emoji,
    assetPath: item.assetPath,
  };
}

function toFoodPackLoot(item: FoodPackItem): CaseLootEntry {
  return {
    id: item.id,
    kind: 'food_pack',
    name: item.name,
    description: item.description,
    rarity: item.rarity,
    emoji: item.emoji,
    bonusCoins: item.bonusCoins,
    hungerBonus: item.hungerBonus,
    moodBonus: item.moodBonus,
  };
}

function toCouponLoot(item: CouponTemplate): CaseLootEntry {
  return {
    id: item.id,
    kind: 'coupon',
    name: item.title,
    description: item.description,
    rarity: item.rarity,
    emoji: item.emoji,
  };
}

const COMMON_CASE_ALLOWED = new Set<Rarity>(['common', 'uncommon', 'rare', 'epic']);
const LEGENDARY_CASE_ALLOWED = new Set<Rarity>(['uncommon', 'rare', 'epic', 'legendary', 'mythic']);

export const CASES: CaseDefinition[] = [
  {
    id: 'common_case',
    name: 'Обычный кейс',
    subtitle: 'Стильный шмот, декор комнат и наборы вкусняшек до Эпического качества',
    price: 180,
    accentGradient: 'from-sky-500 via-purple-500 to-fuchsia-500',
    emoji: '🎁',
    rarityOdds: {
      common: 58,
      uncommon: 27,
      rare: 12,
      epic: 3,
      legendary: 0,
      mythic: 0,
    },
    loot: [
      ...WARDROBE_ITEMS.filter((i) => !i.isEventVisual && COMMON_CASE_ALLOWED.has(i.rarity)).map(toWardrobeLoot),
      ...DECOR_ITEMS.filter((i) => COMMON_CASE_ALLOWED.has(i.rarity)).map(toDecorLoot),
      ...FOOD_PACK_ITEMS.filter((i) => COMMON_CASE_ALLOWED.has(i.rarity)).map(toFoodPackLoot),
    ],
  },
  {
    id: 'legendary_case',
    name: 'Легендарный кейс',
    subtitle: 'Без обычного лута! Редкий шмот, купоны от Кошкомальчика и шанс на ??? МИФИК',
    price: 600,
    accentGradient: 'from-amber-500 via-rose-500 to-fuchsia-600',
    emoji: '👑',
    rarityOdds: {
      common: 0,
      uncommon: 48,
      rare: 32,
      epic: 15.5,
      legendary: 3.5,
      mythic: 1.0,
    },
    loot: [
      ...WARDROBE_ITEMS.filter((i) => !i.isEventVisual && LEGENDARY_CASE_ALLOWED.has(i.rarity)).map(toWardrobeLoot),
      ...DECOR_ITEMS.filter((i) => LEGENDARY_CASE_ALLOWED.has(i.rarity)).map(toDecorLoot),
      ...COUPON_TEMPLATES.filter((c) => LEGENDARY_CASE_ALLOWED.has(c.rarity)).map(toCouponLoot),
    ],
  },
];
