import React, {useEffect, useRef, useState} from 'react';
import {PS2_STATIC_ASSETS} from '../../config/assets';
import {
  VALENTINE_DAILY_REWARD_LIMIT,
  getRemainingValentineGameRewards,
  type ValentineGameFinishResult,
} from '../../game/valentineEvent';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';

interface MemoryPairDef {
  pairId: string;
  label: string;
  imgSrc?: string;
  svgKind?: 'kitten' | 'rose';
}

const MEMORY_PAIRS: readonly MemoryPairDef[] = [
  {pairId: 'pelmeni', label: 'Пельмешки', imgSrc: PS2_STATIC_ASSETS.foodPelmeniSourcream},
  {pairId: 'milka', label: 'Милка', imgSrc: PS2_STATIC_ASSETS.foodMilka},
  {pairId: 'burger', label: 'Бургер', imgSrc: PS2_STATIC_ASSETS.foodBurger},
  {pairId: 'chupachups', label: 'Чупа-чупс', imgSrc: PS2_STATIC_ASSETS.foodChupachups},
  {pairId: 'valentine_box', label: 'Конфеты', imgSrc: PS2_STATIC_ASSETS.itemValentineBox},
  {pairId: 'fries', label: 'Картошка', imgSrc: PS2_STATIC_ASSETS.foodFries},
  {pairId: 'pixel_kitten', label: 'Котёнок', svgKind: 'kitten'},
  {pairId: 'pixel_rose', label: 'Роза', svgKind: 'rose'},
];

interface MemoryCardItem {
  uid: string;
  pairId: string;
  label: string;
  imgSrc?: string;
  svgKind?: 'kitten' | 'rose';
  matched: boolean;
}

