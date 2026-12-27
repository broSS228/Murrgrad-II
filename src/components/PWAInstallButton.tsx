import React, {useState} from 'react';
import {Download, Share, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useGameStore} from '../store/useGameStore';
import {soundEngine} from '../utils/soundEngine';
import {PixelIcon, Ps1Screws} from './ui/Ps1Hardware';

export const PWAInstallButton: React.FC = () => {
  const {state} = useGameStore();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const sfx = state.preferences.soundEnabled;

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          soundEngine.playUiConfirm(sfx);
          void install();
        }}
        className="ps1-btn flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2.5 font-pixel-body text-sm font-bold text-[#faf5ff]"
      >
        <Ps1Screws inset="tight" />
        <Download className="h-4 w-4 text-[#f0abfc]" aria-hidden="true" />
        <span>Установить «Муррград» на экран</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          soundEngine.playUiTick(sfx);
          setShowIOSGuide(true);
        }}
        className="ps1-btn flex min-h-[46px] w-full items-center justify-center gap-2 px-4 py-2.5 font-pixel-body text-sm font-bold text-[#faf5ff]"
      >
        <Ps1Screws inset="tight" />
        <Smartphone className="h-4 w-4 text-[#f0abfc]" aria-hidden="true" />
        <span>{isIOS ? 'Добавить на экран iPhone' : 'Как установить на iPhone'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090412]/78 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Установка на экран iPhone"
          onClick={() => {
            soundEngine.playUiBack(sfx);
            setShowIOSGuide(false);
          }}
        >
          <div
            className="ps1-window w-full max-w-[340px] p-3 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <Ps1Screws inset="normal" />
            <div className="ps1-titlebar mb-3 flex items-center justify-between px-2.5 py-2">
              <h3 className="font-pixel text-[10px] text-white uppercase">НА ЭКРАН «ДОМОЙ»</h3>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiBack(sfx);
                  setShowIOSGuide(false);
                }}
                aria-label="Закрыть инструкцию"
                className="ps1-btn flex h-7 w-7 items-center justify-center"
              >
                <PixelIcon name="close" className="h-3 w-3" />
              </button>
            </div>

            <ol className="ps1-lcd space-y-2.5 p-3 font-pixel-body text-[13px] leading-relaxed font-medium text-[#e9ddff]">
              <li className="flex items-start gap-2">
                <span className="font-pixel text-[10px] text-[#f0abfc]">1.</span>
                <span>
                  Открой игру в Safari и нажми кнопку{' '}
                  <strong className="inline-flex items-center gap-1 text-white">
                    Поделиться <Share className="inline h-3.5 w-3.5" aria-hidden="true" />
                  </strong>{' '}
                  внизу экрана.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-pixel text-[10px] text-[#f0abfc]">2.</span>
                <span>
                  Пролистай вниз и выбери{' '}
                  <strong className="text-white">«На экран „Домой“»</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-pixel text-[10px] text-[#f0abfc]">3.</span>
                <span>Запускай «Муррград» как полноценное приложение без рамок браузера 💜</span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiConfirm(sfx);
                setShowIOSGuide(false);
              }}
              className="ps1-btn-primary mt-3 flex min-h-[44px] w-full items-center justify-center font-pixel-body text-[13px] font-bold text-white uppercase"
            >
              <Ps1Screws inset="tight" />
              Понятно 💜
            </button>
          </div>
        </div>
      )}
    </>
  );
};
