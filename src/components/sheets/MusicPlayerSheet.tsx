import React, {useEffect, useRef, useState} from 'react';
import {Disc3, Pause, Play, SkipBack, SkipForward} from 'lucide-react';
import {hasCustomAssetSync} from '../../config/assets';
import {PLAYLIST_TRACKS} from '../../data/gameContent';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface MusicPlayerSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const MusicPlayerSheet: React.FC<MusicPlayerSheetProps> = ({isOpen, onClose}) => {
  const {state, isMusicPlaying, setIsMusicPlaying, assetsReady} = useGameStore();
  const [trackIndex, setTrackIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [realDuration, setRealDuration] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const sfx = state.preferences.soundEnabled;
  const track = PLAYLIST_TRACKS[trackIndex];
  const hasRealAudio = assetsReady && hasCustomAssetSync(track.src);
  const totalDuration = realDuration ?? track.durationSec;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (!hasRealAudio) {
      el.pause();
      setRealDuration(null);
      return;
    }

    el.src = track.src;
    el.load();
    if (isMusicPlaying) {
      void el.play().catch(() => {
        setIsMusicPlaying(false);
      });
    }
  }, [track.src, hasRealAudio, setIsMusicPlaying]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !hasRealAudio) return;
    if (isMusicPlaying) {
      void el.play().catch(() => setIsMusicPlaying(false));
    } else {
      el.pause();
    }
  }, [isMusicPlaying, hasRealAudio, setIsMusicPlaying]);

  useEffect(() => {
    if (!isMusicPlaying || hasRealAudio) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= track.durationSec) {
          setTrackIndex((i) => (i + 1) % PLAYLIST_TRACKS.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isMusicPlaying, hasRealAudio, track.durationSec]);

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleSelectTrack = (index: number) => {
    soundEngine.playUiConfirm(sfx);
    setTrackIndex(index);
    setElapsedSec(0);
    setIsMusicPlaying(true);
  };

  const handlePrev = () => {
    soundEngine.playUiTick(sfx);
    setTrackIndex((i) => (i - 1 + PLAYLIST_TRACKS.length) % PLAYLIST_TRACKS.length);
    setElapsedSec(0);
  };

  const handleNext = () => {
    soundEngine.playUiTick(sfx);
    setTrackIndex((i) => (i + 1) % PLAYLIST_TRACKS.length);
    setElapsedSec(0);
  };

  const progressPct = Math.min(100, (elapsedSec / Math.max(1, totalDuration)) * 100);

  return (
    <>
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => {
          if (hasRealAudio) setElapsedSec(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setRealDuration(e.currentTarget.duration);
          }
        }}
        onEnded={handleNext}
      />

      {isOpen && (
        <div
          className="absolute inset-0 z-[55] flex flex-col justify-end bg-[#090412]/70 px-1.5 pt-[max(env(safe-area-inset-top),28px)] min-[500px]:pt-[42px]"
          role="dialog"
          aria-modal="true"
          aria-label="Музыкальный плеер Муррграда"
          onClick={handleClose}
        >
          <div
            className="ps1-window animate-sheet-up flex max-h-full w-full flex-col p-2.5 pb-[calc(18px+var(--safe-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <Ps1Screws inset="normal" />

            {/* Рельефная шапка CD-плеера */}
            <div className="ps1-titlebar mb-2.5 flex shrink-0 items-center justify-between gap-2 px-2.5 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <PixelIcon name="music" className="h-4 w-4 shrink-0 text-[#f0abfc]" />
                <h2 className="font-pixel truncate text-[10px] leading-none text-white uppercase drop-shadow-[0_1px_0_#090410]">
                  CD-ПЛЕЕР МУРРГРАДА
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Закрыть музыкальный плеер"
                className="ps1-btn pointer-events-auto relative z-30 flex h-8 w-8 shrink-0 items-center justify-center"
              >
                <PixelIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Spinning CD / Vinyl + LCD Now Playing */}
            <div className="ps1-lcd mb-3 flex shrink-0 items-center gap-3.5 p-3">
              <div className="relative flex h-18 w-18 shrink-0 items-center justify-center">
                <div
                  className={`relative flex h-18 w-18 items-center justify-center rounded-full border-2 border-[#c4b5fd]/60 bg-gradient-to-br from-[#1b0f2f] via-[#341c5a] to-[#0a0514] ${
                    isMusicPlaying ? 'animate-vinyl-spin' : ''
                  }`}
                >
                  <div className="absolute inset-2 rounded-full border border-white/15" />
                  <div className="absolute inset-4 rounded-full border border-white/15" />
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-black"
                    style={{backgroundColor: track.vinylColor}}
                  >
                    <div className="h-2.5 w-2.5 rounded-full bg-[#090410]" />
                  </div>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="truncate font-pixel-body text-[15px] font-bold text-white">
                  {track.artist}
                </div>
                <div className="truncate font-pixel-body text-xs font-semibold text-[#f0abfc]">
                  {track.title}
                </div>

                {/* Progress bar */}
                <div className="mt-2">
                  <div className="h-2.5 w-full overflow-hidden border border-[#c4b5fd]/35 bg-[#090410] p-[1px]">
                    <div
                      className="h-full bg-gradient-to-r from-[#a855f7] to-[#f472b6] transition-[width] duration-300"
                      style={{width: `${progressPct}%`}}
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-pixel-body text-[11px] font-bold text-[#cbb8eb] tabular-nums">
                    <span>{formatSec(elapsedSec)}</span>
                    <span>{formatSec(totalDuration)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Hardware Playback Controls */}
            <div className="mb-3 flex shrink-0 items-center justify-center gap-4">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Предыдущий трек"
                className="ps1-btn flex h-11 w-12 items-center justify-center"
              >
                <SkipBack className="h-5 w-5 text-[#e9ddff]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiConfirm(sfx);
                  setIsMusicPlaying(!isMusicPlaying);
                }}
                aria-label={isMusicPlaying ? 'Пауза' : 'Воспроизвести'}
                className="ps1-btn-primary flex h-12 w-16 items-center justify-center text-white"
              >
                <Ps1Screws inset="tight" />
                {isMusicPlaying ? (
                  <Pause className="h-5 w-5 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Следующий трек"
                className="ps1-btn flex h-11 w-12 items-center justify-center"
              >
                <SkipForward className="h-5 w-5 text-[#e9ddff]" />
              </button>
            </div>

            {!hasRealAudio && (
              <p className="ps1-lcd mb-2.5 shrink-0 px-3 py-2 text-center font-pixel-body text-[11px] font-medium text-[#cbb8eb]">
                Трек готов к загрузке · Добавь файл{' '}
                <span className="font-bold text-white">public{track.src}</span>
              </p>
            )}

            {/* Tracklist as PS1 Memory Card slots */}
            <div className="soft-scroll flex-1 space-y-2 overflow-y-auto px-0.5 pb-4">
              {PLAYLIST_TRACKS.map((item, idx) => {
                const isSelected = idx === trackIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTrack(idx)}
                    aria-label={`Включить трек ${item.artist} — ${item.title}`}
                    className={`ps1-slot flex min-h-[50px] w-full items-center justify-between px-3 py-2 text-left ${
                      isSelected ? 'ps1-rarity-epic' : 'ps1-rarity-common'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Disc3
                        className={`h-5 w-5 shrink-0 ${
                          isSelected && isMusicPlaying
                            ? 'animate-vinyl-spin text-[#f0abfc]'
                            : 'text-[#c084fc]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-pixel-body text-[13.5px] font-bold text-white">
                          {item.artist}
                        </div>
                        <div className="truncate font-pixel-body text-xs text-[#cbb8eb]">
                          {item.title}
                        </div>
                      </div>
                    </div>
                    <span className="ml-2 shrink-0 font-pixel-body text-[11.5px] font-bold text-[#cbb8eb] tabular-nums">
                      {formatSec(item.durationSec)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
