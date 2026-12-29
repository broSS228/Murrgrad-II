import {WARDROBE_ITEMS, type CaseId} from './stage2Content';
import {FOOD_ITEMS} from './gameContent';
import {PS2_STARTER_WARDROBE_IDS, type GameState} from '../game/gameLogic';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export type AchievementCategory = 'streaks' | 'care' | 'arcade' | 'wardrobe' | 'atmosphere';

export type AchievementId =
  | 'streak_2'
  | 'streak_5'
  | 'streak_10'
  | 'streak_20'
  | 'streak_40'
  | 'streak_67'
  | 'streak_100'
  | 'streak_365'
  | 'first_pelmeni'
  | 'gourmet_12'
  | 'pet_25'
  | 'pet_200'
  | 'sweet_dreams_5'
  | 'hello_doggy'
  | 'arcade_trio'
  | 'neon_rider_1500'
  | 'arkanoid_breaker_99'
  | 'suika_chef'
  | 'collector_5'
  | 'collector_25'
  | 'fashionista_10'
  | 'fashionista_20'
  | 'stylist_presets'
  | 'first_legendary'
  | 'first_mythic'
  | 'postman_10'
  | 'holiday_vibe'
  | 'secret_first_easter_egg'
  | 'pet_marina_dog'
  | 'secret_teddy_bear';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  emoji: string;
  tier: AchievementTier;
  category: AchievementCategory;
  target: number;
  coinReward: number;
  /** Опциональный бесплатный кейс-токен в награду */
  freeCaseReward?: {
    caseId: CaseId;
    label: string;
  };
  /** Секретный трофей — до открытия скрыт как ??? */
  secret?: boolean;
}

export interface EvaluatedAchievement {
  definition: AchievementDefinition;
  current: number;
  target: number;
  unlocked: boolean;
  claimed: boolean;
}

export const TIER_META: Record<
  AchievementTier,
  {label: string; badgeClass: string; barClass: string}
