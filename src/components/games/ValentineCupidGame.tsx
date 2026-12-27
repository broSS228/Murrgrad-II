import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  VALENTINE_DAILY_REWARD_LIMIT,
  getRemainingValentineGameRewards,
  type ValentineGameFinishResult,
} from '../../game/valentineEvent';
import {useGameStore} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';

const LOGICAL_W = 360;
const LOGICAL_H = 620;
const ROUND_DURATION_SEC = 40;
const SHOOTER_Y = LOGICAL_H - 46;

type TargetKind = 'heart' | 'envelope' | 'bear' | 'cloud';

interface CupidTarget {
  id: number;
  kind: TargetKind;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  radius: number;
  phase: number;
  bobAmp: number;
}

interface CupidArrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface ScorePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
}

const STARS: readonly Star[] = Array.from({length: 34}, (_, i) => ({
  x: ((i * 67 + 23) % (LOGICAL_W - 20)) + 10,
  y: ((i * 43 + 19) % 290) + 14,
  size: i % 4 === 0 ? 3 : 2,
  phase: i * 0.7,
}));

interface ValentineCupidGameProps {
  onBack: () => void;
}

export const ValentineCupidGame: React.FC<ValentineCupidGameProps> = ({onBack}) => {
  const {state, gameDate, finishValentineGame} = useGameStore();
  const sfxRef = useRef(state.preferences.soundEnabled);
  sfxRef.current = state.preferences.soundEnabled;
  const finishRef = useRef(finishValentineGame);
  finishRef.current = finishValentineGame;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'playing' | 'ended'>('playing');
  const [hud, setHud] = useState<{score: number; timeLeft: number; combo: number}>({
    score: 0,
    timeLeft: ROUND_DURATION_SEC,
    combo: 0,
  });
  const [result, setResult] = useState<ValentineGameFinishResult | null>(null);
  const [runSeed, setRunSeed] = useState<number>(1);

  const remainingBefore = getRemainingValentineGameRewards(state, gameDate);

  const engineRef = useRef({
    running: true,
    score: 0,
    combo: 0,
    timeLeft: ROUND_DURATION_SEC,
    aimAngle: -Math.PI / 2,
    recoil: 0,
    spawnTimer: 0.25,
    nextId: 1,
    targets: [] as CupidTarget[],
    arrows: [] as CupidArrow[],
    sparks: [] as Spark[],
    popups: [] as ScorePopup[],
    lastShotAt: 0,
  });

  const shootAtAngle = useCallback((angle: number) => {
    const g = engineRef.current;
    if (!g.running) return;
    const now = performance.now();
    if (now - g.lastShotAt < 145) return;
    g.lastShotAt = now;

    const clampedAngle = Math.max(-Math.PI + 0.24, Math.min(-0.24, angle));
    g.aimAngle = clampedAngle;
    g.recoil = 1;
    const speed = 640;
    g.arrows.push({
      x: LOGICAL_W / 2 + Math.cos(clampedAngle) * 26,
      y: SHOOTER_Y + Math.sin(clampedAngle) * 26,
      vx: Math.cos(clampedAngle) * speed,
      vy: Math.sin(clampedAngle) * speed,
      angle: clampedAngle,
    });
    soundEngine.playUiTick(sfxRef.current);
  }, []);

  const handleRestart = () => {
    soundEngine.playUiConfirm(sfxRef.current);
    setResult(null);
    setPhase('playing');
    setHud({score: 0, timeLeft: ROUND_DURATION_SEC, combo: 0});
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
    g.combo = 0;
    g.timeLeft = ROUND_DURATION_SEC;
    g.aimAngle = -Math.PI / 2;
    g.recoil = 0;
    g.spawnTimer = 0.2;
    g.nextId = 1;
    g.targets = [];
    g.arrows = [];
    g.sparks = [];
    g.popups = [];
    g.lastShotAt = 0;

    let lastFrameTime = performance.now();
    let lastHudSyncScore = -1;
    let lastHudSyncSec = -1;
    let lastHudSyncCombo = -1;
    let rafId = 0;

    const spawnBurst = (x: number, y: number, colors: readonly string[], count = 12) => {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 65 + Math.random() * 140;
        g.sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: colors[i % colors.length],
          life: 0.42 + Math.random() * 0.22,
          maxLife: 0.64,
          size: 3 + (i % 2) * 2,
        });
      }
    };

    const spawnTarget = () => {
      const r = Math.random();
      let kind: TargetKind = 'heart';
      if (r < 0.36) kind = 'heart';
      else if (r < 0.63) kind = 'envelope';
      else if (r < 0.8) kind = 'bear';
      else kind = 'cloud';

      const fromLeft = Math.random() < 0.5;
      const baseSpeed =
        kind === 'bear'
          ? 128 + Math.random() * 44
          : kind === 'envelope'
            ? 92 + Math.random() * 34
            : kind === 'cloud'
              ? 78 + Math.random() * 28
              : 74 + Math.random() * 32;
      const elapsedFactor = 1 + ((ROUND_DURATION_SEC - g.timeLeft) / ROUND_DURATION_SEC) * 0.32;
      const laneY = 58 + Math.random() * 245;

      g.targets.push({
        id: g.nextId++,
        kind,
        x: fromLeft ? -26 : LOGICAL_W + 26,
        y: laneY,
        baseY: laneY,
        vx: (fromLeft ? 1 : -1) * baseSpeed * elapsedFactor,
        radius: kind === 'bear' ? 18 : kind === 'cloud' ? 22 : 21,
        phase: Math.random() * Math.PI * 2,
        bobAmp: kind === 'envelope' ? 18 : kind === 'bear' ? 14 : 9,
      });
    };

    // Spawn 3 initial targets right away so the sky is lively on frame 1
    spawnTarget();
    spawnTarget();
    spawnTarget();

    const drawPixelHeart = (cx: number, cy: number, s: number, fill: string, hi: string) => {
      ctx.fillStyle = fill;
      ctx.fillRect(cx - 4 * s, cy - 3 * s, 3 * s, 2 * s);
      ctx.fillRect(cx + 1 * s, cy - 3 * s, 3 * s, 2 * s);
      ctx.fillRect(cx - 5 * s, cy - 1 * s, 10 * s, 3 * s);
      ctx.fillRect(cx - 4 * s, cy + 2 * s, 8 * s, 2 * s);
      ctx.fillRect(cx - 2 * s, cy + 4 * s, 4 * s, 1 * s);
      ctx.fillRect(cx - 1 * s, cy + 5 * s, 2 * s, 1 * s);
      ctx.fillStyle = hi;
      ctx.fillRect(cx - 3 * s, cy - 2 * s, 2 * s, 1 * s);
    };

    const drawTarget = (t: CupidTarget, timeSec: number) => {
      const cx = Math.round(t.x);
      const cy = Math.round(t.y);

      if (t.kind === 'heart') {
        ctx.save();
        ctx.shadowColor = 'rgba(253, 224, 71, 0.78)';
        ctx.shadowBlur = 10;
        drawPixelHeart(cx, cy, 3.2, '#facc15', '#fef9c3');
        ctx.restore();
        return;
      }

      if (t.kind === 'envelope') {
        const wingFlap = Math.sin(timeSec * 14 + t.phase) * 4;
        // Wings
        ctx.fillStyle = '#fff1f2';
        ctx.fillRect(cx - 24, cy - 6 + wingFlap, 10, 6);
        ctx.fillRect(cx - 21, cy + wingFlap, 7, 4);
        ctx.fillRect(cx + 14, cy - 6 + wingFlap, 10, 6);
        ctx.fillRect(cx + 14, cy + wingFlap, 7, 4);
        // Envelope body
        ctx.fillStyle = '#ffd1eb';
        ctx.fillRect(cx - 14, cy - 10, 28, 20);
        ctx.fillStyle = '#ff9ad5';
        ctx.fillRect(cx - 12, cy - 8, 24, 3);
        ctx.fillRect(cx - 8, cy - 5, 16, 3);
        // Seal heart
        drawPixelHeart(cx, cy + 1, 1.3, '#ff2e7a', '#ffd1eb');
        return;
      }

      if (t.kind === 'bear') {
        // Fast plush bear with pink heart
        ctx.fillStyle = '#92400e';
        ctx.fillRect(cx - 12, cy - 15, 7, 7);
        ctx.fillRect(cx + 5, cy - 15, 7, 7);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(cx - 11, cy - 10, 22, 20);
        ctx.fillStyle = '#fcd34d';
        ctx.fillRect(cx - 6, cy - 2, 12, 8);
        // Eyes + nose
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(cx - 6, cy - 6, 3, 3);
        ctx.fillRect(cx + 3, cy - 6, 3, 3);
        ctx.fillRect(cx - 2, cy - 1, 4, 2);
        // Tiny pink heart on tummy
        drawPixelHeart(cx, cy + 8, 1.2, '#ff4da6', '#ffd1eb');
        return;
      }

      // Angry storm cloud (-15)
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(cx - 18, cy - 6, 36, 14);
      ctx.fillRect(cx - 13, cy - 13, 14, 10);
      ctx.fillRect(cx - 1, cy - 15, 14, 12);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(cx - 16, cy + 2, 32, 6);
      // Angry brows + glowing yellow eyes
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 8, cy - 3, 4, 4);
      ctx.fillRect(cx + 4, cy - 3, 4, 4);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(cx - 10, cy - 6, 7, 2);
      ctx.fillRect(cx + 3, cy - 6, 7, 2);
      // Tiny lightning bolt
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 2, cy + 8, 4, 4);
      ctx.fillRect(cx, cy + 12, 3, 4);
    };

    const drawShooter = () => {
      const cx = LOGICAL_W / 2;
      const cy = SHOOTER_Y;
      const recoilOffset = g.recoil * 7;

      // Crossbow turret rotated toward aim
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(g.aimAngle + Math.PI / 2);
      ctx.translate(0, recoilOffset);

      // Pink bow limbs
      ctx.fillStyle = '#ff4da6';
      ctx.fillRect(-26, -12, 52, 6);
      ctx.fillStyle = '#ff9ad5';
      ctx.fillRect(-22, -14, 44, 3);
      // Bowstring
      ctx.strokeStyle = '#ffd1eb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-24, -8);
      ctx.lineTo(0, 4);
      ctx.lineTo(24, -8);
      ctx.stroke();
      // Stock barrel
      ctx.fillStyle = '#be185d';
      ctx.fillRect(-5, -24, 10, 34);
      ctx.fillStyle = '#ffd1eb';
      ctx.fillRect(-2, -26, 4, 18);
      // Loaded heart tip
      drawPixelHeart(0, -25, 1.4, '#ff69b4', '#ffffff');
      ctx.restore();

      // Cute pixel cat paw holding the crossbow at bottom center
      ctx.fillStyle = '#f8d7da';
      ctx.fillRect(cx - 18, cy + 10, 36, 26);
      ctx.fillStyle = '#ff9ad5';
      ctx.fillRect(cx - 12, cy + 14, 7, 7);
      ctx.fillRect(cx + 5, cy + 14, 7, 7);
      ctx.fillRect(cx - 6, cy + 22, 12, 8);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!g.running) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        g.aimAngle = Math.max(-Math.PI + 0.25, g.aimAngle - 0.14);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        g.aimAngle = Math.min(-0.25, g.aimAngle + 0.14);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        shootAtAngle(g.aimAngle);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const timeSec = now / 1000;

      if (g.running) {
        g.timeLeft = Math.max(0, g.timeLeft - dt);
        g.recoil = Math.max(0, g.recoil - dt * 6);
        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0 && g.targets.length < 7) {
          spawnTarget();
          const difficulty = 1 - g.timeLeft / ROUND_DURATION_SEC;
          g.spawnTimer = Math.max(0.42, 0.88 - difficulty * 0.34);
        }

        // Update targets
        for (let i = g.targets.length - 1; i >= 0; i--) {
          const t = g.targets[i];
          t.x += t.vx * dt;
          t.y = t.baseY + Math.sin(timeSec * 3.2 + t.phase) * t.bobAmp;
          if (t.x < -55 || t.x > LOGICAL_W + 55) {
            g.targets.splice(i, 1);
          }
        }

        // Update arrows & collisions
        for (let i = g.arrows.length - 1; i >= 0; i--) {
          const a = g.arrows[i];
          a.x += a.vx * dt;
          a.y += a.vy * dt;

          if (a.x < -30 || a.x > LOGICAL_W + 30 || a.y < -30 || a.y > LOGICAL_H + 30) {
            g.arrows.splice(i, 1);
            continue;
          }

          let hit = false;
          for (let j = g.targets.length - 1; j >= 0; j--) {
            const t = g.targets[j];
            const dx = a.x - t.x;
            const dy = a.y - t.y;
            const hitR = t.radius + 11;
            if (dx * dx + dy * dy <= hitR * hitR) {
              hit = true;
              g.targets.splice(j, 1);

              if (t.kind === 'cloud') {
                g.score = Math.max(0, g.score - 15);
                g.combo = 0;
                soundEngine.playUiBack(sfxRef.current);
                spawnBurst(t.x, t.y, ['#a855f7', '#fb7185', '#fde047'], 14);
                g.popups.push({x: t.x, y: t.y, text: '-15 ⚡', color: '#fda4af', life: 0.85});
              } else {
                const basePts = t.kind === 'bear' ? 30 : t.kind === 'envelope' ? 20 : 10;
                g.combo += 1;
                const bonus = g.combo >= 4 ? 5 : 0;
                const pts = basePts + bonus;
                g.score += pts;
                soundEngine.playCoin(sfxRef.current);
                spawnBurst(
                  t.x,
                  t.y,
                  t.kind === 'heart'
                    ? ['#fde047', '#ff9ad5', '#ffffff']
                    : ['#ff4da6', '#ff9ad5', '#ffd1eb'],
                  14,
                );
                g.popups.push({
                  x: t.x,
                  y: t.y,
                  text: bonus > 0 ? `+${pts} 🔥` : `+${pts}`,
                  color: t.kind === 'bear' ? '#fde047' : '#ffd1eb',
                  life: 0.82,
                });
              }
              break;
            }
          }
          if (hit) {
            g.arrows.splice(i, 1);
          }
        }

        // Sparks & popups
        for (let i = g.sparks.length - 1; i >= 0; i--) {
          const sp = g.sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 120 * dt;
          sp.life -= dt;
          if (sp.life <= 0) g.sparks.splice(i, 1);
        }
        for (let i = g.popups.length - 1; i >= 0; i--) {
          const p = g.popups[i];
          p.y -= 36 * dt;
          p.life -= dt;
          if (p.life <= 0) g.popups.splice(i, 1);
        }

        const displaySec = Math.ceil(g.timeLeft);
        if (
          g.score !== lastHudSyncScore ||
          displaySec !== lastHudSyncSec ||
          g.combo !== lastHudSyncCombo
        ) {
          lastHudSyncScore = g.score;
          lastHudSyncSec = displaySec;
          lastHudSyncCombo = g.combo;
          setHud({score: g.score, timeLeft: displaySec, combo: g.combo});
        }

        if (g.timeLeft <= 0) {
          g.running = false;
          const outcome = finishRef.current('cupid', g.score);
          setResult(outcome);
          setPhase('ended');
        }
      }

      // Render frame
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      // Starry pink night sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      sky.addColorStop(0, '#170516');
      sky.addColorStop(0.55, '#3b1033');
      sky.addColorStop(1, '#5d1848');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Twinkling pixel stars
      for (const st of STARS) {
        const alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * 3.1 + st.phase));
        ctx.fillStyle = `rgba(255, 209, 235, ${alpha.toFixed(2)})`;
        ctx.fillRect(st.x, st.y, st.size, st.size);
      }

      // Crescent moon top-left
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(34, 34, 18, 18);
      ctx.fillStyle = '#250923';
      ctx.fillRect(41, 34, 13, 14);

      // Subtle horizon skyline
      ctx.fillStyle = '#260820';
      ctx.fillRect(0, LOGICAL_H - 72, LOGICAL_W, 72);
      ctx.fillStyle = '#3d0e33';
      ctx.fillRect(14, LOGICAL_H - 92, 48, 20);
      ctx.fillRect(88, LOGICAL_H - 84, 58, 12);
      ctx.fillRect(228, LOGICAL_H - 96, 62, 24);
      ctx.fillRect(306, LOGICAL_H - 84, 42, 12);

      // Dotted aim sightline
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 154, 213, 0.28)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(LOGICAL_W / 2, SHOOTER_Y);
      ctx.lineTo(
        LOGICAL_W / 2 + Math.cos(g.aimAngle) * 190,
        SHOOTER_Y + Math.sin(g.aimAngle) * 190,
      );
      ctx.stroke();
      ctx.restore();

      // Targets
      for (const t of g.targets) {
        drawTarget(t, timeSec);
      }

      // Heart arrows
      for (const a of g.arrows) {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle + Math.PI / 2);
        ctx.fillStyle = '#ffd1eb';
        ctx.fillRect(-1.5, -2, 3, 18);
        ctx.fillStyle = '#ff69b4';
        ctx.fillRect(-4, 12, 8, 4);
        drawPixelHeart(0, -6, 1.4, '#ff2e7a', '#ffffff');
        ctx.restore();
      }

      // Sparks
      for (const sp of g.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      // Score popups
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

      // Cat paw + pink crossbow
      drawShooter();

      ctx.restore();

      if (g.running) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [runSeed, shootAtAngle]);

  const computePointerAngle = (e: React.PointerEvent<HTMLCanvasElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W;
    const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H;
    return Math.atan2(ly - SHOOTER_Y, lx - LOGICAL_W / 2);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const angle = computePointerAngle(e);
    shootAtAngle(angle);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const angle = computePointerAngle(e);
    engineRef.current.aimAngle = Math.max(-Math.PI + 0.24, Math.min(-0.24, angle));
  };

  return (
    <div
      data-testid="valentine-cupid-game"
      data-state={phase}
      className="relative flex min-h-0 flex-1 flex-col gap-1.5"
    >
      {/* Top compact LCD telemetry bar */}
      <div className="grid shrink-0 grid-cols-3 gap-1.5">
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">СЧЁТ</span>
          <span
            data-testid="cupid-score"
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
        <div className="ps1-lcd flex items-center justify-between px-2 py-1">
          <span className="font-pixel-body text-[9.5px] font-bold text-[#f8bede]">КОМБО</span>
          <span className="font-pixel text-[10px] text-[#ff69b4] tabular-nums">
            ×{hud.combo}
          </span>
        </div>
      </div>

      {/* Canvas Arena */}
      <div className="ps1-slot relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#1b0716] p-1">
        <canvas
          ref={canvasRef}
          data-testid="cupid-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          style={{touchAction: 'none'}}
          className="h-full w-full max-w-[360px] cursor-crosshair object-contain select-none"
        />

        {/* End-of-round PS1 overlay */}
        {phase === 'ended' && result && (
          <div
            data-testid="cupid-result-overlay"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#180512]/86 p-4"
          >
            <div className="ps1-window relative w-full max-w-[310px] p-3.5 text-center">
              <Ps1Screws inset="tight" />
              <p className="font-pixel text-[11px] text-[#ffd1eb]">💘 РАУНД ЗАВЕРШЁН!</p>
              <p className="mt-1 font-pixel-body text-xs font-bold text-[#f8bede]">
                «Купидон 99» · Рекорд: {state.valentineBestScores.cupid}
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
                  data-testid="cupid-retry-btn"
                  onClick={handleRestart}
                  className="ps1-btn-primary min-h-[40px] px-2 py-2 font-pixel text-[8.5px]"
                >
                  ЕЩЁ РАЗ
                </button>
                <button
                  type="button"
                  data-testid="cupid-back-btn"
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

      {/* Bottom control hint */}
      <div className="ps1-lcd flex shrink-0 items-center justify-between px-2.5 py-1 text-[10.5px] font-bold text-[#f8bede]">
        <span>Тапай по целям (избегай тучек ⚡)</span>
        <span className="text-[#ffd1eb]">Наград: {remainingBefore}/3</span>
      </div>
    </div>
  );
};
