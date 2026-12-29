import React, {useEffect, useMemo, useState} from 'react';
import {BED_SPOTS, MARCH8_TULIP_IMAGE, VALENTINE_BOX_IMAGE} from '../config/assets';
import {MARCH8_TOTAL_TULIPS, getMarch8FoundCount} from '../game/march8Event';
import {getRemainingNyGiftCount, shouldShowNyGiftsButton} from '../game/newYearEvent';
import {getUnclaimedUnlockedValentineCount} from '../game/valentineEvent';
import {useGameStore} from '../store/useGameStore';
import {soundEngine} from '../utils/soundEngine';
import {KittenCharacter} from './KittenCharacter';
import {MurrCoinIcon} from './MurrCoinIcon';
import {NewYearGarlandOverlay} from './NewYearGarlandOverlay';
import {RoomDecorOverlay} from './RoomDecorOverlay';
import {SeasonalAtmosphereOverlay} from './SeasonalAtmosphereOverlay';
import {SpringAtmosphereShimmer} from './SpringAtmosphereShimmer';
import {ValentineGarlandOverlay} from './ValentineGarlandOverlay';
import {CatboyRoomScene} from './rooms/CatboyRoomScene';
import {MarinaRoomScene} from './rooms/MarinaRoomScene';
import {PixelIcon, Ps1Screws} from './ui/Ps1Hardware';

function sanitizeDialogueText(raw: string): string {
  // Гарантирует отсутствие висячего дефиса в конце реплики
  return raw.replace(/[\s\-–—]+$/, '').trim();
}

interface GameStageProps {
  isRoomPaused?: boolean;
}

