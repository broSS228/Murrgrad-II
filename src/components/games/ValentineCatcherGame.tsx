import React, {useEffect, useRef, useState} from 'react';
import {VALENTINE_BOX_IMAGE} from '../../config/assets';
import {
  VALENTINE_DAILY_REWARD_LIMIT,
  getRemainingValentineGameRewards,
  type ValentineGameFinishResult,
} from '../../game/valentineEvent';
import {useGameStore} from '../../store/useGameStore';
import {getPreloadedImage} from '../../utils/assetPreloader';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';

const LOGICAL_W = 360;
const LOGICAL_H = 620;
const ROUND_DURATION_SEC = 45;
const BASKET_Y = LOGICAL_H - 54;
const BASKET_HALF_W = 34;

type FallingKind = 'rose' | 'box' | 'letter' | 'alarm';

interface FallingItem {
  id: number;
  kind: FallingKind;
  x: number;
  y: number;
  vy: number;
  wobblePhase: number;
  radius: number;
}

interface CatchSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface CatchPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface ValentineCatcherGameProps {
  onBack: () => void;
}

export const ValentineCatcherGame: React.FC<ValentineCatcherGameProps> = ({onBack}) => {
  const {state, gameDate, finishValentineGame} = useGameStore();
  const sfxRef = useRef(state.preferences.soundEnabled);
  sfxRef.current = state.preferences.soundEnabled;
  const finishRef = useRef(finishValentineGame);
  finishRef.current = finishValentineGame;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [hud, setHud] = useState<{score: number; timeLeft: number; lives: number; combo: number}>({
    score: 0,
    timeLeft: ROUND_DURATION_SEC,
    lives: 3,
    combo: 0,
  });
  const [result, setResult] = useState<ValentineGameFinishResult | null>(null);
  const [runSeed, setRunSeed] = useState<number>(1);

  const remainingBefore = getRemainingValentineGameRewards(state, gameDate);

  const engineRef = useRef({
    running: true,
    score: 0,
    lives: 3,
    combo: 0,
    timeLeft: ROUND_DURATION_SEC,
    playerX: LOGICAL_W / 2,
    targetX: LOGICAL_W / 2,
    hurtFlash: 0,
    spawnTimer: 0.35,
    nextId: 1,
    items: [] as FallingItem[],
    sparks: [] as CatchSpark[],
    popups: [] as CatchPopup[],
    keys: {left: false, right: false},
    dragging: false,
  });

  const handleRestart = () => {
    soundEngine.playUiConfirm(sfxRef.current);
    setResult(null);
    setPhase('playing');
    setHud({score: 0, timeLeft: ROUND_DURATION_SEC, lives: 3, combo: 0});
    setRunSeed((n) => n + 1);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    const g = engineRef.current;
    g.running = true;
    g.score = 0;
    g.lives = 3;
    g.combo = 0;
    g.timeLeft = ROUND_DURATION_SEC;
    g.playerX = LOGICAL_W / 2;
    g.targetX = LOGICAL_W / 2;
    g.hurtFlash = 0;
    g.spawnTimer = 0.25;
    g.nextId = 1;
    g.items = [];
    g.sparks = [];
    g.popups = [];
    g.keys = {left: false, right: false};
    g.dragging = false;

    const boxSprite = getPreloadedImage(VALENTINE_BOX_IMAGE);

    let lastFrameTime = performance.now();
    let lastScore = -1;
    let lastSec = -1;
    let lastLives = -1;
    let lastCombo = -1;
    let rafId = 0;

    const spawnBurst = (x: number, y: number, colors: readonly string[], count = 12) => {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const spd = 55 + Math.random() * 120;
        g.sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          color: colors[i % colors.length],
          life: 0.4 + Math.random() * 0.2,
          maxLife: 0.6,
          size: 3 + (i % 2) * 2,
        });
      }
    };

    const spawnItem = () => {
      const progress = 1 - g.timeLeft / ROUND_DURATION_SEC;
      const r = Math.random();
      const alarmChance = 0.22 + progress * 0.1;
      let kind: FallingKind = 'rose';
      if (r < alarmChance) kind = 'alarm';
      else if (r < alarmChance + 0.38) kind = 'rose';
      else if (r < alarmChance + 0.66) kind = 'box';
      else kind = 'letter';

      const baseVy =
        kind === 'letter'
          ? 185 + Math.random() * 45
          : kind === 'alarm'
            ? 172 + Math.random() * 45
            : kind === 'box'
              ? 148 + Math.random() * 38
              : 132 + Math.random() * 36;

      g.items.push({
        id: g.nextId++,
        kind,
        x: 34 + Math.random() * (LOGICAL_W - 68),
        y: -26,
        vy: baseVy * (1 + progress * 0.48),
        wobblePhase: Math.random() * Math.PI * 2,
        radius: 17,
      });
    };

    const drawMiniHeart = (cx: number, cy: number, s: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.fillRect(cx - 3 * s, cy - 2 * s, 2 * s, 2 * s);
      ctx.fillRect(cx + 1 * s, cy - 2 * s, 2 * s, 2 * s);
      ctx.fillRect(cx - 4 * s, cy, 8 * s, 2 * s);
      ctx.fillRect(cx - 2 * s, cy + 2 * s, 4 * s, 2 * s);
      ctx.fillRect(cx - 1 * s, cy + 4 * s, 2 * s, 1 * s);
    };

    const drawItem = (it: FallingItem, timeSec: number) => {
      const cx = Math.round(it.x);
      const cy = Math.round(it.y);

      if (it.kind === 'rose') {
        // Pixel rose (+10)
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(cx - 1, cy + 2, 3, 14);
        ctx.fillRect(cx + 2, cy + 7, 6, 3);
        ctx.fillRect(cx - 7, cy + 9, 6, 3);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(cx - 8, cy - 10, 16, 12);
        ctx.fillStyle = '#ff4da6';
        ctx.fillRect(cx - 6, cy - 12, 12, 8);
        ctx.fillStyle = '#ffd1eb';
        ctx.fillRect(cx - 4, cy - 10, 4, 3);
        return;
      }

      if (it.kind === 'box') {
        // Candy box (+20) — uses real preloaded item-valentine-box.png if ready
        if (boxSprite && boxSprite.complete && boxSprite.naturalWidth > 0) {
          ctx.drawImage(boxSprite, cx - 18, cy - 18, 36, 36);
        } else {
          ctx.fillStyle = '#ff4da6';
          ctx.fillRect(cx - 13, cy - 10, 26, 20);
          ctx.fillStyle = '#ffd1eb';
          ctx.fillRect(cx - 2, cy - 10, 4, 20);
          ctx.fillRect(cx - 13, cy - 2, 26, 4);
        }
        return;
      }

      if (it.kind === 'letter') {
        // Golden love letter (+35)
        ctx.save();
        ctx.shadowColor = 'rgba(253, 224, 71, 0.78)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - 14, cy - 10, 28, 20);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(cx - 12, cy - 8, 24, 4);
        ctx.fillRect(cx - 8, cy - 4, 16, 3);
        drawMiniHeart(cx, cy + 1, 1.4, '#e11d48');
        ctx.restore();
        return;
      }

      // Angry alarm clock (-1 life)
      const jitter = Math.sin(timeSec * 36 + it.wobblePhase) * 2.5;
      const ax = Math.round(cx + jitter);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(ax - 13, cy - 15, 7, 5);
      ctx.fillRect(ax + 6, cy - 15, 7, 5);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ax - 12, cy - 10, 24, 22);
      ctx.fillStyle = '#fef2f2';
      ctx.fillRect(ax - 8, cy - 6, 16, 14);
      // Angry clock hands & brows
      ctx.fillStyle = '#18181b';
      ctx.fillRect(ax - 1, cy - 4, 2, 7);
      ctx.fillRect(ax, cy + 1, 6, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(ax - 6, cy - 5, 5, 2);
      ctx.fillRect(ax + 1, cy - 5, 5, 2);
    };

    const drawPlayer = () => {
      const cx = Math.round(g.playerX);
      const cy = BASKET_Y;

      // Kitten ears & head peeking behind basket
      ctx.fillStyle = '#f5a962';
      ctx.fillRect(cx - 18, cy - 26, 9, 10);
      ctx.fillRect(cx + 9, cy - 26, 9, 10);
      ctx.fillStyle = '#ffd1eb';
      ctx.fillRect(cx - 16, cy - 24, 5, 6);
      ctx.fillRect(cx + 11, cy - 24, 5, 6);
      ctx.fillStyle = '#f5a962';
      ctx.fillRect(cx - 20, cy - 18, 40, 22);
      // Cute eyes & blush
      ctx.fillStyle = '#1a0a16';
      ctx.fillRect(cx - 11, cy - 12, 4, 4);
      ctx.fillRect(cx + 7, cy - 12, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 10, cy - 12, 2, 2);
      ctx.fillRect(cx + 8, cy - 12, 2, 2);
      ctx.fillStyle = '#ff69b4';
      ctx.fillRect(cx - 16, cy - 7, 4, 2);
      ctx.fillRect(cx + 12, cy - 7, 4, 2);
      ctx.fillRect(cx - 2, cy - 8, 4, 2);

      // Pink woven basket in front
      ctx.fillStyle = '#be185d';
      ctx.fillRect(cx - BASKET_HALF_W, cy - 2, BASKET_HALF_W * 2, 24);
      ctx.fillStyle = '#ff4da6';
      ctx.fillRect(cx - BASKET_HALF_W + 2, cy, BASKET_HALF_W * 2 - 4, 18);
      ctx.fillStyle = '#ff9ad5';
      ctx.fillRect(cx - BASKET_HALF_W - 2, cy - 5, BASKET_HALF_W * 2 + 4, 6);
      // Basket heart emblem
      drawMiniHeart(cx, cy + 7, 1.8, '#ffd1eb');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') g.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') g.keys.right = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') g.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') g.keys.right = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const endRun = () => {
      if (!g.running) return;
      g.running = false;
      const outcome = finishRef.current('catcher', g.score);
      setResult(outcome);
      setPhase('ended');
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const timeSec = now / 1000;

      if (g.running) {
        g.timeLeft = Math.max(0, g.timeLeft - dt);
        g.hurtFlash = Math.max(0, g.hurtFlash - dt * 3.5);

        // Move kitten basket smoothly
        if (g.keys.left) g.targetX -= 330 * dt;
        if (g.keys.right) g.targetX += 330 * dt;
        g.targetX = Math.max(BASKET_HALF_W + 6, Math.min(LOGICAL_W - BASKET_HALF_W - 6, g.targetX));
        g.playerX += (g.targetX - g.playerX) * Math.min(1, dt * 18);

        // Spawn falling items
        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0) {
          spawnItem();
          const progress = 1 - g.timeLeft / ROUND_DURATION_SEC;
          g.spawnTimer = Math.max(0.32, 0.78 - progress * 0.36);
        }

        // Update falling items & check catch
        for (let i = g.items.length - 1; i >= 0; i--) {
          const it = g.items[i];
          it.y += it.vy * dt;
          if (it.kind === 'letter') {
            it.x += Math.sin(timeSec * 4.5 + it.wobblePhase) * 32 * dt;
          }

          const caught =
            it.y >= BASKET_Y - 18 &&
            it.y <= BASKET_Y + 22 &&
            Math.abs(it.x - g.playerX) <= BASKET_HALF_W + 12;

          if (caught) {
            g.items.splice(i, 1);
            if (it.kind === 'alarm') {
              g.lives = Math.max(0, g.lives - 1);
              g.combo = 0;
              g.hurtFlash = 1;
              soundEngine.playUiBack(sfxRef.current);
              spawnBurst(it.x, BASKET_Y - 4, ['#ef4444', '#fde047', '#f87171'], 16);
              g.popups.push({x: it.x, y: BASKET_Y - 22, text: '-1 💔', color: '#fda4af', life: 0.9});
              if (g.lives <= 0) {
                endRun();
              }
            } else {
              const basePts = it.kind === 'letter' ? 35 : it.kind === 'box' ? 20 : 10;
              g.combo += 1;
              const bonus = g.combo >= 5 ? 5 : 0;
              const pts = basePts + bonus;
              g.score += pts;
              soundEngine.playCoin(sfxRef.current);
              spawnBurst(
                it.x,
                BASKET_Y - 6,
                it.kind === 'letter'
                  ? ['#fde047', '#ffffff', '#ff9ad5']
                  : ['#ff4da6', '#ff9ad5', '#ffd1eb'],
                12,
              );
              g.popups.push({
                x: it.x,
                y: BASKET_Y - 24,
                text: bonus > 0 ? `+${pts} ✨` : `+${pts}`,
                color: it.kind === 'letter' ? '#fde047' : '#ffd1eb',
                life: 0.85,
              });
            }
            continue;
          }

          if (it.y > LOGICAL_H + 30) {
            if (it.kind !== 'alarm') {
              g.combo = 0;
            }
            g.items.splice(i, 1);
          }
        }

        // Update sparks & popups
        for (let i = g.sparks.length - 1; i >= 0; i--) {
          const sp = g.sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 150 * dt;
          sp.life -= dt;
          if (sp.life <= 0) g.sparks.splice(i, 1);
        }
        for (let i = g.popups.length - 1; i >= 0; i--) {
          const p = g.popups[i];
          p.y -= 34 * dt;
          p.life -= dt;
          if (p.life <= 0) g.popups.splice(i, 1);
        }

        const displaySec = Math.ceil(g.timeLeft);
        if (
          g.score !== lastScore ||
          displaySec !== lastSec ||
          g.lives !== lastLives ||
          g.combo !== lastCombo
        ) {
          lastScore = g.score;
          lastSec = displaySec;
          lastLives = g.lives;
          lastCombo = g.combo;
          setHud({score: g.score, timeLeft: displaySec, lives: g.lives, combo: g.combo});
        }

        if (g.timeLeft <= 0) {
          endRun();
        }
      }

      // Render frame
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      // Warm sakura twilight background
      const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bg.addColorStop(0, '#21071b');
      bg.addColorStop(0.65, '#47133a');
      bg.addColorStop(1, '#2c0b22');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Soft decorative floating hearts in background
      ctx.globalAlpha = 0.14;
      for (let i = 0; i < 6; i++) {
        const bx = 36 + i * 58;
        const by = ((i * 87 + timeSec * 16) % (LOGICAL_H - 90)) + 20;
        drawMiniHeart(bx, by, 2.2, '#ff9ad5');
      }
      ctx.globalAlpha = 1;

      // Floor strip
      ctx.fillStyle = '#330e28';
      ctx.fillRect(0, LOGICAL_H - 36, LOGICAL_W, 36);
      ctx.fillStyle = '#ff4da6';
      ctx.fillRect(0, LOGICAL_H - 36, LOGICAL_W, 2);

      // Items
      for (const it of g.items) {
        drawItem(it, timeSec);
      }

      // Kitten with pink basket
      drawPlayer();

      // Sparks
      for (const sp of g.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      // Popups
      ctx.font = 'bold 12px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      for (const p of g.popups) {
        ctx.globalAlpha = Math.min(1, p.life * 1.4);
        ctx.fillStyle = '#190512';
        ctx.fillText(p.text, Math.round(p.x) + 1, Math.round(p.y) + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
      }
      ctx.globalAlpha = 1;

      // Hurt flash on alarm hit
      if (g.hurtFlash > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${(g.hurtFlash * 0.28).toFixed(2)})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      ctx.restore();

      if (g.running) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [runSeed]);

  const updatePointerX = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W;
    engineRef.current.targetX = Math.max(
      BASKET_HALF_W + 6,
      Math.min(LOGICAL_W - BASKET_HALF_W - 6, lx),
    );
  };

  return (
    <div
      data-testid="valentine-catcher-game"
      data-state={phase}
      className="relative flex min-h-0 flex-1 flex-col gap-1.5"
    >
      {/* Top compact LCD telemetry bar */}
      <div className="grid shrink-0 grid-cols-3 gap-1.5">
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">СЧЁТ</span>
          <span
            data-testid="catcher-score"
            className="font-pixel text-[10px] text-[#fde047] tabular-nums"
          >
            {hud.score}
          </span>
        </div>
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">ВРЕМЯ</span>
          <span className="font-pixel text-[10px] text-[#ffd1eb] tabular-nums">
            {hud.timeLeft}с
          </span>
        </div>
        <div
          aria-label={`Жизни: ${hud.lives} из 3`}
          className="ps1-lcd flex items-center justify-center gap-0.5 px-1.5 py-1 text-[11px] leading-none"
        >
          {[0, 1, 2].map((idx) => (
            <span key={idx} className={idx < hud.lives ? 'opacity-100' : 'opacity-25 grayscale'}>
              ❤️
            </span>
          ))}
        </div>
      </div>

      {/* Canvas Arena */}
      <div className="ps1-slot relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#1b0716] p-1">
        <canvas
          ref={canvasRef}
          data-testid="catcher-canvas"
          onPointerDown={(e) => {
            engineRef.current.dragging = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updatePointerX(e);
          }}
          onPointerMove={(e) => {
            if (engineRef.current.dragging || e.pointerType === 'mouse') {
              updatePointerX(e);
            }
          }}
          onPointerUp={() => {
            engineRef.current.dragging = false;
          }}
          onPointerCancel={() => {
            engineRef.current.dragging = false;
          }}
          style={{touchAction: 'none'}}
          className="h-full w-full max-w-[360px] cursor-ew-resize object-contain select-none"
        />

        {/* End-of-round PS1 overlay */}
        {phase === 'ended' && result && (
          <div
            data-testid="catcher-result-overlay"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#180512]/86 p-4"
          >
            <div className="ps1-window relative w-full max-w-[310px] p-3.5 text-center">
              <Ps1Screws inset="tight" />
              <p className="font-pixel text-[11px] text-[#ffd1eb]">
                {hud.lives <= 0 ? '⏰ БУДИЛЬНИК РАЗБУДИЛ!' : '💝 ОТЛИЧНЫЙ УЛОВ!'}
              </p>
              <p className="mt-1 font-pixel-body text-xs font-bold text-[#f8bede]">
                «Ловец валентинок 99» · Рекорд: {state.valentineBestScores.catcher}
              </p>

              <div className="ps1-lcd my-3 flex flex-col items-center gap-1.5 py-2.5">
                <span className="font-pixel text-[16px] text-[#fde047] tabular-nums">
                  {result.metric} ОЧК.
                </span>
                {result.isNewRecord && (
                  <span className="font-pixel text-[8px] text-[#ff9ad5]">★ НОВЫЙ РЕКОРД! ★</span>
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
                  data-testid="catcher-retry-btn"
                  onClick={handleRestart}
                  className="ps1-btn-primary min-h-[40px] px-2 py-2 font-pixel text-[8.5px]"
                >
                  ЕЩЁ РАЗ
                </button>
                <button
                  type="button"
                  data-testid="catcher-back-btn"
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
        <span>Води пальцем · Лови 🌹💝💌, избегай ⏰</span>
        <span className="text-[#ffd1eb]">Наград: {remainingBefore}/3</span>
      </div>
    </div>
  );
};
