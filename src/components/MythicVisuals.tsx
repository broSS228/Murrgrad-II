import React, {useEffect, useRef} from 'react';

/**
 * Процедурная пиксельная 64×64 корона PS1 (Canvas) для мифического предмета `mythic_cyber_crown`.
 * Никаких внешних PNG — гарантированно чёткий рендер при любом масштабе (`imageRendering: 'pixelated'`).
 */
export const MythicCyberCrownCanvas: React.FC<{className?: string}> = React.memo(
  ({className = 'h-full w-full'}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 64, 64);

      const px = (x: number, y: number, w: number, h: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
      };

      // Мягкая неоновая аура позади короны
      px(10, 14, 44, 34, 'rgba(251, 191, 36, 0.14)');
      px(14, 18, 36, 26, 'rgba(232, 121, 249, 0.14)');

      // Тёмный пиксельный контур короны (#160824)
      px(8, 42, 48, 8, '#160824');
      px(10, 22, 8, 22, '#160824');
      px(26, 12, 12, 32, '#160824');
      px(46, 22, 8, 22, '#160824');
      px(16, 28, 32, 16, '#160824');

      // Золотой корпус короны (основной тон #f59e0b + светлый #fde047 + тень #b45309)
      px(10, 44, 44, 4, '#b45309');
      px(10, 40, 44, 4, '#f59e0b');
      px(12, 32, 40, 8, '#fbbf24');

      // Левый зубец
      px(12, 24, 4, 14, '#fbbf24');
      px(12, 24, 2, 10, '#fef08a');
      px(14, 20, 4, 4, '#fde047');

      // Центральный высокий зубец
      px(28, 14, 8, 24, '#fbbf24');
      px(28, 14, 3, 18, '#fef08a');
      px(34, 16, 2, 16, '#d97706');
      px(30, 10, 4, 4, '#fef08a');

      // Правый зубец
      px(48, 24, 4, 14, '#fbbf24');
      px(48, 24, 2, 10, '#fef08a');
      px(46, 20, 4, 4, '#fde047');

      // Промежуточные малые зубцы
      px(20, 28, 6, 10, '#f59e0b');
      px(38, 28, 6, 10, '#f59e0b');

      // Центральный пульсирующий аметист (#e879f9 + блик #ffffff)
      px(29, 26, 6, 8, '#6b21a8');
      px(30, 27, 4, 6, '#e879f9');
      px(30, 27, 2, 2, '#ffffff');

      // Боковые кристаллы (неон-циан и рубин)
      px(16, 35, 4, 4, '#38bdf8');
      px(16, 35, 2, 2, '#e0f2fe');
      px(44, 35, 4, 4, '#fb7185');
      px(44, 35, 2, 2, '#ffe4e6');

      // Парящие пиксельные искры вокруг короны
      px(6, 14, 2, 2, '#fde047');
      px(56, 14, 2, 2, '#f0abfc');
      px(31, 4, 2, 4, '#ffffff');
      px(29, 6, 6, 2, '#fde047');
    }, []);

    return (
      <canvas
        ref={canvasRef}
        width={64}
        height={64}
        aria-hidden="true"
        style={{imageRendering: 'pixelated'}}
        className={`pointer-events-none select-none drop-shadow-[0_0_8px_rgba(251,191,36,0.75)] ${className}`}
      />
    );
  },
);

/**
 * Мифический нимб PS1 (`mythic_ps1_halo`): золотое свечение + орбита символов △ ○ ✕ □.
 */
