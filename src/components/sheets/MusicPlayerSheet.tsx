import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Disc3, Pause, Play, SkipBack, SkipForward} from 'lucide-react';
import {PLAYLIST_TRACKS} from '../../data/gameContent';
import {
  CD_PLAYER_DEFAULT_VOLUME,
  CD_PLAYER_FOOTNOTE,
  clampSeekTime,
  formatTrackTime,
  getCdPlayerStatusLabel,
  getNextTrackIndex,
  getPrevTrackIndex,
  type CdPlayerStatus,
} from '../../game/musicPlayerLogic';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {PixelIcon, Ps1Screws} from '../ui/Ps1Hardware';

interface MusicPlayerSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MusicPlayerSheet: React.FC<MusicPlayerSheetProps> = ({isOpen, onClose}) => {
  const {state, isMusicPlaying, setIsMusicPlaying} = useGameStore();
  const [trackIndex, setTrackIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [realDurations, setRealDurations] = useState<Record<string, number>>({});
  const [playerStatus, setPlayerStatus] = useState<CdPlayerStatus>('idle');
  const [isSeeking, setIsSeeking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedTrackSrcRef = useRef<string>('');
  const trackIndexRef = useRef<number>(0);

  const sfx = state.preferences.soundEnabled;
  const track = PLAYLIST_TRACKS[trackIndex] ?? PLAYLIST_TRACKS[0];
  const totalDuration = realDurations[track.id] ?? track.durationSec;

  useEffect(() => {
    trackIndexRef.current = trackIndex;
  }, [trackIndex]);

  // Задаём комфортную громкость один раз при монтировании и гарантируем паузу при размонтировании
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = CD_PLAYER_DEFAULT_VOLUME;
    return () => {
      el.pause();
      el.removeAttribute('src');
      el.load();
    };
  }, []);

