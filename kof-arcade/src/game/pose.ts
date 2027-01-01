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

/** Interpolates angular joints over the shortest arc, avoiding a full spin
 * when two authored poses straddle the -PI/PI boundary. */
export function lerpAngle(from: number, to: number, amount: number): number {
  const t = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
  if (!Number.isFinite(from)) from = 0;
  if (!Number.isFinite(to)) to = from;
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const amount = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  const L = (x: number, y: number) => x + (y - x) * amount;
  const A = (x: number, y: number) => lerpAngle(x, y, amount);
  const LA = (x: [number, number], y: [number, number]): [number, number] => [A(x[0], y[0]), A(x[1], y[1])];
  return {
    lean: A(a.lean, b.lean),
    dip: L(a.dip, b.dip),
    head: A(a.head, b.head),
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
  if (f.roll > 0) {
    // La esquiva evoluciona de una entrada compacta a una salida equilibrada.
    const progress = Math.max(0, Math.min(1, 1 - f.roll / 0.4));
    const tuck = Math.sin(progress * Math.PI);
    const exit = progress * progress;
    return withPose(ROLL, {
      lean: ROLL.lean - 0.18 * exit,
      dip: ROLL.dip + 5 * tuck,
      head: -0.08 * tuck,
      fArm: [ROLL.fArm[0] - 0.22 * exit, ROLL.fArm[1] - 0.12 * tuck],
      bArm: [ROLL.bArm[0] - 0.16 * exit, ROLL.bArm[1] - 0.1 * tuck],
      fLeg: [ROLL.fLeg[0] - 0.16 * exit, ROLL.fLeg[1]],
      bLeg: [ROLL.bLeg[0] - 0.12 * exit, ROLL.bLeg[1]],
    });
  }
  if (f.dash > 0) {
    // Perfil breve de desplazamiento: el cuerpo se inclina hacia el vector real.
    const direction = Math.sign(f.dashVx || f.vx);
    const progress = Math.max(0, Math.min(1, 1 - f.dash / 0.25));
    const brace = Math.sin(progress * Math.PI);
    return withPose(IDLE, {
      lean: IDLE.lean + direction * (0.12 + brace * 0.1),
      head: -direction * brace * 0.055,
      fArm: [IDLE.fArm[0] - brace * 0.22, IDLE.fArm[1] - brace * 0.18],
      bArm: [IDLE.bArm[0] + brace * 0.18, IDLE.bArm[1] + brace * 0.12],
      fLeg: [IDLE.fLeg[0] + direction * brace * 0.12, IDLE.fLeg[1]],
      bLeg: [IDLE.bLeg[0] - direction * brace * 0.1, IDLE.bLeg[1]],
    });
  }

  const m = f.move;
  if (m) {
    const base = m.stance === "crouch" ? CROUCH : m.stance === "air" ? JUMP : IDLE;
    const windup = withPose(base, m.pose.windup ?? {});
    const hit = withPose(base, m.pose.hit ?? {});
    const mt = f.moveTime;
    if (mt < m.startup) {
      const progress = m.startup > 0 ? Math.max(0, Math.min(1, mt / m.startup)) : 1;
      const pose = lerpPose(base, windup, progress);
      // Anticipación breve: el cuerpo carga el golpe antes de extenderse.
      const load = Math.sin(progress * Math.PI) * 0.055;
      pose.lean -= load;
      pose.head -= load * 0.45;
      if (m.button === "kick") {
        pose.fLeg = [pose.fLeg[0] - load * 0.8, pose.fLeg[1] - load * 0.55];
      } else {
        pose.fArm = [pose.fArm[0] - load, pose.fArm[1] - load * 0.65];
      }
      return pose;
    }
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
    const recovery = Math.max(0, Math.min(1,
      (mt - m.startup - m.active) / Math.max(0.05, m.recovery)));
    const pose = lerpPose(hit, base, recovery);
    // El miembro termina de viajar y el torso absorbe el retroceso sin alterar el hitbox.
    const follow = Math.exp(-4.2 * recovery) * Math.sin(Math.PI * recovery) * 0.12;
    pose.lean += follow * (m.button === "kick" ? 0.8 : 1);
    pose.head -= follow * 0.42;
    if (m.button === "kick") {
      pose.fLeg = [pose.fLeg[0] + follow * 0.8, pose.fLeg[1] + follow * 0.55];
    } else {
      pose.fArm = [pose.fArm[0] + follow * 0.9, pose.fArm[1] + follow * 0.65];
    }
    return pose;
  }

  if (f.bromDizzy) return withPose(IDLE,{lean:Math.sin(f.animTime*11)*.045,head:Math.sin(f.animTime*8)*.09,fArm:[.25,.65],bArm:[-.2,.45]});
  if (f.blocking || f.blockStun>0 || f.parryWindow>0 || f.defense?.type==="shield" || f.defense?.type==="counter") return f.crouching ? BLOCK_CROUCH : BLOCK;
  if (f.stun > 0) {
    if (!f.grounded) return JUMP;
    // Reacción secundaria amortiguada: el cuerpo absorbe el golpe y vuelve
    // gradualmente a la pose HURT sin alterar desplazamiento ni ventanas de combate.
    const recovery = Math.max(0, Math.min(1, f.stun / 0.42));
    const recoil = Math.sin(f.animTime * 24) * recovery;
    return withPose(HURT, {
      lean: HURT.lean - recoil * 0.075,
      head: HURT.head + recoil * 0.055,
      fArm: [HURT.fArm[0] - recoil * 0.09, HURT.fArm[1] - recoil * 0.12],
      bArm: [HURT.bArm[0] - recoil * 0.07, HURT.bArm[1] - recoil * 0.09],
      fLeg: [HURT.fLeg[0] + recoil * 0.035, HURT.fLeg[1]],
    });
  }
  // Aterrizaje: compresión breve de rodillas y brazos que se disipa suavemente.
  // Se basa en el registro visual de aterrizaje; no cambia la física ni el control.
  if (f.grounded && f.lastLanding) {
    const elapsed = f.animTime - f.lastLanding.at;
    if (elapsed >= 0 && elapsed < 0.32) {
      const progress = elapsed / 0.32;
      const settle = (1 - progress) * (1 - progress) * Math.max(0.25, Math.min(1, f.lastLanding.speed / 700));
      return withPose(IDLE, {
        lean: IDLE.lean - 0.12 * settle,
        dip: 10 * settle,
        head: -0.045 * settle,
        fArm: [IDLE.fArm[0] - 0.2 * settle, IDLE.fArm[1] - 0.12 * settle],
        bArm: [IDLE.bArm[0] - 0.16 * settle, IDLE.bArm[1] - 0.1 * settle],
        fLeg: [IDLE.fLeg[0] + 0.12 * settle, IDLE.fLeg[1]],
        bLeg: [IDLE.bLeg[0] - 0.1 * settle, IDLE.bLeg[1]],
      });
    }
  }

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
    // Zancada ligada a la velocidad: pasos cortos al caminar y más amplios
    // al correr. La inclinación acompaña el sentido real del desplazamiento.
    const speed = Math.max(0, Math.min(1, (Math.abs(f.vx) - 30) / 490));
    const stride = Math.sin(f.animTime * (8 + speed * 7));
    const amplitude = 0.22 + speed * 0.30;
    const lean = Math.max(-0.16, Math.min(0.16, f.vx * 0.00028));
    return withPose(IDLE, {
      lean: IDLE.lean + lean,
      head: -lean * 0.18,
      fLeg: [amplitude * stride, 0.18 + 0.16 * Math.max(0, -stride)],
      bLeg: [-amplitude * stride, 0.18 + 0.16 * Math.max(0, stride)],
      fArm: [1.08 - stride * (0.16 + speed * 0.16), 2.0 + stride * 0.08],
      bArm: [0.92 + stride * (0.16 + speed * 0.16), 1.9 - stride * 0.08],
    });
  }

  const breathe = Math.sin(f.animTime * 3) * 0.03;
  return withPose(IDLE, { lean: IDLE.lean + breathe });
}
