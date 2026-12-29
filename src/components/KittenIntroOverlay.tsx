import React, {useEffect, useMemo, useRef, useState} from 'react';
import {PS2_STATIC_ASSETS} from '../config/assets';
import {useGameStore} from '../store/useGameStore';
import {soundEngine} from '../utils/soundEngine';
import {Ps1Screws} from './ui/Ps1Hardware';

const INTRO_STARS = Array.from({length: 28}, (_, i) => ({
  id: i,
  left: `${((i * 37 + 11) % 92) + 4}%`,
  top: `${((i * 29 + 7) % 86) + 5}%`,
  size: i % 3 === 0 ? 3 : 2,
  delay: `${(i % 7) * 0.28}s`,
  color: i % 4 === 0 ? '#fde047' : i % 3 === 0 ? '#f0abfc' : '#e0f2fe',
}));

const SPARKLE_POINTS = [
  {x: '24%', y: '34%', delay: '0.35s', char: '✦', color: '#fde047'},
  {x: '74%', y: '31%', delay: '0.55s', char: '✧', color: '#f0abfc'},
  {x: '19%', y: '56%', delay: '0.75s', char: '✦', color: '#67e8f9'},
  {x: '79%', y: '53%', delay: '0.45s', char: '✦', color: '#fde047'},
  {x: '32%', y: '24%', delay: '0.9s', char: '✧', color: '#c4b5fd'},
  {x: '68%', y: '23%', delay: '0.65s', char: '✦', color: '#f9a8d4'},
] as const;

export const KittenIntroOverlay: React.FC = () => {
  const {state, completeIntro} = useGameStore();
  const [phase, setPhase] = useState<'beam' | 'reveal' | 'ready'>('beam');
  const submittedRef = useRef<boolean>(false);
  const sfx = state.preferences.soundEnabled;

  useEffect(() => {
    soundEngine.playIntroHologramChord(sfx);
    const t1 = window.setTimeout(() => setPhase('reveal'), 420);
    const t2 = window.setTimeout(() => setPhase('ready'), 1050);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [sfx]);

  const stars = useMemo(() => INTRO_STARS, []);

  const handleMeet = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    soundEngine.playUiConfirm(sfx);
    completeIntro();
  };

  return (
    <div
      data-testid="kitten-intro-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Ваш персональный котёнок"
      className="absolute inset-0 z-[85] flex flex-col items-center justify-between overflow-hidden bg-[#06020f] px-5 pt-[max(44px,var(--safe-top))] pb-[max(36px,var(--safe-bottom))] text-center select-none"
    >
      {/* Тёмный звёздный CRT-фон */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(126,34,206,0.28)_0%,rgba(20,7,42,0.72)_45%,#05020c_85%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 4px)',
        }}
      />

      {/* Мерцающие пиксельные звёзды */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {stars.map((s) => (
          <span
            key={s.id}
            className="animate-twinkle absolute"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              backgroundColor: s.color,
              animationDelay: s.delay,
              boxShadow: `0 0 6px ${s.color}`,
            }}
          />
        ))}
      </div>

      {/* Вертикальный голографический луч сверху */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 mx-auto h-[72%] w-[210px] origin-top bg-[linear-gradient(180deg,rgba(192,132,252,0.52)_0%,rgba(232,121,249,0.26)_42%,rgba(56,189,248,0.16)_78%,transparent_100%)] blur-[1px] transition-all duration-700 ${
          phase === 'beam' ? 'scale-y-75 opacity-75' : 'scale-y-100 opacity-100'
        }`}
        style={{
          clipPath: 'polygon(30% 0%, 70% 0%, 100% 100%, 0% 100%)',
        }}
      />

      {/* Верхняя строка-маркер PS1 */}
      <div className="relative z-10 mt-2 flex flex-col items-center gap-1.5">
        <span className="ps1-lcd inline-block border-[#c084fc]/55 px-2.5 py-1 font-pixel text-[8px] tracking-widest text-[#e9d5ff] uppercase">
          MURRGRAD PS1 · 1999
        </span>
      </div>

      {/* Центральная голограмма котёнка с пиксельными искрами */}
      <div className="relative z-10 flex w-full flex-col items-center justify-center">
        <div className="relative flex h-[238px] w-[238px] items-center justify-center">
          {/* Светящийся голо-диск под лапами */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-3 left-1/2 h-[34px] w-[178px] -translate-x-1/2 rounded-full border-2 border-[#e879f9]/70 bg-[radial-gradient(ellipse_at_center,rgba(232,121,249,0.58)_0%,rgba(126,34,206,0.22)_60%,transparent_100%)] shadow-[0_0_24px_rgba(232,121,249,0.75)] transition-all duration-700 ${
              phase === 'beam' ? 'scale-50 opacity-30' : 'scale-100 opacity-100'
            }`}
          />

          {/* Пиксельные искры вокруг котёнка */}
          {SPARKLE_POINTS.map((sp, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`animate-twinkle pointer-events-none absolute font-pixel text-[14px] transition-opacity duration-500 ${
                phase === 'beam' ? 'opacity-0' : 'opacity-100'
              }`}
              style={{
                left: sp.x,
                top: sp.y,
                color: sp.color,
                animationDelay: sp.delay,
                textShadow: `0 0 10px ${sp.color}`,
              }}
            >
              {sp.char}
            </span>
          ))}

          {/* Проявляющийся в луче котёнок */}
          <img
            src={PS2_STATIC_ASSETS.kittenGinger}
            alt="Ваш персональный котёнок"
            draggable={false}
            style={{imageRendering: 'pixelated'}}
            className={`relative z-10 h-[212px] w-[212px] object-contain drop-shadow-[0_0_24px_rgba(232,121,249,0.65)] transition-all duration-700 ease-out ${
              phase === 'beam'
                ? 'translate-y-4 scale-75 opacity-0 brightness-150'
                : 'translate-y-0 scale-100 opacity-100 brightness-105'
            }`}
          />
        </div>

        {/* Плавное появление главного заголовка */}
        <div
          className={`mt-5 transition-all duration-700 ${
            phase === 'beam' ? 'translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <h1
            data-testid="intro-title"
            className="font-pixel text-[13.5px] leading-relaxed tracking-wider text-white uppercase drop-shadow-[0_0_14px_rgba(232,121,249,0.85)]"
          >
            ВАШ ПЕРСОНАЛЬНЫЙ
            <br />
            <span className="text-[#fde047]">КОТЁНОК</span>
          </h1>
          <p className="mx-auto mt-2.5 max-w-[270px] font-pixel-body text-[12.5px] leading-relaxed text-[#d8c4f4]">
            Он проснулся в Муррграде 1999 года и уже ждёт, когда ты его погладишь 💜
          </p>
        </div>
      </div>

      {/* Нижняя кнопка «ПОЗНАКОМИТЬСЯ 🐾» */}
      <div
        className={`relative z-10 w-full max-w-[290px] transition-all duration-500 ${
          phase === 'ready' ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-90'
        }`}
      >
        <button
          type="button"
          data-testid="intro-meet-kitten-btn"
          onClick={handleMeet}
          className="ps1-btn-primary relative flex min-h-[50px] w-full items-center justify-center gap-2 px-5 py-3 font-pixel text-[10.5px] tracking-wide text-white uppercase shadow-[0_0_24px_rgba(217,70,239,0.55)] active:translate-y-[1px]"
        >
          <Ps1Screws inset="tight" />
          <span>ПОЗНАКОМИТЬСЯ 🐾</span>
        </button>
      </div>
    </div>
  );
};