function buildShuffledDeck(): MemoryCardItem[] {
  const cards: MemoryCardItem[] = [];
  for (const pair of MEMORY_PAIRS) {
    cards.push({...pair, uid: `${pair.pairId}_a`, matched: false});
    cards.push({...pair, uid: `${pair.pairId}_b`, matched: false});
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

const PixelKittenPairIcon: React.FC = () => (
  <svg
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="h-10 w-10 drop-shadow-[0_2px_3px_rgba(25,5,18,0.6)]"
  >
    <rect x="3" y="2" width="3" height="3" fill="#f5a962" />
    <rect x="10" y="2" width="3" height="3" fill="#f5a962" />
    <rect x="4" y="3" width="1" height="2" fill="#ff9ad5" />
    <rect x="11" y="3" width="1" height="2" fill="#ff9ad5" />
    <rect x="2" y="5" width="12" height="8" fill="#f5a962" />
    <rect x="3" y="13" width="10" height="1" fill="#d98236" />
    <rect x="4" y="7" width="2" height="2" fill="#190512" />
    <rect x="10" y="7" width="2" height="2" fill="#190512" />
    <rect x="4" y="7" width="1" height="1" fill="#ffffff" />
    <rect x="10" y="7" width="1" height="1" fill="#ffffff" />
    <rect x="7" y="9" width="2" height="1" fill="#ff4da6" />
    <rect x="3" y="10" width="2" height="1" fill="#ff9ad5" />
    <rect x="11" y="10" width="2" height="1" fill="#ff9ad5" />
    <rect x="6" y="11" width="4" height="1" fill="#9a3412" />
  </svg>
);

const PixelRosePairIcon: React.FC = () => (
  <svg
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="h-10 w-10 drop-shadow-[0_2px_3px_rgba(25,5,18,0.6)]"
  >
    <rect x="7" y="9" width="2" height="6" fill="#22c55e" />
    <rect x="9" y="11" width="4" height="2" fill="#4ade80" />
    <rect x="3" y="12" width="4" height="2" fill="#16a34a" />
    <rect x="4" y="2" width="8" height="7" fill="#e11d48" />
    <rect x="5" y="1" width="6" height="2" fill="#ff4da6" />
    <rect x="6" y="3" width="4" height="3" fill="#ff69b4" />
    <rect x="6" y="3" width="2" height="2" fill="#ffd1eb" />
    <rect x="5" y="8" width="6" height="2" fill="#22c55e" />
  </svg>
);

const CardBackHeart: React.FC = () => (
  <svg
    viewBox="0 0 14 14"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className="h-6 w-6 drop-shadow-[0_0_5px_rgba(255,77,166,0.75)]"
  >
    <rect x="3" y="3" width="3" height="2" fill="#ff9ad5" />
    <rect x="8" y="3" width="3" height="2" fill="#ff9ad5" />
    <rect x="2" y="5" width="10" height="3" fill="#ff4da6" />
    <rect x="3" y="8" width="8" height="2" fill="#ff4da6" />
    <rect x="5" y="10" width="4" height="1" fill="#e11d74" />
    <rect x="6" y="11" width="2" height="1" fill="#be123c" />
    <rect x="4" y="4" width="1" height="1" fill="#ffffff" />
  </svg>
);

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface ValentineMemoryGameProps {
  onBack: () => void;
}

export const ValentineMemoryGame: React.FC<ValentineMemoryGameProps> = ({onBack}) => {
  const {state, gameDate, finishValentineGame} = useGameStore();
  const sfx = state.preferences.soundEnabled;

  const [cards, setCards] = useState<MemoryCardItem[]>(() => buildShuffledDeck());
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState<number>(0);
  const [matchedPairs, setMatchedPairs] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [locked, setLocked] = useState<boolean>(false);
  const [result, setResult] = useState<ValentineGameFinishResult | null>(null);

  const mismatchTimerRef = useRef<number | null>(null);
  const remainingBefore = getRemainingValentineGameRewards(state, gameDate);
  const isWon = matchedPairs === MEMORY_PAIRS.length;

  useEffect(() => {
    if (isWon) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWon]);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
      }
    };
  }, []);

  const handleRestart = () => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    soundEngine.playUiConfirm(sfx);
    setCards(buildShuffledDeck());
    setFlippedIndices([]);
    setMoves(0);
    setMatchedPairs(0);
    setElapsedSec(0);
    setLocked(false);
    setResult(null);
  };

  const handleCardTap = (index: number) => {
    if (locked || isWon) return;
    const card = cards[index];
    if (!card || card.matched) return;
    if (flippedIndices.includes(index)) return;

    soundEngine.playCardFlip(sfx);

    if (flippedIndices.length === 0) {
      setFlippedIndices([index]);
      return;
    }

    const firstIndex = flippedIndices[0];
    const firstCard = cards[firstIndex];
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    setFlippedIndices([firstIndex, index]);

    if (firstCard.pairId === card.pairId) {
      // Match!
      soundEngine.playCoin(sfx);
      const nextMatched = matchedPairs + 1;
      setCards((prev) =>
        prev.map((c, idx) => (idx === firstIndex || idx === index ? {...c, matched: true} : c)),
      );
      setMatchedPairs(nextMatched);
      setFlippedIndices([]);

      if (nextMatched === MEMORY_PAIRS.length) {
        soundEngine.playWinFanfare(sfx, 'legendary');
        const outcome = finishValentineGame('memory', nextMoves);
        setResult(outcome);
      }
    } else {
      setLocked(true);
      mismatchTimerRef.current = window.setTimeout(() => {
        setFlippedIndices([]);
        setLocked(false);
        mismatchTimerRef.current = null;
      }, 680);
    }
  };

  return (
    <div
      data-testid="valentine-memory-game"
      data-state={isWon ? 'ended' : 'playing'}
      className="relative flex min-h-0 flex-1 flex-col gap-2"
    >
      {/* Top LCD bar */}
      <div className="grid shrink-0 grid-cols-3 gap-1.5">
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">ХОДЫ</span>
          <span
            data-testid="memory-moves"
            className="font-pixel text-[10px] text-[#fde047] tabular-nums"
          >
            {moves}
          </span>
        </div>
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">ПАРЫ</span>
          <span
            data-testid="memory-pairs"
            className="font-pixel text-[10px] text-[#ff9ad5] tabular-nums"
          >
            {matchedPairs}/8
          </span>
        </div>
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">ВРЕМЯ</span>
          <span className="font-pixel text-[10px] text-[#ffd1eb] tabular-nums">
            {formatSeconds(elapsedSec)}
          </span>
        </div>
      </div>

      {/* 4x4 Glossy Pink PS1 Cards Grid */}
      <div className="ps1-slot relative flex min-h-0 flex-1 items-center justify-center p-2">
        <div className="grid aspect-square w-full max-w-[344px] grid-cols-4 gap-2">
          {cards.map((card, idx) => {
            const isFlipped = card.matched || flippedIndices.includes(idx);
            return (
              <button
                key={card.uid}
                type="button"
                data-testid={`memory-card-${idx}`}
                data-pair-id={card.pairId}
                data-flipped={isFlipped ? 'true' : 'false'}
                data-matched={card.matched ? 'true' : 'false'}
                disabled={card.matched}
                onClick={() => handleCardTap(idx)}
                aria-label={isFlipped ? `Карточка: ${card.label}` : `Открыть карточку ${idx + 1}`}
                className="memory-perspective relative aspect-square w-full cursor-pointer select-none focus:outline-none active:scale-[0.97]"
              >
                <div
                  className={`memory-card-inner relative h-full w-full ${
                    isFlipped ? 'memory-card-flipped' : ''
                  }`}
                >
                  {/* Рубашка карточки (глянцевый розовый PS1-пластик с пиксельным сердечком) */}
                  <div className="memory-face absolute inset-0 flex flex-col items-center justify-center rounded-[4px] border-2 border-t-[#ffd1eb] border-r-[#2a071d] border-b-[#190411] border-l-[#ff9ad5] bg-gradient-to-b from-[#9c1d67] via-[#6e134b] to-[#470b31] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_4px_rgba(0,0,0,0.45)]">
                    <CardBackHeart />
                    <span className="mt-0.5 font-pixel text-[6px] tracking-wider text-[#ffd1eb]/80">
                      PS1
                    </span>
                  </div>

                  {/* Лицевая сторона карточки */}
                  <div
                    className={`memory-face memory-face-back absolute inset-0 flex flex-col items-center justify-center rounded-[4px] border-2 p-1.5 ${
                      card.matched
                        ? 'border-[#fde047] bg-gradient-to-b from-[#5d1443] to-[#2e0922] shadow-[0_0_10px_rgba(253,224,71,0.5)]'
                        : 'border-[#ff9ad5] bg-gradient-to-b from-[#4a1438] to-[#25091c]'
                    }`}
                  >
                    {card.imgSrc ? (
                      <img
                        src={card.imgSrc}
                        alt={card.label}
                        draggable={false}
                        style={{imageRendering: 'pixelated'}}
                        className="h-11 w-11 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]"
                      />
                    ) : card.svgKind === 'kitten' ? (
                      <PixelKittenPairIcon />
                    ) : (
                      <PixelRosePairIcon />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Winning Fanfare Overlay */}
        {isWon && result && (
          <div
            data-testid="memory-result-overlay"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#180512]/86 p-4"
          >
            <div className="ps1-window relative w-full max-w-[310px] p-3.5 text-center">
              <Ps1Screws inset="tight" />
              <p className="font-pixel text-[11px] text-[#fde047]">✨ ВСЕ ПАРЫ НАЙДЕНЫ!</p>
              <p className="mt-1 font-pixel-body text-xs font-bold text-[#f8bede]">
                «Пары памяти PS1» · Время: {formatSeconds(elapsedSec)}
              </p>

              <div className="ps1-lcd my-3 flex flex-col items-center gap-1.5 py-2.5">
                <span className="font-pixel text-[15px] text-[#ffd1eb] tabular-nums">
                  {moves} ХОДОВ
                </span>
                {result.isNewRecord && (
                  <span className="font-pixel text-[8px] text-[#ff9ad5]">★ ЛУЧШИЙ РЕЗУЛЬТАТ! ★</span>
                )}
                {result.coinsAwarded > 0 ? (
                  <div className="flex items-center gap-1 font-pixel text-[11px] text-[#86efac]">
                    <span>+{result.coinsAwarded}</span>
                    <MurrCoinIcon className="h-3.5 w-3.5" />
                  </div>
                ) : (
                  <p className="px-2 font-pixel-body text-[11px] leading-snug text-[#f8bede]">
                    Лимит {VALENTINE_DAILY_REWARD_LIMIT}/3 наград за сегодня выполнен — играй на
                    рекорды бесконечно! 💖
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="memory-retry-btn"
                  onClick={handleRestart}
                  className="ps1-btn-primary min-h-[40px] px-2 py-2 font-pixel text-[8.5px]"
                >
                  ЕЩЁ РАЗ
                </button>
                <button
                  type="button"
                  data-testid="memory-back-btn"
                  onClick={onBack}
                  className="ps1-btn min-h-[40px] px-2 py-2 font-pixel text-[8.5px] text-[#fff2fa]"
                >
                  ← НАЗАД
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom hint */}
      <div className="ps1-lcd flex shrink-0 items-center justify-between px-2.5 py-1 text-[10.5px] font-bold text-[#f8bede]">
        <span>Меньше ходов → выше награда (25–55 🪙)</span>
        <span className="text-[#ffd1eb]">Наград: {remainingBefore}/3</span>
      </div>
    </div>
  );
};
