import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  loadPublicAssetsManifest,
  type KittenEmotionKey,
  type RoomAssetKey,
} from '../config/assets';
import {
  getDebugEventThemeOverride,
  getDebugSimulatedDate,
  getGameDate,
  isValidDebugKey,
  setDebugEventThemeOverride,
  setDebugSimulatedDate,
} from '../config/debug';
import {getActiveHolidayEvent, type HolidayEvent} from '../config/calendarEvents';
import type {AchievementId} from '../data/achievements';
import {
  KITTEN_QUOTES,
  MARINA_COMPLIMENTS,
  type FoodItem,
} from '../data/gameContent';
import {
  pickEligibleRoomOutfitReaction,
  pickOutfitEquipReaction,
} from '../data/outfitReactions';
import type {CaseDefinition, CaseId, CaseLootEntry, CouponTemplate, WardrobeSlot} from '../data/stage2Content';
import {
  debugAddCoins,
  debugAddLevel,
  debugAddStreakDays,
  debugClearCaseInventory,
  debugClearUsedCouponStamps,
  debugFactoryReset,
  debugGrantCoupon,
  debugGrantFreeCase,
  debugLockAllWardrobe,
  debugSetAllStats100,
  debugSetCoins,
  debugSetSulkyStats,
  debugSetZeroEnergy,
  debugToggleOwnedItem,
  debugUnlockAllWardrobe,
  rollDebugLegendaryLoot,
  rollDebugMythicLoot,
} from '../game/debugLogic';
import {
  getLocalDateKey,
  getSpeechDurationMs,
  getTimeOfDayCategory,
  loadMentionedItemsByDate,
  pickAntiRepeatItem,
  pickNextCatPhrase,
  pickStatAwareSulkyQuote,
  pushRecentHistory,
  recordMentionedItemOnDate,
  ROOM_OUTFIT_MENTION_CHANCE,
  saveMentionedItemsByDate,
  type CatPhraseTrigger,
  type MentionedItemsByDate,
} from '../game/catPhraseEngine';
import {
  appendUniqueId,
  applyDogTapAction,
  applyFeedAction,
  applyPetAction,
  BACKUP_STORAGE_KEY,
  calculateTimeDecay,
  caseIdToType,
  createDefaultLayerCalibration,
  createInitialGameState,
  getIncomeMultiplier,
  isKittenSulky,
  loadStateFromStorage,
  pickNextCompliment,
  resolveKittenMood,
  STORAGE_KEY,
  updateDailyStreak,
  wipeAllSaveStorage,
  type CaseTypeKey,
  type EquippedItems,
  type GameState,
  type KittenAppearance,
  type LayerCalibrationKey,
  type LayerOffset,
  type LedStripColorId,
  type NavTabId,
  type OwnedCoupon,
  type ResolvedTheme,
  type SleepPhase,
} from '../game/gameLogic';
import {
  maybePickTeddyWhisper,
  TEDDY_FIRST_TAP_DURATION_MS,
  TEDDY_FIRST_TAP_LINE,
  TEDDY_WHISPER_DURATION_MS,
} from '../game/teddyLogic';
import {
  applyActivateCoupon,
  applyArkanoidFinish,
  applyBuyCase,
  applyCaseOpen,
  applyConsumeCaseFromInventory,
  applyMiniGameStart,
  applyNeonRiderFinish,
  applySuikaFinish,
  applyToggleEquip,
  getArcadeEnergyCost,
  rollCaseLoot,
  rollLegendaryCaseWithCoupons,
  type ApplyCaseOpenOptions,
  type ArcadeGameId,
  type BuyCaseResult,
  type CaseOpenOutcome,
} from '../game/stage2Logic';
import {
  applyClaimAchievement,
  applyClaimDailyReward,
  applyClaimHolidayGift,
  applyReadDailyLetter,
  canClaimDailyReward,
  debugResetDailyRewardClaim,
  debugResetHolidayClaims,
  getUnreadMailBadgeCount,
  type ClaimDailyRewardResult,
} from '../game/stage3Logic';
import {
  applyClaimNyGiftBox,
  applyCompleteNyWelcome,
  debugResetNyGiftBoxes,
  NY_WELCOME_GIFT_ID,
  resolveEventTheme,
  type EventThemeId,
  type EventThemeOverride,
  type NyGiftBoxId,
  type NyGiftClaimResult,
} from '../game/newYearEvent';
import {
  applyClaimValentineDay,
  applyValentineGameFinish,
  debugResetValentineEvent,
  type ValentineClaimResult,
  type ValentineDayId,
  type ValentineGameFinishResult,
  type ValentineGameId,
} from '../game/valentineEvent';
import {
  applyClaimMarch8Reward,
  applyCollectMarch8Tulip,
  debugResetMarch8Quest,
  type March8RewardClaimResult,
  type March8TulipCollectResult,
  type March8TulipId,
} from '../game/march8Event';
import {decodeSaveCode, encodeSaveCode} from '../game/saveBackup';
import {
  notifyCouponActivated,
  registerNotificationToastListener,
} from '../services/notifications';
import {soundEngine} from '../utils/soundEngine';

export interface FloatingFeedback {
  id: number;
  text: string;
  x: number; // percentage 15..85
  y: number; // percentage 20..70
  kind: 'heart' | 'coin' | 'stat' | 'dog';
}

export interface FlyingFoodState {
  id: number;
  emoji: string;
  name: string;
}

export interface DebugFlags {
  showLayerCalibration: boolean;
  highlightDoggyHitbox: boolean;
  forceNextLegendary: boolean;
  forceNextMythic: boolean;
  simulatedDate: string | null;
  eventThemeOverride: EventThemeOverride;
}

export type ExperimentalPrefKey =
  | 'vertexWobble'
  | 'dithering16Bit'
  | 'crtCurvatureRgb'
  | 'dualshockHaptics'
  | 'turboCases';

export type DebugStatsPreset = 'full' | 'sulky' | 'zero_energy';
export type DebugAnimAction = 'jump_spin' | 'turbo' | 'sleep';

export type MailSubTabId = 'letters' | 'rewards' | 'holidays' | 'trophies';

interface GameStoreContextValue {
  state: GameState;
  incomeMultiplier: number;
  resolvedTheme: ResolvedTheme;
  kittenMood: KittenEmotionKey;
  sleepPhase: SleepPhase;
  wakeStretchTick: number;
  activeTab: NavTabId;
  setActiveTab: (tab: NavTabId) => void;
  mailRequestedSubTab: MailSubTabId | null;
  openMailOnSubTab: (subTab: MailSubTabId) => void;
  clearMailRequestedSubTab: () => void;
  speechText: string;
  isSpeechVisible: boolean;
  showSpeech: (text: string, durationMs?: number) => void;
  floatingItems: FloatingFeedback[];
  flyingFood: FlyingFoodState | null;
  dogBarking: boolean;
  petBounceTick: number;
  celebrateSpinTick: number;
  isMusicOpen: boolean;
  setIsMusicOpen: (open: boolean) => void;
  isMusicPlaying: boolean;
  setIsMusicPlaying: (playing: boolean) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  isPolaroidOpen: boolean;
  setIsPolaroidOpen: (open: boolean) => void;
  teddyBubbleText: string | null;
  assetsReady: boolean;
  customSprites: Record<string, string>;
  setCustomSprite: (slotKey: string, dataUrl: string) => void;
  removeCustomSprite: (slotKey: string) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  // Stage 1 actions
  petKitten: (relX?: number, relY?: number, skipSpeech?: boolean) => void;
  feedKitten: (food: FoodItem) => {ok: boolean; message?: string};
  tapDoggy: () => void;
  tapTeddyBear: () => void;
  cycleLedStripColor: () => LedStripColorId;
  discoverFirstEasterEgg: () => boolean;
  switchRoom: (room?: RoomAssetKey) => void;
  toggleSleep: () => void;
  wakeUpFromBed: () => void;
  toggleSound: () => void;
  crtEnabled: boolean;
  setCrtEnabled: (enabled: boolean) => void;
  toggleCrt: () => void;
  togglePs1Mode: () => void;
  setExperimentalPref: (key: ExperimentalPrefKey, value: boolean) => void;
  hapticShakeTick: number;
  triggerHapticFeedback: (intensity?: 'light' | 'medium' | 'heavy') => void;
  setAppearance: (patch: Partial<KittenAppearance>) => void;
  updateLayerCalibration: (layer: LayerCalibrationKey, patch: Partial<LayerOffset>) => void;
  resetLayerCalibration: (layer?: LayerCalibrationKey) => void;
  triggerMissYouCompliment: () => string;
  exportStateJson: () => string;
  // Stage 2 actions — PS1 Arcade + Cases + Wardrobe + Coupons
  startArcadeGame: (gameId: ArcadeGameId) => boolean;
  finishNeonRiderGame: (
    score: number,
    coinsCollected: number,
  ) => {baseCoins: number; multiplier: number; coinsEarned: number; xpGain: number; isNewRecord: boolean};
  finishArkanoidGame: (
    score: number,
    blocksBroken: number,
    waveReached: number,
    bonusCoinsCollected: number,
  ) => {baseCoins: number; multiplier: number; coinsEarned: number; xpGain: number; isNewRecord: boolean};
  finishSuikaGame: (
    score: number,
    maxTier: number,
    pelmeniMerges?: number,
  ) => {baseCoins: number; multiplier: number; coinsEarned: number; xpGain: number; isNewRecord: boolean};
  buyCase: (type: CaseTypeKey, qty?: number) => BuyCaseResult;
  consumeCaseFromInventory: (type: CaseTypeKey) => boolean;
  openCaseFromInventoryAtomic: (
    caseDef: CaseDefinition,
  ) => {ok: true; wonLoot: CaseLootEntry; outcome: CaseOpenOutcome} | {ok: false};
  announceCaseOutcome: (outcome: CaseOpenOutcome) => void;
  openCaseWithResult: (
    caseDef: CaseDefinition,
    wonLoot: CaseLootEntry,
    options?: ApplyCaseOpenOptions,
  ) => CaseOpenOutcome;
  toggleEquipItem: (itemId: string, slot: WardrobeSlot) => boolean;
  applyEquippedOutfit: (nextEquipped: EquippedItems) => void;
  saveOutfitPreset: (slotIndex: number) => void;
  loadOutfitPreset: (slotIndex: number) => boolean;
  activateCoupon: (couponId: string) => Promise<OwnedCoupon | null>;
  // Stage 3 — 2027 Holiday Calendar, Live Mail, Daily Rewards, Trophies & Memory Card Backup
  gameDate: Date;
  activeHolidayEvent: HolidayEvent | null;
  activeEventTheme: EventThemeId;
  isNyGiftsOpen: boolean;
  setIsNyGiftsOpen: (open: boolean) => void;
  claimNyGiftBox: (boxId: NyGiftBoxId) => NyGiftClaimResult;
  isValentineEventOpen: boolean;
  setIsValentineEventOpen: (open: boolean) => void;
  claimValentineDay: (dayId: ValentineDayId) => ValentineClaimResult;
  finishValentineGame: (gameId: ValentineGameId, metric: number) => ValentineGameFinishResult;
  isMarch8ModalOpen: boolean;
  setIsMarch8ModalOpen: (open: boolean) => void;
  collectMarch8Tulip: (tulipId: March8TulipId) => March8TulipCollectResult;
  claimMarch8Reward: () => March8RewardClaimResult;
  unreadMailCount: number;
  canClaimTodayDailyReward: boolean;
  claimTodayDailyReward: () => ClaimDailyRewardResult;
  readTodayDailyLetter: () => {wasFirstRead: boolean; coinsAwarded: number; baseCoins: number; multiplier: number};
  claimActiveHolidayGift: () => {ok: boolean; coinsAwarded: number; title?: string};
  claimAchievement: (achievementId: AchievementId) => {ok: boolean; coinsAwarded: number};
  exportSaveBackupCode: () => string;
  importSaveBackupCode: (
    rawCode: string,
    options?: {reload?: boolean},
  ) => {ok: boolean; error?: string};
  // Hidden Debug Menu state & actions
  debugFlags: DebugFlags;
  isDebugAuthOpen: boolean;
  isDebugMenuOpen: boolean;
  openDebugAuth: () => void;
  closeDebugAuth: () => void;
  submitDebugKey: (candidateKey: string) => boolean;
  closeDebugMenu: () => void;
  setDebugFlag: <K extends keyof DebugFlags>(key: K, value: DebugFlags[K]) => void;
  setDebugEventTheme: (mode: EventThemeOverride) => void;
  consumeForceNextLegendary: () => void;
  consumeForceNextMythic: () => void;
  setSimulatedGameDate: (isoDate: string | null) => void;
  runDebugAddCoins: (delta: number) => void;
  runDebugSetCoins: (exact: number) => void;
  runDebugStatsPreset: (preset: DebugStatsPreset) => void;
  runDebugAddLevel: () => void;
  runDebugAddStreak: (days: number) => void;
  runDebugUnlockAllWardrobe: () => void;
  runDebugLockAllWardrobe: () => void;
  runDebugToggleOwnedItem: (itemId: string) => boolean;
  runDebugGrantCoupon: (template: CouponTemplate) => void;
  runDebugGrantFreeCase: (caseId: CaseId, count?: number) => void;
  runDebugClearCaseInventory: () => void;
  runDebugClearCouponStamps: () => void;
  runDebugResetHolidays: () => void;
  runDebugResetDailyReward: () => void;
  runDebugResetNyGiftBoxes: () => void;
  runDebugResetValentineEvent: () => void;
  runDebugResetMarch8Quest: () => void;
  completeIntro: () => void;
  completeNyWelcome: () => void;
  runDebugResetEasterEgg: () => void;
  runDebugResetIntroAndWelcome: () => void;
  runDebugResetCouponsState: () => void;
  runDebugTriggerAnim: (anim: DebugAnimAction) => void;
  runDebugFactoryReset: (preserveCalibration: boolean) => void;
  runProtocolP1Wipe: () => void;
}

