import { SHEETS } from "./sheets";
import { statureFactor } from "./stature";
import { preloadBromAssets, drawBromSprite } from "./brom/sprites";
import { BROM_ID } from "./brom/config";
import type { Fighter } from "./fighter";
import { GROUND_Y } from "./types";

const cache: Record<string, HTMLImageElement> = {};

// Recursos exclusivos de Reina del Hielo. Son poses individuales RGBA de 600 px
// de alto, no una hoja de cuadros; se reproducen por fases del movimiento súper.
const ICE_QUEEN_POSES = {
  idle: "/sprites/reina-hielo/01_idle_front.png",
  walk: "/sprites/reina-hielo/03_walk_step.png",
  jump: "/sprites/reina-hielo/04_jump_start.png",
  air: "/sprites/reina-hielo/06_air_dive.png",
  light: "/sprites/reina-hielo/23_low_attack.png",
  kick: "/sprites/reina-hielo/21_kick_pose.png",
  heavy: "/sprites/reina-hielo/13_heavy_ice_slash.png",
  special: "/sprites/reina-hielo/12_spin_ice_slash.png",
  specialStart: "/sprites/reina-hielo/11_ground_ice_sweep.png",
  specialEnd: "/sprites/reina-hielo/15_ice_wave.png",
  guard: "/sprites/reina-hielo/17_frost_seal.png",
  hit: "/sprites/reina-hielo/22_recovery_pose.png",
  knockdown: "/sprites/reina-hielo/06_air_dive.png",
  recover: "/sprites/reina-hielo/22_recovery_pose.png",
} as const;
const ICE_QUEEN_SUPER = [
  "/sprites/reina-hielo/07_cast_ice_bolt.png",
  "/sprites/reina-hielo/09_raise_ice_orb.png",
  "/sprites/reina-hielo/10_ice_prison_ultimate.png",
  "/sprites/reina-hielo/25_final_magic_pose.png",
] as const;
function load(url: string): HTMLImageElement {
  let img = cache[url];
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = url;
    cache[url] = img;
  }
  return img;
}

/** Descarga por adelantado las hojas de los luchadores del combate. */
export function preloadSprites(ids: string[]) {
  for (const id of ids) {
    if (id === BROM_ID) { preloadBromAssets(); continue; }
    const sheet = SHEETS[id];
    if (!sheet) continue;
    load(sheet.url);
    if (sheet.ex) load(sheet.ex.url);
    if (id === "f13") {
      ICE_QUEEN_SUPER.forEach(load);
      Object.values(ICE_QUEEN_POSES).forEach(load);
    }
  }
}

/** Último instante en el aire y comienzo de cada caída. */
const lastAir = new WeakMap<Fighter, number>();
const downAt = new WeakMap<Fighter, number>();

