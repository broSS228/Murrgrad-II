import type {EquippedItems, KittenStats} from '../game/gameLogic';
import type {CatTimeOfDay} from './catPhrases';

/**
 * Короткие живые реакции котёнка на конкретные шмотки и аксессуары:
 * звучат при надевании в Шкафу и изредка в комнате, не трогая `src/data/catPhrases.ts`.
 */
export const OUTFIT_REACTIONS: Readonly<Record<string, readonly string[]>> = {
  // «Худи ZEMFIRA» — про «Искала»
  outfit_zemfira_hoodie: [
    'Я искала тебя годами долгими... и нашла в Муррграде! 🎸💜',
    'Включай «Искала» в плеере, сегодня у нас рок-вечер! 🎵',
    'В худи ZEMFIRA хочется смотреть в окно и подпевать «Искала» 🌙🎸',
  ],

  // «I DON'T SMOKE» — подкол про ЗОЖ
  outfit_idontsmoke_sweater: [
    'Я на ЗОЖе! Только пельмешки со сметаной и чистое мурчание 😤🥗',
    'I DON’T SMOKE — я только выдыхаю аромат свежего борща и пончиков ✨',
    'Самый здоровый котик района! Лапки чистые, режим по расписанию 💅',
  ],

  // «Пижама Клетка» — зевает и зовёт под плед
  outfit_plaid_pajama: [
    'Аааах... *зевает* Пойдём под плед смотреть мультики? 🛌💤',
    'Клетчатая пижамка надета — официальный режим «под пледик и обниматься» 🧸',
    'Что-то лапки сами тянутся к подушке... забирайся под плед, Котя 🌙',
  ],

  // «Выпускница» — «Ваше Величество»
  graduation_dress: [
    'Ваше Величество, к балу в Муррграде всё готово! 🎓✨',
    'Красивая как королева выпускного — кланяюсь, Ваше Величество! 💐',
    'Ленточка блестит, осанка идеальная — ну чисто Ваше Величество 👑',
  ],

  // «Корона 1999» — «Ваше Величество»
  mythic_cyber_crown: [
    'Ваше Величество, трон Муррграда 1999 официально наш! 👑✨',
    'Обращайтесь ко мне строго «Ваше Величество Котик» 😌👑',
    'Кибер-корона на месте — все вкусняшки нести Вашему Величеству! 💎',
  ],

  // «Косуха Рок-Сердце» и «Косуха» — байкерский вайб
  outfit_biker_heart: [
    'Заводи мотор, едем в закат на 120 мурр-километров в час! 🏍️🖤',
    'Кожа, шипы и розовое сердечко — самый грозный байкер подъезда 🤘💖',
    'Бррр-мяу! В такой косухе даже светофоры сами переключаются на зелёный 🏍️',
  ],
  biker_jacket: [
    'Заводи мотор, едем в закат на 120 мурр-километров в час! 🏍️🖤',
    'Кожанка сидит идеально — пора кататься по ночному Муррграду 🤘🔥',
  ],

  // «Россия» — дерзкий вайб
  russia_tee: [
    'Выхожу во двор — все голуби сразу строятся по стойке смирно 😎',
    'Ну всё, район держись: самый дерзкий котик на районе вышел гулять 🔥',
    'В этой футболке у меня +100 к уверенности и -0 к стеснению 💪',
  ],

  // «ACAB» — дерзкий вайб
  outfit_acab_tee: [
    'Правила? Не слышал. У меня лапки и полная свобода панк-кота 😈⚡',
    'Все коты прекрасны, а я — особенно дерзкий сегодня 🤘🔥',
    'Не подходи без вкусняшки, у меня сегодня бунтарское настроение 😎',
  ],

  // Серьги (все варианты слота `ears`)
  cross_earrings: [
    'Звяк-звяк! Ушки теперь сверкают круче диско-шара ✨',
    'Зацени пирсинг! Котя, мне же нереально идут эти серьги? 🖤',
  ],
  acc_earrings_cross: [
    'Серебряные крестики в ушках — чистый Y2K-шик 1999 года ✝️✨',
    'Качаю головой, чтобы серьги блестели на всю комнату! 💫',
  ],
  acc_earrings_hearts: [
    'Сердечки на ушках звенят, когда я радуюсь тебе 💖✨',
    'Милота зашкаливает — посмотри, как сияют серьги-сердечки! 🎀',
  ],
  acc_earrings_stars: [
    'Поймал две звёздочки с неба и повесил на ушки ⭐✨',
    'Звёздные серьги — теперь я официально главный краш Муррграда 🌟',
  ],

  // Мифическая аура / нимб / кристалл
  mythic_prism_aura: [
    'Ого, я свечусь как секретный босс с диска PlayStation! 🌈⚡',
    'Призма-аура заряжена на 999% — вокруг прямо искрит магия ✨🌌',
  ],
  mythic_ps1_halo: [
    'Я сегодня сущий ангелочек... ну почти, если дашь пельмешку 😇✨',
    'Нимб светится так ровно, будто я ни разу не ронял кружки со стола 👼',
  ],
  mythic_holo_crystal: [
    'Мой личный голо-кристалл крутится рядом — чувствую себя магом 1999 года 💎✨',
    'Лови вайб будущего: парящий 3D-кристалл охраняет наш уют 🔮',
  ],
};

