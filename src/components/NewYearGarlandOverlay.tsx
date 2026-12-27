import React from 'react';

interface GarlandBulb {
  id: number;
  leftPct: number;
  topPx: number;
  color: string;
  glow: string;
  phase: 0 | 1 | 2;
}

const BULB_PALETTE: ReadonlyArray<{color: string; glow: string}> = [
  {color: '#ffcf5c', glow: 'rgba(255, 207, 92, 0.85)'}, // Тёплый янтарный
  {color: '#ff9f43', glow: 'rgba(255, 159, 67, 0.8)'}, // Мягкий золотой
  {color: '#ff5e6c', glow: 'rgba(255, 94, 108, 0.78)'}, // Тёплый красный
  {color: '#ffcf5c', glow: 'rgba(255, 207, 92, 0.85)'}, // Тёплый янтарный
  {color: '#5ef2a5', glow: 'rgba(94, 242, 165, 0.72)'}, // Редкий хвойно-изумрудный
  {color: '#ff9f43', glow: 'rgba(255, 159, 67, 0.8)'}, // Мягкий золотой
];

/**
 * Вычисляет Y-координату на одной из 3 провисающих дуг гирлянды (viewBox 393×40).
 */
function computeFestoonY(xPct: number): number {
  const festoonSpan = 100 / 3;
  const localT = (xPct % festoonSpan) / festoonSpan; // 0..1 внутри одной дуги
  // Парабола с пиком провисания 24px в центре каждой дуги и креплением у 6px
  const sag = 4 * localT * (1 - localT) * 20;
  return Math.round(6 + sag);
}

const GARLAND_BULBS: readonly GarlandBulb[] = Array.from({length: 18}, (_, index) => {
  const leftPct = Number((4 + index * (92 / 17)).toFixed(2));
  const paletteItem = BULB_PALETTE[index % BULB_PALETTE.length];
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
 * Живая анимированная новогодняя гирлянда вдоль верхнего стыка потолка.
 * Всегда pointer-events-none и располагается ниже модалок, не закрывая котёнка и HUD.
 */
export const NewYearGarlandOverlay: React.FC = React.memo(() => {
  return (
    <div
      data-testid="ny-garland-overlay"
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-0 top-[calc(max(8px,var(--safe-top))+82px)] z-[16] h-[44px] overflow-visible min-[500px]:top-[107px]"
    >
      {/* Тонкий провисающий тёмно-хвойный провод в 3 мягких дугах */}
      <svg
        viewBox="0 0 393 40"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-[40px] w-full overflow-visible"
      >
        <path
          d="M 0 6 Q 65.5 46 131 6 Q 196.5 46 262 6 Q 327.5 46 393 6"
          fill="none"
          stroke="#071913"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 0 6 Q 65.5 46 131 6 Q 196.5 46 262 6 Q 327.5 46 393 6"
          fill="none"
          stroke="#275c49"
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
      </svg>

      {/* 18 пиксельных тёплых лампочек с мягким ореолом и 3 фазами переливания */}
      {GARLAND_BULBS.map((bulb) => (
        <span
          key={bulb.id}
          style={{
            left: `${bulb.leftPct}%`,
            top: `${bulb.topPx}px`,
          }}
          className="absolute -translate-x-1/2"
        >
          {/* Цоколь лампочки */}
          <span className="mx-auto block h-[3px] w-[4px] bg-[#16382d] shadow-[0_0_0_1px_#05120e]" />
          {/* Пиксельная лампочка + мягкий радиальный ореол свечения */}
          <span
            style={{
              backgroundColor: bulb.color,
              boxShadow: `0 0 6px 2px ${bulb.glow}, 0 0 14px 4px ${bulb.glow}`,
            }}
            className={`ny-garland-phase-${bulb.phase} mx-auto block h-[6px] w-[5px] rounded-[1px] border border-white/45`}
          />
        </span>
      ))}
    </div>
  );
});
