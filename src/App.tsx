import React, {Suspense, lazy, useEffect, useRef, useState} from 'react';
import {BottomNav} from './components/BottomNav';
import {GameStage} from './components/GameStage';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PS1BootScreen} from './components/PS1BootScreen';
import {TopHud} from './components/TopHud';
import {MusicPlayerSheet} from './components/sheets/MusicPlayerSheet';
import {advanceDevModeSequence} from './config/debug';
import {canShowNyWelcome} from './game/newYearEvent';
import {GameStoreProvider, useGameStoreShallow} from './store/useGameStore';
import {
  prioritizeAssetGroup,
  startBackgroundAssetPreload,
} from './utils/assetPreloader';

const KittenIntroOverlay = lazy(() =>
  import('./components/KittenIntroOverlay').then((m) => ({default: m.KittenIntroOverlay})),
);
const FridgeSheet = lazy(() =>
  import('./components/sheets/FridgeSheet').then((m) => ({default: m.FridgeSheet})),
);
const GamesSheet = lazy(() =>
  import('./components/sheets/GamesSheet').then((m) => ({default: m.GamesSheet})),
);
const MailSheet = lazy(() =>
  import('./components/sheets/MailSheet').then((m) => ({default: m.MailSheet})),
);
const March8QuestModal = lazy(() =>
  import('./components/sheets/March8QuestModal').then((m) => ({default: m.March8QuestModal})),
);
const NewYearGiftsModal = lazy(() =>
  import('./components/sheets/NewYearGiftsModal').then((m) => ({default: m.NewYearGiftsModal})),
);
const NewYearWelcomeModal = lazy(() =>
  import('./components/sheets/NewYearWelcomeModal').then((m) => ({
    default: m.NewYearWelcomeModal,
  })),
);
const PolaroidViewerModal = lazy(() =>
  import('./components/sheets/PolaroidViewerModal').then((m) => ({
    default: m.PolaroidViewerModal,
  })),
);
const SettingsModal = lazy(() =>
  import('./components/sheets/SettingsModal').then((m) => ({default: m.SettingsModal})),
);
const ValentineEventModal = lazy(() =>
  import('./components/sheets/ValentineEventModal').then((m) => ({
    default: m.ValentineEventModal,
  })),
);
const WardrobeCasesSheet = lazy(() =>
  import('./components/sheets/WardrobeCasesSheet').then((m) => ({
    default: m.WardrobeCasesSheet,
  })),
);
const DebugOverlay = lazy(() =>
  import('./components/debug/DebugOverlay').then((m) => ({default: m.DebugOverlay})),
);

const CrtScanlinesOverlay: React.FC<{dimmed: boolean}> = React.memo(({dimmed}) => (
  <div
    data-testid="ps1-crt-overlay"
    data-dimmed={dimmed ? 'true' : 'false'}
    aria-hidden="true"
    className={`ps1-crt-scanlines pointer-events-none select-none absolute inset-0 z-[59] transition-opacity duration-200 ${
      dimmed ? 'opacity-35' : 'opacity-100'
    }`}
  />
));