// Poses de preparación/guardia física de las hojas originales. Los cuadros
// 30 y 31 de varios personajes son escudos mágicos, NO una guardia normal.
const PHYSICAL_GUARD: Record<string,number> = {
  f1:30,f3:31,f4:30,f5:0,f6:1,f8:1,f9:1,f11:1,f12:30,
  f13:1,f14:1,f15:30,f16:1,f17:30,f18:26,f19:1,f20:1,
  f21:3,f22:1,f23:1,f24:1,f25:1,f26:1,f30:30,f31:30
};
// Estas hojas usan un salto, un ataque o una rodilla alzada en el slot 20.
// Para agacharse sin atacar se usa la pose neutral y una cadera más baja.
const NEUTRAL_CROUCH = new Set(["f5","f8","f9","f21","f30"]);
const guardFrame=(f:Fighter)=>PHYSICAL_GUARD[f.char.id]??30;
const guardPose=(f:Fighter)=>f.blocking||f.blockStun>0||f.parryWindow>0||f.defense?.type==="shield"||f.defense?.type==="counter";
/** Cuadro de la hoja nueva de Aldric, o -1 para los demás luchadores. */
export function slashFrame(f: Fighter, time: number): number {
  if (!SHEETS[f.char.id]) return -1;
  if (f.ko || f.downTimer > 0) {
    const start = downAt.get(f) ?? time;
    downAt.set(f, start);
    return 34 + Math.min(3, Math.floor(Math.max(0, time - start) * 10));
  }
  downAt.delete(f);
  const sd=SHEETS[f.char.id];
  if(f.bromDizzy) return sd.idle??0;
  if(f.bromCaught) return f.grounded?(sd.idle??0):23;
  if (guardPose(f)) return guardFrame(f);
  if (f.stun > 0 || f.flash > 0) {
    // Reacción visible a cada impacto, sin usar un cuadro de caída
    // cuando el rival está aturdido de pie.
    if (!f.grounded) return 33;
    return f.flash > .035 ? 32 : (sd.idle??0);
  }
  if (f.tauntTime > 0) return SHEETS[f.char.id].taunt ?? SHEETS[f.char.id].idle ?? 0;
  if (f.won) {
    const seq = SHEETS[f.char.id].winAnim;
    return seq ? seq[Math.floor(time * 5) % seq.length] : SHEETS[f.char.id].win ?? 0;
  }
  if (f.roll > 0) return 20;
  const m = f.move;
  if (m) {
    const t = Math.max(0, f.moveTime);
    const part = (k: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(k * n)));
    const startK = t / Math.max(0.01, m.startup);
    const endK = (t - m.startup - m.active) / Math.max(0.01, m.recovery);
    const active=t>=m.startup && t<m.startup+m.active;
    const multi=(m.hits??1)>1 && m.kind==="strike";
    const slice=Math.max(0,(t-m.startup)/Math.max(.001,m.active)*(m.hits??1));
    const attackPhase=multi?slice%1:(t-m.startup)/Math.max(.001,m.active);
    // Rey Dorado y otros personajes con atlas dedicado muestran secuencias
    // separadas para el poder de puños y el poder de patadas.
    const physicalFrames = m.id === `${f.char.id}-p` ? sd.physicalPunch
      : m.id === `${f.char.id}-k` ? sd.physicalKick
      : undefined;
    if (physicalFrames?.length) {
      if (t < m.startup) return physicalFrames[0];
      if (t <= m.startup + m.active) return multi ? (attackPhase>.64?physicalFrames[0]:physicalFrames[Math.min(physicalFrames.length-1,1+part(attackPhase,2))]) : physicalFrames[1 + part((t - m.startup) / Math.max(0.01, m.active), 2)];
      return physicalFrames[physicalFrames.length - 1];
    }
    // Todo golpe aéreo se anima incluso si el personaje está en salto.
    if(multi&&active){
      const ready=attackPhase>.64;
      if(m.button==="kick") return ready?26:28;
      if(m.button==="super" && Math.floor(slice)%3===2) return ready?26:28;
      return ready?1:4+part(attackPhase,3);
    }
    if (m.button === "super" && sd.sup) {
      // Transformación: aura, alas y forma final (en la hoja extra si existe).
      const off = sd.ex ? 100 : 0;
      if (t < m.startup) return off + sd.sup[0];
      const a = (t - m.startup) / Math.max(0.01, m.active);
      return off + (t <= m.startup + m.active && a < 0.5 ? sd.sup[1] : sd.sup[2]);
    }
    if (m.motion && m.button !== "super" && sd.spec) {
      if (t < m.startup) return sd.spec[0];
      if (t <= m.startup + m.active) return sd.spec[1 + part((t - m.startup) / Math.max(0.01, m.active), 2)];
      return sd.spec[3];
    }
    if (m.button === "kick") {
      if (t < m.startup) return 26 + part(startK, 2);
      return t <= m.startup + m.active ? 28 : 29;
    }
    if (t < m.startup) return part(startK, 4);
    if (t <= m.startup + m.active) return 4 + part((t - m.startup) / Math.max(0.01, m.active), 4);
    return 8 + part(endK, 4);
  }
  if (!f.grounded) {
    lastAir.set(f, time);
    return f.vy < -450 ? 21 : f.vy < -150 ? 22 : f.vy < 180 ? 23 : 24;
  }
  if (f.crouching) return NEUTRAL_CROUCH.has(f.char.id)?sd.idle??0:20;
  if (time - (lastAir.get(f) ?? -1) < 0.12) return 25;
  if (f.dash > 0 || Math.abs(f.vx) > 18) {
    // Al retroceder, el ciclo de pasos se reproduce al revés.
    const i = Math.floor(time * (f.dash > 0 ? 18 : 11)) % 8;
    return 12 + (f.vx * f.facing < 0 ? 7 - i : i);
  }
  const idle = SHEETS[f.char.id].idle;
  if (idle !== undefined) return idle;
  return [0, 1, 0, 11][Math.floor(time * 4) % 4];
}

