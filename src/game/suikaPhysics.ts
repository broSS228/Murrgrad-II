export interface SuikaBody {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  invMass: number;
  inertia: number;
  invInertia: number;
  angle: number;
  angularVelocity: number;
  age: number;
  scaleAge: number;
  scaleDuration: number;
  mergeSettleTimer: number;
  supported: boolean;
  sleepTimer: number;
  sleeping: boolean;
  merged?: boolean;
}

export interface SuikaMergeEvent {
  x: number;
  y: number;
  fromTier: number;
  nextTier: number;
  mega: boolean;
  spawnedId?: number;
}

export interface SuikaTankBounds {
  left: number;
  right: number;
  bottom: number;
}

export const SUIKA_PHYSICS_CONSTANTS = {
  FIXED_DT: 1 / 60,
  SUBSTEPS: 10,
  GRAVITY: 960,
  RESTITUTION: 0.14,
  REST_VEL_THRESHOLD: 42,
  FRICTION_COEFF: 0.38,
  WALL_RESTITUTION: 0.12,
  FLOOR_FRICTION: 0.42,
  ANGULAR_DAMPING_PER_FRAME: 0.92,
  LINEAR_DAMPING_PER_FRAME: 0.992,
  SLOP: 0.4,
  POS_PERCENT: 0.65,
  MAX_POS_CORRECTION: 5.5,
  SLEEP_LINEAR_SPEED: 9,
  SLEEP_ANGULAR_SPEED: 0.16,
  SLEEP_DELAY_SEC: 0.14,
  WAKE_SPEED_THRESHOLD: 22,
  WAKE_OVERLAP_THRESHOLD: 1.6,
  MERGE_SCALE_DURATION: 0.12,
  MERGE_SETTLE_DURATION: 0.16,
  MAX_LINEAR_SPEED: 880,
  MAX_ANGULAR_SPEED: 7.5,
} as const;

export function clampBodyX(x: number, radius: number, bounds: SuikaTankBounds): number {
  return Math.max(bounds.left + radius, Math.min(bounds.right - radius, x));
}

export function createSuikaBody(params: {
  id: number;
  tier: number;
  x: number;
  y: number;
  radius: number;
  vx?: number;
  vy?: number;
  angle?: number;
  angularVelocity?: number;
  age?: number;
  fromMerge?: boolean;
}): SuikaBody {
  const r = Math.max(4, params.radius);
  const mass = r * r;
  const invMass = 1 / mass;
  const inertia = 0.5 * mass * r * r;
  const invInertia = 1 / inertia;

  return {
    id: params.id,
    tier: params.tier,
    x: params.x,
    y: params.y,
    vx: params.vx ?? 0,
    vy: params.vy ?? 0,
    r,
    mass,
    invMass,
    inertia,
    invInertia,
    angle: params.angle ?? 0,
    angularVelocity: params.angularVelocity ?? 0,
    age: params.age ?? 0,
    scaleAge: params.fromMerge ? 0 : SUIKA_PHYSICS_CONSTANTS.MERGE_SCALE_DURATION,
    scaleDuration: SUIKA_PHYSICS_CONSTANTS.MERGE_SCALE_DURATION,
    mergeSettleTimer: params.fromMerge ? SUIKA_PHYSICS_CONSTANTS.MERGE_SETTLE_DURATION : 0,
    supported: false,
    sleepTimer: 0,
    sleeping: false,
  };
}

/**
 * Computes the visual render scale for a body (eases 0.75 -> 1.0 over 120ms after merge).
 */
export function getBodyVisualScale(body: SuikaBody): number {
  if (body.scaleDuration <= 0 || body.scaleAge >= body.scaleDuration) {
    return 1;
  }
  const t = Math.max(0, Math.min(1, body.scaleAge / body.scaleDuration));
  // Smooth ease-out cubic
  const eased = 1 - Math.pow(1 - t, 3);
  return 0.75 + 0.25 * eased;
}

function wakeBody(body: SuikaBody) {
  body.sleeping = false;
  body.sleepTimer = 0;
}

function clampSpeeds(body: SuikaBody) {
  const maxLin = body.mergeSettleTimer > 0 ? 150 : SUIKA_PHYSICS_CONSTANTS.MAX_LINEAR_SPEED;
  const speedSq = body.vx * body.vx + body.vy * body.vy;
  if (speedSq > maxLin * maxLin) {
    const scale = maxLin / Math.sqrt(speedSq);
    body.vx *= scale;
    body.vy *= scale;
  }
  const maxAng = body.mergeSettleTimer > 0 ? 2.5 : SUIKA_PHYSICS_CONSTANTS.MAX_ANGULAR_SPEED;
  if (body.angularVelocity > maxAng) body.angularVelocity = maxAng;
  else if (body.angularVelocity < -maxAng) body.angularVelocity = -maxAng;
}

