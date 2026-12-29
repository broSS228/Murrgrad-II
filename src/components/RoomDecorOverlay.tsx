import React, {useEffect, useRef, useState} from 'react';
import {PS2_STATIC_ASSETS} from '../config/assets';
import type {LedStripColorId} from '../game/gameLogic';
import {useGameStore} from '../store/useGameStore';
import {soundEngine} from '../utils/soundEngine';

const LED_STRIP_STYLES: Record<
  LedStripColorId,
  {core: string; glow: string; ambient: string; label: string}
> = {
  purple: {
    core: '#d8b4fe',
    glow: '0 0 10px rgba(192,132,252,0.95), 0 3px 18px rgba(168,85,247,0.72)',
    ambient: 'linear-gradient(180deg, rgba(192,132,252,0.28) 0%, rgba(192,132,252,0) 100%)',
    label: 'фиолетовый',
  },
  pink: {
    core: '#fbcfe8',
    glow: '0 0 10px rgba(244,114,182,0.95), 0 3px 18px rgba(236,72,153,0.72)',
    ambient: 'linear-gradient(180deg, rgba(244,114,182,0.26) 0%, rgba(244,114,182,0) 100%)',
    label: 'розовый',
  },
  cyan: {
    core: '#a5f3fc',
    glow: '0 0 10px rgba(34,211,238,0.95), 0 3px 18px rgba(6,182,212,0.72)',
    ambient: 'linear-gradient(180deg, rgba(34,211,238,0.24) 0%, rgba(34,211,238,0) 100%)',
    label: 'бирюзовый',
  },
  amber: {
    core: '#fde68a',
    glow: '0 0 10px rgba(251,191,36,0.95), 0 3px 18px rgba(245,158,11,0.72)',
    ambient: 'linear-gradient(180deg, rgba(251,191,36,0.24) 0%, rgba(251,191,36,0) 100%)',
    label: 'тёплый янтарный',
  },
};

const SPRITE_SHADOW = 'drop-shadow-[0_3px_4px_rgba(12,6,24,0.62)]';

/**
 * Интерактивный декор комнат «Муррграда»:
 * - Потолочная неоновая LED-лента (только в обычной теме, с переключением цвета)
 * - Компактный интерьерный полароид «тупа мі 💜» под естественным 3D-углом на стене (никогда не пересекается с баблом речи)
 * - Плюшевый мишка с пасхалкой и редким шёпотом (строго в комнате Кошкомальчика)
 */
