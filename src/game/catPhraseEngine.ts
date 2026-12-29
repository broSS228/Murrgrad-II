import type {RoomAssetKey} from '../config/assets';
import {CAT_PHRASES, type CatPhrase, type CatPhraseCategory} from '../data/catPhrases';
import type {KittenStats} from './gameLogic';
import type {EventThemeId} from './newYearEvent';

export type CatPhraseTrigger = 'pet' | 'idle' | 'feed' | 'room_switch' | 'teddy';

export interface CatPhraseContext {
  trigger: CatPhraseTrigger;
  activeRoom: RoomAssetKey;
  activeEventTheme: EventThemeId;
  stats: KittenStats;
  gameDate: Date;
  easterEggFound: boolean;
  seenPhraseIds: string[];
  lastPhraseId?: string | null;
}

export interface PickCatPhraseResult {
  phrase: CatPhrase;
  nextSeenPhraseIds: string[];
  deckReset: boolean;
}

export const RARE_PHRASE_CHANCE = 0.03;

const VALID_PHRASE_IDS = new Set<string>(CAT_PHRASES.map((p) => p.id));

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

export function getTimeOfDayCategory(date: Date): 'morning' | 'day' | 'evening' | 'night' {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'day';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

function pickRandom<T>(items: T[], rng: () => number): T {
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * items.length);
  return items[idx] ?? items[0];
}

/**
 * Shuffle-Bag движок выбора фраз из `CAT_PHRASES`:
 * - Без повторов до исчерпания всей доступной колоды (`seenPhraseIds`)
 * - 3% шанс выпадения `rare`
 * - Приоритет контекста: праздник -> статы/триггер -> время суток -> комната -> общий пул
 * - Фразы с `onlyBeforeEasterEgg` доступны строго ДО открытия пасхалки `secret_first_easter_egg`
 */
export function pickNextCatPhrase(
  ctx: CatPhraseContext,
  rng: () => number = Math.random,
): PickCatPhraseResult {
  const eligible = CAT_PHRASES.filter(
    (p) => !(p.onlyBeforeEasterEgg && ctx.easterEggFound),
  );

  const sanitizedSeen = Array.from(
    new Set(ctx.seenPhraseIds.filter((id) => VALID_PHRASE_IDS.has(id))),
  );
  const seenSet = new Set<string>(sanitizedSeen);

  let pool = eligible.filter((p) => !seenSet.has(p.id));
  let deckReset = false;

  if (pool.length === 0) {
    deckReset = true;
    pool = eligible.filter((p) => p.id !== ctx.lastPhraseId);
    if (pool.length === 0) {
      pool = eligible;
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

  // 2. Контекстный приоритет (если не сработал редкий дроп)
  if (!chosen) {
    const nonRarePool = pool.filter((p) => p.category !== 'rare');
    const activePool = nonRarePool.length > 0 ? nonRarePool : pool;

    const filterActive = (cats: CatPhraseCategory[]): CatPhrase[] => {
      const catSet = new Set(cats);
      return activePool.filter((p) => catSet.has(p.category));
    };

    const holidayCats: CatPhraseCategory[] =
      ctx.activeEventTheme === 'newyear'
        ? ['newyear']
        : ctx.activeEventTheme === 'valentine'
          ? ['valentine']
          : ctx.activeEventTheme === 'march8'
            ? ['march8']
            : [];

    const statCats: CatPhraseCategory[] = [];
    if (ctx.stats.hunger < 38) statCats.push('hungry');
    if (ctx.stats.energy < 32) statCats.push('sleepy');
    if (ctx.stats.hunger >= 90) statCats.push('full');
    if (ctx.stats.mood >= 86) statCats.push('happy');

    const timeCat = getTimeOfDayCategory(ctx.gameDate);
    const roomCat: CatPhraseCategory = ctx.activeRoom === 'catboy' ? 'room_boy' : 'room_marina';

    // Формируем упорядоченный список контекстных корзин с вероятностью срабатывания,
    // чтобы контекстные реплики шли первыми, но игрок также плавно открывал остальные фразы колоды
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
      buckets.push({items: filterActive(['love', 'pet', 'food']), chance: 0.65});
    }

    for (const bucket of buckets) {
      if (bucket.items.length > 0 && rng() < bucket.chance) {
        chosen = pickRandom(bucket.items, rng);
        break;
      }
    }

    if (!chosen) {
      // Берём из первой непустой приоритетной корзины или любого оставшегося элемента колоды
      const fallbackBucket = buckets.find((b) => b.items.length > 0);
      chosen = fallbackBucket ? pickRandom(fallbackBucket.items, rng) : pickRandom(activePool, rng);
    }
  }

  const nextSeenPhraseIds = deckReset
    ? [chosen.id]
    : Array.from(new Set([...sanitizedSeen, chosen.id]));

  return {
    phrase: chosen,
    nextSeenPhraseIds,
    deckReset,
  };
}
