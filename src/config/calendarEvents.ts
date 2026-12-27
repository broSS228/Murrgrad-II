/**
 * Годовой календарь праздников «Муррграда» (2026–2027+).
 * Все проверки завязаны на переданную дату из единого хелпера `getGameDate()`,
 * чтобы любой праздник мгновенно тестировался через симулятор даты в Дебаг-меню.
 */

export type HolidayId = 'new_year' | 'feb_12' | 'feb_14' | 'feb_15' | 'mar_8';
export type SeasonalAtmosphereKind = 'snow' | 'hearts' | 'petals';

export interface HolidayEvent {
  id: HolidayId;
  /** Канонический ключ YYYY-MM-DD для защиты от повторного получения подарка */
  claimKey: string;
  dateLabel: string;
  title: string;
  shortTitle: string;
  emoji: string;
  atmosphere: SeasonalAtmosphereKind;
  coinReward: number;
  badgeId: string;
  badgeLabel: string;
  bonusNote: string;
  letterTitle: string;
  letterBody: string;
  kittenQuotes: readonly string[];
}

export interface HolidayCalendarSlot {
  id: HolidayId;
  claimKey: string;
  dateLabel: string;
  title: string;
  emoji: string;
  coinReward: number;
  badgeLabel: string;
  isToday: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildNewYearEvent(celebrationYear: number): HolidayEvent {
  return {
    id: 'new_year',
    claimKey: `${celebrationYear}-01-01`,
    dateLabel: '31 дек — 7 янв',
    title: `Новый год ${celebrationYear}`,
    shortTitle: 'Новый год',
    emoji: '❄️',
    atmosphere: 'snow',
    coinReward: 500,
    badgeId: `ny_${celebrationYear}`,
    badgeLabel: `Снежинка ${celebrationYear} ❄️`,
    bonusNote: `+500 монет + памятный значок «Снежинка ${celebrationYear}» и +100% уюта`,
    letterTitle: `С Новым ${celebrationYear} годом, Котя! ❄️`,
    letterBody:
      'Мариночка, пусть этот год будет самым мягким, тёплым и нашим. Хочу, чтобы рядом всегда были гирлянды, горячие пельмешки со сметаной, любимые треки в наушниках и я — с самыми крепкими обнимашками. Спасибо тебе за всё тепло, что ты приносишь в мою жизнь. Забирай новогодний подарок из Муррграда и загадывай самое смелое желание 💜',
    kittenQuotes: [
      'С Новым годом, Котя!! Смотри, в комнате идёт пиксельный снежок ❄️💜',
      'Кися, загляни в Почту — там лежит твой новогодний подарок! 🎁❄️',
      'Мурр... пахнет мандаринками, гирляндами и пельмешками! С праздником, Мариночка ✨',
    ],
  };
}

function buildFeb12Event(year: number): HolidayEvent {
  return {
    id: 'feb_12',
    claimKey: `${year}-02-12`,
    dateLabel: '12 февраля',
    title: 'Особый день — 12 февраля',
    shortTitle: '12 февраля',
    emoji: '💜',
    atmosphere: 'hearts',
    coinReward: 300,
    badgeId: `feb12_${year}`,
    badgeLabel: 'Наше 12 февраля 💜',
    bonusNote: '+300 монет + памятный значок «Наше 12 февраля»',
    letterTitle: 'С нашим особенным 12 февраля, Кися 💜',
    letterBody:
      'Котя, эта дата для меня совсем не обычная, и я никогда про неё не забуду. Мне безумно тепло от одной мысли, что у нас есть свои особенные дни, свои шутки, своё «тупа мi» и этот уютный мир на двоих. Обнимаю тебя так крепко, как только можно — ты самое красивое, что со мной случилось 💜',
    kittenQuotes: [
      'Котя, сегодня наше 12 февраля! В Почте ждёт особенная открытка 💜',
      'Мурр-мяу! Повсюду летают фиолетовые сердечки специально для тебя ✨',
      'Кися, я так рад, что сегодня именно этот день. Забери подарок в Почте 💌',
    ],
  };
}

function buildFeb14Event(year: number): HolidayEvent {
  return {
    id: 'feb_14',
    claimKey: `${year}-02-14`,
    dateLabel: '14 февраля',
    title: 'День всех влюблённых',
    shortTitle: '14 февраля',
    emoji: '💌',
    atmosphere: 'hearts',
    coinReward: 300,
    badgeId: `feb14_${year}`,
    badgeLabel: 'Валентинка Муррграда 💌',
    bonusNote: '+300 монет + памятный значок «Валентинка Муррграда»',
    letterTitle: 'Твоя валентинка от Кошкомальчика 💌',
    letterBody:
      'Марина, я влюбляюсь в тебя заново каждый раз, когда вижу твою улыбку или слышу твой голос. Не нужны никакие пафосные речи — просто знай, что ты мой самый родной человек, моя главная красотка и мой уют. Скажи «мяу» и забирай свою праздничную валентинку с монетками 💜',
    kittenQuotes: [
      'С 14 февраля, моя любимая Красотка! Открой Почту — там валентинка 💌💜',
      'Скажи «мяу» 💜 Сегодня день самых нежных обнимашек и поцелуев!',
      'Муррр... я твой Кошкомальчик навсегда, Кися! С Днём влюблённых 💗',
    ],
  };
}

function buildFeb15Event(year: number): HolidayEvent {
  return {
    id: 'feb_15',
    claimKey: `${year}-02-15`,
    dateLabel: '15 февраля',
    title: 'Наш день — 15 февраля',
    shortTitle: '15 февраля',
    emoji: '✨',
    atmosphere: 'hearts',
    coinReward: 300,
    badgeId: `feb15_${year}`,
    badgeLabel: 'Тепло 15 февраля ✨',
    bonusNote: '+300 монет + памятный значок «Тепло 15 февраля»',
    letterTitle: 'Ещё один наш особенный день — 15 февраля ✨',
    letterBody:
      'Кися, пока у всех праздник уже закончился, у нас тепло продолжается! 15 февраля — ещё одна важная для нас точка в календаре, и мне хотелось лично напомнить: я рядом, я очень тебя ценю и всегда готов принести тебе любимых мармеладок, укутать в плед и просто слушать тебя часами 💜',
    kittenQuotes: [
      'Котя, сегодня 15 февраля — наш праздник продолжается! Загляни в Почту ✨💜',
      'Мурр... ещё один день сердечек и нежности только для моей Мариночки 💗',
      'Кися, в Почте для тебя свежий подарок к 15 февраля — не забудь забрать! 🎁',
    ],
  };
}

function buildMar8Event(year: number): HolidayEvent {
  return {
    id: 'mar_8',
    claimKey: `${year}-03-08`,
    dateLabel: '8 марта',
    title: 'С 8 Марта, Мариночка!',
    shortTitle: '8 марта',
    emoji: '🌸',
    atmosphere: 'petals',
    coinReward: 350,
    badgeId: `mar8_${year}`,
    badgeLabel: 'Весна Марины 🌸',
    bonusNote: '+350 монет + весенний статус «Весна Марины 🌸»',
    letterTitle: 'С 8 Марта, самая красивая девочка 🌸',
    letterBody:
      'Мариночка, с весной тебя! Ты — та самая нежность, от которой внутри всё расцветает быстрее любых тюльпанов. Желаю тебе лёгкости, сияющих глаз, только приятных сюрпризов и чтобы ни одна мелочь не портила твоё настроение. Пусть эта весна носит тебя на руках — а я помогу 🌸💜',
    kittenQuotes: [
      'С 8 Марта, Красотка!! Смотри, какие весенние лепестки кружатся в комнате 🌸💜',
      'Мариночка, с праздником весны! В Почте лежит твой весенний букет и подарок 🌷',
      'Мурр~ Самой нежной, красивой и любимой Кисе — целое море цветов! 🌸✨',
    ],
  };
}

/**
 * Возвращает активный праздник для указанной игровой даты (или null в обычный день).
 */
export function getActiveHolidayEvent(date: Date): HolidayEvent | null {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate(); // 1..31

  if (month === 12 && day === 31) {
    return buildNewYearEvent(year + 1);
  }
  if (month === 1 && day >= 1 && day <= 7) {
    return buildNewYearEvent(year);
  }
  if (month === 2 && day === 12) {
    return buildFeb12Event(year);
  }
  if (month === 2 && day === 14) {
    return buildFeb14Event(year);
  }
  if (month === 2 && day === 15) {
    return buildFeb15Event(year);
  }
  if (month === 3 && day === 8) {
    return buildMar8Event(year);
  }
  return null;
}

/**
 * Возвращает полный обзор всех 5 праздников календарного года для вкладки «ПРАЗДНИКИ».
 */
export function getHolidayCalendarOverview(date: Date): HolidayCalendarSlot[] {
  const active = getActiveHolidayEvent(date);
  const year = date.getMonth() === 11 && date.getDate() === 31 ? date.getFullYear() + 1 : date.getFullYear();
  const events: HolidayEvent[] = [
    buildNewYearEvent(year),
    buildFeb12Event(year),
    buildFeb14Event(year),
    buildFeb15Event(year),
    buildMar8Event(year),
  ];

  return events.map((ev) => ({
    id: ev.id,
    claimKey: ev.claimKey,
    dateLabel: ev.dateLabel,
    title: ev.title,
    emoji: ev.emoji,
    coinReward: ev.coinReward,
    badgeLabel: ev.badgeLabel,
    isToday: active?.id === ev.id,
  }));
}

export function formatRussianCalendarDate(date: Date): string {
  const months = [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatShortDayMonth(isoKey: string): string {
  const parts = isoKey.split('-');
  if (parts.length !== 3) return isoKey;
  return `${pad2(Number(parts[2]))}.${pad2(Number(parts[1]))}.${parts[0]}`;
}
