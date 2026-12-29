import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ASSETS, PS2_STATIC_ASSETS} from '../../config/assets';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {Ps1Screws} from '../ui/Ps1Hardware';

const CONFETTI_PALETTE = ['#fde047', '#f472b6', '#34d399', '#38bdf8', '#c084fc', '#fb7185'];

export const NewYearWelcomeModal: React.FC = () => {
  const {state, completeNyWelcome} = useGameStore();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [burstKey, setBurstKey] = useState<number>(1);
  const completedRef = useRef<boolean>(false);
  const sfx = state.preferences.soundEnabled;

  useEffect(() => {
    soundEngine.playWinFanfare(sfx, step === 1 ? 'mythic' : 'legendary');
  }, [sfx, step]);

  const confetti = useMemo(
    () =>
      Array.from({length: 24}, (_, idx) => ({
        id: idx,
        left: `${4 + ((idx * 19) % 92)}%`,
        delay: `${(idx % 6) * 0.09}s`,
        color: CONFETTI_PALETTE[idx % CONFETTI_PALETTE.length],
        size: idx % 2 === 0 ? 'h-2.5 w-2' : 'h-2 w-2',
      })),
    [],
  );

  const handleNext = () => {
    if (completedRef.current) return;
    soundEngine.playUiConfirm(sfx);
    if (step < 2) {
      setStep((prev) => (prev + 1) as 0 | 1 | 2);
      setBurstKey((k) => k + 1);
    } else {
      completedRef.current = true;
      completeNyWelcome();
    }
  };

  return (
    <div
      data-testid="ny-welcome-modal"
      data-step={step + 1}
      role="dialog"
      aria-modal="true"
      aria-label="С Новым Годом"
      className="absolute inset-0 z-[84] flex items-center justify-center overflow-hidden bg-[#06130f]/92 px-4 pt-[max(20px,var(--safe-top))] pb-[max(24px,var(--safe-bottom))]"
    >
      {/* Новогодний салют-конфетти на каждом шаге раскрытия подарков */}
      <div
        key={`confetti-${burstKey}`}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {confetti.map((p) => (
          <span
            key={p.id}
            style={{
              left: p.left,
              top: '-10px',
              backgroundColor: p.color,
              animationDelay: p.delay,
            }}
            className={`animate-confetti absolute ${p.size}`}
          />
        ))}
      </div>

      <div className="ps1-window animate-sheet-up relative w-full max-w-[336px] border-[#f5c451] bg-gradient-to-b from-[#13382c] via-[#102b22] to-[#0b1f19] p-3.5 text-center shadow-[0_0_32px_rgba(245,196,81,0.35)]">
        <Ps1Screws inset="normal" />

        {/* Заголовок */}
        <div className="ps1-titlebar mb-3 flex items-center justify-between border-[#f5c451]/70 bg-[#0d281f] px-3 py-2">
          <span
            data-testid="ny-welcome-title"
            className="font-pixel text-[10px] tracking-wide text-[#fde68a] uppercase"
          >
            С НОВЫМ ГОДОМ! 🎄
          </span>
          <span className="font-pixel text-[8px] text-[#86efac] tabular-nums">
            {step + 1} / 3
          </span>
        </div>

        {/* ШАГ 1: Новогодние наряды («Пряничная пижама» + «Новогодний зелёный свитер») */}
        {step === 0 && (
          <div data-testid="ny-welcome-step-1" className="animate-sheet-up">
            <div className="font-pixel-body text-[11px] font-bold tracking-wide text-[#86efac] uppercase">
              ПОДАРОК #1 · ПРАЗДНИЧНЫЙ ГАРДЕРОБ
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div className="ps1-lcd flex flex-col items-center border-[#f5c451]/55 p-2">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden">
                  <img
                    src={ASSETS.items.xmas_pajama}
                    alt="Пряничная пижама"
                    draggable={false}
                    style={{imageRendering: 'pixelated'}}
                    className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]"
                  />
                </div>
                <span className="mt-1 font-pixel-body text-[11.5px] leading-tight font-bold text-[#fef3c7]">
                  Пряничная пижама
                </span>
              </div>

              <div className="ps1-lcd flex flex-col items-center border-[#34d399]/55 p-2">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden">
                  <img
                    src={ASSETS.items.xmas_sweater}
                    alt="Новогодний зелёный свитер"
                    draggable={false}
                    style={{imageRendering: 'pixelated'}}
                    className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]"
                  />
                </div>
                <span className="mt-1 font-pixel-body text-[11.5px] leading-tight font-bold text-[#d1fae5]">
                  Новогодний свитер
                </span>
              </div>
            </div>

            <p className="mt-3 font-pixel-body text-[12.5px] leading-snug text-[#ecfdf5]">
              Два уютных новогодних образа уже ждут в твоём Шкафу — можно сразу наряжать котёнка! ❄️✨
            </p>
          </div>
        )}

        {/* ШАГ 2: Бордовый Thrasher Racing — крупный спрайт + особая подпись */}
        {step === 1 && (
          <div data-testid="ny-welcome-step-2" className="animate-sheet-up">
            <div className="font-pixel-body text-[11px] font-bold tracking-wide text-[#fde047] uppercase">
              ПОДАРОК #2 · ОСОБЕННЫЙ СЮРПРИЗ 🔥
            </div>

            <div className="ps1-lcd ps1-rarity-legendary mx-auto mt-2.5 flex h-[176px] w-[176px] items-center justify-center overflow-hidden p-2 shadow-[0_0_24px_rgba(251,191,36,0.38)]">
              <img
                src={PS2_STATIC_ASSETS.catThrasher}
                alt="Бордовый Thrasher Racing"
                draggable={false}
                style={{imageRendering: 'pixelated'}}
                className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
              />
            </div>

            <h3 className="mt-3 font-pixel-body text-[16px] font-extrabold text-[#fef08a]">
              Бордовый Thrasher Racing
            </h3>
            <p
              data-testid="ny-thrasher-quote"
              className="ps1-lcd mt-2 border-[#f472b6]/55 px-3 py-2 font-pixel-body text-[13px] leading-snug font-bold text-[#fdf2f8]"
            >
              «Такой же как у тебя, только для котёнка!»
            </p>
          </div>
        )}

        {/* ШАГ 3: Напоминание о 3 подарочных коробках под ёлкой в комнате (без дублирования кейсов!) */}
        {step === 2 && (
          <div data-testid="ny-welcome-step-3" className="animate-sheet-up">
            <div className="font-pixel-body text-[11px] font-bold tracking-wide text-[#fde68a] uppercase">
              ПОДАРОК #3 · ПОД ЁЛКОЙ В КОМНАТЕ 🎁
            </div>

            <div className="ps1-lcd mt-2.5 flex items-center justify-center gap-4 border-[#f5c451]/55 py-4 text-4xl">
              <span className="animate-bounce" style={{animationDelay: '0ms'}}>
                🎁
              </span>
              <span className="animate-bounce" style={{animationDelay: '180ms'}}>
                🎄
              </span>
              <span className="animate-bounce" style={{animationDelay: '360ms'}}>
                👑
              </span>
            </div>

            <h3 className="mt-3 font-pixel-body text-[15px] font-extrabold text-[#fef3c7]">
              3 подарочные коробки уже ждут!
            </h3>
            <p className="mt-1.5 font-pixel-body text-[12.5px] leading-snug text-[#d1fae5]">
              Загляни под ёлочку в комнате и нажми на кнопку новогодних подарков — внутри спрятаны
              твои 5 обычных и 2 легендарных кейса! ✨
            </p>
          </div>
        )}

        {/* Прогресс-точки + кнопка ДАЛЬШЕ → / В КОМНАТУ! */}
        <div className="mt-4 flex flex-col items-center gap-2.5">
          <div className="flex items-center gap-2" aria-hidden="true">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-2 w-6 rounded-[2px] border border-[#071612] transition-colors ${
                  idx <= step ? 'bg-[#fde047] shadow-[0_0_8px_rgba(253,224,71,0.7)]' : 'bg-[#194235]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            data-testid={step < 2 ? 'ny-welcome-next-btn' : 'ny-welcome-finish-btn'}
            onClick={handleNext}
            className="ps1-btn-primary relative flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2.5 font-pixel text-[10px] tracking-wide text-white uppercase active:translate-y-[1px]"
          >
            <Ps1Screws inset="tight" />
            <span>{step < 2 ? 'ДАЛЬШЕ →' : 'В КОМНАТУ! 🎄'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
