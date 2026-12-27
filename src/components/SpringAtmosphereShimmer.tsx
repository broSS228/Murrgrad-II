import React from 'react';

interface SparkMote {
  id: number;
  leftPct: number;
  topPx: number;
  sizePx: number;
  delaySec: number;
  color: string;
}

const SUN_MOTES: readonly SparkMote[] = [
  {id: 0, leftPct: 14, topPx: 112, sizePx: 4, delaySec: 0, color: '#fef9c3'},
  {id: 1, leftPct: 29, topPx: 128, sizePx: 3, delaySec: 1.1, color: '#ffe4f0'},
  {id: 2, leftPct: 48, topPx: 108, sizePx: 5, delaySec: 0.5, color: '#fef08a'},
  {id: 3, leftPct: 66, topPx: 124, sizePx: 3, delaySec: 1.8, color: '#a7f3d0'},
  {id: 4, leftPct: 81, topPx: 115, sizePx: 4, delaySec: 2.3, color: '#ffe4f0'},
  {id: 5, leftPct: 37, topPx: 144, sizePx: 3, delaySec: 2.9, color: '#fef9c3'},
  {id: 6, leftPct: 72, topPx: 142, sizePx: 4, delaySec: 0.9, color: '#fef08a'},
];

/**
 * Живой весенний световой оверлей «8 Марта» в верхней зоне комнаты:
 * мягкое тёплое солнечное мерцание + крошечные пылинки света.
 * Всегда pointer-events-none, ниже модалок, автоматически ставится на паузу при открытых окнах.
 */
export const SpringAtmosphereShimmer: React.FC = React.memo(() => {
  return (
    <div
      data-testid="march8-spring-shimmer"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-[14] h-[230px] overflow-hidden"
    >
      {/* Мягкий тёплый солнечный ореол в верхней зоне */}
      <div
        className="march8-sun-shimmer absolute inset-x-0 top-0 h-[195px]"
        style={{
          background:
            'radial-gradient(ellipse 82% 65% at 50% 18%, rgba(254, 243, 199, 0.34) 0%, rgba(255, 192, 217, 0.16) 44%, rgba(102, 242, 206, 0.08) 70%, transparent 100%)',
        }}
      />
      {/* Деликатные пиксельные солнечные искорки */}
      {SUN_MOTES.map((m) => (
        <span
          key={m.id}
          style={{
            left: `${m.leftPct}%`,
            top: `${m.topPx}px`,
            width: `${m.sizePx}px`,
            height: `${m.sizePx}px`,
            backgroundColor: m.color,
            boxShadow: `0 0 8px ${m.color}`,
            animationDelay: `${m.delaySec}s`,
          }}
          className="animate-twinkle absolute opacity-75"
        />
      ))}
    </div>
  );
});
