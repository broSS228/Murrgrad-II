import React, {useRef} from 'react';
import {recordDebugTap} from '../config/debug';
import {ROOMS} from '../data/gameContent';
import {useGameStoreShallow} from '../store/useGameStore';
import {soundEngine} from '../utils/soundEngine';
import {MurrCoinIcon} from './MurrCoinIcon';
import {PixelIcon, Ps1Screws, type PixelIconName} from './ui/Ps1Hardware';

interface LedStatModuleProps {
  label: string;
  value: number;
  iconName: PixelIconName;
  iconColorClass: string;
  ledLitClass: string;
  lowAlert?: boolean;
}

const LED_SEGMENTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const LedStatModule: React.FC<LedStatModuleProps> = ({
  label,
  value,
  iconName,
  iconColorClass,
  ledLitClass,
  lowAlert,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const litCount = clamped === 0 ? 0 : Math.max(1, Math.round(clamped / 10));

  return (
    <div
      aria-label={`${label}: ${clamped}%`}
      className="ps1-module flex min-w-0 flex-1 flex-col gap-[3px] px-1.5 pt-[5px] pb-[5px]"
    >
      <Ps1Screws inset="tight" />
      <div className="flex items-center justify-between gap-1 px-0.5 leading-none">
        <PixelIcon name={iconName} className={`h-3 w-3 shrink-0 ${iconColorClass}`} />
        <span
          className={`font-pixel-body text-[11px] leading-none font-bold tabular-nums ${
            lowAlert ? 'text-[#fda4af]' : 'text-[#efe6ff]'
          }`}
        >
          {clamped}/100
        </span>
      </div>
      {/* Утопленный чёрный LCD-слот с 10 сегментами светодиодной шкалы */}
      <div className="ps1-lcd grid h-[10px] w-full grid-cols-10 gap-[1.5px] p-[2px]">
        {LED_SEGMENTS.map((seg) => {
          const isLit = seg < litCount;
          return (
            <span
              key={seg}
              className={`h-full w-full rounded-[1px] transition-colors duration-200 ${
                isLit ? ledLitClass : 'bg-white/[0.08]'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};

export const TopHud: React.FC = () => {
  const {
    stats,
    coins,
    friendshipLevel,
    streakDays,
    activeRoom,
    sfx,
    incomeMultiplier,
    resolvedTheme,
    switchRoom,
    toggleDayNight,
    toggleSound,
    openDebugAuth,
    isMusicOpen,
    setIsMusicOpen,
    isMusicPlaying,
    isSettingsOpen,
    setIsSettingsOpen,
    activeEventTheme,
  } = useGameStoreShallow((s) => ({
    stats: s.state.stats,
    coins: s.state.economy.coins,
    friendshipLevel: s.state.progression.friendshipLevel,
    streakDays: s.state.progression.streakDays,
    activeRoom: s.state.preferences.activeRoom,
    sfx: s.state.preferences.soundEnabled,
    incomeMultiplier: s.incomeMultiplier,
    resolvedTheme: s.resolvedTheme,
    switchRoom: s.switchRoom,
    toggleDayNight: s.toggleDayNight,
    toggleSound: s.toggleSound,
    openDebugAuth: s.openDebugAuth,
    isMusicOpen: s.isMusicOpen,
    setIsMusicOpen: s.setIsMusicOpen,
    isMusicPlaying: s.isMusicPlaying,
    isSettingsOpen: s.isSettingsOpen,
    setIsSettingsOpen: s.setIsSettingsOpen,
    activeEventTheme: s.activeEventTheme,
  }));

  const isNewYear = activeEventTheme === 'newyear';
  const isValentine = activeEventTheme === 'valentine';
  const isMarch8 = activeEventTheme === 'march8';

  const tapStampsRef = useRef<number[]>([]);

  const handleSecretBadgeTap = () => {
    const res = recordDebugTap(tapStampsRef.current, Date.now());
    tapStampsRef.current = res.nextTimestamps;
    if (res.unlocked) {
      soundEngine.playUiConfirm(sfx);
      openDebugAuth();
    }
  };

  const currentRoom = ROOMS[activeRoom];
  const nextRoomKey = activeRoom === 'marina' ? 'catboy' : 'marina';
  const nextRoom = ROOMS[nextRoomKey];

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-1.5 px-2 pt-[max(8px,var(--safe-top))] min-[500px]:pt-8">
      {/* СТРОКА 1: Парящие модули — Комната + LCD-баланс + 4 аппаратные кнопки */}
      <div className="pointer-events-auto flex w-full items-center gap-1.5">
        {/* Парящий модуль выбора комнаты (без обрезки многоточием) */}
        <button
          type="button"
          data-testid="room-switcher-btn"
          onClick={() => {
            soundEngine.playUiTick(sfx);
            switchRoom();
          }}
          aria-label={`Переключить комнату. Сейчас: ${currentRoom.title}. Перейти в: ${nextRoom.title}`}
          className="ps1-btn flex h-[34px] min-w-0 flex-1 items-center justify-between gap-1 px-2 text-left"
        >
          <Ps1Screws inset="tight" />
          <span className="font-pixel-body text-[11px] leading-none font-bold tracking-[-0.03em] whitespace-nowrap text-[#faf5ff] uppercase drop-shadow-[0_1px_0_#090410]">
            {activeRoom === 'marina' ? 'Комната Марины' : 'У Кошкомальчика'}
          </span>
          <PixelIcon
            name="swap"
            className={`h-3.5 w-3.5 shrink-0 ${
              isNewYear
                ? 'text-[#f5c451]'
                : isValentine
                  ? 'text-[#ff9ad5]'
                  : isMarch8
                    ? 'text-[#66f2ce]'
                    : 'text-[#e879f9]'
            }`}
          />
        </button>

        {/* Парящий модуль баланса с утопленным LCD-экранчиком */}
        <div
          aria-label={`Мурр-коины: ${coins}`}
          className="ps1-module flex h-[34px] shrink-0 items-center px-[5px]"
        >
          <Ps1Screws inset="tight" />
          <div className="ps1-lcd flex h-[24px] items-center gap-1 px-1.5">
            <MurrCoinIcon className="h-[13px] w-[13px]" />
            <span className="font-pixel text-[10px] leading-none text-[#fde047] tabular-nums drop-shadow-[0_0_6px_rgba(253,224,71,0.45)]">
              {coins}
            </span>
          </div>
        </div>

        {/* 4 компактные квадратные 3D-кнопки: плеер, звук, день/ночь, настройки */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (isMusicOpen) {
                soundEngine.playUiBack(sfx);
              } else {
                soundEngine.playUiTick(sfx);
              }
              setIsMusicOpen(!isMusicOpen);
            }}
            aria-label={isMusicOpen ? 'Закрыть музыкальный плеер' : 'Открыть музыкальный плеер'}
            className={`flex h-[34px] w-[31px] items-center justify-center ${
              isMusicOpen || isMusicPlaying ? 'ps1-btn-active' : 'ps1-btn'
            }`}
          >
            <PixelIcon
              name="music"
              className={`h-3.5 w-3.5 ${
                isMusicOpen || isMusicPlaying
                  ? isNewYear
                    ? 'text-[#f5c451]'
                    : isValentine
                      ? 'text-[#ff69b4]'
                      : isMarch8
                        ? 'text-[#ff8fb8]'
                        : 'text-[#f0abfc]'
                  : isValentine
                    ? 'text-[#ffd1eb]'
                    : isMarch8
                      ? 'text-[#d1faee]'
                      : 'text-[#efe6ff]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              if (!sfx) {
                soundEngine.playUiConfirm(true);
              }
              toggleSound();
            }}
            aria-label={sfx ? 'Выключить звуки' : 'Включить звуки'}
            className="ps1-btn flex h-[34px] w-[31px] items-center justify-center"
          >
            <PixelIcon
              name={sfx ? 'soundOn' : 'soundOff'}
              className={`h-3.5 w-3.5 ${
                sfx
                  ? isNewYear
                    ? 'text-[#fff6dd]'
                    : isValentine
                      ? 'text-[#ffd1eb]'
                      : isMarch8
                        ? 'text-[#d1faee]'
                        : 'text-[#efe6ff]'
                  : 'text-[#9d88bd]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiTick(sfx);
              toggleDayNight();
            }}
            aria-label={
              resolvedTheme === 'night'
                ? 'Переключить на дневную атмосферу'
                : 'Переключить на ночную атмосферу'
            }
            className="ps1-btn flex h-[34px] w-[31px] items-center justify-center"
          >
            <PixelIcon
              name={resolvedTheme === 'night' ? 'sun' : 'moon'}
              className={`h-3.5 w-3.5 ${
                resolvedTheme === 'night'
                  ? 'text-[#fde047]'
                  : isNewYear
                    ? 'text-[#f5c451]'
                    : isValentine
                      ? 'text-[#ff9ad5]'
                      : isMarch8
                        ? 'text-[#66f2ce]'
                        : 'text-[#d8b4fe]'
              }`}
            />
          </button>

          <button
            type="button"
            data-testid="settings-btn"
            onClick={() => {
              if (isSettingsOpen) {
                soundEngine.playUiBack(sfx);
              } else {
                soundEngine.playUiTick(sfx);
              }
              setIsSettingsOpen(!isSettingsOpen);
            }}
            aria-label={isSettingsOpen ? 'Закрыть настройки' : 'Открыть настройки'}
            aria-expanded={isSettingsOpen}
            className={`flex h-[34px] w-[31px] items-center justify-center ${
              isSettingsOpen ? 'ps1-btn-active' : 'ps1-btn'
            }`}
          >
            <PixelIcon
              name="settings"
              className={`h-3.5 w-3.5 ${
                isSettingsOpen
                  ? isNewYear
                    ? 'text-[#ffe082]'
                    : isValentine
                      ? 'text-[#ffd1eb]'
                      : isMarch8
                        ? 'text-[#ff8fb8]'
                        : 'text-[#f5d0fe]'
                  : isNewYear
                    ? 'text-[#fff6dd]'
                    : isValentine
                      ? 'text-[#ffd1eb]'
                      : isMarch8
                        ? 'text-[#d1faee]'
                        : 'text-[#efe6ff]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* СТРОКА 2: 3 раздельных парящих модуля статов (10-сегментные LED) + модуль Уровень/Множитель/Стрик */}
      <div className="pointer-events-auto flex w-full items-stretch gap-1">
        <LedStatModule
          label="Сытость"
          value={stats.hunger}
          iconName="hunger"
          iconColorClass="text-[#fb7185]"
          ledLitClass="bg-[#fb7185] shadow-[0_0_5px_rgba(251,113,133,0.85)]"
          lowAlert={stats.hunger < 20}
        />

        <LedStatModule
          label="Настроение"
          value={stats.mood}
          iconName="mood"
          iconColorClass="text-[#d946ef]"
          ledLitClass="bg-[#c084fc] shadow-[0_0_5px_rgba(192,132,252,0.85)]"
          lowAlert={stats.mood < 20}
        />

        <LedStatModule
          label="Энергия"
          value={stats.energy}
          iconName="energy"
          iconColorClass="text-[#38bdf8]"
          ledLitClass="bg-[#38bdf8] shadow-[0_0_5px_rgba(56,189,248,0.85)]"
        />

        {/* Парящий модуль уровня, множителя дохода и стрика (скрытый триггер дебага: 7 тапов за 4 сек) */}
        <div
          data-testid="hud-level-streak-badge"
          onClick={handleSecretBadgeTap}
          title={`Множитель игр и кликов: ×${incomeMultiplier.toFixed(2)} (макс. ×2.00)`}
          aria-label={`Уровень дружбы ${friendshipLevel}, множитель игр и кликов ×${incomeMultiplier.toFixed(2)} (макс. ×2.00), стрик ${streakDays} дн.`}
          className="ps1-module pointer-events-auto relative z-50 flex shrink-0 select-none items-center px-[4px]"
        >
          <Ps1Screws inset="tight" />
          <div className="ps1-lcd flex h-[28px] flex-col items-center justify-center gap-[2px] px-1.5 tabular-nums">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-0.5 font-pixel text-[9px] leading-none ${
                  isNewYear
                    ? 'text-[#f5c451]'
                    : isValentine
                      ? 'text-[#ff9ad5]'
                      : isMarch8
                        ? 'text-[#66f2ce]'
                        : 'text-[#e879f9]'
                }`}
              >
                <PixelIcon
                  name="star"
                  className={`h-2.5 w-2.5 ${
                    isNewYear
                      ? 'text-[#ffe082]'
                      : isValentine
                        ? 'text-[#ffd1eb]'
                        : isMarch8
                          ? 'text-[#ff8fb8]'
                          : 'text-[#f0abfc]'
                  }`}
                />
                {friendshipLevel}
              </span>
              <span className="inline-flex items-center gap-0.5 font-pixel text-[9px] leading-none text-[#fdba74]">
                <PixelIcon name="flame" className="h-2.5 w-2.5 text-[#fb923c]" />
                {streakDays}
              </span>
            </div>
            <span
              data-testid="hud-income-multiplier"
              className="font-pixel text-[7.5px] leading-none text-[#fde047] drop-shadow-[0_0_4px_rgba(253,224,71,0.45)]"
            >
              ×{incomeMultiplier.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
