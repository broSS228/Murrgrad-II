import React, {useEffect, useRef, useState} from 'react';
import {MARCH8_TULIP_IMAGE} from '../config/assets';
import {MARCH8_TULIPS, type March8TulipId} from '../game/march8Event';
import {useGameStore} from '../store/useGameStore';

interface March8TulipSpotProps {
  tulipId: March8TulipId;
  className: string;
  sizeClass?: string;
}

const SPARKLE_PARTICLES: ReadonlyArray<{tx: string; ty: string; color: string; size: number}> = [
  {tx: '-22px', ty: '-22px', color: '#ff8fb8', size: 6},
  {tx: '0px', ty: '-28px', color: '#fde047', size: 7},
  {tx: '22px', ty: '-20px', color: '#66f2ce', size: 6},
  {tx: '26px', ty: '2px', color: '#ff8fb8', size: 5},
  {tx: '18px', ty: '20px', color: '#fde047', size: 6},
  {tx: '-2px', ty: '24px', color: '#fbcfe8', size: 5},
  {tx: '-20px', ty: '18px', color: '#66f2ce', size: 6},
  {tx: '-26px', ty: '-2px', color: '#fde047', size: 5},
];

export const March8TulipSpot: React.FC<March8TulipSpotProps> = ({
  tulipId,
  className,
  sizeClass = 'h-10 w-10',
}) => {
  const {activeEventTheme, state, collectMarch8Tulip} = useGameStore();
  const [isBursting, setIsBursting] = useState(false);
  const burstTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  if (activeEventTheme !== 'march8') return null;

  const isFound = state.march8Tulips.includes(tulipId);
  if (isFound && !isBursting) return null;

  const meta = MARCH8_TULIPS.find((t) => t.id === tulipId);

  const handleCollect = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isBursting || isFound) return;
    setIsBursting(true);
    collectMarch8Tulip(tulipId);
    burstTimerRef.current = window.setTimeout(() => {
      setIsBursting(false);
      burstTimerRef.current = null;
    }, 540);
  };

  if (isBursting) {
    return (
      <div
        aria-hidden="true"
        data-testid={`march8-tulip-burst-${tulipId}`}
        className={`pointer-events-none absolute flex min-h-[44px] min-w-[44px] items-center justify-center ${className}`}
      >
        {SPARKLE_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="march8-sparkle-burst absolute rounded-[1px]"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 8px ${p.color}`,
                '--tx': p.tx,
                '--ty': p.ty,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-testid={`march8-tulip-${tulipId}`}
      onClick={handleCollect}
      aria-label={`Собрать весенний тюльпан (${meta?.locationName ?? 'секрет'})`}
      className={`group absolute flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#66f2ce] active:scale-90 ${className}`}
    >
      {/* Мягкое золотисто-розовое свечение вокруг 3D-тюльпана */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0.5 rounded-full bg-[radial-gradient(circle,rgba(255,143,184,0.48)_0%,rgba(253,224,71,0.28)_48%,transparent_74%)] transition-transform duration-200 group-hover:scale-115"
      />
      <img
        src={MARCH8_TULIP_IMAGE}
        alt="Весенний тюльпан"
        draggable={false}
        style={{imageRendering: 'pixelated'}}
        className={`march8-tulip-sway relative z-10 object-contain drop-shadow-[0_0_7px_rgba(255,143,184,0.9)] drop-shadow-[0_2px_4px_rgba(7,26,23,0.85)] select-none [image-rendering:pixelated] ${sizeClass}`}
      />
    </button>
  );
};
