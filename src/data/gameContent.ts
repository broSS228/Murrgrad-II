import {ASSETS, type RoomAssetKey} from '../config/assets';

export interface FoodItem {
  id: keyof typeof ASSETS.food;
  name: string;
  shortNote: string;
  price: number;
  hungerBonus: number;
  moodBonus: number;
  energyBonus: number;
  reaction: string;
  emoji: string;
  accentColor: string;
  isHit?: boolean;
  triggersHyper?: boolean;
}

export interface MusicTrack {
  id: keyof typeof ASSETS.audio.tracks;
  artist: string;
  title: string;
  src: string;
  durationSec: number;
  vinylColor: string;
}

export interface RoomInfo {
  id: RoomAssetKey;
  title: string;
  shortTitle: string;
  subtitle: string;
}

export const ROOMS: Record<RoomAssetKey, RoomInfo> = {
  marina: {
    id: 'marina',
    title: 'Комната Марины',
    shortTitle: 'У Марины',
    subtitle: 'Розовый уют и сонная собачка',
  },
  catboy: {
    id: 'catboy',
    title: 'В гостях у Кошкомальчика',
    shortTitle: 'У Кошкомальчика',
    subtitle: 'Неон, ПК и сабвуфер',
  },
};

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: 'pelmeni_smetana',
    name: 'Пельмешки со сметаной',
    shortNote: 'Главный хит Муррграда',
    price: 40,
    hungerBonus: 36,
    moodBonus: 32,
    energyBonus: 10,
    reaction: 'ПЕЛЬМЕШКИ СО СМЕТАНОЙ!! Котя, я тебя обожаю 💜',
    emoji: '🥟',
    accentColor: '#c084fc',
    isHit: true,
  },
  {
    id: 'pelmeni',
    name: 'Пельмешки',
    shortNote: 'Тёплая классика',
    price: 25,
    hungerBonus: 26,
    moodBonus: 14,
    energyBonus: 6,
    reaction: 'Ооо, горяченькие пельмешки! Мурр-ням, Кися~',
    emoji: '🥟',
    accentColor: '#f472b6',
  },
  {
    id: 'haribo',
    name: 'Мармеладки Haribo',
    shortNote: 'Сладкие мишки',
    price: 20,
    hungerBonus: 10,
    moodBonus: 20,
    energyBonus: 8,
    reaction: 'Мишки Haribo! Такие же мягенькие, как мои лапки 💜',
    emoji: '🧸',
    accentColor: '#fb7185',
  },
  {
    id: 'milka',
    name: 'Шоколадка Milka',
    shortNote: 'Фиолетовая нежность',
    price: 30,
    hungerBonus: 16,
    moodBonus: 24,
    energyBonus: 12,
    reaction: 'Фиолетовая Milka под цвет моих глаз — тупа мi! 💜',
    emoji: '🍫',
    accentColor: '#a855f7',
  },
  {
    id: 'energy_drink',
    name: 'Энергетик',
    shortNote: 'Режим турбо-котёнка',
    price: 35,
    hungerBonus: 5,
    moodBonus: 16,
    energyBonus: 48,
    reaction: 'ВЖУХ!! Я СКОРОСТЬ!! СКАЖИ «МЯУ» БЫСТРЕЕ!! ⚡💜',
    emoji: '⚡',
    accentColor: '#38bdf8',
    triggersHyper: true,
  },
  {
    id: 'strawberry_mojito',
    name: 'Клубничный мохито',
    shortNote: 'Освежает и бодрит',
    price: 30,
    hungerBonus: 12,
    moodBonus: 22,
    energyBonus: 14,
    reaction: 'Ммм, клубничный мохито! Красотка, ты знаешь толк 🍓',
    emoji: '🍓',
    accentColor: '#f43f5e',
  },
  {
    id: 'cheese_sticks',
    name: 'Сырные палочки',
    shortNote: 'Тянется сырок',
    price: 28,
    hungerBonus: 24,
    moodBonus: 16,
    energyBonus: 6,
    reaction: 'Ооо, как тянется сыр! Котёнок, это восторг 🧀',
    emoji: '🧀',
    accentColor: '#fbbf24',
  },
  {
    id: 'burger',
    name: 'Бургер',
    shortNote: 'Сочный и сытный',
    price: 45,
    hungerBonus: 44,
    moodBonus: 18,
    energyBonus: 8,
    reaction: 'Какой сочный бургер! Еле держу двумя лапками 🍔',
    emoji: '🍔',
    accentColor: '#fb923c',
  },
  {
    id: 'fries',
    name: 'Картошка фри',
    shortNote: 'Золотистый хруст',
    price: 25,
    hungerBonus: 20,
    moodBonus: 15,
    energyBonus: 5,
    reaction: 'Хрум-хрум! Котя, угощайся самой длинной штучкой 🍟',
    emoji: '🍟',
    accentColor: '#facc15',
  },
  {
    id: 'chupa_chups',
    name: 'Чупа-чупс',
    shortNote: 'Сладкий леденец',
    price: 15,
    hungerBonus: 6,
    moodBonus: 18,
    energyBonus: 6,
    reaction: 'Сладенько! Теперь я ещё более милый Кошкомальчик 🍭',
    emoji: '🍭',
    accentColor: '#f472b6',
  },
  {
    id: 'pocky',
    name: 'Pocky',
    shortNote: 'Хрустящие палочки',
    price: 22,
    hungerBonus: 12,
    moodBonus: 20,
    energyBonus: 6,
    reaction: 'Хрусть Pocky — и сердечко тает! Поделимся, Кися? 💜',
    emoji: '🥢',
    accentColor: '#ec4899',
  },
  {
    id: 'lays',
    name: 'Чипсы Lay’s',
    shortNote: 'Хруст на всю комнату',
    price: 24,
    hungerBonus: 18,
    moodBonus: 15,
    energyBonus: 4,
    reaction: 'Хрустю Lay’s на всю комнату! Сори, Красотка, слишком вкусно 🥔',
    emoji: '🥔',
    accentColor: '#eab308',
  },
];