const ROOM_PRIORITY_SLOTS: ReadonlyArray<keyof EquippedItems> = [
  'special',
  'head',
  'top',
  'ears',
];

const SLEEPY_OUTFIT_LINE_RE = /зева|подушк|спать|сонн|💤/i;
const FOOD_OUTFIT_LINE_RE = /пельмеш|вкусняшк|борща|пончик/i;
const EVENING_OUTFIT_LINE_RE = /рок-вечер|🌙/i;
const NIGHT_OUTFIT_LINE_RE = /ночному/i;

export function isRoomOutfitReactionAllowed(
  text: string,
  stats?: KittenStats,
  timeOfDay?: CatTimeOfDay,
): boolean {
  if (stats) {
    if (SLEEPY_OUTFIT_LINE_RE.test(text) && stats.energy > 40) {
      return false;
    }
    if (FOOD_OUTFIT_LINE_RE.test(text) && stats.hunger > 45) {
      return false;
    }
  }
  if (timeOfDay) {
    if (NIGHT_OUTFIT_LINE_RE.test(text) && timeOfDay !== 'night') {
      return false;
    }
    if (EVENING_OUTFIT_LINE_RE.test(text) && timeOfDay !== 'evening' && timeOfDay !== 'night') {
      return false;
    }
  }
  return true;
}

export function getOutfitReactionsForItem(itemId: string): readonly string[] {
  return OUTFIT_REACTIONS[itemId] ?? [];
}

export function pickOutfitEquipReaction(itemId: string, rand: number = Math.random()): string | null {
  const list = getOutfitReactionsForItem(itemId);
  if (list.length === 0) return null;
  const clamped = Math.max(0, Math.min(0.999999, Number.isFinite(rand) ? rand : 0));
  return list[Math.floor(clamped * list.length)] ?? list[0];
}

export interface RoomOutfitReactionOptions {
  mentionedItemIdsToday?: ReadonlySet<string> | readonly string[];
  recentTexts?: readonly string[];
  stats?: KittenStats;
  timeOfDay?: CatTimeOfDay;
  rand?: number;
}

export interface PickedRoomOutfitReaction {
  itemId: string;
  text: string;
}

/**
 * Выбирает не более 1 комнатного упоминания за календарный день на каждый надетый `itemId`,
 * фильтрует фразы по текущим статам (`hunger <= 45`, `energy <= 40`), времени суток и антиповтору.
 */
export function pickEligibleRoomOutfitReaction(
  equipped: EquippedItems,
  options: RoomOutfitReactionOptions = {},
): PickedRoomOutfitReaction | null {
  const mentionedSet =
    options.mentionedItemIdsToday instanceof Set
      ? options.mentionedItemIdsToday
      : new Set(options.mentionedItemIdsToday ?? []);
  const recentSet = new Set(options.recentTexts ?? []);

  const perItemEligible: Array<{itemId: string; lines: string[]}> = [];
  for (const slot of ROOM_PRIORITY_SLOTS) {
    const itemId = equipped[slot];
    if (!itemId || mentionedSet.has(itemId)) continue;
    const rawLines = getOutfitReactionsForItem(itemId);
    if (rawLines.length === 0) continue;

    const allowedByContext = rawLines.filter((line) =>
      isRoomOutfitReactionAllowed(line, options.stats, options.timeOfDay),
    );
    if (allowedByContext.length === 0) continue;

    const nonRecent = allowedByContext.filter((line) => !recentSet.has(line));
    const finalLines = nonRecent.length > 0 ? nonRecent : allowedByContext;
    perItemEligible.push({itemId, lines: finalLines});
  }

  if (perItemEligible.length === 0) return null;

  const rawRand = options.rand ?? Math.random();
  const clamped = Math.max(0, Math.min(0.999999, Number.isFinite(rawRand) ? rawRand : 0));
  const itemIdx = Math.floor(clamped * perItemEligible.length);
  const pickedItem = perItemEligible[itemIdx] ?? perItemEligible[0];
  const lineIdx = Math.floor(((clamped * 97) % 1) * pickedItem.lines.length);
  const text = pickedItem.lines[lineIdx] ?? pickedItem.lines[0];

  return {
    itemId: pickedItem.itemId,
    text,
  };
}

export function pickEquippedRoomReaction(
  equipped: EquippedItems,
  rand: number = Math.random(),
): string | null {
  const picked = pickEligibleRoomOutfitReaction(equipped, {rand});
  return picked ? picked.text : null;
}
