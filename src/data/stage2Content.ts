import {ASSETS, type ItemAssetId} from '../config/assets';

export type Rarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'event_newyear'
  | 'event_valentine'
  | 'event_march8';

export type WardrobeSlot = 'top' | 'neck' | 'ears' | 'face' | 'head' | 'special';
export type CaseId = 'common_case' | 'legendary_case';
export type LootKind = 'wardrobe' | 'decor' | 'food_pack' | 'coupon';
export type MythicVisualId =
  | 'mythic_ps1_halo'
  | 'mythic_prism_aura'
  | 'mythic_cyber_crown'
  | 'mythic_holo_crystal';
export type EventVisualId = 'valentine_heart_headband' | 'march8_flower_crown';
export type SpritePreviewMode = 'torso' | 'head' | 'ears' | 'aura';

export interface RarityMeta {
  id: Rarity;
  label: string;
  baseWeight: number;
  color: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
  glowShadow: string;
  isEvent?: boolean;
}

/**
 * Редкости, участвующие в ролле кейсов (ивентовые редкости НИКОГДА не падают из кейсов).
 */
export const RARITY_ORDER: readonly Rarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export function isEventRarity(rarity: Rarity): boolean {
  return (
    rarity === 'event_newyear' ||
    rarity === 'event_valentine' ||
    rarity === 'event_march8'
  );
}

