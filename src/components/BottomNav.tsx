import React from 'react';
import type {NavTabId} from '../game/gameLogic';
import {useGameStore} from '../store/useGameStore';
import {soundEngine} from '../utils/soundEngine';
import {PixelIcon, Ps1Screws, type PixelIconName} from './ui/Ps1Hardware';

const NAV_ITEMS: {
  id: NavTabId;
  label: string;
  ariaLabel: string;
  icon: PixelIconName;
  nyIcon: PixelIconName;
  valIcon: PixelIconName;
  m8Icon: PixelIconName;
}[] = [
  {
    id: 'room',
    label: 'Комната',
    ariaLabel: 'Комната — главный экран',
    icon: 'room',
    nyIcon: 'nyRoom',
    valIcon: 'valRoom',
    m8Icon: 'm8Room',
  },
  {
    id: 'fridge',
    label: 'Еда',
    ariaLabel: 'Холодильник — покормить котёнка',
    icon: 'fridge',
    nyIcon: 'nyFridge',
    valIcon: 'valFridge',
    m8Icon: 'm8Fridge',
  },
  {
    id: 'wardrobe',
    label: 'Шкаф',
    ariaLabel: 'Кейсы и Шкаф',
    icon: 'wardrobe',
    nyIcon: 'nyWardrobe',
    valIcon: 'valWardrobe',
    m8Icon: 'm8Wardrobe',
  },
  {
    id: 'games',
    label: 'Игры',
    ariaLabel: 'Игры Муррграда',
    icon: 'games',
    nyIcon: 'nyGames',
    valIcon: 'valGames',
    m8Icon: 'm8Games',
  },
  {
    id: 'mail',
    label: 'Почта',
    ariaLabel: 'Почта Муррграда',
    icon: 'mail',
    nyIcon: 'nyMail',
    valIcon: 'valMail',
    m8Icon: 'm8Mail',
  },
];

export const BottomNav: React.FC = () => {
  const {state, activeTab, setActiveTab, setIsMusicOpen, unreadMailCount, activeEventTheme} =
    useGameStore();
  const isNewYear = activeEventTheme === 'newyear';
  const isValentine = activeEventTheme === 'valentine';
  const isMarch8 = activeEventTheme === 'march8';

  const handleSelect = (id: NavTabId) => {
    soundEngine.playUiTick(state.preferences.soundEnabled);
    setIsMusicOpen(false);
    if (id !== 'room' && activeTab === id) {
      setActiveTab('room');
    } else {
      setActiveTab(id);
    }
  };

  return (
    <nav
      aria-label="Нижняя навигация"
      className="pb-safe pointer-events-none absolute inset-x-0 bottom-0 z-50 bg-transparent px-2 pt-1"
    >
      {/* 5 раздельных парящих квадратных 3D-кнопок из полупрозрачного пластика */}
      <div className="pointer-events-auto grid grid-cols-5 items-stretch gap-1.5">
        {NAV_ITEMS.map(({id, label, ariaLabel, icon, nyIcon, valIcon, m8Icon}) => {
          const isActive = activeTab === id;
          const showMailBadge = id === 'mail' && unreadMailCount > 0;
          const iconName = isNewYear
            ? nyIcon
            : isValentine
              ? valIcon
              : isMarch8
                ? m8Icon
                : icon;
          return (
            <button
              key={id}
              type="button"
              data-testid={`nav-tab-${id}`}
              data-icon-name={iconName}
              onClick={() => handleSelect(id)}
              aria-label={
                showMailBadge ? `${ariaLabel} (непрочитано: ${unreadMailCount})` : ariaLabel
              }
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-0.5 py-1.5 ${
                isActive ? 'ps1-btn-active' : 'ps1-btn'
              }`}
            >
              <Ps1Screws inset="tight" />
              {showMailBadge && (
                <span
                  data-testid="mail-unread-badge"
                  className={`ps1-lcd absolute -top-1.5 -right-1 z-20 inline-flex min-h-[18px] min-w-[18px] items-center justify-center px-1 font-pixel-body text-[11px] leading-none font-bold text-[#fef08a] tabular-nums ${
                    isNewYear
                      ? 'border-[#f5c451] bg-[#7f1d1d] shadow-[0_0_8px_rgba(245,196,81,0.85)]'
                      : isValentine
                        ? 'border-[#ff9ad5] bg-[#be185d] shadow-[0_0_8px_rgba(255,77,166,0.9)]'
                        : isMarch8
                          ? 'border-[#66f2ce] bg-[#be326e] shadow-[0_0_8px_rgba(255,143,184,0.9)]'
                          : 'border-[#f472b6] bg-[#581c87] shadow-[0_0_8px_rgba(244,114,182,0.85)]'
                  }`}
                >
                  {unreadMailCount > 9 ? '9+' : unreadMailCount}
                </span>
              )}
              <PixelIcon
                name={iconName}
                className={`h-[19px] w-[19px] transition-transform ${
                  isNewYear
                    ? isActive
                      ? 'scale-105 text-[#ffe082] drop-shadow-[0_0_6px_rgba(245,196,81,0.92)]'
                      : 'text-[#f3e5bd]'
                    : isValentine
                      ? isActive
                        ? 'scale-105 text-[#ffd1eb] drop-shadow-[0_0_7px_rgba(255,77,166,0.95)]'
                        : 'text-[#ff9ad5]'
                      : isMarch8
                        ? isActive
                          ? 'scale-105 text-[#ffe4f0] drop-shadow-[0_0_7px_rgba(102,242,206,0.95)]'
                          : 'text-[#66f2ce]'
                        : isActive
                          ? 'scale-105 text-[#f5d0fe] drop-shadow-[0_0_6px_rgba(240,171,252,0.85)]'
                          : 'text-[#d8c4f4]'
                }`}
              />
              <span
                className={`font-pixel-body w-full text-center text-[11px] leading-none font-bold tracking-[-0.02em] whitespace-nowrap uppercase ${
                  isNewYear
                    ? isActive
                      ? 'text-[#fffbeb]'
                      : 'text-[#e7dec6]'
                    : isValentine
                      ? isActive
                        ? 'text-[#fff5fb]'
                        : 'text-[#f8bede]'
                      : isMarch8
                        ? isActive
                          ? 'text-[#ffffff]'
                          : 'text-[#d1faee]'
                        : isActive
                          ? 'text-white'
                          : 'text-[#dfd0f5]'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