export const GameStage: React.FC<GameStageProps> = ({isRoomPaused = false}) => {
  const {
    state,
    resolvedTheme,
    kittenMood,
    sleepPhase,
    wakeStretchTick,
    speechText,
    isSpeechVisible,
    floatingItems,
    flyingFood,
    dogBarking,
    petBounceTick,
    celebrateSpinTick,
    isMusicPlaying,
    activeHolidayEvent,
    activeEventTheme,
    gameDate,
    debugFlags,
    canClaimTodayDailyReward,
    openMailOnSubTab,
    setIsNyGiftsOpen,
    setIsValentineEventOpen,
    setIsMarch8ModalOpen,
    petKitten,
    tapDoggy,
    toggleSleep,
    wakeUpFromBed,
  } = useGameStore();

  const isNewYear = activeEventTheme === 'newyear';
  const isValentine = activeEventTheme === 'valentine';
  const isMarch8 = activeEventTheme === 'march8';
  const remainingNyGifts = getRemainingNyGiftCount(state.nyGiftBoxesClaimed, state.claimedGiftIds);
  const showNyGiftsButton = shouldShowNyGiftsButton(state, activeEventTheme);
  const unclaimedValentineCount = isValentine
    ? getUnclaimedUnlockedValentineCount(
        state.valentineClaimed,
        gameDate,
        debugFlags.eventThemeOverride === 'valentine',
      )
    : 0;
  const march8FoundCount = getMarch8FoundCount(state.march8Tulips);
  const march8PrizeReady = march8FoundCount >= MARCH8_TOTAL_TULIPS && !state.march8RewardClaimed;

  const cleanSpeech = useMemo(() => sanitizeDialogueText(speechText), [speechText]);
  const speechChars = useMemo(() => Array.from(cleanSpeech), [cleanSpeech]);
  const [typedLength, setTypedLength] = useState<number>(speechChars.length);

  // Эффект печатной машинки по кодовым точкам (не режет эмодзи пополам и не оставляет висячих дефисов)
  useEffect(() => {
    if (speechChars.length === 0) {
      setTypedLength(0);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || isRoomPaused) {
      setTypedLength(speechChars.length);
      return;
    }

    setTypedLength(1);
    const total = speechChars.length;
    const timer = window.setInterval(() => {
      setTypedLength((prev) => {
        if (prev >= total) {
          window.clearInterval(timer);
          return total;
        }
        return prev + 1;
      });
    }, 20);

    return () => window.clearInterval(timer);
  }, [speechChars, isRoomPaused]);

  const activeRoom = state.preferences.activeRoom;
  const bedSpot = BED_SPOTS[activeRoom];
  const isAtBedPosition = sleepPhase === 'walking_to_bed' || sleepPhase === 'sleeping';
  const isSleepModeActive = sleepPhase === 'walking_to_bed' || sleepPhase === 'sleeping';

  const anchorLeft = isAtBedPosition ? bedSpot.left : '50%';
  const anchorBottom = isAtBedPosition ? bedSpot.bottom : '12%';
  const anchorScale = isAtBedPosition ? bedSpot.scale : 1;

  const transitionDurationClass =
    sleepPhase === 'walking_to_bed'
      ? 'duration-[1000ms]'
      : sleepPhase === 'waking_up'
        ? 'duration-[900ms]'
        : 'duration-500';

  const showBubble = isSpeechVisible && sleepPhase !== 'sleeping' && speechChars.length > 0;
  const isTyping = typedLength < speechChars.length;
  const visibleSpeech = speechChars.slice(0, typedLength).join('');

  const handleFinishTyping = () => {
    if (isTyping) {
      setTypedLength(speechChars.length);
    }
  };

  const handleKittenPet = (relX?: number, relY?: number) => {
    if (showBubble && isTyping) {
      setTypedLength(speechChars.length);
      petKitten(relX, relY, true);
      return;
    }
    petKitten(relX, relY);
  };

  return (
    <main
      data-room-paused={isRoomPaused ? 'true' : undefined}
      className={`relative h-full w-full overflow-hidden ${isRoomPaused ? 'room-animations-paused' : ''}`}
    >
      {/* Room Background Scene */}
      {activeRoom === 'marina' ? (
        <MarinaRoomScene
          theme={resolvedTheme}
          isSleeping={isSleepModeActive}
          dogBarking={dogBarking}
          onTapDoggy={tapDoggy}
        />
      ) : (
        <CatboyRoomScene
          theme={resolvedTheme}
          isSleeping={isSleepModeActive}
          isMusicPlaying={isMusicPlaying}
        />
      )}

      {/* Unlocked Room Decor from Уют-кейс (positioned safely below TopHud) */}
      <RoomDecorOverlay />

      {/* Живая анимированная гирлянда / весеннее солнечное мерцание */}
      {isNewYear && <NewYearGarlandOverlay />}
      {isValentine && <ValentineGarlandOverlay />}
      {isMarch8 && <SpringAtmosphereShimmer />}

      {/* Сезонная атмосфера праздников (снежинки / сердечки / весенние лепестки) */}
      <SeasonalAtmosphereOverlay
        kind={
          isNewYear
            ? 'snow'
            : isValentine
              ? 'hearts'
              : isMarch8
                ? 'petals'
                : (activeHolidayEvent?.atmosphere ?? null)
        }
      />

      {/* Ретро PS1 диалоговое окно котёнка с чётким JetBrains Mono и мигающим треугольником ▼ */}
      {showBubble && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-3 bottom-[calc(11.5%+min(368px,max(296px,43dvh))+4px)] z-[26] flex justify-center transition-all duration-150"
        >
          <div
            role="button"
            tabIndex={0}
            data-testid="kitten-dialogue-box"
            data-typing-complete={isTyping ? 'false' : 'true'}
            onClick={handleFinishTyping}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                handleFinishTyping();
              }
            }}
            className="ps1-module pointer-events-auto relative max-w-[min(72vw,286px)] cursor-pointer px-3.5 pt-2.5 pr-7 pb-2.5 text-left"
          >
            <Ps1Screws inset="tight" />
            <p className="font-pixel-body text-[13.5px] leading-snug font-semibold break-words whitespace-pre-wrap text-[#faf5ff] drop-shadow-[0_1px_0_#090410]">
              {visibleSpeech}
            </p>
            {/* Мигающий пиксельный треугольник ▼ в правом нижнем углу */}
            <span
              aria-hidden="true"
              style={{
                color: 'var(--ps1-dialogue-arrow)',
                filter: 'drop-shadow(0 0 5px var(--ps1-dialogue-arrow-glow))',
              }}
              className="animate-pixel-blink absolute right-2 bottom-1.5 font-pixel text-[10px] leading-none"
            >
              ▼
            </span>
            {/* Пиксельный ступенчатый хвостик вниз к котёнку */}
            <svg
              aria-hidden="true"
              viewBox="0 0 16 10"
              shapeRendering="crispEdges"
              className="pointer-events-none absolute -bottom-[9px] left-1/2 h-[10px] w-[16px] -translate-x-1/2"
            >
              <rect x="2" y="0" width="12" height="2" fill="var(--ps1-dialogue-fill-1)" />
              <rect x="0" y="0" width="2" height="2" fill="var(--ps1-stroke)" />
              <rect x="14" y="0" width="2" height="2" fill="var(--ps1-stroke)" />
              <rect x="4" y="2" width="8" height="2" fill="var(--ps1-dialogue-fill-2)" />
              <rect
                x="2"
                y="2"
                width="2"
                height="2"
                fill="var(--ps1-dialogue-highlight)"
                fillOpacity="0.65"
              />
              <rect x="12" y="2" width="2" height="2" fill="var(--ps1-stroke)" />
              <rect x="6" y="4" width="4" height="2" fill="var(--ps1-dialogue-fill-3)" />
              <rect x="4" y="4" width="2" height="2" fill="var(--ps1-stroke)" />
              <rect x="10" y="4" width="2" height="2" fill="var(--ps1-stroke)" />
              <rect x="6" y="6" width="4" height="2" fill="var(--ps1-stroke)" />
            </svg>
          </div>
        </div>
      )}

      {/* Главный персонаж — плавно перемещается между центром паркета и кроватью при сне */}
      <div
        data-testid="kitten-stage-anchor"
        data-sleep-phase={sleepPhase}
        className={`absolute z-20 transition-[left,bottom,transform] ease-in-out ${transitionDurationClass}`}
        style={{
          left: anchorLeft,
          bottom: anchorBottom,
          transform: `translateX(-50%) scale(${anchorScale})`,
          transformOrigin: 'bottom center',
        }}
      >
        <KittenCharacter
          mood={kittenMood}
          sleepPhase={sleepPhase}
          bounceTick={petBounceTick}
          celebrateSpinTick={celebrateSpinTick}
          wakeStretchTick={wakeStretchTick}
          onPet={handleKittenPet}
          onWakeUp={wakeUpFromBed}
          showFloorIntegration
          roomContext={activeRoom}
          themeContext={resolvedTheme}
          sizeClass="h-[44dvh] min-h-[320px] max-h-[380px] aspect-square"
        />
      </div>

      {/* Единая ретро-виньетка по краям всей сцены (комната + котёнок в одном кадре) */}
      <div
        aria-hidden="true"
        className="retro-scene-vignette pointer-events-none absolute inset-0 z-[24]"
      />

      {/* Парящий 3D-модуль ежедневной награды «🎁 ДЕНЬ X» слева над нижней навигацией */}
      {canClaimTodayDailyReward && (
        <button
          type="button"
          data-testid="room-daily-reward-btn"
          onClick={() => {
            soundEngine.playUiConfirm(state.preferences.soundEnabled);
            openMailOnSubTab('rewards');
          }}
          aria-label={`Забрать ежедневную награду — День ${state.dailyRewardDay}`}
          className="ps1-btn-active absolute left-2.5 bottom-[calc(78px+var(--safe-bottom))] z-[26] flex min-h-[38px] items-center gap-1.5 border-[#fbbf24] px-3 py-1.5 shadow-[0_0_12px_rgba(251,191,36,0.45)]"
        >
          <Ps1Screws inset="tight" />
          <span aria-hidden="true" className="text-sm leading-none">
            🎁
          </span>
          <span className="font-pixel-body text-[11px] leading-none font-bold text-[#fde047] uppercase">
            ДЕНЬ {state.dailyRewardDay}
          </span>
        </button>
      )}

      {/* Компактная золотая PS1-кнопка «🎁 ПОДАРКИ (X)» у правого края комнаты */}
      {showNyGiftsButton && (
        <button
          type="button"
          data-testid="room-ny-gifts-btn"
          onClick={() => {
            soundEngine.playUiConfirm(state.preferences.soundEnabled);
            setIsNyGiftsOpen(true);
          }}
          aria-label={`Открыть новогодние подарки под ёлкой — осталось ${remainingNyGifts}`}
          className="ny-gift-btn-pulse absolute right-2.5 bottom-[calc(124px+var(--safe-bottom))] z-[26] flex min-h-[38px] items-center gap-1 rounded-[3px] border-2 border-[#f5c451] bg-gradient-to-b from-[#1a4a3b]/95 to-[#0d261f]/95 px-2.5 py-1.5 text-[#ffe082] active:translate-y-[1px]"
        >
          <Ps1Screws inset="tight" />
          <span aria-hidden="true" className="text-[13px] leading-none">
            🎁
          </span>
          <span className="font-pixel-body text-[10.5px] leading-none font-extrabold tracking-[-0.02em] whitespace-nowrap text-[#ffe082] uppercase drop-shadow-[0_1px_0_#040d0a]">
            ПОДАРКИ ({remainingNyGifts})
          </span>
        </button>
      )}

      {/* Компактная розовая PS1-кнопка «💘 ИВЕНТ» с иконкой коробки конфет у правого края комнаты */}
      {isValentine && (
        <button
          type="button"
          data-testid="room-valentine-event-btn"
          onClick={() => {
            soundEngine.playUiConfirm(state.preferences.soundEnabled);
            setIsValentineEventOpen(true);
          }}
          aria-label="Открыть Валентинов Ивент 99 — подарки и мини-игры"
          className="val-event-btn-pulse absolute top-[calc(140px+var(--safe-top))] right-2.5 z-[26] flex min-h-[38px] items-center gap-1.5 rounded-[3px] border-2 border-[#ff4da6] bg-gradient-to-b from-[#6b164c]/95 to-[#3a0d2b]/95 px-2.5 py-1 text-[#ffd1eb] active:translate-y-[1px]"
        >
          <Ps1Screws inset="tight" />
          <img
            src={VALENTINE_BOX_IMAGE}
            alt=""
            aria-hidden="true"
            draggable={false}
            style={{imageRendering: 'pixelated'}}
            className="h-5 w-5 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
          />
          <span className="font-pixel-body text-[11px] leading-none font-extrabold tracking-[-0.02em] whitespace-nowrap text-[#ffe3f3] uppercase drop-shadow-[0_1px_0_#190512]">
            💘 ИВЕНТ
          </span>
          {unclaimedValentineCount > 0 && (
            <span
              aria-hidden="true"
              className="ps1-lcd inline-flex min-h-[16px] min-w-[16px] items-center justify-center border-[#ff9ad5] bg-[#be185d] px-1 font-pixel text-[8px] leading-none text-[#fef08a]"
            >
              {unclaimedValentineCount}
            </span>
          )}
        </button>
      )}

      {/* Компактная мятно-розовая PS1-кнопка счётчика букета «🌷 X/8» / «💐 ПРИЗ!» у правого края комнаты */}
      {isMarch8 && (
        <button
          type="button"
          data-testid="room-march8-quest-btn"
          data-prize-ready={march8PrizeReady ? 'true' : 'false'}
          onClick={() => {
            soundEngine.playUiConfirm(state.preferences.soundEnabled);
            setIsMarch8ModalOpen(true);
          }}
          aria-label={
            march8PrizeReady
              ? 'Забрать весенний приз за 8 тюльпанов'
              : `Открыть весенний квест — собрано ${march8FoundCount} из ${MARCH8_TOTAL_TULIPS} тюльпанов`
          }
          className={`absolute top-[calc(140px+var(--safe-top))] right-2.5 z-[26] flex min-h-[38px] items-center gap-1.5 rounded-[3px] border-2 px-2.5 py-1 active:translate-y-[1px] ${
            march8PrizeReady
              ? 'march8-prize-pulse border-[#fde047] bg-gradient-to-b from-[#b45309]/95 via-[#9d174d]/95 to-[#164a42]/95 text-[#fef08a]'
              : 'march8-btn-pulse border-[#5de8c5] bg-gradient-to-b from-[#174840]/95 to-[#0b2722]/95 text-[#effef9]'
          }`}
        >
          <Ps1Screws inset="tight" />
          <img
            src={MARCH8_TULIP_IMAGE}
            alt=""
            aria-hidden="true"
            draggable={false}
            style={{imageRendering: 'pixelated'}}
            className="h-5 w-5 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
          />
          <span
            className={`font-pixel-body text-[11px] leading-none font-extrabold tracking-[-0.02em] whitespace-nowrap uppercase drop-shadow-[0_1px_0_#041411] ${
              march8PrizeReady ? 'text-[#fef08a]' : 'text-[#effef9]'
            }`}
          >
            {march8PrizeReady
              ? '💐 ПРИЗ!'
              : `🌷 ${march8FoundCount}/${MARCH8_TOTAL_TULIPS}`}
          </span>
        </button>
      )}

      {/* Компактный парящий 3D-модуль «СПАТЬ / РАЗБУДИТЬ» над нижней навигацией */}
      <button
        type="button"
        data-testid="sleep-toggle-btn"
        onClick={() => {
          soundEngine.playUiTick(state.preferences.soundEnabled);
          toggleSleep();
        }}
        aria-label={isSleepModeActive ? 'Разбудить котёнка' : 'Уложить котёнка спать на кроватку'}
        className={`absolute right-2.5 bottom-[calc(78px+var(--safe-bottom))] z-[26] flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 ${
          isSleepModeActive ? 'ps1-btn-active' : 'ps1-btn'
        }`}
      >
        <Ps1Screws inset="tight" />
        {isSleepModeActive ? (
          <>
            <PixelIcon name="sun" className="h-3.5 w-3.5 text-[#fde047]" />
            <span className="font-pixel-body text-[11px] leading-none font-bold text-[#fef08a] uppercase">
              Разбудить
            </span>
          </>
        ) : (
          <>
            <PixelIcon
              name="zzz"
              className={`h-3.5 w-3.5 ${
                isNewYear
                  ? 'text-[#f5c451]'
                  : isValentine
                    ? 'text-[#ff9ad5]'
                    : isMarch8
                      ? 'text-[#66f2ce]'
                      : 'text-[#e879f9]'
              }`}
            />
            <span className="font-pixel-body text-[11px] leading-none font-bold text-[#f5eeff] uppercase">
              Спать
            </span>
          </>
        )}
      </button>

      {/* Flying Food Animation */}
      {flyingFood && (
        <div
          key={flyingFood.id}
          aria-hidden="true"
          className="ps1-module animate-fly-food pointer-events-none absolute bottom-[260px] left-1/2 z-30 flex h-16 w-16 items-center justify-center text-4xl"
        >
          <Ps1Screws inset="tight" />
          {flyingFood.emoji}
        </div>
      )}

      {/* Floating Hearts / Coins / Stat Gains */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {floatingItems.map((item) => (
          <span
            key={item.id}
            style={{left: `${item.x}%`, top: `${item.y}%`}}
            className={`animate-float-up absolute inline-flex items-center gap-1 whitespace-nowrap font-pixel-body font-bold ${
              item.kind === 'heart'
                ? 'text-2xl text-[#e879f9] drop-shadow-[0_2px_0_#090410]'
                : item.kind === 'coin'
                  ? 'ps1-lcd border-[#fbbf24] px-2 py-0.5 font-pixel text-[10px] text-[#fde047]'
                  : item.kind === 'dog'
                    ? 'ps1-module px-2 py-0.5 text-xs text-[#f9a8d4]'
                    : 'ps1-module px-2 py-0.5 text-xs text-[#e9d5ff]'
            }`}
          >
            <span>{item.text}</span>
            {item.kind === 'coin' && <MurrCoinIcon className="h-3.5 w-3.5" />}
          </span>
        ))}
      </div>
    </main>
  );
};