/**
 * Dibuja a Aldric, Brom y Vel con sus hojas de animación. Devuelve false para el
 * resto del elenco o mientras la hoja no está lista, y se usa el modelo 3D.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  time: number,
  reflection: boolean,
  lost = false,
): boolean {
  // f2 nunca puede entrar en el atlas general ni caer al cuerpo genérico.
  if (f.char.id === BROM_ID) {
    drawBromSprite(ctx, f, time, reflection, lost);
    return true;
  }
  const sheet = SHEETS[f.char.id];
  const img = sheet ? load(sheet.url) : undefined;
  if (!sheet || !img || !img.complete || img.naturalWidth === 0) return false;

  // Súper híbrido exclusivo de Reina del Hielo: preparación, orbe, prisión
  // cristalina y pose final. Si un PNG aún carga, se conserva el sprite normal.
  if (f.char.id === "f13" && f.move?.button === "super" && !f.blocking && !f.bromDizzy) {
    const move = f.move;
    const elapsed = Math.max(0, f.moveTime);
    const activeStart = move.startup;
    const activeEnd = move.startup + move.active;
    const phase = elapsed < activeStart
      ? 0
      : elapsed < activeEnd
        ? (elapsed < activeStart + move.active * 0.42 ? 1 : 2)
        : 3;
    const iceImage = load(ICE_QUEEN_SUPER[phase]);
    if (iceImage.complete && iceImage.naturalWidth > 0) {
      const scale = 0.26 * statureFactor(f.char);
      const w = iceImage.naturalWidth * (600 / iceImage.naturalHeight) * scale;
      const h = 600 * scale;
      if (!reflection) {
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.beginPath();
        ctx.ellipse(f.x, GROUND_Y + 2, Math.max(22, w * 0.22), 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.facing, 1);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(iceImage, -w / 2, -h, w, h);
      if (f.flash > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(0.3, f.flash * 1.5);
        ctx.drawImage(iceImage, -w / 2, -h, w, h);
      }
      ctx.restore();
      return true;
    }
  }

  // Fase 2 del piloto: poses PNG para locomoción y ataques básicos de f13.
  // Se mantiene el atlas original como fallback mientras cada recurso carga.
  if (f.char.id === "f13" && f.move?.button !== "super" && !f.crouching && !guardPose(f)) {
    const move = f.move;
    let poseUrl: string | undefined;
    if (f.bromDizzy || (f.bromCaught && f.downTimer<=0)) {
      poseUrl=f.grounded?ICE_QUEEN_POSES.idle:ICE_QUEEN_POSES.air;
    } else if (f.won) {
      poseUrl = ICE_QUEEN_SUPER[3];
    } else if (f.ko || f.downTimer > 0) {
      poseUrl = ICE_QUEEN_POSES.knockdown;
    } else if (move) {
      const t = Math.max(0, f.moveTime);
      const startup = Math.max(0.01, move.startup);
      const activeEnd = move.startup + move.active;
      if (move.button === "kick") {
        poseUrl = t < startup || t>=activeEnd ? ICE_QUEEN_POSES.light : ICE_QUEEN_POSES.kick;
      } else if (move.motion) {
        poseUrl = t < startup
          ? ICE_QUEEN_POSES.specialStart
          : t < activeEnd
            ? ICE_QUEEN_POSES.special
            : ICE_QUEEN_POSES.specialEnd;
      } else if (move.button === "punch") {
        poseUrl = t < startup || t>=activeEnd ? ICE_QUEEN_POSES.light : ICE_QUEEN_POSES.heavy;
      } else {
        poseUrl = t < startup || t>=activeEnd ? ICE_QUEEN_POSES.light : ICE_QUEEN_POSES.heavy;
      }
    } else if (!f.grounded) {
      poseUrl = f.vy < 0 ? ICE_QUEEN_POSES.jump : ICE_QUEEN_POSES.air;
    } else if (f.downTimer > 0) {
      poseUrl = ICE_QUEEN_POSES.knockdown;
    } else if (f.blocking) {
      poseUrl = ICE_QUEEN_POSES.guard;
    } else if (f.stun > 0 || f.blockStun > 0 || f.flash > 0) {
      poseUrl = ICE_QUEEN_POSES.hit;
    } else if (f.dash > 0 || Math.abs(f.vx) > 18) {
      poseUrl = ICE_QUEEN_POSES.walk;
    } else {
      poseUrl = ICE_QUEEN_POSES.idle;
    }
    if (poseUrl) {
      const pose = load(poseUrl);
      if (pose.complete && pose.naturalWidth > 0) {
        const scale = 0.26 * statureFactor(f.char);
        const w = pose.naturalWidth * (600 / pose.naturalHeight) * scale;
        const h = 600 * scale;
        if (!reflection) {
          ctx.save();
          const air = Math.max(0, GROUND_Y - f.y);
          ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.42 - air * 0.002)})`;
          ctx.beginPath();
          ctx.ellipse(f.x, GROUND_Y + 2, Math.max(22, w * 0.2), 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(f.facing, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        if(f.bromDizzy)ctx.rotate(Math.sin(time*8)*.035);
        else if(f.bromCaught&&f.flash>0)ctx.rotate(-.10*(f.flash/.12));
        ctx.drawImage(pose, -w / 2, -h, w, h);
        if (f.flash > 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(0.3, f.flash * 1.5);
          ctx.drawImage(pose, -w / 2, -h, w, h);
        }
        ctx.restore();
        return true;
      }
    }
  }

  let extra = slashFrame(f, time);
  const chosen=extra;
  const exImg = sheet.ex ? load(sheet.ex.url) : undefined;
  const isEx = extra >= 100 && !!exImg && exImg.complete && exImg.naturalWidth > 0;
  if (extra >= 100 && !isEx) extra = 0;
  const fi = isEx ? extra - 100 : extra;
  const [bx, by, bw, bh] = isEx ? sheet.ex!.frames[fi] : sheet.frames[fi];
  const footX = isEx ? sheet.ex!.foot[fi] : sheet.foot[fi];
  const srcImg = isEx ? exImg! : img;
  const idleIndex=sheet.idle??0;
  const idleH=sheet.frames[idleIndex][3];
  const idleScale=.68*statureFactor(f.char)*(sheet.mult[idleIndex]??1);
  const standingH=f.char.id==="f13"?600*.26*statureFactor(f.char):idleH*idleScale;
  const nominal=f.char.id==="f13"?standingH/idleH:.68*statureFactor(f.char)*(sheet.mult[fi]??sheet.mult[idleIndex]??1);
  // La hoja extra se calibra contra la talla individual de reposo,
  // en vez de usar el multiplicador de la transformación antigua.
  const scale=isEx?standingH/bh:(f.move?.button==="super"?Math.min(nominal,standingH/bh):nominal);
  const drawW=bw*scale, drawH=bh*scale;
  const lowPose=f.grounded&&f.crouching&&!f.ko&&f.downTimer<=0;
  const crouchH=lowPose?Math.min(drawH,standingH*.72):drawH;

  // Animación procedural: da peso e inercia a las poses dibujadas.
  const air = Math.max(0, GROUND_Y - f.y);
  const lying = f.ko || f.downTimer > 0;
  const moving = f.grounded && !f.move && !lying && Math.abs(f.vx) > 18;
  const forward = Math.sign(f.vx) * f.facing;
  const step = Math.sin(time * (f.dash > 0 ? 24 : 15));
  let dx = 0, dy = 0, rot = 0, sx2 = 1, sy2 = 1;
  if (f.bromDizzy) { dx=Math.sin(time*11)*2; rot=Math.sin(time*8)*.04; }
  else if(f.bromCaught&&f.downTimer<=0){dx=-6*(f.flash/.12);rot=-.10*(f.flash/.12);}
  else if ((f.stun > 0 || f.flash > 0) && !f.blocking && chosen >= 0) {
    dx = -8;
  } else if ((f.stun > 0 || f.flash > 0) && !f.blocking && !(f.blockStun>0)) {
    dx = -10 - f.flash * 30;
    rot = -0.12;
  } else if (f.roll > 0) {
    rot = (1 - f.roll / 0.4) * Math.PI * 2;
  } else if (f.move && !lying && chosen < 0) {
    const m = f.move;
    const t = Math.max(0, f.moveTime);
    if (t < m.startup) {
      const k = t / Math.max(0.01, m.startup); // toma impulso
      dx = -12 * k; rot = -0.1 * k; sy2 = 1 - 0.04 * k;
    } else {
      const k = Math.max(0, 1 - (t - m.startup) / Math.max(0.05, m.active + m.recovery)); // estocada y regreso
      dx = 30 * k; rot = 0.12 * k; sx2 = 1 + 0.07 * k; sy2 = 1 - 0.03 * k;
    }
  } else if (!f.grounded && chosen < 0) {
    rot = Math.max(-0.16, Math.min(0.16, f.vy * 0.00018 + forward * 0.08));
    sy2 = 1 + Math.min(0.08, Math.abs(f.vy) * 0.00008);
    sx2 = 2 - sy2;
  } else if (moving && (chosen < 0 || sheet.bob)) {
    dy = -Math.abs(step) * 6;
    rot = forward * 0.07 + step * 0.025;
    sy2 = 1;
  } else if (!lying) {
    sy2 = 1;
    sx2 = 1;
    rot = Math.sin(time * 1.6) * 0.012;
  }

  if (!reflection) {
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.45 - air * 0.002)})`;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 2, Math.max(22, 52 - air * 0.15), 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  ctx.translate(dx, dy);
  if (f.roll > 0) {
    ctx.translate(0, -drawH * 0.45);
    ctx.rotate(rot);
    ctx.translate(0, drawH * 0.45);
  } else ctx.rotate(rot);
  ctx.scale(sx2, sy2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const left = -footX * scale;
  const paint = (offset: number) => {
    if(crouchH<drawH-.1){
      // Bajar las caderas sin deformar cabeza ni brazos: se acortan
      // únicamente las franjas inferiores cuando no hay un cuadro bajo.
      const split=Math.round(bh*.51), upper=split*scale;
      const lower=Math.max(4,crouchH-upper);
      ctx.drawImage(srcImg,bx,by+split,bw,bh-split,left+offset,-lower,drawW,lower);
      ctx.drawImage(srcImg,bx,by,bw,split,left+offset,-lower-upper,drawW,upper);
    }else ctx.drawImage(srcImg,bx,by,bw,bh,left+offset,-drawH,drawW,drawH);
  };

  // Estela al atacar o correr.
  if (!reflection && (f.dash > 0 || (f.move && f.moveTime >= f.move.startup && f.moveTime <= f.move.startup + f.move.active))) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.09;
    paint(-21);
    ctx.globalAlpha = alpha * 0.14;
    paint(-10);
    ctx.globalAlpha = alpha;
  }
  paint(0);

  // Destello corto al recibir un impacto, solo sobre la silueta.
  if (!reflection && f.flash > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(0.3, f.flash * 1.5);
    paint(0);
  }
  ctx.restore();
  return true;
}

