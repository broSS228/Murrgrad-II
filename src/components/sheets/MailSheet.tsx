import React, {useEffect, useMemo, useState} from 'react';
import {
  Archive,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Gift,
  Heart,
  Mail,
  MailOpen,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  formatRussianCalendarDate,
  formatShortDayMonth,
  getActiveHolidayEvent,
  getHolidayCalendarOverview,
} from '../../config/calendarEvents';
import {
  evaluateAchievements,
  TIER_META,
  type AchievementCategory,
} from '../../data/achievements';
import {
  DAILY_LETTER_REWARD_COINS,
  getDailyLetterForDate,
  getDailyLetterForDateKey,
} from '../../data/dailyLetters';
import {DAILY_REWARDS_SCHEDULE} from '../../game/stage3Logic';
import {useGameStore, type MailSubTabId} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {March8TulipSpot} from '../March8TulipSpot';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {PWAInstallButton} from '../PWAInstallButton';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface MailSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

type MailSubTab = MailSubTabId;

function resolveHolidayFromClaimKey(claimKey: string) {
  const parts = claimKey.split('-');
  if (parts.length !== 3) return null;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
  return getActiveHolidayEvent(dt);
}

export const MailSheet: React.FC<MailSheetProps> = ({isOpen, onClose}) => {
  const {
    state,
    gameDate,
    activeHolidayEvent,
    canClaimTodayDailyReward,
    claimTodayDailyReward,
    mailRequestedSubTab,
    clearMailRequestedSubTab,
    triggerMissYouCompliment,
    readTodayDailyLetter,
    claimActiveHolidayGift,
    claimAchievement,
  } = useGameStore();

  const [subTab, setSubTab] = useState<MailSubTab>('letters');
  const [trophyFilter, setTrophyFilter] = useState<'all' | AchievementCategory>('all');
  const [animKey, setAnimKey] = useState(0);
  const [expandedArchiveKey, setExpandedArchiveKey] = useState<string | null>(null);

  const sfx = state.preferences.soundEnabled;

  const {dateKey: todayKey, letter: todayLetter} = useMemo(
    () => getDailyLetterForDate(gameDate),
    [gameDate],
  );
  const isTodayDailyRead = state.readDailyLetterDates.includes(todayKey);
  const isActiveHolidayClaimed = activeHolidayEvent
    ? state.claimedHolidayIds.includes(activeHolidayEvent.claimKey)
    : false;

  const calendarOverview = useMemo(() => getHolidayCalendarOverview(gameDate), [gameDate]);
  const achievements = useMemo(() => evaluateAchievements(state), [state]);
  const unlockedTrophiesCount = achievements.filter((a) => a.unlocked).length;
  const claimableTrophiesCount = achievements.filter((a) => a.unlocked && !a.claimed).length;

  useEffect(() => {
    if (!isOpen) return;
    if (mailRequestedSubTab) {
      setSubTab(mailRequestedSubTab);
      clearMailRequestedSubTab();
      return;
    }
    if (activeHolidayEvent && !isActiveHolidayClaimed && isTodayDailyRead) {
      setSubTab('holidays');
    }
  }, [
    isOpen,
    mailRequestedSubTab,
    clearMailRequestedSubTab,
    activeHolidayEvent,
    isActiveHolidayClaimed,
    isTodayDailyRead,
  ]);

  if (!isOpen) return null;

  const currentCompliment =
    state.mailbox.lastComplimentText ??
    'Марина, когда станет чуть грустно или просто захочется тепла — нажми кнопку ниже. Здесь всегда ждут тёплые слова для тебя 💜';

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleSwitchSubTab = (next: MailSubTab) => {
    if (next !== subTab) {
      soundEngine.playUiTick(sfx);
      setSubTab(next);
    }
  };

  const handleMissYou = () => {
    soundEngine.playUiConfirm(sfx);
    triggerMissYouCompliment();
    setAnimKey((k) => k + 1);
  };

  const handleOpenDailyLetter = () => {
    soundEngine.playUiConfirm(sfx);
    readTodayDailyLetter();
  };

  const handleClaimHoliday = () => {
    soundEngine.playUiConfirm(sfx);
    claimActiveHolidayGift();
  };

  const uniqueHolidayIds = Array.from(new Set(state.claimedHolidayIds));
  const uniqueDailyDates = Array.from(new Set(state.readDailyLetterDates));

  const archiveEntries = [
    ...uniqueHolidayIds.map((claimKey) => {
      const ev = resolveHolidayFromClaimKey(claimKey);
      return {
        key: `holiday_${claimKey}`,
        dateLabel: ev ? `${ev.emoji} ${ev.dateLabel}` : formatShortDayMonth(claimKey),
        title: ev?.letterTitle ?? `Праздничное письмо (${claimKey})`,
        body: ev?.letterBody ?? 'Праздничная открытка из Муррграда 💜',
        signoff: ev?.badgeLabel ?? 'Муррград',
        isHoliday: true,
      };
    }),
    ...uniqueDailyDates.map((dKey) => {
      const daily = getDailyLetterForDateKey(dKey);
      return {
        key: `daily_${dKey}`,
        dateLabel: formatShortDayMonth(dKey),
        title: daily.title,
        body: daily.body,
        signoff: daily.signoff,
        isHoliday: false,
      };
    }),
  ];

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-[#090412]/68 px-1.5 pt-[max(env(safe-area-inset-top),28px)] min-[500px]:pt-[42px]"
      role="dialog"
      aria-modal="true"
      aria-label="Почта Муррграда"
      onClick={handleClose}
    >
      <div
        className="ps1-window animate-sheet-up flex h-[min(88dvh,100%)] max-h-full w-full flex-col p-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <Ps1Screws inset="normal" />

        {/* Отдельная рельефная шапка окна */}
        <div className="ps1-titlebar mb-2.5 flex shrink-0 items-center justify-between gap-2 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <PixelIcon name="mail" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
            <div className="min-w-0">
              <h2 className="font-pixel truncate text-[10px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
                ПОЧТА МУРРГРАДА
              </h2>
              <p className="mt-1 truncate font-pixel-body text-[11px] leading-none font-medium text-[#d8c4f4]">
                {formatRussianCalendarDate(gameDate)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="ps1-lcd flex h-8 items-center gap-1 px-2">
              <MurrCoinIcon className="h-3.5 w-3.5" />
              <span className="font-pixel text-[10px] leading-none text-[#fde047] tabular-nums">
                {state.economy.coins}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Закрыть почту"
              className="ps1-btn relative z-30 pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center text-[#f5eeff]"
            >
              <PixelIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4-вкладочный консольный переключатель: ПИСЬМА | НАГРАДЫ | ПРАЗДНИКИ | ТРОФЕИ */}
        <div
          role="tablist"
          aria-label="Разделы Почты Муррграда"
          className="ps1-lcd mb-2.5 grid shrink-0 grid-cols-4 gap-1 p-1"
        >
          <button
            type="button"
            role="tab"
            data-testid="mail-tab-letters"
            aria-selected={subTab === 'letters'}
            onClick={() => handleSwitchSubTab('letters')}
            className={`relative flex min-h-[38px] items-center justify-center gap-1 px-0.5 font-pixel-body text-[10px] font-bold uppercase ${
              subTab === 'letters' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'
            }`}
          >
            <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">Письма</span>
            {!isTodayDailyRead && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 bg-[#fde047] shadow-[0_0_6px_#fde047]"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            data-testid="mail-tab-rewards"
            aria-selected={subTab === 'rewards'}
            onClick={() => handleSwitchSubTab('rewards')}
            className={`relative flex min-h-[38px] items-center justify-center gap-1 px-0.5 font-pixel-body text-[10px] font-bold uppercase ${
              subTab === 'rewards' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'
            }`}
          >
            <Gift className="h-3 w-3 shrink-0 text-[#fde047]" aria-hidden="true" />
            <span className="truncate">Награды</span>
            {canClaimTodayDailyReward && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 bg-[#fde047] shadow-[0_0_6px_#fde047]"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            data-testid="mail-tab-holidays"
            aria-selected={subTab === 'holidays'}
            onClick={() => handleSwitchSubTab('holidays')}
            className={`relative flex min-h-[38px] items-center justify-center gap-1 px-0.5 font-pixel-body text-[10px] font-bold uppercase ${
              subTab === 'holidays' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'
            }`}
          >
            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">Праздн.</span>
            {activeHolidayEvent && !isActiveHolidayClaimed && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 bg-[#f472b6] shadow-[0_0_6px_#f472b6]"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            data-testid="mail-tab-trophies"
            aria-selected={subTab === 'trophies'}
            onClick={() => handleSwitchSubTab('trophies')}
            className={`relative flex min-h-[38px] items-center justify-center gap-1 px-0.5 font-pixel-body text-[10px] font-bold uppercase ${
              subTab === 'trophies' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'
            }`}
          >
            <Trophy className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">Трофеи</span>
            {claimableTrophiesCount > 0 && (
              <span className="ps1-lcd inline-flex h-3.5 min-w-[14px] items-center justify-center border-[#fbbf24] px-0.5 font-pixel-body text-[9.5px] leading-none font-bold text-[#fde047] tabular-nums">
                {claimableTrophiesCount}
              </span>
            )}
          </button>
        </div>

        {/* === ВКЛАДКА 1: ПИСЬМА (Письмо дня + Соскучилась + Архив + PWA) === */}
        {subTab === 'letters' && (
          <div className="soft-scroll flex-1 space-y-3 overflow-y-auto px-0.5 pt-0.5 pb-28">
            {/* Активный баннер праздника (если сегодня особый день и подарок ещё не забран) */}
            {activeHolidayEvent && !isActiveHolidayClaimed && (
              <button
                type="button"
                data-testid="mail-holiday-shortcut"
                onClick={() => handleSwitchSubTab('holidays')}
                className="ps1-slot ps1-rarity-legendary flex w-full items-center justify-between gap-2.5 p-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="ps1-module flex h-10 w-10 shrink-0 items-center justify-center text-xl">
                    {activeHolidayEvent.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="font-pixel-body text-[13px] leading-tight font-bold text-[#fde047]">
                      {activeHolidayEvent.title}!
                    </div>
                    <p className="mt-0.5 font-pixel-body text-[12px] leading-snug text-[#f5eeff]">
                      Ждёт праздничное письмо и +{activeHolidayEvent.coinReward} монет
                    </p>
                  </div>
                </div>
                <span className="ps1-btn-primary shrink-0 px-2.5 py-1.5 font-pixel-body text-[11px] font-bold uppercase">
                  Открыть
                </span>
              </button>
            )}

            {/* Карточка «Письмо дня» */}
            <div
              data-testid="daily-letter-card"
              className={`ps1-slot p-3.5 ${isTodayDailyRead ? 'ps1-rarity-rare' : 'ps1-rarity-epic'}`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-pixel-body text-[12px] font-bold text-[#f0abfc] uppercase">
                  {isTodayDailyRead ? (
                    <MailOpen className="h-4 w-4 text-[#7dd3fc]" aria-hidden="true" />
                  ) : (
                    <Mail className="h-4 w-4 text-[#fde047]" aria-hidden="true" />
                  )}
                  Письмо дня
                </span>
                <span className="ps1-lcd px-2 py-0.5 font-pixel-body text-[11px] font-bold text-[#d8c4f4] tabular-nums">
                  {formatShortDayMonth(todayKey)}
                </span>
              </div>

              {!isTodayDailyRead ? (
                <div className="space-y-2.5">
                  <p className="font-pixel-body text-[13.5px] leading-relaxed font-medium text-[#e9ddff]">
                    Для тебя пришла свежая записка на сегодня от Кошкомальчика! Прочитай её, чтобы
                    сохранить в архив и получить бонус.
                  </p>
                  <button
                    type="button"
                    data-testid="open-daily-letter-btn"
                    onClick={handleOpenDailyLetter}
                    className="ps1-btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2 font-pixel-body text-[13px] font-bold text-white uppercase"
                  >
                    <Ps1Screws inset="tight" />
                    <MailOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Открыть письмо (+{DAILY_LETTER_REWARD_COINS}</span>
                    <MurrCoinIcon className="h-3.5 w-3.5" />
                    <span>)</span>
                  </button>
                </div>
              ) : (
                <div className="animate-sheet-up space-y-2">
                  <h3 className="font-pixel-body text-[14px] leading-snug font-bold text-white">
                    {todayLetter.title}
                  </h3>
                  <p className="font-pixel-body text-[13.5px] leading-relaxed font-medium text-[#f5eeff]">
                    {todayLetter.body}
                  </p>
                  <div className="flex items-center justify-between pt-1 font-pixel-body text-[11.5px] font-semibold text-[#cbb8eb]">
                    <span className="inline-flex items-center gap-1 text-[#86efac]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Прочитано · в архиве
                    </span>
                    <span className="text-[#f0abfc]">— {todayLetter.signoff}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Существующая тёплая карточка «Соскучилась 💜» */}
            <div
              key={animKey}
              className="ps1-slot ps1-rarity-common animate-sheet-up relative overflow-hidden p-3.5"
            >
              <div className="mb-2 flex items-center justify-between font-pixel-body text-[12px] font-bold text-[#f0abfc]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#f472b6]" aria-hidden="true" />
                  Тёплые слова в любой момент
                </span>
                {state.mailbox.missYouCount > 0 && (
                  <span className="font-pixel text-[10px] text-[#e9d5ff] tabular-nums">
                    #{state.mailbox.missYouCount}
                  </span>
                )}
              </div>

              <p className="font-pixel-body text-[14px] leading-relaxed font-medium text-[#faf5ff]">
                «{currentCompliment}»
              </p>

              <button
                type="button"
                data-testid="miss-you-btn"
                onClick={handleMissYou}
                className="ps1-btn-primary mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 px-4 py-2.5 font-pixel text-[10px] text-white uppercase"
              >
                <Ps1Screws inset="tight" />
                <Heart className="h-4 w-4 fill-current text-[#fbcfe8]" aria-hidden="true" />
                <span>Соскучилась 💜</span>
              </button>
            </div>

            {/* Архив прочитанных и праздничных писем */}
            <div className="ps1-module p-3" data-testid="mail-archive-section">
              <Ps1Screws inset="tight" />
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-pixel-body text-[12.5px] font-bold text-white uppercase">
                  <Archive className="h-4 w-4 text-[#c084fc]" aria-hidden="true" />
                  Архив писем
                </span>
                <span className="ps1-lcd px-2 py-0.5 font-pixel text-[10px] text-[#e9d5ff] tabular-nums">
                  {archiveEntries.length}
                </span>
              </div>

              {archiveEntries.length === 0 ? (
                <p className="ps1-lcd px-3 py-2.5 font-pixel-body text-[12px] leading-snug text-[#cbb8eb]">
                  Открой сегодняшнее «Письмо дня» выше — оно навсегда сохранится здесь, чтобы можно
                  было перечитывать 💜
                </p>
              ) : (
                <div className="space-y-2">
                  {archiveEntries.map((entry) => {
                    const isExpanded = expandedArchiveKey === entry.key;
                    return (
                      <div
                        key={entry.key}
                        className={`ps1-slot p-2.5 [content-visibility:auto] [contain-intrinsic-size:auto_76px] ${
                          entry.isHoliday ? 'ps1-rarity-legendary' : 'ps1-rarity-common'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playUiTick(sfx);
                            setExpandedArchiveKey(isExpanded ? null : entry.key);
                          }}
                          className="flex w-full items-center justify-between gap-2 text-left"
                        >
                          <div className="min-w-0">
                            <div className="font-pixel-body text-[11px] font-bold text-[#f0abfc]">
                              {entry.dateLabel}
                            </div>
                            <div className="truncate font-pixel-body text-[13px] font-bold text-white">
                              {entry.title}
                            </div>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-[#cbb8eb]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-[#cbb8eb]" />
                          )}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 border-t border-white/10 pt-2">
                            <p className="font-pixel-body text-[13px] leading-relaxed text-[#f5eeff]">
                              {entry.body}
                            </p>
                            <div className="mt-1.5 text-right font-pixel-body text-[11.5px] font-semibold text-[#cbb8eb]">
                              — {entry.signoff}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Кнопка установки PWA */}
            <div className="pt-0.5">
              <PWAInstallButton />
            </div>
          </div>
        )}

        {/* === ВКЛАДКА 2: ЕЖЕДНЕВНЫЕ НАГРАДЫ (7-дневный календарь PS1 Memory Card) === */}
        {subTab === 'rewards' && (() => {
          const activeDay = state.dailyRewardDay;
          const regularDays = DAILY_REWARDS_SCHEDULE.slice(0, 6);
          const grandDay = DAILY_REWARDS_SCHEDULE[6];
          const todayDef =
            DAILY_REWARDS_SCHEDULE.find((d) => d.day === activeDay) ?? DAILY_REWARDS_SCHEDULE[0];

          const isDayClaimedInCycle = (dayNum: number) => {
            if (canClaimTodayDailyReward) {
              return dayNum < activeDay;
            }
            // Already claimed today: dailyRewardDay already advanced to next day (or wrapped to 1 after Day 7)
            if (activeDay === 1 && state.dailyCyclesCompleted > 0 && state.lastDailyClaimDate === todayKey) {
              return true;
            }
            return dayNum < activeDay;
          };

          const formatDayCoins = (baseCoins: number) => {
            if (baseCoins <= 0) return null;
            return baseCoins;
          };

          const handleClaimDaily = () => {
            const res = claimTodayDailyReward();
            if (res.ok) {
              soundEngine.playWinFanfare(sfx, res.claimedDay === 7 ? 'legendary' : 'rare');
            } else {
              soundEngine.playUiBack(sfx);
            }
          };

          const grandCoins = formatDayCoins(grandDay.baseCoins);
          const grandClaimed = isDayClaimedInCycle(7);
          const grandActive = canClaimTodayDailyReward && activeDay === 7;

          return (
            <div
              data-testid="daily-rewards-panel"
              className="soft-scroll flex-1 space-y-2 overflow-y-auto px-0.5 pt-0.5 pb-24"
            >
              {/* Заголовок календаря Memory Card */}
              <div className="ps1-module flex items-center justify-between gap-2 px-2.5 py-1.5">
                <Ps1Screws inset="tight" />
                <div className="min-w-0">
                  <div className="truncate font-pixel-body text-[12.5px] font-bold text-white">
                    7 дней наград · Карта памяти
                  </div>
                  <p className="font-pixel-body text-[10.5px] text-[#cbb8eb]">
                    Фиксированные монеты и кейсы в запас
                    {state.dailyCyclesCompleted > 0 && ` · Циклов: ${state.dailyCyclesCompleted}`}
                  </p>
                </div>
                <div className="ps1-lcd shrink-0 px-2 py-1 font-pixel text-[9px] text-[#fde047] tabular-nums">
                  ДЕНЬ {activeDay}/7
                </div>
              </div>

              {/* Сетка дней 1–6 (3×2) */}
              <div className="grid grid-cols-3 gap-1.5">
                {regularDays.map((slot) => {
                  const claimed = isDayClaimedInCycle(slot.day);
                  const isTodayActive = canClaimTodayDailyReward && slot.day === activeDay;
                  const scaledCoins = formatDayCoins(slot.baseCoins);

                  return (
                    <div
                      key={slot.day}
                      data-testid={`daily-reward-slot-${slot.day}`}
                      data-status={claimed ? 'claimed' : isTodayActive ? 'active' : 'locked'}
                      className={`ps1-slot flex flex-col items-center justify-between p-1.5 text-center ${
                        isTodayActive
                          ? 'ps1-rarity-legendary ring-1 ring-[#fde047]/80'
                          : claimed
                            ? 'ps1-rarity-rare opacity-85'
                            : 'ps1-rarity-common opacity-80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between font-pixel text-[7px]">
                        <span className={isTodayActive ? 'text-[#fde047]' : 'text-[#d8b4fe]'}>
                          ДЕНЬ {slot.day}
                        </span>
                        {claimed && <Check className="h-3 w-3 text-[#86efac]" />}
                      </div>

                      <div className="my-1 text-xl leading-none" aria-hidden="true">
                        {slot.emoji}
                      </div>

                      <div className="w-full space-y-0.5">
                        {scaledCoins !== null && (
                          <div className="inline-flex items-center justify-center gap-0.5 font-pixel text-[8px] text-[#fde047] tabular-nums">
                            +{scaledCoins}
                            <MurrCoinIcon className="h-2.5 w-2.5" />
                          </div>
                        )}
                        {slot.commonCases > 0 && (
                          <div className="font-pixel-body text-[10px] leading-tight font-bold text-[#f0abfc]">
                            {slot.commonCases}× Обычн. кейс
                          </div>
                        )}
                        {slot.fullEnergy && (
                          <div className="font-pixel-body text-[9.5px] leading-tight font-bold text-[#7dd3fc]">
                            ⚡ 100%
                          </div>
                        )}
                      </div>

                      <div className="mt-1 w-full border-t border-white/10 pt-0.5 font-pixel-body text-[9px] font-bold uppercase">
                        {claimed ? (
                          <span className="text-[#86efac]">ЗАБРАНО ✓</span>
                        ) : isTodayActive ? (
                          <span className="text-[#fde047]">СЕГОДНЯ!</span>
                        ) : (
                          <span className="text-[#a78bfa]">СКОРО</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* День 7 — Широкая золотая карточка супер-награды */}
              <div
                data-testid="daily-reward-slot-7"
                data-status={grandClaimed ? 'claimed' : grandActive ? 'active' : 'locked'}
                className={`ps1-slot ps1-rarity-legendary flex items-center justify-between gap-2 p-2.5 ${
                  grandActive ? 'ring-1 ring-[#fde047]' : grandClaimed ? 'opacity-85' : 'opacity-90'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className="ps1-module flex h-10 w-10 shrink-0 items-center justify-center text-2xl">
                    <Ps1Screws inset="tight" />
                    <span aria-hidden="true">{grandDay.emoji}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="font-pixel text-[8px] text-[#fde047] uppercase">
                      ★ ДЕНЬ 7 · СУПЕР-НАГРАДА ★
                    </div>
                    <div className="mt-0.5 font-pixel-body text-[12px] leading-snug font-bold text-white">
                      1× Легендарный кейс{' '}
                      <span className="whitespace-nowrap text-[#fde047]">+ {grandCoins} 🪙</span>
                    </div>
                    <div className="font-pixel-body text-[10.5px] text-[#f5d0fe]">
                      Сразу на склад в разделе «Кейсы»
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  {grandClaimed ? (
                    <span className="ps1-lcd inline-flex items-center gap-1 border-[#34d399] px-1.5 py-1 font-pixel-body text-[10px] font-bold text-[#86efac]">
                      <Check className="h-3 w-3" />
                      ЗАБРАНО
                    </span>
                  ) : grandActive ? (
                    <span className="ps1-btn-active inline-flex px-1.5 py-1 font-pixel-body text-[10px] font-bold text-[#fde047] uppercase">
                      СЕГОДНЯ!
                    </span>
                  ) : (
                    <span className="ps1-lcd inline-flex px-1.5 py-1 font-pixel-body text-[10px] font-bold text-[#fde047]">
                      ФИНАЛ
                    </span>
                  )}
                </div>
              </div>

              {/* Главная кнопка получения награды */}
              {canClaimTodayDailyReward ? (
                <button
                  type="button"
                  data-testid="claim-daily-reward-btn"
                  onClick={handleClaimDaily}
                  className="ps1-btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 border-[#fbbf24] px-3 py-2 font-pixel text-[9.5px] text-white uppercase shadow-[0_0_16px_rgba(251,191,36,0.35)]"
                >
                  <Ps1Screws inset="tight" />
                  <Gift className="h-4 w-4 text-[#fde047]" aria-hidden="true" />
                  <span>ЗАБРАТЬ НАГРАДУ (ДЕНЬ {todayDef.day})</span>
                </button>
              ) : (
                <div
                  data-testid="daily-reward-claimed-status"
                  className="ps1-lcd flex min-h-[42px] items-center justify-center gap-2 border-[#34d399] px-3 py-1.5 text-center font-pixel-body text-[11.5px] font-bold text-[#86efac]"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Награда на сегодня забрана! Возвращайся завтра 💜</span>
                </div>
              )}
            </div>
          );
        })()}

        {/* === ВКЛАДКА 3: ПРАЗДНИКИ (Календарь 2027 + подарки + памятные значки) === */}
        {subTab === 'holidays' && (
          <div className="soft-scroll flex-1 space-y-3 overflow-y-auto px-0.5 pt-0.5 pb-28">
            {activeHolidayEvent ? (
              <div
                data-testid="active-holiday-card"
                className="ps1-slot ps1-rarity-legendary animate-sheet-up p-3.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-pixel-body text-[12px] font-bold text-[#fde047] uppercase">
                    <span>{activeHolidayEvent.emoji}</span>
                    <span>Сегодня праздник!</span>
                  </span>
                  <span className="ps1-lcd px-2 py-0.5 font-pixel-body text-[11px] font-bold text-[#f5d0fe]">
                    {activeHolidayEvent.dateLabel}
                  </span>
                </div>

                <h3 className="font-pixel-body text-[15px] leading-snug font-bold text-white">
                  {activeHolidayEvent.letterTitle}
                </h3>

                <p className="mt-2 font-pixel-body text-[13.5px] leading-relaxed font-medium text-[#faf5ff]">
                  {activeHolidayEvent.letterBody}
                </p>

                <div className="ps1-lcd mt-3 px-3 py-2 font-pixel-body text-[12px] font-bold text-[#fde047]">
                  🎁 Подарок: {activeHolidayEvent.bonusNote}
                </div>

                {isActiveHolidayClaimed ? (
                  <div
                    data-testid="holiday-claimed-badge"
                    className="ps1-lcd mt-3 flex min-h-[44px] items-center justify-center gap-2 border-[#34d399] px-4 py-2 font-pixel-body text-[12.5px] font-bold text-[#86efac] uppercase"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Подарок получен · сохранено в архив</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="claim-holiday-gift-btn"
                    onClick={handleClaimHoliday}
                    className="ps1-btn-primary mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 px-4 py-2.5 font-pixel text-[10px] text-white uppercase"
                  >
                    <Ps1Screws inset="tight" />
                    <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Забрать подарок (+{activeHolidayEvent.coinReward})</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="ps1-module p-3.5 text-center">
                <Ps1Screws inset="tight" />
                <div className="text-2xl" aria-hidden="true">
                  📅✨
                </div>
                <h3 className="mt-1 font-pixel-body text-[14px] font-bold text-white">
                  Календарь особенных дат
                </h3>
                <p className="mt-1 font-pixel-body text-[12.5px] leading-relaxed text-[#d8c4f4]">
                  В праздничные дни комната Муррграда украшается особой атмосферой, а здесь
                  появляется тёплая открытка с подарком 💜
                </p>
              </div>
            )}

            {/* Памятные праздничные значки */}
            {state.holidayBadges.length > 0 && (
              <div className="ps1-module p-3">
                <Ps1Screws inset="tight" />
                <div className="mb-2 font-pixel-body text-[12px] font-bold text-[#f0abfc] uppercase">
                  Памятные значки и статусы
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {state.holidayBadges.map((badge) => (
                    <span
                      key={badge}
                      className="ps1-lcd border-[#fbbf24]/60 px-2.5 py-1 font-pixel-body text-[12px] font-bold text-[#fef08a]"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Полный список 5 праздничных дат года */}
            <div className="space-y-2">
              <div className="px-0.5 font-pixel-body text-[12px] font-bold text-[#d8b4fe] uppercase">
                Особые даты Муррграда
              </div>
              {calendarOverview.map((slot) => {
                const claimed = state.claimedHolidayIds.includes(slot.claimKey);
                return (
                  <div
                    key={slot.id}
                    className={`ps1-slot flex items-center justify-between gap-2.5 p-3 ${
                      slot.isToday
                        ? 'ps1-rarity-legendary'
                        : claimed
                          ? 'ps1-rarity-rare'
                          : 'ps1-rarity-common'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="ps1-module flex h-10 w-10 shrink-0 items-center justify-center text-xl">
                        {slot.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-pixel-body text-[13px] leading-snug font-bold text-white">
                          {slot.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-pixel-body text-[11.5px] font-semibold text-[#cbb8eb]">
                          <span>{slot.dateLabel}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-[#fde047] tabular-nums">
                            +{slot.coinReward}
                            <MurrCoinIcon className="h-3 w-3" />
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {claimed ? (
                        <span className="ps1-lcd inline-flex items-center gap-1 border-[#34d399] px-2 py-1 font-pixel-body text-[11px] font-bold text-[#86efac]">
                          <Check className="h-3 w-3" />
                          Забрано
                        </span>
                      ) : slot.isToday ? (
                        <span className="ps1-btn-active inline-flex px-2 py-1 font-pixel-body text-[11px] font-bold text-[#fde047] uppercase">
                          Сегодня!
                        </span>
                      ) : (
                        <span className="ps1-lcd inline-flex px-2 py-1 font-pixel-body text-[11px] font-semibold text-[#cbb8eb]">
                          Ждём дату
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* === ВКЛАДКА 3: ТРОФЕИ (Карта памяти PS1 — 4 уровня сложности) === */}
        {subTab === 'trophies' && (() => {
          const FILTER_OPTIONS: Array<{id: 'all' | AchievementCategory; label: string}> = [
            {id: 'all', label: 'ВСЕ'},
            {id: 'streaks', label: 'СТРИКИ'},
            {id: 'care', label: 'ЗАБОТА'},
            {id: 'arcade', label: 'АРКАДА'},
            {id: 'wardrobe', label: 'ШКАФ'},
            {id: 'atmosphere', label: 'ПОЧТА'},
          ];
          const filtered = achievements
            .filter((a) => trophyFilter === 'all' || a.definition.category === trophyFilter)
            .sort((a, b) => {
              const rank = (x: typeof a) => (x.unlocked && !x.claimed ? 0 : !x.unlocked ? 1 : 2);
              return rank(a) - rank(b);
            });

          return (
            <div className="soft-scroll flex-1 space-y-2.5 overflow-y-auto px-0.5 pt-0.5 pb-28">
              <div className="ps1-module flex items-center justify-between gap-2 px-3 py-2.5">
                <Ps1Screws inset="tight" />
                <div className="min-w-0">
                  <div className="font-pixel-body text-[13px] font-bold text-white">
                    Карта памяти · Трофеи PS1
                  </div>
                  <p className="mt-0.5 font-pixel-body text-[11.5px] text-[#cbb8eb]">
                    ОТКРЫТО: {unlockedTrophiesCount} / {achievements.length}
                    {claimableTrophiesCount > 0 ? ` · К сбору: ${claimableTrophiesCount}` : ''}
                  </p>
                </div>
                <div
                  data-testid="trophies-counter"
                  className="ps1-lcd shrink-0 px-2.5 py-1.5 font-pixel text-[10px] text-[#fde047] tabular-nums"
                >
                  {unlockedTrophiesCount}/{achievements.length}
                </div>
              </div>

              {/* Компактный фильтр категорий */}
              <div className="grid grid-cols-3 gap-1">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playUiTick(sfx);
                      setTrophyFilter(opt.id);
                    }}
                    className={`min-h-[30px] px-1.5 font-pixel-body text-[10.5px] font-bold uppercase ${
                      trophyFilter === opt.id ? 'ps1-btn-active text-white' : 'ps1-btn text-[#d8c4f4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {filtered.map(({definition, current, target, unlocked, claimed}) => {
                const isHiddenSecret = Boolean(definition.secret && !unlocked);
                const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
                const tierMeta = TIER_META[definition.tier];
                const slotClass = claimed
                  ? 'ps1-rarity-rare'
                  : unlocked
                    ? 'ps1-rarity-legendary'
                    : 'ps1-rarity-common';
                return (
                  <div
                    key={definition.id}
                    data-testid={`trophy-slot-${definition.id}`}
                    data-secret-hidden={isHiddenSecret ? 'true' : 'false'}
                    className={`ps1-slot ${slotClass} p-3 [content-visibility:auto] [contain-intrinsic-size:auto_124px]`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div
                          className={`ps1-module flex h-11 w-11 shrink-0 items-center justify-center text-2xl ${
                            unlocked ? '' : 'opacity-65 grayscale'
                          }`}
                        >
                          <span aria-hidden="true">{isHiddenSecret ? '❓' : definition.emoji}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-[2px] border px-1.5 py-0.5 font-pixel text-[7px] leading-none uppercase ${tierMeta.badgeClass}`}
                            >
                              {isHiddenSecret ? 'СЕКРЕТ' : tierMeta.label}
                            </span>
                            {!isHiddenSecret && definition.freeCaseReward && (
                              <span className="rounded-[2px] border border-[#f0abfc]/70 bg-[#2c0d3d] px-1.5 py-0.5 font-pixel-body text-[10px] leading-none font-bold text-[#f5d0fe]">
                                🎁 {definition.freeCaseReward.label}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 font-pixel-body text-[13.5px] leading-snug font-bold text-white">
                            {isHiddenSecret ? '???' : definition.title}
                          </h3>
                          <p className="mt-0.5 font-pixel-body text-[12px] leading-snug text-[#cbb8eb]">
                            {isHiddenSecret
                              ? 'Секретный трофей · Спрятан где-то в Муррграде'
                              : definition.description}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="ps1-lcd inline-flex items-center gap-1 border-[#fbbf24]/50 px-2 py-1 font-pixel text-[9.5px] leading-none text-[#fde047] tabular-nums">
                          {isHiddenSecret ? (
                            <span>???</span>
                          ) : (
                            <>
                              +{definition.coinReward}
                              <MurrCoinIcon className="h-3 w-3" />
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Прогресс-бар слота карты памяти */}
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="ps1-lcd h-3 flex-1 overflow-hidden p-[2px]">
                        <div
                          className={`h-full bg-gradient-to-r transition-[width] duration-300 ${
                            claimed
                              ? 'from-[#0284c7] to-[#38bdf8]'
                              : unlocked
                                ? 'from-[#fbbf24] to-[#f472b6]'
                                : tierMeta.barClass
                          }`}
                          style={{width: `${pct}%`}}
                        />
                      </div>
                      <span className="shrink-0 font-pixel-body text-[11.5px] font-bold text-[#e9ddff] tabular-nums">
                        {current}/{target}
                      </span>
                    </div>

                    {unlocked && !claimed && (
                      <button
                        type="button"
                        data-testid={`claim-trophy-${definition.id}`}
                        onClick={() => {
                          soundEngine.playUiConfirm(sfx);
                          claimAchievement(definition.id);
                        }}
                        className="ps1-btn-primary mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3 py-1.5 font-pixel-body text-[12px] font-bold text-white uppercase"
                      >
                        <Ps1Screws inset="tight" />
                        <Trophy className="h-3.5 w-3.5 text-[#fde047]" aria-hidden="true" />
                        <span>
                          Забрать +{definition.coinReward} монет
                          {definition.freeCaseReward ? ` и ${definition.freeCaseReward.label}` : ''}
                        </span>
                      </button>
                    )}

                    {claimed && (
                      <div className="mt-2 flex items-center justify-end gap-1 font-pixel-body text-[11.5px] font-bold text-[#86efac]">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Трофей получен</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Спрятанный весенний тюльпан квеста 8 Марта в углу окна Почты */}
        <March8TulipSpot
          tulipId="mail_screen"
          className="right-3 bottom-[calc(82px+var(--safe-bottom))] z-30"
          sizeClass="h-10 w-10"
        />
      </div>
    </div>
  );
};
