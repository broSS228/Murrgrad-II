import React, {Suspense, lazy, useCallback, useEffect, useState} from 'react';
import {ArrowLeft, BatteryLow, Gamepad2, Zap} from 'lucide-react';
import {PS2_STATIC_ASSETS} from '../../config/assets';
import {
  ARKANOID_ENERGY_COST,
  NEON_RIDER_ENERGY_COST,
  SUIKA_ENERGY_COST,
  type ArcadeGameId,
} from '../../game/stage2Logic';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import type {ArcadeLiveHud} from '../games/NeonArkanoidGame';
import {March8TulipSpot} from '../March8TulipSpot';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

const NeonArkanoidGame = lazy(() =>
  import('../games/NeonArkanoidGame').then((m) => ({default: m.NeonArkanoidGame})),
);
const NeonRiderGame = lazy(() =>
  import('../games/NeonRiderGame').then((m) => ({default: m.NeonRiderGame})),
);
const SuikaFoodGame = lazy(() =>
  import('../games/SuikaFoodGame').then((m) => ({default: m.SuikaFoodGame})),
);

const SUIKA_TIER_SHORT_NAMES = [
  'Чупа',
  'Haribo',
  'Pocky',
  "Lay's",
  'Milka',
  'Фри',
  'Сыр',
  'Энерг.',
  'Бургер',
  'Пельмени',
] as const;

interface GamesSheetProps {
  isOpen: boolean;
  onClose: () => void;
  isShaking?: boolean;
}

type ActiveGame = 'menu' | ArcadeGameId;

