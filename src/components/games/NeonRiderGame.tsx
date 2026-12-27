import React, {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw, Shield, Trophy} from 'lucide-react';
import {applyIncomeMultiplier, getIncomeMultiplier} from '../../game/gameLogic';
import {useGameStoreShallow} from '../../store/useGameStore';
import {soundEngine} from '../../utils/soundEngine';
import {MurrCoinIcon} from '../MurrCoinIcon';
import {Ps1Screws} from '../ui/Ps1Hardware';
import type {ArcadeLiveHud} from './NeonArkanoidGame';

interface NeonRiderGameProps {
  onBackToMenu: () => void;
  onPlayAgain: () => boolean;
  onHudChange?: (hud: ArcadeLiveHud) => void;
}

type EntityKind = 'coin' | 'pelmeni' | 'shield' | 'barrier' | 'cone' | 'glitch';

interface RoadEntity {
  id: number;
  lane: 0 | 1 | 2;
  z: number; // 0 (horizon) -> 1 (player plane) -> 1.24 (past)
  kind: EntityKind;
  hit?: boolean;
}

interface FloatingPop {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  life: number;
}

interface RunSummary {
  score: number;
  distanceM: number;
  coinsCollected: number;
  baseCoins: number;
  multiplier: number;
  coinsEarned: number;
  xpGain: number;
  isNewRecord: boolean;
}

interface BuildingDef {
  x: number;
  w: number;
  h: number;
  shade: string;
  sideShade: string;
  winColor: string;
  seed: number;
}

// Native authentic PS1 low-res framebuffer
const FB_W = 240;
const FB_H = 360;
const HORIZON_Y = 104;
const BOTTOM_Y = 342;
const ROAD_TOP_HALF = 17;
const ROAD_BOT_HALF = 114;
const FOG_RGB: readonly [number, number, number] = [27, 12, 48]; // #1b0c30 PS1 horizon mist
const LANE_OFFSETS = [-1, 0, 1] as const;

const SKYLINE_BUILDINGS: readonly BuildingDef[] = [
  {x: -26, w: 28, h: 42, shade: '#140829', sideShade: '#1d0d3b', winColor: '#38bdf8', seed: 3},
  {x: 0, w: 22, h: 56, shade: '#180a33', sideShade: '#25114d', winColor: '#f0abfc', seed: 7},
  {x: 20, w: 30, h: 36, shade: '#130726', sideShade: '#1c0c38', winColor: '#fde047', seed: 11},
  {x: 48, w: 20, h: 64, shade: '#1a0c38', sideShade: '#281354', winColor: '#38bdf8', seed: 17},
  {x: 66, w: 26, h: 32, shade: '#120724', sideShade: '#1b0b36', winColor: '#fb7185', seed: 23},
  {x: 150, w: 24, h: 38, shade: '#140829', sideShade: '#1f0e40', winColor: '#fde047', seed: 29},
  {x: 172, w: 22, h: 62, shade: '#1b0c3a', sideShade: '#2b1559', winColor: '#38bdf8', seed: 31},
  {x: 192, w: 28, h: 46, shade: '#14082b', sideShade: '#200f42', winColor: '#f0abfc', seed: 37},
  {x: 218, w: 26, h: 54, shade: '#180a34', sideShade: '#24114c', winColor: '#fde047', seed: 41},
  {x: 242, w: 28, h: 40, shade: '#130726', sideShade: '#1e0d3d', winColor: '#38bdf8', seed: 43},
];

function mixRgb(
  rgb: readonly [number, number, number],
  fogAmount: number,
): string {
  const f = Math.max(0, Math.min(1, fogAmount));
  const r = Math.round(rgb[0] + (FOG_RGB[0] - rgb[0]) * f);
  const g = Math.round(rgb[1] + (FOG_RGB[1] - rgb[1]) * f);
  const b = Math.round(rgb[2] + (FOG_RGB[2] - rgb[2]) * f);
  return `rgb(${r},${g},${b})`;
}

function fogFactor(z: number): number {
  const clamped = Math.max(0, Math.min(1, z));
  return Math.max(0, Math.min(0.95, 1 - Math.pow(clamped, 0.72)));
}

/**
 * Generates an offscreen 240x108 PS1 night sky texture with 2x2 ordered Bayer dithering
 * and striped retro pixel moon so sky rendering is ultra-crisp and zero-overhead per frame.
 */