> = {
  bronze: {
    label: 'БРОНЗА',
    badgeClass: 'border-[#d97706]/70 bg-[#2b1708] text-[#fdba74]',
    barClass: 'from-[#b45309] to-[#fb923c]',
  },
  silver: {
    label: 'СЕРЕБРО',
    badgeClass: 'border-[#94a3b8]/75 bg-[#1b2233] text-[#e2e8f0]',
    barClass: 'from-[#64748b] to-[#e2e8f0]',
  },
  gold: {
    label: 'ЗОЛОТО',
    badgeClass: 'border-[#fbbf24]/85 bg-[#332208] text-[#fde047]',
    barClass: 'from-[#d97706] to-[#fde047]',
  },
  platinum: {
    label: 'ПЛАТИНА',
    badgeClass: 'border-[#f472b6]/85 bg-[#2e0c36] text-[#fbcfe8] shadow-[0_0_8px_rgba(244,114,182,0.55)]',
    barClass: 'from-[#ec4899] via-[#a855f7] to-[#38bdf8]',
  },
};

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // === СТРИКИ ПОСЕЩЕНИЙ ===
  {
    id: 'streak_2',
    title: 'Два дня вместе',
    description: 'Заходи в Муррград 2 дня подряд',
    emoji: '🔥',
    tier: 'bronze',
    category: 'streaks',
    target: 2,
    coinReward: 40,
  },
  {
    id: 'streak_5',
    title: 'Рабочая пятидневка',
    description: 'Достигни стрика 5 дней подряд',
    emoji: '🔥',
    tier: 'bronze',
    category: 'streaks',
    target: 5,
    coinReward: 100,
  },
  {
    id: 'streak_10',
    title: 'Десяточка тепла',
    description: 'Достигни стрика 10 дней подряд',
    emoji: '✨',
    tier: 'silver',
    category: 'streaks',
    target: 10,
    coinReward: 200,
  },
  {
    id: 'streak_20',
    title: 'Двадцать вечеров',
    description: 'Достигни стрика 20 дней подряд',
    emoji: '💜',
    tier: 'silver',
    category: 'streaks',
    target: 20,
    coinReward: 350,
  },
  {
    id: 'streak_40',
    title: 'Сорок закатов',
    description: 'Достигни стрика 40 дней подряд',
    emoji: '🌟',
    tier: 'gold',
    category: 'streaks',
    target: 40,
    coinReward: 600,
    freeCaseReward: {
      caseId: 'common_case',
      label: '+1 Обычный кейс',
    },
  },
  {
    id: 'streak_67',
    title: 'Легендарные 67',
    description: 'Достигни легендарного стрика 67 дней подряд',
    emoji: '👑',
    tier: 'platinum',
    category: 'streaks',
    target: 67,
    coinReward: 1000,
    freeCaseReward: {
      caseId: 'legendary_case',
      label: '+1 Легендарный кейс',
    },
  },
  {
    id: 'streak_100',
    title: 'Сотня дней любви',
    description: 'Достигни стрика 100 дней подряд',
    emoji: '💎',
    tier: 'platinum',
    category: 'streaks',
    target: 100,
    coinReward: 1500,
  },
  {
    id: 'streak_365',
    title: 'Целый год в Муррграде',
    description: 'Достигни стрика 365 дней подряд',
    emoji: '🏆',
    tier: 'platinum',
    category: 'streaks',
    target: 365,
    coinReward: 3000,
  },
  // === ЗАБОТА О КОТЁНКЕ ===
  {
    id: 'first_pelmeni',
    title: 'Первые пельмешки',
    description: 'Покорми котёнка вкусняшкой из холодильника',
    emoji: '🥟',
    tier: 'bronze',
    category: 'care',
    target: 1,
    coinReward: 30,
  },
  {
    id: 'gourmet_12',
    title: 'Гурман Муррграда',
    description: 'Попробуй все 12 блюд из холодильника',
    emoji: '🍔',
    tier: 'gold',
    category: 'care',
    target: FOOD_ITEMS.length,
    coinReward: 250,
  },
  {
    id: 'pet_25',
    title: 'Ласковые лапки',
    description: 'Погладь котёнка 25 раз',
    emoji: '💜',
    tier: 'bronze',
    category: 'care',
    target: 25,
    coinReward: 50,
  },
  {
    id: 'pet_200',
    title: 'Мастер мурчания',
    description: 'Погладь котёнка 200 раз',
    emoji: '😻',
    tier: 'silver',
    category: 'care',
    target: 200,
    coinReward: 200,
  },
  {
    id: 'sweet_dreams_5',
    title: 'Хранитель снов',
    description: 'Уложи котёнка спать на кроватку 5 раз',
    emoji: '🌙',
    tier: 'bronze',
    category: 'care',
    target: 5,
    coinReward: 60,
  },
  {
    id: 'hello_doggy',
    title: 'Привет, собачка!',
    description: 'Погладь сонную собачку в комнате Марины',
    emoji: '🐾',
    tier: 'bronze',
    category: 'care',
    target: 1,
    coinReward: 50,
  },
  // === ИГРЫ PS1 ARCADE ===
  {
    id: 'arcade_trio',
    title: 'Игроман PS1',
    description: 'Сыграй во все 3 игры зала PS1 ARCADE',
    emoji: '🎮',
    tier: 'bronze',
    category: 'arcade',
    target: 3,
    coinReward: 80,
  },
  {
    id: 'neon_rider_1500',
    title: 'Неоновый гонщик',
    description: 'Набери 1500+ очков в «НЕОН-РАЙДЕР 99»',
    emoji: '🏎️',
    tier: 'silver',
    category: 'arcade',
    target: 1500,
    coinReward: 200,
  },
  {
    id: 'arkanoid_breaker_99',
    title: 'Разрушитель 99',
    description: 'Разбей 100 блоков суммарно или пройди 2-ю волну в «Неон-Арканоид 99»',
    emoji: '🧱',
    tier: 'silver',
    category: 'arcade',
    target: 100,
    coinReward: 180,
  },
  {
    id: 'suika_chef',
    title: 'Шеф-повар Суики',
    description: 'Скрафти Бургер или Пельмешки со сметаной в «Суика: Вкусняшки 99»',
    emoji: '🥟',
    tier: 'gold',
    category: 'arcade',
    target: 1,
    coinReward: 300,
  },
  // === ШКАФ И КЕЙСЫ ===
  {
    id: 'collector_5',
    title: 'Первая партия',
    description: 'Открой 5 кейсов в Муррграде',
    emoji: '🎁',
    tier: 'bronze',
    category: 'wardrobe',
    target: 5,
    coinReward: 100,
  },
  {
    id: 'collector_25',
    title: 'Кейс-магнат',
    description: 'Открой 25 кейсов в Муррграде',
    emoji: '💼',
    tier: 'gold',
    category: 'wardrobe',
    target: 25,
    coinReward: 400,
  },
  {
    id: 'fashionista_10',
    title: 'Модный котёнок',
    description: 'Собери 10 вещей в шкафу',
    emoji: '🧥',
    tier: 'silver',
    category: 'wardrobe',
    target: 10,
    coinReward: 150,
  },
  {
    id: 'fashionista_20',
    title: 'Икона стиля PS1',
    description: 'Собери 20 вещей в шкафу',
    emoji: '🕶️',
    tier: 'gold',
    category: 'wardrobe',
    target: 20,
    coinReward: 350,
  },
  {
    id: 'stylist_presets',
    title: 'Стилист 1999',
    description: 'Сохрани все 3 пресета образов «СЕТ 1–3»',
    emoji: '💾',
    tier: 'bronze',
    category: 'wardrobe',
    target: 3,
    coinReward: 80,
  },
  {
    id: 'first_legendary',
    title: 'Золотой дроп',
    description: 'Выбей свою первую Легендарку из кейса',
    emoji: '⭐',
    tier: 'gold',
    category: 'wardrobe',
    target: 1,
    coinReward: 400,
  },
  {
    id: 'first_mythic',
    title: 'Засекреченный объект',
    description: 'Раскрой свой первый Мифический предмет',
    emoji: '🌌',
    tier: 'platinum',
    category: 'wardrobe',
    target: 1,
    coinReward: 800,
  },
  // === АТМОСФЕРА И ПОЧТА ===
  {
    id: 'postman_10',
    title: 'Тёплый архив',
    description: 'Прочитай 10 писем дня в Почте Муррграда',
    emoji: '✉️',
    tier: 'silver',
    category: 'atmosphere',
    target: 10,
    coinReward: 120,
  },
  {
    id: 'holiday_vibe',
    title: 'Праздничный вайб',
    description: 'Забери любой подарок по календарю праздников',
    emoji: '🎉',
    tier: 'bronze',
    category: 'atmosphere',
    target: 1,
    coinReward: 100,
  },
  {
    id: 'secret_first_easter_egg',
    title: 'Первая пасхалка 💌',
    description: 'Перевернула полароид и нашла тайную записку от Кошкомальчика',
    emoji: '💌',
    tier: 'gold',
    category: 'atmosphere',
    target: 1,
    coinReward: 150,
    freeCaseReward: {
      caseId: 'common_case',
      label: '+1 Обычный кейс',
    },
    secret: true,
  },
  {
    id: 'pet_marina_dog',
    title: 'Тихий час 💤',
    description: 'Погладила спящую собачку в комнате Марины, не разбудив зверя',
    emoji: '🐶',
    tier: 'bronze',
    category: 'care',
    target: 1,
    coinReward: 50,
    secret: true,
  },
  {
    id: 'secret_teddy_bear',
    title: 'Живой мишка 🧸',
    description: 'Раскрыла тайну плюшевого мишки на кровати в комнате Кошкомальчика',
    emoji: '🧸',
    tier: 'gold',
    category: 'atmosphere',
    target: 1,
    coinReward: 100,
    secret: true,
  },
];

