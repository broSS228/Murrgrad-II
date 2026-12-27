import React from 'react';

/**
 * 4 металлических микро-винтика (3×3px) по углам корпусов и кнопок PS1 Atomic Purple.
 */
export const Ps1Screws: React.FC<{inset?: 'tight' | 'normal'}> = ({inset = 'tight'}) => {
  const pos = inset === 'tight' ? '2px' : '4px';
  const dotClass = 'ps1-screw pointer-events-none absolute h-[3px] w-[3px]';
  return (
    <>
      <span aria-hidden="true" style={{top: pos, left: pos}} className={dotClass} />
      <span aria-hidden="true" style={{top: pos, right: pos}} className={dotClass} />
      <span aria-hidden="true" style={{bottom: pos, left: pos}} className={dotClass} />
      <span aria-hidden="true" style={{bottom: pos, right: pos}} className={dotClass} />
    </>
  );
};

/**
 * Физический ретро-тумблер ON / OFF для настроек в стиле аппаратного переключателя PS1.
 */
interface Ps1ToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
  testId?: string;
}

export const Ps1ToggleSwitch: React.FC<Ps1ToggleSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  testId,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    data-testid={testId}
    onClick={onChange}
    className="ps1-lcd relative flex h-[32px] w-[76px] shrink-0 items-center justify-between px-1.5 select-none active:translate-y-[1px]"
  >
    <span
      className={`font-pixel text-[7px] leading-none transition-colors ${
        checked ? 'text-[#86efac] drop-shadow-[0_0_6px_rgba(134,239,172,0.85)]' : 'text-[#5b4776]'
      }`}
    >
      ON
    </span>
    <span
      className={`font-pixel text-[7px] leading-none transition-colors ${
        !checked ? 'text-[#fda4af] drop-shadow-[0_0_6px_rgba(253,164,175,0.7)]' : 'text-[#5b4776]'
      }`}
    >
      OFF
    </span>
    {/* Физический движок переключателя */}
    <span
      aria-hidden="true"
      className={`absolute top-[2px] bottom-[2px] w-[32px] rounded-[2px] border-t-[2px] border-r-[2px] border-b-[2px] border-l-[2px] border-t-[#e9d5ff] border-r-[#11071e] border-b-[#11071e] border-l-[#c4b5fd] transition-transform duration-150 ${
        checked
          ? 'translate-x-[36px] bg-gradient-to-b from-[#a855f7] to-[#6b21a8] shadow-[0_0_8px_rgba(192,132,252,0.7)]'
          : 'translate-x-0 bg-gradient-to-b from-[#664b8c] to-[#362254]'
      }`}
    >
      <span className="absolute inset-y-1.5 left-1/2 flex -translate-x-1/2 gap-[2px]">
        <span className="w-[1.5px] bg-white/40" />
        <span className="w-[1.5px] bg-black/40" />
        <span className="w-[1.5px] bg-white/40" />
      </span>
    </span>
  </button>
);

export type PixelIconName =
  | 'room'
  | 'fridge'
  | 'wardrobe'
  | 'games'
  | 'mail'
  | 'nyRoom'
  | 'nyFridge'
  | 'nyWardrobe'
  | 'nyGames'
  | 'nyMail'
  | 'valRoom'
  | 'valFridge'
  | 'valWardrobe'
  | 'valGames'
  | 'valMail'
  | 'm8Room'
  | 'm8Fridge'
  | 'm8Wardrobe'
  | 'm8Games'
  | 'm8Mail'
  | 'swap'
  | 'music'
  | 'soundOn'
  | 'soundOff'
  | 'sun'
  | 'moon'
  | 'settings'
  | 'hunger'
  | 'mood'
  | 'energy'
  | 'star'
  | 'flame'
  | 'close'
  | 'zzz'
  | 'back';

/**
 * Единая библиотека чётких пиксельных SVG-иконок (12×12 / 16×16 crispEdges) под Retina @3x.
 */