const MurrgradAppShell: React.FC = () => {
  const {
    activeRoom,
    furPresetId,
    equipped,
    soundEnabled,
    vertexWobble,
    dithering16Bit,
    crtCurvatureRgb,
    dualshockHaptics,
    crtEnabled,
    hapticShakeTick,
    activeTab,
    setActiveTab,
    isMusicOpen,
    setIsMusicOpen,
    isSettingsOpen,
    setIsSettingsOpen,
    isPolaroidOpen,
    setIsPolaroidOpen,
    isNyGiftsOpen,
    setIsNyGiftsOpen,
    isValentineEventOpen,
    setIsValentineEventOpen,
    isMarch8ModalOpen,
    setIsMarch8ModalOpen,
    isDebugMenuOpen,
    isDebugAuthOpen,
    openDebugAuth,
    resolvedTheme,
    activeEventTheme,
    toastMessage,
    introSeen,
    nyWelcomeShown,
    nyWelcomeClaimed,
    claimedGiftIds,
  } = useGameStoreShallow((s) => ({
    activeRoom: s.state.preferences.activeRoom,
    furPresetId: s.state.appearance.furPresetId,
    equipped: s.state.equipped,
    soundEnabled: s.state.preferences.soundEnabled,
    vertexWobble: s.state.preferences.vertexWobble,
    dithering16Bit: s.state.preferences.dithering16Bit,
    crtCurvatureRgb: s.state.preferences.crtCurvatureRgb,
    dualshockHaptics: s.state.preferences.dualshockHaptics,
    crtEnabled: s.crtEnabled,
    hapticShakeTick: s.hapticShakeTick,
    activeTab: s.activeTab,
    setActiveTab: s.setActiveTab,
    isMusicOpen: s.isMusicOpen,
    setIsMusicOpen: s.setIsMusicOpen,
    isSettingsOpen: s.isSettingsOpen,
    setIsSettingsOpen: s.setIsSettingsOpen,
    isPolaroidOpen: s.isPolaroidOpen,
    setIsPolaroidOpen: s.setIsPolaroidOpen,
    isNyGiftsOpen: s.isNyGiftsOpen,
    setIsNyGiftsOpen: s.setIsNyGiftsOpen,
    isValentineEventOpen: s.isValentineEventOpen,
    setIsValentineEventOpen: s.setIsValentineEventOpen,
    isMarch8ModalOpen: s.isMarch8ModalOpen,
    setIsMarch8ModalOpen: s.setIsMarch8ModalOpen,
    isDebugMenuOpen: s.isDebugMenuOpen,
    isDebugAuthOpen: s.isDebugAuthOpen,
    openDebugAuth: s.openDebugAuth,
    resolvedTheme: s.resolvedTheme,
    activeEventTheme: s.activeEventTheme,
    toastMessage: s.toastMessage,
    introSeen: s.state.introSeen,
    nyWelcomeShown: s.state.nyWelcomeShown,
    nyWelcomeClaimed: s.state.nyWelcomeClaimed,
    claimedGiftIds: s.state.claimedGiftIds,
  }));

  const [bootDone, setBootDone] = useState<boolean>(false);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const devKeyBufferRef = useRef('');

  // Лёгкий глобальный слушатель `devmode` (чтобы тяжёлый DebugOverlay подгружался лениво только при открытии)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }
      const res = advanceDevModeSequence(devKeyBufferRef.current, e.key);
      devKeyBufferRef.current = res.nextBuffer;
      if (res.matched) {
        openDebugAuth();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDebugAuth]);

  useEffect(() => {
    if (!dualshockHaptics || hapticShakeTick === 0) {
      setIsShaking(false);
      return;
    }
    setIsShaking(true);
    const tid = window.setTimeout(() => setIsShaking(false), 160);
    return () => {
      window.clearTimeout(tid);
      setIsShaking(false);
    };
  }, [hapticShakeTick, dualshockHaptics]);

  // Этап 2: запускаем тихую фоновую догрузку оставшихся ассетов после входа в комнату
  useEffect(() => {
    if (bootDone) {
      startBackgroundAssetPreload();
    }
  }, [bootDone]);

  // Приоритетная подгрузка по требованию при открытии вкладок или смене комнаты/праздника
  useEffect(() => {
    if (!bootDone) return;
    if (activeTab === 'fridge' || activeTab === 'wardrobe' || activeTab === 'games') {
      void prioritizeAssetGroup(activeTab);
    }
  }, [bootDone, activeTab]);

  useEffect(() => {
    if (!bootDone) return;
    void prioritizeAssetGroup('rooms');
  }, [bootDone, activeRoom]);

  useEffect(() => {
    if (!bootDone) return;
    if (activeEventTheme === 'newyear' || activeEventTheme === 'valentine' || activeEventTheme === 'march8') {
      void prioritizeAssetGroup(activeEventTheme);
    }
  }, [bootDone, activeEventTheme]);

  useEffect(() => {
    if (!bootDone) return;
    if (isPolaroidOpen) {
      void prioritizeAssetGroup('polaroids');
    }
  }, [bootDone, isPolaroidOpen]);

  const nyWelcomeEligible = canShowNyWelcome(
    {nyWelcomeShown, nyWelcomeClaimed, claimedGiftIds},
    activeEventTheme,
  );

  useEffect(() => {
    if (bootDone && !introSeen && nyWelcomeEligible) {
      void import('./components/sheets/NewYearWelcomeModal');
    }
  }, [bootDone, introSeen, nyWelcomeEligible]);

  const closeActiveSheet = () => setActiveTab('room');
  const isPs1Mode = crtEnabled;
  const showFirstLaunchIntro = bootDone && !introSeen;
  const showNyWelcome = bootDone && introSeen && nyWelcomeEligible;

  const hasOpenModal =
    activeTab !== 'room' ||
    isMusicOpen ||
    isSettingsOpen ||
    isPolaroidOpen ||
    isNyGiftsOpen ||
    isValentineEventOpen ||
    isMarch8ModalOpen ||
    isDebugMenuOpen ||
    isDebugAuthOpen ||
    showFirstLaunchIntro ||
    showNyWelcome;

  return (
    <div
      className={`flex h-[100dvh] w-[100vw] items-center justify-center overflow-hidden transition-colors duration-500 ${
        activeEventTheme === 'newyear'
          ? 'bg-[radial-gradient(ellipse_at_top,#173f33_0%,#0b211a_58%,#040e0b_100%)]'
          : activeEventTheme === 'valentine'
            ? 'bg-[radial-gradient(ellipse_at_top,#521740_0%,#26091e_58%,#11030d_100%)]'
            : activeEventTheme === 'march8'
              ? 'bg-[radial-gradient(ellipse_at_top,#1b5249_0%,#0d2b26_58%,#041210_100%)]'
              : resolvedTheme === 'night'
                ? 'bg-[radial-gradient(ellipse_at_top,#2a1647_0%,#110820_58%,#080412_100%)]'
                : 'bg-[radial-gradient(ellipse_at_top,#fde2f3_0%,#e9d5ff_55%,#ddd6fe_100%)]'
      }`}
    >
      {/*
        Строго под iPhone 15 (393×852 CSS px):
        - На мобильных (<500px): сразу full-screen 100vw × 100dvh без внешней рамки и без фейкового островка
        - На широких экранах (>=500px / десктоп): аккуратно центрируется в вертикальной рамке iPhone 15
        - НИКОГДА не вешаем transform/shake на phone-viewport, чтобы не ломать position: fixed и HUD!
      */}
      <div
        data-testid="phone-viewport"
        data-event-theme={activeEventTheme}
        className={`relative h-[100dvh] w-[100vw] overflow-hidden min-[500px]:h-[min(872px,96dvh)] min-[500px]:w-[413px] min-[500px]:rounded-[52px] min-[500px]:border-[10px] min-[500px]:border-[#1c1629] min-[500px]:shadow-2xl min-[500px]:ring-1 min-[500px]:ring-white/25 ${
          isPs1Mode ? 'ps1-mode' : ''
        } ${vertexWobble ? 'ps1-vertex-wobble' : ''} ${
          crtCurvatureRgb ? 'ps1-crt-rgb-active' : ''
        }`}
      >
        {/* Блокирующий загрузочный экран BIOS PS1 при холодном старте */}
        {!bootDone && (
          <PS1BootScreen
            activeRoom={activeRoom}
            activeEventTheme={activeEventTheme}
            isNight={resolvedTheme === 'night'}
            furPresetId={furPresetId}
            equipped={equipped}
            soundEnabled={soundEnabled}
            onEnterGame={() => setBootDone(true)}
          />
        )}

        {/* Атмосферное интро первого запуска и последовательное новогоднее поздравление */}
        <Suspense fallback={null}>
          {showFirstLaunchIntro && <KittenIntroOverlay />}
          {showNyWelcome && <NewYearWelcomeModal />}
        </Suspense>

        {/* Decorative Dynamic Island visible ONLY on wide desktop preview (>=500px) */}
        <div
          data-testid="desktop-dynamic-island"
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-2.5 left-1/2 z-[60] hidden h-[24px] w-[108px] -translate-x-1/2 rounded-full bg-[#0b0812] shadow-inner min-[500px]:block"
        />

        {/* Subtle warm analog film grain overlay */}
        <div
          aria-hidden="true"
          className="film-grain-overlay pointer-events-none select-none absolute inset-0 z-[58]"
        />

        {/* Experimental 16-bit Bayer Dithering Overlay (dims cleanly over text modals) */}
        {dithering16Bit && (
          <div
            data-testid="ps1-dithering-overlay"
            data-dimmed={hasOpenModal ? 'true' : 'false'}
            aria-hidden="true"
            className={`ps1-dither-16bit-overlay pointer-events-none select-none absolute inset-0 z-[58] ${
              hasOpenModal ? 'ps1-overlay-dimmed' : ''
            }`}
          />
        )}

        {/* Permanent PS1 CRT scanlines overlay (full clarity on room, dimmed ~3x over text modals) */}
        {isPs1Mode && <CrtScanlinesOverlay dimmed={hasOpenModal} />}

        {/* Experimental CRT Curvature & RGB Phosphor Bezel (dims cleanly over text modals) */}
        {crtCurvatureRgb && (
          <div
            data-testid="ps1-crt-curvature-overlay"
            data-dimmed={hasOpenModal ? 'true' : 'false'}
            aria-hidden="true"
            className={`ps1-crt-curvature-overlay pointer-events-none select-none absolute inset-0 z-[59] ${
              hasOpenModal ? 'ps1-overlay-dimmed' : ''
            }`}
          />
        )}

        {/* Offline banner when disconnected */}
        <OfflineIndicator />

        {/* Global Floating Toast (e.g. Coupon Activated signal to Catboy) */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="animate-sheet-up pointer-events-none absolute inset-x-4 top-[calc(var(--safe-top)+52px)] z-[90] flex justify-center"
          >
            <div className="ps1-btn-active px-4 py-2 text-center font-pixel-body text-xs font-bold text-[#faf5ff]">
              {toastMessage}
            </div>
          </div>
        )}

        {/* Main Interactive Room & Kitten — isolated shake wrapper (never touches HUD/modals/fixed) */}
        <div
          data-testid="ps1-shake-stage"
          className={`relative h-full w-full ${
            isShaking && activeTab === 'room' ? 'ps1-dualshock-shake' : ''
          }`}
        >
          <GameStage isRoomPaused={hasOpenModal || !bootDone} />
        </div>

        {/* Compact Indie-Zine Top HUD */}
        <TopHud />

        {/* Lazy-loaded Bottom Sheets & Modals (монтируются строго по открытию) */}
        <Suspense fallback={null}>
          {activeTab === 'fridge' && <FridgeSheet isOpen onClose={closeActiveSheet} />}
          {activeTab === 'games' && (
            <GamesSheet
              isOpen
              onClose={closeActiveSheet}
              isShaking={isShaking && activeTab === 'games'}
            />
          )}
          {activeTab === 'wardrobe' && (
            <WardrobeCasesSheet
              isOpen
              onClose={closeActiveSheet}
              isShaking={isShaking && activeTab === 'wardrobe'}
            />
          )}
          {activeTab === 'mail' && <MailSheet isOpen onClose={closeActiveSheet} />}
          {isSettingsOpen && (
            <SettingsModal isOpen onClose={() => setIsSettingsOpen(false)} />
          )}
          {isNyGiftsOpen && (
            <NewYearGiftsModal isOpen onClose={() => setIsNyGiftsOpen(false)} />
          )}
          {isValentineEventOpen && (
            <ValentineEventModal isOpen onClose={() => setIsValentineEventOpen(false)} />
          )}
          {isMarch8ModalOpen && (
            <March8QuestModal isOpen onClose={() => setIsMarch8ModalOpen(false)} />
          )}
          {isPolaroidOpen && (
            <PolaroidViewerModal isOpen onClose={() => setIsPolaroidOpen(false)} />
          )}
          {(isDebugAuthOpen || isDebugMenuOpen) && <DebugOverlay />}
        </Suspense>

        {/* Persistent Music Player (audio stays mounted even when closed) */}
        <MusicPlayerSheet isOpen={isMusicOpen} onClose={() => setIsMusicOpen(false)} />

        {/* 5-Tab Bottom Navigation Bar */}
        <BottomNav />

        {/* Subtle Home Indicator line visible ONLY inside wide desktop preview frame (>=500px) */}
        <div
          data-testid="desktop-home-indicator"
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-1.5 left-1/2 z-[60] hidden h-1 w-[124px] -translate-x-1/2 rounded-full bg-purple-950/35 min-[500px]:block dark:bg-white/40"
        />
      </div>
    </div>
  );
};

export default function App() {
  return (
    <GameStoreProvider>
      <MurrgradAppShell />
    </GameStoreProvider>
  );
}
