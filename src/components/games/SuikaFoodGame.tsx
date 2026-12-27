import React, {useEffect, useRef, useState} from 'react';
import {RotateCcw, Trophy} from 'lucide-react';
import {PS2_STATIC_ASSETS} from '../../config/assets';
import {applyIncomeMultiplier, getIncomeMultiplier} from '../../game/gameLogic';
import {
  clampBodyX,
  createSuikaBody,
  getBodyVisualScale,
  stepSuikaFixed,
  SUIKA_PHYSICS_CONSTANTS,
  type SuikaBody,
} from '../../game/suikaPhysics';
import {useGameStoreShallow} from '../../store/useGameStore';
import {getPreloadedImage, preloadPriorityImage} from '../../utils/assetPreloader';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';
import type {ArcadeLiveHud} from './NeonArkanoidGame';

interface SuikaFoodGameProps {
  onBackToMenu: () => void;
  onPlayAgain: () => boolean;
  onHudChange?: (hud: ArcadeLiveHud) => void;
}

export interface SuikaTierDef {
  tier: number;
  name: string;
  shortName: string;
  radius: number;
  src: string;
  color: string;
  glow: string;
  mergeScore: number;
  emoji: string;
}

export const SUIKA_TIERS: readonly SuikaTierDef[] = [
  {
    tier: 0,
    name: 'Чупа-чупс',
    shortName: 'Чупа',
    radius: 18,
    src: PS2_STATIC_ASSETS.foodChupachups,
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.45)',
    mergeScore: 10,
    emoji: '🍭',
  },
  {
    tier: 1,
    name: 'Мармеладки Haribo',
    shortName: 'Haribo',
    radius: 23,
    src: PS2_STATIC_ASSETS.foodHaribo,
    color: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.45)',
    mergeScore: 20,
    emoji: '🧸',
  },
  {
    tier: 2,
    name: 'Pocky',
    shortName: 'Pocky',
    radius: 28,
    src: PS2_STATIC_ASSETS.foodPocky,
    color: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.45)',
    mergeScore: 35,
    emoji: '🥢',
  },
  {
    tier: 3,
    name: "Чипсы Lay's",
    shortName: "Lay's",
    radius: 33,
    src: PS2_STATIC_ASSETS.foodChips,
    color: '#facc15',
    glow: 'rgba(250, 204, 21, 0.45)',
    mergeScore: 55,
    emoji: '🥔',
  },
  {
    tier: 4,
    name: 'Шоколадка Milka',
    shortName: 'Milka',
    radius: 38,
    src: PS2_STATIC_ASSETS.foodMilka,
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.5)',
    mergeScore: 80,
    emoji: '🍫',
  },
  {
    tier: 5,
    name: 'Картошка фри',
    shortName: 'Фри',
    radius: 44,
    src: PS2_STATIC_ASSETS.foodFries,
    color: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.5)',
    mergeScore: 115,
    emoji: '🍟',
  },
  {
    tier: 6,
    name: 'Сырные палочки',
    shortName: 'Сыр',
    radius: 50,
    src: PS2_STATIC_ASSETS.foodCheeseSticks,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.52)',
    mergeScore: 160,
    emoji: '🧀',
  },
  {
    tier: 7,
    name: 'Энергетик',
    shortName: 'Энерг.',
    radius: 56,
    src: PS2_STATIC_ASSETS.foodEnergy,
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.55)',
    mergeScore: 220,
    emoji: '⚡',
  },
  {
    tier: 8,
    name: 'Бургер',
    shortName: 'Бургер',
    radius: 63,
    src: PS2_STATIC_ASSETS.foodBurger,
    color: '#f97316',
    glow: 'rgba(249, 115, 22, 0.58)',
    mergeScore: 320,
    emoji: '🍔',
  },
  {
    tier: 9,
    name: 'Пельмешки со сметаной',
    shortName: 'Пельмени',
    radius: 72,
    src: PS2_STATIC_ASSETS.foodPelmeniSourcream,
    color: '#e879f9',
    glow: 'rgba(232, 121, 249, 0.72)',
    mergeScore: 500,
    emoji: '🥟',
  },
];