export const PixelIcon: React.FC<{
  name: PixelIconName;
  className?: string;
}> = ({name, className = 'h-4 w-4'}) => {
  switch (name) {
    case 'room':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="2" />
          <rect x="5" y="3" width="6" height="2" />
          <rect x="3" y="5" width="10" height="2" />
          <rect x="1" y="7" width="14" height="2" />
          <rect x="3" y="9" width="10" height="6" />
          <rect x="6" y="11" width="4" height="4" fill="#120820" />
        </svg>
      );
    case 'fridge':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="3" y="1" width="10" height="14" />
          <rect x="4" y="2" width="8" height="4" fill="#1a0e2e" />
          <rect x="4" y="7" width="8" height="7" fill="#1a0e2e" />
          <rect x="5" y="3" width="1" height="2" />
          <rect x="5" y="9" width="1" height="3" />
          <rect x="7" y="9" width="4" height="3" fill="#fb7185" />
        </svg>
      );
    case 'wardrobe':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="5" y="2" width="2" height="2" />
          <rect x="9" y="2" width="2" height="2" />
          <rect x="3" y="3" width="10" height="2" />
          <rect x="1" y="5" width="14" height="4" />
          <rect x="4" y="9" width="8" height="5" />
          <rect x="6" y="3" width="4" height="2" fill="#160a26" />
        </svg>
      );
    case 'games':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="4" width="12" height="7" />
          <rect x="1" y="6" width="2" height="6" />
          <rect x="13" y="6" width="2" height="6" />
          <rect x="4" y="6" width="1" height="3" fill="#120820" />
          <rect x="3" y="7" width="3" height="1" fill="#120820" />
          <rect x="10" y="6" width="1" height="1" fill="#f472b6" />
          <rect x="12" y="7" width="1" height="1" fill="#38bdf8" />
          <rect x="10" y="8" width="1" height="1" fill="#fde047" />
        </svg>
      );
    case 'mail':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="1" y="3" width="14" height="10" />
          <rect x="2" y="4" width="12" height="8" fill="#160a26" />
          <rect x="2" y="4" width="2" height="2" />
          <rect x="4" y="6" width="2" height="2" />
          <rect x="6" y="8" width="4" height="2" />
          <rect x="10" y="6" width="2" height="2" />
          <rect x="12" y="4" width="2" height="2" />
          <rect x="7" y="7" width="2" height="2" fill="#f472b6" />
        </svg>
      );
    case 'nyRoom':
      // Пиксельная новогодняя ёлочка с золотой звездой и шариками
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="2" fill="#fde047" />
          <rect x="6" y="3" width="4" height="2" fill="#34d399" />
          <rect x="4" y="5" width="8" height="2" fill="#22c55e" />
          <rect x="5" y="7" width="6" height="1" fill="#16a34a" />
          <rect x="3" y="8" width="10" height="2" fill="#22c55e" />
          <rect x="2" y="10" width="12" height="3" fill="#15803d" />
          <rect x="6" y="5" width="1" height="1" fill="#ff5e6c" />
          <rect x="9" y="8" width="1" height="1" fill="#fde047" />
          <rect x="5" y="10" width="1" height="1" fill="#ffcf5c" />
          <rect x="10" y="11" width="1" height="1" fill="#ff5e6c" />
          <rect x="7" y="13" width="2" height="2" fill="#92400e" />
        </svg>
      );
    case 'nyFridge':
      // Пиксельный мандарин с зелёным листиком
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="2" width="2" height="2" fill="#65a30d" />
          <rect x="9" y="2" width="3" height="2" fill="#4ade80" />
          <rect x="5" y="4" width="6" height="1" fill="#fb923c" />
          <rect x="3" y="5" width="10" height="2" fill="#f97316" />
          <rect x="2" y="7" width="12" height="4" fill="#f97316" />
          <rect x="3" y="11" width="10" height="2" fill="#ea580c" />
          <rect x="5" y="13" width="6" height="1" fill="#c2410c" />
          <rect x="4" y="6" width="2" height="2" fill="#fed7aa" />
          <rect x="4" y="8" width="1" height="1" fill="#ffedd5" />
        </svg>
      );
    case 'nyWardrobe':
      // Пиксельный подарок с золотым бантом
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="4" y="2" width="3" height="2" fill="#f5c451" />
          <rect x="9" y="2" width="3" height="2" fill="#f5c451" />
          <rect x="7" y="3" width="2" height="2" fill="#fde047" />
          <rect x="2" y="5" width="12" height="3" fill="#e11d48" />
          <rect x="3" y="8" width="10" height="6" fill="#be123c" />
          <rect x="7" y="5" width="2" height="9" fill="#f5c451" />
          <rect x="3" y="9" width="10" height="2" fill="#fde047" />
        </svg>
      );
    case 'nyGames':
      // Пиксельный PS1-геймпад в шапке Санты
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="6" y="1" width="4" height="2" fill="#ef4444" />
          <rect x="4" y="2" width="3" height="2" fill="#dc2626" />
          <rect x="10" y="1" width="2" height="2" fill="#fffbeb" />
          <rect x="3" y="4" width="8" height="2" fill="#fffbeb" />
          <rect x="2" y="6" width="12" height="6" />
          <rect x="1" y="8" width="2" height="5" />
          <rect x="13" y="8" width="2" height="5" />
          <rect x="4" y="8" width="1" height="3" fill="#0d261f" />
          <rect x="3" y="9" width="3" height="1" fill="#0d261f" />
          <rect x="10" y="8" width="1" height="1" fill="#ff5e6c" />
          <rect x="12" y="9" width="1" height="1" fill="#5ef2a5" />
          <rect x="10" y="10" width="1" height="1" fill="#fde047" />
        </svg>
      );
    case 'nyMail':
      // Пиксельная новогодняя открытка со звёздочкой
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="1" y="3" width="14" height="10" fill="#f5c451" />
          <rect x="2" y="4" width="12" height="8" fill="#0d261f" />
          <rect x="2" y="4" width="2" height="2" fill="#34d399" />
          <rect x="12" y="4" width="2" height="2" fill="#34d399" />
          <rect x="7" y="5" width="2" height="6" fill="#fde047" />
          <rect x="5" y="7" width="6" height="2" fill="#fde047" />
          <rect x="6" y="6" width="1" height="1" fill="#ffcf5c" />
          <rect x="9" y="6" width="1" height="1" fill="#ffcf5c" />
          <rect x="6" y="9" width="1" height="1" fill="#ffcf5c" />
          <rect x="9" y="9" width="1" height="1" fill="#ffcf5c" />
        </svg>
      );
    case 'valRoom':
      // Пиксельный домик с розовым сердечком
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="2" fill="#ff9ad5" />
          <rect x="5" y="3" width="6" height="2" fill="#ff69b4" />
          <rect x="3" y="5" width="10" height="2" fill="#ff4da6" />
          <rect x="1" y="7" width="14" height="2" fill="#ff4da6" />
          <rect x="3" y="9" width="10" height="6" fill="#ffd1eb" />
          <rect x="6" y="10" width="1" height="1" fill="#e11d48" />
          <rect x="9" y="10" width="1" height="1" fill="#e11d48" />
          <rect x="5" y="11" width="6" height="2" fill="#ff2e7a" />
          <rect x="6" y="13" width="4" height="1" fill="#e11d48" />
          <rect x="7" y="14" width="2" height="1" fill="#be123c" />
        </svg>
      );
    case 'valFridge':
      // Пиксельная клубничка со сладким глянцем
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="2" fill="#4ade80" />
          <rect x="4" y="2" width="3" height="2" fill="#22c55e" />
          <rect x="9" y="2" width="3" height="2" fill="#22c55e" />
          <rect x="3" y="4" width="10" height="4" fill="#ff2e7a" />
          <rect x="4" y="8" width="8" height="3" fill="#e11d48" />
          <rect x="5" y="11" width="6" height="2" fill="#be123c" />
          <rect x="6" y="13" width="4" height="2" fill="#9f1239" />
          <rect x="5" y="5" width="1" height="1" fill="#ffd1eb" />
          <rect x="9" y="6" width="1" height="1" fill="#ffd1eb" />
          <rect x="7" y="9" width="1" height="1" fill="#ffd1eb" />
          <rect x="10" y="9" width="1" height="1" fill="#ff9ad5" />
          <rect x="6" y="11" width="1" height="1" fill="#ff9ad5" />
        </svg>
      );
    case 'valWardrobe':
      // Пиксельный розовый бантик
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="3" width="4" height="2" fill="#ff9ad5" />
          <rect x="10" y="3" width="4" height="2" fill="#ff9ad5" />
          <rect x="1" y="5" width="5" height="4" fill="#ff4da6" />
          <rect x="10" y="5" width="5" height="4" fill="#ff4da6" />
          <rect x="3" y="6" width="2" height="2" fill="#ffd1eb" />
          <rect x="11" y="6" width="2" height="2" fill="#ffd1eb" />
          <rect x="6" y="5" width="4" height="4" fill="#e11d74" />
          <rect x="7" y="6" width="2" height="2" fill="#ffd1eb" />
          <rect x="5" y="9" width="2" height="4" fill="#ff69b4" />
          <rect x="4" y="12" width="2" height="2" fill="#ff4da6" />
          <rect x="9" y="9" width="2" height="4" fill="#ff69b4" />
          <rect x="10" y="12" width="2" height="2" fill="#ff4da6" />
        </svg>
      );
    case 'valGames':
      // Розовый PS1-геймпад с сердечком по центру
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="4" width="12" height="7" fill="#ff9ad5" />
          <rect x="1" y="6" width="2" height="6" fill="#ff69b4" />
          <rect x="13" y="6" width="2" height="6" fill="#ff69b4" />
          <rect x="3" y="6" width="1" height="3" fill="#2c0e22" />
          <rect x="2" y="7" width="3" height="1" fill="#2c0e22" />
          <rect x="6" y="5" width="1" height="1" fill="#e11d48" />
          <rect x="9" y="5" width="1" height="1" fill="#e11d48" />
          <rect x="6" y="6" width="4" height="2" fill="#ff2e7a" />
          <rect x="7" y="8" width="2" height="1" fill="#e11d48" />
          <rect x="11" y="6" width="1" height="1" fill="#ff2e7a" />
          <rect x="13" y="7" width="1" height="1" fill="#ffd1eb" />
          <rect x="11" y="8" width="1" height="1" fill="#fde047" />
        </svg>
      );
    case 'valMail':
      // Любовный конверт с красной печатью-сердечком
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="1" y="3" width="14" height="10" fill="#ffd1eb" />
          <rect x="2" y="4" width="12" height="8" fill="#3f1431" />
          <rect x="2" y="4" width="2" height="2" fill="#ff9ad5" />
          <rect x="4" y="6" width="2" height="2" fill="#ff9ad5" />
          <rect x="10" y="6" width="2" height="2" fill="#ff9ad5" />
          <rect x="12" y="4" width="2" height="2" fill="#ff9ad5" />
          <rect x="6" y="6" width="1" height="1" fill="#ff2e7a" />
          <rect x="9" y="6" width="1" height="1" fill="#ff2e7a" />
          <rect x="5" y="7" width="6" height="2" fill="#ff2e7a" />
          <rect x="6" y="9" width="4" height="1" fill="#e11d48" />
          <rect x="7" y="10" width="2" height="1" fill="#be123c" />
        </svg>
      );
    case 'm8Room':
      // Пиксельный розовый тюльпан с мятным стеблем и листочками
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="4" y="2" width="2" height="2" fill="#ff8fb8" />
          <rect x="7" y="1" width="2" height="2" fill="#ffd1e6" />
          <rect x="10" y="2" width="2" height="2" fill="#ff8fb8" />
          <rect x="4" y="4" width="8" height="3" fill="#ff5b9e" />
          <rect x="5" y="7" width="6" height="2" fill="#e11d74" />
          <rect x="6" y="4" width="2" height="2" fill="#ffe4f0" />
          <rect x="7" y="9" width="2" height="6" fill="#5de8c5" />
          <rect x="4" y="11" width="3" height="2" fill="#34d399" />
          <rect x="9" y="10" width="3" height="2" fill="#34d399" />
          <rect x="5" y="13" width="2" height="1" fill="#10b981" />
          <rect x="9" y="12" width="2" height="1" fill="#10b981" />
        </svg>
      );
    case 'm8Fridge':
      // Пиксельный весенний тортик с клубничкой и кремом
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="1" fill="#5de8c5" />
          <rect x="6" y="2" width="4" height="3" fill="#ff4d7d" />
          <rect x="7" y="3" width="1" height="1" fill="#ffe4ec" />
          <rect x="3" y="5" width="10" height="3" fill="#fff5f9" />
          <rect x="4" y="7" width="2" height="2" fill="#fff5f9" />
          <rect x="10" y="7" width="2" height="2" fill="#fff5f9" />
          <rect x="3" y="8" width="10" height="2" fill="#ff8fb8" />
          <rect x="3" y="10" width="10" height="3" fill="#fcd39d" />
          <rect x="2" y="13" width="12" height="2" fill="#66f2ce" />
        </svg>
      );
    case 'm8Wardrobe':
      // Пиксельный цветочный венок из мятных листочков и розовых бутонов
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="5" y="2" width="6" height="2" fill="#34d399" />
          <rect x="3" y="4" width="2" height="2" fill="#5de8c5" />
          <rect x="11" y="4" width="2" height="2" fill="#5de8c5" />
          <rect x="2" y="6" width="2" height="4" fill="#34d399" />
          <rect x="12" y="6" width="2" height="4" fill="#34d399" />
          <rect x="3" y="10" width="2" height="2" fill="#5de8c5" />
          <rect x="11" y="10" width="2" height="2" fill="#5de8c5" />
          <rect x="5" y="12" width="6" height="2" fill="#34d399" />
          {/* Розовые цветочки и жёлтые сердцевинки */}
          <rect x="6" y="1" width="4" height="3" fill="#ff6aa9" />
          <rect x="7" y="2" width="2" height="1" fill="#fde047" />
          <rect x="2" y="5" width="3" height="3" fill="#ff8fb8" />
          <rect x="3" y="6" width="1" height="1" fill="#fde047" />
          <rect x="11" y="5" width="3" height="3" fill="#ff8fb8" />
          <rect x="12" y="6" width="1" height="1" fill="#fde047" />
          <rect x="6" y="11" width="4" height="3" fill="#ff6aa9" />
          <rect x="7" y="12" width="2" height="1" fill="#fde047" />
        </svg>
      );
    case 'm8Games':
      // Мятный PS1-геймпад с маленьким розовым цветочком в центре
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="4" width="12" height="7" fill="#5de8c5" />
          <rect x="1" y="6" width="2" height="6" fill="#2dd4bf" />
          <rect x="13" y="6" width="2" height="6" fill="#2dd4bf" />
          <rect x="4" y="6" width="1" height="3" fill="#0b2421" />
          <rect x="3" y="7" width="3" height="1" fill="#0b2421" />
          <rect x="11" y="6" width="1" height="1" fill="#ff5b9e" />
          <rect x="12" y="7" width="1" height="1" fill="#fde047" />
          <rect x="11" y="8" width="1" height="1" fill="#ff8fb8" />
          <rect x="10" y="7" width="1" height="1" fill="#ffffff" />
          {/* Розовый цветочек в центре контроллера */}
          <rect x="7" y="6" width="2" height="1" fill="#ff6aa9" />
          <rect x="6" y="7" width="4" height="1" fill="#ff6aa9" />
          <rect x="7" y="8" width="2" height="1" fill="#ff6aa9" />
          <rect x="7" y="7" width="2" height="1" fill="#fde047" />
        </svg>
      );
    case 'm8Mail':
      // Весенняя открытка с розовым тюльпаном
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="1" y="3" width="14" height="10" fill="#ecfdf5" />
          <rect x="1" y="3" width="14" height="1" fill="#5de8c5" />
          <rect x="1" y="12" width="14" height="1" fill="#5de8c5" />
          <rect x="1" y="3" width="1" height="10" fill="#5de8c5" />
          <rect x="14" y="3" width="1" height="10" fill="#5de8c5" />
          <rect x="2" y="4" width="2" height="2" fill="#f9a8c4" />
          <rect x="12" y="4" width="2" height="2" fill="#f9a8c4" />
          {/* Мини-тюльпан на открытке */}
          <rect x="6" y="5" width="4" height="3" fill="#ff5b9e" />
          <rect x="7" y="4" width="2" height="1" fill="#ff8fb8" />
          <rect x="7" y="8" width="2" height="3" fill="#10b981" />
          <rect x="5" y="9" width="2" height="1" fill="#34d399" />
          <rect x="9" y="9" width="2" height="1" fill="#34d399" />
        </svg>
      );
    case 'swap':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="4" width="9" height="2" />
          <rect x="9" y="2" width="2" height="2" />
          <rect x="11" y="4" width="2" height="2" />
          <rect x="9" y="6" width="2" height="2" />
          <rect x="5" y="10" width="9" height="2" />
          <rect x="5" y="8" width="2" height="2" />
          <rect x="3" y="10" width="2" height="2" />
          <rect x="5" y="12" width="2" height="2" />
        </svg>
      );
    case 'music':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="6" y="2" width="8" height="2" />
          <rect x="6" y="4" width="2" height="8" />
          <rect x="12" y="4" width="2" height="7" />
          <rect x="3" y="10" width="5" height="4" />
          <rect x="9" y="9" width="5" height="4" />
        </svg>
      );
    case 'soundOn':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="6" width="3" height="4" />
          <rect x="5" y="4" width="2" height="8" />
          <rect x="7" y="2" width="2" height="12" />
          <rect x="11" y="5" width="1" height="6" />
          <rect x="13" y="3" width="1" height="10" />
        </svg>
      );
    case 'soundOff':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="6" width="3" height="4" />
          <rect x="5" y="4" width="2" height="8" />
          <rect x="7" y="2" width="2" height="12" />
          <rect x="11" y="5" width="1" height="1" fill="#fb7185" />
          <rect x="12" y="6" width="1" height="1" fill="#fb7185" />
          <rect x="13" y="7" width="1" height="2" fill="#fb7185" />
          <rect x="12" y="9" width="1" height="1" fill="#fb7185" />
          <rect x="11" y="10" width="1" height="1" fill="#fb7185" />
          <rect x="14" y="5" width="1" height="1" fill="#fb7185" />
          <rect x="14" y="10" width="1" height="1" fill="#fb7185" />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="2" />
          <rect x="7" y="13" width="2" height="2" />
          <rect x="1" y="7" width="2" height="2" />
          <rect x="13" y="7" width="2" height="2" />
          <rect x="3" y="3" width="2" height="2" />
          <rect x="11" y="3" width="2" height="2" />
          <rect x="3" y="11" width="2" height="2" />
          <rect x="11" y="11" width="2" height="2" />
          <rect x="5" y="5" width="6" height="6" />
        </svg>
      );
    case 'moon':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="5" y="2" width="5" height="2" />
          <rect x="3" y="4" width="4" height="2" />
          <rect x="2" y="6" width="4" height="4" />
          <rect x="3" y="10" width="4" height="2" />
          <rect x="5" y="12" width="6" height="2" />
          <rect x="9" y="10" width="3" height="2" />
        </svg>
      );
    case 'settings':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="7" y="1" width="2" height="3" />
          <rect x="7" y="12" width="2" height="3" />
          <rect x="1" y="7" width="3" height="2" />
          <rect x="12" y="7" width="3" height="2" />
          <rect x="3" y="3" width="2" height="2" />
          <rect x="11" y="3" width="2" height="2" />
          <rect x="3" y="11" width="2" height="2" />
          <rect x="11" y="11" width="2" height="2" />
          <rect x="4" y="4" width="8" height="8" />
          <rect x="6" y="6" width="4" height="4" fill="#160a26" />
        </svg>
      );
    case 'hunger':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="1" width="1" height="4" />
          <rect x="4" y="1" width="1" height="4" />
          <rect x="6" y="1" width="1" height="4" />
          <rect x="2" y="4" width="5" height="2" />
          <rect x="4" y="6" width="1" height="5" />
          <rect x="9" y="1" width="2" height="6" />
          <rect x="9" y="7" width="1" height="4" />
        </svg>
      );
    case 'mood':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="2" width="3" height="2" />
          <rect x="7" y="2" width="3" height="2" />
          <rect x="1" y="3" width="10" height="3" />
          <rect x="2" y="6" width="8" height="2" />
          <rect x="4" y="8" width="4" height="2" />
          <rect x="5" y="10" width="2" height="1" />
        </svg>
      );
    case 'energy':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="6" y="1" width="3" height="2" />
          <rect x="4" y="3" width="4" height="2" />
          <rect x="2" y="5" width="8" height="2" />
          <rect x="5" y="7" width="4" height="2" />
          <rect x="4" y="9" width="3" height="2" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="5" y="1" width="2" height="2" />
          <rect x="4" y="3" width="4" height="1" />
          <rect x="1" y="4" width="10" height="2" />
          <rect x="3" y="6" width="6" height="2" />
          <rect x="2" y="8" width="3" height="2" />
          <rect x="7" y="8" width="3" height="2" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="5" y="1" width="2" height="2" />
          <rect x="4" y="3" width="4" height="2" />
          <rect x="3" y="5" width="6" height="4" />
          <rect x="4" y="9" width="4" height="2" />
          <rect x="5" y="6" width="2" height="3" fill="#fef08a" />
        </svg>
      );
    case 'close':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="2" width="2" height="2" />
          <rect x="8" y="2" width="2" height="2" />
          <rect x="4" y="4" width="4" height="4" />
          <rect x="2" y="8" width="2" height="2" />
          <rect x="8" y="8" width="2" height="2" />
        </svg>
      );
    case 'zzz':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="2" y="2" width="6" height="2" />
          <rect x="6" y="4" width="2" height="2" />
          <rect x="4" y="6" width="2" height="2" />
          <rect x="2" y="8" width="6" height="2" />
          <rect x="9" y="8" width="5" height="2" />
          <rect x="12" y="10" width="2" height="1" />
          <rect x="10" y="11" width="2" height="1" />
          <rect x="9" y="12" width="5" height="2" />
        </svg>
      );
    case 'back':
      return (
        <svg viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" className={className}>
          <rect x="5" y="2" width="2" height="2" />
          <rect x="3" y="4" width="2" height="2" />
          <rect x="1" y="5" width="10" height="2" />
          <rect x="3" y="6" width="2" height="2" />
          <rect x="5" y="8" width="2" height="2" />
        </svg>
      );
  }
};
