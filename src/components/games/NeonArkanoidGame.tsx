import React, {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw, Trophy} from 'lucide-react';
import {applyIncomeMultiplier, getIncomeMultiplier} from '../../game/gameLogic';
import {useGameStoreShallow} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';

export interface ArcadeLiveHud {
  score: number;
  coinsEarned: number;
}

interface NeonArkanoidGameProps {
  onBackToMenu: () => void;
  onPlayAgain: () => boolean;
  onHudChange?: (hud: ArcadeLiveHud) => void;
}

type BrickKind = 'normal' | 'steel' | 'gold';
type PowerUpKind = 'multi' | 'wide' | 'laser' | 'coin';

interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: BrickKind;
  color: string;
  highlight: string;
  shadow: string;
  hitFlash: number;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  stuck: boolean;
  trail: Array<{x: number; y: number}>;
}

interface PowerUp {
  id: number;
  x: number;
  y: number;
  vy: number;
  kind: PowerUpKind;
  w: number;
  h: number;
}

interface LaserBolt {
  x: number;
  y: number;
  vy: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingPop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface ArkanoidSummary {
  score: number;
  wave: number;
  blocksBroken: number;
  baseCoins: number;
  multiplier: number;
  coinsEarned: number;
  xpGain: number;
  isNewRecord: boolean;
}

const LOGICAL_W = 360;
const LOGICAL_H = 540;
const PADDLE_Y = 486;
const PADDLE_H = 14;
const BASE_PADDLE_W = 84;
const WIDE_PADDLE_W = 124;
const BALL_R = 6.5;
const BASE_BALL_SPEED = 315;
const MAX_BALLS = 6;

const NEON_ROW_PALETTE = [
  {color: '#ec4899', highlight: '#fbcfe8', shadow: '#831843'},
  {color: '#a855f7', highlight: '#e9d5ff', shadow: '#4c1d95'},
  {color: '#38bdf8', highlight: '#bae6fd', shadow: '#0c4a6e'},
  {color: '#34d399', highlight: '#a7f3d0', shadow: '#064e3b'},
  {color: '#fb923c', highlight: '#fed7aa', shadow: '#7c2d12'},
  {color: '#c084fc', highlight: '#f3e8ff', shadow: '#581c87'},
] as const;

const STEEL_PALETTE = {
  color: '#64748b',
  highlight: '#cbd5e1',
  shadow: '#1e293b',
};

const GOLD_PALETTE = {
  color: '#f59e0b',
  highlight: '#fef08a',
  shadow: '#78350f',
};

function buildWaveBricks(wave: number): Brick[] {
  const cols = 7;
  const rows = 6;
  const padX = 12;
  const gap = 5;
  const topOffset = 52;
  const brickW = (LOGICAL_W - padX * 2 - gap * (cols - 1)) / cols;
  const brickH = 21;
  const bricks: Brick[] = [];
  let id = 1;
  const pattern = (wave - 1) % 5;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let include = true;
      let kind: BrickKind = 'normal';

      if (pattern === 0) {
        // Wave 1: Classic PS1 Arcade wall with steel corners & gold center
        if (r === 0 && (c === 0 || c === cols - 1)) kind = 'steel';
        else if (r === 2 && (c === 2 || c === 4)) kind = 'gold';
        else if (r === 4 && c === 3) kind = 'gold';
        else if (r === 3 && (c === 1 || c === 5)) kind = 'steel';
      } else if (pattern === 1) {
        // Wave 2: Cyber Diamond
        const dist = Math.abs(c - 3) + Math.abs(r - 2.5);
        include = dist <= 3.7;
        if (dist <= 1.2) kind = 'gold';
        else if (r === 5 || (r === 2 && (c === 0 || c === 6))) kind = 'steel';
      } else if (pattern === 2) {
        // Wave 3: Pixel Cat-Ears Crown
        if (r === 0 && (c === 2 || c === 3 || c === 4)) include = false;
        if (r === 5 && (c === 0 || c === 6)) include = false;
        if (r === 1 && (c === 1 || c === 5)) kind = 'gold';
        else if (r === 3 && c % 2 === 1) kind = 'steel';
        else if (r === 4 && c === 3) kind = 'gold';
      } else if (pattern === 3) {
        // Wave 4: Steel Fortress
        if (r === 4 && c >= 1 && c <= 5) kind = 'steel';
        else if (r === 0 && c === 3) kind = 'gold';
        else if (r === 2 && (c === 1 || c === 3 || c === 5)) kind = 'gold';
        else if (r === 1 && (c === 0 || c === 6)) kind = 'steel';
      } else {
        // Wave 5+: Neon Checkerboard Vault
        if ((r + c) % 2 === 0 && r === 5) include = false;
        if ((r + c) % 4 === 0) kind = 'steel';
        else if (r === 1 && (c === 2 || c === 4)) kind = 'gold';
        else if (r === 3 && c === 3) kind = 'gold';
      }

      if (!include) continue;

      // Higher waves subtly upgrade a few normal bricks to steel
      if (wave >= 3 && kind === 'normal' && r === 0 && c % 2 === 0) {
        kind = 'steel';
      }

      const pal =
        kind === 'steel'
          ? STEEL_PALETTE
          : kind === 'gold'
            ? GOLD_PALETTE
            : NEON_ROW_PALETTE[r % NEON_ROW_PALETTE.length];

      bricks.push({
        id: id++,
        x: padX + c * (brickW + gap),
        y: topOffset + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp: kind === 'steel' ? 2 : 1,
        maxHp: kind === 'steel' ? 2 : 1,
        kind,
        color: pal.color,
        highlight: pal.highlight,
        shadow: pal.shadow,
        hitFlash: 0,
      });
    }
  }

  return bricks;
}