/**
 * Раскладка всех 12 блюд строго по 3 горизонтальным решётчатым полкам PS1-холодильника (по 4 в ряд).
 */
export const FRIDGE_SHELVES: ReadonlyArray<ReadonlyArray<FoodItem['id']>> = [
  ['pelmeni_smetana', 'pelmeni', 'burger', 'fries'],
  ['cheese_sticks', 'lays', 'milka', 'haribo'],
  ['energy_drink', 'strawberry_mojito', 'pocky', 'chupa_chups'],
];

export const KITTEN_QUOTES = {
  idle: [
    'Скажи «мяу» 💜',
    'тупа мi',
    'Я твой Кошкомальчик',
    'Где мои пельмешки со сметаной?',
    'Котя, ты сегодня особенно красивая 💜',
    'Котёнок, погладь меня за ушком~',
    'Кися, давай просто полежим и помурчим?',
    'Красотка, ты лучшая хозяйка Муррграда!',
    'Мурр... Котя, а мы сегодня включим музыку?',
    'тупа мi, когда рядом моя Кися 💜',
    'Я твой Кошкомальчик, и я требую обнимашек!',
    'Котёнок, как твой день? Расскажи мне~',
  ],
  petted: [
    'Мурррр... Котя, не останавливайся 💜',
    'Скажи «мяу» 💜',
    'Ооо, вот тут за ушком! Кися, ты волшебница~',
    'Мур-мур! Я твой Кошкомальчик навсегда 💜',
    'Красотка, от твоих рук сразу +100 к уюту!',
    'тупа мi, когда меня гладит мой Котёнок~',
  ],
  sulky: [
    'Котя, я дуюсь... Где мои пельмешки со сметаной? 🥺',
    'Кися, мне грустненько, погладь меня пожалуйста...',
    'Котёнок, животик урчит... Хочу вкусняшку из холодильника!',
    'Красотка, не забывай про своего Кошкомальчика 💜',
  ],
  sleep: [
    'Мурр... сладких снов, Котя... zZz 💜',
    'Сплю на твоём пледике, Кися... zZz',
    'Мне снятся пельмешки со сметаной... zZz',
  ],
  hyper: [
    'ВЖУХ!! Я БЕГУ ПО ПОТОЛКУ, КОТЯ!! ⚡',
    'ТУПА МI НА МАКСИМАЛКАХ!! СКАЖИ «МЯУ»!! ⚡💜',
    'ЭНЕРГИЯ 1000%!! КРАСОТКА, ЛОВИ МЕНЯ!!',
  ],
  dogTap: [
    'Собачка тоже тебя любит, Котя! 🐾💜',
    'Гав-мяу! Наша маленькая подружка проснулась~',
    'Кися, смотри как она хвостиком виляет!',
  ],
  roomSwitch: {
    marina: 'Дома у моей Красотки так уютно 💜',
    catboy: 'Добро пожаловать ко мне, Котя! Включай сабвуфер 🎵',
  },
} as const;