const SUIKA_TIER_RADII: readonly number[] = SUIKA_TIERS.map((t) => t.radius);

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

interface ScorePop {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface SuikaSummary {
  score: number;
  maxTier: number;
  pelmeniMerges: number;
  baseCoins: number;
  multiplier: number;
  coinsEarned: number;
  xpGain: number;
  isNewRecord: boolean;
}

const LOGICAL_W = 360;
const LOGICAL_H = 540;
const TANK_LEFT = 16;
const TANK_RIGHT = LOGICAL_W - 16;
const TANK_TOP = 72;
const TANK_BOTTOM = LOGICAL_H - 12;
const TANK_BOUNDS = {left: TANK_LEFT, right: TANK_RIGHT, bottom: TANK_BOTTOM} as const;
const OVERFLOW_Y = 114;
const HOLD_Y = 38;
const DROP_COOLDOWN_MS = 450;
const OVERFLOW_GRACE_AGE = 1.25;
const OVERFLOW_LIMIT_SEC = 2.5;

function pickNextDropTier(): number {
  const r = Math.random();
  if (r < 0.28) return 0;
  if (r < 0.52) return 1;
  if (r < 0.74) return 2;
  if (r < 0.9) return 3;
  return 4;
}

function clampDropX(x: number, radius: number): number {
  return clampBodyX(x, radius + 3, TANK_BOUNDS);
}

export const SuikaFoodGame: React.FC<SuikaFoodGameProps> = ({
  onBackToMenu,
  onPlayAgain,
  onHudChange,
}) => {
  const {sfx, friendshipLevel, finishSuikaGame, triggerHapticFeedback} = useGameStoreShallow(
    (s) => ({
      sfx: s.state.preferences.soundEnabled,
      friendshipLevel: s.state.progression.friendshipLevel,
      finishSuikaGame: s.finishSuikaGame,
      triggerHapticFeedback: s.triggerHapticFeedback,
    }),
  );
  const sfxRef = useRef<boolean>(sfx);
  sfxRef.current = sfx;
  const levelRef = useRef<number>(friendshipLevel);
  levelRef.current = friendshipLevel;
  const finishSuikaRef = useRef(finishSuikaGame);
  finishSuikaRef.current = finishSuikaGame;
  const onHudChangeRef = useRef(onHudChange);
  onHudChangeRef.current = onHudChange;
  const hapticRef = useRef(triggerHapticFeedback);
  hapticRef.current = triggerHapticFeedback;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const imagesRef = useRef<Array<HTMLImageElement | null>>([]);
  const finishCommittedRef = useRef<boolean>(false);

  const [currentTier, setCurrentTier] = useState<number>(() => pickNextDropTier());
  const [nextTier, setNextTier] = useState<number>(() => pickNextDropTier());
  const [hud, setHud] = useState({
    score: 0,
    maxTier: 0,
    pelmeniMerges: 0,
    overflowPct: 0,
  });
  const [summary, setSummary] = useState<SuikaSummary | null>(null);
  const [runKey, setRunKey] = useState<number>(1);

  const simRef = useRef({
    bodies: [] as SuikaBody[],
    sparks: [] as Spark[],
    pops: [] as ScorePop[],
    aimX: LOGICAL_W / 2,
    isDragging: false,
    currentTier: 0,
    nextTier: 1,
    lastDropAt: 0,
    score: 0,
    maxTier: 0,
    pelmeniMerges: 0,
    overflowTimer: 0,
    megaFlash: 0,
    nextId: 1,
    over: false,
  });

  // Reuse globally decoded HTMLImageElement cache for instant 0ms start
  useEffect(() => {
    let cancelled = false;
    const imgs: Array<HTMLImageElement | null> = SUIKA_TIERS.map((t, idx) => {
      const cached = getPreloadedImage(t.src);
      if (cached) return cached;
      void preloadPriorityImage(t.src).then((loaded) => {
        if (!cancelled && loaded) {
          imagesRef.current[idx] = loaded;
        }
      });
      const fallback = new Image();
      fallback.decoding = 'async';
      fallback.src = t.src;
      return fallback;
    });
    imagesRef.current = imgs;
    return () => {
      cancelled = true;
    };
  }, []);

  // Main fixed-timestep 60Hz (10 substeps) physics & crisp sprite renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(3, window.devicePixelRatio || 2);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    finishCommittedRef.current = false;
    const initCurr = pickNextDropTier();
    const initNext = pickNextDropTier();
    const s = simRef.current;
    s.bodies = [];
    s.sparks = [];
    s.pops = [];
    s.aimX = LOGICAL_W / 2;
    s.isDragging = false;
    s.currentTier = initCurr;
    s.nextTier = initNext;
    s.lastDropAt = 0;
    s.score = 0;
    s.maxTier = 0;
    s.pelmeniMerges = 0;
    s.overflowTimer = 0;
    s.megaFlash = 0;
    s.nextId = 1;
    s.over = false;

    setCurrentTier(initCurr);
    setNextTier(initNext);
    setSummary(null);
    setHud({score: 0, maxTier: 0, pelmeniMerges: 0, overflowPct: 0});
    onHudChangeRef.current?.({score: 0, coinsEarned: 0});

    let lastTime = performance.now();
    let accumulator = 0;
    let hudAccum = 0;

    const spawnSparks = (x: number, y: number, color: string, count = 12, speedScale = 1) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = (65 + Math.random() * 135) * speedScale;
        s.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 32,
          size: Math.random() < 0.5 ? 3 : 4,
          color,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
        });
      }
      if (s.sparks.length > 100) s.sparks.splice(0, s.sparks.length - 100);
    };

    const spawnPop = (x: number, y: number, text: string, color: string) => {
      s.pops.push({x, y, text, color, life: 1.0});
      if (s.pops.length > 16) s.pops.shift();
    };

    const endRun = () => {
      if (finishCommittedRef.current) return;
      finishCommittedRef.current = true;
      s.over = true;
      soundEngine.playHit(sfxRef.current);
      hapticRef.current('heavy');
      const res = finishSuikaRef.current(s.score, s.maxTier, s.pelmeniMerges);
      onHudChangeRef.current?.({score: s.score, coinsEarned: res.coinsEarned});
      setSummary({
        score: s.score,
        maxTier: s.maxTier,
        pelmeniMerges: s.pelmeniMerges,
        baseCoins: res.baseCoins,
        multiplier: res.multiplier,
        coinsEarned: res.coinsEarned,
        xpGain: res.xpGain,
        isNewRecord: res.isNewRecord,
      });
    };

    const allocateId = () => s.nextId++;

    const step = (now: number) => {
      const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!s.over) {
        if (s.megaFlash > 0) s.megaFlash = Math.max(0, s.megaFlash - frameDt * 2.2);

        // Fixed 1/60s physics accumulator (max 3 fixed steps per frame for smooth catch-up)
        accumulator = Math.min(accumulator + frameDt, SUIKA_PHYSICS_CONSTANTS.FIXED_DT * 3);

        while (accumulator >= SUIKA_PHYSICS_CONSTANTS.FIXED_DT) {
          accumulator -= SUIKA_PHYSICS_CONSTANTS.FIXED_DT;

          const result = stepSuikaFixed(
            s.bodies,
            TANK_BOUNDS,
            SUIKA_TIER_RADII,
            allocateId,
            SUIKA_PHYSICS_CONSTANTS.FIXED_DT,
          );
          s.bodies = result.bodies;

          for (const m of result.merges) {
            if (m.mega) {
              s.score += 500;
              s.pelmeniMerges += 1;
              s.maxTier = 9;
              s.megaFlash = 1;
              spawnSparks(m.x, m.y, '#fde047', 24, 1.4);
              spawnSparks(m.x, m.y, '#f0abfc', 18, 1.2);
              spawnPop(m.x, m.y - 12, 'МЕГА ПЕЛЬМЕНИ! +500', '#fde047');
              spawnPop(m.x, m.y + 10, '+15 🪙', '#86efac');
              soundEngine.playWinFanfare(sfxRef.current, 'legendary');
              hapticRef.current('heavy');
            } else {
              const def = SUIKA_TIERS[m.nextTier];
              s.score += def.mergeScore;
              if (def.tier > s.maxTier) s.maxTier = def.tier;
              spawnSparks(m.x, m.y, def.color, 10 + def.tier, 0.95 + def.tier * 0.04);
              spawnPop(m.x, m.y - def.radius * 0.35, `+${def.mergeScore}`, def.color);
              const toneFreq = 260 * Math.pow(2, def.tier * 0.145);
              soundEngine.playSynthTone(sfxRef.current, toneFreq, 0.13, 'triangle', 0.075);
              if (def.tier >= 8) {
                soundEngine.playWinFanfare(sfxRef.current, def.tier === 9 ? 'legendary' : 'epic');
                hapticRef.current('medium');
              } else {
                hapticRef.current('light');
              }
            }
          }
        }

        // Check overflow line (only settled items aged >= 1.25s)
        let isOverflowing = false;
        for (const b of s.bodies) {
          if (b.age >= OVERFLOW_GRACE_AGE && b.y - b.r < OVERFLOW_Y) {
            isOverflowing = true;
            break;
          }
        }

        if (isOverflowing) {
          s.overflowTimer += frameDt;
          if (s.overflowTimer >= OVERFLOW_LIMIT_SEC) {
            endRun();
          }
        } else {
          s.overflowTimer = Math.max(0, s.overflowTimer - frameDt * 2.2);
        }

        // Update particles & floating pops
        for (let i = s.sparks.length - 1; i >= 0; i--) {
          const sp = s.sparks[i];
          sp.x += sp.vx * frameDt;
          sp.y += sp.vy * frameDt;
          sp.vy += 320 * frameDt;
          sp.life -= frameDt;
          if (sp.life <= 0) s.sparks.splice(i, 1);
        }
        for (let i = s.pops.length - 1; i >= 0; i--) {
          const pop = s.pops[i];
          pop.y -= 30 * frameDt;
          pop.life -= frameDt;
          if (pop.life <= 0) s.pops.splice(i, 1);
        }

        hudAccum += frameDt;
        if (hudAccum >= 0.08) {
          hudAccum = 0;
          const tierBonus = s.maxTier >= 9 ? 18 : s.maxTier >= 8 ? 12 : s.maxTier >= 6 ? 6 : 0;
          const baseCoins = Math.min(
            s.pelmeniMerges > 0 ? 70 : 55,
            Math.max(0, Math.floor(s.score / 110) + tierBonus + s.pelmeniMerges * 15),
          );
          const scaledCoins =
            baseCoins > 0 ? applyIncomeMultiplier(baseCoins, levelRef.current) : 0;
          setHud({
            score: s.score,
            maxTier: s.maxTier,
            pelmeniMerges: s.pelmeniMerges,
            overflowPct: Math.min(100, Math.round((s.overflowTimer / OVERFLOW_LIMIT_SEC) * 100)),
          });
          onHudChangeRef.current?.({score: s.score, coinsEarned: scaledCoins});
        }
      }

      // === RENDER PS1 NEON AQUARIUM TANK ===
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      // Deep dark purple backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bg.addColorStop(0, '#0c051a');
      bg.addColorStop(1, '#1a0b36');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Tank glass interior (simple deterministic rect clip avoids GPU roundRect+shadowBlur artifacts)
      const tankW = TANK_RIGHT - TANK_LEFT;
      const tankH = TANK_BOTTOM - TANK_TOP;
      const tankGrad = ctx.createLinearGradient(0, TANK_TOP, 0, TANK_BOTTOM);
      tankGrad.addColorStop(0, 'rgba(34, 15, 68, 0.78)');
      tankGrad.addColorStop(1, 'rgba(18, 7, 38, 0.96)');
      ctx.fillStyle = tankGrad;
      ctx.fillRect(TANK_LEFT, TANK_TOP, tankW, tankH);

      // Subtle retro grid inside tank
      ctx.save();
      ctx.beginPath();
      ctx.rect(TANK_LEFT, TANK_TOP, tankW, tankH);
      ctx.clip();

      ctx.strokeStyle = 'rgba(168, 85, 247, 0.13)';
      ctx.lineWidth = 1;
      for (let gx = TANK_LEFT + 24; gx < TANK_RIGHT; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, TANK_TOP);
        ctx.lineTo(gx, TANK_BOTTOM);
        ctx.stroke();
      }
      for (let gy = TANK_TOP + 24; gy < TANK_BOTTOM; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(TANK_LEFT, gy);
        ctx.lineTo(TANK_RIGHT, gy);
        ctx.stroke();
      }

      // Mega flash tint on dual-pelmeni merge
      if (s.megaFlash > 0) {
        ctx.fillStyle = `rgba(240, 171, 252, ${s.megaFlash * 0.35})`;
        ctx.fillRect(TANK_LEFT, TANK_TOP, tankW, tankH);
      }

      // Dashed crimson neon overflow warning line
      const warnActive = s.overflowTimer > 0.05;
      const pulse = warnActive ? 0.65 + 0.35 * Math.sin(now * 0.022) : 0.42;
      ctx.save();
      ctx.strokeStyle = warnActive
        ? `rgba(251, 113, 133, ${pulse})`
        : 'rgba(251, 113, 133, 0.42)';
      ctx.lineWidth = warnActive ? 2.5 : 1.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(TANK_LEFT + 4, OVERFLOW_Y);
      ctx.lineTo(TANK_RIGHT - 4, OVERFLOW_Y);
      ctx.stroke();
      ctx.restore();

      if (warnActive && !s.over) {
        const leftSec = Math.max(0, OVERFLOW_LIMIT_SEC - s.overflowTimer).toFixed(1);
        ctx.fillStyle = 'rgba(136, 19, 55, 0.88)';
        ctx.fillRect(LOGICAL_W / 2 - 46, OVERFLOW_Y - 12, 92, 20);
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(LOGICAL_W / 2 - 46, OVERFLOW_Y - 12, 92, 20);
        ctx.fillStyle = '#ffe4e6';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`⚠ ${leftSec}с`, LOGICAL_W / 2, OVERFLOW_Y - 2);
      }

      // Vertical laser aim line from held food into tank
      const readyToDrop = !s.over && now - s.lastDropAt >= DROP_COOLDOWN_MS;
      const heldDef = SUIKA_TIERS[s.currentTier];
      const clampedAimX = clampDropX(s.aimX, heldDef.radius);

      if (!s.over) {
        ctx.save();
        ctx.strokeStyle = readyToDrop
          ? 'rgba(56, 189, 248, 0.48)'
          : 'rgba(192, 132, 252, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(clampedAimX, HOLD_Y + heldDef.radius);
        ctx.lineTo(clampedAimX, TANK_BOTTOM - 2);
        ctx.stroke();
        ctx.restore();
      }

      // Render tight, authentic 3D food sprite matching exact collision radius (no chunky colored circles)
      const drawFoodSprite = (
        x: number,
        y: number,
        r: number,
        tierIdx: number,
        angle: number,
        scale: number,
        alpha = 1,
      ) => {
        const def = SUIKA_TIERS[tierIdx];
        const drawR = r * scale;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);

        // Subtle soft contact shadow underneath so stacked foods feel grounded and touch cleanly
        ctx.fillStyle = 'rgba(6, 2, 14, 0.34)';
        ctx.beginPath();
        ctx.arc(0, drawR * 0.08, drawR * 0.96, 0, Math.PI * 2);
        ctx.fill();

        // Whisper-thin contour barely hinting the exact collision circle
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, drawR - 0.5, 0, Math.PI * 2);
        ctx.stroke();

        // Rotated 3D food sprite sized tightly to collision diameter (r * 1.98)
        ctx.rotate(angle);
        const img = imagesRef.current[tierIdx];
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const spriteBox = drawR * 1.98;
          const aspect = img.naturalWidth / img.naturalHeight;
          let dw = spriteBox;
          let dh = spriteBox;
          if (aspect > 1) dh = spriteBox / aspect;
          else dw = spriteBox * aspect;
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        } else {
          ctx.font = `${Math.round(drawR * 1.32)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(def.emoji, 0, 1);
        }

        ctx.restore();
      };

      // Draw all fallen food bodies inside tank
      for (const b of s.bodies) {
        drawFoodSprite(b.x, b.y, b.r, b.tier, b.angle, getBodyVisualScale(b), 1);
      }

      // Sparks inside tank
      for (const sp of s.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      // Floating score pops
      for (const pop of s.pops) {
        ctx.globalAlpha = Math.min(1, pop.life * 1.4);
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090410';
        ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore(); // end tank clip

      // Glowing neon-purple PS1 aquarium glass rim (open top, layered crisp stroke without shadowBlur)
      const strokeTankRim = () => {
        ctx.beginPath();
        ctx.moveTo(TANK_LEFT, TANK_TOP + 2);
        ctx.lineTo(TANK_LEFT, TANK_BOTTOM - 10);
        ctx.quadraticCurveTo(TANK_LEFT, TANK_BOTTOM, TANK_LEFT + 10, TANK_BOTTOM);
        ctx.lineTo(TANK_RIGHT - 10, TANK_BOTTOM);
        ctx.quadraticCurveTo(TANK_RIGHT, TANK_BOTTOM, TANK_RIGHT, TANK_BOTTOM - 10);
        ctx.lineTo(TANK_RIGHT, TANK_TOP + 2);
        ctx.stroke();
      };
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
      ctx.lineWidth = 7;
      strokeTankRim();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.5;
      strokeTankRim();
      ctx.restore();

      // Draw currently held food item above tank
      if (!s.over) {
        const heldAlpha = readyToDrop ? 1 : 0.42;
        const heldScale = readyToDrop ? 1 : 0.85;
        drawFoodSprite(clampedAimX, HOLD_Y, heldDef.radius, s.currentTier, 0, heldScale, heldAlpha);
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
        accumulator = 0;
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

  const updateAimFromClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((clientX - rect.left) / rect.width) * LOGICAL_W;
    const heldDef = SUIKA_TIERS[simRef.current.currentTier];
    simRef.current.aimX = clampDropX(x, heldDef.radius);
  };

  const dropCurrentFood = () => {
    const s = simRef.current;
    if (s.over) return;
    const now = performance.now();
    if (now - s.lastDropAt < DROP_COOLDOWN_MS) return;

    const def = SUIKA_TIERS[s.currentTier];
    const dropX = clampDropX(s.aimX, def.radius);
    s.lastDropAt = now;
    s.bodies.push(
      createSuikaBody({
        id: s.nextId++,
        tier: def.tier,
        x: dropX,
        y: HOLD_Y + 6,
        radius: def.radius,
        vx: (Math.random() - 0.5) * 4,
        vy: 35,
        angle: 0,
        angularVelocity: (Math.random() - 0.5) * 0.35,
        age: 0,
      }),
    );

    if (def.tier > s.maxTier) s.maxTier = def.tier;
    soundEngine.playUiTick(sfx);

    const upcoming = pickNextDropTier();
    s.currentTier = s.nextTier;
    s.nextTier = upcoming;
    setCurrentTier(s.currentTier);
    setNextTier(upcoming);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (simRef.current.over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    simRef.current.isDragging = true;
    updateAimFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.isDragging && e.pointerType !== 'mouse') return;
    updateAimFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.isDragging) return;
    simRef.current.isDragging = false;
    updateAimFromClientX(e.clientX);
    dropCurrentFood();
  };

  const handleRetry = () => {
    soundEngine.playUiConfirm(sfx);
    if (onPlayAgain()) {
      setRunKey((k) => k + 1);
    }
  };

  const nextDef = SUIKA_TIERS[nextTier];
  const currentDef = SUIKA_TIERS[currentTier];
  const bestDishDef = SUIKA_TIERS[Math.max(0, Math.min(9, summary?.maxTier ?? hud.maxTier))];
  const incomeMult = getIncomeMultiplier(friendshipLevel);

  return (
    <div data-testid="game-suika-food" className="flex min-h-0 flex-1 flex-col gap-1.5">
      {/* Top Preview Bar: NEXT dish + compact 10-step evolution chain */}
      <div className="ps1-lcd flex shrink-0 flex-col gap-1.5 px-2.5 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="font-pixel text-[7.5px] text-[#cbb8eb]">СЕЙЧАС:</span>
            <img
              src={currentDef.src}
              alt={currentDef.name}
              className="h-5 w-5 shrink-0 object-contain [image-rendering:pixelated]"
            />
            <span className="truncate font-pixel-body text-[11px] font-bold text-white">
              {currentDef.shortName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 rounded border border-[#c084fc]/45 bg-[#1e0b3a] px-2 py-0.5">
            <span className="font-pixel text-[7px] text-[#f0abfc]">СЛЕД:</span>
            <img
              src={nextDef.src}
              alt={nextDef.name}
              className="h-5 w-5 shrink-0 object-contain [image-rendering:pixelated]"
            />
            <span className="font-pixel-body text-[10.5px] font-bold text-[#fde047]">
              {nextDef.shortName}
            </span>
          </div>
        </div>

        {/* 10-tier evolution mini strip */}
        <div
          aria-label="Цепочка эволюции блюд"
          className="flex items-center justify-between gap-0.5 border-t border-white/10 pt-1"
        >
          {SUIKA_TIERS.map((tier) => {
            const reached = tier.tier <= hud.maxTier;
            return (
              <div
                key={tier.tier}
                title={`${tier.tier + 1}. ${tier.name}`}
                className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                  reached
                    ? 'border-[#f0abfc]/80 bg-[#2d1254] opacity-100'
                    : 'border-white/15 bg-[#120722] opacity-55'
                }`}
              >
                <img
                  src={tier.src}
                  alt={tier.name}
                  className="h-4 w-4 object-contain [image-rendering:pixelated]"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Physics Aquarium Canvas (locked 360:540 aspect so circles are 1:1 undistorted) */}
      <div className="ps1-slot relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#0c051a] p-1">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{touchAction: 'none', aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}`}}
          className="max-h-full max-w-full cursor-pointer select-none"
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
                <h3 className="font-pixel text-[10px] text-white uppercase">СТАКАН ПОЛОН!</h3>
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
                <div className="flex items-center justify-between gap-2 text-[#e9ddff]">
                  <span>Макс. блюдо:</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#f0abfc]">
                    <img
                      src={bestDishDef.src}
                      alt={bestDishDef.name}
                      className="h-5 w-5 object-contain [image-rendering:pixelated]"
                    />
                    {bestDishDef.shortName}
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

      {/* Bottom Thumb Hint Bar */}
      <div className="ps1-lcd flex shrink-0 items-center justify-between px-3 py-1.5 font-pixel-body text-[11px] text-[#d8b4fe]">
        <span>👆 Веди и отпусти для сброса</span>
        <span className="text-[#fde047] tabular-nums">×{incomeMult.toFixed(2)} · 🥟</span>
      </div>
    </div>
  );
};
