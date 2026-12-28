import type { Fighter } from "./fighter";

/** Joint angles (radians). 0 = straight down, +PI/2 = forward, PI = up. Lower-limb angles are absolute. */
export interface Pose {
  lean: number;
  dip: number;
  head: number;
  fArm: [number, number];
  bArm: [number, number];
  fLeg: [number, number];
  bLeg: [number, number];
}

export const IDLE: Pose = {
  lean: 0.05,
  dip: 0,
  head: 0,
  fArm: [1.15, 2.3],
  bArm: [0.8, 2.0],
  fLeg: [0.12, 0.02],
  bLeg: [-0.18, -0.05],
};

const CROUCH: Pose = {
  lean: 0.05,
  dip: 26,
  head: 0,
  fArm: [0.32, 0.7],
  bArm: [-0.15, 0.55],
  fLeg: [0.96, -0.56],
  bLeg: [-0.7, 0.44],
};

const JUMP: Pose = {
  lean: -0.05,
  dip: 0,
  head: 0,
  fArm: [2.6, 3.0],
  bArm: [2.2, 2.8],
  fLeg: [0.9, 1.9],
  bLeg: [0.3, 1.5],
};

const HURT: Pose = {
  lean: -0.28,
  dip: 0,
  head: -0.25,
  fArm: [-0.4, -1.0],
  bArm: [-0.9, -0.3],
  fLeg: [0.25, 0.1],
  bLeg: [-0.3, -0.2],
};

const BLOCK: Pose = {
  lean: 0.02,
  dip: 0,
  head: 0,
  fArm: [1.08, 2.95],
  bArm: [0.75, 2.83],
  fLeg: [0.2, 0.05],
  bLeg: [-0.25, -0.1],
};

const BLOCK_CROUCH: Pose = { ...CROUCH, fArm: [1.08, 2.95], bArm: [0.75, 2.83] };

const ROLL: Pose = {
  lean: 0.5,
  dip: 22,
  head: 0,
  fArm: [1.8, 2.6],
  bArm: [1.4, 2.2],
  fLeg: [1.2, 1.0],
  bLeg: [0.9, 0.7],
};

const DEFEAT: Pose = {
  lean: -0.42,
  dip: 13,
  head: -0.28,
  fArm: [-0.5, -0.9],
  bArm: [-0.8, -0.5],
  fLeg: [0.45, 0.25],
  bLeg: [-0.35, -0.2],
};

const WIN: Pose = {
  lean: 0,
  dip: 0,
  head: 0.1,
  fArm: [2.9, 3.1],
  bArm: [2.2, 2.6],
  fLeg: [0.2, 0.05],
  bLeg: [-0.2, -0.1],
};

export function withPose(base: Pose, over: Partial<Pose>): Pose {
  return { ...base, ...over };
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const L = (x: number, y: number) => x + (y - x) * t;
  const LA = (x: [number, number], y: [number, number]): [number, number] => [L(x[0], y[0]), L(x[1], y[1])];
  return {
    lean: L(a.lean, b.lean),
    dip: L(a.dip, b.dip),
    head: L(a.head, b.head),
    fArm: LA(a.fArm, b.fArm),
    bArm: LA(a.bArm, b.bArm),
    fLeg: LA(a.fLeg, b.fLeg),
    bLeg: LA(a.bLeg, b.bLeg),
  };
}

/** Chooses the pose a fighter should be showing right now. */
export function targetPose(f: Fighter): Pose {
  if (f.won) return WIN;
  if (f.ko) return DEFEAT;
  if (f.downTimer > 0) return IDLE;
  if (f.roll > 0) return ROLL;

  const m = f.move;
  if (m) {
    const base = m.stance === "crouch" ? CROUCH : m.stance === "air" ? JUMP : IDLE;
    const windup = withPose(base, m.pose.windup ?? {});
    const hit = withPose(base, m.pose.hit ?? {});
    const mt = f.moveTime;
    if (mt < m.startup) return lerpPose(base, windup, m.startup > 0 ? mt / m.startup : 1);
    if (mt < m.startup + m.active) {
      const phase = (mt - m.startup) / Math.max(0.001, m.active);
      const hits = Math.max(1, m.hits ?? 1);
      const local=(phase*hits)%1;
      const pose = lerpPose(windup, hit, hits>1 ? (local<.38 ? 1 : Math.max(0,1-(local-.38)/.62)) : 1);
      // Los impactos múltiples tienen pequeños latigazos de cuerpo, no una pose congelada.
      if (hits > 1) {
        const pulse = Math.sin(phase * Math.PI * hits * 2);
        if (m.button === "kick") {
          pose.lean += pulse * 0.08;
          pose.fLeg = [pose.fLeg[0] + pulse * 0.10, pose.fLeg[1] + pulse * 0.12];
        } else {
          pose.lean += pulse * 0.06;
          pose.fArm = [pose.fArm[0] + pulse * 0.12, pose.fArm[1] + pulse * 0.14];
        }
      }
      return pose;
    }
    return lerpPose(hit, base, Math.min(1, (mt - m.startup - m.active) / Math.max(0.05, m.recovery)));
  }

  if (f.bromDizzy) return withPose(IDLE,{lean:Math.sin(f.animTime*11)*.045,head:Math.sin(f.animTime*8)*.09,fArm:[.25,.65],bArm:[-.2,.45]});
  if (f.blocking || f.blockStun>0 || f.parryWindow>0 || f.defense?.type==="shield" || f.defense?.type==="counter") return f.crouching ? BLOCK_CROUCH : BLOCK;
  if (f.stun > 0) return f.grounded ? HURT : JUMP;
  if (f.tauntTime > 0 && f.grounded) {
    const elapsed = 1.15 - f.tauntTime;
    const wave = Math.sin(elapsed * 15);
    return withPose(IDLE, {
      lean: -0.1,
      head: 0.08 + Math.sin(elapsed * 5) * 0.04,
      fArm: [1.5 + wave * 0.16, 1.5 + wave * 0.24],
      bArm: [0.9, 1.95],
      fLeg: [0.18, 0.02],
      bLeg: [-0.22, -0.05],
    });
  }
  if (!f.grounded) return JUMP;
  if (f.crouching) return CROUCH;

  if (Math.abs(f.vx) > 30) {
    const s = Math.sin(f.animTime * 11);
    return withPose(IDLE, {
      fLeg: [0.45 * s, 0.25 + 0.2 * Math.max(0, -s)],
      bLeg: [-0.45 * s, 0.25 + 0.2 * Math.max(0, s)],
      fArm: [1.0 - 0.25 * s, 2.0],
      bArm: [0.9 + 0.25 * s, 1.9],
    });
  }

  const breathe = Math.sin(f.animTime * 3) * 0.03;
  return withPose(IDLE, { lean: IDLE.lean + breathe });
}