export const PLAYLIST_TRACKS: MusicTrack[] = [
  {
    id: 'track1',
    artist: 'Animal ДжаZ',
    title: 'Три полоски',
    src: ASSETS.audio.tracks.track1,
    durationSec: 238,
    vinylColor: '#a855f7',
  },
  {
    id: 'track2',
    artist: 'Joost',
    title: 'Europapa',
    src: ASSETS.audio.tracks.track2,
    durationSec: 160,
    vinylColor: '#38bdf8',
  },
  {
    id: 'track3',
    artist: 'Земфира',
    title: 'Искала',
    src: ASSETS.audio.tracks.track3,
    durationSec: 214,
    vinylColor: '#f472b6',
  },
  {
    id: 'track4',
    artist: 'Тату',
    title: 'Нас не догонят',
    src: ASSETS.audio.tracks.track4,
    durationSec: 261,
    vinylColor: '#e879f9',
  },
  {
    id: 'track5',
    artist: 'Потап и Настя',
    title: 'Чумачечая весна',
    src: ASSETS.audio.tracks.track5,
    durationSec: 196,
    vinylColor: '#fb7185',
  },
  {
    id: 'track6',
    artist: 'Тина Кароль',
    title: 'Ноченька',
    src: ASSETS.audio.tracks.track6,
    durationSec: 210,
    vinylColor: '#c084fc',
  },
];

export const MARINA_COMPLIMENTS: string[] = [
  'Марина, ты самое тёплое и светлое чудо в этом мире. Я очень по тебе скучаю 💜',
  'Котя, твоя улыбка способна разогнать любые тучи за одну секунду. Просто помни об этом!',
  'Кися, даже когда мы не рядом, в моём сердце всегда горит розовая гирлянда для тебя ✨',
  'Красотка, ты невероятно красивая, нежная и настоящая. Мне так повезло с тобой!',
  'Котёнок, если бы можно было обнять тебя прямо через экран — я бы не отпускал весь вечер 💜',
  'Марина, ты — мой самый любимый человек, мой уют и мой главный повод улыбаться каждый день.',
  'Знаешь, что такое идеальный вечер? Ты, тёплый плед, пельмешки со сметаной и мурчание рядом.',
  'Котя, ты потрясающая — в каждой мелочи, в каждом слове, в каждом взгляде 💜',
  'Кися, когда ты скучаешь, просто знай: твой Кошкомальчик прямо сейчас думает о тебе!',
  'Красотка, ты делаешь этот мир мягче, красивее и добрее одним своим присутствием.',
  'Марина, у тебя самая уютная душа на свете. Береги себя и отдыхай, когда устаёшь 💜',
  'Котёнок, ты достойна всех мармеладок Haribo, всех фиолетовых звёзд и бесконечных обнимашек!',
  'тупа мi — это когда я смотрю на тебя и снова влюбляюсь как в первый раз 💜',
  'Кися, мне нравится в тебе абсолютно всё: твой смех, твой вкус, твоя нежность и твой характер.',
  'Марина, ты сияешь ярче любой неоновой подсветки. Никогда не сомневайся в себе ✨',
  'Котя, посылаю тебе миллион мягких лапок, тёплых поцелуев и самое громкое мурр-мурр!',
  'Красотка, с тобой даже самый обычный вторник превращается в маленький праздник 💜',
  'Котёнок, пусть сегодня у тебя всё складывается легко, красиво и без лишних тревог.',
  'Марина, спасибо, что ты есть. Рядом с тобой чувствуешь себя по-настоящему дома 💜',
  'Скажи «мяу» 💜 Потому что я безумно скучаю по тебе, моя самая любимая Кися!',
];