const STARTER_WARDROBE_SET = new Set<string>(PS2_STARTER_WARDROBE_IDS);
const WARDROBE_ID_SET = new Set<string>(WARDROBE_ITEMS.map((item) => item.id));
const LEGENDARY_ID_SET = new Set<string>(
  WARDROBE_ITEMS.filter((i) => i.rarity === 'legendary' && !STARTER_WARDROBE_SET.has(i.id)).map(
    (i) => i.id,
  ),
);
const MYTHIC_ID_SET = new Set<string>(
  WARDROBE_ITEMS.filter((i) => i.rarity === 'mythic').map((i) => i.id),
);

function getProgressForAchievement(id: AchievementId, state: GameState): number {
  const flags = state.achievementFlags;
  switch (id) {
    case 'streak_2':
    case 'streak_5':
    case 'streak_10':
    case 'streak_20':
    case 'streak_40':
    case 'streak_67':
    case 'streak_100':
    case 'streak_365':
      return state.progression.streakDays;
    case 'first_pelmeni':
      return state.progression.totalFeeds;
    case 'gourmet_12':
      return state.progression.triedFoodIds.length;
    case 'pet_25':
    case 'pet_200':
      return state.progression.totalPets;
    case 'sweet_dreams_5':
      return state.progression.totalSleeps;
    case 'hello_doggy':
      return flags.hasPettedDoggy || state.lastDogTapAt > 0 ? 1 : 0;
    case 'arcade_trio': {
      const a = state.gameStats.playedNeonRider || state.gameStats.bestNeonRiderScore > 0 ? 1 : 0;
      const b = state.gameStats.playedArkanoid || (state.gameStats.bestArkanoidScore ?? 0) > 0 ? 1 : 0;
      const c = state.gameStats.playedSuika || (state.gameStats.bestSuikaScore ?? 0) > 0 ? 1 : 0;
      return a + b + c;
    }
    case 'neon_rider_1500':
      return state.gameStats.bestNeonRiderScore;
    case 'arkanoid_breaker_99':
      return (state.gameStats.arkanoidBestWave ?? 0) >= 2
        ? 100
        : (state.gameStats.arkanoidBlocksBroken ?? 0);
    case 'suika_chef':
      return (state.gameStats.suikaMaxTier ?? -1) >= 8 ? 1 : 0;
    case 'collector_5':
    case 'collector_25':
      return state.gameStats.totalCasesOpened;
    case 'fashionista_10':
    case 'fashionista_20':
      return state.ownedItems.filter((itemId) => WARDROBE_ID_SET.has(itemId)).length;
    case 'stylist_presets':
      return (state.savedOutfits ?? []).filter((slot) => slot !== null).length;
    case 'first_legendary': {
      const hasLeg =
        flags.hasWonLegendary ||
        state.ownedItems.some((itemId) => LEGENDARY_ID_SET.has(itemId)) ||
        state.coupons.some((c) => c.rarity === 'legendary');
      return hasLeg ? 1 : 0;
    }
    case 'first_mythic': {
      const hasMyth =
        flags.hasRevealedMythic ||
        state.ownedItems.some((itemId) => MYTHIC_ID_SET.has(itemId)) ||
        state.coupons.some((c) => c.rarity === 'mythic');
      return hasMyth ? 1 : 0;
    }
    case 'postman_10':
      return state.readDailyLetterDates.length;
    case 'holiday_vibe':
      return state.claimedHolidayIds.length;
    case 'secret_first_easter_egg':
      return flags.foundFirstEasterEgg ? 1 : 0;
    case 'pet_marina_dog':
      return flags.hasPettedDoggy || state.lastDogTapAt > 0 ? 1 : 0;
    case 'secret_teddy_bear':
      return state.teddyEasterEggFound ? 1 : 0;
  }
}

export function evaluateAchievements(state: GameState): EvaluatedAchievement[] {
  const claimedSet = new Set(state.claimedAchievementIds);
  return ACHIEVEMENTS.map((definition) => {
    const rawCurrent = getProgressForAchievement(definition.id, state);
    const current = Math.min(definition.target, Math.max(0, rawCurrent));
    return {
      definition,
      current,
      target: definition.target,
      unlocked: rawCurrent >= definition.target,
      claimed: claimedSet.has(definition.id),
    };
  });
}

export function getClaimableAchievementCount(state: GameState): number {
  return evaluateAchievements(state).filter((a) => a.unlocked && !a.claimed).length;
}
