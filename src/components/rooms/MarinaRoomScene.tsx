import React from 'react';
import {
  DEFAULT_ROOM_IMAGES,
  MARCH8_ROOM_IMAGES,
  NEW_YEAR_ROOM_IMAGES,
  VALENTINE_ROOM_IMAGES,
  resolveRoomBackdropSrc,
} from '../../config/assets';
import type {ResolvedTheme} from '../../game/gameLogic';
import {useGameStore} from '../../store/useGameStore';
import {March8TulipSpot} from '../March8TulipSpot';

interface MarinaRoomSceneProps {
  theme: ResolvedTheme;
  isSleeping: boolean;
  dogBarking: boolean;
  onTapDoggy: () => void;
}

export const MarinaRoomScene: React.FC<MarinaRoomSceneProps> = ({
  theme,
  isSleeping,
  dogBarking,
  onTapDoggy,
}) => {
  const {assetsReady, debugFlags, activeEventTheme} = useGameStore();
  const isNight = theme === 'night';

  const fallbackSrc =
    activeEventTheme === 'newyear'
      ? NEW_YEAR_ROOM_IMAGES.marina
      : activeEventTheme === 'valentine'
        ? VALENTINE_ROOM_IMAGES.marina
        : activeEventTheme === 'march8'
          ? MARCH8_ROOM_IMAGES.marina
          : DEFAULT_ROOM_IMAGES.marina;
  const resolved = assetsReady
    ? resolveRoomBackdropSrc('marina', isNight, activeEventTheme)
    : {src: fallbackSrc, isNativeNightAsset: false};

  const roomSrc = resolved.src || fallbackSrc;
  const applyNightFilter = (isNight || isSleeping) && !resolved.isNativeNightAsset;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Полноэкранный пиксельный PS1-фон комнаты Марины (room-marina-ps1.png на z-0 без blur) */}
      <img
        src={roomSrc}
        alt="Комната Марины"
        draggable={false}
        style={{imageRendering: 'pixelated'}}
        className={`ps1-pixel-target absolute inset-0 z-0 h-full w-full object-cover object-bottom [image-rendering:pixelated] transition-[filter] duration-700 select-none ${
          applyNightFilter ? 'brightness-[0.80] contrast-[1.05]' : ''
        }`}
      />

      {/* Лёгкий уютный ночной сине-фиолетовый фильтр + мягкое свечение ламп */}
      {applyNightFilter && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
          <div
            className={`absolute inset-0 transition-opacity duration-500 ${
              isNight ? 'bg-[#0d0818]/32' : 'bg-[#120a24]/20'
            }`}
          />
          <div className="animate-twinkle absolute top-[40%] left-[20%] h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(254,240,138,0.34)_0%,rgba(244,114,182,0.1)_48%,transparent_72%)]" />
          <div className="animate-twinkle absolute top-[48%] right-[4%] h-40 w-40 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(253,224,71,0.28)_0%,rgba(192,132,252,0.12)_50%,transparent_74%)]" />
          <div className="absolute inset-x-0 top-[20%] h-24 bg-[radial-gradient(ellipse_at_center,rgba(244,114,182,0.18)_0%,transparent_72%)]" />
        </div>
      )}

      {/*
        Невидимая кликабельная зона поверх спящей собачки на пледе во всех сезонных фонах
        (default, newyear, valentine, march8).
      */}
      <button
        type="button"
        data-testid="doggy-hotspot"
        onClick={onTapDoggy}
        aria-label="Погладить спящую собачку на пледе"
        className={`group absolute right-[17%] bottom-[36%] z-[24] flex h-[10.5%] w-[21%] cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#1E1626] ${
          debugFlags.highlightDoggyHitbox
            ? 'z-[35] border-2 border-dashed border-fuchsia-400 bg-fuchsia-500/25 shadow-[0_0_12px_rgba(232,121,249,0.75)]'
            : ''
        }`}
      >
        {debugFlags.highlightDoggyHitbox && (
          <span
            data-testid="doggy-hitbox-debug-label"
            aria-hidden="true"
            className="pointer-events-none rounded bg-black/80 px-1 py-0.5 font-mono text-[8px] font-bold text-fuchsia-300"
          >
            DOG 21×10.5%
          </span>
        )}
        {dogBarking && (
          <span
            data-testid="doggy-snore-bubble"
            className="ps1-window animate-sheet-up pointer-events-none absolute -top-10 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap px-2.5 py-1 font-pixel text-[9px] text-[#fdf2f8] shadow-[0_3px_10px_rgba(0,0,0,0.55)]"
          >
            <span aria-hidden="true" className="text-[#f472b6]">
              ♥
            </span>
            <span>хррр 💤</span>
          </span>
        )}
        {!dogBarking && (
          <span
            aria-hidden="true"
            className="animate-zzz pointer-events-none absolute -top-2 right-1 font-display text-xs font-black text-white drop-shadow-[0_1px_2px_rgba(30,22,38,0.85)]"
          >
            z
          </span>
        )}
      </button>

      {/* Спрятанные весенние тюльпаны квеста 8 Марта (на комоде у вазы и у стула — не перекрывают котёнка и собачку!) */}
      <March8TulipSpot tulipId="marina_dresser" className="top-[49%] left-[5%] z-[22]" sizeClass="h-10 w-10" />
      <March8TulipSpot tulipId="marina_chair" className="top-[62%] left-[24%] z-[22]" sizeClass="h-9 w-9" />
    </div>
  );
};