export const RoomDecorOverlay: React.FC = () => {
  const {
    state,
    activeEventTheme,
    teddyBubbleText,
    tapTeddyBear,
    cycleLedStripColor,
    setIsPolaroidOpen,
  } = useGameStore();

  const [teddyJumping, setTeddyJumping] = useState(false);
  const teddyTimerRef = useRef<number | null>(null);
  const teddyRafRef = useRef<number | null>(null);
  const teddyTappedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (teddyTimerRef.current !== null) {
        window.clearTimeout(teddyTimerRef.current);
        teddyTimerRef.current = null;
      }
      if (teddyRafRef.current !== null) {
        window.cancelAnimationFrame(teddyRafRef.current);
        teddyRafRef.current = null;
      }
    };
  }, []);

  const activeRoom = state.preferences.activeRoom;
  const soundOn = state.preferences.soundEnabled;
  const ledColor: LedStripColorId = state.preferences.ledStripColor ?? 'purple';
  const ledStyle = LED_STRIP_STYLES[ledColor] ?? LED_STRIP_STYLES.purple;
  const isCatboyRoom = activeRoom === 'catboy';
  const teddyUnlocked = Boolean(state.teddyEasterEggFound);
  if (!teddyUnlocked) {
    teddyTappedRef.current = false;
  }

  const handleTeddyTap = () => {
    if (teddyUnlocked || teddyTappedRef.current) return;
    teddyTappedRef.current = true;
    setTeddyJumping(false);
    if (teddyRafRef.current !== null) {
      window.cancelAnimationFrame(teddyRafRef.current);
    }
    teddyRafRef.current = window.requestAnimationFrame(() => {
      teddyRafRef.current = null;
      setTeddyJumping(true);
    });
    if (teddyTimerRef.current !== null) {
      window.clearTimeout(teddyTimerRef.current);
    }
    teddyTimerRef.current = window.setTimeout(() => {
      setTeddyJumping(false);
      teddyTimerRef.current = null;
    }, 520);
    tapTeddyBear();
  };

  return (
    <div
      data-testid="room-decor-overlay"
      className="pointer-events-none absolute inset-0 z-[22] overflow-hidden select-none"
    >
      {/* Ровная неоновая LED-лента по потолочному шву (только в обычной теме; в праздники уступает гирляндам) */}
      {activeEventTheme === 'default' && (
        <button
          type="button"
          data-testid="room-led-strip"
          data-led-color={ledColor}
          onClick={cycleLedStripColor}
          aria-label={`Неоновая LED-лента (${ledStyle.label}) — нажми, чтобы сменить цвет`}
          className="pointer-events-auto absolute inset-x-3 top-[calc(var(--safe-top)+112px)] flex h-7 flex-col justify-center bg-transparent focus:outline-none active:opacity-85"
        >
          <span
            aria-hidden="true"
            className="block h-[3px] w-full rounded-full transition-all duration-300"
            style={{
              backgroundColor: ledStyle.core,
              boxShadow: ledStyle.glow,
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none block h-5 w-full transition-all duration-300"
            style={{background: ledStyle.ambient}}
          />
        </button>
      )}

      {/*
        Компактный интерьерный полароид «тупа мі 💜»:
        - Приглушённое комнатное освещение (brightness 0.76, мягкая тень без яркого белого пятна)
        - Вклеен под естественным 3D-углом на правую стену, строго ВЫШЕ облачка речи котика
      */}
      <button
        type="button"
        data-testid="room-decor-polaroid"
        onClick={() => {
          soundEngine.playUiConfirm(soundOn);
          setIsPolaroidOpen(true);
        }}
        aria-label="Открыть 3D-полароид «тупа мі»"
        className={`pointer-events-auto absolute flex flex-col items-center rounded-[1.5px] bg-[#ebe4d7] p-[2px] pb-[4px] shadow-[0_3px_7px_rgba(10,5,20,0.48)] ring-1 ring-black/20 transition-transform duration-150 hover:scale-105 active:scale-95 ${
          isCatboyRoom
            ? 'top-[24.5%] right-[2.5%] w-[35px]'
            : 'top-[22.2%] right-[2.5%] w-[35px]'
        }`}
        style={{
          transform: isCatboyRoom
            ? 'perspective(500px) rotateY(-24deg) rotate(-3deg)'
            : 'perspective(500px) rotateY(-28deg) rotate(3deg)',
          filter: 'brightness(0.76) contrast(0.95) sepia(0.08)',
        }}
      >
        {/* Маленький кусочек матового скотча сверху */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[4px] left-1/2 h-[6px] w-[15px] -translate-x-1/2 rotate-[2deg] bg-[#e9dec6]/65 shadow-[0_1px_1px_rgba(0,0,0,0.2)]"
        />
        <img
          src={PS2_STATIC_ASSETS.polaroid1}
          alt="Полароид тупа мі"
          draggable={false}
          decoding="async"
          className="aspect-[3/4] w-full object-cover"
        />
        <span className="font-handwriting mt-[1.5px] block w-full text-center text-[7.5px] leading-none font-bold text-[#2b1d3d]">
          тупа мі 💜
        </span>
      </button>

      {/*
        Плюшевый мишка — ТОЛЬКО в комнате Кошкомальчика, глубже на кровати к изголовью/стене.
        До нахождения пасхалки кликабелен; после открытия навсегда становится pointer-events-none,
        а над ним продолжают появляться редкие 1%-е шёпоты при тапах по котику.
      */}
      {isCatboyRoom && (
        <div
          data-testid="room-decor-teddy-anchor"
          className="pointer-events-none absolute right-[13.5%] bottom-[44.5%] z-[24] h-[42px] w-[42px]"
        >
          {/* Реплика/шёпот самого мишки прямо над ним */}
          {teddyBubbleText && (
            <div
              data-testid="teddy-speech-bubble"
              role="status"
              aria-live="polite"
              className="ps1-window animate-sheet-up pointer-events-none absolute right-0 bottom-[calc(100%+6px)] z-30 w-max max-w-[190px] px-2.5 py-1.5 text-left shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
            >
              <p className="font-pixel-body text-[10.5px] leading-snug font-bold text-[#fef3c7] drop-shadow-[0_1px_0_#090410]">
                {teddyBubbleText}
              </p>
              <span
                aria-hidden="true"
                className="absolute right-4 -bottom-[5px] h-2 w-2 rotate-45 border-r border-b border-[#c084fc]/60 bg-[#1e1035]"
              />
            </div>
          )}

          {/* Мягкая контактная тень под мишкой на пледе */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[1px] left-1/2 h-[6px] w-[72%] -translate-x-1/2 rounded-full bg-black/45 blur-[2px]"
          />

          {!teddyUnlocked ? (
            <button
              type="button"
              data-testid="room-decor-teddy"
              data-jumping={teddyJumping ? 'true' : 'false'}
              data-easter-egg-found="false"
              onClick={handleTeddyTap}
              aria-label="Потискать плюшевого мишку"
              className="pointer-events-auto relative z-10 flex h-full w-full cursor-pointer items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95"
            >
              <img
                src={PS2_STATIC_ASSETS.decorTeddyBear}
                alt="Плюшевый мишка"
                draggable={false}
                decoding="async"
                style={{imageRendering: 'pixelated'}}
                className={`h-full w-full object-contain ${SPRITE_SHADOW} ${
                  teddyJumping ? 'animate-teddy-jump' : ''
                }`}
              />
            </button>
          ) : (
            <div
              data-testid="room-decor-teddy"
              data-jumping={teddyJumping ? 'true' : 'false'}
              data-easter-egg-found="true"
              className="pointer-events-none relative z-10 flex h-full w-full items-center justify-center"
            >
              <img
                src={PS2_STATIC_ASSETS.decorTeddyBear}
                alt="Плюшевый мишка"
                draggable={false}
                decoding="async"
                style={{imageRendering: 'pixelated'}}
                className={`h-full w-full object-contain ${SPRITE_SHADOW} ${
                  teddyJumping ? 'animate-teddy-jump' : ''
                }`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
