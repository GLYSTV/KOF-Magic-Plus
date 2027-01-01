import { motionActing } from "./airActing";
import { defenseShear } from "./defenseArt";
import { anchoredStrike, strikeShear } from "./strikeArt";
import { gaitFrame, gaitPhase } from "./locomotionArt";
import { releaseBossPartCache } from "./bossArtCache";
import { ceremonyFrame, ceremonyShear, type RoundActing } from "./roundActing";
import { attackActing } from "./actionMotion";
import { reducedEffects } from "./comfort";
import { getQuality } from "./quality";
import { motionProfile, isRosterArtId } from "./rosterPresentation";
import { cinematicEnabled, applyPoseLean, prepareCinematicPortraits, releaseCinematicPortraits } from "./cinematicVisual";
import { spriteSampling } from "./animeVisual";
import { fighterArt, releaseFighterArt } from "./animeFighterArt";
import { ALDRIC_ID, isAldricPower } from "./aldric/config";
import { SHEETS } from "./sheets";
import { drawArticulatedKick, hasArticulatedKick, guardArtwork, releaseLimbPoses, prepareLimbPoses } from "./limbPose";
import { cleanFrame, releaseCleanFrames } from "./frameCleanup";
import { statureFactor } from "./stature";
import { preloadBromAssets, prepareBromArt, drawBromSprite, releaseBromAssets } from "./brom/sprites";
import { BROM_ID } from "./brom/config";
import type { Fighter } from "./fighter";
import { GROUND_Y } from "./types";

const cache: Record<string, HTMLImageElement> = {};
let preparation = 0;
export function releaseSprites(){
  preparation++;
  for(const url of Object.keys(cache))delete cache[url];
  releaseBossPartCache();releaseCinematicPortraits();releaseFighterArt();releaseCleanFrames();releaseLimbPoses();releaseBromAssets();
}
export function spriteCacheEntries(){return Object.keys(cache).length;}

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
  prepareCinematicPortraits(ids);
  for (const id of ids) {
    if (id === BROM_ID) { preloadBromAssets(); continue; }
    const sheet = SHEETS[id];
    if (!sheet) continue;
    load(sheet.url);
    if (sheet.ex) load(sheet.ex.url);

  }
}

const pausa = () => new Promise<void>((ok) => setTimeout(ok, 0));

/** Descarga, decodifica y recorta las hojas antes de pelear: así nadie aparece
 *  pequeño mientras carga ni hay tirones al usar una pose por primera vez. */
export async function prepareSprites(ids: string[], onProgress: (p: number) => void) {
  const token=++preparation;
  preloadSprites(ids);
  const list = [...new Set(ids)];
  let done = 0;
  for (const id of list) {
    if(token!==preparation)return;
    const sheet = SHEETS[id];
    if (id === BROM_ID) await prepareBromArt(()=>token===preparation);
    if (sheet && id !== BROM_ID) {
      for (const atlas of [sheet, sheet.ex]) {
        if (!atlas) continue;
        const img = load(atlas.url);
        try { await img.decode(); } catch { continue; }
        // Prioritize frequent poses; less common poses are cached on demand.
        const hot = getQuality()==="low" ? [...new Set([sheet.idle??0,1,3,6,12,13,14,15,16,17,18,19,20,23,26,27,28,30,32,33,34])] : atlas.frames.map((_,i)=>i);
        for (const i of hot) {
          if(i>=atlas.frames.length)continue;
          if(token!==preparation)return;
          const [x, y, w, h] = atlas.frames[i];
          const cut = cleanFrame(img, x, y, w, h);
          const common=atlas===sheet&&[sheet.idle??0,1,3,6,12,13,14,15,16,17,18,19,26,27,30].includes(i);
          if ((id===ALDRIC_ID&&getQuality()!=="low")||common&&(id===ALDRIC_ID||isRosterArtId(id))) fighterArt(id, cut);
          if (i % 3 === 2) await pausa();
        }
        if(token!==preparation)return;
        if(atlas===sheet)prepareLimbPoses(id,img,sheet.frames[sheet.idle??0]);
      }
    }
    if(token!==preparation)return;
    onProgress(++done / list.length);
  }
}

