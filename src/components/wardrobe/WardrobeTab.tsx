import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Download, Lock, Share2, SlidersHorizontal} from 'lucide-react';
import {ASSETS} from '../../config/assets';
import {getGameDate} from '../../config/debug';
import {pickOutfitEquipReaction} from '../../data/outfitReactions';
import {
  WARDROBE_ITEMS,
  type Rarity,
  type WardrobeItem,
  type WardrobeSlot,
} from '../../data/stage2Content';
import type {EarringSide, EquippedItems, LayerCalibrationKey} from '../../game/gameLogic';
import {useGameStore} from '../../store/useGameStore';
import {
  renderWardrobePolaroid,
  type PolaroidPhotoResult,
} from '../../utils/photoBoothRenderer';
import {soundEngine} from '../../utils/soundEngine';
import {AssetImage} from '../AssetImage';
import {KittenCharacter} from '../KittenCharacter';
import {March8TulipSpot} from '../March8TulipSpot';
import {
  ExtractedAccessoryThumb,
  MythicClassifiedPreview,
  MythicItemThumbnail,
} from '../MythicVisuals';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface WardrobeTabProps {
  onGoToCases: () => void;
}

const BASE_CATEGORY_TABS: Array<{id: WardrobeSlot; label: string}> = [
  {id: 'top', label: 'ВЕРХ'},
  {id: 'neck', label: 'ШЕЯ'},
  {id: 'face', label: 'ОЧКИ'},
  {id: 'head', label: 'ГОЛОВА'},
  {id: 'ears', label: 'УШИ'},
];

const RARITY_SLOT_BORDER: Record<Rarity, string> = {
  common: 'ps1-rarity-common',
  uncommon: 'ps1-rarity-uncommon',
  rare: 'ps1-rarity-rare',
  epic: 'ps1-rarity-epic',
  legendary: 'ps1-rarity-legendary',
  mythic: 'ps1-rarity-mythic',
  event_newyear: 'ps1-rarity-event-newyear',
  event_valentine: 'ps1-rarity-event-valentine',
  event_march8: 'ps1-rarity-event-march8',
};

const RARITY_BADGE_META: Record<Rarity, {label: string; className: string}> = {
  common: {
    label: 'Обычная',
    className: 'border-[#a78bfa]/55 bg-[#201438] text-[#ddd6fe]',
  },
  uncommon: {
    label: 'Необычная',
    className: 'border-[#34d399]/65 bg-[#0a2a24] text-[#6ee7b7]',
  },
  rare: {
    label: 'Редкая',
    className: 'border-[#38bdf8]/65 bg-[#0c2238] text-[#7dd3fc]',
  },
  epic: {
    label: 'Эпическая',
    className: 'border-[#d946ef]/70 bg-[#2c0e3d] text-[#f0abfc]',
  },
  legendary: {
    label: 'Легендарная',
    className: 'border-[#fbbf24]/80 bg-[#332208] text-[#fde047]',
  },
  mythic: {
    label: 'МИФИЧЕСКАЯ',
    className: 'border-[#fb7185]/90 bg-[#3a0b24] text-[#fde047]',
  },
  event_newyear: {
    label: 'НОВЫЙ ГОД',
    className: 'border-[#f5c451]/85 bg-[#0c2e24] text-[#fde68a]',
  },
  event_valentine: {
    label: '14 ФЕВРАЛЯ',
    className: 'border-[#ff4da6]/85 bg-[#3b0e2a] text-[#ff9ad5]',
  },
  event_march8: {
    label: '8 МАРТА',
    className: 'border-[#5de8c5]/85 bg-[#0d332d] text-[#66f2ce]',
  },
};

const CALIBRATION_LAYERS: Array<{id: LayerCalibrationKey; label: string}> = [
  {id: 'top', label: 'Одежда'},
  {id: 'neck', label: 'Шея'},
  {id: 'ears', label: 'Уши'},
  {id: 'face', label: 'Очки'},
  {id: 'head', label: 'Шапка'},
  {id: 'eyes', label: 'Глаза'},
];

const EARRING_SIDE_OPTIONS: Array<{id: EarringSide; label: string}> = [
  {id: 'both', label: 'Оба'},
  {id: 'left', label: 'Л'},
  {id: 'right', label: 'П'},
];

function pickRandomItem(arr: readonly WardrobeItem[], excludeId?: string): WardrobeItem | undefined {
  if (arr.length === 0) return undefined;
  if (arr.length === 1) return arr[0];
  const pool = excludeId ? arr.filter((x) => x.id !== excludeId) : arr;
  const source = pool.length > 0 ? pool : arr;
  return source[Math.floor(Math.random() * source.length)];
}

