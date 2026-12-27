import React from 'react';
import type {SeasonalAtmosphereKind} from '../config/calendarEvents';

interface SeasonalAtmosphereOverlayProps {
  kind: SeasonalAtmosphereKind | null;
}

interface ParticleConfig {
  id: number;
  leftPct: number;
  delaySec: number;
  durSec: number;
  driftPx: number;
  sizePx: number;
  tone: number;
}

const PARTICLES: readonly ParticleConfig[] = [
  {id: 0, leftPct: 6, delaySec: -1.5, durSec: 11.5, driftPx: 18, sizePx: 6, tone: 0},
  {id: 1, leftPct: 14, delaySec: -5.2, durSec: 13.0, driftPx: -14, sizePx: 8, tone: 1},
  {id: 2, leftPct: 22, delaySec: -8.0, durSec: 10.5, driftPx: 22, sizePx: 5, tone: 2},
  {id: 3, leftPct: 31, delaySec: -2.8, durSec: 12.2, driftPx: -18, sizePx: 7, tone: 0},
  {id: 4, leftPct: 40, delaySec: -9.4, durSec: 14.0, driftPx: 16, sizePx: 6, tone: 1},
  {id: 5, leftPct: 49, delaySec: -4.1, durSec: 11.0, driftPx: -20, sizePx: 8, tone: 2},
  {id: 6, leftPct: 58, delaySec: -7.6, durSec: 12.8, driftPx: 20, sizePx: 6, tone: 0},
  {id: 7, leftPct: 67, delaySec: -0.9, durSec: 10.8, driftPx: -15, sizePx: 7, tone: 1},
  {id: 8, leftPct: 76, delaySec: -6.3, durSec: 13.4, driftPx: 24, sizePx: 5, tone: 2},
  {id: 9, leftPct: 84, delaySec: -3.5, durSec: 11.8, driftPx: -16, sizePx: 8, tone: 0},
  {id: 10, leftPct: 92, delaySec: -10.1, durSec: 12.5, driftPx: 14, sizePx: 6, tone: 1},
  {id: 11, leftPct: 19, delaySec: -11.4, durSec: 14.5, driftPx: -22, sizePx: 6, tone: 2},
  {id: 12, leftPct: 63, delaySec: -8.9, durSec: 13.8, driftPx: 19, sizePx: 7, tone: 0},
  {id: 13, leftPct: 88, delaySec: -4.8, durSec: 11.2, driftPx: -12, sizePx: 6, tone: 1},
];

const HEART_COLORS = ['#e879f9', '#f472b6', '#c084fc'];
const PETAL_COLORS = ['#fbcfe8', '#f9a8d4', '#f5d0fe'];

/**
 * Ненавязчивый сезонный оверлей комнаты (снежинки, сердечки, лепестки).
 * Всегда pointer-events-none и лёгкий по GPU, не мешает тапам по котёнку и собачке.
 */
export const SeasonalAtmosphereOverlay: React.FC<SeasonalAtmosphereOverlayProps> = React.memo(({kind}) => {
  if (!kind) return null;

  return (
    <div
      data-testid={`seasonal-overlay-${kind}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[15] overflow-hidden"
    >
      {PARTICLES.map((p) => {
        const style = {
          left: `${p.leftPct}%`,
          '--fall-dur': `${p.durSec}s`,
          '--fall-delay': `${p.delaySec}s`,
          '--drift-x': `${p.driftPx}px`,
        } as React.CSSProperties;

        if (kind === 'snow') {
          return (
            <span
              key={p.id}
              style={{
                ...style,
                width: `${p.sizePx}px`,
                height: `${p.sizePx}px`,
              }}
              className="animate-seasonal-snow absolute top-0 bg-white/85 shadow-[0_0_6px_rgba(224,242,254,0.85)]"
            />
          );
        }

        if (kind === 'hearts') {
          const fill = HEART_COLORS[p.tone % HEART_COLORS.length];
          return (
            <svg
              key={p.id}
              viewBox="0 0 12 12"
              shapeRendering="crispEdges"
              style={{
                ...style,
                width: `${p.sizePx + 5}px`,
                height: `${p.sizePx + 5}px`,
              }}
              className="animate-seasonal-heart absolute top-0 drop-shadow-[0_0_5px_rgba(232,121,249,0.65)]"
            >
              <rect x="2" y="2" width="3" height="2" fill={fill} />
              <rect x="7" y="2" width="3" height="2" fill={fill} />
              <rect x="1" y="4" width="10" height="3" fill={fill} />
              <rect x="2" y="7" width="8" height="2" fill={fill} />
              <rect x="4" y="9" width="4" height="1" fill={fill} />
              <rect x="5" y="10" width="2" height="1" fill={fill} />
            </svg>
          );
        }

        const petalFill = PETAL_COLORS[p.tone % PETAL_COLORS.length];
        return (
          <svg
            key={p.id}
            viewBox="0 0 10 10"
            shapeRendering="crispEdges"
            style={{
              ...style,
              width: `${p.sizePx + 4}px`,
              height: `${p.sizePx + 4}px`,
            }}
            className="animate-seasonal-petal absolute top-0 drop-shadow-[0_0_4px_rgba(244,114,182,0.55)]"
          >
            <rect x="3" y="1" width="4" height="2" fill={petalFill} />
            <rect x="2" y="3" width="6" height="4" fill={petalFill} />
            <rect x="3" y="7" width="4" height="2" fill={petalFill} />
          </svg>
        );
      })}
    </div>
  );
});
