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

interface CatboyRoomSceneProps {
  theme: ResolvedTheme;
  isSleeping: boolean;
  isMusicPlaying: boolean;
}

export const CatboyRoomScene: React.FC<CatboyRoomSceneProps> = ({
  theme,
  isSleeping,
  isMusicPlaying,
}) => {
  const {assetsReady, activeEventTheme} = useGameStore();
  const isNight = theme === 'night';

  const fallbackSrc =
    activeEventTheme === 'newyear'
      ? NEW_YEAR_ROOM_IMAGES.catboy
      : activeEventTheme === 'valentine'
        ? VALENTINE_ROOM_IMAGES.catboy
        : activeEventTheme === 'march8'
          ? MARCH8_ROOM_IMAGES.catboy
          : DEFAULT_ROOM_IMAGES.catboy;
  const resolved = assetsReady
    ? resolveRoomBackdropSrc('catboy', isNight, activeEventTheme)
    : {src: fallbackSrc, isNativeNightAsset: false};

  const roomSrc = resolved.src || fallbackSrc;
  const applyNightFilter = (isNight || isSleeping) && !resolved.isNativeNightAsset;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Полноэкранный пиксельный PS1-фон комнаты Кошкомальчика (room-boy-ps1.png на z-0 без blur) */}
      <img
        src={roomSrc}
        alt="Комната Кошкомальчика"
        draggable={false}
        style={{imageRendering: 'pixelated'}}
        className={`ps1-pixel-target absolute inset-0 z-0 h-full w-full object-cover object-bottom [image-rendering:pixelated] transition-[filter] duration-700 select-none ${
          applyNightFilter ? 'brightness-[0.78] contrast-[1.06]' : ''
        }`}
      />

      {/* Лёгкий уютный ночной фильтр + розово-фиолетовое свечение LED-ленты и RGB-клавиатуры */}
      {applyNightFilter && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
          <div
            className={`absolute inset-0 transition-opacity duration-500 ${
              isNight ? 'bg-[#0d0818]/34' : 'bg-[#120a24]/22'
            }`}
          />
          <div className="animate-twinkle absolute inset-x-0 top-[14%] h-28 bg-[radial-gradient(ellipse_at_top,rgba(244,114,182,0.36)_0%,rgba(192,132,252,0.16)_48%,transparent_76%)]" />
          <div className="absolute top-[52%] left-[52%] h-36 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(192,132,252,0.34)_0%,rgba(232,121,249,0.14)_52%,transparent_74%)]" />
        </div>
      )}

      {/* Живая пульсация баса у сабвуфера, когда играет музыка в плеере */}
      {isMusicPlaying && (
        <div
          aria-hidden="true"
          className="animate-sub-pulse pointer-events-none absolute top-[54%] right-[12%] z-10 h-28 w-28 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(232,121,249,0.44)_0%,rgba(168,85,247,0.16)_48%,transparent_72%)]"
        />
      )}

      {/* Спрятанные весенние тюльпаны квеста 8 Марта (у окна и у края кровати) */}
      <March8TulipSpot tulipId="boy_window" className="top-[30%] left-[37%] z-[22]" sizeClass="h-9 w-9" />
      <March8TulipSpot tulipId="boy_bed" className="right-[7%] bottom-[34%] z-[22]" sizeClass="h-10 w-10" />
    </div>
  );
};