export const RARITY_META: Record<Rarity, RarityMeta> = {
  common: {
    id: 'common',
    label: 'Обычный',
    baseWeight: 40,
    color: '#94a3b8',
    borderClass: 'border-slate-300/80 dark:border-slate-400/50',
    bgClass: 'from-slate-200/85 to-sky-100/80 dark:from-slate-800/85 dark:to-slate-900/90',
    textClass: 'text-slate-700 dark:text-slate-200',
    glowShadow: '0 0 16px rgba(148, 163, 184, 0.35)',
  },
  uncommon: {
    id: 'uncommon',
    label: 'Необычный',
    baseWeight: 0,
    color: '#34d399',
    borderClass: 'border-emerald-400/85 dark:border-emerald-400/75',
    bgClass: 'from-emerald-100/90 to-teal-100/85 dark:from-emerald-950/90 dark:to-teal-950/90',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    glowShadow: '0 0 20px rgba(52, 211, 153, 0.48)',
  },
  rare: {
    id: 'rare',
    label: 'Редкий',
    baseWeight: 32,
    color: '#3b82f6',
    borderClass: 'border-blue-400/80 dark:border-blue-400/70',
    bgClass: 'from-blue-100/90 to-sky-100/85 dark:from-blue-950/90 dark:to-indigo-950/90',
    textClass: 'text-blue-700 dark:text-blue-300',
    glowShadow: '0 0 22px rgba(59, 130, 246, 0.5)',
  },
  epic: {
    id: 'epic',
    label: 'Эпический',
    baseWeight: 19,
    color: '#a855f7',
    borderClass: 'border-purple-400/90 dark:border-fuchsia-400/80',
    bgClass: 'from-purple-100/90 to-fuchsia-100/85 dark:from-purple-950/90 dark:to-fuchsia-950/90',
    textClass: 'text-purple-700 dark:text-fuchsia-300',
    glowShadow: '0 0 26px rgba(168, 85, 247, 0.6)',
  },
  legendary: {
    id: 'legendary',
    label: 'Легендарный',
    baseWeight: 6,
    color: '#f59e0b',
    borderClass: 'border-amber-400 dark:border-amber-300',
    bgClass: 'from-amber-100/95 to-yellow-100/90 dark:from-amber-950/90 dark:to-yellow-950/85',
    textClass: 'text-amber-700 dark:text-amber-300',
    glowShadow: '0 0 32px rgba(245, 158, 11, 0.72)',
  },
  mythic: {
    id: 'mythic',
    label: 'Мифический',
    baseWeight: 3,
    color: '#fb7185',
    borderClass: 'border-rose-400 dark:border-amber-300',
    bgClass: 'from-rose-950/95 via-fuchsia-950/90 to-amber-950/90',
    textClass: 'text-rose-200 dark:text-amber-200',
    glowShadow: '0 0 38px rgba(251, 113, 133, 0.85)',
  },
  event_newyear: {
    id: 'event_newyear',
    label: 'НОВЫЙ ГОД',
    baseWeight: 0,
    color: '#f5c451',
    borderClass: 'border-emerald-400 dark:border-amber-300',
    bgClass: 'from-emerald-950/95 via-teal-950/90 to-amber-950/90',
    textClass: 'text-amber-200',
    glowShadow: '0 0 28px rgba(245, 196, 81, 0.72)',
    isEvent: true,
  },
  event_valentine: {
    id: 'event_valentine',
    label: '14 ФЕВРАЛЯ',
    baseWeight: 0,
    color: '#ff4da6',
    borderClass: 'border-pink-400 dark:border-rose-400',
    bgClass: 'from-rose-950/95 via-pink-950/90 to-fuchsia-950/90',
    textClass: 'text-pink-200',
    glowShadow: '0 0 28px rgba(255, 77, 166, 0.75)',
    isEvent: true,
  },
  event_march8: {
    id: 'event_march8',
    label: '8 МАРТА',
    baseWeight: 0,
    color: '#5de8c5',
    borderClass: 'border-teal-300 dark:border-pink-300',
    bgClass: 'from-teal-950/95 via-emerald-950/90 to-pink-950/90',
    textClass: 'text-teal-200',
    glowShadow: '0 0 28px rgba(93, 232, 197, 0.72)',
    isEvent: true,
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
  /** Условная каталожная стоимость в монетах */
  price?: number;
  /** Кроп на торс для превью полных 3D-моделей `cat-*.webp` / `outfit-*.webp` в квадратных карточках */
  isTorsoPreview?: boolean;
  /** Режим превью 3D-спрайта для карточек Шкафа и рулетки */
  previewMode?: SpritePreviewMode;
  /** Полный сет с брюками/джинсами/юбкой (покрывает лапки до щиколоток) */
  coversLegs?: boolean;
  /** Короткие рукава (открывают предплечья базового окраса котёнка) */
  shortSleeves?: boolean;
  /** Покрывает ступни (например, пушистые тапки-уточки до низа кадра) */
  coversFeet?: boolean;
  /** Флаг секретного Мифического предмета (скрывается в ??? до выпадения) */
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

export type PersonalCouponKey = 'dodo' | 'marmalade' | 'massage';

export interface CouponTemplate {
  id: string;
  couponKey: PersonalCouponKey;
  title: string;
  description: string;
  rarity: Exclude<Rarity, 'common' | 'event_newyear' | 'event_valentine' | 'event_march8'>;
  emoji: string;
  /** Отображаемый базовый шанс выпадения в процентах (0.03 / 0.12 / 1) */
  baseChancePercent: number;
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
  previewMode?: SpritePreviewMode;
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
  'mythic_holo_crystal',
  'graduation_dress',
  'coupon_dodo_pizza',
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
    previewMode: 'torso',
  },
  {
    id: 'outfit_grunge_stripe',
    name: 'Гранж-свитер',
    description: 'Вязаный красно-чёрный полосатый гранж-свитер из эпохи кассетных плееров 90-х.',
    slot: 'top',
    rarity: 'common',
    price: 90,
    emoji: '🧶',
    assetPath: ASSETS.items.outfit_grunge_stripe,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_cow_cardigan',
    name: 'Кардиган Коровка',
    description: 'Уютный кремовый вязаный кардиган на пуговках с милым коровьим принтом.',
    slot: 'top',
    rarity: 'common',
    price: 100,
    emoji: '🐄',
    assetPath: ASSETS.items.outfit_cow_cardigan,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_frog_hoodie',
    name: 'Худи Квак',
    description: 'Мятно-пастельное плюшевое худи с пиксельной лягушкой на груди и шнурками.',
    slot: 'top',
    rarity: 'common',
    price: 110,
    emoji: '🐸',
    assetPath: ASSETS.items.outfit_frog_hoodie,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'plaid_flannel',
    name: 'Клетчатая фланель',
    description: 'Красно-чёрная клетчатая рубашка поверх винтажной футболки.',
    slot: 'top',
    rarity: 'common',
    emoji: '🎸',
    assetPath: ASSETS.items.plaid_flannel,
    isTorsoPreview: true,
    previewMode: 'torso',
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
  {
    id: 'pendant_bee',
    name: 'Серебряная подвеска-пчёлка',
    description: 'Изящная тонкая цепочка с блестящей серебряной подвеской-пчёлкой.',
    slot: 'neck',
    rarity: 'common',
    emoji: '🐝',
    assetPath: ASSETS.items.pendant_bee,
  },
  {
    id: 'winter_beanie',
    name: 'Зимняя шапка из Муррграда',
    description: 'Тёплая 3D вязаная шапочка с пушистым помпоном и серебряной звёздочкой.',
    slot: 'head',
    rarity: 'common',
    emoji: '🧶',
    assetPath: ASSETS.items.winter_beanie,
  },
  {
    id: 'black_cap',
    name: 'Чёрная кепка назад',
    description: 'Стильная ретро PS1-кепка козырьком назад — идеально сидит между ушек.',
    slot: 'head',
    rarity: 'common',
    emoji: '🧢',
    assetPath: ASSETS.items.black_cap,
  },
  {
    id: 'glasses_round_red',
    name: 'Красные круглые ретро-очки',
    description: 'Винтажные круглые очки с рубиновыми стёклами в духе конца 90-х.',
    slot: 'face',
    rarity: 'common',
    emoji: '🔴',
    assetPath: ASSETS.items.glasses_round_red,
  },
  {
    id: 'acc_earrings_cross',
    name: 'Серьги Крестики Y2K',
    description: 'Серебряные 3D-кольца с подвесками-крестиками на оба ушка.',
    slot: 'ears',
    rarity: 'common',
    price: 95,
    emoji: '✝️',
    assetPath: ASSETS.items.acc_earrings_cross,
    previewMode: 'ears',
  },

  // --- Редкие (rare) ---
  {
    id: 'outfit_zip_star',
    name: 'Зипка Кибер-Звезда',
    description: 'Чёрная оверсайз-зипка на металлической молнии с белыми кибер-звёздами на груди и рукавах.',
    slot: 'top',
    rarity: 'rare',
    price: 160,
    emoji: '⭐',
    assetPath: ASSETS.items.outfit_zip_star,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_varsity_star',
    name: 'Бомбер 90-х',
    description: 'Винтажный сине-кремовый университетский бомбер с золотой пиксельной звездой.',
    slot: 'top',
    rarity: 'rare',
    price: 170,
    emoji: '🧥',
    assetPath: ASSETS.items.outfit_varsity_star,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_plaid_pajama',
    name: 'Пижама Клетка',
    description: 'Домашний уютный сет: белая майка на бретелях и мягкие красно-чёрные клетчатые штаны.',
    slot: 'top',
    rarity: 'rare',
    price: 180,
    emoji: '🛌',
    assetPath: ASSETS.items.outfit_plaid_pajama,
    isTorsoPreview: true,
    previewMode: 'torso',
    coversLegs: true,
    shortSleeves: true,
    coversFeet: false,
  },
  {
    id: 'y2k_street_set',
    name: 'Y2K Стритвир + Джинсы',
    description: 'Полный сет: объёмное гранж-худи и широкие джинсы с цепью!',
    slot: 'top',
    rarity: 'rare',
    emoji: '⭐',
    assetPath: ASSETS.items.y2k_street_set,
    isTorsoPreview: true,
    previewMode: 'torso',
    coversLegs: true,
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
    previewMode: 'torso',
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
    previewMode: 'torso',
    shortSleeves: true,
    coversLegs: true,
    coversFeet: false,
  },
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
    id: 'glasses_square_black',
    name: 'Чёрные квадратные очки',
    description: 'Стильные оверсайз-очки в массивной чёрной квадратной оправе.',
    slot: 'face',
    rarity: 'rare',
    emoji: '⬛',
    assetPath: ASSETS.items.glasses_square_black,
  },
  {
    id: 'acc_earrings_hearts',
    name: 'Серьги Сердца',
    description: 'Гранёные рубиновые 3D-сердечки на тонких серебряных цепочках.',
    slot: 'ears',
    rarity: 'rare',
    price: 175,
    emoji: '💖',
    assetPath: ASSETS.items.acc_earrings_hearts,
    previewMode: 'ears',
  },

  // --- Эпические (epic) ---
  {
    id: 'outfit_acab_tee',
    name: 'Футболка ACAB',
    description: 'Дерзкая чёрная футболка с коротким рукавом и красным пиксельным принтом.',
    slot: 'top',
    rarity: 'epic',
    price: 230,
    emoji: '🔥',
    assetPath: ASSETS.items.outfit_acab_tee,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: true,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'outfit_jersey_99',
    name: 'Джерси Atomic 99',
    description: 'Фиолетово-белое ретро-джерси с номером 99 в честь золотой эры PS1.',
    slot: 'top',
    rarity: 'epic',
    price: 240,
    emoji: '💜',
    assetPath: ASSETS.items.outfit_jersey_99,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'outfit_puffer_violet',
    name: 'Пухан Питер-99',
    description: 'Тёплый дутый чёрно-фиолетовый пуховик с высоким воротником на молнии.',
    slot: 'top',
    rarity: 'epic',
    price: 250,
    emoji: '❄️',
    assetPath: ASSETS.items.outfit_puffer_violet,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_zemfira_hoodie',
    name: 'Худи ZEMFIRA',
    description: 'Культовое чёрное худи с карманом-кенгуру и алой надписью ZEMFIRA.',
    slot: 'top',
    rarity: 'epic',
    price: 260,
    emoji: '🎸',
    assetPath: ASSETS.items.outfit_zemfira_hoodie,
    isTorsoPreview: true,
    previewMode: 'torso',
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
    previewMode: 'torso',
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'yellow_vans_set',
    name: 'Жёлтый Vans + Тапки-уточки',
    description: 'Домашний полный сет: жёлтая футболка Vans и пушистые тапки-уточки!',
    slot: 'top',
    rarity: 'epic',
    emoji: '🐤',
    assetPath: ASSETS.items.yellow_vans_set,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: true,
    coversLegs: true,
    coversFeet: true,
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
    previewMode: 'torso',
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
    previewMode: 'torso',
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'acc_earrings_stars',
    name: 'Серьги Атомные звёзды',
    description: 'Объёмные серебряные звёздочки с сияющими аметистовыми 3D-кристаллами.',
    slot: 'ears',
    rarity: 'epic',
    price: 250,
    emoji: '🌟',
    assetPath: ASSETS.items.acc_earrings_stars,
    previewMode: 'ears',
  },
  {
    id: 'cross_earrings',
    name: 'Серьги с крестами',
    description: 'Классические серебряные серьги с крестиками на левое, правое или оба ушка.',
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

  // --- Легендарные (legendary) ---
  {
    id: 'outfit_cream_red_stripe',
    name: 'Свитер Полоска',
    description: 'Элитный винтажный кремовый свитер крупной вязки с тонкими бордовыми полосами.',
    slot: 'top',
    rarity: 'legendary',
    price: 320,
    emoji: '🧣',
    assetPath: ASSETS.items.outfit_cream_red_stripe,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_idontsmoke_sweater',
    name: "Свитер I DON'T SMOKE",
    description: 'Легендарный чёрный вязаный свитер с культовым алым шрифтом на груди.',
    slot: 'top',
    rarity: 'legendary',
    price: 340,
    emoji: '🖤',
    assetPath: ASSETS.items.outfit_idontsmoke_sweater,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'outfit_biker_heart',
    name: 'Косуха Рок-Сердце',
    description: 'Легендарная кожаная рок-косуха с ремнём, молниями и пиксельным алым сердцем на лацкане.',
    slot: 'top',
    rarity: 'legendary',
    price: 350,
    emoji: '❤️‍🔥',
    assetPath: ASSETS.items.outfit_biker_heart,
    isTorsoPreview: true,
    previewMode: 'torso',
  },
  {
    id: 'grey_longsleeve',
    name: 'Серый полосатый лонгслив',
    description: 'Легендарный уютный серый лонгслив в полоску в стиле конца 90-х.',
    slot: 'top',
    rarity: 'legendary',
    emoji: '👕',
    assetPath: ASSETS.items.grey_longsleeve,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'russia_tee',
    name: 'Футболка РОССИЯ',
    description: 'Легендарная футболка с коротким рукавом и культовым принтом РОССИЯ.',
    slot: 'top',
    rarity: 'legendary',
    emoji: '🔥',
    assetPath: ASSETS.items.russia_tee,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: true,
    coversLegs: false,
    coversFeet: false,
  },
  {
    id: 'thrasher_racing',
    name: 'Бордовый Thrasher Racing',
    description: 'Легендарный PS2 свитшот Thrasher Racing с объёмным принтом спереди и на спине!',
    slot: 'top',
    rarity: 'legendary',
    emoji: '🏁',
    assetPath: ASSETS.items.thrasher_racing,
    backAssetPath: ASSETS.items.thrasher_racing_back,
    isTorsoPreview: true,
    previewMode: 'torso',
  },

  // --- Мифические (mythic) ---
  {
    id: 'graduation_dress',
    name: 'Выпускница',
    description: 'Мифическое платье с белым кружевным фартуком и праздничной лентой выпускницы.',
    slot: 'top',
    rarity: 'mythic',
    emoji: '🎀',
    assetPath: ASSETS.items.graduation_dress,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: true,
    coversLegs: true,
    coversFeet: false,
  },
  {
    id: 'mythic_ps1_halo',
    name: 'Нимб Первой Плойки',
    description: 'Парящий золотой 3D-нимб с ретро-звёздами и мягким свечением над ушками котёнка.',
    slot: 'head',
    rarity: 'mythic',
    emoji: '✨',
    assetPath: ASSETS.items.mythic_ps1_halo,
    previewMode: 'head',
    isMythicVisual: true,
  },
  {
    id: 'mythic_cyber_crown',
    name: 'Корона 1999',
    description: 'Мифическая золотая 3D-корона 1999 года с пурпурным бархатом и рубиновыми камнями.',
    slot: 'head',
    rarity: 'mythic',
    emoji: '👑',
    assetPath: ASSETS.items.mythic_cyber_crown,
    previewMode: 'head',
    isMythicVisual: true,
  },
  {
    id: 'mythic_prism_aura',
    name: 'Призма-Аура 1999',
    description: 'Вращающаяся голографическая 3D-аура из переплетённых неоновых колец за спиной котёнка.',
    slot: 'special',
    rarity: 'mythic',
    emoji: '🌌',
    assetPath: ASSETS.items.mythic_prism_aura,
    previewMode: 'aura',
    isMythicVisual: true,
  },
  {
    id: 'mythic_holo_crystal',
    name: 'Голо-Кристалл PS1',
    description: 'Парящий призматический 3D-кристалл с орбитальным кольцом и радужным сиянием 1999 года.',
    slot: 'special',
    rarity: 'mythic',
    emoji: '💎',
    assetPath: ASSETS.items.mythic_holo_crystal,
    previewMode: 'aura',
    isMythicVisual: true,
  },

  // --- Ивентовые (НЕ падают из кейсов!) ---
  {
    id: 'xmas_pajama',
    name: 'Пряничная пижама',
    description: 'Новогодний лимитированный пижамный сет с пряничными человечками из подарка под ёлкой.',
    slot: 'top',
    rarity: 'event_newyear',
    emoji: '🍪',
    assetPath: ASSETS.items.xmas_pajama,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: false,
    coversLegs: true,
    coversFeet: false,
    isEventVisual: true,
  },
  {
    id: 'xmas_sweater',
    name: 'Новогодний зелёный свитер',
    description: 'Новогодний лимитированный зелёный свитер с зимним узором для уютных вечеров.',
    slot: 'top',
    rarity: 'event_newyear',
    emoji: '🎄',
    assetPath: ASSETS.items.xmas_sweater,
    isTorsoPreview: true,
    previewMode: 'torso',
    shortSleeves: false,
    coversLegs: false,
    coversFeet: false,
    isEventVisual: true,
  },
  {
    id: 'valentine_heart_headband',
    name: 'Ободок-Сердечки 💘',
    description: 'Лимитированный 3D-ободок с двумя объёмными рубиновыми сердечками на пружинках из ивента 14 февраля!',
    slot: 'head',
    rarity: 'event_valentine',
    emoji: '💘',
    assetPath: ASSETS.items.valentine_heart_headband,
    previewMode: 'head',
    isEventVisual: true,
  },
  {
    id: 'march8_flower_crown',
    name: 'Цветочный венок 🌷',
    description: 'Лимитированный весенний 3D-венок из розовых и жёлтых тюльпанов за сбор всех 8 тюльпанов к 8 Марта!',
    slot: 'head',
    rarity: 'event_march8',
    emoji: '🌷',
    assetPath: ASSETS.items.march8_flower_crown,
    previewMode: 'head',
    isEventVisual: true,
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
    rarity: 'common',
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
    rarity: 'common',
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
 * Строго 3 личных купона от Кошкомальчика (с индивидуальным кулдауном 30 дней на каждую позицию).
 */
export const COUPON_TEMPLATES: CouponTemplate[] = [
  {
    id: 'coupon_dodo_pizza',
    couponKey: 'dodo',
    title: 'Додо Пицца',
    description: 'Заказываю тебе горячую Додо Пиццу с любимой начинкой и соусами в любой день!',
    rarity: 'mythic',
    emoji: '🍕',
    baseChancePercent: 0.03,
    isPlatinumMythic: true,
  },
  {
    id: 'coupon_marmalade',
    couponKey: 'marmalade',
    title: 'Мармеладки',
    description: 'Приношу твои любимые мармеладки — кисленькие, сладкие или мишек Haribo на выбор!',
    rarity: 'legendary',
    emoji: '🍬',
    baseChancePercent: 0.12,
  },
  {
    id: 'coupon_massage',
    couponKey: 'massage',
    title: 'Массаж',
    description: 'Честный расслабляющий массаж спины и плеч с заботой и без единой отмазки.',
    rarity: 'epic',
    emoji: '💆‍♀️',
    baseChancePercent: 1,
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
    previewMode: item.previewMode,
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

export function toCouponLoot(item: CouponTemplate): CaseLootEntry {
  return {
    id: item.id,
    kind: 'coupon',
    name: item.title,
    description: item.description,
    rarity: item.rarity,
    emoji: item.emoji,
  };
}

const COMMON_CASE_ALLOWED = new Set<Rarity>(['common', 'rare', 'epic', 'legendary', 'mythic']);
const LEGENDARY_CASE_ALLOWED = new Set<Rarity>(['rare', 'epic', 'legendary', 'mythic']);

export const CASES: CaseDefinition[] = [
  {
    id: 'common_case',
    name: 'Обычный кейс',
    subtitle: 'Стильный шмот, серьги, декор комнат, вкусняшки и шанс на Легендарку и Мифик!',
    price: 180,
    accentGradient: 'from-sky-500 via-purple-500 to-fuchsia-500',
    emoji: '🎁',
    rarityOdds: {
      common: 40,
      uncommon: 0,
      rare: 32,
      epic: 19,
      legendary: 6,
      mythic: 3,
      event_newyear: 0,
      event_valentine: 0,
      event_march8: 0,
    },
    loot: [
      ...WARDROBE_ITEMS.filter(
        (i) => !i.isEventVisual && !isEventRarity(i.rarity) && COMMON_CASE_ALLOWED.has(i.rarity),
      ).map(toWardrobeLoot),
      ...DECOR_ITEMS.filter((i) => COMMON_CASE_ALLOWED.has(i.rarity)).map(toDecorLoot),
      ...FOOD_PACK_ITEMS.filter((i) => COMMON_CASE_ALLOWED.has(i.rarity)).map(toFoodPackLoot),
    ],
  },
  {
    id: 'legendary_case',
    name: 'Легендарный кейс',
    subtitle: 'Без обычного лута! От Редкого до Мифика (10%) + романтичные купоны от Кошкомальчика',
    price: 600,
    accentGradient: 'from-amber-500 via-rose-500 to-fuchsia-600',
    emoji: '👑',
    rarityOdds: {
      common: 0,
      uncommon: 0,
      rare: 35,
      epic: 33,
      legendary: 22,
      mythic: 10,
      event_newyear: 0,
      event_valentine: 0,
      event_march8: 0,
    },
    loot: [
      ...WARDROBE_ITEMS.filter(
        (i) => !i.isEventVisual && !isEventRarity(i.rarity) && LEGENDARY_CASE_ALLOWED.has(i.rarity),
      ).map(toWardrobeLoot),
      ...DECOR_ITEMS.filter((i) => LEGENDARY_CASE_ALLOWED.has(i.rarity)).map(toDecorLoot),
    ],
  },
];
