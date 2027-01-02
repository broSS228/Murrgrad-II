import type {RoomAssetKey} from '../config/assets';
import {
  CAT_PHRASES,
  type CatPhrase,
  type CatPhraseCategory,
  type CatTimeOfDay,
} from '../data/catPhrases';
import {KITTEN_QUOTES} from '../data/gameContent';
import type {KittenStats} from './gameLogic';
import type {EventThemeId, EventThemeOverride} from './newYearEvent';

export type CatPhraseTrigger = 'pet' | 'idle' | 'feed' | 'room_switch' | 'teddy';

export type StrictHolidayId = 'newyear' | 'valentine' | 'march8';

export const HUNGRY_PHRASE_MAX_HUNGER = 45;
export const SLEEPY_PHRASE_MAX_ENERGY = 40;
export const SAD_PHRASE_MAX_MOOD = 45;
export const FULL_PHRASE_MIN_HUNGER = 85;
export const HAPPY_PHRASE_MIN_MOOD = 75;
export const RECENT_ANTI_REPEAT_LIMIT = 15;
export const ROOM_OUTFIT_MENTION_CHANCE = 0.08;
export const MENTIONED_ITEMS_STORAGE_KEY = 'murrgrad_mentioned_items_v1';

export type MentionedItemsByDate = Record<string, string[]>;

export interface CatPhraseEligibilityContext {
  trigger: CatPhraseTrigger;
  activeRoom: RoomAssetKey;
  activeEventTheme: EventThemeId;
  debugEventOverride?: EventThemeOverride;
  stats: KittenStats;
  gameDate: Date;
  easterEggFound: boolean;
}

export interface CatPhraseContext extends CatPhraseEligibilityContext {
  seenPhraseIds: string[];
  lastPhraseId?: string | null;
  recentPhraseIds?: readonly string[];
}

export interface PickCatPhraseResult {
  phrase: CatPhrase;
  nextSeenPhraseIds: string[];
  deckReset: boolean;
}

export const RARE_PHRASE_CHANCE = 0.03;

const VALID_PHRASE_IDS = new Set<string>(CAT_PHRASES.map((p) => p.id));

/**
 * Возвращает локальную календарную дату в формате `YYYY-MM-DD`.
 */
export function getLocalDateKey(date: Date): string {
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = String(safe.getFullYear());
  const mm = String(safe.getMonth() + 1).padStart(2, '0');
  const dd = String(safe.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Строгая календарная проверка праздника для реплик котёнка (с поддержкой явного Debug-override):
 * - Новый год: строго 31 декабря и 1 января
 * - 14 февраля: строго 14 февраля
 * - 8 марта: строго 8 марта
 * В любой другой день (2 января, 15 февраля, 9 марта, обычный день) без явного Debug-override -> `null` (0% праздничных фраз).
 */
export function resolveStrictPhraseHoliday(
  gameDate: Date,
  debugOverride: EventThemeOverride = 'auto',
): StrictHolidayId | null {
  if (
    debugOverride === 'newyear' ||
    debugOverride === 'valentine' ||
    debugOverride === 'march8'
  ) {
    return debugOverride;
  }
  if (debugOverride === 'default') {
    return null;
  }
  const safe = Number.isNaN(gameDate.getTime()) ? new Date() : gameDate;
  const month = safe.getMonth() + 1;
  const day = safe.getDate();

  if ((month === 12 && day === 31) || (month === 1 && day === 1)) {
    return 'newyear';
  }
  if (month === 2 && day === 14) {
    return 'valentine';
  }
  if (month === 3 && day === 8) {
    return 'march8';
  }
  return null;
}

/**
 * Рассчитывает комфортное время показа реплики в мс:
 * минимум 4600 мс или 68 мс на символ, чтобы длинные фразы не пропадали на полуслове.
 */
export function getSpeechDurationMs(text: string): number {
  return Math.max(4600, text.length * 68);
}

/**
 * Подсчитывает число уникальных открытых фраз из полной базы CAT_PHRASES (220).
 */
export function getSeenPhrasesProgress(seenPhraseIds: string[]): {seen: number; total: number} {
  const uniqueValid = new Set<string>();
  for (const id of seenPhraseIds) {
    if (VALID_PHRASE_IDS.has(id)) {
      uniqueValid.add(id);
    }
  }
  return {
    seen: uniqueValid.size,
    total: CAT_PHRASES.length,
  };
}

export function getTimeOfDayCategory(date: Date): CatTimeOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'day';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * items.length);
  return items[idx] ?? items[0];
}

