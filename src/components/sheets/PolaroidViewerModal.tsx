import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight, RotateCw, X} from 'lucide-react';
import {PS2_STATIC_ASSETS} from '../../config/assets';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {Ps1Screws} from '../ui/Ps1Hardware';

interface PolaroidPhoto {
  id: 'polaroid-1' | 'polaroid-5m' | 'polaroid-3';
  src: string;
  frontCaption: string;
  backNote: string;
  backDate: string;
}

export const POLAROID_ALBUM: readonly PolaroidPhoto[] = [
  {
    id: 'polaroid-1',
    src: PS2_STATIC_ASSETS.polaroid1,
    frontCaption: 'тупа мі 💜',
    backNote: 'Я люблю тебя котёнок, ты нашла первую пасхалку добавленную в эту игру',
    backDate: '99 / 01',
  },
  {
    id: 'polaroid-5m',
    src: PS2_STATIC_ASSETS.polaroid5m,
    frontCaption: '5 месяцев вместе 💜 (чоко-пай со свечкой — база)',
    backNote:
      'Прикинь, уже 5 месяцев вместе. Свечка в чоко-пае конечно легендарный торт, но главное что ты рядом. Люблю тебя безумно 💜',
    backDate: '99 / 05M',
  },
  {
    id: 'polaroid-3',
    src: PS2_STATIC_ASSETS.polaroid3,
    frontCaption: 'самая красивая кста ✨',
    backNote:
      'Мариночка, даже на 32-битной плойке ты выглядишь на все 4K. Пельмешки, Милка и обнимашки всегда в наличии.',
    backDate: '99 / 4K',
  },
];

interface EasterHeartParticle {
  id: number;
  emoji: string;
  leftPct: number;
  topPct: number;
  delayMs: number;
}

interface PolaroidViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export const PolaroidViewerModal: React.FC<PolaroidViewerModalProps> = ({isOpen, onClose}) => {
  const {state, discoverFirstEasterEgg} = useGameStore();
  const soundOn = state.preferences.soundEnabled;