interface GameStoreBridge {
  getSnapshot: () => GameStoreContextValue;
  subscribe: (listener: () => void) => () => void;
}

const CUSTOM_SPRITES_STORAGE_KEY = 'murrgrad_custom_sprites_v1';

function loadCustomSprites(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_SPRITES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

const GameStoreContext = createContext<GameStoreContextValue | null>(null);
const GameStoreBridgeContext = createContext<GameStoreBridge | null>(null);

function loadPersistedState(): GameState {
  const now = getGameDate();
  if (typeof window === 'undefined') return createInitialGameState(now);
  return loadStateFromStorage(window.localStorage, now).state;
}

function randomFrom<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export const GameStoreProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [state, setState] = useState<GameState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<NavTabId>('room');
  const [mailRequestedSubTab, setMailRequestedSubTab] = useState<MailSubTabId | null>(null);
  const [transientMood, setTransientMood] = useState<KittenEmotionKey | null>(null);
  const [speechText, setSpeechText] = useState<string>('Привет, Котя! Скажи «мяу» 💜');
  const [isSpeechVisible, setIsSpeechVisible] = useState<boolean>(true);
  const [floatingItems, setFloatingItems] = useState<FloatingFeedback[]>([]);
  const [flyingFood, setFlyingFood] = useState<FlyingFoodState | null>(null);
  const [dogBarking, setDogBarking] = useState<boolean>(false);
  const [petBounceTick, setPetBounceTick] = useState<number>(0);
  const [celebrateSpinTick, setCelebrateSpinTick] = useState<number>(0);
  const [sleepPhase, setSleepPhase] = useState<SleepPhase>(() =>
    state.preferences.isSleeping ? 'sleeping' : 'awake',
  );
  const [wakeStretchTick, setWakeStretchTick] = useState<number>(0);
  const [isMusicOpen, setIsMusicOpen] = useState<boolean>(false);
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isPolaroidOpen, setIsPolaroidOpen] = useState<boolean>(false);
  const [teddyBubbleText, setTeddyBubbleText] = useState<string | null>(null);
  const [isNyGiftsOpen, setIsNyGiftsOpen] = useState<boolean>(false);
  const [isValentineEventOpen, setIsValentineEventOpen] = useState<boolean>(false);
  const [isMarch8ModalOpen, setIsMarch8ModalOpen] = useState<boolean>(false);
  const [assetsReady, setAssetsReady] = useState<boolean>(false);
  const [customSprites, setCustomSprites] = useState<Record<string, string>>(() =>
    loadCustomSprites(),
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState<number>(() => getGameDate().getTime());
  const [isDebugAuthOpen, setIsDebugAuthOpen] = useState<boolean>(false);
  const [isDebugMenuOpen, setIsDebugMenuOpen] = useState<boolean>(false);
  const [hapticShakeTick, setHapticShakeTick] = useState<number>(0);
  const [debugFlags, setDebugFlags] = useState<DebugFlags>(() => ({
    showLayerCalibration: false,
    highlightDoggyHitbox: false,
    forceNextLegendary: false,
    forceNextMythic: false,
    simulatedDate: getDebugSimulatedDate(),
    eventThemeOverride: getDebugEventThemeOverride(),
  }));

  const idCounterRef = useRef<number>(1);
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;
  const debugEventThemeRef = useRef<EventThemeOverride>(debugFlags.eventThemeOverride);
  debugEventThemeRef.current = debugFlags.eventThemeOverride;
  const isSpeechVisibleRef = useRef<boolean>(isSpeechVisible);
  isSpeechVisibleRef.current = isSpeechVisible;
  const lastPhraseIdRef = useRef<string | null>(null);
  const recentPhraseIdsRef = useRef<string[]>([]);
  const recentSpeechTextsRef = useRef<string[]>([]);
  const mentionedItemsByDateRef = useRef<MentionedItemsByDate>(loadMentionedItemsByDate());
  const sleepPhaseRef = useRef<SleepPhase>(sleepPhase);
  sleepPhaseRef.current = sleepPhase;
  const speechTimerRef = useRef<number | null>(null);
  const transientMoodTimerRef = useRef<number | null>(null);
  const flyingFoodTimerRef = useRef<number | null>(null);
  const feedSpinTimerRef = useRef<number | null>(null);
  const feedFloatTimerRef = useRef<number | null>(null);
  const debugSpinTimerRef = useRef<number | null>(null);
  const dogTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sleepPhaseTimerRef = useRef<number | null>(null);
  const teddyBubbleTimerRef = useRef<number | null>(null);
  const floatingTimersRef = useRef<Set<number>>(new Set());

  const clearTeddyBubble = useCallback(() => {
    if (teddyBubbleTimerRef.current !== null) {
      window.clearTimeout(teddyBubbleTimerRef.current);
      teddyBubbleTimerRef.current = null;
    }
    setTeddyBubbleText(null);
  }, []);

  const showTeddyBubble = useCallback((text: string, durationMs: number) => {
    setTeddyBubbleText(text);
    if (teddyBubbleTimerRef.current !== null) {
      window.clearTimeout(teddyBubbleTimerRef.current);
    }
    teddyBubbleTimerRef.current = window.setTimeout(() => {
      setTeddyBubbleText(null);
      teddyBubbleTimerRef.current = null;
    }, durationMs);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const notifyLevelUp = useCallback(
    (newLevel: number, soundOn: boolean) => {
      const mult = getIncomeMultiplier(newLevel).toFixed(2);
      setCelebrateSpinTick((t) => t + 1);
      soundEngine.playWinFanfare(soundOn, 'rare');
      showToast(`УРОВЕНЬ ${newLevel}! МНОЖИТЕЛЬ ИГР И КЛИКОВ: ×${mult} 🪙`);
    },
    [showToast],
  );

  const openMailOnSubTab = useCallback((subTab: MailSubTabId) => {
    setMailRequestedSubTab(subTab);
    setActiveTab('mail');
  }, []);

  const clearMailRequestedSubTab = useCallback(() => {
    setMailRequestedSubTab(null);
  }, []);

  useEffect(() => {
    registerNotificationToastListener(showToast);
    return () => registerNotificationToastListener(null);
  }, [showToast]);

  // Авто-разблокировка Web Audio API для iOS Safari на первом жесте
  useEffect(() => {
    return soundEngine.initUnlockListeners();
  }, []);

  // Гарантированная очистка всех таймеров при размонтировании провайдера
  useEffect(() => {
    return () => {
      const refs = [
        speechTimerRef,
        transientMoodTimerRef,
        flyingFoodTimerRef,
        feedSpinTimerRef,
        feedFloatTimerRef,
        debugSpinTimerRef,
        dogTimerRef,
        toastTimerRef,
        sleepPhaseTimerRef,
        teddyBubbleTimerRef,
      ];
      for (const ref of refs) {
        if (ref.current !== null) {
          window.clearTimeout(ref.current);
          ref.current = null;
        }
      }
      floatingTimersRef.current.forEach((tid) => window.clearTimeout(tid));
      floatingTimersRef.current.clear();
    };
  }, []);

  const commitState = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // Load manifest of user-dropped assets in public/assets & public/audio
  useEffect(() => {
    void loadPublicAssetsManifest().then(() => setAssetsReady(true));
  }, []);

  const setCustomSprite = useCallback((slotKey: string, dataUrl: string) => {
    setCustomSprites((prev) => {
      const next = {...prev, [slotKey]: dataUrl};
      try {
        window.localStorage.setItem(CUSTOM_SPRITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota exceeded
      }
      return next;
    });
  }, []);

  const removeCustomSprite = useCallback((slotKey: string) => {
    setCustomSprites((prev) => {
      const next = {...prev};
      delete next[slotKey];
      try {
        window.localStorage.setItem(CUSTOM_SPRITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const saveDebounceTimerRef = useRef<number | null>(null);
  const dirtySaveRef = useRef<boolean>(false);

  const flushStateToStorage = useCallback(() => {
    if (saveDebounceTimerRef.current !== null) {
      window.clearTimeout(saveDebounceTimerRef.current);
      saveDebounceTimerRef.current = null;
    }
    dirtySaveRef.current = false;
    try {
      const serialized = JSON.stringify(stateRef.current);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      window.localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
    } catch {
      // Ignore private-mode storage quota failures
    }
  }, []);

  // Debounced persist (~300ms) + гарантированный flush при pagehide / уходе в фон
  useEffect(() => {
    dirtySaveRef.current = true;
    if (saveDebounceTimerRef.current !== null) {
      window.clearTimeout(saveDebounceTimerRef.current);
    }
    saveDebounceTimerRef.current = window.setTimeout(() => {
      flushStateToStorage();
    }, 300);
    return () => {
      if (saveDebounceTimerRef.current !== null) {
        window.clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
    };
  }, [state, flushStateToStorage]);

  useEffect(() => {
    const handlePageHide = () => {
      if (dirtySaveRef.current) flushStateToStorage();
    };
    const handleVisFlush = () => {
      if (document.visibilityState === 'hidden' && dirtySaveRef.current) {
        flushStateToStorage();
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisFlush);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisFlush);
      if (dirtySaveRef.current) flushStateToStorage();
    };
  }, [flushStateToStorage]);

  // Periodic gentle stat decay + clock sync for Auto Day/Night + PWA visibilitychange resync
  useEffect(() => {
    const syncTimeAndDecay = () => {
      const nowDate = getGameDate();
      const nowMs = nowDate.getTime();
      setClockTick(nowMs);
      const decayed = calculateTimeDecay(stateRef.current, nowMs);
      const withStreak = updateDailyStreak(decayed, nowDate);
      if (withStreak !== stateRef.current) {
        commitState(withStreak);
      }
    };
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      syncTimeAndDecay();
    }, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncTimeAndDecay();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [commitState]);

  const showSpeech = useCallback((text: string, durationMs?: number) => {
    const autoDuration = getSpeechDurationMs(text);
    const effectiveDuration =
      durationMs !== undefined
        ? durationMs < 2000
          ? durationMs
          : Math.max(durationMs, autoDuration)
        : autoDuration;
    setSpeechText(text);
    setIsSpeechVisible(true);
    if (speechTimerRef.current) {
      window.clearTimeout(speechTimerRef.current);
    }
    speechTimerRef.current = window.setTimeout(() => {
      setIsSpeechVisible(false);
      speechTimerRef.current = null;
    }, effectiveDuration);
  }, []);

  const speakShufflePhrase = useCallback(
    (trigger: CatPhraseTrigger, baseState?: GameState): GameState => {
      const current = baseState ?? stateRef.current;
      const now = getGameDate();
      const dateKey = getLocalDateKey(now);
      const timeOfDay = getTimeOfDayCategory(now);

      // Антиспам на надетые вещи/серьги в комнате: пониженный шанс + строго макс. 1 упоминание в календарный день на itemId
      if ((trigger === 'pet' || trigger === 'idle') && Math.random() < ROOM_OUTFIT_MENTION_CHANCE) {
        const mentionedToday = mentionedItemsByDateRef.current[dateKey] ?? [];
        const outfitPick = pickEligibleRoomOutfitReaction(current.equipped, {
          mentionedItemIdsToday: mentionedToday,
          recentTexts: recentSpeechTextsRef.current,
          stats: current.stats,
          timeOfDay,
        });
        if (outfitPick) {
          const updatedMap = recordMentionedItemOnDate(
            mentionedItemsByDateRef.current,
            dateKey,
            outfitPick.itemId,
          );
          mentionedItemsByDateRef.current = updatedMap;
          saveMentionedItemsByDate(updatedMap);
          recentSpeechTextsRef.current = pushRecentHistory(
            recentSpeechTextsRef.current,
            outfitPick.text,
          );
          showSpeech(outfitPick.text, getSpeechDurationMs(outfitPick.text));
          return current;
        }
      }

      const eventTheme = resolveEventTheme(now, debugEventThemeRef.current);
      const picked = pickNextCatPhrase({
        trigger,
        activeRoom: current.preferences.activeRoom,
        activeEventTheme: eventTheme,
        debugEventOverride: debugEventThemeRef.current,
        stats: current.stats,
        gameDate: now,
        easterEggFound: Boolean(current.achievementFlags.foundFirstEasterEgg),
        seenPhraseIds: current.seenPhraseIds ?? [],
        lastPhraseId: lastPhraseIdRef.current,
        recentPhraseIds: recentPhraseIdsRef.current,
      });
      lastPhraseIdRef.current = picked.phrase.id;
      recentPhraseIdsRef.current = pushRecentHistory(recentPhraseIdsRef.current, picked.phrase.id);
      recentSpeechTextsRef.current = pushRecentHistory(
        recentSpeechTextsRef.current,
        picked.phrase.text,
      );
      showSpeech(picked.phrase.text, getSpeechDurationMs(picked.phrase.text));
      return {
        ...current,
        seenPhraseIds: picked.nextSeenPhraseIds,
      };
    },
    [showSpeech],
  );

  const spawnFloating = useCallback(
    (text: string, kind: FloatingFeedback['kind'], x = 50, y = 45) => {
      const id = idCounterRef.current++;
      const jitterX = Math.max(14, Math.min(86, x + (Math.random() * 14 - 7)));
      const jitterY = Math.max(18, Math.min(72, y + (Math.random() * 8 - 4)));
      setFloatingItems((prev) => [...prev.slice(-14), {id, text, kind, x: jitterX, y: jitterY}]);
      const tid = window.setTimeout(() => {
        floatingTimersRef.current.delete(tid);
        setFloatingItems((prev) => prev.filter((item) => item.id !== id));
      }, 1150);
      floatingTimersRef.current.add(tid);
    },
    [],
  );

  const setTemporaryMood = useCallback((mood: KittenEmotionKey, durationMs: number) => {
    setTransientMood(mood);
    if (transientMoodTimerRef.current) {
      window.clearTimeout(transientMoodTimerRef.current);
    }
    transientMoodTimerRef.current = window.setTimeout(() => {
      setTransientMood(null);
    }, durationMs);
  }, []);

  const gameDate = useMemo(() => new Date(clockTick), [clockTick]);
  const activeHolidayEvent = useMemo(() => getActiveHolidayEvent(gameDate), [gameDate]);
  const activeEventTheme = useMemo<EventThemeId>(
    () => resolveEventTheme(gameDate, debugFlags.eventThemeOverride),
    [gameDate, debugFlags.eventThemeOverride],
  );
  const unreadMailCount = useMemo(
    () => getUnreadMailBadgeCount(state, gameDate),
    [state, gameDate],
  );
  const canClaimTodayDailyReward = useMemo(
    () => canClaimDailyReward(state, gameDate),
    [state, gameDate],
  );
  const incomeMultiplier = useMemo(
    () => getIncomeMultiplier(state.progression.friendshipLevel),
    [state.progression.friendshipLevel],
  );

  // Periodic cozy kitten chatter (pauses automatically when app is hidden in background)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const current = stateRef.current;
      if (transientMood === 'hyper') {
        const line = pickAntiRepeatItem(KITTEN_QUOTES.hyper, recentSpeechTextsRef.current);
        if (line) {
          recentSpeechTextsRef.current = pushRecentHistory(recentSpeechTextsRef.current, line);
          showSpeech(line, 4600);
        }
      } else if (current.preferences.isSleeping) {
        const line = pickAntiRepeatItem(KITTEN_QUOTES.sleep, recentSpeechTextsRef.current);
        if (line) {
          recentSpeechTextsRef.current = pushRecentHistory(recentSpeechTextsRef.current, line);
          showSpeech(line, 4600);
        }
      } else if (isKittenSulky(current.stats)) {
        const line = pickStatAwareSulkyQuote(current.stats, recentSpeechTextsRef.current);
        recentSpeechTextsRef.current = pushRecentHistory(recentSpeechTextsRef.current, line);
        showSpeech(line, 5500);
      } else {
        const nextWithSeen = speakShufflePhrase('idle', current);
        commitState(nextWithSeen);
      }
    }, 14_000);
    return () => window.clearInterval(timer);
  }, [commitState, showSpeech, speakShufflePhrase, transientMood]);

  // В игре всегда активна только светлая дневная тема — без затемнения комнаты
  const resolvedTheme: ResolvedTheme = 'day';

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        activeEventTheme === 'newyear'
          ? '#0d261f'
          : activeEventTheme === 'valentine'
            ? '#2c0e22'
            : activeEventTheme === 'march8'
              ? '#0f2d29'
              : '#12091f',
      );
    }
  }, [activeEventTheme]);

  const clearSleepPhaseTimer = useCallback(() => {
    if (sleepPhaseTimerRef.current) {
      window.clearTimeout(sleepPhaseTimerRef.current);
      sleepPhaseTimerRef.current = null;
    }
  }, []);

  const kittenMood = useMemo(() => {
    if (sleepPhase === 'sleeping') return 'sleep';
    if (sleepPhase === 'walking_to_bed' || sleepPhase === 'waking_up') return 'normal';
    return resolveKittenMood(state, transientMood);
  }, [state, transientMood, sleepPhase]);

  const petKitten = useCallback(
    (relX = 50, relY = 46, skipSpeech = false) => {
      const current = stateRef.current;
      const soundOn = current.preferences.soundEnabled;
      const result = applyPetAction(current, Math.random(), getGameDate().getTime());
      clearSleepPhaseTimer();
      if (sleepPhaseRef.current !== 'awake') {
        setSleepPhase('awake');
      }

      let nextStateToCommit = result.nextState;
      const shouldSpeakNow =
        !skipSpeech && !result.leveledUp && (!isSpeechVisibleRef.current || Math.random() < 0.72);
      if (shouldSpeakNow) {
        nextStateToCommit = speakShufflePhrase('pet', result.nextState);
      }
      commitState(nextStateToCommit);

      setPetBounceTick((t) => t + 1);
      setTemporaryMood('happy', 1900);
      soundEngine.playPurr(soundOn);
      spawnFloating('💜', 'heart', relX, relY);

      if (result.coinDropped && result.coinsAwarded > 0) {
        soundEngine.playCoin(soundOn);
        spawnFloating(`+${result.coinsAwarded}`, 'coin', relX + 10, relY - 8);
      }

      if (result.leveledUp) {
        notifyLevelUp(result.nextState.progression.friendshipLevel, soundOn);
        showSpeech(
          `Ура, Котя! У нас ${result.nextState.progression.friendshipLevel} уровень дружбы (×${getIncomeMultiplier(result.nextState.progression.friendshipLevel).toFixed(2)} 🪙) 💜✨`,
          5600,
        );
      }

      // Редкий шёпот мишки (1%) при поглаживании кота в комнате кошкомальчика
      const teddyWhisper = maybePickTeddyWhisper(current.preferences.activeRoom);
      if (teddyWhisper) {
        showTeddyBubble(teddyWhisper, TEDDY_WHISPER_DURATION_MS);
      }
    },
    [
      clearSleepPhaseTimer,
      commitState,
      notifyLevelUp,
      setTemporaryMood,
      showSpeech,
      showTeddyBubble,
      speakShufflePhrase,
      spawnFloating,
    ],
  );

  const feedKitten = useCallback(
    (food: FoodItem): {ok: boolean; message?: string} => {
      const current = stateRef.current;
      const soundOn = current.preferences.soundEnabled;
      const result = applyFeedAction(current, food, getGameDate().getTime());

      if (!result.ok) {
        return {
          ok: false,
          message: 'Не хватает Мурр-коинов! Погладь котёнка 💜',
        };
      }

      clearSleepPhaseTimer();
      if (sleepPhaseRef.current !== 'awake') {
        setSleepPhase('awake');
      }
      commitState(result.nextState);

      // Close fridge sheet and launch flying food animation
      setActiveTab('room');
      const flyId = idCounterRef.current++;
      setFlyingFood({id: flyId, emoji: food.emoji, name: food.name});
      if (flyingFoodTimerRef.current) {
        window.clearTimeout(flyingFoodTimerRef.current);
      }
      flyingFoodTimerRef.current = window.setTimeout(() => {
        setFlyingFood(null);
        flyingFoodTimerRef.current = null;
      }, 820);

      if (feedSpinTimerRef.current) {
        window.clearTimeout(feedSpinTimerRef.current);
        feedSpinTimerRef.current = null;
      }

      if (food.triggersHyper) {
        soundEngine.playHyper(soundOn);
        setTemporaryMood('hyper', 5500);
      } else {
        soundEngine.playChomp(soundOn);
        setTemporaryMood('eat', 2400);
        // 3D прыжок с оборотом 360° при кормлении (особенно на пельмешках и любимых вкусняшках!)
        feedSpinTimerRef.current = window.setTimeout(() => {
          setCelebrateSpinTick((t) => t + 1);
          feedSpinTimerRef.current = null;
        }, 280);
      }
      if (result.leveledUp && food.triggersHyper) {
        setCelebrateSpinTick((t) => t + 1);
      }

      if (feedFloatTimerRef.current) {
        window.clearTimeout(feedFloatTimerRef.current);
      }
      feedFloatTimerRef.current = window.setTimeout(() => {
        if (food.hungerBonus > 0) {
          spawnFloating(`+${food.hungerBonus} сыт`, 'stat', 38, 42);
        }
        if (food.moodBonus > 0) {
          spawnFloating(`+${food.moodBonus} 💜`, 'heart', 62, 38);
        }
        if (food.energyBonus >= 15) {
          spawnFloating(`+${food.energyBonus} ⚡`, 'stat', 50, 32);
        }
        feedFloatTimerRef.current = null;
      }, 360);

      if (result.leveledUp) {
        notifyLevelUp(result.nextState.progression.friendshipLevel, soundOn);
        showSpeech(
          `${food.reaction} (Уровень ${result.nextState.progression.friendshipLevel} · ×${getIncomeMultiplier(result.nextState.progression.friendshipLevel).toFixed(2)} 🪙!)`,
          6000,
        );
      } else {
        showSpeech(food.reaction, 5600);
      }

      return {ok: true};
    },
    [clearSleepPhaseTimer, commitState, notifyLevelUp, setTemporaryMood, showSpeech, spawnFloating],
  );

  const tapDoggy = useCallback(() => {
    const current = stateRef.current;
    const nowMs = getGameDate().getTime();
    const soundOn = current.preferences.soundEnabled;
    const result = applyDogTapAction(current, nowMs);
    let nextState = result.nextState;

    // Секретная ачивка «Тихий час 💤» (+50 🪙) выдаётся строго 1 раз за жизнь сейва
    const canAutoClaimDogSecret =
      !current.claimedAchievementIds.includes('pet_marina_dog') &&
      !(current.claimedGiftIds ?? []).includes('easter_doggy');
    let dogSecretAwarded = false;
    let secretLeveledUp = false;
    if (canAutoClaimDogSecret && nextState.achievementFlags.hasPettedDoggy) {
      const claimRes = applyClaimAchievement(nextState, 'pet_marina_dog', nowMs);
      if (claimRes.ok) {
        dogSecretAwarded = true;
        secretLeveledUp = claimRes.leveledUp;
        nextState = {
          ...claimRes.nextState,
          claimedGiftIds: appendUniqueId(claimRes.nextState.claimedGiftIds, 'easter_doggy'),
        };
      }
    }

    commitState(nextState);
    if (dogSecretAwarded || result.coinsAwarded > 0) {
      flushStateToStorage();
    }

    setDogBarking(true);
    if (dogTimerRef.current) {
      window.clearTimeout(dogTimerRef.current);
    }
    dogTimerRef.current = window.setTimeout(() => {
      setDogBarking(false);
      dogTimerRef.current = null;
    }, 1500);

    soundEngine.playDogSnore(soundOn);
    spawnFloating('💖', 'heart', 76, 56);
    if (result.coinsAwarded > 0) {
      soundEngine.playCoin(soundOn);
      spawnFloating(`+${result.coinsAwarded}`, 'coin', 76, 46);
    }
    if (result.leveledUp || secretLeveledUp) {
      notifyLevelUp(nextState.progression.friendshipLevel, soundOn);
    }
    if (dogSecretAwarded) {
      soundEngine.playEasterEggFanfare(soundOn);
      showToast('🏆 Секретная ачивка «Тихий час 💤» (+50 🪙) открыта!');
    }
    showSpeech('Не буди зверя, пусть дрыхнет 🐾💤', 4200);
  }, [commitState, flushStateToStorage, notifyLevelUp, showSpeech, showToast, spawnFloating]);

  const tapTeddyBear = useCallback(() => {
    const current = stateRef.current;
    // Пасхалка срабатывает строго 1 раз и только на мишке в комнате кошкомальчика
    if (
      current.preferences.activeRoom !== 'catboy' ||
      current.teddyEasterEggFound ||
      (current.claimedGiftIds ?? []).includes('easter_teddy')
    ) {
      return;
    }
    const nowMs = getGameDate().getTime();
    const soundOn = current.preferences.soundEnabled;
    const markedState: GameState = {
      ...current,
      teddyEasterEggFound: true,
      claimedGiftIds: appendUniqueId(current.claimedGiftIds, 'easter_teddy'),
    };
    const claimRes = applyClaimAchievement(markedState, 'secret_teddy_bear', nowMs);
    commitState(claimRes.nextState);
    flushStateToStorage();
    soundEngine.playEasterEggFanfare(soundOn);
    showTeddyBubble(TEDDY_FIRST_TAP_LINE, TEDDY_FIRST_TAP_DURATION_MS);
    if (claimRes.ok) {
      showToast('🧸 Секретная ачивка «Живой мишка 🧸» (+100 🪙) открыта!');
    }
    spawnFloating('🧸', 'heart', 84, 50);
  }, [commitState, flushStateToStorage, showTeddyBubble, showToast, spawnFloating]);

  const cycleLedStripColor = useCallback((): LedStripColorId => {
    const order: LedStripColorId[] = ['purple', 'pink', 'cyan', 'amber'];
    const current = stateRef.current;
    const currentIdx = order.indexOf(current.preferences.ledStripColor ?? 'purple');
    const nextColor = order[(currentIdx + 1) % order.length];
    soundEngine.playUiTick(current.preferences.soundEnabled);
    commitState({
      ...current,
      preferences: {
        ...current.preferences,
        ledStripColor: nextColor,
      },
    });
    return nextColor;
  }, [commitState]);

  const discoverFirstEasterEgg = useCallback((): boolean => {
    const current = stateRef.current;
    if (
      current.achievementFlags.foundFirstEasterEgg ||
      (current.claimedGiftIds ?? []).includes('easter_polaroid')
    ) {
      return false;
    }
    const nowMs = getGameDate().getTime();
    const soundOn = current.preferences.soundEnabled;
    const markedState: GameState = {
      ...current,
      achievementFlags: {
        ...current.achievementFlags,
        foundFirstEasterEgg: true,
      },
      claimedGiftIds: appendUniqueId(current.claimedGiftIds, 'easter_polaroid'),
    };
    const claimRes = applyClaimAchievement(markedState, 'secret_first_easter_egg', nowMs);
    commitState(claimRes.nextState);
    flushStateToStorage();
    soundEngine.playEasterEggFanfare(soundOn);
    if (claimRes.ok) {
      showToast('💌 Первая пасхалка! +150 монет и +1 Обычный кейс');
    }
    return true;
  }, [commitState, flushStateToStorage, showToast]);

  const switchRoom = useCallback(
    (targetRoom?: RoomAssetKey) => {
      const current = stateRef.current;
      const chosen: RoomAssetKey =
        targetRoom ?? (current.preferences.activeRoom === 'marina' ? 'catboy' : 'marina');
      clearTeddyBubble();
      const roomSwitched: GameState = {
        ...current,
        preferences: {
          ...current.preferences,
          activeRoom: chosen,
        },
      };
      const nextWithPhrase = speakShufflePhrase('room_switch', roomSwitched);
      commitState(nextWithPhrase);
    },
    [clearTeddyBubble, commitState, speakShufflePhrase],
  );

  const startSleepSequence = useCallback(() => {
    const current = stateRef.current;
    clearSleepPhaseTimer();
    setTransientMood(null);
    commitState({
      ...current,
      progression: {
        ...current.progression,
        totalSleeps: (current.progression.totalSleeps ?? 0) + 1,
      },
      preferences: {
        ...current.preferences,
        isSleeping: true,
      },
      achievementFlags: {
        ...current.achievementFlags,
        hasSleptOnBed: true,
      },
    });
    setSleepPhase('walking_to_bed');
    showSpeech('Топаю на кроватку спать... zZz 💜', 1800);
    sleepPhaseTimerRef.current = window.setTimeout(() => {
      setSleepPhase('sleeping');
      sleepPhaseTimerRef.current = null;
    }, 1000);
  }, [clearSleepPhaseTimer, commitState, showSpeech]);

  const startWakeSequence = useCallback(() => {
    const current = stateRef.current;
    clearSleepPhaseTimer();
    commitState({
      ...current,
      preferences: {
        ...current.preferences,
        isSleeping: false,
      },
    });
    setSleepPhase('waking_up');
    sleepPhaseTimerRef.current = window.setTimeout(() => {
      setSleepPhase('awake');
      setWakeStretchTick((t) => t + 1);
      soundEngine.playPurr(stateRef.current.preferences.soundEnabled);
      showSpeech(
        randomFrom([
          'Мррр... хорошо поспал, Котя! Потягууушки 🐾💜',
          'Зеваю... доброе мяу, Мариш! Я выспался 💜',
          'Потягушки! С кроватки обратно к тебе, Котя ✨',
        ]),
        4600,
      );
      sleepPhaseTimerRef.current = null;
    }, 900);
  }, [clearSleepPhaseTimer, commitState, showSpeech]);

  const toggleSleep = useCallback(() => {
    const currentPhase = sleepPhaseRef.current;
    if (currentPhase === 'awake' || currentPhase === 'waking_up') {
      startSleepSequence();
    } else {
      startWakeSequence();
    }
  }, [startSleepSequence, startWakeSequence]);

  const wakeUpFromBed = useCallback(() => {
    if (sleepPhaseRef.current === 'sleeping') {
      startWakeSequence();
    }
  }, [startWakeSequence]);

  const toggleSound = useCallback(() => {
    const current = stateRef.current;
    commitState({
      ...current,
      preferences: {
        ...current.preferences,
        soundEnabled: !current.preferences.soundEnabled,
      },
    });
  }, [commitState]);

  const setCrtEnabled = useCallback(
    (enabled: boolean) => {
      const current = stateRef.current;
      commitState({
        ...current,
        preferences: {
          ...current.preferences,
          crtEnabled: enabled,
          ps1Mode: enabled,
        },
      });
      soundEngine.playCardFlip(current.preferences.soundEnabled);
      showToast(enabled ? 'CRT-экран PS1 включён 📺' : 'CRT-экран отключён ✨');
    },
    [commitState, showToast],
  );

  const toggleCrt = useCallback(() => {
    setCrtEnabled(!stateRef.current.preferences.crtEnabled);
  }, [setCrtEnabled]);

  const togglePs1Mode = toggleCrt;

  const setExperimentalPref = useCallback(
    (key: ExperimentalPrefKey, value: boolean) => {
      const current = stateRef.current;
      commitState({
        ...current,
        preferences: {
          ...current.preferences,
          [key]: value,
        },
      });
      soundEngine.playCardFlip(current.preferences.soundEnabled);
    },
    [commitState],
  );

  const triggerHapticFeedback = useCallback(
    (intensity: 'light' | 'medium' | 'heavy' = 'medium') => {
      if (!stateRef.current.preferences.dualshockHaptics) return;
      const pattern = intensity === 'heavy' ? [22, 24, 34] : intensity === 'medium' ? 20 : 10;
      soundEngine.vibrate(true, pattern);
      if (intensity === 'medium' || intensity === 'heavy') {
        setHapticShakeTick((t) => t + 1);
      }
    },
    [],
  );

  const setAppearance = useCallback(
    (patch: Partial<KittenAppearance>) => {
      const current = stateRef.current;
      const nextAppearance: KittenAppearance = {
        ...current.appearance,
        ...patch,
      };
      if (!nextAppearance.heterochromia && patch.leftEyeColor && !patch.rightEyeColor) {
        nextAppearance.rightEyeColor = patch.leftEyeColor;
      }
      commitState({
        ...current,
        appearance: nextAppearance,
      });
    },
    [commitState],
  );

  const updateLayerCalibration = useCallback(
    (layer: LayerCalibrationKey, patch: Partial<LayerOffset>) => {
      const current = stateRef.current;
      const prev = current.layerCalibration[layer];
      commitState({
        ...current,
        layerCalibration: {
          ...current.layerCalibration,
          [layer]: {
            x: Math.max(-20, Math.min(20, patch.x ?? prev.x)),
            y: Math.max(-20, Math.min(20, patch.y ?? prev.y)),
            scale: Math.max(0.6, Math.min(1.5, patch.scale ?? prev.scale)),
          },
        },
      });
    },
    [commitState],
  );

  const resetLayerCalibration = useCallback(
    (layer?: LayerCalibrationKey) => {
      const current = stateRef.current;
      const defaults = createDefaultLayerCalibration();
      if (!layer) {
        commitState({
          ...current,
          layerCalibration: defaults,
        });
        return;
      }
      commitState({
        ...current,
        layerCalibration: {
          ...current.layerCalibration,
          [layer]: defaults[layer],
        },
      });
    },
    [commitState],
  );

  const triggerMissYouCompliment = useCallback((): string => {
    const current = stateRef.current;
    const soundOn = current.preferences.soundEnabled;
    const picked = pickNextCompliment(MARINA_COMPLIMENTS, current.mailbox.lastComplimentIndex);
    commitState({
      ...current,
      mailbox: {
        lastComplimentIndex: picked.index,
        missYouCount: current.mailbox.missYouCount + 1,
        lastComplimentText: picked.text,
      },
    });

    soundEngine.playHeart(soundOn);
    return picked.text;
  }, [commitState]);

  const exportStateJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const startArcadeGame = useCallback(
    (gameId: ArcadeGameId): boolean => {
      const current = stateRef.current;
      const energyCost = getArcadeEnergyCost(gameId);
      const currentEnergy = Number(current.stats.energy);
      if (!Number.isFinite(currentEnergy) || currentEnergy < energyCost) {
        return false;
      }
      const res = applyMiniGameStart(current, getGameDate().getTime(), energyCost);
      if (!res.ok) return false;
      if (current.preferences.isSleeping || sleepPhaseRef.current !== 'awake') {
        clearSleepPhaseTimer();
        setSleepPhase('awake');
      }
      commitState(res.nextState);
      return true;
    },
    [clearSleepPhaseTimer, commitState],
  );

  const finishNeonRiderGame = useCallback(
    (score: number, coinsCollected: number) => {
      const res = applyNeonRiderFinish(
        stateRef.current,
        score,
        coinsCollected,
        getGameDate().getTime(),
      );
      commitState(res.nextState);
      if (res.leveledUp) {
        notifyLevelUp(res.nextState.progression.friendshipLevel, res.nextState.preferences.soundEnabled);
      }
      if (res.coinsEarned > 0) {
        soundEngine.playCoin(res.nextState.preferences.soundEnabled);
        showSpeech(
          `Вау, Котя! Неон-райдер принёс +${res.coinsEarned} Мурр-коинов! 🌃💜`,
          4800,
        );
      }
      return {
        baseCoins: res.baseCoins,
        multiplier: res.multiplier,
        coinsEarned: res.coinsEarned,
        xpGain: res.xpGain,
        isNewRecord: res.isNewRecord,
      };
    },
    [commitState, notifyLevelUp, showSpeech],
  );

  const finishArkanoidGame = useCallback(
    (
      score: number,
      blocksBroken: number,
      waveReached: number,
      bonusCoinsCollected: number,
    ) => {
      const res = applyArkanoidFinish(
        stateRef.current,
        score,
        blocksBroken,
        waveReached,
        bonusCoinsCollected,
        getGameDate().getTime(),
      );
      commitState(res.nextState);
      if (res.leveledUp) {
        notifyLevelUp(res.nextState.progression.friendshipLevel, res.nextState.preferences.soundEnabled);
      }
      if (res.coinsEarned > 0) {
        soundEngine.playCoin(res.nextState.preferences.soundEnabled);
        showSpeech(
          `Круто, Котя! Неон-Арканоид принёс +${res.coinsEarned} Мурр-коинов! 🧱💜`,
          4800,
        );
      }
      return {
        baseCoins: res.baseCoins,
        multiplier: res.multiplier,
        coinsEarned: res.coinsEarned,
        xpGain: res.xpGain,
        isNewRecord: res.isNewRecord,
      };
    },
    [commitState, notifyLevelUp, showSpeech],
  );

  const finishSuikaGame = useCallback(
    (score: number, maxTier: number, pelmeniMerges = 0) => {
      const res = applySuikaFinish(
        stateRef.current,
        score,
        maxTier,
        pelmeniMerges,
        getGameDate().getTime(),
      );
      commitState(res.nextState);
      if (res.leveledUp) {
        notifyLevelUp(res.nextState.progression.friendshipLevel, res.nextState.preferences.soundEnabled);
      }
      soundEngine.playWinFanfare(
        res.nextState.preferences.soundEnabled,
        maxTier >= 9 ? 'legendary' : maxTier >= 8 ? 'epic' : 'rare',
      );
      showSpeech(
        `Вкуснятина! Суика принесла +${res.coinsEarned} Мурр-коинов! 🥟💜`,
        4800,
      );
      return {
        baseCoins: res.baseCoins,
        multiplier: res.multiplier,
        coinsEarned: res.coinsEarned,
        xpGain: res.xpGain,
        isNewRecord: res.isNewRecord,
      };
    },
    [commitState, notifyLevelUp, showSpeech],
  );

  const buyCase = useCallback(
    (type: CaseTypeKey, qty = 1): BuyCaseResult => {
      const res = applyBuyCase(stateRef.current, type, qty, getGameDate().getTime());
      if (!res.ok) {
        soundEngine.playUiBack(stateRef.current.preferences.soundEnabled);
        return res;
      }
      commitState(res.nextState);
      soundEngine.playCoin(res.nextState.preferences.soundEnabled);
      showToast(
        type === 'legendary'
          ? `Легендарный кейс (+${res.qty}) добавлен в запас! 👑`
          : `Обычный кейс (+${res.qty}) добавлен в запас! 📦`,
      );
      return res;
    },
    [commitState, showToast],
  );

  const consumeCaseFromInventory = useCallback(
    (type: CaseTypeKey): boolean => {
      const res = applyConsumeCaseFromInventory(stateRef.current, type, getGameDate().getTime());
      if (!res.ok) return false;
      commitState(res.nextState);
      flushStateToStorage();
      return true;
    },
    [commitState, flushStateToStorage],
  );

  const announceCaseOutcome = useCallback(
    (outcome: CaseOpenOutcome) => {
      if (!outcome.ok || !outcome.wonLoot) return;
      if (outcome.leveledUp) {
        notifyLevelUp(
          outcome.nextState.progression.friendshipLevel,
          outcome.nextState.preferences.soundEnabled,
        );
      }
      if (outcome.wonLoot.kind === 'coupon') {
        showSpeech(`Ого!! Купон «${outcome.wonLoot.name}» уже в твоём разделе Купоны 💜`, 5200);
      } else if (outcome.isDuplicate) {
        showSpeech(`Дубликат! Вернули +${outcome.refundCoins} Мурр-коинов ✨`, 4600);
      } else {
        showSpeech(`Вау, Котя! Выпало: «${outcome.wonLoot.name}» ✨`, 5000);
      }
    },
    [notifyLevelUp, showSpeech],
  );

  const openCaseFromInventoryAtomic = useCallback(
    (
      caseDef: CaseDefinition,
    ): {ok: true; wonLoot: CaseLootEntry; outcome: CaseOpenOutcome} | {ok: false} => {
      const current = stateRef.current;
      const nowMs = getGameDate().getTime();
      const caseType = caseIdToType(caseDef.id);
      const consumed = applyConsumeCaseFromInventory(current, caseType, nowMs);
      if (!consumed.ok) {
        return {ok: false};
      }

      let wonLoot: CaseLootEntry;
      if (debugFlags.forceNextMythic) {
        wonLoot = rollDebugMythicLoot(caseDef);
        setDebugFlags((prev) => (prev.forceNextMythic ? {...prev, forceNextMythic: false} : prev));
      } else if (debugFlags.forceNextLegendary) {
        wonLoot = rollDebugLegendaryLoot(caseDef);
        setDebugFlags((prev) =>
          prev.forceNextLegendary ? {...prev, forceNextLegendary: false} : prev,
        );
      } else if (caseDef.id === 'legendary_case') {
        wonLoot = rollLegendaryCaseWithCoupons(caseDef, current, nowMs);
      } else {
        wonLoot = rollCaseLoot(caseDef);
      }

      // Сразу коммитим и сохраняем в localStorage выпадение, кулдауны купонов (30д) и флаг первого гаранта
      // ДО начала 4.5-секундной анимации рулетки, чтобы перезагрузка или двойной тап не дали реролл/дубль.
      const outcome = applyCaseOpen(consumed.nextState, caseDef, wonLoot, nowMs, {
        preConsumedFromInventory: true,
      });
      if (!outcome.ok) {
        return {ok: false};
      }
      commitState(outcome.nextState);
      flushStateToStorage();
      return {ok: true, wonLoot, outcome};
    },
    [commitState, debugFlags.forceNextLegendary, debugFlags.forceNextMythic, flushStateToStorage],
  );

  const openCaseWithResult = useCallback(
    (
      caseDef: CaseDefinition,
      wonLoot: CaseLootEntry,
      options?: ApplyCaseOpenOptions,
    ): CaseOpenOutcome => {
      const outcome = applyCaseOpen(
        stateRef.current,
        caseDef,
        wonLoot,
        getGameDate().getTime(),
        options,
      );
      if (!outcome.ok) return outcome;
      commitState(outcome.nextState);
      flushStateToStorage();
      announceCaseOutcome(outcome);
      return outcome;
    },
    [announceCaseOutcome, commitState, flushStateToStorage],
  );

  const toggleEquipItem = useCallback(
    (itemId: string, slot: WardrobeSlot): boolean => {
      const res = applyToggleEquip(stateRef.current, itemId, slot, getGameDate().getTime());
      if (!res.ok) return false;
      commitState(res.nextState);
      soundEngine.playCardFlip(res.nextState.preferences.soundEnabled);
      if (res.equippedNow) {
        const reaction = pickOutfitEquipReaction(itemId);
        if (reaction) {
          showSpeech(reaction, getSpeechDurationMs(reaction));
        }
      }
      return res.equippedNow;
    },
    [commitState, showSpeech],
  );

  const applyEquippedOutfit = useCallback(
    (nextEquipped: EquippedItems) => {
      const current = stateRef.current;
      const owned = new Set(current.ownedItems);
      const filtered: EquippedItems = {};
      const slots: WardrobeSlot[] = ['top', 'neck', 'ears', 'face', 'head', 'special'];
      for (const slot of slots) {
        const id = nextEquipped[slot];
        if (id && owned.has(id)) {
          filtered[slot] = id;
        }
      }
      commitState({
        ...current,
        equipped: filtered,
        lastUpdatedAt: getGameDate().getTime(),
      });
    },
    [commitState],
  );

  const saveOutfitPreset = useCallback(
    (slotIndex: number) => {
      if (slotIndex < 0 || slotIndex > 2) return;
      const current = stateRef.current;
      const prevPresets = Array.isArray(current.savedOutfits)
        ? [...current.savedOutfits]
        : [null, null, null];
      while (prevPresets.length < 3) prevPresets.push(null);
      prevPresets[slotIndex] = {...current.equipped};
      commitState({
        ...current,
        savedOutfits: prevPresets.slice(0, 3),
        lastUpdatedAt: getGameDate().getTime(),
      });
      soundEngine.playUiConfirm(current.preferences.soundEnabled);
      showToast(`Сет ${slotIndex + 1} сохранён! ✨`);
    },
    [commitState, showToast],
  );

  const loadOutfitPreset = useCallback(
    (slotIndex: number): boolean => {
      if (slotIndex < 0 || slotIndex > 2) return false;
      const current = stateRef.current;
      const preset = current.savedOutfits?.[slotIndex] ?? null;
      if (!preset) return false;
      const owned = new Set(current.ownedItems);
      const filtered: EquippedItems = {};
      const slots: WardrobeSlot[] = ['top', 'neck', 'ears', 'face', 'head', 'special'];
      for (const slot of slots) {
        const id = preset[slot];
        if (id && owned.has(id)) {
          filtered[slot] = id;
        }
      }
      commitState({
        ...current,
        equipped: filtered,
        lastUpdatedAt: getGameDate().getTime(),
      });
      soundEngine.playUiConfirm(current.preferences.soundEnabled);
      showToast(`Сет ${slotIndex + 1} надет! ✨`);
      return true;
    },
    [commitState, showToast],
  );

  const activateCoupon = useCallback(
    async (couponId: string): Promise<OwnedCoupon | null> => {
      const nowDate = getGameDate();
      const res = applyActivateCoupon(
        stateRef.current,
        couponId,
        nowDate.toISOString(),
        nowDate.getTime(),
      );
      if (!res.ok || !res.activatedCoupon) return null;
      commitState(res.nextState);
      soundEngine.playStamp(res.nextState.preferences.soundEnabled);
      await notifyCouponActivated(res.activatedCoupon);
      return res.activatedCoupon;
    },
    [commitState],
  );

  // --- Stage 3: Live Mail, Daily Rewards, 2027 Holiday Calendar, PS1 Trophies & Memory Card Backup ---
  const claimTodayDailyReward = useCallback((): ClaimDailyRewardResult => {
    const nowDate = getGameDate();
    const res = applyClaimDailyReward(stateRef.current, nowDate, nowDate.getTime());
    if (!res.ok) return res;
    commitState(res.nextState);
    flushStateToStorage();
    soundEngine.playWinFanfare(
      res.nextState.preferences.soundEnabled,
      res.slot.isGrandPrize ? 'legendary' : 'rare',
    );
    const parts: string[] = [];
    if (res.coinsAwarded > 0) {
      parts.push(`+${res.coinsAwarded} 🪙`);
    }
    if (res.commonCasesAwarded > 0) {
      parts.push(`+${res.commonCasesAwarded}× Обычный кейс в запас`);
    }
    if (res.legendaryCasesAwarded > 0) {
      parts.push(`+${res.legendaryCasesAwarded}× Легендарный кейс в запас`);
    }
    if (res.fullEnergyApplied) {
      parts.push('⚡100 энергии');
    }
    if (res.leveledUp) {
      notifyLevelUp(
        res.nextState.progression.friendshipLevel,
        res.nextState.preferences.soundEnabled,
      );
    } else {
      showToast(`День ${res.claimedDay}: ${parts.join(' · ')} 🎁`);
    }
    return res;
  }, [commitState, flushStateToStorage, notifyLevelUp, showToast]);

  const readTodayDailyLetter = useCallback(() => {
    const nowDate = getGameDate();
    const res = applyReadDailyLetter(stateRef.current, nowDate, nowDate.getTime());
    if (res.wasFirstRead) {
      commitState(res.nextState);
      flushStateToStorage();
      soundEngine.playCoin(res.nextState.preferences.soundEnabled);
      if (res.leveledUp) {
        notifyLevelUp(
          res.nextState.progression.friendshipLevel,
          res.nextState.preferences.soundEnabled,
        );
      } else {
        showToast(`Письмо дня прочитано! +${res.coinsAwarded} Мурр-коинов 💌`);
      }
    }
    return {
      wasFirstRead: res.wasFirstRead,
      coinsAwarded: res.coinsAwarded,
      baseCoins: res.baseCoins,
      multiplier: res.multiplier,
    };
  }, [commitState, flushStateToStorage, notifyLevelUp, showToast]);

  const claimActiveHolidayGift = useCallback(() => {
    const nowDate = getGameDate();
    const res = applyClaimHolidayGift(stateRef.current, nowDate, nowDate.getTime());
    if (!res.ok || !res.event) {
      return {ok: false, coinsAwarded: 0};
    }
    commitState(res.nextState);
    flushStateToStorage();
    setCelebrateSpinTick((t) => t + 1);
    soundEngine.playWinFanfare(res.nextState.preferences.soundEnabled, 'legendary');
    showSpeech(randomFrom(res.event.kittenQuotes), 5600);
    if (res.leveledUp) {
      notifyLevelUp(
        res.nextState.progression.friendshipLevel,
        res.nextState.preferences.soundEnabled,
      );
    } else {
      showToast(`Подарок получен: +${res.coinsAwarded} 🪙 ${res.event.emoji}`);
    }
    return {ok: true, coinsAwarded: res.coinsAwarded, title: res.event.title};
  }, [commitState, flushStateToStorage, notifyLevelUp, showSpeech, showToast]);

  const claimAchievement = useCallback(
    (achievementId: AchievementId) => {
      const nowMs = getGameDate().getTime();
      const res = applyClaimAchievement(stateRef.current, achievementId, nowMs);
      if (!res.ok) {
        return {ok: false, coinsAwarded: 0};
      }
      commitState(res.nextState);
      flushStateToStorage();
      soundEngine.playWinFanfare(
        res.nextState.preferences.soundEnabled,
        res.freeCaseLabel ? 'legendary' : 'rare',
      );
      if (res.leveledUp) {
        notifyLevelUp(
          res.nextState.progression.friendshipLevel,
          res.nextState.preferences.soundEnabled,
        );
      } else {
        const caseBonus = res.freeCaseLabel ? ` + ${res.freeCaseLabel} в запас 🎁` : '';
        showToast(`Трофей «${res.title ?? ''}»: +${res.coinsAwarded} 🪙${caseBonus}`);
      }
      return {ok: true, coinsAwarded: res.coinsAwarded};
    },
    [commitState, flushStateToStorage, notifyLevelUp, showToast],
  );

  const exportSaveBackupCode = useCallback(() => {
    flushStateToStorage();
    return encodeSaveCode(stateRef.current);
  }, [flushStateToStorage]);

  const importSaveBackupCode = useCallback(
    (rawCode: string, options?: {reload?: boolean}): {ok: boolean; error?: string} => {
      const decoded = decodeSaveCode(rawCode, getGameDate());
      if (!decoded.ok) {
        return {ok: false, error: decoded.error};
      }
      // Перед перезаписью сохраняем текущее валидное состояние в автобэкап
      try {
        const prevRaw = window.localStorage.getItem(STORAGE_KEY);
        if (prevRaw) {
          window.localStorage.setItem(BACKUP_STORAGE_KEY, prevRaw);
        }
      } catch {
        // Ignore storage errors
      }
      // Отменяем отложенный автосейв, чтобы pagehide при перезагрузке не затёр импорт
      if (saveDebounceTimerRef.current !== null) {
        window.clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
      dirtySaveRef.current = false;
      clearSleepPhaseTimer();
      setSleepPhase(decoded.state.preferences.isSleeping ? 'sleeping' : 'awake');
      stateRef.current = decoded.state;
      setState(decoded.state);
      try {
        const serialized = JSON.stringify(decoded.state);
        window.localStorage.setItem(STORAGE_KEY, serialized);
        window.localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
      } catch {
        // Ignore storage errors
      }
      soundEngine.playWinFanfare(decoded.state.preferences.soundEnabled, 'rare');
      showToast('Карта памяти загружена! Перезагружаем Муррград 💜');
      if (options?.reload !== false && typeof window !== 'undefined') {
        window.setTimeout(() => {
          dirtySaveRef.current = false;
          if (saveDebounceTimerRef.current !== null) {
            window.clearTimeout(saveDebounceTimerRef.current);
            saveDebounceTimerRef.current = null;
          }
          window.location.reload();
        }, 350);
      }
      return {ok: true};
    },
    [clearSleepPhaseTimer, showToast],
  );

  // --- Hidden Debug / Cheat Menu Actions ---
  const openDebugAuth = useCallback(() => {
    setIsDebugAuthOpen(true);
  }, []);

  const closeDebugAuth = useCallback(() => {
    setIsDebugAuthOpen(false);
  }, []);

  const submitDebugKey = useCallback((candidateKey: string): boolean => {
    setIsDebugAuthOpen(false);
    if (isValidDebugKey(candidateKey)) {
      setIsDebugMenuOpen(true);
      return true;
    }
    return false;
  }, []);

  const closeDebugMenu = useCallback(() => {
    setIsDebugMenuOpen(false);
  }, []);

  const setDebugFlag = useCallback(
    <K extends keyof DebugFlags>(key: K, value: DebugFlags[K]) => {
      setDebugFlags((prev) => ({...prev, [key]: value}));
    },
    [],
  );

  const consumeForceNextLegendary = useCallback(() => {
    setDebugFlags((prev) => (prev.forceNextLegendary ? {...prev, forceNextLegendary: false} : prev));
  }, []);

  const consumeForceNextMythic = useCallback(() => {
    setDebugFlags((prev) => (prev.forceNextMythic ? {...prev, forceNextMythic: false} : prev));
  }, []);

  const setSimulatedGameDate = useCallback(
    (isoDate: string | null) => {
      const normalized = setDebugSimulatedDate(isoDate);
      setDebugFlags((prev) => ({...prev, simulatedDate: normalized}));
      const nextDate = getGameDate();
      setClockTick(nextDate.getTime());
      const holiday = getActiveHolidayEvent(nextDate);
      if (holiday) {
        showSpeech(holiday.kittenQuotes[0], 5600);
      }
    },
    [showSpeech],
  );

  const claimNyGiftBox = useCallback(
    (boxId: NyGiftBoxId): NyGiftClaimResult => {
      const nowMs = getGameDate().getTime();
      const res = applyClaimNyGiftBox(stateRef.current, boxId, nowMs, {
        activeEventTheme,
      });
      if (!res.ok) return res;
      commitState(res.nextState);
      flushStateToStorage();
      setCelebrateSpinTick((t) => t + 1);
      const soundOn = res.nextState.preferences.soundEnabled;
      soundEngine.playWinFanfare(soundOn, boxId === 'gold' ? 'legendary' : 'rare');

      if (boxId === 'red') {
        if (res.unlockedItemName) {
          showToast(`Подарок открыт! В Шкафу: «${res.unlockedItemName}» 🎄`);
          showSpeech(
            `С Новым годом, Мариночка!! В Шкафу уже ждёт «${res.unlockedItemName}» 🎄✨`,
            5800,
          );
        } else if (res.coinsAwarded > 0) {
          showToast(`Подарок открыт! +${res.coinsAwarded} 🪙 🎄`);
          showSpeech('С Новым годом, Котя! Лови +100 Мурр-коинов на вкусняшки 🎄✨', 5200);
        }
      } else if (boxId === 'purple') {
        showToast(`+${res.commonCasesAwarded} Обычных кейсов добавлено на склад! 📦`);
        showSpeech('Ого!! +5 Обычных кейсов уже на складе в Шкафу 🎁✨', 5000);
      } else {
        showToast(`+${res.legendaryCasesAwarded} Легендарных кейса и +${res.coinsAwarded} 🪙! 👑`);
        showSpeech('Ураа!! +2 Легендарных кейса и +200 монет на первые пельмешки 👑🥟', 5400);
      }
      return res;
    },
    [activeEventTheme, commitState, flushStateToStorage, showSpeech, showToast],
  );

  const setDebugEventTheme = useCallback((mode: EventThemeOverride) => {
    const normalized = setDebugEventThemeOverride(mode);
    setDebugFlags((prev) => ({...prev, eventThemeOverride: normalized}));
  }, []);

  const runDebugResetHolidays = useCallback(() => {
    commitState(debugResetHolidayClaims(stateRef.current));
  }, [commitState]);

  const runDebugResetDailyReward = useCallback(() => {
    commitState(debugResetDailyRewardClaim(stateRef.current));
  }, [commitState]);

  const claimValentineDay = useCallback(
    (dayId: ValentineDayId): ValentineClaimResult => {
      const nowDate = getGameDate();
      const forceAll = debugFlags.eventThemeOverride === 'valentine';
      const res = applyClaimValentineDay(
        stateRef.current,
        dayId,
        nowDate,
        forceAll,
        nowDate.getTime(),
      );
      if (!res.ok) return res;
      commitState(res.nextState);
      flushStateToStorage();
      setCelebrateSpinTick((t) => t + 1);
      const soundOn = res.nextState.preferences.soundEnabled;
      soundEngine.playWinFanfare(soundOn, dayId === 'd12' ? 'rare' : 'legendary');

      if (dayId === 'd12') {
        showToast(`12 февраля: +${res.coinsAwarded} 🪙 💌`);
        showSpeech('С началом романтической недели, Котя! Лови +150 Мурр-коинов 💌💖', 5400);
      } else if (dayId === 'd14') {
        showToast(`14 февраля: 100% статы · +${res.coinsAwarded} 🪙 · +1 кейс · Ободок-Сердечки 💘`);
        showSpeech(
          'С Днём всех влюблённых, Мариночка!! В Шкафу уже ждёт эксклюзивный «Ободок-Сердечки 💘» 💝✨',
          6000,
        );
      } else {
        showToast(`15 февраля: +${res.legendaryCasesAwarded} Легендарный кейс на склад! 👑`);
        showSpeech('Финальный сюрприз! Легендарный кейс уже ждёт тебя в Шкафу 👑💖', 5400);
      }
      return res;
    },
    [commitState, debugFlags.eventThemeOverride, flushStateToStorage, showSpeech, showToast],
  );

  const finishValentineGame = useCallback(
    (gameId: ValentineGameId, metric: number): ValentineGameFinishResult => {
      const nowDate = getGameDate();
      const res = applyValentineGameFinish(stateRef.current, gameId, metric, nowDate, nowDate.getTime());
      commitState(res.nextState);
      flushStateToStorage();
      const soundOn = res.nextState.preferences.soundEnabled;
      if (res.coinsAwarded > 0) {
        soundEngine.playWinFanfare(soundOn, 'rare');
        showToast(`Ивентовая игра: +${res.coinsAwarded} 🪙 (наград сегодня: ${3 - res.remainingRewardsToday}/3) 💘`);
      } else {
        soundEngine.playUiConfirm(soundOn);
      }
      return res;
    },
    [commitState, flushStateToStorage, showToast],
  );

  const collectMarch8Tulip = useCallback(
    (tulipId: March8TulipId): March8TulipCollectResult => {
      const nowDate = getGameDate();
      const res = applyCollectMarch8Tulip(stateRef.current, tulipId, nowDate.getTime(), {
        activeEventTheme,
        gameDate: nowDate,
      });
      if (!res.ok) return res;
      commitState(res.nextState);
      flushStateToStorage();
      const soundOn = res.nextState.preferences.soundEnabled;
      if (res.allCollected) {
        soundEngine.playWinFanfare(soundOn, 'legendary');
        setCelebrateSpinTick((t) => t + 1);
        showSpeech('Ура!! Все 8 тюльпанов собраны — забирай свой весенний приз! 💐🌷', 5800);
      } else {
        soundEngine.playWinFanfare(soundOn, 'rare');
      }
      showToast(res.toastText);
      return res;
    },
    [activeEventTheme, commitState, flushStateToStorage, showSpeech, showToast],
  );

  const claimMarch8Reward = useCallback((): March8RewardClaimResult => {
    const nowDate = getGameDate();
    const res = applyClaimMarch8Reward(stateRef.current, nowDate.getTime(), {
      activeEventTheme,
      gameDate: nowDate,
    });
    if (!res.ok) return res;
    commitState(res.nextState);
    flushStateToStorage();
    setCelebrateSpinTick((t) => t + 1);
    const soundOn = res.nextState.preferences.soundEnabled;
    soundEngine.playWinFanfare(soundOn, 'legendary');
    showToast(`8 Марта: +${res.coinsAwarded} 🪙 · +1 Легендарный кейс · Цветочный венок 🌷`);
    showSpeech(
      'С 8 Марта, Мариночка!! В Шкафу уже ждёт «Цветочный венок 🌷» и Легендарный кейс 💐✨',
      6000,
    );
    return res;
  }, [activeEventTheme, commitState, flushStateToStorage, showSpeech, showToast]);

  const runDebugResetNyGiftBoxes = useCallback(() => {
    commitState(debugResetNyGiftBoxes(stateRef.current, getGameDate().getTime()));
  }, [commitState]);

  const runDebugResetValentineEvent = useCallback(() => {
    commitState(debugResetValentineEvent(stateRef.current, getGameDate().getTime()));
  }, [commitState]);

  const runDebugResetMarch8Quest = useCallback(() => {
    commitState(debugResetMarch8Quest(stateRef.current, getGameDate().getTime()));
  }, [commitState]);

  const runDebugAddCoins = useCallback(
    (delta: number) => {
      commitState(debugAddCoins(stateRef.current, delta));
    },
    [commitState],
  );

  const runDebugSetCoins = useCallback(
    (exact: number) => {
      commitState(debugSetCoins(stateRef.current, exact));
    },
    [commitState],
  );

  const runDebugStatsPreset = useCallback(
    (preset: DebugStatsPreset) => {
      const cur = stateRef.current;
      if (preset === 'full') {
        setTransientMood(null);
        commitState(debugSetAllStats100(cur));
      } else if (preset === 'sulky') {
        setTransientMood(null);
        commitState(debugSetSulkyStats(cur));
      } else {
        commitState(debugSetZeroEnergy(cur));
      }
    },
    [commitState],
  );

  const runDebugAddLevel = useCallback(() => {
    commitState(debugAddLevel(stateRef.current, 1));
    setCelebrateSpinTick((t) => t + 1);
  }, [commitState]);

  const runDebugAddStreak = useCallback(
    (days: number) => {
      commitState(debugAddStreakDays(stateRef.current, days));
    },
    [commitState],
  );

  const runDebugUnlockAllWardrobe = useCallback(() => {
    commitState(debugUnlockAllWardrobe(stateRef.current));
  }, [commitState]);

  const runDebugLockAllWardrobe = useCallback(() => {
    commitState(debugLockAllWardrobe(stateRef.current));
  }, [commitState]);

  const runDebugToggleOwnedItem = useCallback(
    (itemId: string): boolean => {
      const res = debugToggleOwnedItem(stateRef.current, itemId, getGameDate().getTime());
      commitState(res.nextState);
      return res.granted;
    },
    [commitState],
  );

  const runDebugGrantCoupon = useCallback(
    (template: CouponTemplate) => {
      const res = debugGrantCoupon(stateRef.current, template);
      commitState(res.nextState);
    },
    [commitState],
  );

  const runDebugGrantFreeCase = useCallback(
    (caseId: CaseId, count = 1) => {
      commitState(debugGrantFreeCase(stateRef.current, caseId, count));
    },
    [commitState],
  );

  const runDebugClearCaseInventory = useCallback(() => {
    commitState(debugClearCaseInventory(stateRef.current, getGameDate().getTime()));
  }, [commitState]);

  const runDebugClearCouponStamps = useCallback(() => {
    commitState(debugClearUsedCouponStamps(stateRef.current));
  }, [commitState]);

  const completeIntro = useCallback(() => {
    const current = stateRef.current;
    if (current.introSeen) return;
    commitState({
      ...current,
      introSeen: true,
      lastUpdatedAt: getGameDate().getTime(),
    });
    flushStateToStorage();
  }, [commitState, flushStateToStorage]);

  const completeNyWelcome = useCallback(() => {
    const res = applyCompleteNyWelcome(
      stateRef.current,
      activeEventTheme,
      getGameDate().getTime(),
    );
    if (!res.ok) return;
    commitState(res.nextState);
    flushStateToStorage();
    showSpeech('С Новым годом, Котя!! Подарки в Шкафу, а 3 коробки ждут под ёлкой 🎄✨', 5500);
  }, [activeEventTheme, commitState, flushStateToStorage, showSpeech]);

  const runDebugResetEasterEgg = useCallback(() => {
    const current = stateRef.current;
    clearTeddyBubble();
    commitState({
      ...current,
      teddyEasterEggFound: false,
      achievementFlags: {
        ...current.achievementFlags,
        foundFirstEasterEgg: false,
      },
      claimedAchievementIds: current.claimedAchievementIds.filter(
        (id) => id !== 'secret_first_easter_egg' && id !== 'secret_teddy_bear',
      ),
      claimedGiftIds: (current.claimedGiftIds ?? []).filter(
        (id) => id !== 'easter_teddy' && id !== 'easter_polaroid',
      ),
    });
    flushStateToStorage();
  }, [clearTeddyBubble, commitState, flushStateToStorage]);

  const runDebugResetIntroAndWelcome = useCallback(() => {
    const current = stateRef.current;
    commitState({
      ...current,
      introSeen: false,
      nyWelcomeShown: false,
      nyWelcomeClaimed: false,
      claimedGiftIds: (current.claimedGiftIds ?? []).filter((id) => id !== NY_WELCOME_GIFT_ID),
      lastUpdatedAt: getGameDate().getTime(),
    });
    flushStateToStorage();
    setIsDebugMenuOpen(false);
    setActiveTab('room');
  }, [commitState, flushStateToStorage]);

  const runDebugResetCouponsState = useCallback(() => {
    const current = stateRef.current;
    commitState({
      ...current,
      couponLastDropAt: {
        dodo: null,
        marmalade: null,
        massage: null,
      },
      firstLegendaryCouponDone: false,
      dodoWonOnce: false,
      massageWonOnce: false,
      lastUpdatedAt: getGameDate().getTime(),
    });
  }, [commitState]);

  const runDebugTriggerAnim = useCallback(
    (anim: DebugAnimAction) => {
      setIsDebugMenuOpen(false);
      setActiveTab('room');
      if (anim === 'jump_spin') {
        clearSleepPhaseTimer();
        setSleepPhase('awake');
        commitState({
          ...stateRef.current,
          preferences: {...stateRef.current.preferences, isSleeping: false},
        });
        setTemporaryMood('happy', 2200);
        if (debugSpinTimerRef.current) {
          window.clearTimeout(debugSpinTimerRef.current);
        }
        debugSpinTimerRef.current = window.setTimeout(() => {
          setCelebrateSpinTick((t) => t + 1);
          debugSpinTimerRef.current = null;
        }, 120);
      } else if (anim === 'turbo') {
        clearSleepPhaseTimer();
        setSleepPhase('awake');
        commitState({
          ...stateRef.current,
          preferences: {...stateRef.current.preferences, isSleeping: false},
        });
        setTemporaryMood('hyper', 5000);
      } else if (anim === 'sleep') {
        startSleepSequence();
      }
    },
    [clearSleepPhaseTimer, commitState, setTemporaryMood, startSleepSequence],
  );

  const runDebugFactoryReset = useCallback(
    (preserveCalibration: boolean) => {
      const next = debugFactoryReset(stateRef.current, preserveCalibration, getGameDate());
      clearSleepPhaseTimer();
      clearTeddyBubble();
      setSleepPhase('awake');
      commitState(next);
      setTransientMood(null);
      setActiveTab('room');
      setDebugFlags((prev) => ({
        ...prev,
        forceNextLegendary: false,
        forceNextMythic: false,
      }));
      flushStateToStorage();
    },
    [clearSleepPhaseTimer, clearTeddyBubble, commitState, flushStateToStorage],
  );

  const runProtocolP1Wipe = useCallback(() => {
    // Отменяем отложенный автосейв, чтобы pagehide при reload не перезаписал очищенный localStorage
    if (saveDebounceTimerRef.current !== null) {
      window.clearTimeout(saveDebounceTimerRef.current);
      saveDebounceTimerRef.current = null;
    }
    dirtySaveRef.current = false;
    setDebugSimulatedDate(null);
    setDebugEventThemeOverride('auto');
    try {
      wipeAllSaveStorage(window.localStorage);
      window.localStorage.clear();
    } catch {
      // Ignore storage errors
    }
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  }, []);

  const value = useMemo<GameStoreContextValue>(
    () => ({
      state,
      incomeMultiplier,
      resolvedTheme,
      kittenMood,
      sleepPhase,
      wakeStretchTick,
      activeTab,
      setActiveTab,
      mailRequestedSubTab,
      openMailOnSubTab,
      clearMailRequestedSubTab,
      speechText,
      isSpeechVisible,
      showSpeech,
      floatingItems,
      flyingFood,
      dogBarking,
      petBounceTick,
      celebrateSpinTick,
      isMusicOpen,
      setIsMusicOpen,
      isMusicPlaying,
      setIsMusicPlaying,
      isSettingsOpen,
      setIsSettingsOpen,
      isPolaroidOpen,
      setIsPolaroidOpen,
      teddyBubbleText,
      assetsReady,
      customSprites,
      setCustomSprite,
      removeCustomSprite,
      toastMessage,
      showToast,
      petKitten,
      feedKitten,
      tapDoggy,
      tapTeddyBear,
      cycleLedStripColor,
      discoverFirstEasterEgg,
      switchRoom,
      toggleSleep,
      wakeUpFromBed,
      toggleSound,
      crtEnabled: state.preferences.crtEnabled,
      setCrtEnabled,
      toggleCrt,
      togglePs1Mode,
      setExperimentalPref,
      hapticShakeTick,
      triggerHapticFeedback,
      setAppearance,
      updateLayerCalibration,
      resetLayerCalibration,
      triggerMissYouCompliment,
      exportStateJson,
      startArcadeGame,
      finishNeonRiderGame,
      finishArkanoidGame,
      finishSuikaGame,
      buyCase,
      consumeCaseFromInventory,
      openCaseFromInventoryAtomic,
      announceCaseOutcome,
      openCaseWithResult,
      toggleEquipItem,
      applyEquippedOutfit,
      saveOutfitPreset,
      loadOutfitPreset,
      activateCoupon,
      gameDate,
      activeHolidayEvent,
      activeEventTheme,
      isNyGiftsOpen,
      setIsNyGiftsOpen,
      claimNyGiftBox,
      isValentineEventOpen,
      setIsValentineEventOpen,
      claimValentineDay,
      finishValentineGame,
      isMarch8ModalOpen,
      setIsMarch8ModalOpen,
      collectMarch8Tulip,
      claimMarch8Reward,
      unreadMailCount,
      canClaimTodayDailyReward,
      claimTodayDailyReward,
      readTodayDailyLetter,
      claimActiveHolidayGift,
      claimAchievement,
      exportSaveBackupCode,
      importSaveBackupCode,
      debugFlags,
      isDebugAuthOpen,
      isDebugMenuOpen,
      openDebugAuth,
      closeDebugAuth,
      submitDebugKey,
      closeDebugMenu,
      setDebugFlag,
      setDebugEventTheme,
      consumeForceNextLegendary,
      consumeForceNextMythic,
      setSimulatedGameDate,
      runDebugAddCoins,
      runDebugSetCoins,
      runDebugStatsPreset,
      runDebugAddLevel,
      runDebugAddStreak,
      runDebugUnlockAllWardrobe,
      runDebugLockAllWardrobe,
      runDebugToggleOwnedItem,
      runDebugGrantCoupon,
      runDebugGrantFreeCase,
      runDebugClearCaseInventory,
      runDebugClearCouponStamps,
      runDebugResetHolidays,
      runDebugResetDailyReward,
      runDebugResetNyGiftBoxes,
      runDebugResetValentineEvent,
      runDebugResetMarch8Quest,
      completeIntro,
      completeNyWelcome,
      runDebugResetEasterEgg,
      runDebugResetIntroAndWelcome,
      runDebugResetCouponsState,
      runDebugTriggerAnim,
      runDebugFactoryReset,
      runProtocolP1Wipe,
    }),
    [
      state,
      incomeMultiplier,
      resolvedTheme,
      kittenMood,
      sleepPhase,
      wakeStretchTick,
      activeTab,
      mailRequestedSubTab,
      openMailOnSubTab,
      clearMailRequestedSubTab,
      speechText,
      isSpeechVisible,
      showSpeech,
      floatingItems,
      flyingFood,
      dogBarking,
      petBounceTick,
      celebrateSpinTick,
      isMusicOpen,
      isMusicPlaying,
      isSettingsOpen,
      isPolaroidOpen,
      teddyBubbleText,
      assetsReady,
      customSprites,
      setCustomSprite,
      removeCustomSprite,
      toastMessage,
      showToast,
      petKitten,
      feedKitten,
      tapDoggy,
      tapTeddyBear,
      cycleLedStripColor,
      discoverFirstEasterEgg,
      switchRoom,
      toggleSleep,
      wakeUpFromBed,
      toggleSound,
      setCrtEnabled,
      toggleCrt,
      togglePs1Mode,
      setExperimentalPref,
      hapticShakeTick,
      triggerHapticFeedback,
      setAppearance,
      updateLayerCalibration,
      resetLayerCalibration,
      triggerMissYouCompliment,
      exportStateJson,
      startArcadeGame,
      finishNeonRiderGame,
      finishArkanoidGame,
      finishSuikaGame,
      buyCase,
      consumeCaseFromInventory,
      openCaseFromInventoryAtomic,
      announceCaseOutcome,
      openCaseWithResult,
      toggleEquipItem,
      applyEquippedOutfit,
      saveOutfitPreset,
      loadOutfitPreset,
      activateCoupon,
      gameDate,
      activeHolidayEvent,
      activeEventTheme,
      isNyGiftsOpen,
      claimNyGiftBox,
      isValentineEventOpen,
      claimValentineDay,
      finishValentineGame,
      isMarch8ModalOpen,
      collectMarch8Tulip,
      claimMarch8Reward,
      unreadMailCount,
      canClaimTodayDailyReward,
      claimTodayDailyReward,
      readTodayDailyLetter,
      claimActiveHolidayGift,
      claimAchievement,
      exportSaveBackupCode,
      importSaveBackupCode,
      debugFlags,
      isDebugAuthOpen,
      isDebugMenuOpen,
      openDebugAuth,
      closeDebugAuth,
      submitDebugKey,
      closeDebugMenu,
      setDebugFlag,
      setDebugEventTheme,
      consumeForceNextLegendary,
      consumeForceNextMythic,
      setSimulatedGameDate,
      runDebugAddCoins,
      runDebugSetCoins,
      runDebugStatsPreset,
      runDebugAddLevel,
      runDebugAddStreak,
      runDebugUnlockAllWardrobe,
      runDebugLockAllWardrobe,
      runDebugToggleOwnedItem,
      runDebugGrantCoupon,
      runDebugGrantFreeCase,
      runDebugClearCaseInventory,
      runDebugClearCouponStamps,
      runDebugResetHolidays,
      runDebugResetDailyReward,
      runDebugResetNyGiftBoxes,
      runDebugResetValentineEvent,
      runDebugResetMarch8Quest,
      completeIntro,
      completeNyWelcome,
      runDebugResetEasterEgg,
      runDebugResetIntroAndWelcome,
      runDebugResetCouponsState,
      runDebugTriggerAnim,
      runDebugFactoryReset,
      runProtocolP1Wipe,
    ],
  );

  // Атомарный subscription-bridge поверх единого стора: подписчики через `useGameStoreShallow`
  // перерисовываются ТОЛЬКО при изменении выбранных полей (ноль лишних ререндеров на тиках/тостах).
  const snapshotRef = useRef<GameStoreContextValue>(value);
  snapshotRef.current = value;
  const listenersRef = useRef<Set<() => void>>(new Set());

  const bridge = useMemo<GameStoreBridge>(
    () => ({
      getSnapshot: () => snapshotRef.current,
      subscribe: (listener: () => void) => {
        listenersRef.current.add(listener);
        return () => {
          listenersRef.current.delete(listener);
        };
      },
    }),
    [],
  );

  useEffect(() => {
    listenersRef.current.forEach((listener) => listener());
  }, [value]);

  return React.createElement(
    GameStoreBridgeContext.Provider,
    {value: bridge},
    React.createElement(GameStoreContext.Provider, {value}, children),
  );
};

function shallowEqualRecord(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }
  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (
      !Object.prototype.hasOwnProperty.call(b, key) ||
      !Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Атомарная подписка на подмножество полей стора с shallow-сравнением.
 * Изолирует тяжёлые компоненты (например, `KittenCharacter`, `TopHud`, `App`)
 * от посторонних обновлений (тосты, летающие сердечки, тики таймеров).
 */
export function useGameStoreShallow<T>(selector: (store: GameStoreContextValue) => T): T {
  const bridge = useContext(GameStoreBridgeContext);
  if (!bridge) {
    throw new Error('useGameStoreShallow must be used inside GameStoreProvider');
  }
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const cachedRef = useRef<{initialized: boolean; value: T}>({
    initialized: false,
    value: undefined as T,
  });

  const getSelected = useCallback((): T => {
    const next = selectorRef.current(bridge.getSnapshot());
    if (cachedRef.current.initialized && shallowEqualRecord(cachedRef.current.value, next)) {
      return cachedRef.current.value;
    }
    cachedRef.current = {initialized: true, value: next};
    return next;
  }, [bridge]);

  return useSyncExternalStore(bridge.subscribe, getSelected, getSelected);
}

export function useGameStore(): GameStoreContextValue {
  const ctx = useContext(GameStoreContext);
  if (!ctx) {
    throw new Error('useGameStore must be used inside GameStoreProvider');
  }
  return ctx;
}