export function pushRecentHistory(
  history: readonly string[],
  value: string,
  limit: number = RECENT_ANTI_REPEAT_LIMIT,
): string[] {
  if (!value) return [...history];
  const filtered = history.filter((entry) => entry !== value);
  filtered.push(value);
  if (filtered.length > limit) {
    return filtered.slice(filtered.length - limit);
  }
  return filtered;
}

export function pickAntiRepeatItem<T>(
  items: readonly T[],
  recentValues: readonly T[],
  rng: () => number = Math.random,
): T | null {
  if (items.length === 0) return null;
  const recentSet = new Set(recentValues);
  const fresh = items.filter((item) => !recentSet.has(item));
  const pool = fresh.length > 0 ? fresh : items;
  return pickRandom(pool, rng);
}

/**
 * Стат-безопасный выбор ворчливой реплики (`isKittenSulky`):
 * НИКОГДА не жалуется на голод/живот при `hunger > 45` и соблюдает буфер антиповтора.
 */
export function pickStatAwareSulkyQuote(
  stats: KittenStats,
  recentTexts: readonly string[] = [],
  rng: () => number = Math.random,
): string {
  const hungerQuotes = [KITTEN_QUOTES.sulky[0], KITTEN_QUOTES.sulky[2]];
  const moodQuotes = [KITTEN_QUOTES.sulky[1], KITTEN_QUOTES.sulky[3]];

  const candidates: string[] = [];
  if (stats.hunger <= HUNGRY_PHRASE_MAX_HUNGER) {
    candidates.push(...hungerQuotes);
  }
  if (stats.mood <= SAD_PHRASE_MAX_MOOD) {
    candidates.push(...moodQuotes);
  }
  const pool = candidates.length > 0 ? candidates : moodQuotes;
  return pickAntiRepeatItem(pool, recentTexts, rng) ?? pool[0];
}

/**
 * Проверяет, имеет ли право конкретная фраза попасть в пул в текущих условиях:
 * - Строгое соблюдение календарного праздника (0% вне даты праздника и без Debug-override)
 * - Строгое соблюдение времени суток (утро/день/вечер/ночь)
 * - Строгое соблюдение комнаты (`room_boy` vs `room_marina`)
 * - Строгие пороги статов (`hunger <= 45` для голода/просьб о еде, `energy <= 40` для сна/зевоты, `mood <= 45` для грусти/скуки)
 */
