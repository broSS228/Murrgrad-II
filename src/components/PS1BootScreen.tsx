import React, {useEffect, useRef, useState} from 'react';
import {PS2_STATIC_ASSETS, type RoomAssetKey} from '../config/assets';
import {
  BOOT_TURNTABLE_ASSET_KEYS,
  BOOT_TURNTABLE_FRAMES,
  BOOT_TURNTABLE_INTERVAL_MS,
  getNextTurntableFrameIndex,
} from '../game/bootTurntable';
import type {EquippedItems} from '../game/gameLogic';
import type {EventThemeId} from '../game/newYearEvent';
import {
  preloadCriticalAssets,
  preloadPriorityImage,
  type BootPreloadProgress,
} from '../utils/assetPreloader';
import {soundEngine} from '../utils/soundEngine';
import {Ps1Screws} from './ui/Ps1Hardware';

interface PS1BootScreenProps {
  activeRoom: RoomAssetKey;
  activeEventTheme: EventThemeId;
  isNight: boolean;
  furPresetId: string;
  equipped: EquippedItems;
  soundEnabled: boolean;
  onEnterGame: () => void;
}

const TOTAL_SEGMENTS = 16;
const BOOT_FAILSAFE_TIMEOUT_MS = 6_000;
const APP_VERSION_LABEL = 'v1.0.1 · Для Мариночки 💜';