export const WardrobeTab: React.FC<WardrobeTabProps> = () => {
  const {
    state,
    debugFlags,
    toggleEquipItem,
    applyEquippedOutfit,
    saveOutfitPreset,
    loadOutfitPreset,
    setAppearance,
    updateLayerCalibration,
    resetLayerCalibration,
  } = useGameStore();

  const [activeCategory, setActiveCategory] = useState<WardrobeSlot>('top');
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);
  const [inspectingClassified, setInspectingClassified] = useState<boolean>(false);
  const [isFlippedBack, setIsFlippedBack] = useState<boolean>(false);
  const [isSaveMode, setIsSaveMode] = useState<boolean>(false);
  const [podiumPulse, setPodiumPulse] = useState<boolean>(false);
  const [showCalibration, setShowCalibration] = useState<boolean>(false);
  const [selectedCalLayer, setSelectedCalLayer] = useState<LayerCalibrationKey>('top');
  const [outfitReactionText, setOutfitReactionText] = useState<string | null>(null);
  const [photoRendering, setPhotoRendering] = useState<boolean>(false);
  const [photoResult, setPhotoResult] = useState<PolaroidPhotoResult | null>(null);
  const [photoSaveNote, setPhotoSaveNote] = useState<string | null>(null);

  const pulseTimerRef = useRef<number | null>(null);
  const pulseRafRef = useRef<number | null>(null);
  const saveModeTimerRef = useRef<number | null>(null);
  const reactionTimerRef = useRef<number | null>(null);

  const sfx = state.preferences.soundEnabled;
  const ownedSet = useMemo(() => new Set(state.ownedItems), [state.ownedItems]);
  const savedOutfits = useMemo(() => {
    const raw = state.savedOutfits ?? [null, null, null];
    return [raw[0] ?? null, raw[1] ?? null, raw[2] ?? null] as const;
  }, [state.savedOutfits]);

  const hasThrasherRacingEquipped = state.equipped.top === 'thrasher_racing';
  const hasEarringsEquipped = Boolean(state.equipped.ears);

  // Вкладка «АУРА» появляется ТОЛЬКО после того, как игрок выбил мифическую ауру (ноль спойлеров до дропа!)
  const hasUnlockedSpecial = useMemo(
    () => WARDROBE_ITEMS.some((item) => item.slot === 'special' && ownedSet.has(item.id)),
    [ownedSet],
  );

  const visibleCategoryTabs = useMemo(
    () =>
      hasUnlockedSpecial
        ? [...BASE_CATEGORY_TABS, {id: 'special' as WardrobeSlot, label: 'АУРА'}]
        : BASE_CATEGORY_TABS,
    [hasUnlockedSpecial],
  );

  // Если сняли Thrasher Racing — автоматически поворачиваем котёнка лицом вперёд
  useEffect(() => {
    if (!hasThrasherRacingEquipped && isFlippedBack) {
      setIsFlippedBack(false);
    }
  }, [hasThrasherRacingEquipped, isFlippedBack]);

  useEffect(() => {
    if (!hasUnlockedSpecial && activeCategory === 'special') {
      setActiveCategory('top');
    }
  }, [hasUnlockedSpecial, activeCategory]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      if (pulseRafRef.current !== null) window.cancelAnimationFrame(pulseRafRef.current);
      if (saveModeTimerRef.current !== null) window.clearTimeout(saveModeTimerRef.current);
      if (reactionTimerRef.current !== null) window.clearTimeout(reactionTimerRef.current);
    };
  }, []);

  const flashOutfitReaction = (text: string | null) => {
    if (!text) return;
    setOutfitReactionText(text);
    if (reactionTimerRef.current !== null) {
      window.clearTimeout(reactionTimerRef.current);
    }
    reactionTimerRef.current = window.setTimeout(() => {
      setOutfitReactionText(null);
      reactionTimerRef.current = null;
    }, 3600);
  };

  const handleOpenPhotoBooth = async () => {
    if (photoRendering) return;
    soundEngine.playUiConfirm(sfx);
    setPhotoRendering(true);
    setPhotoSaveNote(null);
    try {
      const result = await renderWardrobePolaroid({
        equipped: state.equipped,
        appearance: state.appearance,
        calibration: state.layerCalibration,
        gameDate: getGameDate(),
        isFlippedBack: hasThrasherRacingEquipped && isFlippedBack,
      });
      setPhotoResult(result);
    } catch {
      setPhotoSaveNote('Не удалось сделать снимок, попробуй ещё раз');
    } finally {
      setPhotoRendering(false);
    }
  };

  const handleSavePolaroidPng = async () => {
    if (!photoResult) return;
    soundEngine.playUiConfirm(sfx);
    // 1. iOS Safari / мобильный системный Share Sheet с PNG-файлом
    if (
      photoResult.blob &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof File !== 'undefined'
    ) {
      try {
        const file = new File([photoResult.blob], photoResult.filename, {type: 'image/png'});
        if (!navigator.canShare || navigator.canShare({files: [file]})) {
          await navigator.share({
            title: 'Муррград 99',
            text: 'Мой котёнок из Муррграда 📸💜',
            files: [file],
          });
          setPhotoSaveNote('Готово! Снимок передан в Фото ✨');
          return;
        }
      } catch (err) {
        if ((err as {name?: string})?.name === 'AbortError') return;
      }
    }
    // 2. Классическое скачивание PNG (Desktop / Android / iOS fallback)
    const link = document.createElement('a');
    link.href = photoResult.dataUrl;
    link.download = photoResult.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setPhotoSaveNote('PNG сохранён! На iPhone также можно зажать фото → «Сохранить» 💜');
  };

  const triggerPodiumPulse = () => {
    setPodiumPulse(false);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    if (pulseRafRef.current !== null) {
      window.cancelAnimationFrame(pulseRafRef.current);
    }
    pulseRafRef.current = window.requestAnimationFrame(() => {
      pulseRafRef.current = null;
      setPodiumPulse(true);
      pulseTimerRef.current = window.setTimeout(() => {
        setPodiumPulse(false);
        pulseTimerRef.current = null;
      }, 300);
    });
  };

  // Предметы в выбранной категории: НЕОТКРЫТЫЕ мифики строго исключаются из вкладок, чтобы не выдавать их слот!
  const categoryItems = useMemo(() => {
    const list = WARDROBE_ITEMS.filter(
      (item) =>
        item.slot === activeCategory && (item.rarity !== 'mythic' || ownedSet.has(item.id)),
    );
    return [...list].sort((a, b) => Number(ownedSet.has(b.id)) - Number(ownedSet.has(a.id)));
  }, [activeCategory, ownedSet]);

  // Неоткрытые мифические объекты — показываются в таинственной нижней секции без спойлера названия, типа и иконки
  const lockedMythics = useMemo(
    () => WARDROBE_ITEMS.filter((item) => item.rarity === 'mythic' && !ownedSet.has(item.id)),
    [ownedSet],
  );

  // Активный предмет для инфо-строки над сеткой
  const infoItem: WardrobeItem | null = useMemo(() => {
    if (inspectingClassified) return null;
    if (inspectedItemId) {
      const found = categoryItems.find((i) => i.id === inspectedItemId);
      if (found) return found;
    }
    const equippedId = state.equipped[activeCategory];
    if (equippedId) {
      const eq = categoryItems.find((i) => i.id === equippedId);
      if (eq) return eq;
    }
    return categoryItems[0] ?? null;
  }, [activeCategory, categoryItems, inspectedItemId, inspectingClassified, state.equipped]);

  const isInfoItemOwned = infoItem ? ownedSet.has(infoItem.id) : false;

  const handleCategoryChange = (slot: WardrobeSlot) => {
    if (slot !== activeCategory || inspectingClassified) {
      soundEngine.playUiTick(sfx);
      setActiveCategory(slot);
      setInspectedItemId(null);
      setInspectingClassified(false);
    }
  };

  const handleSlotTap = (item: WardrobeItem) => {
    setInspectingClassified(false);
    setInspectedItemId(item.id);
    if (!ownedSet.has(item.id)) {
      soundEngine.playUiBack(sfx);
      return;
    }
    const nowEquipped = toggleEquipItem(item.id, item.slot);
    if (nowEquipped) {
      soundEngine.playUiConfirm(sfx);
      flashOutfitReaction(pickOutfitEquipReaction(item.id));
    } else {
      soundEngine.playUiTick(sfx);
    }
    if (item.id === 'thrasher_racing' && !nowEquipped) {
      setIsFlippedBack(false);
    }
    triggerPodiumPulse();
  };

  const handleUnequipCategory = () => {
    const currentInSlot = state.equipped[activeCategory];
    if (!currentInSlot) {
      soundEngine.playUiTick(sfx);
      return;
    }
    const next: EquippedItems = {...state.equipped};
    delete next[activeCategory];
    applyEquippedOutfit(next);
    soundEngine.playUiBack(sfx);
    if (activeCategory === 'top') {
      setIsFlippedBack(false);
    }
    triggerPodiumPulse();
  };

  const handleRandomOutfit = () => {
    const ownedBySlot = (slot: WardrobeSlot) =>
      WARDROBE_ITEMS.filter((i) => i.slot === slot && ownedSet.has(i.id));

    const next: EquippedItems = {};
    const tops = ownedBySlot('top');
    const chosenTop = pickRandomItem(tops, state.equipped.top);
    if (chosenTop) next.top = chosenTop.id;

    const accessorySlots: WardrobeSlot[] = ['neck', 'face', 'head', 'ears', 'special'];
    for (const slot of accessorySlots) {
      const items = ownedBySlot(slot);
      if (items.length === 0) continue;
      // 72% шанс надеть аксессуар из открытой категории (или 100%, если нет верха)
      if (!chosenTop || Math.random() < 0.72) {
        const picked = pickRandomItem(items, state.equipped[slot]);
        if (picked) next[slot] = picked.id;
      }
    }

    applyEquippedOutfit(next);
    if (next.top !== 'thrasher_racing') {
      setIsFlippedBack(false);
    }
    soundEngine.playUiConfirm(sfx);
    triggerPodiumPulse();
  };

  const handleClearAll = () => {
    applyEquippedOutfit({});
    setIsFlippedBack(false);
    soundEngine.playUiBack(sfx);
    triggerPodiumPulse();
  };

  const handleToggleSaveMode = () => {
    if (isSaveMode) {
      setIsSaveMode(false);
      if (saveModeTimerRef.current !== null) {
        window.clearTimeout(saveModeTimerRef.current);
        saveModeTimerRef.current = null;
      }
      soundEngine.playUiBack(sfx);
      return;
    }
    soundEngine.playUiTick(sfx);
    setIsSaveMode(true);
    if (saveModeTimerRef.current !== null) {
      window.clearTimeout(saveModeTimerRef.current);
    }
    saveModeTimerRef.current = window.setTimeout(() => {
      setIsSaveMode(false);
      saveModeTimerRef.current = null;
    }, 5000);
  };

  const handlePresetTap = (slotIndex: number) => {
    const existing = savedOutfits[slotIndex];
    if (isSaveMode || !existing) {
      saveOutfitPreset(slotIndex);
      setIsSaveMode(false);
      if (saveModeTimerRef.current !== null) {
        window.clearTimeout(saveModeTimerRef.current);
        saveModeTimerRef.current = null;
      }
      triggerPodiumPulse();
      return;
    }
    const loaded = loadOutfitPreset(slotIndex);
    if (loaded) {
      triggerPodiumPulse();
    }
  };

  const activeCal = state.layerCalibration[selectedCalLayer];
  const hasEquippedInCategory = Boolean(state.equipped[activeCategory]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#12091f]">
      {/* 1. ВЕРХНЯЯ ПОЛОВИНА (~45%) — СЦЕНА 3D-ПОДИУМА С ЖИВЫМ КОТЁНКОМ */}
      <section
        data-testid="wardrobe-stage"
        aria-label="Сцена подиума примерочной"
        className="relative h-[45%] min-h-[246px] max-h-[320px] w-full shrink-0 overflow-hidden border-b-2 border-[#090410] bg-[#12091f]"
      >
        {/* Фон 3D-примерочной `wardrobe-stage-ps1.webp` */}
        <img
          src={ASSETS.wardrobe.stageBg}
          alt="3D-подиум примерочной Муррграда"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          className="pointer-events-none h-full w-full object-cover object-[50%_60%] select-none"
          style={{imageRendering: 'pixelated'}}
        />

        {/* Тонкая рельефная PS1-кромка снизу сцены */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-gradient-to-r from-[#581c87]/70 via-[#d8b4fe]/70 to-[#581c87]/70 shadow-[0_-1px_6px_rgba(192,132,252,0.45)]"
        />

        {/* Неоново-фиолетовый пульс подиума при смене вещи */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[14%] left-1/2 z-10 h-[64px] w-[196px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(232,121,249,0.72)_0%,rgba(168,85,247,0.32)_50%,transparent_75%)] transition-all duration-300 ${
            podiumPulse ? 'scale-115 opacity-100' : 'scale-90 opacity-0'
          }`}
        />

        {/* Мягкая контактная тень под лапами прямо на светящемся диске подиума */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[21%] left-1/2 z-10 h-[16px] w-[96px] -translate-x-1/2 rounded-full bg-black/55 blur-[4px]"
        />

        {/* Живой KittenCharacter прямо на светящемся фиолетовом диске подиума */}
        <div
          data-testid="wardrobe-podium-kitten"
          className="absolute bottom-[19%] left-1/2 z-20 flex aspect-square h-[76%] -translate-x-1/2 items-end justify-center"
        >
          <KittenCharacter
            mood="normal"
            interactive={false}
            inspectMode
            isFlippedBack={hasThrasherRacingEquipped && isFlippedBack}
            sizeClass="h-full w-full"
          />
        </div>

        {/* Левая колонка компактных парящих кнопок `.ps1-module` */}
        <div className="absolute top-2.5 left-2 z-30 flex w-[84px] flex-col gap-1.5">
          <button
            type="button"
            data-testid="wardrobe-random-btn"
            onClick={handleRandomOutfit}
            className="ps1-module relative flex min-h-[32px] items-center justify-center gap-1 px-1.5 py-1 font-pixel-body text-[10.5px] leading-none font-bold text-[#faf5ff] uppercase active:translate-y-[1px]"
          >
            <Ps1Screws inset="tight" />
            <span aria-hidden="true">🎲</span>
            <span>РАНДОМ</span>
          </button>

          <button
            type="button"
            data-testid="wardrobe-clear-all-btn"
            onClick={handleClearAll}
            className="ps1-module relative flex min-h-[32px] items-center justify-center gap-1 px-1.5 py-1 font-pixel-body text-[10.5px] leading-none font-bold text-[#e9d5ff] uppercase active:translate-y-[1px]"
          >
            <Ps1Screws inset="tight" />
            <span aria-hidden="true">↺</span>
            <span>СНЯТЬ</span>
          </button>

          <button
            type="button"
            data-testid="wardrobe-photo-btn"
            disabled={photoRendering}
            onClick={() => void handleOpenPhotoBooth()}
            className="ps1-module relative flex min-h-[32px] items-center justify-center gap-1 border-[#f0abfc]/70 px-1.5 py-1 font-pixel-body text-[10.5px] leading-none font-bold text-[#fde68a] uppercase active:translate-y-[1px] disabled:opacity-60"
          >
            <Ps1Screws inset="tight" />
            <span aria-hidden="true">📸</span>
            <span>{photoRendering ? '...' : 'ФОТО'}</span>
          </button>

          {hasThrasherRacingEquipped && (
            <button
              type="button"
              data-testid="wardrobe-flip-back-btn"
              aria-pressed={isFlippedBack}
              onClick={() => {
                soundEngine.playUiTick(sfx);
                setIsFlippedBack((v) => !v);
              }}
              className={`relative flex min-h-[32px] items-center justify-center gap-1 px-1.5 py-1 font-pixel-body text-[10.5px] leading-none font-bold uppercase ${
                isFlippedBack ? 'ps1-btn-active text-white' : 'ps1-module text-[#f0abfc]'
              }`}
            >
              <Ps1Screws inset="tight" />
              <span aria-hidden="true">↻</span>
              <span>{isFlippedBack ? 'ПЕРЕД' : 'СПИНА'}</span>
            </button>
          )}

          {debugFlags.showLayerCalibration && (
            <button
              type="button"
              data-testid="wardrobe-calibration-btn"
              aria-expanded={showCalibration}
              onClick={() => {
                soundEngine.playUiTick(sfx);
                setShowCalibration((v) => !v);
              }}
              className={`relative flex min-h-[30px] items-center justify-center gap-1 px-1.5 py-1 font-pixel-body text-[10px] leading-none font-bold uppercase ${
                showCalibration ? 'ps1-btn-active text-white' : 'ps1-module text-[#fde68a]'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3 shrink-0" />
              <span>СЛОИ</span>
            </button>
          )}
        </div>

        {/* Правая колонка пресетов: СЕТ 1 / 2 / 3 + 💾 СОХР */}
        <div className="absolute top-2.5 right-2 z-30 flex w-[78px] flex-col gap-1.5">
          {[0, 1, 2].map((idx) => {
            const isFilled = savedOutfits[idx] !== null;
            return (
              <button
                key={`preset-${idx + 1}`}
                type="button"
                data-testid={`wardrobe-preset-${idx + 1}`}
                onClick={() => handlePresetTap(idx)}
                aria-label={
                  isSaveMode
                    ? `Перезаписать Сет ${idx + 1} текущим образом`
                    : isFilled
                      ? `Надеть сохранённый Сет ${idx + 1}`
                      : `Сохранить текущий образ в Сет ${idx + 1}`
                }
                className={`relative flex min-h-[30px] items-center justify-between px-2 py-1 font-pixel-body text-[10.5px] leading-none font-bold uppercase transition-colors active:translate-y-[1px] ${
                  isSaveMode
                    ? 'ps1-btn-active border-[#fde047] text-[#fef08a] shadow-[0_0_10px_rgba(253,224,71,0.55)]'
                    : 'ps1-module text-[#faf5ff]'
                }`}
              >
                <Ps1Screws inset="tight" />
                <span>СЕТ {idx + 1}</span>
                <span
                  data-testid={`wardrobe-preset-dot-${idx + 1}`}
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-[1px] border border-[#090410] ${
                    isFilled
                      ? 'bg-[#e879f9] shadow-[0_0_6px_rgba(232,121,249,0.95)]'
                      : 'bg-[#362254]'
                  }`}
                />
              </button>
            );
          })}

          <button
            type="button"
            data-testid="wardrobe-save-mode-btn"
            aria-pressed={isSaveMode}
            onClick={handleToggleSaveMode}
            className={`relative flex min-h-[30px] items-center justify-center gap-1 px-1.5 py-1 font-pixel-body text-[10.5px] leading-none font-bold uppercase ${
              isSaveMode ? 'ps1-btn-active text-[#fef08a]' : 'ps1-module text-[#f0abfc]'
            }`}
          >
            <Ps1Screws inset="tight" />
            <span aria-hidden="true">💾</span>
            <span>СОХР</span>
          </button>
        </div>

        {/* Живая реплика-реакция котёнка на только что надетую шмотку */}
        {outfitReactionText && (
          <div
            data-testid="wardrobe-outfit-reaction"
            role="status"
            className="ps1-window animate-sheet-up pointer-events-none absolute bottom-2 left-1/2 z-30 max-w-[88%] -translate-x-1/2 px-2.5 py-1.5 text-center font-pixel-body text-[11px] leading-snug font-bold text-[#faf5ff] shadow-[0_4px_14px_rgba(0,0,0,0.7)]"
          >
            {outfitReactionText}
          </div>
        )}

        {/* Спрятанный весенний тюльпан квеста 8 Марта в правом нижнем углу 3D-подиума */}
        <March8TulipSpot tulipId="wardrobe_podium" className="right-2.5 bottom-2 z-30" sizeClass="h-10 w-10" />
      </section>

      {/* Скрытая дебаг-панель калибровки слоёв (видна ТОЛЬКО при включённом дебаг-флаге) */}
      {debugFlags.showLayerCalibration && showCalibration && (
        <div
          data-testid="layer-calibration-panel"
          className="ps1-module mx-2 mt-1.5 shrink-0 p-2"
        >
          <Ps1Screws inset="tight" />
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel-body text-[11px] font-bold text-white uppercase">
              Подгонка слоёв
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playUiBack(sfx);
                resetLayerCalibration(selectedCalLayer);
              }}
              className="ps1-btn px-2 py-0.5 font-pixel-body text-[10px] font-bold uppercase"
            >
              Сброс
            </button>
          </div>
          <div className="mt-1.5 flex gap-1 overflow-x-auto">
            {CALIBRATION_LAYERS.map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiTick(sfx);
                  setSelectedCalLayer(layer.id);
                }}
                className={`shrink-0 px-2 py-0.5 font-pixel-body text-[10.5px] font-bold uppercase ${
                  selectedCalLayer === layer.id ? 'ps1-btn-active' : 'ps1-btn'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>
          <div className="mt-1.5 grid grid-cols-1 gap-1.5">
            <label className="flex items-center gap-2 font-pixel-body text-[11px] font-bold text-[#e9ddff]">
              <span className="w-14 shrink-0">X</span>
              <input
                type="range"
                min={-15}
                max={15}
                step={0.5}
                value={activeCal.x}
                onChange={(e) =>
                  updateLayerCalibration(selectedCalLayer, {x: Number(e.target.value)})
                }
                className="h-2 flex-1 accent-[#c084fc]"
              />
              <span className="w-9 text-right tabular-nums">{activeCal.x}%</span>
            </label>
            <label className="flex items-center gap-2 font-pixel-body text-[11px] font-bold text-[#e9ddff]">
              <span className="w-14 shrink-0">Y</span>
              <input
                type="range"
                min={-15}
                max={15}
                step={0.5}
                value={activeCal.y}
                onChange={(e) =>
                  updateLayerCalibration(selectedCalLayer, {y: Number(e.target.value)})
                }
                className="h-2 flex-1 accent-[#c084fc]"
              />
              <span className="w-9 text-right tabular-nums">{activeCal.y}%</span>
            </label>
            <label className="flex items-center gap-2 font-pixel-body text-[11px] font-bold text-[#e9ddff]">
              <span className="w-14 shrink-0">Размер</span>
              <input
                type="range"
                min={0.7}
                max={1.4}
                step={0.02}
                value={activeCal.scale}
                onChange={(e) =>
                  updateLayerCalibration(selectedCalLayer, {scale: Number(e.target.value)})
                }
                className="h-2 flex-1 accent-[#e879f9]"
              />
              <span className="w-9 text-right tabular-nums">
                {Math.round(activeCal.scale * 100)}%
              </span>
            </label>
          </div>
        </div>
      )}

      {/* 2. НИЖНЯЯ ПОЛОВИНА — ПАНЕЛЬ СЛОТОВ КАРТЫ ПАМЯТИ ATOMIC PURPLE */}
      <section
        aria-label="Слоты гардероба"
        className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#150a26]"
      >
        {/* Полоса категорий в один ряд (без обрезки текста) */}
        <div
          role="tablist"
          aria-label="Категории одежды"
          className={`grid shrink-0 gap-1 bg-[#1b0e30] px-2 pt-2 pb-1.5 ${
            visibleCategoryTabs.length === 6 ? 'grid-cols-6' : 'grid-cols-5'
          }`}
        >
          {visibleCategoryTabs.map((cat) => {
            const isActive = activeCategory === cat.id && !inspectingClassified;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                data-testid={`wardrobe-cat-${cat.id}`}
                aria-selected={isActive}
                onClick={() => handleCategoryChange(cat.id)}
                className={`flex min-h-[30px] items-center justify-center px-0.5 font-pixel-body text-[10px] leading-none font-bold whitespace-nowrap uppercase ${
                  isActive ? 'ps1-btn-active text-white' : 'ps1-btn text-[#d8c4f4]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Тонкая инфо-строка над сеткой: название предмета + редкость или засекреченный мифик ??? */}
        <div
          data-testid="wardrobe-info-bar"
          className="flex min-h-[32px] shrink-0 items-center justify-between gap-2 border-y border-[#3b2060] bg-[#0e061b] px-2.5 py-1"
        >
          {inspectingClassified ? (
            <>
              <span className="font-pixel min-w-0 truncate text-[10px] leading-tight text-[#fde047]">
                ??? · ТИП: ???
              </span>
              <span className="shrink-0 font-pixel-body text-[10.5px] leading-none font-bold whitespace-nowrap text-[#fb7185]">
                ЗАСЕКРЕЧЕННЫЙ МИФИЧЕСКИЙ ОБЪЕКТ
              </span>
            </>
          ) : infoItem ? (
            <>
              <span className="font-pixel-body min-w-0 truncate text-[12px] leading-tight font-bold text-[#faf5ff]">
                {infoItem.name}
              </span>

              <div className="flex shrink-0 items-center gap-1.5">
                {activeCategory === 'ears' && hasEarringsEquipped && isInfoItemOwned && (
                  <div className="ps1-lcd inline-flex items-center gap-0.5 p-0.5">
                    {EARRING_SIDE_OPTIONS.map((opt) => {
                      const active = (state.appearance.earringSide ?? 'both') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`earring-side-${opt.id}`}
                          onClick={() => {
                            soundEngine.playUiTick(sfx);
                            setAppearance({earringSide: opt.id});
                          }}
                          className={`px-1.5 py-0.5 font-pixel-body text-[10px] leading-none font-bold uppercase ${
                            active ? 'ps1-btn-active text-white' : 'text-[#cbb8eb]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {isInfoItemOwned ? (
                  <span
                    className={`rounded-[2px] border px-1.5 py-0.5 font-pixel-body text-[10.5px] leading-none font-bold uppercase ${RARITY_BADGE_META[infoItem.rarity].className}`}
                  >
                    {RARITY_BADGE_META[infoItem.rarity].label}
                  </span>
                ) : (
                  <span className="font-pixel-body text-[11px] leading-none font-bold whitespace-nowrap text-[#f0abfc]">
                    {infoItem.rarity === 'event_newyear'
                      ? '🔒 Ивент «Новый год»'
                      : infoItem.rarity === 'event_valentine'
                        ? '🔒 Ивент «14 Февраля»'
                        : infoItem.rarity === 'event_march8'
                          ? '🔒 Ивент «8 Марта»'
                          : infoItem.rarity === 'legendary'
                            ? '🔒 Легендарный кейс'
                            : '🔒 Выпадает из кейсов'}
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="font-pixel-body text-[11.5px] font-semibold text-[#c9b5eb]">
              Выбери предмет на карте памяти
            </span>
          )}
        </div>

        {/* Скроллящаяся сетка слотов карты памяти `grid-cols-4 gap-2` */}
        <div className="soft-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2">
          <div className="grid grid-cols-4 gap-2">
            {/* Первый слот в каждой категории: компактная ячейка `[✕] СНЯТЬ` */}
            <button
              type="button"
              data-testid="wardrobe-unequip-slot-btn"
              onClick={handleUnequipCategory}
              aria-label="Снять предмет из текущей категории"
              className={`ps1-lcd relative flex aspect-square w-full flex-col items-center justify-center gap-1.5 p-1 transition-transform active:translate-y-[1px] ${
                hasEquippedInCategory
                  ? 'border-[#f472b6]/70 text-[#fda4af]'
                  : 'border-[#4a3170]/60 text-[#8b72b5] opacity-75'
              }`}
            >
              <PixelIcon name="close" className="h-4 w-4 shrink-0" />
              <span className="font-pixel-body text-[10.5px] leading-none font-bold uppercase">
                СНЯТЬ
              </span>
            </button>

            {/* Остальные слоты текущей категории */}
            {categoryItems.map((item) => {
              const isOwned = ownedSet.has(item.id);
              const isEquipped = state.equipped[item.slot] === item.id;
              const isInspected = !inspectingClassified && infoItem?.id === item.id;
              const isMythicUnlocked = item.rarity === 'mythic' && isOwned;

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`wardrobe-item-${item.id}`}
                  aria-pressed={isEquipped}
                  aria-label={
                    isOwned
                      ? `${isEquipped ? 'Снять' : 'Надеть'}: ${item.name}`
                      : `Закрыто: ${item.name}. Выпадает из кейсов`
                  }
                  onClick={() => handleSlotTap(item)}
                  className={`ps1-lcd relative flex aspect-square w-full items-center justify-center overflow-hidden p-1.5 transition-transform active:translate-y-[1px] ${
                    isOwned
                      ? RARITY_SLOT_BORDER[item.rarity]
                      : isInspected
                        ? 'border-2 border-[#a855f7]/70'
                        : 'border-2 border-[#321f4d]'
                  }`}
                >
                  {isMythicUnlocked ? (
                    <MythicItemThumbnail itemId={item.id} size="sm" />
                  ) : (item.previewMode === 'head' || item.previewMode === 'ears') &&
                    item.assetPath ? (
                    <ExtractedAccessoryThumb
                      src={item.assetPath}
                      mode={item.previewMode}
                      alt={item.name}
                      className={`h-[88%] w-[88%] object-contain ${
                        isOwned
                          ? 'drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]'
                          : 'grayscale brightness-50 opacity-75'
                      }`}
                    />
                  ) : (
                    <AssetImage
                      src={item.assetPath}
                      alt={item.name}
                      className={`${
                        item.isTorsoPreview
                          ? 'h-full w-full origin-[50%_72%] scale-[2.05] object-contain [image-rendering:pixelated]'
                          : 'h-[82%] w-[82%] object-contain [image-rendering:pixelated]'
                      } ${isOwned ? 'drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]' : 'grayscale brightness-50 opacity-75'}`}
                      fallback={
                        <span
                          className={`text-2xl leading-none ${isOwned ? '' : 'grayscale brightness-50 opacity-60'}`}
                          aria-hidden="true"
                        >
                          {item.emoji}
                        </span>
                      }
                    />
                  )}

                  {/* Замочек на закрытых вещах */}
                  {!isOwned && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-1 bottom-1 z-10 flex h-5 w-5 items-center justify-center rounded-[2px] border border-[#6b4d96]/70 bg-[#0b0516]/90 text-[#d8b4fe]"
                    >
                      <Lock className="h-3 w-3" />
                    </span>
                  )}

                  {/* На надетой вещи: 4 яркие неоново-фиолетовые угловые скобки ┌ ┐ └ ┘ + бейдж ON */}
                  {isEquipped && (
                    <>
                      <span
                        data-testid="wardrobe-equipped-reticle"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[2px] z-20"
                      >
                        <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t-[2.5px] border-l-[2.5px] border-[#e879f9] shadow-[0_0_6px_rgba(232,121,249,0.95)]" />
                        <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t-[2.5px] border-r-[2.5px] border-[#e879f9] shadow-[0_0_6px_rgba(232,121,249,0.95)]" />
                        <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b-[2.5px] border-l-[2.5px] border-[#e879f9] shadow-[0_0_6px_rgba(232,121,249,0.95)]" />
                        <span className="absolute right-0 bottom-0 h-2.5 w-2.5 border-r-[2.5px] border-b-[2.5px] border-[#e879f9] shadow-[0_0_6px_rgba(232,121,249,0.95)]" />
                      </span>

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 right-1 z-20 rounded-[2px] border border-[#f5d0fe] bg-[#7e22ce]/95 px-1 py-[1px] font-pixel text-[6.5px] leading-none text-white shadow-[0_0_6px_rgba(217,70,239,0.85)]"
                      >
                        ON
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Таинственная секция нераскрытых Мифических объектов (полная секретность: ни названия, ни слота, ни иконки) */}
          {lockedMythics.length > 0 && (
            <div
              data-testid="wardrobe-classified-mythics"
              className="mt-3 border-t border-[#fb7185]/35 pt-2.5 pb-2"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-pixel text-[8.5px] text-[#fde047] uppercase">
                  ЗАСЕКРЕЧЕННЫЕ ОБЪЕКТЫ (???)
                </span>
                <span className="font-pixel-body text-[10.5px] font-bold text-[#fb7185]">
                  МИФИК ×{lockedMythics.length}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {lockedMythics.map((_, idx) => (
                  <button
                    key={`classified-${idx}`}
                    type="button"
                    data-testid={`wardrobe-classified-slot-${idx}`}
                    aria-label="Засекреченный мифический объект"
                    onClick={() => {
                      soundEngine.playUiBack(sfx);
                      setInspectingClassified(true);
                    }}
                    className="ps1-rarity-mythic relative flex aspect-square w-full items-center justify-center overflow-hidden p-1 transition-transform active:translate-y-[1px]"
                  >
                    <MythicClassifiedPreview />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Модальное окно PS1-Фотобудки с готовым Полароидом «Муррград 99» */}
      {photoResult && (
        <div
          data-testid="wardrobe-photo-modal"
          role="dialog"
          aria-modal="true"
          aria-label="PS1 Фотобудка Муррград 99"
          onClick={() => {
            soundEngine.playUiBack(sfx);
            setPhotoResult(null);
          }}
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#090412]/90 px-4 pt-[max(16px,var(--safe-top))] pb-[max(20px,var(--safe-bottom))]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ps1-window animate-sheet-up relative flex w-full max-w-[330px] flex-col items-center p-3"
          >
            <Ps1Screws inset="normal" />
            <div className="ps1-titlebar mb-2.5 flex w-full items-center justify-between px-2.5 py-1.5">
              <span className="font-pixel text-[8.5px] text-[#fde68a] uppercase">
                📸 PS1 ФОТОБУДКА
              </span>
              <button
                type="button"
                data-testid="wardrobe-photo-close-btn"
                onClick={() => {
                  soundEngine.playUiBack(sfx);
                  setPhotoResult(null);
                }}
                aria-label="Закрыть фотобудку"
                className="ps1-btn flex h-7 w-7 items-center justify-center text-white"
              >
                <PixelIcon name="close" className="h-3 w-3" />
              </button>
            </div>

            <div className="ps1-lcd w-full overflow-hidden p-2">
              <img
                src={photoResult.dataUrl}
                alt="Полароид Муррград 99"
                data-testid="wardrobe-polaroid-preview"
                className="mx-auto max-h-[340px] w-auto rounded-[2px] object-contain shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
              />
            </div>

            {photoSaveNote && (
              <p className="mt-2 text-center font-pixel-body text-[11px] leading-snug font-bold text-[#86efac]">
                {photoSaveNote}
              </p>
            )}

            <div className="mt-3 flex w-full gap-2">
              <button
                type="button"
                data-testid="wardrobe-photo-save-btn"
                onClick={() => void handleSavePolaroidPng()}
                className="ps1-btn-primary flex min-h-[42px] flex-1 items-center justify-center gap-1.5 px-3 py-2 font-pixel-body text-[12px] font-bold text-white uppercase"
              >
                <Ps1Screws inset="tight" />
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                  <Share2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                <span>СОХРАНИТЬ PNG</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiBack(sfx);
                  setPhotoResult(null);
                }}
                className="ps1-btn flex min-h-[42px] items-center justify-center px-3 py-2 font-pixel-body text-[11.5px] font-bold text-[#e9d5ff] uppercase"
              >
                ЗАКРЫТЬ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