export function isPhraseEligibleForContext(
  phrase: CatPhrase,
  ctx: CatPhraseEligibilityContext,
): boolean {
  if (phrase.onlyBeforeEasterEgg && ctx.easterEggFound) {
    return false;
  }

  const strictHoliday = resolveStrictPhraseHoliday(ctx.gameDate, ctx.debugEventOverride ?? 'auto');
  if (phrase.category === 'newyear') {
    if (strictHoliday !== 'newyear') return false;
  } else if (phrase.category === 'valentine') {
    if (strictHoliday !== 'valentine') return false;
  } else if (phrase.category === 'march8') {
    if (strictHoliday !== 'march8') return false;
  }

  const timeOfDay = getTimeOfDayCategory(ctx.gameDate);
  if (
    phrase.category === 'morning' ||
    phrase.category === 'day' ||
    phrase.category === 'evening' ||
    phrase.category === 'night'
  ) {
    if (phrase.category !== timeOfDay) return false;
  }

  if (phrase.category === 'room_boy' && ctx.activeRoom !== 'catboy') {
    return false;
  }
  if (phrase.category === 'room_marina' && ctx.activeRoom !== 'marina') {
    return false;
  }

  if (phrase.category === 'hungry' && ctx.stats.hunger > HUNGRY_PHRASE_MAX_HUNGER) {
    return false;
  }
  if (phrase.category === 'sleepy' && ctx.stats.energy > SLEEPY_PHRASE_MAX_ENERGY) {
    return false;
  }
  if (phrase.category === 'full') {
    const minFull = ctx.trigger === 'feed' ? 80 : FULL_PHRASE_MIN_HUNGER;
    if (ctx.stats.hunger < minFull) return false;
  }
  if (phrase.category === 'happy') {
    if (
      ctx.stats.mood < HAPPY_PHRASE_MIN_MOOD ||
      ctx.stats.hunger <= HUNGRY_PHRASE_MAX_HUNGER ||
      ctx.stats.energy <= SLEEPY_PHRASE_MAX_ENERGY
    ) {
      return false;
    }
  }

  const cond = phrase.conditions;
  if (cond) {
    if (cond.timeOfDay) {
      const allowedTimes = Array.isArray(cond.timeOfDay) ? cond.timeOfDay : [cond.timeOfDay];
      if (!allowedTimes.includes(timeOfDay)) return false;
    }
    if (cond.maxHunger !== undefined) {
      const bypassForFeed = Boolean(cond.allowOnFeedTrigger && ctx.trigger === 'feed');
      if (!bypassForFeed && ctx.stats.hunger > cond.maxHunger) return false;
    }
    if (cond.minHunger !== undefined && ctx.stats.hunger < cond.minHunger) {
      return false;
    }
    if (cond.maxEnergy !== undefined && ctx.stats.energy > cond.maxEnergy) {
      return false;
    }
    if (cond.minEnergy !== undefined && ctx.stats.energy < cond.minEnergy) {
      return false;
    }
    if (cond.maxMood !== undefined && ctx.stats.mood > cond.maxMood) {
      return false;
    }
    if (cond.minMood !== undefined && ctx.stats.mood < cond.minMood) {
      return false;
    }
  }

  return true;
}

export function getEligibleCatPhrases(ctx: CatPhraseEligibilityContext): CatPhrase[] {
  return CAT_PHRASES.filter((phrase) => isPhraseEligibleForContext(phrase, ctx));
}

/**
 * Утилиты дневного лимита упоминаний надетых вещей (`mentionedItemsByDate`, макс. 1 раз в день на каждый `itemId`).
 * Хранится в отдельном лёгком ключе `murrgrad_mentioned_items_v1`, не затрагивая `murrgrad_state_v1` и «Карту памяти».
 */
export function pruneMentionedItemsByDate(
  map: MentionedItemsByDate,
  todayKey: string,
  keepDays: number = 3,
): MentionedItemsByDate {
  const keys = Object.keys(map)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(map[k]))
    .sort();
  const keptKeys = new Set(keys.slice(-Math.max(1, keepDays)));
  keptKeys.add(todayKey);

  const next: MentionedItemsByDate = {};
  for (const k of keys) {
    if (!keptKeys.has(k)) continue;
    const unique = Array.from(
      new Set(map[k].filter((id): id is string => typeof id === 'string' && id.length > 0)),
    );
    if (unique.length > 0) {
      next[k] = unique;
    }
  }
  return next;
}

export function hasMentionedItemOnDate(
  map: MentionedItemsByDate,
  dateKey: string,
  itemId: string,
): boolean {
  const list = map[dateKey];
  return Array.isArray(list) && list.includes(itemId);
}

