import React, {Suspense, lazy, useEffect, useState} from 'react';
import {ArrowLeft, Check, Lock, Sparkles} from 'lucide-react';
import {VALENTINE_BOX_IMAGE} from '../../config/assets';
import {
  VALENTINE_DAILY_REWARD_LIMIT,
  VALENTINE_DAYS,
  getRemainingValentineGameRewards,
  getUnlockedValentineDays,
  type ValentineDayId,
  type ValentineGameId,
} from '../../game/valentineEvent';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

const ValentineCatcherGame = lazy(() =>
  import('../games/ValentineCatcherGame').then((m) => ({default: m.ValentineCatcherGame})),
);
const ValentineCupidGame = lazy(() =>
  import('../games/ValentineCupidGame').then((m) => ({default: m.ValentineCupidGame})),
);
const ValentineMemoryGame = lazy(() =>
  import('../games/ValentineMemoryGame').then((m) => ({default: m.ValentineMemoryGame})),
);

interface ValentineEventModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ValentineModalTab = 'gifts' | 'games';

interface ClaimBanner {
  title: string;
  body: string;
  summary: string;
}

export const ValentineEventModal: React.FC<ValentineEventModalProps> = ({isOpen, onClose}) => {
  const {state, gameDate, debugFlags, claimValentineDay} = useGameStore();
  const [activeTab, setActiveTab] = useState<ValentineModalTab>('gifts');
  const [activeGame, setActiveGame] = useState<ValentineGameId | null>(null);
  const [claimBanner, setClaimBanner] = useState<ClaimBanner | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setActiveGame(null);
      setClaimBanner(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const sfx = state.preferences.soundEnabled;
  const forceAllUnlocked = debugFlags.eventThemeOverride === 'valentine';
  const unlockedDays = getUnlockedValentineDays(gameDate, forceAllUnlocked);
  const remainingRewards = getRemainingValentineGameRewards(state, gameDate);
  const usedRewards = VALENTINE_DAILY_REWARD_LIMIT - remainingRewards;

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    setActiveGame(null);
    onClose();
  };

  const handleBackToHub = () => {
    soundEngine.playUiBack(sfx);
    setActiveGame(null);
  };

  const handleClaimDay = (dayId: ValentineDayId) => {
    const res = claimValentineDay(dayId);
    if (!res.ok) {
      soundEngine.playUiBack(sfx);
      return;
    }
    const dayCfg = VALENTINE_DAYS.find((d) => d.id === dayId);
    if (res.letterTitle && res.letterBody && dayCfg) {
      setClaimBanner({
        title: res.letterTitle,
        body: res.letterBody,
        summary: dayCfg.rewardSummary,
      });
    }
  };

  const launchGame = (gameId: ValentineGameId) => {
    soundEngine.playUiConfirm(sfx);
    setActiveGame(gameId);
  };

  const isPlayingGame = activeGame !== null;
  const headerTitle =
    activeGame === 'cupid'
      ? 'Ф1 · КУПИДОН 99 💘'
      : activeGame === 'catcher'
        ? 'Ф2 · ЛОВЕЦ ВАЛЕНТИНОК 99'
        : activeGame === 'memory'
          ? 'Ф3 · ПАРЫ ПАМЯТИ PS1'
          : 'ВАЛЕНТИНОВ ИВЕНТ 99 💘';

  return (
    <div
      data-testid="valentine-event-modal"
      data-event-theme="valentine"
      data-game-fullscreen={isPlayingGame ? 'true' : 'false'}
      role="dialog"
      aria-modal="true"
      aria-label="Валентинов Ивент 99 — Подарки и мини-игры"
      className={
        isPlayingGame
          ? 'absolute inset-0 z-[70] flex flex-col bg-[#14040e] px-1.5 pt-[max(env(safe-area-inset-top),28px)] pb-[max(env(safe-area-inset-bottom),10px)] min-[500px]:pt-[42px]'
          : 'absolute inset-0 z-[70] flex flex-col justify-end bg-[#14040e]/82 px-2 pt-[max(env(safe-area-inset-top),26px)] pb-[max(env(safe-area-inset-bottom),10px)] min-[500px]:pt-[40px]'
      }
      onClick={!isPlayingGame ? handleClose : undefined}
    >
      <div
        className={
          isPlayingGame
            ? 'ps1-window relative flex h-full max-h-full w-full flex-col p-2'
            : 'ps1-window animate-sheet-up relative flex h-[min(88dvh,100%)] max-h-full w-full flex-col p-2.5'
        }
        onClick={(e) => e.stopPropagation()}
      >
        <Ps1Screws inset="normal" />

        {/* Консольная шапка модалки */}
        <div className="ps1-titlebar mb-2 flex shrink-0 items-center justify-between gap-1.5 px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {isPlayingGame ? (
              <button
                type="button"
                data-testid="valentine-game-back-btn"
                onClick={handleBackToHub}
                aria-label="Назад в ивентовый зал"
                className="ps1-btn relative z-30 pointer-events-auto flex h-8 shrink-0 items-center gap-1 px-2 font-pixel text-[7.5px] text-[#fff2fa]"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#ffd1eb]" />
                <span>НАЗАД</span>
              </button>
            ) : (
              <img
                src={VALENTINE_BOX_IMAGE}
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{imageRendering: 'pixelated'}}
                className="h-5 w-5 shrink-0 object-contain"
              />
            )}
            <h2 className="font-pixel truncate text-[9px] leading-none text-[#fff2fa] uppercase drop-shadow-[0_1px_0_#190512]">
              {headerTitle}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isPlayingGame && (
              <div className="ps1-lcd flex h-8 items-center gap-1 px-2">
                <MurrCoinIcon className="h-3.5 w-3.5" />
                <span className="font-pixel text-[9.5px] leading-none text-[#fde047] tabular-nums">
                  {state.economy.coins}
                </span>
              </div>
            )}
            <button
              type="button"
              data-testid="valentine-event-close-btn"
              onClick={handleClose}
              aria-label="Закрыть Валентинов Ивент 99"
              className="ps1-btn relative z-30 pointer-events-auto flex h-8 w-8 items-center justify-center text-[#ffd1eb]"
            >
              <PixelIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Режим полноэкранной мини-игры */}
        {activeGame !== null ? (
          <Suspense
            fallback={
              <div className="ps1-lcd flex flex-1 items-center justify-center font-pixel text-[9px] text-[#ffd1eb]">
                ЗАГРУЗКА КАРТРИДЖА...
              </div>
            }
          >
            {activeGame === 'cupid' ? (
              <ValentineCupidGame onBack={handleBackToHub} />
            ) : activeGame === 'catcher' ? (
              <ValentineCatcherGame onBack={handleBackToHub} />
            ) : (
              <ValentineMemoryGame onBack={handleBackToHub} />
            )}
          </Suspense>
        ) : (
          <>
            {/* Переключатель 2 вкладок: ПОДАРКИ / ИГРЫ */}
            <div className="mb-2 grid shrink-0 grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="valentine-tab-gifts"
                onClick={() => {
                  soundEngine.playUiTick(sfx);
                  setActiveTab('gifts');
                }}
                aria-pressed={activeTab === 'gifts'}
                className={`relative flex min-h-[38px] items-center justify-center px-2 py-1.5 font-pixel-body text-[11px] font-extrabold uppercase ${
                  activeTab === 'gifts' ? 'ps1-btn-active text-white' : 'ps1-btn text-[#f8bede]'
                }`}
              >
                <Ps1Screws inset="tight" />
                <span>🎁 ПОДАРКИ (12–15 ФЕВ)</span>
              </button>
              <button
                type="button"
                data-testid="valentine-tab-games"
                onClick={() => {
                  soundEngine.playUiTick(sfx);
                  setActiveTab('games');
                }}
                aria-pressed={activeTab === 'games'}
                className={`relative flex min-h-[38px] items-center justify-center px-2 py-1.5 font-pixel-body text-[11px] font-extrabold uppercase ${
                  activeTab === 'games' ? 'ps1-btn-active text-white' : 'ps1-btn text-[#f8bede]'
                }`}
              >
                <Ps1Screws inset="tight" />
                <span>🎮 ИГРЫ (3)</span>
              </button>
            </div>

            {/* Контент вкладки */}
            <div className="soft-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5 pb-1">
              {activeTab === 'gifts' ? (
                <>
                  {/* Романтическая открытка-отклик после получения подарка */}
                  {claimBanner && (
                    <div
                      data-testid="valentine-claim-letter"
                      className="ps1-module relative border-[#ff4da6] p-3 shadow-[0_0_16px_rgba(255,77,166,0.45)]"
                    >
                      <Ps1Screws inset="tight" />
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-pixel-body text-[12.5px] leading-snug font-extrabold text-[#ffd1eb]">
                          {claimBanner.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => setClaimBanner(null)}
                          aria-label="Свернуть открытку"
                          className="ps1-btn relative z-30 pointer-events-auto flex h-6 w-6 shrink-0 items-center justify-center text-[#ffd1eb]"
                        >
                          <PixelIcon name="close" className="h-2.5 w-2.5" />
                        </button>
                      </div>
                      <p className="mt-1.5 font-pixel-body text-[11.5px] leading-relaxed text-[#fff2fa]">
                        {claimBanner.body}
                      </p>
                      <div className="ps1-lcd mt-2 inline-flex items-center gap-1 px-2 py-1 font-pixel-body text-[10.5px] font-bold text-[#fde047]">
                        <Sparkles className="h-3 w-3 shrink-0 text-[#ff9ad5]" />
                        <span>Получено: {claimBanner.summary}</span>
                      </div>
                    </div>
                  )}

                  {/* Описание 3-дневной полосы */}
                  <div className="ps1-lcd flex items-center justify-between gap-2 px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="font-pixel text-[8px] text-[#ff9ad5]">
                        ATOMIC SAKURA-PINK · 12 → 14 → 15 ФЕВ
                      </p>
                      <p className="mt-1 font-pixel-body text-[11px] leading-snug text-[#fff2fa]">
                        Забирай 3 праздничных сюрприза от Кошкомальчика!
                      </p>
                    </div>
                    <img
                      src={VALENTINE_BOX_IMAGE}
                      alt="Коробка конфет"
                      draggable={false}
                      style={{imageRendering: 'pixelated'}}
                      className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(255,77,166,0.55)]"
                    />
                  </div>

                  {/* 3 карточки дней полосы подарков */}
                  <div className="space-y-2">
                    {VALENTINE_DAYS.map((day) => {
                      const claimed = Boolean(state.valentineClaimed?.[day.id]);
                      const unlocked = unlockedDays[day.id];
                      const isMainDay = day.id === 'd14';

                      return (
                        <div
                          key={day.id}
                          data-testid={`valentine-gift-card-${day.id}`}
                          className={`ps1-slot relative p-2.5 ${
                            isMainDay && !claimed && unlocked
                              ? 'border-[#ff4da6] shadow-[0_0_14px_rgba(255,77,166,0.35)]'
                              : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-2">
                              {isMainDay ? (
                                <div className="ps1-lcd flex h-12 w-12 shrink-0 items-center justify-center p-1">
                                  <img
                                    src={VALENTINE_BOX_IMAGE}
                                    alt="Коробка конфет 14 февраля"
                                    draggable={false}
                                    style={{imageRendering: 'pixelated'}}
                                    className="h-10 w-10 object-contain"
                                  />
                                </div>
                              ) : (
                                <div className="ps1-lcd flex h-12 w-12 shrink-0 items-center justify-center text-2xl">
                                  {day.id === 'd12' ? '💌' : '👑'}
                                </div>
                              )}

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-pixel text-[8px] text-[#ff9ad5]">
                                    {day.dateLabel}
                                  </span>
                                  {isMainDay && (
                                    <span className="rounded-[2px] bg-[#be185d] px-1.5 py-0.5 font-pixel text-[6.5px] text-[#fef08a]">
                                      ГЛАВНЫЙ ДЕНЬ
                                    </span>
                                  )}
                                </div>
                                <h3 className="mt-1 font-pixel-body text-[13px] leading-tight font-extrabold text-white">
                                  {day.title}
                                </h3>
                                <p className="mt-0.5 font-pixel-body text-[11px] leading-snug text-[#f8bede]">
                                  {day.rewardSummary}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="font-pixel-body text-[10.5px] text-[#f8bede]/85">
                              {claimed
                                ? 'Подарок уже у тебя!'
                                : unlocked
                                  ? day.subtitle
                                  : `Откроется ${day.unlockDayOfMonth} февраля`}
                            </span>

                            {claimed ? (
                              <span
                                data-testid={`valentine-claimed-${day.id}`}
                                className="ps1-lcd inline-flex min-h-[34px] shrink-0 items-center gap-1 border-[#86efac]/50 px-2.5 py-1 font-pixel text-[8px] text-[#86efac]"
                              >
                                <Check className="h-3.5 w-3.5" />
                                ПОЛУЧЕНО
                              </span>
                            ) : unlocked ? (
                              <button
                                type="button"
                                data-testid={`valentine-claim-btn-${day.id}`}
                                onClick={() => handleClaimDay(day.id)}
                                className="ps1-btn-primary min-h-[36px] shrink-0 px-3 py-1.5 font-pixel text-[8.5px]"
                              >
                                ЗАБРАТЬ 💘
                              </button>
                            ) : (
                              <span
                                data-testid={`valentine-locked-${day.id}`}
                                className="ps1-lcd inline-flex min-h-[34px] shrink-0 items-center gap-1 px-2.5 py-1 font-pixel text-[7.5px] text-[#c084ac]"
                              >
                                <Lock className="h-3 w-3" />
                                {day.unlockDayOfMonth} ФЕВ
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  {/* Шапка ивентового игрового зала */}
                  <div className="ps1-lcd flex items-center justify-between gap-2 px-2.5 py-2">
                    <div>
                      <p className="font-pixel text-[8px] text-[#ff9ad5]">
                        ЭКСКЛЮЗИВНЫЙ ЗАЛ · 0 ⚡ ЭНЕРГИИ
                      </p>
                      <p className="mt-1 font-pixel-body text-[11px] leading-snug text-[#fff2fa]">
                        Наградных игр сегодня:{' '}
                        <strong data-testid="valentine-rewards-counter" className="text-[#fde047]">
                          {usedRewards}/{VALENTINE_DAILY_REWARD_LIMIT}
                        </strong>
                        {remainingRewards === 0 && ' · Играй на рекорды бесплатно!'}
                      </p>
                    </div>
                  </div>

                  {/* Карточка Ф1: «Купидон 99» */}
                  <div className="ps1-slot relative p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-[2px] bg-[#be185d] px-1.5 py-0.5 font-pixel text-[7px] text-[#fef08a]">
                            Ф1
                          </span>
                          <h3 className="font-pixel text-[9.5px] text-white">КУПИДОН 99 🏹</h3>
                        </div>
                        <p className="mt-1.5 font-pixel-body text-[11.5px] leading-snug text-[#f8bede]">
                          40-сек PS1-тир: стреляй розовым арбалетом по золотым сердечкам, крылатым
                          конвертам и мишкам, обходи злые тучки!
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 font-pixel-body text-[10.5px] font-bold text-[#ffd1eb]">
                          <span>🏆 Рекорд: {state.valentineBestScores?.cupid ?? 0}</span>
                          <span className="text-[#fde047]">· Награда: 15–45 🪙</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="launch-valentine-cupid"
                      onClick={() => launchGame('cupid')}
                      className="ps1-btn-primary mt-2.5 w-full min-h-[38px] px-3 py-2 font-pixel text-[9px]"
                    >
                      ИГРАТЬ · 0 ⚡
                    </button>
                  </div>

                  {/* Карточка Ф2: «Ловец валентинок 99» */}
                  <div className="ps1-slot relative p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-[2px] bg-[#be185d] px-1.5 py-0.5 font-pixel text-[7px] text-[#fef08a]">
                            Ф2
                          </span>
                          <h3 className="font-pixel text-[9.5px] text-white">
                            ЛОВЕЦ ВАЛЕНТИНОК 99 🧺
                          </h3>
                        </div>
                        <p className="mt-1.5 font-pixel-body text-[11.5px] leading-snug text-[#f8bede]">
                          45-сек аркада: води котёнка с розовой корзинкой, лови розы, коробки конфет
                          и золотые письма — берегись будильников!
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 font-pixel-body text-[10.5px] font-bold text-[#ffd1eb]">
                          <span>🏆 Рекорд: {state.valentineBestScores?.catcher ?? 0}</span>
                          <span className="text-[#fde047]">· Награда: 15–45 🪙</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="launch-valentine-catcher"
                      onClick={() => launchGame('catcher')}
                      className="ps1-btn-primary mt-2.5 w-full min-h-[38px] px-3 py-2 font-pixel text-[9px]"
                    >
                      ИГРАТЬ · 0 ⚡
                    </button>
                  </div>

                  {/* Карточка Ф3: «Пары памяти PS1» */}
                  <div className="ps1-slot relative p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-[2px] bg-[#be185d] px-1.5 py-0.5 font-pixel text-[7px] text-[#fef08a]">
                            Ф3
                          </span>
                          <h3 className="font-pixel text-[9.5px] text-white">ПАРЫ ПАМЯТИ PS1 🃏</h3>
                        </div>
                        <p className="mt-1.5 font-pixel-body text-[11.5px] leading-snug text-[#f8bede]">
                          16 глянцевых розовых карточек (4×4) с 3D-переворотом: найди 8 пар с
                          пельмешками, Милкой, конфетками, котёнком и розой!
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 font-pixel-body text-[10.5px] font-bold text-[#ffd1eb]">
                          <span>
                            🏆 Рекорд:{' '}
                            {state.valentineBestScores?.memoryMoves
                              ? `${state.valentineBestScores.memoryMoves} ход.`
                              : '—'}
                          </span>
                          <span className="text-[#fde047]">· Награда: 25–55 🪙</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="launch-valentine-memory"
                      onClick={() => launchGame('memory')}
                      className="ps1-btn-primary mt-2.5 w-full min-h-[38px] px-3 py-2 font-pixel text-[9px]"
                    >
                      ИГРАТЬ · 0 ⚡
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