function pickPowerUpKind(isGold: boolean): PowerUpKind | null {
  const roll = Math.random();
  if (!isGold && roll > 0.24) return null;
  const sub = Math.random();
  if (sub < 0.28) return 'coin';
  if (sub < 0.54) return 'multi';
  if (sub < 0.78) return 'wide';
  return 'laser';
}

export const NeonArkanoidGame: React.FC<NeonArkanoidGameProps> = ({
  onBackToMenu,
  onPlayAgain,
  onHudChange,
}) => {
  const {
    sfx,
    friendshipLevel,
    dualshockHaptics,
    finishArkanoidGame,
    triggerHapticFeedback,
  } = useGameStoreShallow((s) => ({
    sfx: s.state.preferences.soundEnabled,
    friendshipLevel: s.state.progression.friendshipLevel,
    dualshockHaptics: s.state.preferences.dualshockHaptics,
    finishArkanoidGame: s.finishArkanoidGame,
    triggerHapticFeedback: s.triggerHapticFeedback,
  }));
  const sfxRef = useRef<boolean>(sfx);
  sfxRef.current = sfx;
  const levelRef = useRef<number>(friendshipLevel);
  levelRef.current = friendshipLevel;
  const dualshockRef = useRef<boolean>(dualshockHaptics);
  dualshockRef.current = dualshockHaptics;
  const finishArkanoidRef = useRef(finishArkanoidGame);
  finishArkanoidRef.current = finishArkanoidGame;
  const onHudChangeRef = useRef(onHudChange);
  onHudChangeRef.current = onHudChange;
  const hapticRef = useRef(triggerHapticFeedback);
  hapticRef.current = triggerHapticFeedback;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const finishCommittedRef = useRef<boolean>(false);

  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    wave: 1,
    combo: 0,
    runCoins: 0,
    wideLeft: 0,
    laserLeft: 0,
  });
  const [summary, setSummary] = useState<ArkanoidSummary | null>(null);
  const [runKey, setRunKey] = useState<number>(1);

  const gameRef = useRef({
    paddleX: LOGICAL_W / 2,
    targetPaddleX: LOGICAL_W / 2,
    paddleW: BASE_PADDLE_W,
    balls: [] as Ball[],
    bricks: [] as Brick[],
    powerUps: [] as PowerUp[],
    lasers: [] as LaserBolt[],
    sparks: [] as Spark[],
    pops: [] as FloatingPop[],
    score: 0,
    lives: 3,
    wave: 1,
    combo: 0,
    blocksBroken: 0,
    bonusCoins: 0,
    wideTimer: 0,
    laserTimer: 0,
    laserCooldown: 0,
    shakeTimer: 0,
    waveBannerTimer: 1.5,
    nextId: 1,
    over: false,
    keys: {left: false, right: false},
    pointerDownAt: 0,
    pointerStartX: 0,
    pointerMoved: false,
  });

  const launchStuckBalls = useCallback(() => {
    const g = gameRef.current;
    if (g.over) return;
    let launched = false;
    const speed = BASE_BALL_SPEED * (1 + Math.min(0.42, (g.wave - 1) * 0.07));
    for (const ball of g.balls) {
      if (ball.stuck) {
        ball.stuck = false;
        const angle = -Math.PI / 2 + (Math.random() * 0.44 - 0.22);
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        launched = true;
      }
    }
    if (launched) {
      soundEngine.playJump(sfx);
    }
  }, [sfx]);

  // Keyboard support for desktop testing & play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        gameRef.current.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        gameRef.current.keys.right = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        launchStuckBalls();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        gameRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        gameRef.current.keys.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [launchStuckBalls]);

  // Main 60fps simulation & PS1 Canvas renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(3, window.devicePixelRatio || 2);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    finishCommittedRef.current = false;
    const g = gameRef.current;
    g.paddleX = LOGICAL_W / 2;
    g.targetPaddleX = LOGICAL_W / 2;
    g.paddleW = BASE_PADDLE_W;
    g.wave = 1;
    g.score = 0;
    g.lives = 3;
    g.combo = 0;
    g.blocksBroken = 0;
    g.bonusCoins = 0;
    g.wideTimer = 0;
    g.laserTimer = 0;
    g.laserCooldown = 0;
    g.shakeTimer = 0;
    g.waveBannerTimer = 1.6;
    g.over = false;
    g.powerUps = [];
    g.lasers = [];
    g.sparks = [];
    g.pops = [];
    g.bricks = buildWaveBricks(1);
    g.balls = [
      {
        x: LOGICAL_W / 2,
        y: PADDLE_Y - BALL_R - 2,
        vx: 0,
        vy: 0,
        r: BALL_R,
        stuck: true,
        trail: [],
      },
    ];

    setSummary(null);
    setHud({
      score: 0,
      lives: 3,
      wave: 1,
      combo: 0,
      runCoins: 0,
      wideLeft: 0,
      laserLeft: 0,
    });
    onHudChangeRef.current?.({score: 0, coinsEarned: 0});

    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const spawnSparks = (x: number, y: number, color: string, count = 8) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 155;
        g.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: Math.random() < 0.5 ? 3 : 4,
          color,
          life: 0.36 + Math.random() * 0.2,
          maxLife: 0.55,
        });
      }
      if (g.sparks.length > 90) {
        g.sparks.splice(0, g.sparks.length - 90);
      }
    };

    const spawnPop = (x: number, y: number, text: string, color: string) => {
      g.pops.push({x, y, text, color, life: 0.85});
      if (g.pops.length > 16) g.pops.shift();
    };

    const damageBrick = (brick: Brick, hitX: number, hitY: number) => {
      brick.hp -= 1;
      brick.hitFlash = 0.14;
      if (brick.hp > 0) {
        // Steel brick cracked
        spawnSparks(hitX, hitY, '#cbd5e1', 7);
        soundEngine.playSynthTone(sfxRef.current, 320, 0.06, 'square', 0.055);
        if (dualshockRef.current) {
          g.shakeTimer = Math.max(g.shakeTimer, 0.06);
        }
        return;
      }

      // Destroy brick
      g.blocksBroken += 1;
      g.combo += 1;
      const basePts = brick.kind === 'gold' ? 50 : brick.kind === 'steel' ? 35 : 20;
      const comboMult = 1 + Math.min(4, Math.floor((g.combo - 1) / 3)) * 0.25;
      const pts = Math.round(basePts * comboMult);
      g.score += pts;

      spawnSparks(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.highlight, 10);
      spawnPop(
        brick.x + brick.w / 2,
        brick.y + brick.h / 2,
        g.combo >= 4 ? `+${pts} x${g.combo}` : `+${pts}`,
        brick.kind === 'gold' ? '#fde047' : brick.highlight,
      );

      const pitch = Math.min(1180, 420 + g.combo * 36);
      soundEngine.playSynthTone(
        sfxRef.current,
        pitch,
        0.075,
        brick.kind === 'gold' ? 'triangle' : 'square',
        0.058,
      );
      if (dualshockRef.current) {
        g.shakeTimer = Math.max(g.shakeTimer, brick.kind === 'gold' ? 0.12 : 0.07);
      }
      if (brick.kind === 'gold') {
        hapticRef.current('light');
      }

      const dropKind = pickPowerUpKind(brick.kind === 'gold');
      if (dropKind) {
        g.powerUps.push({
          id: g.nextId++,
          x: brick.x + brick.w / 2,
          y: brick.y + brick.h / 2,
          vy: 138,
          kind: dropKind,
          w: 42,
          h: 18,
        });
      }
    };

    const endRun = () => {
      if (finishCommittedRef.current) return;
      finishCommittedRef.current = true;
      g.over = true;
      soundEngine.playHit(sfxRef.current);
      hapticRef.current('heavy');
      const res = finishArkanoidRef.current(g.score, g.blocksBroken, g.wave, g.bonusCoins);
      onHudChangeRef.current?.({score: g.score, coinsEarned: res.coinsEarned});
      setSummary({
        score: g.score,
        wave: g.wave,
        blocksBroken: g.blocksBroken,
        baseCoins: res.baseCoins,
        multiplier: res.multiplier,
        coinsEarned: res.coinsEarned,
        xpGain: res.xpGain,
        isNewRecord: res.isNewRecord,
      });
    };

    const step = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!g.over) {
        // Timers
        if (g.wideTimer > 0) g.wideTimer = Math.max(0, g.wideTimer - dt);
        if (g.laserTimer > 0) g.laserTimer = Math.max(0, g.laserTimer - dt);
        if (g.shakeTimer > 0) g.shakeTimer = Math.max(0, g.shakeTimer - dt);
        if (g.waveBannerTimer > 0) g.waveBannerTimer = Math.max(0, g.waveBannerTimer - dt);

        const desiredW = g.wideTimer > 0 ? WIDE_PADDLE_W : BASE_PADDLE_W;
        g.paddleW += (desiredW - g.paddleW) * Math.min(1, dt * 12);

        // Keyboard movement
        if (g.keys.left) g.targetPaddleX -= 390 * dt;
        if (g.keys.right) g.targetPaddleX += 390 * dt;

        const halfW = g.paddleW / 2;
        g.targetPaddleX = Math.max(halfW + 6, Math.min(LOGICAL_W - halfW - 6, g.targetPaddleX));
        g.paddleX += (g.targetPaddleX - g.paddleX) * Math.min(1, dt * 28);
        g.paddleX = Math.max(halfW + 6, Math.min(LOGICAL_W - halfW - 6, g.paddleX));

        // Auto-fire dual lasers when active & ball is in play
        const anyMoving = g.balls.some((b) => !b.stuck);
        if (g.laserTimer > 0 && anyMoving) {
          g.laserCooldown -= dt;
          if (g.laserCooldown <= 0) {
            g.laserCooldown = 0.26;
            g.lasers.push(
              {x: g.paddleX - halfW + 6, y: PADDLE_Y - 6, vy: -520},
              {x: g.paddleX + halfW - 6, y: PADDLE_Y - 6, vy: -520},
            );
            soundEngine.playSynthTone(sfxRef.current, 980, 0.04, 'sawtooth', 0.032);
          }
        }

        // Update lasers
        for (let i = g.lasers.length - 1; i >= 0; i--) {
          const bolt = g.lasers[i];
          bolt.y += bolt.vy * dt;
          if (bolt.y < -12) {
            g.lasers.splice(i, 1);
            continue;
          }
          let hit = false;
          for (let j = g.bricks.length - 1; j >= 0; j--) {
            const b = g.bricks[j];
            if (
              bolt.x >= b.x - 2 &&
              bolt.x <= b.x + b.w + 2 &&
              bolt.y <= b.y + b.h &&
              bolt.y + 10 >= b.y
            ) {
              damageBrick(b, bolt.x, bolt.y);
              if (b.hp <= 0) g.bricks.splice(j, 1);
              hit = true;
              break;
            }
          }
          if (hit) g.lasers.splice(i, 1);
        }

        // Update balls with 2 substeps for crisp tunneling-free collisions
        const substeps = 2;
        const subDt = dt / substeps;
        const waveSpeed = BASE_BALL_SPEED * (1 + Math.min(0.42, (g.wave - 1) * 0.07));

        for (let bi = g.balls.length - 1; bi >= 0; bi--) {
          const ball = g.balls[bi];
          if (ball.stuck) {
            ball.x = g.paddleX;
            ball.y = PADDLE_Y - ball.r - 2;
            ball.trail.length = 0;
            continue;
          }

          ball.trail.push({x: ball.x, y: ball.y});
          if (ball.trail.length > 9) ball.trail.shift();

          for (let s = 0; s < substeps; s++) {
            ball.x += ball.vx * subDt;
            ball.y += ball.vy * subDt;

            // Walls
            if (ball.x - ball.r < 6) {
              ball.x = 6 + ball.r;
              ball.vx = Math.abs(ball.vx);
              soundEngine.playUiTick(sfxRef.current);
            } else if (ball.x + ball.r > LOGICAL_W - 6) {
              ball.x = LOGICAL_W - 6 - ball.r;
              ball.vx = -Math.abs(ball.vx);
              soundEngine.playUiTick(sfxRef.current);
            }
            if (ball.y - ball.r < 6) {
              ball.y = 6 + ball.r;
              ball.vy = Math.abs(ball.vy);
              soundEngine.playUiTick(sfxRef.current);
            }

            // Paddle collision
            if (
              ball.vy > 0 &&
              ball.y + ball.r >= PADDLE_Y &&
              ball.y - ball.r <= PADDLE_Y + PADDLE_H &&
              ball.x >= g.paddleX - halfW - ball.r * 0.65 &&
              ball.x <= g.paddleX + halfW + ball.r * 0.65
            ) {
              const hitNorm = Math.max(-1, Math.min(1, (ball.x - g.paddleX) / Math.max(1, halfW)));
              const bounceAngle = -Math.PI / 2 + hitNorm * 1.08;
              const spd = Math.max(waveSpeed, Math.hypot(ball.vx, ball.vy));
              ball.vx = Math.cos(bounceAngle) * spd;
              ball.vy = -Math.abs(Math.sin(bounceAngle) * spd);
              ball.y = PADDLE_Y - ball.r - 0.5;
              g.combo = 0;
              spawnSparks(ball.x, PADDLE_Y, '#38bdf8', 5);
              soundEngine.playSynthTone(sfxRef.current, 290, 0.055, 'triangle', 0.06);
              hapticRef.current('light');
            }

            // Bricks collision
            for (let j = g.bricks.length - 1; j >= 0; j--) {
              const b = g.bricks[j];
              const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
              const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
              const dx = ball.x - closestX;
              const dy = ball.y - closestY;
              if (dx * dx + dy * dy <= ball.r * ball.r) {
                const overlapLeft = ball.x + ball.r - b.x;
                const overlapRight = b.x + b.w - (ball.x - ball.r);
                const overlapTop = ball.y + ball.r - b.y;
                const overlapBottom = b.y + b.h - (ball.y - ball.r);
                const minOverlapX = Math.min(overlapLeft, overlapRight);
                const minOverlapY = Math.min(overlapTop, overlapBottom);
                if (minOverlapX < minOverlapY) {
                  ball.vx = -ball.vx;
                } else {
                  ball.vy = -ball.vy;
                }
                // Prevent near-horizontal stuck loops
                if (Math.abs(ball.vy) < 95) {
                  ball.vy = (ball.vy >= 0 ? 1 : -1) * 115;
                }
                damageBrick(b, closestX, closestY);
                if (b.hp <= 0) g.bricks.splice(j, 1);
                break;
              }
            }
          }

          // Ball fell below bottom
          if (ball.y - ball.r > LOGICAL_H + 10) {
            g.balls.splice(bi, 1);
          }
        }

        // Lost all active balls
        if (g.balls.length === 0) {
          g.lives -= 1;
          g.combo = 0;
          g.wideTimer = 0;
          g.laserTimer = 0;
          if (dualshockRef.current) {
            g.shakeTimer = 0.22;
          }
          if (g.lives <= 0) {
            endRun();
          } else {
            soundEngine.playHit(sfxRef.current);
            hapticRef.current('medium');
            g.balls.push({
              x: g.paddleX,
              y: PADDLE_Y - BALL_R - 2,
              vx: 0,
              vy: 0,
              r: BALL_R,
              stuck: true,
              trail: [],
            });
          }
        }

        // Update falling power-ups
        for (let i = g.powerUps.length - 1; i >= 0; i--) {
          const p = g.powerUps[i];
          p.y += p.vy * dt;
          if (p.y > LOGICAL_H + 24) {
            g.powerUps.splice(i, 1);
            continue;
          }
          const caught =
            p.y + p.h / 2 >= PADDLE_Y &&
            p.y - p.h / 2 <= PADDLE_Y + PADDLE_H &&
            p.x + p.w / 2 >= g.paddleX - halfW &&
            p.x - p.w / 2 <= g.paddleX + halfW;

          if (caught) {
            g.powerUps.splice(i, 1);
            hapticRef.current('light');
            if (p.kind === 'coin') {
              g.bonusCoins += 3;
              g.score += 30;
              soundEngine.playCoin(sfxRef.current);
              spawnPop(p.x, PADDLE_Y - 14, '+3 🪙', '#fde047');
            } else if (p.kind === 'wide') {
              g.wideTimer = 10;
              soundEngine.playCatch(sfxRef.current, 3, false);
              spawnPop(p.x, PADDLE_Y - 14, 'WIDE 10с!', '#34d399');
            } else if (p.kind === 'laser') {
              g.laserTimer = 8;
              g.laserCooldown = 0.08;
              soundEngine.playCatch(sfxRef.current, 5, true);
              spawnPop(p.x, PADDLE_Y - 14, 'LASER 8с!', '#fb7185');
            } else if (p.kind === 'multi') {
              soundEngine.playWinFanfare(sfxRef.current, 'rare');
              spawnPop(p.x, PADDLE_Y - 14, 'МУЛЬТИ x3!', '#38bdf8');
              const source = g.balls.find((b) => !b.stuck) ?? g.balls[0];
              if (source) {
                if (source.stuck) {
                  source.stuck = false;
                  source.vx = 0;
                  source.vy = -waveSpeed;
                }
                const baseAngle = Math.atan2(source.vy, source.vx);
                const spd = Math.max(waveSpeed, Math.hypot(source.vx, source.vy));
                for (const delta of [-0.36, 0.36]) {
                  if (g.balls.length >= MAX_BALLS) break;
                  g.balls.push({
                    x: source.x,
                    y: source.y,
                    vx: Math.cos(baseAngle + delta) * spd,
                    vy: Math.sin(baseAngle + delta) * spd,
                    r: BALL_R,
                    stuck: false,
                    trail: [],
                  });
                }
              }
            }
          }
        }

        // Next wave when all bricks cleared
        if (g.bricks.length === 0 && !g.over) {
          g.wave += 1;
          g.score += 150;
          g.waveBannerTimer = 2.0;
          g.bricks = buildWaveBricks(g.wave);
          g.powerUps = [];
          g.lasers = [];
          g.balls = [
            {
              x: g.paddleX,
              y: PADDLE_Y - BALL_R - 2,
              vx: 0,
              vy: 0,
              r: BALL_R,
              stuck: true,
              trail: [],
            },
          ];
          soundEngine.playWinFanfare(sfxRef.current, 'epic');
          hapticRef.current('medium');
          spawnPop(LOGICAL_W / 2, LOGICAL_H * 0.48, `ВОЛНА ${g.wave}! +10 🪙`, '#fde047');
        }

        // Decay brick hit flash, sparks, pops
        for (const b of g.bricks) {
          if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
        }
        for (let i = g.sparks.length - 1; i >= 0; i--) {
          const sp = g.sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy += 260 * dt;
          sp.life -= dt;
          if (sp.life <= 0) g.sparks.splice(i, 1);
        }
        for (let i = g.pops.length - 1; i >= 0; i--) {
          const pop = g.pops[i];
          pop.y -= 34 * dt;
          pop.life -= dt;
          if (pop.life <= 0) g.pops.splice(i, 1);
        }

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.08) {
          hudSyncAccum = 0;
          const baseCoins = Math.min(
            55,
            Math.max(0, g.bonusCoins + (g.wave - 1) * 10 + Math.floor(g.score / 130)),
          );
          const liveCoins =
            baseCoins > 0 ? applyIncomeMultiplier(baseCoins, levelRef.current) : 0;
          setHud({
            score: g.score,
            lives: g.lives,
            wave: g.wave,
            combo: g.combo,
            runCoins: liveCoins,
            wideLeft: Math.ceil(g.wideTimer),
            laserLeft: Math.ceil(g.laserTimer),
          });
          onHudChangeRef.current?.({score: g.score, coinsEarned: liveCoins});
        }
      }

      // === RENDER PS1 ATOMIC PURPLE ARENA ===
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      if (dualshockRef.current && g.shakeTimer > 0) {
        const mag = g.shakeTimer * 14;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bg.addColorStop(0, '#090315');
      bg.addColorStop(0.55, '#15082e');
      bg.addColorStop(1, '#220a45');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Neon synth grid
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 24; x < LOGICAL_W; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_H);
        ctx.stroke();
      }
      for (let y = 24; y < LOGICAL_H; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_W, y);
        ctx.stroke();
      }

      // Outer neon frame rails
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, LOGICAL_W - 8, LOGICAL_H - 8);

      // Bricks with PS1 3D bevels & rivets
      for (const b of g.bricks) {
        const flash = b.hitFlash > 0;
        ctx.fillStyle = flash ? '#ffffff' : b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // Top & left highlight bevel
        ctx.fillStyle = flash ? '#ffffff' : b.highlight;
        ctx.fillRect(b.x, b.y, b.w, 3);
        ctx.fillRect(b.x, b.y, 3, b.h);

        // Bottom & right shadow bevel
        ctx.fillStyle = b.shadow;
        ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
        ctx.fillRect(b.x + b.w - 3, b.y, 3, b.h);

        if (b.kind === 'steel') {
          // 4 pixel rivets
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(b.x + 4, b.y + 4, 2, 2);
          ctx.fillRect(b.x + b.w - 6, b.y + 4, 2, 2);
          ctx.fillRect(b.x + 4, b.y + b.h - 6, 2, 2);
          ctx.fillRect(b.x + b.w - 6, b.y + b.h - 6, 2, 2);
          if (b.hp === 1) {
            // Crack lines after 1st hit
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(b.x + b.w * 0.3, b.y + 4);
            ctx.lineTo(b.x + b.w * 0.5, b.y + b.h * 0.55);
            ctx.lineTo(b.x + b.w * 0.72, b.y + b.h - 4);
            ctx.stroke();
          }
        } else if (b.kind === 'gold') {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(b.x + 6, b.y + 6, b.w - 12, 3);
        }
      }

      // Falling power-up capsules
      for (const p of g.powerUps) {
        const px = p.x - p.w / 2;
        const py = p.y - p.h / 2;
        const bgCol =
          p.kind === 'multi'
            ? '#0284c7'
            : p.kind === 'wide'
              ? '#059669'
              : p.kind === 'laser'
                ? '#e11d48'
                : '#d97706';
        const borderCol =
          p.kind === 'multi'
            ? '#7dd3fc'
            : p.kind === 'wide'
              ? '#6ee7b7'
              : p.kind === 'laser'
                ? '#fda4af'
                : '#fde047';
        const label =
          p.kind === 'multi'
            ? 'x3'
            : p.kind === 'wide'
              ? 'WIDE'
              : p.kind === 'laser'
                ? 'LASER'
                : '+3🪙';

        ctx.fillStyle = bgCol;
        ctx.fillRect(px, py, p.w, p.h);
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, p.w, p.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x, p.y + 0.5);
      }

      // Laser bolts
      for (const bolt of g.lasers) {
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(bolt.x - 2, bolt.y, 4, 12);
        ctx.fillStyle = '#fff1f2';
        ctx.fillRect(bolt.x - 1, bolt.y + 1, 2, 10);
      }

      // Glowing PS1 Paddle
      const pLeft = g.paddleX - g.paddleW / 2;
      ctx.save();
      ctx.shadowColor = g.laserTimer > 0 ? '#fb7185' : '#38bdf8';
      ctx.shadowBlur = 12;
      const pGrad = ctx.createLinearGradient(pLeft, PADDLE_Y, pLeft + g.paddleW, PADDLE_Y);
      pGrad.addColorStop(0, '#c084fc');
      pGrad.addColorStop(0.5, g.wideTimer > 0 ? '#34d399' : '#38bdf8');
      pGrad.addColorStop(1, '#c084fc');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pLeft, PADDLE_Y, g.paddleW, PADDLE_H);
      ctx.restore();

      // Paddle bevel & rivets
      ctx.fillStyle = '#f5f3ff';
      ctx.fillRect(pLeft + 2, PADDLE_Y + 1, g.paddleW - 4, 3);
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(pLeft + 2, PADDLE_Y + PADDLE_H - 3, g.paddleW - 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pLeft + 5, PADDLE_Y + 5, 3, 3);
      ctx.fillRect(pLeft + g.paddleW - 8, PADDLE_Y + 5, 3, 3);

      // Dual Laser Cannons on paddle edges
      if (g.laserTimer > 0) {
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(pLeft + 3, PADDLE_Y - 7, 6, 7);
        ctx.fillRect(pLeft + g.paddleW - 9, PADDLE_Y - 7, 6, 7);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(pLeft + 5, PADDLE_Y - 9, 2, 3);
        ctx.fillRect(pLeft + g.paddleW - 7, PADDLE_Y - 9, 2, 3);
      }

      // Balls + glowing neon plasma trail
      for (const ball of g.balls) {
        for (let t = 0; t < ball.trail.length; t++) {
          const pt = ball.trail[t];
          const alpha = ((t + 1) / ball.trail.length) * 0.42;
          const tr = ball.r * ((t + 2) / (ball.trail.length + 2));
          ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, tr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.shadowColor = '#f0abfc';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        if (ball.stuck && !g.over) {
          // Dotted launch guide arrow
          ctx.save();
          ctx.strokeStyle = 'rgba(240, 171, 252, 0.55)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ball.x, ball.y - 8);
          ctx.lineTo(ball.x, ball.y - 54);
          ctx.stroke();
          ctx.restore();

          if (Math.floor(now / 420) % 2 === 0) {
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('ТАПНИ ДЛЯ ЗАПУСКА ▶', LOGICAL_W / 2, PADDLE_Y - 68);
          }
        }
      }

      // Pixel sparks
      for (const sp of g.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      // Floating score pops
      for (const pop of g.pops) {
        ctx.globalAlpha = Math.min(1, pop.life * 1.5);
        ctx.fillStyle = '#090410';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      // Wave announcement banner
      if (g.waveBannerTimer > 0 && !g.over) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, g.waveBannerTimer * 1.4);
        ctx.fillStyle = 'rgba(19, 8, 38, 0.84)';
        ctx.fillRect(66, LOGICAL_H * 0.54 - 22, LOGICAL_W - 132, 42);
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 2;
        ctx.strokeRect(66, LOGICAL_H * 0.54 - 22, LOGICAL_W - 132, 42);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`ВОЛНА ${g.wave}`, LOGICAL_W / 2, LOGICAL_H * 0.54);
        ctx.restore();
      }

      ctx.restore();
      if (!document.hidden) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      } else if (rafRef.current === null) {
        lastTime = performance.now();
        rafRef.current = window.requestAnimationFrame(step);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!document.hidden) {
      rafRef.current = window.requestAnimationFrame(step);
    }
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [runKey]);

  const updatePointerToCanvasX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const normX = (clientX - rect.left) / rect.width;
    gameRef.current.targetPaddleX = normX * LOGICAL_W;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const g = gameRef.current;
    g.pointerDownAt = performance.now();
    g.pointerStartX = e.clientX;
    g.pointerMoved = false;
    updatePointerToCanvasX(e.clientX);
    if (g.balls.some((b) => b.stuck)) {
      launchStuckBalls();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    if (Math.abs(e.clientX - gameRef.current.pointerStartX) > 6) {
      gameRef.current.pointerMoved = true;
    }
    updatePointerToCanvasX(e.clientX);
  };

  const handlePointerUp = () => {
    const g = gameRef.current;
    if (!g.pointerMoved && performance.now() - g.pointerDownAt < 280) {
      launchStuckBalls();
    }
  };

  const handleRetry = () => {
    soundEngine.playUiConfirm(sfx);
    if (onPlayAgain()) {
      setRunKey((k) => k + 1);
    }
  };

  const incomeMult = getIncomeMultiplier(friendshipLevel);

  return (
    <div data-testid="game-neon-arkanoid" className="flex min-h-0 flex-1 flex-col gap-2">
      {/* Compact PS1 HUD */}
      <div className="ps1-lcd flex shrink-0 items-center justify-between gap-2 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="font-pixel text-[10px] tracking-wider text-[#fb7185]">
            {'♥'.repeat(Math.max(0, hud.lives))}
            <span className="text-[#4c1d95]">{'♥'.repeat(Math.max(0, 3 - hud.lives))}</span>
          </span>
          <span className="rounded bg-[#3b156d] px-1.5 py-0.5 font-pixel text-[7.5px] text-[#f0abfc]">
            W{hud.wave}
          </span>
          {hud.combo >= 3 && (
            <span className="rounded bg-[#0f4c5c] px-1.5 py-0.5 font-pixel text-[7.5px] text-[#7dd3fc]">
              x{hud.combo}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-pixel-body text-[11px] font-bold tabular-nums">
          {hud.wideLeft > 0 && <span className="text-[#34d399]">WIDE {hud.wideLeft}с</span>}
          {hud.laserLeft > 0 && <span className="text-[#fb7185]">LASER {hud.laserLeft}с</span>}
          <span className="text-[#fde047]">{hud.score}</span>
        </div>
      </div>

      {/* Interactive Playfield Canvas */}
      <div className="ps1-slot relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-1">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{touchAction: 'none'}}
          className="h-full w-full cursor-ew-resize select-none"
        />

        {/* Result Modal */}
        {summary && (
          <div
            data-testid="arcade-result-modal"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#090412]/84 p-3"
          >
            <div className="ps1-window relative w-full max-w-[300px] p-3.5 text-center">
              <Ps1Screws inset="normal" />
              <div className="mb-1 flex items-center justify-center gap-1.5">
                <Trophy className="h-4 w-4 text-[#fde047]" />
                <h3 className="font-pixel text-[10px] text-white uppercase">РАУНД ЗАВЕРШЁН</h3>
              </div>

              {summary.isNewRecord && (
                <div className="mb-2 inline-block border border-[#fbbf24] bg-[#332208] px-2 py-0.5 font-pixel text-[7.5px] text-[#fde047]">
                  ★ НОВЫЙ РЕКОРД! ★
                </div>
              )}

              <div className="ps1-lcd mt-1.5 space-y-1.5 p-2.5 font-pixel-body text-[12px]">
                <div className="flex items-center justify-between text-[#e9ddff]">
                  <span>Очки:</span>
                  <span className="font-pixel text-[10px] text-white tabular-nums">
                    {summary.score}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#e9ddff]">
                  <span>Волна / Блоки:</span>
                  <span className="font-bold text-[#c084fc] tabular-nums">
                    {summary.wave} · {summary.blocksBroken}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-1.5 text-[#86efac]">
                  <span className="font-bold">Награда:</span>
                  <span className="inline-flex items-center gap-1 font-pixel text-[11px] text-[#fde047] tabular-nums">
                    +{summary.coinsEarned}
                    <MurrCoinIcon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="text-right font-pixel-body text-[10.5px] text-[#cbb8eb] tabular-nums">
                  База {summary.baseCoins} × {summary.multiplier.toFixed(2)} = +{summary.coinsEarned} 🪙
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="arcade-retry-btn"
                  onClick={handleRetry}
                  className="ps1-btn-primary flex min-h-[42px] items-center justify-center gap-1 px-2 font-pixel-body text-[12px] font-bold text-white uppercase"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ещё раз
                </button>
                <button
                  type="button"
                  data-testid="arcade-back-hall-btn"
                  onClick={() => {
                    soundEngine.playUiBack(sfx);
                    onBackToMenu();
                  }}
                  className="ps1-btn flex min-h-[42px] items-center justify-center px-2 font-pixel-body text-[12px] font-bold text-[#f5eeff] uppercase"
                >
                  В зал
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Thumb Hint Bar (fully above safe-area bottom, zero dock overlap!) */}
      <div className="ps1-lcd flex shrink-0 items-center justify-between px-3 py-2 font-pixel-body text-[11px] text-[#d8b4fe]">
        <span>👆 Веди пальцем по экрану</span>
        <span className="text-[#fde047] tabular-nums">×{incomeMult.toFixed(2)} · x3 · LASER</span>
      </div>
    </div>
  );
};
