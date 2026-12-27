import React, {useMemo, useState} from 'react';
import {Gift, Shirt, Ticket} from 'lucide-react';
import {WARDROBE_ITEMS} from '../../data/stage2Content';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';
import {CasesTab} from '../wardrobe/CasesTab';
import {CouponsTab} from '../wardrobe/CouponsTab';
import {WardrobeTab} from '../wardrobe/WardrobeTab';

interface WardrobeCasesSheetProps {
  isOpen: boolean;
  onClose: () => void;
  isShaking?: boolean;
}

type SubTabId = 'wardrobe' | 'cases' | 'coupons';

export const WardrobeCasesSheet: React.FC<WardrobeCasesSheetProps> = ({
  isOpen,
  onClose,
  isShaking = false,
}) => {
  const {state} = useGameStore();
  const [subTab, setSubTab] = useState<SubTabId>('wardrobe');
  const [isFullscreenOverlay, setIsFullscreenOverlay] = useState<boolean>(false);

  const ownedWardrobeCount = useMemo(() => {
    const ownedSet = new Set(state.ownedItems);
    return WARDROBE_ITEMS.filter((item) => ownedSet.has(item.id)).length;
  }, [state.ownedItems]);

  if (!isOpen) return null;

  const sfx = state.preferences.soundEnabled;
  const activeCouponsCount = state.coupons.filter((c) => !c.used).length;

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const switchSubTab = (next: SubTabId) => {
    if (next !== subTab) {
      soundEngine.playUiTick(sfx);
      setSubTab(next);
    }
  };

  const renderSubTabs = (compact: boolean) => (
    <div
      role="tablist"
      aria-label="Разделы шкафа, кейсов и купонов"
      className={`ps1-lcd grid shrink-0 grid-cols-3 gap-1 p-1 ${compact ? 'mt-1.5' : 'mb-2.5 gap-1.5'}`}
    >
      <button
        type="button"
        role="tab"
        data-testid="subtab-wardrobe"
        aria-selected={subTab === 'wardrobe'}
        onClick={() => switchSubTab('wardrobe')}
        className={`flex items-center justify-center gap-1 font-pixel-body font-bold uppercase ${
          compact ? 'min-h-[32px] text-[11.5px]' : 'min-h-[38px] text-[12px]'
        } ${subTab === 'wardrobe' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'}`}
      >
        <Shirt className="h-3.5 w-3.5 shrink-0" />
        <span>Шкаф</span>
      </button>

      <button
        type="button"
        role="tab"
        data-testid="subtab-cases"
        aria-selected={subTab === 'cases'}
        onClick={() => switchSubTab('cases')}
        className={`flex items-center justify-center gap-1 font-pixel-body font-bold uppercase ${
          compact ? 'min-h-[32px] text-[11.5px]' : 'min-h-[38px] text-[12px]'
        } ${subTab === 'cases' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'}`}
      >
        <Gift className="h-3.5 w-3.5 shrink-0" />
        <span>Кейсы</span>
      </button>

      <button
        type="button"
        role="tab"
        data-testid="subtab-coupons"
        aria-selected={subTab === 'coupons'}
        onClick={() => switchSubTab('coupons')}
        className={`relative flex items-center justify-center gap-1 font-pixel-body font-bold uppercase ${
          compact ? 'min-h-[32px] text-[11.5px]' : 'min-h-[38px] text-[12px]'
        } ${subTab === 'coupons' ? 'ps1-btn-active' : 'ps1-btn text-[#d6c2f5]'}`}
      >
        <Ticket className="h-3.5 w-3.5 shrink-0" />
        <span>Купоны</span>
        {activeCouponsCount > 0 && (
          <span className="ps1-lcd ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center border-[#f43f5e] px-1 font-pixel-body text-[10.5px] leading-none font-bold text-[#fda4af] tabular-nums">
            {activeCouponsCount}
          </span>
        )}
      </button>
    </div>
  );

  // Полноэкранная непрозрачная PS1-примерочная на вкладке «ШКАФ» (звёздочки из комнаты не просвечивают!)
  if (subTab === 'wardrobe') {
    return (
      <div
        data-testid="wardrobe-screen"
        className="absolute inset-0 z-40 flex h-full w-full flex-col overflow-hidden bg-[#12091f] pb-[calc(68px+max(10px,var(--safe-bottom)))]"
        role="dialog"
        aria-modal="true"
        aria-label="Шкаф — PS1-примерочная"
      >
        {/* Закреплённая PS1-шапка с учётом Dynamic Island */}
        <header className="relative z-20 shrink-0 border-b-2 border-[#090410] bg-[#1a0d2e] px-2 pt-[max(env(safe-area-inset-top),28px)] pb-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.65)] min-[500px]:pt-[40px]">
          <div className="ps1-titlebar relative flex items-center justify-between gap-2 px-2.5 py-1.5">
            <Ps1Screws inset="tight" />
            <div className="flex min-w-0 items-center gap-2 pl-1">
              <PixelIcon name="wardrobe" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
              <h2 className="font-pixel truncate text-[10px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
                ШКАФ
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div
                data-testid="wardrobe-unlocked-counter"
                title="Открыто вещей в Шкафу"
                className="ps1-lcd flex h-7 items-center gap-1 px-2 font-pixel-body text-[11px] leading-none font-bold text-[#e9d5ff] tabular-nums"
              >
                <span className="text-[#f0abfc]">{ownedWardrobeCount}</span>
                <span className="text-[#8f74b8]">/</span>
                <span>{WARDROBE_ITEMS.length}</span>
              </div>

              <div className="ps1-lcd flex h-7 items-center gap-1 px-1.5">
                <MurrCoinIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="font-pixel text-[9.5px] leading-none text-[#fde047] tabular-nums">
                  {state.economy.coins}
                </span>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Закрыть Шкаф"
                className="ps1-btn pointer-events-auto relative z-30 flex h-7 w-7 items-center justify-center text-[#f5eeff]"
              >
                <PixelIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {renderSubTabs(true)}
        </header>

        {/* Интерактивная PS1-примерочная: 3D-подиум + Карта памяти */}
        <WardrobeTab onGoToCases={() => switchSubTab('cases')} />
      </div>
    );
  }

  // Вкладки «КЕЙСЫ» (рулетка) и «КУПОНЫ» — сохранены без изменений!
  return (
    <div
      className={`absolute inset-0 flex flex-col justify-end bg-[#090412]/68 ${
        isFullscreenOverlay
          ? 'z-[55] p-0'
          : 'z-40 px-1.5 pt-[max(env(safe-area-inset-top),28px)] min-[500px]:pt-[42px]'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Кейсы, Шкаф и Купоны"
      onClick={isFullscreenOverlay ? undefined : handleClose}
    >
      <div
        className={`ps1-window animate-sheet-up flex w-full flex-col p-2.5 ${
          isFullscreenOverlay
            ? 'h-full pt-[max(env(safe-area-inset-top),28px)] pb-[max(14px,var(--safe-bottom))] min-[500px]:pt-[42px]'
            : 'h-[min(88dvh,100%)] max-h-full'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <Ps1Screws inset="normal" />

        {/* Отдельная рельефная шапка окна */}
        <div className="ps1-titlebar mb-2.5 flex shrink-0 items-center justify-between gap-2 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <PixelIcon name="wardrobe" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
            <h2 className="font-pixel truncate text-[10px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
              КЕЙСЫ И ШКАФ
            </h2>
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
              aria-label="Закрыть Кейсы и Шкаф"
              className="ps1-btn pointer-events-auto relative z-30 flex h-8 w-8 items-center justify-center text-[#f5eeff]"
            >
              <PixelIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 3-сегментный консольный переключатель вкладок */}
        {renderSubTabs(false)}

        {/* Active Subtab Content */}
        {subTab === 'cases' && (
          <CasesTab
            onGoToWardrobe={() => switchSubTab('wardrobe')}
            onGoToCoupons={() => switchSubTab('coupons')}
            onFullscreenOverlayChange={setIsFullscreenOverlay}
            isShaking={isShaking}
          />
        )}
        {subTab === 'coupons' && <CouponsTab onGoToCases={() => switchSubTab('cases')} />}
      </div>
    </div>
  );
};