export const MythicPs1Halo: React.FC<{compact?: boolean}> = React.memo(({compact = false}) => (
  <div
    data-testid={compact ? undefined : 'layer-mythic-ps1-halo'}
    aria-hidden="true"
    className="pointer-events-none relative flex h-full w-full items-center justify-center"
  >
    {/* Золотое неоновое кольцо нимба */}
    <div
      className={`rounded-full border-2 border-[#fde047] shadow-[0_0_12px_rgba(251,191,36,0.9),inset_0_0_8px_rgba(232,121,249,0.65)] ${
        compact ? 'h-8 w-12' : 'h-[34%] w-[92%]'
      }`}
      style={{
        background:
          'radial-gradient(ellipse at center, rgba(253,224,71,0.22) 0%, rgba(232,121,249,0.12) 60%, transparent 100%)',
      }}
    />
    {/* Вращающаяся орбита пиксельных символов PlayStation */}
    <div
      className={`animate-mythic-orbit absolute inset-0 flex items-center justify-center font-pixel font-bold ${
        compact ? 'text-[8px]' : 'text-[10px]'
      }`}
    >
      <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 text-[#34d399] drop-shadow-[0_0_6px_#34d399]">
        △
      </span>
      <span className="absolute top-1/2 -right-0.5 -translate-y-1/2 text-[#fb7185] drop-shadow-[0_0_6px_#fb7185]">
        ○
      </span>
      <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 text-[#38bdf8] drop-shadow-[0_0_6px_#38bdf8]">
        ✕
      </span>
      <span className="absolute top-1/2 -left-0.5 -translate-y-1/2 text-[#e879f9] drop-shadow-[0_0_6px_#e879f9]">
        □
      </span>
    </div>
  </div>
));

/**
 * Голографическая «Аура Призмы 1999» — задний слой свечения (`z-[8]` под котёнком).
 */
export const MythicPrismAuraBack: React.FC = React.memo(() => (
  <div
    data-testid="layer-mythic-prism-aura-back"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-[8] flex items-center justify-center"
  >
    <div
      className="h-[84%] w-[84%] rounded-full opacity-75 blur-[10px]"
      style={{
        background:
          'conic-gradient(from 0deg, rgba(244,63,94,0.42), rgba(251,191,36,0.45), rgba(56,189,248,0.42), rgba(232,121,249,0.48), rgba(244,63,94,0.42))',
      }}
    />
    <div className="animate-mythic-orbit absolute h-[86%] w-[86%] rounded-full border border-dashed border-[#fde047]/65 shadow-[0_0_18px_rgba(232,121,249,0.55)]" />
  </div>
));

/**
 * Голографическая «Аура Призмы 1999» — передний слой парящих пиксельных звёзд (`z-[46]`).
 */
export const MythicPrismAuraFront: React.FC = React.memo(() => (
  <div
    data-testid="layer-mythic-prism-aura-front"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-[46]"
  >
    <span className="animate-twinkle absolute top-[18%] left-[12%] font-pixel text-[9px] text-[#fde047] drop-shadow-[0_0_6px_#fde047]">
      ✦
    </span>
    <span
      className="animate-twinkle absolute top-[24%] right-[11%] font-pixel text-[10px] text-[#f0abfc] drop-shadow-[0_0_6px_#e879f9]"
      style={{animationDelay: '0.5s'}}
    >
      ✧
    </span>
    <span
      className="animate-twinkle absolute bottom-[26%] left-[10%] font-pixel text-[8px] text-[#7dd3fc] drop-shadow-[0_0_6px_#38bdf8]"
      style={{animationDelay: '1.1s'}}
    >
      ✦
    </span>
    <span
      className="animate-twinkle absolute right-[13%] bottom-[22%] font-pixel text-[9px] text-[#fb7185] drop-shadow-[0_0_6px_#fb7185]"
      style={{animationDelay: '1.6s'}}
    >
      ✧
    </span>
  </div>
));

/**
 * Маскированная карточка нераскрытого Мифика (`???`): тёмный PS1 глитч-шум + пульсирующие `???`.
 * Полностью скрывает реальную иконку, название и слот до момента выбивания!
 */
export const MythicClassifiedPreview: React.FC<{compact?: boolean}> = React.memo(
  ({compact = false}) => (
    <div
      data-testid="mythic-classified-preview"
      aria-hidden="true"
      className="ps1-mythic-glitch-bg relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[2px]"
    >
      <span
        className={`animate-mythic-glitch font-pixel leading-none font-bold text-[#fde047] ${
          compact ? 'text-[11px]' : 'text-[14px]'
        }`}
      >
        ???
      </span>
      {!compact && (
        <span className="mt-1 font-pixel text-[6px] tracking-wider text-[#fb7185] uppercase">
          SECRET
        </span>
      )}
    </div>
  ),
);

/**
 * Миниатюра РАСКРЫТОГО мифического предмета (для Шкафа после разблокировки и окна выигрыша кейса).
 */
export const MythicItemThumbnail: React.FC<{
  itemId: string;
  size?: 'sm' | 'lg';
}> = React.memo(({itemId, size = 'sm'}) => {
  const isLg = size === 'lg';

  if (itemId === 'mythic_cyber_crown') {
    return (
      <div className={isLg ? 'h-20 w-20' : 'h-12 w-12'}>
        <MythicCyberCrownCanvas />
      </div>
    );
  }

  if (itemId === 'mythic_ps1_halo') {
    return (
      <div className={`relative flex items-center justify-center ${isLg ? 'h-20 w-20' : 'h-12 w-12'}`}>
        <MythicPs1Halo compact={!isLg} />
      </div>
    );
  }

  if (itemId === 'mythic_prism_aura') {
    return (
      <div
        className={`relative flex items-center justify-center rounded-full ${
          isLg ? 'h-20 w-20' : 'h-11 w-11'
        }`}
        style={{
          background:
            'conic-gradient(from 0deg, #fb7185, #fde047, #38bdf8, #e879f9, #fb7185)',
          boxShadow: '0 0 14px rgba(232,121,249,0.75)',
        }}
      >
        <div className="flex h-[74%] w-[74%] items-center justify-center rounded-full bg-[#120722] font-pixel text-[12px] text-[#fde047]">
          ✦
        </div>
      </div>
    );
  }

  // mythic_platinum_coupon или запасной голографический кристалл
  return (
    <div
      className={`ps1-rarity-mythic flex items-center justify-center rounded-[3px] bg-gradient-to-br from-[#3b0d2f] via-[#27104a] to-[#3f2808] ${
        isLg ? 'h-18 w-20 text-4xl' : 'h-11 w-11 text-2xl'
      }`}
    >
      <span aria-hidden="true" className="drop-shadow-[0_0_8px_rgba(253,224,71,0.85)]">
        💎
      </span>
    </div>
  );
});