/**
 * Advances the Suika 2D rigid-body circle simulation by ONE fixed step (default 1/60s),
 * internally executing 10 substeps with area-based mass, rotational rolling friction,
 * Baumgarte slop positional correction, micro-sleep stabilization, and zero-impulse merges.
 */
export function stepSuikaFixed(
  bodies: SuikaBody[],
  bounds: SuikaTankBounds,
  tierRadii: readonly number[],
  allocateId: () => number,
  fixedDt: number = SUIKA_PHYSICS_CONSTANTS.FIXED_DT,
): {bodies: SuikaBody[]; merges: SuikaMergeEvent[]} {
  const C = SUIKA_PHYSICS_CONSTANTS;
  const substeps = C.SUBSTEPS;
  const subDt = fixedDt / substeps;
  const angDamp = Math.pow(C.ANGULAR_DAMPING_PER_FRAME, 1 / substeps);
  const linDamp = Math.pow(C.LINEAR_DAMPING_PER_FRAME, 1 / substeps);
  const maxTierIndex = tierRadii.length - 1;

  let current = bodies;
  const allMerges: SuikaMergeEvent[] = [];

  for (let sub = 0; sub < substeps; sub++) {
    // 1. Check whether sleeping bodies still have support underneath (floor or another body)
    for (let i = 0; i < current.length; i++) {
      const b = current[i];
      if (b.merged) continue;

      if (b.sleeping) {
        let hasSupport = b.y + b.r >= bounds.bottom - 1.5;
        if (!hasSupport) {
          for (let j = 0; j < current.length; j++) {
            if (i === j) continue;
            const other = current[j];
            if (other.merged) continue;
            if (other.y > b.y + 1) {
              const dx = other.x - b.x;
              const dy = other.y - b.y;
              const touchDist = b.r + other.r + 2.2;
              if (dx * dx + dy * dy <= touchDist * touchDist) {
                hasSupport = true;
                break;
              }
            }
          }
        }
        if (!hasSupport) {
          wakeBody(b);
        }
      }
      b.supported = false;
    }

    // 2. Integrate active bodies (gravity, velocity, angular rotation)
    for (let i = 0; i < current.length; i++) {
      const b = current[i];
      if (b.merged) continue;

      b.age += subDt;
      if (b.scaleAge < b.scaleDuration) {
        b.scaleAge = Math.min(b.scaleDuration, b.scaleAge + subDt);
      }
      if (b.mergeSettleTimer > 0) {
        b.mergeSettleTimer = Math.max(0, b.mergeSettleTimer - subDt);
      }

      if (b.sleeping) continue;

      b.vy += C.GRAVITY * subDt;
      b.vx *= linDamp;
      b.vy *= linDamp;
      b.angularVelocity *= angDamp;
      clampSpeeds(b);

      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.angle += b.angularVelocity * subDt;
    }

    // 3. Pairwise circle-circle collisions + zero-impulse same-tier merges
    const stepMerges: SuikaMergeEvent[] = [];

    for (let i = 0; i < current.length; i++) {
      const a = current[i];
      if (a.merged) continue;

      for (let j = i + 1; j < current.length; j++) {
        const b = current[j];
        if (b.merged) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.r + b.r;
        const distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist) continue;

        // Same-tier merge!
        if (a.tier === b.tier) {
          a.merged = true;
          b.merged = true;
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          if (a.tier < maxTierIndex) {
            stepMerges.push({
              x: mx,
              y: my,
              fromTier: a.tier,
              nextTier: a.tier + 1,
              mega: false,
            });
          } else {
            stepMerges.push({
              x: mx,
              y: my,
              fromTier: a.tier,
              nextTier: maxTierIndex,
              mega: true,
            });
          }
          break;
        }

        const dist = Math.sqrt(distSq);
        const nx = dist > 0.0001 ? dx / dist : 0;
        const ny = dist > 0.0001 ? dy / dist : 1;
        const overlap = minDist - dist;

        // Track vertical support for micro-sleep
        if (ny > 0.35) a.supported = true;
        if (ny < -0.35) b.supported = true;

        // If both bodies are asleep and barely touching, do not disturb them
        if (a.sleeping && b.sleeping && overlap <= C.WAKE_OVERLAP_THRESHOLD) {
          continue;
        }

        // Wake sleeping body only on meaningful incoming velocity or deep overlap
        if (a.sleeping || b.sleeping) {
          const relSpeedSq = (b.vx - a.vx) * (b.vx - a.vx) + (b.vy - a.vy) * (b.vy - a.vy);
          if (
            relSpeedSq > C.WAKE_SPEED_THRESHOLD * C.WAKE_SPEED_THRESHOLD ||
            overlap > C.WAKE_OVERLAP_THRESHOLD
          ) {
            wakeBody(a);
            wakeBody(b);
          } else {
            // Keep resting pair calm
            continue;
          }
        }

        const invSum = a.invMass + b.invMass;

        // Positional correction with slop and clamped max step (prevents jitter & explosions)
        const pen = Math.max(0, overlap - C.SLOP);
        if (pen > 0) {
          const isMergingPair = a.mergeSettleTimer > 0 || b.mergeSettleTimer > 0;
          const pct = isMergingPair ? 0.38 : C.POS_PERCENT;
          const maxStep = isMergingPair ? 2.4 : C.MAX_POS_CORRECTION;
          const corr = Math.min(maxStep, pen * pct);
          const corrA = corr * (a.invMass / invSum);
          const corrB = corr * (b.invMass / invSum);
          a.x -= nx * corrA;
          a.y -= ny * corrA;
          b.x += nx * corrB;
          b.y += ny * corrB;
        }

        // Relative velocity at the contact point (includes angular spin!)
        // Contact point relative to A: rA = (+a.r * nx, +a.r * ny)
        // Contact point relative to B: rB = (-b.r * nx, -b.r * ny)
        // For 2D z-axis angularVelocity w: w x r = (-w * ry, +w * rx)
        const vAx = a.vx - a.angularVelocity * (a.r * ny);
        const vAy = a.vy + a.angularVelocity * (a.r * nx);
        const vBx = b.vx + b.angularVelocity * (b.r * ny);
        const vBy = b.vy - b.angularVelocity * (b.r * nx);

        const rvx = vBx - vAx;
        const rvy = vBy - vAy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal < 0) {
          // Zero bounce on low-speed resting contacts to kill micro-jitter
          const e =
            -velAlongNormal < C.REST_VEL_THRESHOLD ||
            a.mergeSettleTimer > 0 ||
            b.mergeSettleTimer > 0
              ? 0
              : C.RESTITUTION;

          const jNormal = (-(1 + e) * velAlongNormal) / invSum;
          const impNx = jNormal * nx;
          const impNy = jNormal * ny;

          a.vx -= impNx * a.invMass;
          a.vy -= impNy * a.invMass;
          b.vx += impNx * b.invMass;
          b.vy += impNy * b.invMass;

          // Tangential Coulomb friction + realistic rolling torque
          const tx = -ny;
          const ty = nx;
          const vt = rvx * tx + rvy * ty;
          // Effective tangential denominator for two solid disks: invMassA + invMassB + rA^2*invIA + rB^2*invIB
          const denomT =
            invSum + a.r * a.r * a.invInertia + b.r * b.r * b.invInertia;
          let jt = -vt / denomT;
          const maxFriction = jNormal * C.FRICTION_COEFF;
          if (jt > maxFriction) jt = maxFriction;
          else if (jt < -maxFriction) jt = -maxFriction;

          const impTx = jt * tx;
          const impTy = jt * ty;

          a.vx -= impTx * a.invMass;
          a.vy -= impTy * a.invMass;
          b.vx += impTx * b.invMass;
          b.vy += impTy * b.invMass;

          // Torque = r x F (z-component: rx*Fy - ry*Fx)
          // For A: rA = (a.r*nx, a.r*ny), F_on_A = -jt*(tx, ty) => rA x (-jt*t) = -a.r * jt * (nx*ty - ny*tx) = -a.r * jt
          // For B: rB = (-b.r*nx, -b.r*ny), F_on_B = +jt*(tx, ty) => rB x (+jt*t) = -b.r * jt
          a.angularVelocity -= a.r * jt * a.invInertia;
          b.angularVelocity -= b.r * jt * b.invInertia;
        }
      }
    }

    // 4. Strict tank wall & floor constraints on EVERY substep
    for (let i = 0; i < current.length; i++) {
      const b = current[i];
      if (b.merged) continue;

      if (b.x - b.r < bounds.left) {
        b.x = bounds.left + b.r;
        if (b.vx < 0) {
          const bounce = -b.vx < C.REST_VEL_THRESHOLD ? 0 : C.WALL_RESTITUTION;
          b.vx = -b.vx * bounce;
        }
        // Mild wall tangential friction -> rolling spin
        const vContactY = b.vy - b.angularVelocity * b.r;
        const jt = (-vContactY * 0.18) / (b.invMass + b.r * b.r * b.invInertia);
        b.vy += jt * b.invMass;
        b.angularVelocity -= b.r * jt * b.invInertia;
      } else if (b.x + b.r > bounds.right) {
        b.x = bounds.right - b.r;
        if (b.vx > 0) {
          const bounce = b.vx < C.REST_VEL_THRESHOLD ? 0 : C.WALL_RESTITUTION;
          b.vx = -b.vx * bounce;
        }
        const vContactY = b.vy + b.angularVelocity * b.r;
        const jt = (-vContactY * 0.18) / (b.invMass + b.r * b.r * b.invInertia);
        b.vy += jt * b.invMass;
        b.angularVelocity += b.r * jt * b.invInertia;
      }

      if (b.y + b.r > bounds.bottom) {
        b.y = bounds.bottom - b.r;
        b.supported = true;

        if (!b.sleeping) {
          const impactVy = b.vy;
          if (impactVy > 0) {
            const bounce = impactVy < C.REST_VEL_THRESHOLD ? 0 : C.RESTITUTION;
            b.vy = -impactVy * bounce;
          }

          // Floor rolling friction: contact point at bottom (0, +r) has horizontal velocity vx - omega * r
          const vContactX = b.vx - b.angularVelocity * b.r;
          const denom = b.invMass + b.r * b.r * b.invInertia;
          const normalForceProxy = Math.max(C.GRAVITY * subDt, impactVy) * b.mass;
          const maxJt = normalForceProxy * C.FLOOR_FRICTION;
          let jt = -vContactX / denom;
          if (jt > maxJt) jt = maxJt;
          else if (jt < -maxJt) jt = -maxJt;

          b.vx += jt * b.invMass;
          // Torque = r_bottom x (jt, 0) = (0, r) x (jt, 0) = -r * jt
          b.angularVelocity -= b.r * jt * b.invInertia;

          // Rolling resistance gently slows flat-floor rolling so stacks come to complete rest
          b.vx *= Math.pow(0.92, 1 / substeps);
          b.angularVelocity *= Math.pow(0.9, 1 / substeps);
          if (Math.abs(b.vx) < 4 && Math.abs(b.vy) < 4) {
            b.vx *= 0.8;
            b.angularVelocity *= 0.8;
          }
        }
      }
    }

    // 5. Micro-sleep stabilization for resting supported bodies
    for (let i = 0; i < current.length; i++) {
      const b = current[i];
      if (b.merged || b.sleeping) continue;

      const speedSq = b.vx * b.vx + b.vy * b.vy;
      if (
        b.supported &&
        b.mergeSettleTimer <= 0 &&
        speedSq < C.SLEEP_LINEAR_SPEED * C.SLEEP_LINEAR_SPEED &&
        Math.abs(b.angularVelocity) < C.SLEEP_ANGULAR_SPEED
      ) {
        b.sleepTimer += subDt;
        if (b.sleepTimer >= C.SLEEP_DELAY_SEC) {
          b.sleeping = true;
          b.vx = 0;
          b.vy = 0;
          b.angularVelocity = 0;
        }
      } else {
        b.sleepTimer = 0;
      }
    }

    // 6. Process merges cleanly WITHOUT explosive impulse
    if (stepMerges.length > 0) {
      current = current.filter((b) => !b.merged);
      for (const m of stepMerges) {
        if (!m.mega) {
          const nextRadius = tierRadii[m.nextTier];
          const nx = clampBodyX(m.x, nextRadius, bounds);
          const ny = Math.min(bounds.bottom - nextRadius, m.y);
          const spawned = createSuikaBody({
            id: allocateId(),
            tier: m.nextTier,
            x: nx,
            y: ny,
            radius: nextRadius,
            vx: 0,
            vy: 0,
            angle: 0,
            angularVelocity: 0,
            age: 0.45,
            fromMerge: true,
          });
          m.x = nx;
          m.y = ny;
          m.spawnedId = spawned.id;
          current.push(spawned);

          // Wake immediate neighbors gently so they settle around the new larger item
          for (const other of current) {
            if (other.id === spawned.id) continue;
            const dx = other.x - nx;
            const dy = other.y - ny;
            const wakeR = nextRadius + other.r + 24;
            if (dx * dx + dy * dy <= wakeR * wakeR) {
              wakeBody(other);
              other.mergeSettleTimer = Math.max(other.mergeSettleTimer, 0.1);
            }
          }
        } else {
          // Dual pelmeni disappeared — wake nearby bodies so upper items fall smoothly
          for (const other of current) {
            const dx = other.x - m.x;
            const dy = other.y - m.y;
            const wakeR = tierRadii[maxTierIndex] * 2 + other.r + 36;
            if (dx * dx + dy * dy <= wakeR * wakeR) {
              wakeBody(other);
            }
          }
        }
        allMerges.push(m);
      }
    }
  }

  return {bodies: current, merges: allMerges};
}