export function recordMentionedItemOnDate(
  map: MentionedItemsByDate,
  dateKey: string,
  itemId: string,
): MentionedItemsByDate {
  const existing = Array.isArray(map[dateKey]) ? map[dateKey] : [];
  if (existing.includes(itemId)) {
    return pruneMentionedItemsByDate(map, dateKey);
  }
  return pruneMentionedItemsByDate(
    {
      ...map,
      [dateKey]: [...existing, itemId],
    },
    dateKey,
  );
}

export function loadMentionedItemsByDate(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): MentionedItemsByDate {
  if (!storage) return {};
  try {
    const raw = storage.getItem(MENTIONED_ITEMS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: MentionedItemsByDate = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && Array.isArray(value)) {
        out[key] = Array.from(
          new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0)),
        );
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveMentionedItemsByDate(
  map: MentionedItemsByDate,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(MENTIONED_ITEMS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Игнорируем возможную ошибку переполнения quota / приватного режима Safari
  }
}

/**
 * Shuffle-Bag движок выбора фраз из `CAT_PHRASES` (v1.0.1 MAX):
 * - Жесткая фильтрация контекста ДО выбора: 0% праздничных фраз вне дня праздника,
 *   0% просьб о еде при hunger > 45, 0% зевоты/сна при energy > 40, строгое время суток и комната
 * - Без повторов до исчерпания всей доступной контекстной колоды (`seenPhraseIds`)
 * - Глобальный буфер антиповтора на последние 15 показанных фраз (`recentPhraseIds`)
 * - 3% шанс выпадения `rare`
 * - Фразы с `onlyBeforeEasterEgg` доступны строго ДО открытия пасхалки `secret_first_easter_egg`
 */
export function pickNextCatPhrase(
  ctx: CatPhraseContext,
  rng: () => number = Math.random,
): PickCatPhraseResult {
  const eligible = getEligibleCatPhrases(ctx);
  const eligibleIds = new Set(eligible.map((p) => p.id));

  const sanitizedSeen = Array.from(
    new Set(ctx.seenPhraseIds.filter((id) => VALID_PHRASE_IDS.has(id))),
  );
  const seenSet = new Set<string>(sanitizedSeen);

  const recentSet = new Set<string>(
    (ctx.recentPhraseIds ?? []).slice(-RECENT_ANTI_REPEAT_LIMIT),
  );
  if (ctx.lastPhraseId) {
    recentSet.add(ctx.lastPhraseId);
  }

  let basePool = eligible.filter((p) => !seenSet.has(p.id));
  let deckReset = false;

  if (basePool.length === 0) {
    deckReset = true;
    basePool = eligible;
  }

  // Жёстко исключаем последние 12-15 фраз из сессии, пока в доступном пуле есть другие варианты
  let pool = basePool.filter((p) => !recentSet.has(p.id));
  if (pool.length === 0) {
    // Если в непросмотренной части остались только недавно показанные, пробуем взять из всего eligible вне recentSet
    const freshEligible = eligible.filter((p) => !recentSet.has(p.id));
    if (freshEligible.length > 0) {
      pool = freshEligible;
      deckReset = true;
    } else {
      pool = basePool.filter((p) => p.id !== ctx.lastPhraseId);
      if (pool.length === 0) {
        pool = basePool.length > 0 ? basePool : eligible;
      }
    }
  }

  const byCategory = (cats: CatPhraseCategory[]): CatPhrase[] => {
    const catSet = new Set(cats);
    return pool.filter((p) => catSet.has(p.category));
  };

  let chosen: CatPhrase | null = null;

  // 1. 3% шанс на редкую мета-фразу (`rare`), если среди доступных есть `rare`
  const rareCandidates = byCategory(['rare']);
  if (rareCandidates.length > 0 && rng() < RARE_PHRASE_CHANCE) {
    chosen = pickRandom(rareCandidates, rng);
  }

  // 2. Контекстный приоритет (строго внутри уже отфильтрованного `pool`!)
  if (!chosen) {
    const nonRarePool = pool.filter((p) => p.category !== 'rare');
    const activePool = nonRarePool.length > 0 ? nonRarePool : pool;

    const filterActive = (cats: CatPhraseCategory[]): CatPhrase[] => {
      const catSet = new Set(cats);
      return activePool.filter((p) => catSet.has(p.category));
    };

    const strictHoliday = resolveStrictPhraseHoliday(ctx.gameDate, ctx.debugEventOverride ?? 'auto');
    const holidayCats: CatPhraseCategory[] = strictHoliday ? [strictHoliday] : [];

    const statCats: CatPhraseCategory[] = [];
    if (ctx.stats.hunger <= HUNGRY_PHRASE_MAX_HUNGER) statCats.push('hungry', 'food');
    if (ctx.stats.energy <= SLEEPY_PHRASE_MAX_ENERGY) statCats.push('sleepy');
    if (ctx.stats.hunger >= FULL_PHRASE_MIN_HUNGER) statCats.push('full');
    if (
      ctx.stats.mood >= HAPPY_PHRASE_MIN_MOOD &&
      ctx.stats.hunger > HUNGRY_PHRASE_MAX_HUNGER &&
      ctx.stats.energy > SLEEPY_PHRASE_MAX_ENERGY
    ) {
      statCats.push('happy');
    }

    const timeCat = getTimeOfDayCategory(ctx.gameDate);
    const roomCat: CatPhraseCategory = ctx.activeRoom === 'catboy' ? 'room_boy' : 'room_marina';

    const buckets: Array<{items: CatPhrase[]; chance: number}> = [];

    if (ctx.trigger === 'room_switch') {
      buckets.push({items: filterActive([roomCat]), chance: 0.9});
    }
    if (ctx.trigger === 'feed') {
      buckets.push({items: filterActive(['food', 'full']), chance: 0.85});
    }
    if (ctx.trigger === 'teddy') {
      buckets.push({items: filterActive(['love', 'happy', roomCat, 'pet']), chance: 0.9});
    }

    if (holidayCats.length > 0) {
      buckets.push({items: filterActive(holidayCats), chance: 0.55});
    }
    if (statCats.length > 0) {
      buckets.push({items: filterActive(statCats), chance: 0.55});
    }
    buckets.push({items: filterActive([timeCat]), chance: 0.35});
    buckets.push({items: filterActive([roomCat]), chance: 0.35});

    if (ctx.trigger === 'pet') {
      buckets.push({items: filterActive(['pet', 'love']), chance: 0.72});
    } else {
      const idleCats: CatPhraseCategory[] =
        ctx.stats.hunger <= HUNGRY_PHRASE_MAX_HUNGER ? ['love', 'pet', 'food'] : ['love', 'pet'];
      buckets.push({items: filterActive(idleCats), chance: 0.65});
    }

    for (const bucket of buckets) {
      if (bucket.items.length > 0 && rng() < bucket.chance) {
        chosen = pickRandom(bucket.items, rng);
        break;
      }
    }

    if (!chosen) {
      const fallbackBucket = buckets.find((b) => b.items.length > 0);
      chosen = fallbackBucket ? pickRandom(fallbackBucket.items, rng) : pickRandom(activePool, rng);
    }
  }

  // При сбросе текущей контекстной колоды очищаем только отработавшие eligible ID,
  // сохраняя в памяти открытые ранее фразы других контекстов (праздники/другое время суток)
  const nextSeenPhraseIds = deckReset
    ? Array.from(new Set([...sanitizedSeen.filter((id) => !eligibleIds.has(id)), chosen.id]))
    : Array.from(new Set([...sanitizedSeen, chosen.id]));

  return {
    phrase: chosen,
    nextSeenPhraseIds,
    deckReset,
  };
}