/** Último instante en el aire y comienzo de cada caída. */
const lastAir = new WeakMap<Fighter, number>();
const downAt = new WeakMap<Fighter, number>();

// Poses de preparación/guardia física de las hojas originales. Los cuadros
// 30 y 31 de varios personajes son escudos mágicos, NO una guardia normal.
const PHYSICAL_GUARD: Record<string,number> = {
  f1:30,f3:31,f4:30,f5:30,f6:1,f8:1,f9:1,f11:30,f12:30,
  f13:30,f14:1,f15:30,f16:30,f17:30,f18:1,f19:1,f20:1,
  f21:30,f22:1,f23:1,f24:1,f25:1,f26:40,f30:30,f31:30
};
// Estas hojas usan un salto, un ataque o una rodilla alzada en el slot 20.
// Para agacharse sin atacar se usa la pose neutral y una cadera más baja.
const NEUTRAL_CROUCH = new Set(["f9","f21"]);
const guardFrame=(f:Fighter)=>PHYSICAL_GUARD[f.char.id]??30;
const guardPose=(f:Fighter)=>f.blocking||f.blockStun>0||f.parryWindow>0||f.defense?.type==="shield"||f.defense?.type==="counter";
/** Cuadro de la hoja nueva de Aldric, o -1 para los demás luchadores. */
export function slashFrame(f: Fighter, time: number, acting?:RoundActing): number {
  if (!SHEETS[f.char.id]) return -1;
  if(acting)return ceremonyFrame(f.char.id,SHEETS[f.char.id],acting,f.grounded);
  if (f.ko || f.downTimer > 0) {
    const start = downAt.get(f) ?? time;
    downAt.set(f, start);
    return 34 + Math.min(3, Math.floor(Math.max(0, time - start) * 10));
  }
  downAt.delete(f);
  const sd=SHEETS[f.char.id];
  if(f.bromDizzy) return sd.idle??0;
  if(f.bromCaught||f.aldricCaught) return f.grounded?(f.flash>.035?32:(sd.idle??0)):33;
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
  if (f.roll > 0) return motionActing(f)?.kind==="roll"&&NEUTRAL_CROUCH.has(f.char.id)?sd.idle??0:20;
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
      if (t <= m.startup + m.active) return multi ? (attackPhase>.64?physicalFrames[0]:physicalFrames[Math.min(physicalFrames.length-1,1+part(attackPhase,2))]) : physicalFrames[Math.min(physicalFrames.length-1,1 + part((t - m.startup) / Math.max(0.01, m.active), 2))];
      return physicalFrames[physicalFrames.length - 1];
    }
    // Todo golpe aéreo se anima incluso si el personaje está en salto.
    if(multi&&active){
      const ready=attackPhase>.64;
      if(m.button==="kick") return ready?26:28;
      if(m.button==="super" && Math.floor(slice)%3===2) return ready?26:28;
      return ready?1:4+part(attackPhase,3);
    }
    if(f.char.id===ALDRIC_ID && isAldricPower(m.id) && f.transTime<=0){
      const frames=sd.spec??[1,4,6,0];
      return t<m.startup?frames[0]:t<m.startup+m.active?frames[2]:frames[3];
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
    const heavy=/heavy|hook|overhead|blowback|sweep/i.test(m.id);
    if (m.button === "kick") {
      if (t < m.startup) return startK<.45?sd.idle??0:26;
      if (t <= m.startup + m.active) return heavy||["f31","f1","f3","f4","f6","f18"].includes(f.char.id)?28:27;
      return endK<.4?26:sd.idle??0;
    }
    if (t < m.startup) return startK<.35?sd.idle??0:1;
    if (t <= m.startup + m.active) return heavy?6:f.char.id==="f30"?4:3;
    return endK<.45?1:sd.idle??0;
  }
  if (!f.grounded) {
    lastAir.set(f, time);
    return f.vy < -450 ? 21 : f.vy < -150 ? 22 : f.vy < 180 ? 23 : 24;
  }
  if (f.crouching) return NEUTRAL_CROUCH.has(f.char.id)?sd.idle??0:20;
  if (motionActing(f)?.kind==="land" || ((!cinematicEnabled()||reducedEffects()) && time - (lastAir.get(f) ?? -1) < 0.12)) return 25;
  if (f.dash > 0 || Math.abs(f.vx) > 18) {
    // Al retroceder, el ciclo de pasos se reproduce al revés.
    const upgraded=cinematicEnabled()&&isRosterArtId(f.char.id);
    if(cinematicEnabled()&&!reducedEffects())return 12+gaitFrame(f,8);
    const speed=upgraded?motionProfile(f.char.id).cadence:1;
    const hz=(f.dash>0?18:upgraded&&f.running?16:11)*speed;
    const i = Math.floor(time * hz) % 8;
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
  acting?:RoundActing,
): boolean {
  // f2 nunca puede entrar en el atlas general ni caer al cuerpo genérico.
  if (f.char.id === BROM_ID) {
    drawBromSprite(ctx, f, time, reflection, lost, acting);
    return true;
  }
  const sheet = SHEETS[f.char.id];
  const img = sheet ? load(sheet.url) : undefined;
  if (!sheet || !img || !img.complete || img.naturalWidth === 0) return false;

  let extra = slashFrame(f, time, acting);
  const exImg = sheet.ex ? load(sheet.ex.url) : undefined;
  let isEx = extra >= 100 && !!exImg && exImg.complete && exImg.naturalWidth > 0;
  if (extra >= 100 && !isEx) extra = 0;
  let fi = isEx ? extra - 100 : extra;
  // A corrupted/outdated sequence must never index outside an atlas. Fall back
  // to the fighter's known idle frame instead of passing undefined to drawImage.
  const selectedFrames = isEx ? sheet.ex!.frames : sheet.frames;
  const selectedFeet = isEx ? sheet.ex!.foot : sheet.foot;
  const frameFits = (frame: number[] | undefined, source: HTMLImageElement) =>
    !!frame && frame.length === 4 && frame.every(Number.isFinite) &&
    frame[0] >= 0 && frame[1] >= 0 && frame[2] > 0 && frame[3] > 0 &&
    frame[0] + frame[2] <= source.naturalWidth && frame[1] + frame[3] <= source.naturalHeight;
  const idleIndex = sheet.idle !== undefined ? sheet.idle : 0;
  const idleFrame = sheet.frames[idleIndex];
  // A valid index is not enough: stale crop coordinates can still exceed the
  // decoded image and make Canvas throw IndexSizeError. Never draw such a crop.
  if (!frameFits(idleFrame, img) || !Number.isFinite(sheet.foot[idleIndex])) return false;
  if (!frameFits(selectedFrames[fi], isEx ? exImg! : img) || !Number.isFinite(selectedFeet[fi])) {
    isEx = false;
    extra = 0;
    fi = idleIndex;
  }
  const [rawX, rawY, bw, rawH] = isEx ? sheet.ex!.frames[fi] : sheet.frames[fi];
  const footX = isEx ? sheet.ex!.foot[fi] : sheet.foot[fi];
  const srcImg = isEx ? exImg! : img;
  const [ix,iy,iw,ih] = idleFrame;
  const base=cleanFrame(img,ix,iy,iw,ih);
  const idleH=base.bottom-base.top;
  const cut=cleanFrame(srcImg,rawX,rawY,bw,rawH);
  const art=fighterArt(f.char.id,cut);
  const bx=art.x,by=art.y+cut.top,bh=cut.bottom-cut.top;
  const idleScale=.68*statureFactor(f.char)*(sheet.mult[idleIndex]??1);
  const standingH=idleH*idleScale;
  const nominal=.68*statureFactor(f.char)*(sheet.mult[fi]??sheet.mult[idleIndex]??1);
  // La hoja extra se calibra contra la talla individual de reposo,
  // en vez de usar el multiplicador de la transformación antigua.
  const scale=isEx?standingH/bh:(acting&&acting.kind!=="defeat"||f.move?.button==="super"?Math.min(nominal,standingH/bh):nominal);
  const drawW=bw*scale, drawH=bh*scale;
  const planted=!acting&&!reflection&&anchoredStrike(f);
  const brace=!acting&&!reflection?defenseShear(f):null;
  const motion=!acting?motionActing(f):null;
  const lowPose=!acting&&f.grounded&&f.crouching&&!f.ko&&f.downTimer<=0;
  const syntheticLow=lowPose&&(guardPose(f)||NEUTRAL_CROUCH.has(f.char.id))&&!f.move;
  const lowAttack=cinematicEnabled()&&isRosterArtId(f.char.id)&&lowPose&&f.move?.stance==="crouch"&&f.move.button!=="super";
  // No volver a aplastar los cuadros de agachado ya dibujados.
  const crouchH=motion?.dip?Math.min(drawH,Math.max(drawH*(1-motion.dip),standingH*.72)):syntheticLow?Math.min(drawH*.88,Math.max(drawH*.78,standingH*.78)):lowAttack?Math.min(drawH,standingH*.80):drawH;

  // Animación procedural: da peso e inercia a las poses dibujadas.
  const air = Math.max(0, GROUND_Y - f.y);
  const lying = f.ko || f.downTimer > 0;
  const moving = f.grounded && !f.move && !lying && Math.abs(f.vx) > 18;
  const forward = Math.sign(f.vx) * f.facing;
  const step = Math.sin(cinematicEnabled()&&!reducedEffects()?gaitPhase(f)*Math.PI*2:time * (f.dash > 0 ? 24 : 15));
  let dx = 0, dy = 0, rot = 0, sx2 = 1, sy2 = 1;
  if(acting||brace!==null||motion){rot=0;}
  else if (f.bromDizzy) { dx=Math.sin(time*11)*2; rot=Math.sin(time*8)*.04; }
  else if(f.aldricCaught&&f.downTimer<=0){const recoil=Math.min(1,f.flash/.105);dx=f.aldricRecoil*8*recoil;rot=(f.grounded?0:-.15)+f.aldricRecoil*.16*recoil;}
  else if(f.bromCaught&&f.downTimer<=0){const recoil=Math.min(1,f.flash/.12);dx=-8*recoil;rot=-(f.grounded?.11*recoil:.19+.10*recoil);}
  else if ((f.stun > 0 || f.flash > 0) && !f.blocking && chosen >= 0) {
    dx = -8;
  } else if ((f.stun > 0 || f.flash > 0) && !f.blocking && !(f.blockStun>0)) {
    dx = -10 - f.flash * 30;
    rot = -0.12;
  } else if (f.roll > 0) {
    rot = (1 - f.roll / 0.4) * Math.PI * 2;
  } else if (f.move && !lying && !guardPose(f)) {
    const m = f.move;
    const t = Math.max(0, f.moveTime);
    // Anticipación, extensión y retirada en cada golpe (también en combos).
    // Solo desplazamiento/inclinación: jamás aumentar la talla.
    const identity=cinematicEnabled()?motionProfile(f.char.id):null;
    if(identity&&!f.bromCaught&&!f.aldricCaught&&!f.bromCinematicPose&&!reducedEffects()){
      dx=planted?0:attackActing(f.char.id,m,t).offset;rot=0;
    }else if(identity){dx=0;rot=0;}else {
    const weight=1;
    if(t<m.startup){
      const k=t/Math.max(.01,m.startup);dx=-5*Math.sin(k*Math.PI/2)*weight;rot=-.045*k*weight;
    }else if(t<m.startup+m.active){
      const k=(t-m.startup)/Math.max(.01,m.active);
      const phase=(k*(m.hits??1))%1;
      const pulse=Math.sin(Math.PI*Math.min(1,phase/.78));
      // Each physical style contributes only to position and rotation, not stature.
      dx=(-5*(1-k)+(m.button==="kick"?11:8)*pulse)*weight;
      rot=(-.045*(1-k)+(m.button==="kick"?-.05:.065)*pulse)*weight;
    }else{
      const k=Math.max(0,1-(t-m.startup-m.active)/Math.max(.01,m.recovery));
      const ease=k*k*(3-2*k);dx=4*ease*weight;rot=.02*ease;
    }
    }
  } else if (!f.grounded && chosen < 0) {
    rot = Math.max(-0.16, Math.min(0.16, f.vy * 0.00018 + forward * 0.08));
    sy2 = cinematicEnabled()?1:1 + Math.min(0.08, Math.abs(f.vy) * 0.00008);
    sx2 = 2 - sy2;
  } else if (moving && (chosen < 0 || sheet.bob)) {
    dy = -Math.abs(step) * 6;
    rot = forward * 0.07 + step * 0.025;
    sy2 = 1;
  } else if (guardPose(f)) {
    rot=-.045;dx=-3;
  } else if (!lying && !lowPose) {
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
  if (!reflection) {if(acting)ctx.transform(1,0,ceremonyShear(f.char.id,acting),1,0,0);else if(brace!==null)ctx.transform(1,0,brace,1,0,0);else if(planted)ctx.transform(1,0,strikeShear(f,drawH),1,0,0);else if(motion)ctx.transform(1,0,motion.shear,1,0,0);else applyPoseLean(ctx,f,time);}
  if (!acting&&f.roll > 0&&!motion) {
    ctx.translate(0, -drawH * 0.45);
    ctx.rotate(rot);
    ctx.translate(0, drawH * 0.45);
  } else ctx.rotate(rot);
  ctx.scale(sx2, sy2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = spriteSampling();
  const left = -footX * scale;
  const paint = (offset: number) => {
    if(!acting&&guardPose(f)&&!lying){
      const art=guardArtwork(f.char.id,img,sheet.frames[idleIndex]);
      if(art){
        const w=art.width*idleScale,h=art.height*idleScale;
        const x=-sheet.foot[idleIndex]*idleScale+offset;
        if(lowPose){
          const split=Math.round(art.height*.52),top=split*idleScale,lo=(art.height-split)*idleScale*.62;
          ctx.drawImage(art,0,split,art.width,art.height-split,x,-lo,w,lo);
          ctx.drawImage(art,0,0,art.width,split,x,-lo-top,w,top);
        }else ctx.drawImage(art,x,-h,w,h);
        return;
      }
    }
    if(!guardPose(f)&&!lying&&f.stun<=0&&!acting&&hasArticulatedKick(f.char.id)&&f.move?.button==="kick"){
      ctx.save();ctx.translate(offset,0);
      const drawn=drawArticulatedKick(ctx,f,img,sheet.frames[idleIndex],sheet.foot[idleIndex],idleScale);
      ctx.restore();if(drawn)return;
    }
    if(crouchH<drawH-.1){
      // Flexión progresiva a partir de la cintura, sin aplastar el torso.
      const split=Math.round(bh*.51),upper=split*scale;
      const lower=Math.max(4,crouchH-upper);
      const actualH=upper+lower;
      ctx.drawImage(art.image,bx,by,bw,split,left+offset,-actualH,drawW,upper);
      const strips=8;
      for(let i=0;i<strips;i++){
        const a=Math.round((bh-split)*i/strips),b=Math.round((bh-split)*(i+1)/strips);
        if(b<=a)continue;
        const u=a/(bh-split),v=b/(bh-split);
        const shift=4*Math.sin(u*Math.PI);
        ctx.drawImage(art.image,bx,by+split+a,bw,b-a,left+offset+shift,-lower+u*lower,drawW,(v-u)*lower+.2);
      }
    }else ctx.drawImage(art.image,bx,by,bw,bh,left+offset,-drawH,drawW,drawH);
  };

  // El cuerpo del golpe debe ser legible. Solo desplazamientos evasivos y carrera dejan estela.
  if(!acting&&!reflection&&(f.dash>0||motion?.kind==="roll")&&!f.move&&!reducedEffects()){
    const alpha=ctx.globalAlpha;
    if(cinematicEnabled()&&(isRosterArtId(f.char.id)||motion?.kind==="roll"||motion?.kind==="dodge")){
      // The trail follows true displacement, including a retreating dodge.
      const dir=Math.sign((f.vx||(motion?.kind==="roll"?f.rollVx:f.dashVx))*f.facing)||1;
      const trails=getQuality()==="high"?2:1;
      for(let i=trails;i>=1;i--){ctx.globalAlpha=alpha*(i===1?.13:.055);paint(-dir*(11+i*7));}
    }else{ctx.globalAlpha=alpha*.10;paint(-12);}
    ctx.globalAlpha=alpha;
  }
  paint(0);

  // Destello corto al recibir un impacto, solo sobre la silueta.
  if (!acting && !reflection && f.flash > 0 && !reducedEffects()) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(0.3, f.flash * 1.5);
    paint(0);
  }
  ctx.restore();
  return true;
}