export const PS1BootScreen: React.FC<PS1BootScreenProps> = ({
  activeRoom,
  activeEventTheme,
  isNight,
  furPresetId,
  equipped,
  soundEnabled,
  onEnterGame,
}) => {
  const [progress, setProgress] = useState<BootPreloadProgress>({
    loaded: 0,
    total: 1,
    percent: 0,
    stageText: 'CHECKING MEMORY CARD...',
    logs: ['CHECKING MEMORY CARD...'],
  });
  const [isReady, setIsReady] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [turntableReady, setTurntableReady] = useState<boolean>(false);
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const startedRef = useRef<boolean>(false);
  const enterTimerRef = useRef<number | null>(null);

  const turntableAssetUrls = BOOT_TURNTABLE_ASSET_KEYS.map((key) => PS2_STATIC_ASSETS[key]);

  useEffect(() => {
    let active = true;

    // Приоритетная подгрузка всех 5 ракурсов 360°-вертушки котёнка в память (с подстраховкой)
    const turntableFallbackTimer = window.setTimeout(() => {
      if (active) setTurntableReady(true);
    }, 1500);
    void Promise.all(turntableAssetUrls.map((src) => preloadPriorityImage(src))).then(() => {
      window.clearTimeout(turntableFallbackTimer);
      if (active) setTurntableReady(true);
    });

    // Страховочный таймер (6 сек), чтобы загрузочный экран никогда не завис навсегда
    const failsafeTimer = window.setTimeout(() => {
      if (!active) return;
      setProgress((prev) => ({
        ...prev,
        percent: 100,
        stageText: 'SYSTEM READY · PRESS START',
      }));
      setIsReady(true);
    }, BOOT_FAILSAFE_TIMEOUT_MS);

    void preloadCriticalAssets(
      {
        activeRoom,
        activeEventTheme,
        isNight,
        furPresetId,
        equipped,
      },
      (p) => {
        if (!active) return;
        setProgress(p);
      },
    ).then(() => {
      if (!active) return;
      window.clearTimeout(failsafeTimer);
      setProgress((prev) => ({
        ...prev,
        percent: 100,
        stageText: 'SYSTEM READY · PRESS START',
      }));
      setIsReady(true);
    });

    return () => {
      active = false;
      window.clearTimeout(turntableFallbackTimer);
      window.clearTimeout(failsafeTimer);
    };
    // Only run once on initial boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Плавная 8-кадровая 360°-вертушка котёнка (~240 мс на кадр, полный круг ~1.92 сек)
  // Запускается только после предзагрузки ракурсов в память, чтобы исключить мигание на холодном кэше
  useEffect(() => {
    if (!turntableReady) return;
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => getNextTurntableFrameIndex(prev));
    }, BOOT_TURNTABLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [turntableReady]);

  useEffect(() => {
    return () => {
      if (enterTimerRef.current !== null) {
        window.clearTimeout(enterTimerRef.current);
        enterTimerRef.current = null;
      }
    };
  }, []);

  const handleStart = () => {
    if (!isReady || startedRef.current) return;
    startedRef.current = true;
    soundEngine.unlockAudio();
    soundEngine.playPs1BootChime(soundEnabled);
    setIsFadingOut(true);
    enterTimerRef.current = window.setTimeout(() => {
      enterTimerRef.current = null;
      onEnterGame();
    }, 320);
  };

  const filledSegments = Math.round((progress.percent / 100) * TOTAL_SEGMENTS);

  return (
    <div
      data-testid="ps1-boot-screen"
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#0b0416] px-4 py-5 transition-opacity duration-300 ${
        isFadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Загрузка системы Муррград"
    >
      {/* Subtle CRT scanlines on boot screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(0,0,0,0.65) 2px, rgba(0,0,0,0.65) 4px)',
        }}
      />

      <div className="ps1-window relative flex w-full max-w-[356px] flex-col items-center p-4 text-center shadow-[0_0_48px_rgba(168,85,247,0.35)]">
        <Ps1Screws inset="normal" />

        {/* PS1 BIOS Header Strip */}
        <div className="ps1-titlebar mb-3 flex w-full items-center justify-between px-2.5 py-1.5">
          <span className="font-pixel text-[8px] text-[#e9d5ff]">BIOS v1.99</span>
          <span className="font-pixel text-[8px] text-[#f0abfc]">NTSC-RU</span>
        </div>

        {/* 3D Spinning PS1 Kitten Showcase on Neon-Purple Pixel Podium */}
        <div
          data-testid="boot-kitten-3d-stage"
          className="ps1-lcd relative mb-3 flex h-[156px] w-full items-center justify-center overflow-hidden border-[#c084fc]/70 bg-[radial-gradient(ellipse_at_50%_42%,rgba(168,85,247,0.28)_0%,rgba(24,9,46,0.92)_64%,#0c0518_100%)]"
          style={{perspective: '700px'}}
        >
          {/* Retro pixel grid floor backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(192,132,252,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(192,132,252,0.35) 1px, transparent 1px)',
              backgroundSize: '16px 16px',
            }}
          />

          {/* Floating pixel sparkles */}
          <span
            aria-hidden="true"
            className="boot-sparkle pointer-events-none absolute top-4 left-7 h-1.5 w-1.5 bg-[#fde047] shadow-[0_0_8px_#fde047]"
          />
          <span
            aria-hidden="true"
            className="boot-sparkle pointer-events-none absolute top-7 right-9 h-1.5 w-1.5 bg-[#f0abfc] shadow-[0_0_8px_#f0abfc]"
            style={{animationDelay: '0.55s'}}
          />
          <span
            aria-hidden="true"
            className="boot-sparkle pointer-events-none absolute bottom-10 left-11 h-1 w-1 bg-[#38bdf8] shadow-[0_0_6px_#38bdf8]"
            style={{animationDelay: '1.1s'}}
          />
          <span
            aria-hidden="true"
            className="boot-sparkle pointer-events-none absolute right-12 bottom-12 h-1.5 w-1.5 bg-[#e879f9] shadow-[0_0_8px_#e879f9]"
            style={{animationDelay: '1.65s'}}
          />

          {/* Glowing Neon-Purple Pixel Podium Ring */}
          <div
            aria-hidden="true"
            className="boot-podium-ring pointer-events-none absolute inset-x-0 bottom-3 mx-auto h-8 w-[128px] rounded-full border-2 border-[#e879f9]/85 bg-[radial-gradient(ellipse_at_center,rgba(232,121,249,0.52)_0%,rgba(147,51,234,0.28)_55%,transparent_80%)] shadow-[0_0_22px_rgba(232,121,249,0.65),inset_0_0_12px_rgba(240,171,252,0.5)]"
            style={{transform: 'rotateX(66deg)'}}
          />

          {/* Soft 3D Contact Shadow & Floor Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-1/2 h-3.5 w-[72px] -translate-x-1/2 rounded-full bg-[#090312]/80 blur-[3px]"
          />

          {/* 8-ракурсная 360°-вертушка котёнка: все кадры в памяти, без CSS rotateY и без затемнения */}
          <div
            data-testid="boot-kitten-spinner"
            data-turntable-frame={BOOT_TURNTABLE_FRAMES[frameIndex].index}
            data-turntable-angle={BOOT_TURNTABLE_FRAMES[frameIndex].angleDeg}
            className={`boot-kitten-hover relative z-10 -mt-2 h-[126px] w-[126px] transition-opacity duration-200 ${
              turntableReady ? 'opacity-100' : 'opacity-95'
            }`}
          >
            {BOOT_TURNTABLE_FRAMES.map((frame) => {
              const isCurrent = frame.index === frameIndex;
              return (
                <div
                  key={frame.angleDeg}
                  aria-hidden={!isCurrent}
                  className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
                    isCurrent ? 'visible opacity-100' : 'invisible opacity-0'
                  }`}
                >
                  <img
                    src={PS2_STATIC_ASSETS[frame.assetKey]}
                    alt={isCurrent ? '3D-модель котёнка Муррграда' : ''}
                    draggable={false}
                    loading="eager"
                    decoding="sync"
                    style={{
                      imageRendering: 'pixelated',
                      transform: frame.mirrorX ? 'scaleX(-1)' : undefined,
                    }}
                    className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(168,85,247,0.45)] select-none"
                  />
                </div>
              );
            })}
          </div>

          {/* Corner HUD badge inside preview */}
          <span className="pointer-events-none absolute right-2 bottom-1.5 font-pixel text-[6.5px] text-[#c084fc]/85">
            3D MODEL · 360°
          </span>
        </div>

        {/* Title */}
        <h1 className="font-pixel text-[15px] tracking-wider text-white drop-shadow-[0_2px_0_#3b0764]">
          МУРРГРАД
        </h1>
        <div
          data-testid="boot-subtitle"
          className="mt-1.5 whitespace-nowrap font-pixel-body text-[12px] font-bold tracking-wide text-[#e879f9] drop-shadow-[0_0_8px_rgba(232,121,249,0.4)]"
        >
          Ваш персональный котёнок
        </div>

        {/* Segmented PS1 Progress Bar */}
        <div className="mt-4 w-full">
          <div className="mb-1.5 flex items-center justify-between font-pixel-body text-[11px] font-bold text-[#e9d5ff]">
            <span className="truncate">{progress.stageText}</span>
            <span
              data-testid="boot-progress-percent"
              className="ml-2 shrink-0 font-pixel text-[10px] text-[#fde047] tabular-nums"
            >
              {progress.percent}%
            </span>
          </div>

          <div
            data-testid="boot-progress-bar"
            className="ps1-lcd grid grid-cols-16 gap-0.5 p-1"
            style={{gridTemplateColumns: `repeat(${TOTAL_SEGMENTS}, minmax(0, 1fr))`}}
          >
            {Array.from({length: TOTAL_SEGMENTS}).map((_, i) => (
              <div
                key={i}
                className={`h-3.5 transition-colors duration-100 ${
                  i < filledSegments
                    ? 'bg-gradient-to-b from-[#f0abfc] to-[#9333ea] shadow-[0_0_6px_rgba(232,121,249,0.75)]'
                    : 'bg-[#1f1036]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Live JetBrains Mono BIOS Log Console */}
        <div className="ps1-lcd mt-3 w-full p-2 text-left font-pixel-body text-[10px] leading-relaxed text-[#a5f3fc]">
          {progress.logs.map((line, i) => (
            <div key={`${i}-${line}`} className="truncate">
              <span className="mr-1 text-[#c084fc]">&gt;</span>
              {line}
            </div>
          ))}
        </div>

        {/* Blinking Start Button once 100% loaded */}
        <div className="mt-3.5 w-full">
          {isReady ? (
            <button
              type="button"
              data-testid="ps1-boot-start-btn"
              onClick={handleStart}
              className="ps1-btn-primary animate-pulse flex min-h-[46px] w-full items-center justify-center gap-2 px-4 font-pixel text-[11px] text-white uppercase shadow-[0_0_24px_rgba(232,121,249,0.55)]"
            >
              <Ps1Screws inset="tight" />
              <span>▶ НАЖАТЬ СТАРТ</span>
            </button>
          ) : (
            <div className="ps1-lcd flex min-h-[46px] w-full items-center justify-center font-pixel-body text-[11px] font-bold text-[#c4b5fd]">
              ЗАГРУЗКА КАРТЫ ПАМЯТИ И СПРАЙТОВ...
            </div>
          )}
        </div>

        {/* Читаемая подпись версии сборки */}
        <div
          data-testid="boot-version-label"
          className="mt-3 inline-flex items-center gap-1.5 rounded-[2px] border border-[#c084fc]/35 bg-[#120722]/90 px-2.5 py-1 font-pixel-body text-[11px] font-bold tracking-wide text-[#e9d5ff]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#34d399] shadow-[0_0_6px_#34d399]" />
          <span>{APP_VERSION_LABEL}</span>
        </div>
      </div>
    </div>
  );
};