  /**
   * Запускает конкретный трек СИНХРОННО внутри обработчика клика/тапа,
   * чтобы iOS Safari не блокировал воспроизведение по политике user-gesture.
   */
  const playTrackByIndex = useCallback(
    (index: number, shouldPlay: boolean) => {
      const target = PLAYLIST_TRACKS[index] ?? PLAYLIST_TRACKS[0];
      setTrackIndex(index);
      trackIndexRef.current = index;
      setElapsedSec(0);

      const el = audioRef.current;
      if (!el) return;

      el.volume = CD_PLAYER_DEFAULT_VOLUME;
      if (loadedTrackSrcRef.current !== target.src) {
        loadedTrackSrcRef.current = target.src;
        el.src = target.src;
      } else {
        el.currentTime = 0;
      }

      if (!shouldPlay) {
        el.pause();
        setIsMusicPlaying(false);
        setPlayerStatus('paused');
        return;
      }

      setPlayerStatus('buffering');
      setIsMusicPlaying(true);

      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        void playPromise
          .then(() => {
            setPlayerStatus('playing');
            setIsMusicPlaying(true);
          })
          .catch((err: unknown) => {
            const name = (err as {name?: string})?.name;
            // AbortError возникает при быстром переключении треков — не считаем его ошибкой диска
            if (name === 'AbortError') return;
            setIsMusicPlaying(false);
            if (name === 'NotAllowedError') {
              setPlayerStatus('idle');
            } else {
              setPlayerStatus('error');
            }
          });
      }
    },
    [setIsMusicPlaying],
  );

  const handleClose = () => {
    soundEngine.playUiBack(sfx);
    onClose();
  };

  const handleTogglePlay = () => {
    soundEngine.unlockAudio();
    soundEngine.playUiConfirm(sfx);
    const el = audioRef.current;
    if (!el) return;

    if (isMusicPlaying && !el.paused) {
      el.pause();
      setIsMusicPlaying(false);
      setPlayerStatus('paused');
      return;
    }

    el.volume = CD_PLAYER_DEFAULT_VOLUME;
    if (loadedTrackSrcRef.current !== track.src || !el.getAttribute('src')) {
      loadedTrackSrcRef.current = track.src;
      el.src = track.src;
    }

    setPlayerStatus('buffering');
    setIsMusicPlaying(true);

    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      void playPromise
        .then(() => {
          setPlayerStatus('playing');
          setIsMusicPlaying(true);
        })
        .catch((err: unknown) => {
          const name = (err as {name?: string})?.name;
          if (name === 'AbortError') return;
          setIsMusicPlaying(false);
          setPlayerStatus(name === 'NotAllowedError' ? 'idle' : 'error');
        });
    }
  };

  const handleSelectTrack = (index: number) => {
    soundEngine.unlockAudio();
    soundEngine.playUiConfirm(sfx);
    playTrackByIndex(index, true);
  };

  const handlePrev = () => {
    soundEngine.unlockAudio();
    soundEngine.playUiTick(sfx);
    const prevIndex = getPrevTrackIndex(trackIndexRef.current, PLAYLIST_TRACKS.length);
    playTrackByIndex(prevIndex, true);
  };

  const handleNext = useCallback(() => {
    soundEngine.unlockAudio();
    soundEngine.playUiTick(sfx);
    const nextIndex = getNextTrackIndex(trackIndexRef.current, PLAYLIST_TRACKS.length);
    playTrackByIndex(nextIndex, true);
  }, [playTrackByIndex, sfx]);

  const handleEnded = useCallback(() => {
    const nextIndex = getNextTrackIndex(trackIndexRef.current, PLAYLIST_TRACKS.length);
    playTrackByIndex(nextIndex, true);
  }, [playTrackByIndex]);

  const handleSeekChange = (nextTime: number) => {
    const clamped = clampSeekTime(nextTime, totalDuration);
    setElapsedSec(clamped);
    const el = audioRef.current;
    if (el && Number.isFinite(el.duration) && el.duration > 0) {
      el.currentTime = clampSeekTime(nextTime, el.duration);
    }
  };

  const progressPct = Math.min(100, (elapsedSec / Math.max(1, totalDuration)) * 100);
  const statusLabel = getCdPlayerStatusLabel(playerStatus);

  return (
    <>
      <audio
        ref={audioRef}
        preload="none"
        playsInline
        onTimeUpdate={(e) => {
          if (!isSeeking) {
            setElapsedSec(e.currentTarget.currentTime);
          }
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          const activeTrack = PLAYLIST_TRACKS[trackIndexRef.current];
          if (activeTrack && Number.isFinite(dur) && dur > 0) {
            setRealDurations((prev) =>
              prev[activeTrack.id] === dur ? prev : {...prev, [activeTrack.id]: dur},
            );
          }
        }}
        onWaiting={() => {
          if (isMusicPlaying) setPlayerStatus('buffering');
        }}
        onPlaying={() => {
          setPlayerStatus('playing');
          setIsMusicPlaying(true);
        }}
        onPause={() => {
          setIsMusicPlaying(false);
          setPlayerStatus((prev) => (prev === 'idle' || prev === 'error' ? prev : 'paused'));
        }}
        onError={() => {
          setIsMusicPlaying(false);
          setPlayerStatus('error');
        }}
        onEnded={handleEnded}
      />

      {isOpen && (
        <div
          data-testid="music-player-sheet"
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
            <div className="ps1-lcd mb-2.5 flex shrink-0 items-center gap-3.5 p-3">
              <div className="relative flex h-18 w-18 shrink-0 items-center justify-center">
                <div
                  data-testid="music-spinning-disc"
                  data-spinning={isMusicPlaying ? 'true' : 'false'}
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
                <div
                  data-testid="music-status"
                  className={`mb-1 flex items-center gap-1.5 font-pixel text-[7.5px] tracking-wide uppercase ${
                    playerStatus === 'error'
                      ? 'text-[#fb7185]'
                      : playerStatus === 'playing'
                        ? 'text-[#67e8f9]'
                        : playerStatus === 'buffering'
                          ? 'text-[#fde047]'
                          : 'text-[#c4b5fd]'
                  }`}
                >
                  <span
                    className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                      playerStatus === 'playing'
                        ? 'animate-pulse bg-[#67e8f9] shadow-[0_0_6px_#67e8f9]'
                        : playerStatus === 'buffering'
                          ? 'animate-pulse bg-[#fde047]'
                          : playerStatus === 'error'
                            ? 'bg-[#fb7185]'
                            : 'bg-[#a855f7]'
                    }`}
                  />
                  <span className="truncate">{statusLabel}</span>
                </div>

                <div
                  data-testid="music-now-artist"
                  className="truncate font-pixel-body text-[15px] font-bold text-white"
                >
                  {track.artist}
                </div>
                <div
                  data-testid="music-now-title"
                  className="truncate font-pixel-body text-xs font-semibold text-[#f0abfc]"
                >
                  {track.title}
                </div>

                {/* Clickable / Scrubbable Progress Seek Bar */}
                <div className="mt-2">
                  <div className="relative flex h-5 w-full items-center">
                    <div className="h-2.5 w-full overflow-hidden border border-[#c4b5fd]/40 bg-[#090410] p-[1px]">
                      <div
                        className="h-full bg-gradient-to-r from-[#a855f7] to-[#f472b6] transition-[width] duration-150"
                        style={{width: `${progressPct}%`}}
                      />
                    </div>
                    <input
                      type="range"
                      data-testid="music-seek-bar"
                      aria-label="Перемотка трека"
                      min={0}
                      max={Math.max(1, totalDuration)}
                      step={0.5}
                      value={Math.min(elapsedSec, Math.max(1, totalDuration))}
                      onPointerDown={() => setIsSeeking(true)}
                      onPointerUp={() => setIsSeeking(false)}
                      onPointerCancel={() => setIsSeeking(false)}
                      onBlur={() => setIsSeeking(false)}
                      onChange={(e) => handleSeekChange(Number(e.target.value))}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                  <div className="flex justify-between font-pixel-body text-[11px] font-bold text-[#cbb8eb] tabular-nums">
                    <span data-testid="music-elapsed">{formatTrackTime(elapsedSec)}</span>
                    <span data-testid="music-duration">{formatTrackTime(totalDuration)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Hardware Playback Controls */}
            <div className="mb-3 flex shrink-0 items-center justify-center gap-4">
              <button
                type="button"
                data-testid="music-prev-btn"
                onClick={handlePrev}
                aria-label="Предыдущий трек"
                className="ps1-btn flex h-11 w-12 items-center justify-center"
              >
                <SkipBack className="h-5 w-5 text-[#e9ddff]" />
              </button>

              <button
                type="button"
                data-testid="music-play-btn"
                onClick={handleTogglePlay}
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
                data-testid="music-next-btn"
                onClick={handleNext}
                aria-label="Следующий трек"
                className="ps1-btn flex h-11 w-12 items-center justify-center"
              >
                <SkipForward className="h-5 w-5 text-[#e9ddff]" />
              </button>
            </div>

            {/* Tracklist as PS1 Memory Card slots */}
            <div
              data-testid="music-tracklist"
              className="soft-scroll flex-1 space-y-2 overflow-y-auto px-0.5 pb-2"
            >
              {PLAYLIST_TRACKS.map((item, idx) => {
                const isSelected = idx === trackIndex;
                const itemDuration = realDurations[item.id] ?? item.durationSec;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`music-track-${item.id}`}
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
                      {formatTrackTime(itemDuration)}
                    </span>
                  </button>
                );
              })}

              <p
                data-testid="music-footnote"
                className="pt-2 pb-1 text-center font-pixel-body text-[10px] leading-snug text-[#cbb8eb] opacity-60"
              >
                {CD_PLAYER_FOOTNOTE}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
