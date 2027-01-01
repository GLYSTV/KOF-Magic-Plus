import type { Pose } from "./pose";

export interface V {
  x: number;
  y: number;
}

export const TORSO = 48;
export const THIGH = 30;
export const SHIN = 29;
export const UARM = 22;
export const FARM = 21;

export interface Joints {
  hip: V;
  neck: V;
  head: V;
  fSh: V;
  bSh: V;
  fEl: V;
  bEl: V;
  fHand: V;
  bHand: V;
  fHip: V;
  bHip: V;
  fKnee: V;
  bKnee: V;
  fFoot: V;
  bFoot: V;
}

/** Normaliza datos de pose antes de la cinemática para impedir que un valor no finito
 * o fuera de rango contamine todas las articulaciones y el renderizado. */
function finiteAngle(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(-Math.PI * 2, Math.min(Math.PI * 2, value));
}

function safePose(pose: Pose): Pose {
  return {
    lean: finiteAngle(pose.lean, 0),
    dip: Number.isFinite(pose.dip) ? Math.max(-100, Math.min(100, pose.dip)) : 0,
    head: finiteAngle(pose.head, 0),
    fArm: [finiteAngle(pose.fArm?.[0], 1.15), finiteAngle(pose.fArm?.[1], 2.3)],
    bArm: [finiteAngle(pose.bArm?.[0], 0.8), finiteAngle(pose.bArm?.[1], 2.0)],
    fLeg: [finiteAngle(pose.fLeg?.[0], 0.12), finiteAngle(pose.fLeg?.[1], 0.02)],
    bLeg: [finiteAngle(pose.bLeg?.[0], -0.18), finiteAngle(pose.bLeg?.[1], -0.05)],
  };
}

function polar(p: V, len: number, a: number): V {
  return { x: p.x + Math.sin(a) * len, y: p.y + Math.cos(a) * len };
}

/** Cinemática directa del esqueleto. Con `grounded` el pie más bajo queda en y = 0. */
export function solve(pose: Pose, grounded: boolean): Joints {
  pose = safePose(pose);
  const hip = { x: 0, y: -60 + pose.dip };
  const neck = polar(hip, TORSO, Math.PI - pose.lean);
  const head = polar(neck, 19, Math.PI - (pose.lean + pose.head));
  const fSh = { x: neck.x + 3, y: neck.y + 5 };
  const bSh = { x: neck.x - 3, y: neck.y + 5 };
  const fHip = { x: hip.x + 5, y: hip.y };
  const bHip = { x: hip.x - 5, y: hip.y };
  const fEl = polar(fSh, UARM, pose.fArm[0]);
  const fHand = polar(fEl, FARM, pose.fArm[1]);
  const bEl = polar(bSh, UARM, pose.bArm[0]);
  const bHand = polar(bEl, FARM, pose.bArm[1]);
  const fKnee = polar(fHip, THIGH, pose.fLeg[0]);
  const fFoot = polar(fKnee, SHIN, pose.fLeg[1]);
  const bKnee = polar(bHip, THIGH, pose.bLeg[0]);
  const bFoot = polar(bKnee, SHIN, pose.bLeg[1]);
  const off = grounded ? -Math.max(fFoot.y, bFoot.y) : 0;
  const s = (p: V): V => ({ x: p.x, y: p.y + off });
  return {
    hip: s(hip),
    neck: s(neck),
    head: s(head),
    fSh: s(fSh),
    bSh: s(bSh),
    fEl: s(fEl),
    bEl: s(bEl),
    fHand: s(fHand),
    bHand: s(bHand),
    fHip: s(fHip),
    bHip: s(bHip),
    fKnee: s(fKnee),
    bKnee: s(bKnee),
    fFoot: s(fFoot),
    bFoot: s(bFoot),
  };
}