  const [photoIndex, setPhotoIndex] = useState(0);
  const [rotationY, setRotationY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [easterHearts, setEasterHearts] = useState<EasterHeartParticle[]>([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const rotationAtDragStartRef = useRef<number>(0);
  const activePointerIdRef = useRef<number | null>(null);
  const dwellTimerRef = useRef<number | null>(null);
  const heartsTimerRef = useRef<number | null>(null);

  const activePhoto = POLAROID_ALBUM[photoIndex] ?? POLAROID_ALBUM[0];

  // Сбрасываем поворот и индекс при открытии модалки
  useEffect(() => {
    if (isOpen) {
      setPhotoIndex(0);
      setRotationY(0);
      setIsDragging(false);
      setEasterHearts([]);
    } else {
      if (dwellTimerRef.current !== null) {
        window.clearTimeout(dwellTimerRef.current);
        dwellTimerRef.current = null;
      }
      if (heartsTimerRef.current !== null) {
        window.clearTimeout(heartsTimerRef.current);
        heartsTimerRef.current = null;
      }
    }
  }, [isOpen]);

  // Закрытие по Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Блокируем системный свайп «Назад» и скролл в iOS Safari при горизонтальном вращении 3D-полароида
  useEffect(() => {
    if (!isOpen) return;
    const stageEl = stageRef.current;
    const overlayEl = overlayRef.current;
    if (!stageEl && !overlayEl) return;

    const handleStageTouchStart = (e: TouchEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const handleOverlayTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;
      const touch = e.touches[0];
      if (
        touch &&
        (touch.clientX <= 32 || touch.clientX >= window.innerWidth - 32) &&
        e.cancelable
      ) {
        e.preventDefault();
      }
    };

    stageEl?.addEventListener('touchstart', handleStageTouchStart, {passive: false});
    stageEl?.addEventListener('touchmove', handleTouchMove, {passive: false});
    overlayEl?.addEventListener('touchstart', handleOverlayTouchStart, {passive: false});
    overlayEl?.addEventListener('touchmove', handleTouchMove, {passive: false});

    return () => {
      stageEl?.removeEventListener('touchstart', handleStageTouchStart);
      stageEl?.removeEventListener('touchmove', handleTouchMove);
      overlayEl?.removeEventListener('touchstart', handleOverlayTouchStart);
      overlayEl?.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isOpen]);

  const spawnGoldenHearts = useCallback(() => {
    const emojis = ['💛', '✨', '💌', '💛', '⭐', '💛', '✨', '💛', '💌', '💛'];
    const particles: EasterHeartParticle[] = emojis.map((emoji, idx) => ({
      id: Date.now() + idx,
      emoji,
      leftPct: 12 + idx * 8.2,
      topPct: 28 + (idx % 3) * 14,
      delayMs: idx * 55,
    }));
    setEasterHearts(particles);
    if (heartsTimerRef.current !== null) {
      window.clearTimeout(heartsTimerRef.current);
    }
    heartsTimerRef.current = window.setTimeout(() => {
      setEasterHearts([]);
      heartsTimerRef.current = null;
    }, 1700);
  }, []);

  // Детектор пасхалки: оборот `polaroid-1` в диапазоне 130°..230° дольше 400 мс
  useEffect(() => {
    if (dwellTimerRef.current !== null) {
      window.clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }

    if (!isOpen || activePhoto.id !== 'polaroid-1') return;

    const normalized = normalizeDeg(rotationY);
    const isViewingBack = normalized >= 130 && normalized <= 230;
    if (!isViewingBack) return;

    dwellTimerRef.current = window.setTimeout(() => {
      dwellTimerRef.current = null;
      const unlockedNow = discoverFirstEasterEgg();
      if (unlockedNow) {
        spawnGoldenHearts();
      }
    }, 420);

    return () => {
      if (dwellTimerRef.current !== null) {
        window.clearTimeout(dwellTimerRef.current);
        dwellTimerRef.current = null;
      }
    };
  }, [isOpen, activePhoto.id, rotationY, discoverFirstEasterEgg, spawnGoldenHearts]);

  if (!isOpen) return null;

  const handleStepPhoto = (delta: number) => {
    soundEngine.playUiTick(soundOn);
    setPhotoIndex((prev) => (prev + delta + POLAROID_ALBUM.length) % POLAROID_ALBUM.length);
    setRotationY(0);
    setIsDragging(false);
  };

  const handleDiscreteFlip = () => {
    soundEngine.playUiTick(soundOn);
    setIsDragging(false);
    setRotationY((prev) => {
      const normalized = normalizeDeg(prev);
      const isBack = normalized >= 90 && normalized <= 270;
      const baseTurn = Math.round(prev / 360) * 360;
      return isBack ? baseTurn : baseTurn + 180;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    pointerStartXRef.current = e.clientX;
    rotationAtDragStartRef.current = rotationY;
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId || pointerStartXRef.current === null) {
      return;
    }
    e.preventDefault();
    const deltaX = e.clientX - pointerStartXRef.current;
    // 1 px свайпа ≈ 0.85° вращения — комфортно крутить 360° одним движением пальца
    setRotationY(rotationAtDragStartRef.current + deltaX * 0.85);
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    pointerStartXRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const normalizedAngle = Math.round(normalizeDeg(rotationY));

  return (
    <div
      ref={overlayRef}
      data-testid="polaroid-viewer-modal"
      data-photo-id={activePhoto.id}
      data-rotation-deg={normalizedAngle}
      role="dialog"
      aria-modal="true"
      aria-label="3D-просмотрщик полароидов"
      onClick={onClose}
      style={{
        touchAction: 'none',
        overscrollBehavior: 'none',
      }}
      className="fixed inset-0 z-[80] flex touch-none overscroll-none flex-col items-center justify-center bg-[#090412]/88 px-4 pt-[max(18px,var(--safe-top))] pb-[max(24px,var(--safe-bottom))] backdrop-blur-[4px] select-none"
    >
      {/* Фон для всплеска золотых сердечек при открытии пасхалки */}
      {easterHearts.length > 0 && (
        <div
          data-testid="polaroid-easter-hearts"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[85] overflow-hidden"
        >
          {easterHearts.map((heart) => (
            <span
              key={heart.id}
              className="animate-easter-heart absolute text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
              style={{
                left: `${heart.leftPct}%`,
                top: `${heart.topPct}%`,
                animationDelay: `${heart.delayMs}ms`,
              }}
            >
              {heart.emoji}
            </span>
          ))}
        </div>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-[348px] flex-col items-center"
      >
        {/* Верхняя компактная панель с кнопкой закрытия */}
        <div className="mb-3 flex w-full items-center justify-between px-1">
          <div className="ps1-module relative flex items-center gap-2 px-3 py-1.5">
            <Ps1Screws inset="tight" />
            <span className="font-pixel text-[9px] tracking-wider text-[#f0abfc] uppercase">
              АЛЬБОМ 99
            </span>
          </div>

          <button
            type="button"
            data-testid="polaroid-close-btn"
            onClick={() => {
              soundEngine.playUiTick(soundOn);
              onClose();
            }}
            aria-label="Закрыть полароид"
            className="ps1-btn relative flex h-10 w-10 items-center justify-center text-[#faf5ff]"
          >
            <Ps1Screws inset="tight" />
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3D-сцена полароида с вращением по оси Y на 360° */}
        <div
          ref={stageRef}
          data-testid="polaroid-3d-stage"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerDrag}
          onPointerCancel={finishPointerDrag}
          onLostPointerCapture={finishPointerDrag}
          style={{
            perspective: '1200px',
            touchAction: 'none',
            overscrollBehavior: 'none',
          }}
          className="relative flex h-[412px] w-[308px] touch-none overscroll-none cursor-grab items-center justify-center select-none active:cursor-grabbing"
        >
          <div
            data-testid="polaroid-3d-card"
            style={{
              transform: `rotateY(${rotationY}deg)`,
              transformStyle: 'preserve-3d',
              touchAction: 'none',
              overscrollBehavior: 'none',
              transition: isDragging ? 'none' : 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="relative h-[396px] w-[294px] touch-none overscroll-none select-none"
          >
            {/* Лицевая сторона полароида */}
            <div
              data-testid="polaroid-front-face"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
              className="absolute inset-0 flex flex-col rounded-[4px] bg-[#faf7f0] p-3.5 pb-4 shadow-[0_18px_40px_rgba(0,0,0,0.68),inset_0_0_0_1px_rgba(40,26,18,0.12)]"
            >
              <div className="relative h-[296px] w-full overflow-hidden rounded-[2px] bg-[#1a1326] shadow-[inset_0_1px_4px_rgba(0,0,0,0.45)]">
                <img
                  src={activePhoto.src}
                  alt={activePhoto.frontCaption}
                  draggable={false}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                {/* Мягкий тёплый плёночный блик */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-purple-950/15 via-transparent to-amber-100/15"
                />
              </div>

              <div className="flex flex-1 items-center justify-center px-1 pt-2.5 text-center">
                <p className="font-handwriting text-[21px] leading-[1.12] font-bold text-[#241634]">
                  {activePhoto.frontCaption}
                </p>
              </div>
            </div>

            {/* Обратная сторона полароида — кремовая фотобумага + штамп + синяя ручка */}
            <div
              data-testid="polaroid-back-face"
              style={{
                transform: 'rotateY(180deg)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                backgroundImage:
                  'radial-gradient(rgba(120,96,72,0.08) 1px, transparent 0), linear-gradient(155deg, #f8f1e2 0%, #efe5cf 55%, #e8dcc2 100%)',
                backgroundSize: '12px 12px, 100% 100%',
              }}
              className="absolute inset-0 flex flex-col justify-between rounded-[4px] border border-[#d6c6a5] p-5 shadow-[0_18px_40px_rgba(0,0,0,0.68),inset_0_0_24px_rgba(130,98,54,0.14)]"
            >
              {/* Верхний штамп фотобумаги */}
              <div className="flex items-center justify-between border-b border-dashed border-[#b8a583]/70 pb-2">
                <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#7c6a51]/85 uppercase">
                  PS1-FILM 99
                </span>
                <span className="font-mono text-[10px] font-bold tracking-widest text-[#7c6a51]/75">
                  {activePhoto.backDate}
                </span>
              </div>

              {/* Рукописная записка синей шариковой ручкой */}
              <div className="my-auto flex flex-col items-center justify-center px-1 py-4 text-center">
                <p
                  data-testid="polaroid-back-note"
                  className="font-handwriting -rotate-[1.5deg] text-[25px] leading-[1.24] font-bold text-[#1e3a8a] drop-shadow-[0_0.5px_0_rgba(30,58,138,0.18)]"
                >
                  {activePhoto.backNote}
                </p>
              </div>

              {/* Нижний типографский оттиск */}
              <div className="flex items-center justify-between border-t border-dashed border-[#b8a583]/60 pt-2">
                <span className="font-mono text-[9px] tracking-[0.18em] text-[#8a775b]/75 uppercase">
                  MURRGRAD COLOR PAPER
                </span>
                <span className="font-mono text-[9px] text-[#8a775b]/75">
                  #{photoIndex + 1}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Нижняя панель навигации альбома `◀ 1/3 ▶` + скромная кнопка `↻` */}
        <div className="mt-3 flex w-full items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="polaroid-prev-btn"
              onClick={() => handleStepPhoto(-1)}
              aria-label="Предыдущий снимок"
              className="ps1-btn relative flex h-11 w-11 items-center justify-center text-[#faf5ff]"
            >
              <Ps1Screws inset="tight" />
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div
              data-testid="polaroid-counter"
              className="ps1-lcd flex h-11 min-w-[74px] items-center justify-center px-3 font-pixel text-[11px] text-[#f5eeff]"
            >
              {photoIndex + 1} / {POLAROID_ALBUM.length}
            </div>

            <button
              type="button"
              data-testid="polaroid-next-btn"
              onClick={() => handleStepPhoto(1)}
              aria-label="Следующий снимок"
              className="ps1-btn relative flex h-11 w-11 items-center justify-center text-[#faf5ff]"
            >
              <Ps1Screws inset="tight" />
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Скромная кнопка переворота без спойлеров */}
          <button
            type="button"
            data-testid="polaroid-flip-btn"
            onClick={handleDiscreteFlip}
            aria-label="Повернуть снимок"
            title="Повернуть"
            className="ps1-btn relative flex h-11 w-11 items-center justify-center text-[#e9d5ff]"
          >
            <Ps1Screws inset="tight" />
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
