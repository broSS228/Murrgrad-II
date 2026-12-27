import React from 'react';

interface ValentineBulb {
  id: number;
  leftPct: number;
  topPx: number;
  color: string;
  glow: string;
  phase: 0 | 1 | 2;
}

const VALENTINE_BULB_PALETTE: ReadonlyArray<{color: string; glow: string}> = [
  {color: '#ff69b4', glow: 'rgba(255, 105, 180, 0.88)'}, // Яркий розовый
  {color: '#ff9ad5', glow: 'rgba(255, 154, 213, 0.84)'}, // Нежная сакура
  {color: '#ffd1eb', glow: 'rgba(255, 209, 235, 0.86)'}, // Жемчужно-розовый
];

function computeFestoonY(xPct: number): number {
  const festoonSpan = 100 / 3;
  const localT = (xPct % festoonSpan) / festoonSpan;
  const sag = 4 * localT * (1 - localT) * 20;
  return Math.round(6 + sag);
}

const VALENTINE_BULBS: readonly ValentineBulb[] = Array.from({length: 18}, (_, index) => {
  const leftPct = Number((4 + index * (92 / 17)).toFixed(2));
  const paletteItem = VALENTINE_BULB_PALETTE[index % VALENTINE_BULB_PALETTE.length];
  return {
    id: index,
    leftPct,
    topPx: computeFestoonY(leftPct),
    color: paletteItem.color,
    glow: paletteItem.glow,
    phase: (index % 3) as 0 | 1 | 2,
  };
});

/**
 * Мягко мерцающая розово-малиновая пиксельная гирлянда вдоль верхнего края комнаты
 * для романтического ивента 12–15 февраля («Atomic Sakura-Pink»).
 * Всегда pointer-events-none, ниже модалок и автоматически ставится на паузу при открытии окон.
 */
export const ValentineGarlandOverlay: React.FC = React.memo(() => {
  return (
    <div
      data-testid="valentine-garland-overlay"
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-0 top-[calc(max(8px,var(--safe-top))+82px)] z-[16] h-[44px] overflow-visible min-[500px]:top-[107px]"
    >
      {/* Тонкий провисающий тёмно-рубиновый провод в 3 мягких дугах */}
      <svg
        viewBox="0 0 393 40"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-[40px] w-full overflow-visible"
      >
        <path
          d="M 0 6 Q 65.5 46 131 6 Q 196.5 46 262 6 Q 327.5 46 393 6"
          fill="none"
          stroke="#1e0616"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 0 6 Q 65.5 46 131 6 Q 196.5 46 262 6 Q 327.5 46 393 6"
          fill="none"
          stroke="#9d2b6b"
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
      </svg>

      {/* 18 розовых пиксельных лампочек-огоньков с мягким свечением */}
      {VALENTINE_BULBS.map((bulb) => (
        <span
          key={bulb.id}
          style={{
            left: `${bulb.leftPct}%`,
            top: `${bulb.topPx}px`,
          }}
          className="absolute -translate-x-1/2"
        >
          <span className="mx-auto block h-[3px] w-[4px] bg-[#5e1746] shadow-[0_0_0_1px_#1e0616]" />
          <span
            style={{
              backgroundColor: bulb.color,
              boxShadow: `0 0 6px 2px ${bulb.glow}, 0 0 14px 4px ${bulb.glow}`,
            }}
            className={`ny-garland-phase-${bulb.phase} mx-auto block h-[6px] w-[5px] rounded-[1px] border border-white/55`}
          />
        </span>
      ))}
    </div>
  );
});