function buildDitheredSkyCanvas(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = FB_W;
  off.height = HORIZON_Y + 4;
  const octx = off.getContext('2d');
  if (!octx) return off;

  const palette: ReadonlyArray<readonly [number, number, number]> = [
    [9, 4, 22],     // #090416 deep zenith
    [19, 8, 43],    // #13082b dark indigo
    [33, 13, 66],   // #210d42 royal purple
    [53, 17, 94],   // #35115e violet
    [79, 22, 110],  // #4f166e plum magenta
    [104, 28, 118], // #681c76 horizon glow
  ];
  const bayer2x2 = [
    [0, 2],
    [3, 1],
  ];

  const img = octx.createImageData(off.width, off.height);
  const data = img.data;
  const steps = palette.length - 1;

  for (let y = 0; y < off.height; y++) {
    const t = (y / Math.max(1, off.height - 1)) * steps;
    const baseIdx = Math.min(steps - 1, Math.floor(t));
    const frac = t - baseIdx;
    const c0 = palette[baseIdx];
    const c1 = palette[baseIdx + 1];

    for (let x = 0; x < off.width; x++) {
      const threshold = (bayer2x2[y & 1][x & 1] + 0.5) / 4;
      const chosen = frac > threshold ? c1 : c0;
      const p = (y * off.width + x) * 4;
      data[p] = chosen[0];
      data[p + 1] = chosen[1];
      data[p + 2] = chosen[2];
      data[p + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);

  // Retro pixel striped moon/sun centered on horizon
  const sunCx = Math.round(FB_W * 0.5);
  const sunCy = HORIZON_Y - 22;
  const sunR = 26;
  const sunBands = ['#fef08a', '#fde047', '#fb923c', '#fb7185', '#e879f9', '#c026d3'];
  for (let dy = -sunR; dy <= sunR; dy++) {
    const py = sunCy + dy;
    if (py >= HORIZON_Y + 2) continue;
    // Retro scanline cutouts in lower half of sun
    if (dy > 4 && (dy === 6 || dy === 7 || dy === 11 || dy === 12 || dy === 17 || dy === 18 || dy === 19)) {
      continue;
    }
    const halfSpan = Math.floor(Math.sqrt(Math.max(0, sunR * sunR - dy * dy)));
    const bandIdx = Math.min(
      sunBands.length - 1,
      Math.max(0, Math.floor(((dy + sunR) / (sunR * 2)) * sunBands.length)),
    );
    octx.fillStyle = sunBands[bandIdx];
    octx.fillRect(sunCx - halfSpan, py, halfSpan * 2, 1);
  }

  return off;
}

export const NeonRiderGame: React.FC<NeonRiderGameProps> = ({
  onBackToMenu,
  onPlayAgain,
  onHudChange,
}) => {
  const {sfx, friendshipLevel, finishNeonRiderGame, triggerHapticFeedback} = useGameStoreShallow(
    (s) => ({
      sfx: s.state.preferences.soundEnabled,
      friendshipLevel: s.state.progression.friendshipLevel,
      finishNeonRiderGame: s.finishNeonRiderGame,
      triggerHapticFeedback: s.triggerHapticFeedback,
    }),
  );
  const sfxRef = useRef<boolean>(sfx);
  sfxRef.current = sfx;
  const levelRef = useRef<number>(friendshipLevel);
  levelRef.current = friendshipLevel;
  const finishRiderRef = useRef(finishNeonRiderGame);
  finishRiderRef.current = finishNeonRiderGame;
  const onHudChangeRef = useRef(onHudChange);
  onHudChangeRef.current = onHudChange;
  const hapticRef = useRef(triggerHapticFeedback);
  hapticRef.current = triggerHapticFeedback;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skyCacheRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const finishCommittedRef = useRef<boolean>(false);

  const [hud, setHud] = useState({
    score: 0,
    speedKmh: 120,
    distanceM: 0,
    hearts: 3,
    hasShield: false,
    multiplier: 1,
    coinsCollected: 0,
  });
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [runKey, setRunKey] = useState<number>(1);

  const gameRef = useRef({
    lane: 1 as 0 | 1 | 2,
    visualLane: 1,
    jumpY: 0,
    jumpVel: 0,
    hearts: 3,
    hasShield: false,
    invulnTimer: 0,
    turboTimer: 0,
    score: 0,
    distanceM: 0,
    coinsCollected: 0,
    speed: 0.42, // z units per second
    roadScroll: 0,
    spawnTimer: 0.55,
    nextId: 1,
    entities: [] as RoadEntity[],
    pops: [] as FloatingPop[],
    hitFlash: 0,
    over: false,
    swipeStartX: 0,
    swipeStartY: 0,
    swipeActive: false,
  });

  const moveLane = useCallback(
    (dir: -1 | 1) => {
      const g = gameRef.current;
      if (g.over) return;
      const next = Math.max(0, Math.min(2, g.lane + dir)) as 0 | 1 | 2;
      if (next !== g.lane) {
        g.lane = next;
        soundEngine.playUiTick(sfx);
      }
    },
    [sfx],
  );

  const triggerJump = useCallback(() => {
    const g = gameRef.current;
    if (g.over) return;
    if (g.jumpY <= 0.01) {
      g.jumpVel = 2.65;
      soundEngine.playJump(sfx);
      triggerHapticFeedback('light');
    }
  }, [sfx, triggerHapticFeedback]);

  const resetRunState = useCallback(() => {
    finishCommittedRef.current = false;
    setSummary(null);
    gameRef.current = {
      lane: 1,
      visualLane: 1,
      jumpY: 0,
      jumpVel: 0,
      hearts: 3,
      hasShield: false,
      invulnTimer: 0,
      turboTimer: 0,
      score: 0,
      distanceM: 0,
      coinsCollected: 0,
      speed: 0.42,
      roadScroll: 0,
      spawnTimer: 0.52,
      nextId: 1,
      entities: [],
      pops: [],
      hitFlash: 0,
      over: false,
      swipeStartX: 0,
      swipeStartY: 0,
      swipeActive: false,
    };
    setHud({
      score: 0,
      speedKmh: 120,
      distanceM: 0,
      hearts: 3,
      hasShield: false,
      multiplier: 1,
      coinsCollected: 0,
    });
    onHudChangeRef.current?.({score: 0, coinsEarned: 0});
  }, []);

  useEffect(() => {
    resetRunState();
  }, [runKey, resetRunState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveLane(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveLane(1);
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveLane, triggerJump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = FB_W;
    canvas.height = FB_H;
    ctx.imageSmoothingEnabled = false;

    if (!skyCacheRef.current) {
      skyCacheRef.current = buildDitheredSkyCanvas();
    }

    let lastTime = performance.now();
    let hudTick = 0;

    const project = (lanePos: number, z: number, camShiftX: number) => {
      const clampedZ = Math.max(0.01, z);
      const persp = Math.pow(clampedZ, 1.58);
      const y = HORIZON_Y + (BOTTOM_Y - HORIZON_Y) * persp;
      const roadHalf = ROAD_TOP_HALF + (ROAD_BOT_HALF - ROAD_TOP_HALF) * persp;
      const centerX = FB_W * 0.5 - camShiftX * (1 - persp * 0.72);
      const x = centerX + lanePos * roadHalf * 0.62;
      const scale = 0.18 + 1.02 * persp;
      return {x, y, scale, roadHalf, centerX};
    };

    const spawnWave = () => {
      const g = gameRef.current;
      const lanes: Array<0 | 1 | 2> = [0, 1, 2];
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }

      const obstacleCount = g.speed > 0.64 && Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < obstacleCount; i++) {
        const r = Math.random();
        const kind: EntityKind = r < 0.42 ? 'barrier' : r < 0.74 ? 'cone' : 'glitch';
        g.entities.push({
          id: g.nextId++,
          lane: lanes[i],
          z: 0.02,
          kind,
        });
      }

      const freeLane = lanes[obstacleCount] ?? lanes[2];
      const bonusRoll = Math.random();
      if (bonusRoll < 0.65) {
        g.entities.push({id: g.nextId++, lane: freeLane, z: 0.02, kind: 'coin'});
      } else if (bonusRoll < 0.8) {
        g.entities.push({id: g.nextId++, lane: freeLane, z: 0.02, kind: 'pelmeni'});
      } else if (bonusRoll < 0.89 && !g.hasShield) {
        g.entities.push({id: g.nextId++, lane: freeLane, z: 0.02, kind: 'shield'});
      }
    };

    const pushPop = (text: string, color: string, x: number, y: number) => {
      const g = gameRef.current;
      g.pops.push({id: g.nextId++, text, color, x, y, life: 0.75});
      if (g.pops.length > 8) g.pops.shift();
    };

    const drawQuad = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      x3: number,
      y3: number,
      x4: number,
      y4: number,
      fill: string,
    ) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(Math.round(x1), Math.round(y1));
      ctx.lineTo(Math.round(x2), Math.round(y2));
      ctx.lineTo(Math.round(x3), Math.round(y3));
      ctx.lineTo(Math.round(x4), Math.round(y4));
      ctx.closePath();
      ctx.fill();
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const g = gameRef.current;
      const effSpeed = g.turboTimer > 0 ? g.speed * 1.28 : g.speed;
      const mult = g.turboTimer > 0 ? 3 : g.speed > 0.68 ? 2 : 1;

      if (!g.over) {
        g.speed = Math.min(0.95, g.speed + dt * 0.011);
        const curEffSpeed = g.turboTimer > 0 ? g.speed * 1.28 : g.speed;
        const curMult = g.turboTimer > 0 ? 3 : g.speed > 0.68 ? 2 : 1;

        g.roadScroll = (g.roadScroll + curEffSpeed * dt * 6.5) % 2;
        g.score += dt * 48 * curMult;
        g.distanceM += curEffSpeed * dt * 88;
        if (g.invulnTimer > 0) g.invulnTimer = Math.max(0, g.invulnTimer - dt);
        if (g.turboTimer > 0) g.turboTimer = Math.max(0, g.turboTimer - dt);
        if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt * 2.8);

        g.visualLane += (g.lane - g.visualLane) * Math.min(1, dt * 16);

        if (g.jumpY > 0 || g.jumpVel > 0) {
          g.jumpY += g.jumpVel * dt;
          g.jumpVel -= 7.4 * dt;
          if (g.jumpY <= 0) {
            g.jumpY = 0;
            g.jumpVel = 0;
          }
        }

        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0) {
          spawnWave();
          g.spawnTimer = Math.max(0.46, 0.96 - (g.speed - 0.42) * 0.78);
        }

        const camShiftX = (g.visualLane - 1) * 14;
        const playerProj = project(LANE_OFFSETS[g.lane], 0.94, camShiftX);

        for (const ent of g.entities) {
          ent.z += curEffSpeed * dt;
          if (!ent.hit && ent.z >= 0.87 && ent.z <= 1.01 && ent.lane === g.lane) {
            const isAirborne = g.jumpY > 0.24;
            if (ent.kind === 'coin') {
              ent.hit = true;
              g.coinsCollected += 1;
              g.score += 45 * curMult;
              soundEngine.playCoin(sfxRef.current);
              pushPop('+45', '#fde047', playerProj.x, playerProj.y - 34);
            } else if (ent.kind === 'pelmeni') {
              ent.hit = true;
              g.turboTimer = 4.0;
              g.score += 130 * curMult;
              soundEngine.playHyper(sfxRef.current);
              hapticRef.current('medium');
              pushPop('ТУРБО x3!', '#fde047', playerProj.x, playerProj.y - 42);
            } else if (ent.kind === 'shield') {
              ent.hit = true;
              g.hasShield = true;
              g.score += 80;
              soundEngine.playUiConfirm(sfxRef.current);
              pushPop('ЩИТ!', '#38bdf8', playerProj.x, playerProj.y - 40);
            } else {
              const canJumpOver = ent.kind === 'barrier' || ent.kind === 'cone';
              if (canJumpOver && isAirborne) {
                ent.hit = true;
                g.score += 35 * curMult;
                pushPop('ПРЫЖОК +35', '#86efac', playerProj.x, playerProj.y - 46);
              } else if (g.invulnTimer <= 0) {
                ent.hit = true;
                if (g.hasShield) {
                  g.hasShield = false;
                  g.invulnTimer = 1.0;
                  g.hitFlash = 0.45;
                  soundEngine.playClawGrab(sfxRef.current, false);
                  hapticRef.current('medium');
                  pushPop('ЩИТ СПАС!', '#38bdf8', playerProj.x, playerProj.y - 38);
                } else {
                  g.hearts -= 1;
                  g.invulnTimer = 1.25;
                  g.hitFlash = 1;
                  soundEngine.playHit(sfxRef.current);
                  hapticRef.current('heavy');
                  pushPop('-1 ♥', '#fb7185', playerProj.x, playerProj.y - 38);
                  if (g.hearts <= 0) {
                    g.over = true;
                    if (!finishCommittedRef.current) {
                      finishCommittedRef.current = true;
                      const finalScore = Math.floor(g.score);
                      const res = finishRiderRef.current(finalScore, g.coinsCollected);
                      onHudChangeRef.current?.({score: finalScore, coinsEarned: res.coinsEarned});
                      setSummary({
                        score: finalScore,
                        distanceM: Math.floor(g.distanceM),
                        coinsCollected: g.coinsCollected,
                        baseCoins: res.baseCoins,
                        multiplier: res.multiplier,
                        coinsEarned: res.coinsEarned,
                        xpGain: res.xpGain,
                        isNewRecord: res.isNewRecord,
                      });
                    }
                  }
                }
              }
            }
          }
        }

        g.entities = g.entities.filter((e) => e.z < 1.22 && !e.hit);
        for (const p of g.pops) {
          p.y -= dt * 30;
          p.life -= dt;
        }
        g.pops = g.pops.filter((p) => p.life > 0);

        hudTick += dt;
        if (hudTick > 0.08 || g.over) {
          hudTick = 0;
          const liveScore = Math.floor(g.score);
          const baseLiveCoins = Math.min(
            55,
            Math.max(0, Math.floor(liveScore / 95) + Math.floor(g.coinsCollected * 0.7)),
          );
          const scaledLiveCoins =
            baseLiveCoins > 0 ? applyIncomeMultiplier(baseLiveCoins, levelRef.current) : 0;
          setHud({
            score: liveScore,
            speedKmh: Math.round(90 + curEffSpeed * 185),
            distanceM: Math.floor(g.distanceM),
            hearts: Math.max(0, g.hearts),
            hasShield: g.hasShield,
            multiplier: curMult,
            coinsCollected: g.coinsCollected,
          });
          onHudChangeRef.current?.({score: liveScore, coinsEarned: scaledLiveCoins});
        }
      }

      // === AUTHENTIC PS1 240x360 RENDERER ===
      ctx.imageSmoothingEnabled = false;
      const camShiftX = (g.visualLane - 1) * 14;
      const parallaxX = Math.round(-(g.visualLane - 1) * 9);

      // 1. Pre-dithered stepped night sky + striped pixel moon
      if (skyCacheRef.current) {
        ctx.drawImage(skyCacheRef.current, 0, 0);
      }

      // Twinkling crisp 1px pixel stars
      for (let s = 0; s < 18; s++) {
        const sx = Math.round((((s * 53 + 17) % FB_W) + parallaxX * 0.35 + FB_W) % FB_W);
        const sy = (s * 19 + 7) % (HORIZON_Y - 38);
        const twinkle = Math.floor(now / 320 + s) % 3 !== 0;
        ctx.fillStyle = twinkle ? '#f5d0fe' : '#a855f7';
        ctx.fillRect(sx, sy, 1, 1);
      }

      // 2. Low-poly city skyscraper silhouettes with horizontal parallax & glowing pixel windows
      for (const b of SKYLINE_BUILDINGS) {
        const bx = Math.round(b.x + parallaxX);
        const by = HORIZON_Y - b.h;
        // Main front face
        ctx.fillStyle = b.shade;
        ctx.fillRect(bx, by, b.w, b.h + 2);
        // 2-tone side facet for PS1 low-poly depth
        ctx.fillStyle = b.sideShade;
        ctx.fillRect(bx + b.w - 4, by + 2, 4, b.h);
        // Roof antenna on taller towers
        if (b.h >= 54) {
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(bx + Math.floor(b.w * 0.5), by - 7, 1, 7);
          if (Math.floor(now / 450 + b.seed) % 2 === 0) {
            ctx.fillStyle = '#fb7185';
            ctx.fillRect(bx + Math.floor(b.w * 0.5), by - 8, 2, 2);
          }
        }
        // Glowing pixel windows
        ctx.fillStyle = b.winColor;
        for (let wy = by + 5; wy < HORIZON_Y - 5; wy += 6) {
          for (let wx = bx + 3; wx < bx + b.w - 6; wx += 5) {
            if (((wx * 7 + wy * 13 + b.seed) % 5) < 2) {
              ctx.fillRect(wx, wy, 2, 3);
            }
          }
        }
      }

      // Horizon atmospheric fog band
      ctx.fillStyle = '#1b0c30';
      ctx.fillRect(0, HORIZON_Y - 2, FB_W, 5);

      // 3. Ground void + 3D perspective segmented asphalt, raised curbs & dashed lanes with PS1 depth fog
      const NUM_SEGS = 18;
      const scrollPhase = g.roadScroll; // 0..2

      for (let i = 0; i < NUM_SEGS; i++) {
        const z0 = i / NUM_SEGS;
        const z1 = (i + 1) / NUM_SEGS;
        const p0 = project(0, z0, camShiftX);
        const p1 = project(0, z1, camShiftX);

        const segIndex = Math.floor(i - scrollPhase * 3 + 100);
        const alt = (segIndex & 1) === 0;
        const fog = fogFactor((z0 + z1) * 0.5);

        // Ground side shoulders with subtle PS1 grid tone
        const groundRgb: readonly [number, number, number] = alt ? [18, 7, 36] : [24, 10, 48];
        ctx.fillStyle = mixRgb(groundRgb, fog);
        ctx.fillRect(0, Math.round(p0.y), FB_W, Math.max(1, Math.round(p1.y - p0.y) + 1));

        // Segmented asphalt: alternating dark graphite (#1d152e) and plum (#2a1942)
        const roadRgb: readonly [number, number, number] = alt ? [29, 21, 46] : [42, 25, 66];
        drawQuad(
          p0.centerX - p0.roadHalf,
          p0.y,
          p0.centerX + p0.roadHalf,
          p0.y,
          p1.centerX + p1.roadHalf,
          p1.y + 1,
          p1.centerX - p1.roadHalf,
          p1.y + 1,
          mixRgb(roadRgb, fog),
        );

        // Raised alternating red-violet & cyan curbs on both sides
        const curbW0 = Math.max(2, p0.roadHalf * 0.13);
        const curbW1 = Math.max(2, p1.roadHalf * 0.13);
        const curbRgb: readonly [number, number, number] =
          g.turboTimer > 0
            ? alt
              ? [56, 189, 248]
              : [240, 171, 252]
            : alt
              ? [217, 70, 239]
              : [34, 211, 238];
        const curbColor = mixRgb(curbRgb, fog * 0.85);
        // Left curb
        drawQuad(
          p0.centerX - p0.roadHalf - curbW0,
          p0.y,
          p0.centerX - p0.roadHalf,
          p0.y,
          p1.centerX - p1.roadHalf,
          p1.y + 1,
          p1.centerX - p1.roadHalf - curbW1,
          p1.y + 1,
          curbColor,
        );
        // Right curb
        drawQuad(
          p0.centerX + p0.roadHalf,
          p0.y,
          p0.centerX + p0.roadHalf + curbW0,
          p0.y,
          p1.centerX + p1.roadHalf + curbW1,
          p1.y + 1,
          p1.centerX + p1.roadHalf,
          p1.y + 1,
          curbColor,
        );

        // Dashed 3-lane dividers (on alternating segments)
        if (alt) {
          const dashRgb: readonly [number, number, number] =
            g.turboTimer > 0 ? [125, 211, 252] : [216, 180, 254];
          const dashColor = mixRgb(dashRgb, fog * 0.9);
          for (const laneEdge of [-0.33, 0.33]) {
            const xTop = p0.centerX + laneEdge * p0.roadHalf;
            const xBot = p1.centerX + laneEdge * p1.roadHalf;
            const wTop = Math.max(1, p0.scale * 1.4);
            const wBot = Math.max(1, p1.scale * 2.2);
            drawQuad(
              xTop - wTop * 0.5,
              p0.y,
              xTop + wTop * 0.5,
              p0.y,
              xBot + wBot * 0.5,
              p1.y + 1,
              xBot - wBot * 0.5,
              p1.y + 1,
              dashColor,
            );
          }
        }

        // Roadside PS1 neon pylons every 3rd segment
        if ((segIndex % 3 + 3) % 3 === 0 && z1 > 0.14) {
          const postH = Math.round(24 * p1.scale);
          const postW = Math.max(2, Math.round(3 * p1.scale));
          const leftPostX = Math.round(p1.centerX - p1.roadHalf - curbW1 - postW - 2 * p1.scale);
          const rightPostX = Math.round(p1.centerX + p1.roadHalf + curbW1 + 2 * p1.scale);
          const postY = Math.round(p1.y - postH);
          const bodyCol = mixRgb([58, 34, 96], fog);
          const lampCol = mixRgb(g.turboTimer > 0 ? [56, 189, 248] : [244, 114, 182], fog * 0.65);

          ctx.fillStyle = bodyCol;
          ctx.fillRect(leftPostX, postY, postW, postH);
          ctx.fillRect(rightPostX, postY, postW, postH);
          ctx.fillStyle = lampCol;
          ctx.fillRect(leftPostX, postY, postW + 2, Math.max(2, Math.round(3 * p1.scale)));
          ctx.fillRect(rightPostX - 2, postY, postW + 2, Math.max(2, Math.round(3 * p1.scale)));
        }
      }

      // Fill bottom margin below BOTTOM_Y cleanly
      ctx.fillStyle = '#140b24';
      ctx.fillRect(0, BOTTOM_Y, FB_W, FB_H - BOTTOM_Y);

      // 4. Entities sorted far -> near with 2-tone low-poly PS1 facets & depth fog
      const sorted = [...g.entities].sort((a, b) => a.z - b.z);
      for (const ent of sorted) {
        const p = project(LANE_OFFSETS[ent.lane], ent.z, camShiftX);
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        const sz = Math.max(3, 18 * p.scale);
        const fog = fogFactor(ent.z) * 0.85;

        // Flat polygonal ground shadow
        ctx.fillStyle = 'rgba(8, 3, 16, 0.55)';
        ctx.fillRect(
          Math.round(px - sz * 0.58),
          Math.round(py - Math.max(1, sz * 0.12)),
          Math.round(sz * 1.16),
          Math.max(2, Math.round(sz * 0.22)),
        );

        if (ent.kind === 'coin') {
          // Spinning 3D pixel coin
          const spin = Math.cos(now * 0.0085 + ent.id * 1.7);
          const halfW = Math.max(2, Math.round(Math.abs(spin) * sz * 0.42));
          const radY = Math.max(3, Math.round(sz * 0.44));
          const cy = Math.round(py - sz * 0.62 - Math.sin(now * 0.007 + ent.id) * 2 * p.scale);
          // Rim thickness
          ctx.fillStyle = mixRgb([180, 83, 9], fog);
          ctx.fillRect(px - halfW - 1, cy - radY, halfW * 2 + 2, radY * 2);
          // Bright gold face
          ctx.fillStyle = mixRgb([250, 204, 21], fog);
          ctx.fillRect(px - halfW, cy - radY + 1, Math.max(2, halfW * 2), Math.max(2, radY * 2 - 2));
          // Inner specular pixel glint
          if (halfW >= 3) {
            ctx.fillStyle = mixRgb([254, 249, 195], fog);
            ctx.fillRect(px - Math.floor(halfW * 0.45), cy - Math.floor(radY * 0.5), 2, Math.max(2, radY));
          }
        } else if (ent.kind === 'pelmeni') {
          // Golden Pelmeni turbo booster (faceted 2-tone dumpling)
          const cy = Math.round(py - sz * 0.54 - Math.sin(now * 0.01 + ent.id) * 2.5 * p.scale);
          const rw = Math.round(sz * 0.62);
          const rh = Math.round(sz * 0.36);
          // Lower shadow belly
          drawQuad(
            px - rw,
            cy + 1,
            px + rw,
            cy + 1,
            px + Math.round(rw * 0.72),
            cy + rh,
            px - Math.round(rw * 0.72),
            cy + rh,
            mixRgb([217, 119, 6], fog),
          );
          // Upper golden dome
          drawQuad(
            px - rw,
            cy + 1,
            px - Math.round(rw * 0.55),
            cy - rh,
            px + Math.round(rw * 0.55),
            cy - rh,
            px + rw,
            cy + 1,
            mixRgb([253, 224, 71], fog),
          );
          // Highlight pleat ridge
          ctx.fillStyle = mixRgb([255, 251, 235], fog);
          ctx.fillRect(px - Math.round(rw * 0.45), cy - rh + 1, Math.max(3, Math.round(rw * 0.9)), Math.max(1, Math.round(2 * p.scale)));
          // Sparkle pixels
          if (Math.floor(now / 140 + ent.id) % 2 === 0) {
            ctx.fillStyle = '#f0abfc';
            ctx.fillRect(px - rw - 2, cy - rh, 2, 2);
            ctx.fillRect(px + rw, cy - 2, 2, 2);
          }
        } else if (ent.kind === 'shield') {
          // Faceted cyan low-poly shield sphere
          const cy = Math.round(py - sz * 0.62);
          const sr = Math.max(4, Math.round(sz * 0.46));
          drawQuad(px, cy - sr, px + sr, cy, px, cy + sr, px - sr, cy, mixRgb([14, 165, 233], fog));
          drawQuad(
            px,
            cy - sr,
            px + Math.round(sr * 0.65),
            cy - Math.round(sr * 0.15),
            px,
            cy + Math.round(sr * 0.35),
            px - Math.round(sr * 0.65),
            cy - Math.round(sr * 0.15),
            mixRgb([125, 211, 252], fog),
          );
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - 1, cy - Math.round(sr * 0.55), 2, 2);
        } else if (ent.kind === 'barrier') {
          // Yellow-black diagonal striped road barrier with blinking pixel beacons (jumpable)
          const bw = Math.round(sz * 1.66);
          const bh = Math.max(4, Math.round(sz * 0.42));
          const left = Math.round(px - bw * 0.5);
          const top = Math.round(py - sz * 0.62);
          const legW = Math.max(2, Math.round(sz * 0.16));

          // Support legs
          ctx.fillStyle = mixRgb([71, 85, 105], fog);
          ctx.fillRect(left + 2, top + bh, legW, Math.max(2, py - (top + bh)));
          ctx.fillRect(left + bw - legW - 2, top + bh, legW, Math.max(2, py - (top + bh)));

          // Top 3D bevel face
          drawQuad(
            left + 2,
            top - Math.max(2, Math.round(sz * 0.12)),
            left + bw - 2,
            top - Math.max(2, Math.round(sz * 0.12)),
            left + bw,
            top,
            left,
            top,
            mixRgb([254, 240, 138], fog),
          );

          // Main yellow plank
          ctx.fillStyle = mixRgb([250, 204, 21], fog);
          ctx.fillRect(left, top, bw, bh);

          // Diagonal dark hazard stripes (4 facets)
          const stripeCol = mixRgb([17, 12, 28], fog);
          const stripeCount = 4;
          const stepW = bw / stripeCount;
          for (let k = 0; k < stripeCount; k++) {
            const sx = left + k * stepW + 1;
            drawQuad(
              sx + stepW * 0.28,
              top,
              sx + stepW * 0.68,
              top,
              sx + stepW * 0.42,
              top + bh,
              sx + stepW * 0.02,
              top + bh,
              stripeCol,
            );
          }

          // Blinking red/amber beacons on both ends
          const beaconOn = Math.floor(now / 180 + ent.id) % 2 === 0;
          const bSize = Math.max(2, Math.round(sz * 0.18));
          ctx.fillStyle = mixRgb(beaconOn ? [244, 63, 94] : [136, 19, 55], fog * 0.5);
          ctx.fillRect(left + 1, top - bSize - 2, bSize, bSize);
          ctx.fillRect(left + bw - bSize - 1, top - bSize - 2, bSize, bSize);
        } else if (ent.kind === 'cone') {
          // 2-tone faceted PS1 retro traffic cone (jumpable)
          const cw = Math.round(sz * 0.52);
          const ch = Math.round(sz * 0.96);
          // Dark base slab
          ctx.fillStyle = mixRgb([45, 25, 68], fog);
          ctx.fillRect(px - cw - 1, py - Math.max(2, Math.round(sz * 0.14)), cw * 2 + 2, Math.max(2, Math.round(sz * 0.16)));
          // Left lit orange facet
          drawQuad(px, py - ch, px, py - ch, px, py - 2, px - cw, py - 2, mixRgb([251, 146, 60], fog));
          // Right shaded orange facet
          drawQuad(px, py - ch, px + cw, py - 2, px, py - 2, px, py - ch, mixRgb([194, 65, 12], fog));
          // White reflective stripe
          const stripeW = Math.max(2, Math.round(cw * 0.55));
          ctx.fillStyle = mixRgb([248, 250, 252], fog);
          ctx.fillRect(px - stripeW, Math.round(py - ch * 0.52), stripeW * 2, Math.max(2, Math.round(ch * 0.18)));
        } else if (ent.kind === 'glitch') {
          // Tall un-jumpable PS1 glitch crate with cross emblem
          const jitter = Math.round(Math.sin(now * 0.025 + ent.id) * 1.4);
          const cw = Math.round(sz * 1.24);
          const ch = Math.round(sz * 1.48);
          const left = Math.round(px - cw * 0.5 + jitter);
          const top = Math.round(py - ch);
          const sideW = Math.max(2, Math.round(cw * 0.16));

          // Top bevel
          drawQuad(
            left + 2,
            top - Math.max(2, Math.round(sz * 0.16)),
            left + cw - 2,
            top - Math.max(2, Math.round(sz * 0.16)),
            left + cw,
            top,
            left,
            top,
            mixRgb([244, 63, 94], fog),
          );
          // Front dark crimson face
          ctx.fillStyle = mixRgb([136, 19, 55], fog);
          ctx.fillRect(left, top, cw, ch);
          // Right darker facet
          ctx.fillStyle = mixRgb([76, 5, 25], fog);
          ctx.fillRect(left + cw - sideW, top, sideW, ch);
          // Crate frame border
          ctx.strokeStyle = mixRgb([253, 164, 175], fog);
          ctx.lineWidth = 1;
          ctx.strokeRect(left + 0.5, top + 0.5, cw - 1, ch - 1);

          // Crisp X cross emblem on front face
          const pad = Math.max(2, Math.round(cw * 0.2));
          ctx.strokeStyle = mixRgb([253, 224, 71], fog);
          ctx.lineWidth = Math.max(1, Math.round(2 * p.scale));
          ctx.beginPath();
          ctx.moveTo(left + pad, top + pad);
          ctx.lineTo(left + cw - sideW - pad + 2, top + ch - pad);
          ctx.moveTo(left + cw - sideW - pad + 2, top + pad);
          ctx.lineTo(left + pad, top + ch - pad);
          ctx.stroke();

          // Cyan/magenta PS1 glitch scanline
          ctx.fillStyle = mixRgb([56, 189, 248], fog * 0.7);
          ctx.fillRect(left - jitter, top + Math.round(ch * 0.28), cw, Math.max(2, Math.round(ch * 0.1)));
          ctx.fillStyle = mixRgb([240, 171, 252], fog * 0.7);
          ctx.fillRect(left + jitter, top + Math.round(ch * 0.68), Math.round(cw * 0.8), Math.max(1, Math.round(ch * 0.08)));
        }
      }

      // 5. Low-Poly Faceted Kitten Rider from behind on Hoverboard
      const pPos = project(g.visualLane - 1, 0.94, camShiftX);
      const rx = Math.round(pPos.x);
      const groundY = Math.round(pPos.y);
      const jumpPx = Math.round(g.jumpY * 62);
      const ry = groundY - jumpPx;
      const lean = Math.max(-1, Math.min(1, g.lane - g.visualLane));
      const leanPx = Math.round(lean * 5);
      const blinkHide = g.invulnTimer > 0 && Math.floor(now / 65) % 2 === 0;

      // Flat polygonal ground shadow
      const shW = Math.round(18 * (1 - g.jumpY * 0.38));
      const shH = Math.max(2, Math.round(5 * (1 - g.jumpY * 0.35)));
      drawQuad(
        rx - shW,
        groundY + 1,
        rx + shW,
        groundY + 1,
        rx + Math.round(shW * 0.72),
        groundY + shH + 2,
        rx - Math.round(shW * 0.72),
        groundY + shH + 2,
        'rgba(6, 2, 14, 0.65)',
      );

      if (!blinkHide) {
        const hoverBob = g.jumpY <= 0.01 ? Math.round(Math.sin(now * 0.016) * 1.4) : 0;
        const by = ry + hoverBob;

        // Twin turbine jet trails behind hoverboard
        const flameLen = Math.round((g.turboTimer > 0 ? 12 : 6) + Math.sin(now * 0.06) * 3);
        ctx.fillStyle = g.turboTimer > 0 ? '#38bdf8' : '#f472b6';
        ctx.fillRect(rx - 9, by + 1, 5, flameLen);
        ctx.fillRect(rx + 4, by + 1, 5, flameLen);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(rx - 8, by + 1, 3, Math.max(2, Math.floor(flameLen * 0.55)));
        ctx.fillRect(rx + 5, by + 1, 3, Math.max(2, Math.floor(flameLen * 0.55)));

        // Faceted 2-tone Hoverboard deck
        const deckTopCol = g.turboTimer > 0 ? '#7dd3fc' : '#c084fc';
        const deckSideCol = g.turboTimer > 0 ? '#0284c7' : '#6b21a8';
        drawQuad(
          rx - 15 + leanPx,
          by - 5,
          rx + 15 + leanPx,
          by - 5,
          rx + 18,
          by + 1,
          rx - 18,
          by + 1,
          deckTopCol,
        );
        ctx.fillStyle = deckSideCol;
        ctx.fillRect(rx - 18, by + 1, 36, 3);
        // Deck center stripe
        ctx.fillStyle = '#fde047';
        ctx.fillRect(rx - 3 + Math.round(leanPx * 0.5), by - 4, 6, 4);

        // Kitten shoes/paws planted on board
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(rx - 9 + Math.round(leanPx * 0.4), by - 8, 6, 4);
        ctx.fillRect(rx + 3 + Math.round(leanPx * 0.4), by - 8, 6, 4);

        // Atomic Purple 2-tone faceted hoodie torso (back view)
        const tx = rx + leanPx;
        drawQuad(tx - 11, by - 22, tx + 11, by - 22, tx + 10, by - 7, tx - 10, by - 7, '#7e22ce');
        // Lit left facet on hoodie
        drawQuad(tx - 11, by - 22, tx - 1, by - 22, tx - 2, by - 7, tx - 10, by - 7, '#9333ea');
        // Hoodie bottom trim
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(tx - 10, by - 9, 20, 2);

        // Fluttering neon scarf tail reacting to speed & lane lean
        const scarfWave = Math.round(Math.sin(now * 0.024) * 3) - leanPx;
        drawQuad(
          tx - 4,
          by - 21,
          tx + 4,
          by - 21,
          tx + 6 + scarfWave,
          by - 12,
          tx - 2 + scarfWave,
          by - 13,
          '#f472b6',
        );
        ctx.fillStyle = '#fbcfe8';
        ctx.fillRect(tx - 8, by - 23, 16, 3);

        // Ginger kitten head (2-tone faceted back view)
        ctx.fillStyle = '#d97706'; // shaded right half
        ctx.fillRect(tx - 10, by - 36, 20, 14);
        ctx.fillStyle = '#f59e0b'; // lit left half
        ctx.fillRect(tx - 10, by - 36, 11, 14);
        // Subtle tabby head stripes on back of head
        ctx.fillStyle = '#b45309';
        ctx.fillRect(tx - 3, by - 35, 6, 2);
        ctx.fillRect(tx - 2, by - 31, 4, 2);

        // Triangular PS1 ears (2-tone)
        // Left ear
        drawQuad(tx - 10, by - 36, tx - 7, by - 44, tx - 2, by - 36, tx - 10, by - 36, '#f59e0b');
        drawQuad(tx - 8, by - 36, tx - 7, by - 41, tx - 4, by - 36, tx - 8, by - 36, '#fda4af');
        // Right ear
        drawQuad(tx + 2, by - 36, tx + 7, by - 44, tx + 10, by - 36, tx + 2, by - 36, '#d97706');
        drawQuad(tx + 4, by - 36, tx + 7, by - 41, tx + 8, by - 36, tx + 4, by - 36, '#fb7185');

        // Visor strap peeking on sides of head
        ctx.fillStyle = '#090410';
        ctx.fillRect(tx - 11, by - 31, 22, 3);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(tx - 11, by - 30, 2, 2);
        ctx.fillRect(tx + 9, by - 30, 2, 2);

        // Active shield faceted dome around rider
        if (g.hasShield) {
          ctx.strokeStyle = Math.floor(now / 150) % 2 === 0 ? '#38bdf8' : '#bae6fd';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tx, by - 49);
          ctx.lineTo(tx + 22, by - 34);
          ctx.lineTo(tx + 22, by - 8);
          ctx.lineTo(tx, by + 5);
          ctx.lineTo(tx - 22, by - 8);
          ctx.lineTo(tx - 22, by - 34);
          ctx.closePath();
          ctx.stroke();
        }
      }

      // 6. Turbo radial edge speed-lines streaking from screen perimeter
      if (g.turboTimer > 0 && !g.over) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + (now * 0.004);
          const phase = ((now * 0.015 + k * 0.37) % 1);
          const rIn = 78 + phase * 36;
          const rOut = rIn + 38;
          const cx = FB_W * 0.5;
          const cy = HORIZON_Y + 30;
          ctx.beginPath();
          ctx.moveTo(Math.round(cx + Math.cos(ang) * rIn), Math.round(cy + Math.sin(ang) * rIn));
          ctx.lineTo(Math.round(cx + Math.cos(ang) * rOut), Math.round(cy + Math.sin(ang) * rOut));
          ctx.stroke();
        }
      }

      // 7. Crisp pixel floating score pops
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const pop of g.pops) {
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.4));
        const tx = Math.round(pop.x);
        const ty = Math.round(pop.y);
        ctx.fillStyle = '#090410';
        ctx.fillText(pop.text, tx + 1, ty + 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, tx, ty);
      }
      ctx.globalAlpha = 1;

      // Subtle CRT scanline tint over low-res PS1 framebuffer
      ctx.fillStyle = 'rgba(9, 4, 18, 0.14)';
      for (let sy = 0; sy < FB_H; sy += 2) {
        ctx.fillRect(0, sy, FB_W, 1);
      }

      if (g.hitFlash > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${g.hitFlash * 0.38})`;
        ctx.fillRect(0, 0, FB_W, FB_H);
      }

      // Subtle turbo HUD pulse speed factor check
      void effSpeed;
      void mult;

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

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    g.swipeStartX = e.clientX;
    g.swipeStartY = e.clientY;
    g.swipeActive = true;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g.swipeActive) return;
    g.swipeActive = false;
    const dx = e.clientX - g.swipeStartX;
    const dy = e.clientY - g.swipeStartY;
    if (dy < -28 && Math.abs(dy) > Math.abs(dx)) {
      triggerJump();
      return;
    }
    if (Math.abs(dx) > 22) {
      moveLane(dx > 0 ? 1 : -1);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.42) moveLane(-1);
    else if (relX > 0.58) moveLane(1);
    else triggerJump();
  };

  const handleRetry = () => {
    soundEngine.playUiConfirm(sfx);
    if (onPlayAgain()) {
      setRunKey((k) => k + 1);
    }
  };

  const incomeMult = getIncomeMultiplier(friendshipLevel);

  return (
    <div data-testid="game-neon-rider" className="flex min-h-0 flex-1 flex-col gap-1.5">
      {/* Compact PS1 Telemetry HUD */}
      <div className="ps1-lcd flex shrink-0 items-center justify-between gap-1.5 px-2 py-1.5">
        <div className="flex items-center gap-2">
          <div className="flex items-baseline gap-1">
            <span
              data-testid="neon-rider-speed"
              className="font-pixel text-[9px] text-[#7dd3fc] tabular-nums"
            >
              {hud.speedKmh}
            </span>
            <span className="font-pixel text-[6.5px] text-[#cbb8eb]">KM/H</span>
          </div>
          <span className="font-pixel-body text-[11px] font-bold text-[#e9ddff] tabular-nums">
            {hud.distanceM}м
          </span>
          {hud.multiplier > 1 && (
            <span className="rounded-[2px] border border-[#38bdf8] bg-[#0b233b] px-1 py-0.5 font-pixel text-[7.5px] text-[#7dd3fc]">
              x{hud.multiplier}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-[2px] border border-[#f59e0b]/60 bg-[#2a1a05] px-1 py-0.5 font-pixel text-[7px] text-[#fde047] tabular-nums">
            ×{incomeMult.toFixed(2)}
          </span>
          {hud.hasShield && <Shield className="h-3.5 w-3.5 text-[#38bdf8]" aria-label="Щит" />}
          <span className="font-pixel-body text-[13px] tracking-widest text-[#fb7185]">
            {'♥'.repeat(hud.hearts)}
            <span className="opacity-30">{'♥'.repeat(Math.max(0, 3 - hud.hearts))}</span>
          </span>
        </div>
      </div>

      {/* Low-Res Pixelated PS1 Framebuffer Arena (240x360) */}
      <div className="ps1-lcd relative min-h-[250px] flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="h-full w-full touch-none select-none [image-rendering:pixelated]"
        />

        {/* PS1 Result Screen */}
        {summary && (
          <div
            data-testid="arcade-result-overlay"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#090412]/84 p-3"
          >
            <div className="ps1-window relative w-full max-w-[300px] p-3.5 text-center">
              <Ps1Screws inset="tight" />
              <div className="font-pixel text-[10.5px] text-[#f0abfc] uppercase">
                ФИНИШ · НЕОН-РАЙДЕР
              </div>
              {summary.isNewRecord && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-[2px] border border-[#fbbf24] bg-[#332208] px-2 py-0.5 font-pixel text-[8px] text-[#fde047]">
                  <Trophy className="h-3 w-3" />
                  НОВЫЙ РЕКОРД!
                </div>
              )}

              <div className="ps1-lcd mt-3 space-y-1.5 p-2.5 font-pixel-body text-[12px]">
                <div className="flex items-center justify-between text-[#e9ddff]">
                  <span>Счёт:</span>
                  <span className="font-pixel text-[10.5px] text-white tabular-nums">
                    {summary.score}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#e9ddff]">
                  <span>Дистанция:</span>
                  <span className="font-bold text-[#7dd3fc] tabular-nums">
                    {summary.distanceM} м
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#e9ddff]">
                  <span>Собрано монет:</span>
                  <span className="font-bold text-[#fde047] tabular-nums">
                    {summary.coinsCollected}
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

      {/* Large Thumb Controls */}
      <div className="grid shrink-0 grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveLane(-1);
          }}
          aria-label="Влево"
          className="ps1-btn flex min-h-[50px] items-center justify-center font-pixel text-[12px] text-white"
        >
          ◀
        </button>
        <button
          type="button"
          data-testid="neon-rider-jump-btn"
          onPointerDown={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          aria-label="Прыжок"
          className="ps1-btn-primary flex min-h-[50px] items-center justify-center font-pixel-body text-[12px] font-bold text-white uppercase"
        >
          ▲ ПРЫЖОК
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveLane(1);
          }}
          aria-label="Вправо"
          className="ps1-btn flex min-h-[50px] items-center justify-center font-pixel text-[12px] text-white"
        >
          ▶
        </button>
      </div>
    </div>
  );
};