export const GamesSheet: React.FC<GamesSheetProps> = ({isOpen, onClose, isShaking = false}) => {
  const {state, startArcadeGame} = useGameStore();
  const [activeGame, setActiveGame] = useState<ActiveGame>('menu');
  const [energyWarning, setEnergyWarning] = useState<string | null>(null);
  const [liveHud, setLiveHud] = useState<ArcadeLiveHud>({score: 0, coinsEarned: 0});

  const energy = Number(state.stats.energy);
  const minEnergyCost = Math.min(
    NEON_RIDER_ENERGY_COST,
    ARKANOID_ENERGY_COST,
    SUIKA_ENERGY_COST,
  );
  const maxEnergyCost = Math.max(
    NEON_RIDER_ENERGY_COST,
    ARKANOID_ENERGY_COST,
    SUIKA_ENERGY_COST,
  );

  useEffect(() => {
    if (!isOpen || energy >= maxEnergyCost) {
      setEnergyWarning(null);
    }
    if (!isOpen) {
      setActiveGame('menu');
      setLiveHud({score: 0, coinsEarned: 0});
    }
  }, [isOpen, energy, maxEnergyCost]);

  const handleHudChange = useCallback((next: ArcadeLiveHud) => {
    setLiveHud((prev) =>
      prev.score === next.score && prev.coinsEarned === next.coinsEarned ? prev : next,
    );
  }, []);

  if (!isOpen) return null;

  const sfx = state.preferences.soundEnabled;

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    setActiveGame('menu');
    setEnergyWarning(null);
    setLiveHud({score: 0, coinsEarned: 0});
    onClose();
  };

  const handleBackToMenu = () => {
    soundEngine.playUiBack(sfx);
    setActiveGame('menu');
    setEnergyWarning(null);
    setLiveHud({score: 0, coinsEarned: 0});
  };

  const launchGame = (game: ArcadeGameId): boolean => {
    const ok = startArcadeGame(game);
    if (!ok) {
      soundEngine.playUiBack(sfx);
      setEnergyWarning('Котёнок устал — покорми или уложи спать!');
      if (activeGame !== 'menu') {
        setActiveGame('menu');
      }
      return false;
    }
    soundEngine.playUiConfirm(sfx);
    setEnergyWarning(null);
    setLiveHud({score: 0, coinsEarned: 0});
    setActiveGame(game);
    return true;
  };

  const headerTitle =
    activeGame === 'neon_rider'
      ? 'НЕОН-РАЙДЕР 99'
      : activeGame === 'neon_arkanoid'
        ? 'НЕОН-АРКАНОИД 99'
        : activeGame === 'suika_food'
          ? 'СУИКА: ВКУСНЯШКИ 99'
          : 'PS1 ARCADE';

  const activeBestScore =
    activeGame === 'neon_rider'
      ? state.gameStats.bestNeonRiderScore
      : activeGame === 'neon_arkanoid'
        ? state.gameStats.bestArkanoidScore
        : activeGame === 'suika_food'
          ? state.gameStats.bestSuikaScore
          : 0;

  const canPlayNeon = energy >= NEON_RIDER_ENERGY_COST;
  const canPlayArkanoid = energy >= ARKANOID_ENERGY_COST;
  const canPlaySuika = energy >= SUIKA_ENERGY_COST;
  const showTiredWarning =
    energy < minEnergyCost || (energyWarning !== null && energy < maxEnergyCost);

  const isPlayingGame = activeGame !== 'menu';
  const bestSuikaTierShortName =
    state.gameStats.suikaMaxTier >= 0
      ? SUIKA_TIER_SHORT_NAMES[Math.min(9, state.gameStats.suikaMaxTier)]
      : null;

  return (
    <div
      data-testid="games-arcade-sheet"
      data-arcade-fullscreen={isPlayingGame ? 'true' : 'false'}
      className={
        isPlayingGame
          ? 'absolute inset-0 z-[70] flex flex-col bg-[#090412] px-1.5 pt-[max(env(safe-area-inset-top),28px)] pb-[max(env(safe-area-inset-bottom),10px)] min-[500px]:pt-[42px]'
          : 'absolute inset-0 z-40 flex flex-col justify-end bg-[#090412]/72 px-1.5 pt-[max(env(safe-area-inset-top),28px)] min-[500px]:pt-[42px]'
      }
      role="dialog"
      aria-modal="true"
      aria-label="PS1 ARCADE — Игры Муррграда"
      onClick={!isPlayingGame ? handleClose : undefined}
    >
      <div
        className={
          isPlayingGame
            ? `ps1-window flex h-full max-h-full w-full flex-col p-2 ${
                isShaking ? 'ps1-dualshock-shake' : ''
              }`
            : 'ps1-window animate-sheet-up flex h-[min(90dvh,100%)] max-h-full w-full flex-col p-2.5 pb-[calc(14px+var(--safe-bottom))]'
        }
        onClick={(e) => e.stopPropagation()}
      >
        <Ps1Screws inset="normal" />

        {/* Рельефная консольная шапка */}
        <div className="ps1-titlebar mb-2 flex shrink-0 items-center justify-between gap-1.5 px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {isPlayingGame ? (
              <button
                type="button"
                data-testid="arcade-header-back-btn"
                onClick={handleBackToMenu}
                aria-label="Назад в зал игр"
                className="ps1-btn relative z-30 pointer-events-auto flex h-8 shrink-0 items-center gap-1 px-2 font-pixel text-[7.5px] text-[#f5eeff]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#f5eeff]" />
                <span>НАЗАД</span>
              </button>
            ) : (
              <PixelIcon name="games" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
            )}
            <h2 className="font-pixel truncate text-[9.5px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
              {headerTitle}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isPlayingGame && (
              <>
                <div className="ps1-lcd flex h-8 items-center gap-1 px-2">
                  <Zap className="h-3.5 w-3.5 text-[#38bdf8]" aria-hidden="true" />
                  <span className="font-pixel text-[10px] leading-none text-[#7dd3fc] tabular-nums">
                    {energy}
                  </span>
                </div>
                <div className="ps1-lcd flex h-8 items-center gap-1 px-2">
                  <MurrCoinIcon className="h-3.5 w-3.5" />
                  <span className="font-pixel text-[10px] leading-none text-[#fde047] tabular-nums">
                    {state.economy.coins}
                  </span>
                </div>
              </>
            )}
            <button
              type="button"
              data-testid="games-close-btn"
              onClick={handleClose}
              aria-label="Закрыть зал игр"
              className="ps1-btn relative z-30 pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center text-[#f5eeff]"
            >
              <PixelIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Компактная строка статуса активной игры (Счёт · Рекорд · Монеты) */}
        {isPlayingGame && (
          <div
            data-testid="arcade-active-stats-bar"
            className="ps1-lcd mb-1.5 flex shrink-0 items-center justify-between gap-2 px-2.5 py-1 font-pixel-body text-[11px] font-bold tabular-nums"
          >
            <span className="text-[#e9ddff]">
              Счёт: <span className="text-white">{liveHud.score}</span>
            </span>
            <span className="text-[#cbb8eb]">
              Рекорд: <span className="text-[#fde047]">{Math.max(activeBestScore, liveHud.score)}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#86efac]">
              +{liveHud.coinsEarned}
              <MurrCoinIcon className="h-3.5 w-3.5" />
            </span>
          </div>
        )}

        {/* Меню 3 PS1 аркад */}
        {activeGame === 'menu' && (
          <div className="soft-scroll flex-1 space-y-2.5 overflow-y-auto px-0.5 pt-0.5 pb-16">
            {showTiredWarning && (
              <div
                role="status"
                data-testid="arcade-tired-warning"
                className="ps1-lcd flex items-center gap-2.5 border-[#fb7185] px-3 py-2.5 font-pixel-body text-[12px] font-bold text-[#fda4af]"
              >
                <BatteryLow className="h-5 w-5 shrink-0" />
                <span>{energyWarning ?? 'Котёнок устал — покорми или уложи спать!'}</span>
              </div>
            )}

            {/* 1. НЕОН-РАЙДЕР 99 (БЕЗ ИЗМЕНЕНИЙ) */}
            <div
              data-testid="arcade-card-neon-rider"
              className="ps1-slot ps1-rarity-epic p-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="ps1-module flex h-12 w-12 shrink-0 items-center justify-center text-2xl">
                    🏎️
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-pixel text-[9.5px] leading-snug text-white">
                      НЕОН-РАЙДЕР 99
                    </h3>
                    <p className="mt-1 font-pixel-body text-[12px] leading-snug text-[#cbb8eb]">
                      Псевдо-3D неоновая трасса в духе OutRun! Свайпай по полосам, прыгай через
                      барьеры и лови пельмени-бустеры.
                    </p>
                  </div>
                </div>
                <span className="ps1-lcd shrink-0 px-1.5 py-1 font-pixel text-[8px] text-[#7dd3fc]">
                  -{NEON_RIDER_ENERGY_COST} ⚡
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="font-pixel-body text-[11.5px] font-bold text-[#e9d5ff] tabular-nums">
                  Рекорд: <span className="text-[#fde047]">{state.gameStats.bestNeonRiderScore}</span>
                </div>
                <button
                  type="button"
                  data-testid="play-neon-rider-btn"
                  onClick={() => launchGame('neon_rider')}
                  className={`flex min-h-[38px] items-center gap-1.5 px-4 font-pixel-body text-[12px] font-bold uppercase ${
                    canPlayNeon ? 'ps1-btn-primary text-white' : 'ps1-btn text-[#cbb8eb]'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Играть
                </button>
              </div>
            </div>

            {/* 2. НЕОН-АРКАНОИД 99 */}
            <div
              data-testid="arcade-card-arkanoid"
              className="ps1-slot ps1-rarity-rare p-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="ps1-module flex h-12 w-12 shrink-0 items-center justify-center text-2xl">
                    🧱
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-pixel text-[9.5px] leading-snug text-white">
                      НЕОН-АРКАНОИД 99
                    </h3>
                    <p className="mt-1 font-pixel-body text-[12px] leading-snug text-[#cbb8eb]">
                      Разбивай неоновые PS1-блоки, лови бонусы x3, WIDE и LASER и проходи волны с
                      комбо!
                    </p>
                  </div>
                </div>
                <span className="ps1-lcd shrink-0 px-1.5 py-1 font-pixel text-[8px] text-[#7dd3fc]">
                  -{ARKANOID_ENERGY_COST} ⚡
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="font-pixel-body text-[11.5px] font-bold text-[#e9d5ff] tabular-nums">
                  Рекорд: <span className="text-[#fde047]">{state.gameStats.bestArkanoidScore}</span>
                  {state.gameStats.arkanoidBestWave > 0 && (
                    <>
                      {' '}
                      · Волна:{' '}
                      <span className="text-[#7dd3fc]">{state.gameStats.arkanoidBestWave}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="play-arkanoid-btn"
                  onClick={() => launchGame('neon_arkanoid')}
                  className={`flex min-h-[38px] items-center gap-1.5 px-4 font-pixel-body text-[12px] font-bold uppercase ${
                    canPlayArkanoid ? 'ps1-btn-primary text-white' : 'ps1-btn text-[#cbb8eb]'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Играть
                </button>
              </div>
            </div>

            {/* 3. СУИКА: ВКУСНЯШКИ 99 */}
            <div
              data-testid="arcade-card-suika"
              className="ps1-slot ps1-rarity-legendary p-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="ps1-module flex h-12 w-12 shrink-0 items-center justify-center p-1">
                    <img
                      src={PS2_STATIC_ASSETS.foodPelmeniSourcream}
                      alt="Пельмешки со сметаной"
                      className="h-10 w-10 object-contain [image-rendering:pixelated]"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-pixel text-[9.5px] leading-snug text-white">
                      СУИКА: ВКУСНЯШКИ 99
                    </h3>
                    <p className="mt-1 font-pixel-body text-[12px] leading-snug text-[#cbb8eb]">
                      Бросай и объединяй 3D-вкусняшки из холодильника — дойди от Чупа-чупса до
                      Пельмешек со сметаной!
                    </p>
                  </div>
                </div>
                <span className="ps1-lcd shrink-0 px-1.5 py-1 font-pixel text-[8px] text-[#7dd3fc]">
                  -{SUIKA_ENERGY_COST} ⚡
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="font-pixel-body text-[11.5px] font-bold text-[#e9d5ff] tabular-nums">
                  Рекорд: <span className="text-[#fde047]">{state.gameStats.bestSuikaScore}</span>
                  {bestSuikaTierShortName && (
                    <>
                      {' '}
                      · <span className="text-[#f0abfc]">{bestSuikaTierShortName}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="play-suika-btn"
                  onClick={() => launchGame('suika_food')}
                  className={`flex min-h-[38px] items-center gap-1.5 px-4 font-pixel-body text-[12px] font-bold uppercase ${
                    canPlaySuika ? 'ps1-btn-primary text-white' : 'ps1-btn text-[#cbb8eb]'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Играть
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Спрятанный весенний тюльпан квеста 8 Марта в углу зала PS1 ARCADE (не поверх игр!) */}
        {activeGame === 'menu' && (
          <March8TulipSpot
            tulipId="arcade_hall"
            className="bottom-[calc(82px+var(--safe-bottom))] left-3 z-30"
            sizeClass="h-10 w-10"
          />
        )}

        <Suspense
          fallback={
            <div className="ps1-lcd flex flex-1 items-center justify-center font-pixel text-[9px] text-[#e9d5ff]">
              ЗАГРУЗКА КАРТРИДЖА...
            </div>
          }
        >
          {activeGame === 'neon_rider' && (
            <NeonRiderGame
              onBackToMenu={handleBackToMenu}
              onPlayAgain={() => launchGame('neon_rider')}
              onHudChange={handleHudChange}
            />
          )}

          {activeGame === 'neon_arkanoid' && (
            <NeonArkanoidGame
              onBackToMenu={handleBackToMenu}
              onPlayAgain={() => launchGame('neon_arkanoid')}
              onHudChange={handleHudChange}
            />
          )}

          {activeGame === 'suika_food' && (
            <SuikaFoodGame
              onBackToMenu={handleBackToMenu}
              onPlayAgain={() => launchGame('suika_food')}
              onHudChange={handleHudChange}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
};
