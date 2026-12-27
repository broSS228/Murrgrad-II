import React from 'react';
import {ASSETS} from '../config/assets';
import {useGameStore} from '../store/useGameStore';
import {AssetImage} from './AssetImage';
import {Ps1Screws} from './ui/Ps1Hardware';

/**
 * Отображает выбитый из «Уют-кейса» декор в безопасной зоне комнаты
 * (строго ниже компактного TopHud, в едином квадратном PS1 Atomic Purple стиле).
 */
export const RoomDecorOverlay: React.FC = () => {
  const {state} = useGameStore();
  const owned = new Set(state.ownedItems);

  if (
    !owned.has('decor_tupa_mi_sticker') &&
    !owned.has('decor_plush_bear') &&
    !owned.has('decor_neon_heart') &&
    !owned.has('decor_vinyl_poster') &&
    !owned.has('decor_star_garland') &&
    !owned.has('decor_garnet_lamp')
  ) {
    return null;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Звёздная гирлянда строго ниже компактной шапки */}
      {owned.has('decor_star_garland') && (
        <div className="absolute inset-x-5 top-[146px] flex justify-around text-sm opacity-95">
          <span className="animate-twinkle text-amber-300 drop-shadow-[0_1px_2px_#1E1626]">✦</span>
          <span className="animate-twinkle text-pink-300 drop-shadow-[0_1px_2px_#1E1626]">★</span>
          <span className="animate-twinkle text-purple-300 drop-shadow-[0_1px_2px_#1E1626]">✦</span>
          <span className="animate-twinkle text-amber-300 drop-shadow-[0_1px_2px_#1E1626]">★</span>
          <span className="animate-twinkle text-pink-300 drop-shadow-[0_1px_2px_#1E1626]">✦</span>
        </div>
      )}

      {/* Неоновое сердечко в квадратном PS1-модуле */}
      {owned.has('decor_neon_heart') && (
        <div
          data-testid="room-decor-heart"
          className="ps1-module absolute top-[184px] right-2.5 flex h-11 w-11 items-center justify-center"
        >
          <Ps1Screws inset="tight" />
          <AssetImage
            src={ASSETS.items.decor_neon_heart}
            alt="Неоновое сердечко"
            className="h-8 w-8 object-contain"
            fallback={<span className="text-lg">💗</span>}
          />
        </div>
      )}

      {/* Стикер «тупа мi» в строгом прямоугольном PS1-модуле без скруглений */}
      {owned.has('decor_tupa_mi_sticker') && (
        <div
          data-testid="room-decor-sticker"
          className="ps1-module absolute top-[204px] left-2.5 px-2.5 py-1.5 font-pixel-body text-[11px] leading-none font-bold text-[#f5eeff]"
        >
          <Ps1Screws inset="tight" />
          <AssetImage
            src={ASSETS.items.decor_tupa_mi_sticker}
            alt="Стикер тупа мi"
            className="h-7 w-14 object-contain"
            fallback={<span className="whitespace-nowrap">тупа мi 💜</span>}
          />
        </div>
      )}

      {/* Постер виниловой пластинки в квадратном PS1-модуле */}
      {owned.has('decor_vinyl_poster') && (
        <div
          data-testid="room-decor-vinyl"
          className="ps1-module absolute top-[240px] right-2.5 flex h-11 w-11 items-center justify-center p-1"
        >
          <Ps1Screws inset="tight" />
          <AssetImage
            src={ASSETS.items.decor_vinyl_poster}
            alt="Постер винила"
            className="h-full w-full object-contain"
            fallback={<span className="text-lg">💿</span>}
          />
        </div>
      )}

      {/* Плюшевый мишка */}
      {owned.has('decor_plush_bear') && (
        <div className="absolute bottom-[160px] left-3 drop-shadow-[0_3px_4px_rgba(30,22,38,0.45)]">
          <AssetImage
            src={ASSETS.items.decor_plush_bear}
            alt="Плюшевый мишка"
            className="h-12 w-12 object-contain"
            fallback={<span className="text-3xl">🧸</span>}
          />
        </div>
      )}

      {/* Гранатовый ночник в квадратном PS1-модуле */}
      {owned.has('decor_garnet_lamp') && (
        <div
          data-testid="room-decor-lamp"
          className="ps1-module absolute right-2.5 bottom-[204px] flex h-11 w-11 items-center justify-center"
        >
          <Ps1Screws inset="tight" />
          <AssetImage
            src={ASSETS.items.decor_garnet_lamp}
            alt="Гранатовый ночник"
            className="h-8 w-8 object-contain"
            fallback={<span className="text-xl">🔮</span>}
          />
        </div>
      )}
    </div>
  );
};
