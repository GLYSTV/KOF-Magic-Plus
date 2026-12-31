import { gaitPhase } from "./locomotionArt";
import { bossArtProfile, drawBossPortrait } from "./bossArt";
// Fases 65–72: presentation only. No writes to a Fighter or FightEngine.
import { reducedEffects } from "./comfort";
import { animeEnabled } from "./animeVisual";
import type { Fighter } from "./fighter";
import { getQuality } from "./quality";
import { WIDTH } from "./types";
import { motionProfile, isRosterArtId, presentationOf, ELEMENT_COLORS } from "./rosterPresentation";
import { drawElementAccent } from "./rosterEffects";
import portraitf1 from "./f1_portrait.webp";
import portraitf2 from "./f2_portrait.webp";
import portraitf3 from "./f3_portrait.webp";
import portraitf4 from "./f4_portrait.webp";
import portraitf5 from "./f5_portrait.webp";
import portraitf6 from "./f6_portrait.webp";
import portraitf8 from "./f8_portrait.webp";
import portraitf9 from "./f9_portrait.webp";
import portraitf11 from "./f11_portrait.webp";
import portraitf12 from "./hideo_portrait.webp";
import portraitf13 from "./f13_portrait.webp";
import portraitf14 from "./f14_portrait.webp";
import portraitf15 from "./arquero_portrait.webp";
import portraitf16 from "./f16_portrait.webp";
import portraitf17 from "./f17_portrait.webp";
import portraitf18 from "./f18_portrait.webp";
import portraitf19 from "./f19_portrait.webp";
import portraitf20 from "./f20_portrait.webp";
import portraitf21 from "./f21_portrait.webp";
import portraitf22 from "./f22_portrait.webp";
import portraitf23 from "./f23_portrait.webp";
import portraitf24 from "./f24_portrait.webp";
import portraitf25 from "./f25_portrait.webp";
import portraitf26 from "./f26_portrait.webp";
import portraitf30 from "./f30_portrait.webp";
import portraitf31 from "./f31_art.webp";

type Ctx = CanvasRenderingContext2D;
const KEY = "mba_cinematic_motion";
let enabled: boolean | undefined;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const TAU = Math.PI * 2;
export function getCinematicEnabled(): boolean {
  if (enabled !== undefined) return enabled;
  try { return enabled = globalThis.localStorage.getItem(KEY) !== "off"; }
  catch { return enabled = true; }
}
export function setCinematicEnabled(value: boolean) {
  enabled = value;
  try { globalThis.localStorage.setItem(KEY, value ? "on" : "off"); } catch {}
}
export function cinematicEnabled() { return animeEnabled() && getCinematicEnabled(); }
export function visualBudget() {
  return ({low:{dust:3, atmosphere:8, dragonStrips:6, trails:1},
    medium:{dust:5, atmosphere:16, dragonStrips:10, trails:2},
    high:{dust:8, atmosphere:24, dragonStrips:14, trails:3}})[getQuality()];
}

/** Horizontal deformation, applied outside the old rotations/scales:
 * x' = x + shear*y, y' = y. Feet/vertical height stay unchanged. */
export function poseLean(f: Fighter, time: number): number {
  if (!cinematicEnabled() || reducedEffects() || f.ko || f.downTimer > 0 || f.roll > 0 ||
    f.bromCinematicPose || f.bromCaught || f.aldricCaught || f.presenting || f.won) return 0;
  const style=isRosterArtId(f.char.id)||f.char.boss?motionProfile(f.char.id):null;
  const lean=style?.lean??1;
  if (f.blocking || f.blockStun > 0) return .045 + .04 * clamp(f.blockStun / .25);
  if (f.stun > 0 || f.flash > 0) return .09 * clamp(f.flash / .12);
  if(style&&f.defense?.type==="dodge"&&f.defTime>0){
    const p=clamp(1-f.defTime/Math.max(.001,f.defense.duration));
    const dir=Math.sign((f.dashVx||f.vx||-f.facing)*f.facing);
    return -dir*.105*lean*Math.sin(Math.PI*p);
  }
  if (f.move) {
    const m = f.move, t = f.moveTime;
    // Both endpoints of every interval are continuous; no gameplay clock changes.
    if (t < m.startup) return .045 * lean * Math.sin(Math.PI * clamp(t / Math.max(.001,m.startup)));
    if (t < m.startup + m.active) {
      const p = clamp((t - m.startup) / Math.max(.001,m.active));
      return -(m.button === "kick" ? .09 : .065) * lean * Math.sin(Math.PI * (style&&(m.hits??1)>1?(p*(m.hits??1))%1:p));
    }
    const p = clamp((t-m.startup-m.active)/Math.max(.001,m.recovery));
    return .023 * (style?.recovery??1) * Math.sin(Math.PI*p);
  }
  if (!f.grounded) return -.055 * Math.max(-1,Math.min(1,f.vx * f.facing / 300));
  if (Math.abs(f.vx) > 18) return -Math.sign(f.vx*f.facing) * (.035 + .016*Math.sin(gaitPhase(f)*Math.PI*2)) * lean * (style&&f.running?1.28:1);
  if (f.crouching) return 0;
  return .012 * lean * Math.sin(time*2.7*(style?.cadence??1));
}
export function applyPoseLean(ctx: Ctx, f: Fighter, t: number) {
  const shear = poseLean(f,t);
  if (shear) ctx.transform(1,0,shear,1,0,0);
}

/** Background only: sparse, deterministic, two screen-space depth layers. */
export function drawCinematicAtmosphere(ctx: Ctx, t: number, pan: number, night: boolean) {
  if (!cinematicEnabled()) return;
  ctx.save();
  const res=ctx.canvas.width/WIDTH;
  ctx.setTransform(res,0,0,res,0,0);
  const count=visualBudget().atmosphere;
  for(let i=0;i<count;i++){
    const near=i%3===0, speed=near?19:8;
    const x=((i*137.51+t*speed-pan*(near?.23:.09))%(WIDTH+40)+WIDTH+40)%(WIDTH+40)-20;
    const y=80+(i*83.7)%355+Math.sin(t*.7+i)*12;
    const r=near?2.1:1;
    ctx.globalAlpha=(near?.21:.12)*(.65+.35*Math.sin(t*1.7+i));
    ctx.fillStyle=night?"#bcd5ff":"#ffe5ae";
    ctx.beginPath();ctx.ellipse(x,y,r,r*.65,-.4,0,TAU);ctx.fill();
  }
  ctx.restore();
}

/** Local cues, rendered behind fighters, never collision indicators. */
export function drawCinematicActions(ctx: Ctx, f: Fighter, t: number, groundDust = true) {
  if (!cinematicEnabled()||f.ko||f.downTimer>0) return;
  const color=f.char.id==="f1"?"#a3f3ff":f.char.id==="f2"?"#ffc3ec":f.char.palette.glow;
  ctx.save();
  ctx.translate(f.x,f.y);ctx.scale(f.facing,1);
  if(groundDust && f.grounded && Math.abs(f.vx)>45 && !f.move && !f.blocking){
    const dir=Math.sign(f.vx*f.facing);
    for(let i=0;i<visualBudget().dust;i++){
      const u=(t*2.5+i*.23)%1;
      ctx.globalAlpha=.23*(1-u);
      ctx.fillStyle="#d9c4a0";
      ctx.beginPath();ctx.ellipse(-dir*(14+36*u),-3-10*u,3+5*u,2+2*u,0,0,TAU);ctx.fill();
    }
  }
  if(f.blockStun>0){
    ctx.globalAlpha=.66*clamp(f.blockStun/.16);
    ctx.strokeStyle=color;ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(10,f.crouching?-55:-88,34,f.crouching?43:64,0,-1.10,1.10);ctx.stroke();
  }
  const m=f.move;
  if(m && !f.bromCinematicPose && !f.aldricCaught && !f.bromCaught && f.moveTime>=m.startup && f.moveTime<m.startup+m.active){
    const p=clamp((f.moveTime-m.startup)/Math.max(.001,m.active));
    ctx.globalAlpha=.5*Math.sin(Math.PI*p);
    const y=f.crouching?-45:-80;
    ctx.fillStyle=color;
    for(let i=0;i<visualBudget().dust;i++){
      const yy=y+((i%4)-1.5)*8;
      ctx.beginPath();ctx.moveTo(-55-i*2,yy);ctx.lineTo(10+p*23,yy-5);ctx.lineTo(-24,yy+2);ctx.closePath();ctx.fill();
    }
  }
  if(f.transTime>11.15){
    const p=clamp((12-f.transTime)/.85);
    ctx.globalAlpha=.58*Math.sin(Math.PI*p);
    ctx.strokeStyle=color;ctx.lineWidth=2.4;
    ctx.beginPath();ctx.ellipse(0,-2,28+p*47,5+p*9,0,0,TAU);ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,-3,18+p*28,3+p*6,0,0,TAU);ctx.stroke();
  }
  ctx.restore();
  // Small accents only for existing special/defense windows, away from the HUD.
  if((isRosterArtId(f.char.id)||f.char.boss)&&!f.bromCaught&&!f.aldricCaught&&!f.bromCinematicPose){
    const id=presentationOf(f.char.id);
    if(m?.motion&&m.button!=="super"&&f.moveTime>=m.startup&&f.moveTime<m.startup+m.active){
      const p=clamp((f.moveTime-m.startup)/Math.max(.001,m.active));
      const rect=m.kind==="strike"?f.hitRect():null;
      const x=rect?rect.x+rect.w*.5:f.x+f.facing*38;
      const y=rect?rect.y+rect.h*.5:f.y-76;
      drawElementAccent(ctx,id.element,x,y,20,Math.sin(Math.PI*p)*.48,t,f.facing);
    }
  }
}

const portraits = new Map<string, HTMLImageElement>();
const portraitUrls:Record<string,string>={f1:portraitf1,f2:portraitf2,f3:portraitf3,f4:portraitf4,f5:portraitf5,f6:portraitf6,f8:portraitf8,f9:portraitf9,f11:portraitf11,f12:portraitf12,f13:portraitf13,f14:portraitf14,f15:portraitf15,f16:portraitf16,f17:portraitf17,f18:portraitf18,f19:portraitf19,f20:portraitf20,f21:portraitf21,f22:portraitf22,f23:portraitf23,f24:portraitf24,f25:portraitf25,f26:portraitf26,f30:portraitf30,f31:portraitf31};
export function prepareCinematicPortraits(ids:string[]=["f1","f2"]){
  if(typeof Image==="undefined") return;
  for(const id of ids){
    const url=portraitUrls[id];if(!url)continue;
    if(!portraits.has(id)){const im=new Image();im.src=url;portraits.set(id,im);}
  }
}
export function releaseCinematicPortraits(){portraits.clear();}
prepareCinematicPortraits();
/** Brief side portrait, exactly the actual initial transformation window.
 * Does not enlarge the fighter, reposition the camera, or block the HUD. */
export function drawTransformationPortraits(ctx: Ctx, fighters: readonly Fighter[]) {
  if(!cinematicEnabled()) return;
  for(const f of fighters){
    if(f.transTime<=11.15||f.transTime>12||f.ko) continue;
    const im=portraits.get(f.char.id);
    if(!im?.complete||!im.naturalWidth) continue;
    const p=clamp((12-f.transTime)/.85);
    const alpha=Math.min(clamp(p*8),clamp((1-p)*4));
    if(alpha<=0) continue;
    const w=104,h=102,x=f.side===0?12:WIDTH-w-12,y=104;
    const col=f.char.id==="f1"?"#a5edff":f.char.id==="f2"?"#fb9ee7":ELEMENT_COLORS[presentationOf(f.char.id).element].core;
    ctx.save();
    ctx.globalAlpha=alpha*.90;
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.fillStyle="#101322";ctx.fillRect(x,y,w,h);
    const scale=Math.max(w/im.naturalWidth,h/im.naturalHeight);
    ctx.drawImage(im,x+(w-im.naturalWidth*scale)/2,y,im.naturalWidth*scale,im.naturalHeight*scale);
    const grad=ctx.createLinearGradient(x,y+52,x,y+h);
    grad.addColorStop(0,"rgba(4,6,17,0)");grad.addColorStop(1,"#080a16");
    ctx.fillStyle=grad;ctx.fillRect(x,y+52,w,h-52);
    ctx.strokeStyle=col;ctx.lineWidth=3;ctx.strokeRect(x+1.5,y+1.5,w-3,h-3);
    ctx.restore();
  }
}

/** Tail bending with stationary mouth/head region. Source and destination
 * strip boundaries agree, so no detached sections; no y change for u >= .68. */
export function dragonOffset(u:number,t:number){
  if(u>=.68) return 0;
  const weight=clamp((.68-u)/.68);
  return (Math.sin(t*5.1-u*11)*12 + Math.sin(t*2.7-u*17)*3.5)*weight*weight;
}
export function drawBendingDragon(ctx:Ctx,img:HTMLImageElement,t:number){
  if(!cinematicEnabled()){
    ctx.drawImage(img,-270,-55,304,152);return;
  }
  const slices=visualBudget().dragonStrips, sw=img.naturalWidth, sh=img.naturalHeight;
  ctx.save();ctx.shadowBlur=0;
  // Exact boundary at .68 guarantees that the entire head section is static.
  const boundaries=Array.from({length:slices+1},(_,i)=>Math.ceil(sw*.68*i/slices));
  boundaries.push(sw);
  for(let i=0;i<boundaries.length-1;i++){
    const a=boundaries[i],b=boundaries[i+1],u=a/sw,v=b/sw;
    const x=-270+304*u,width=304*(v-u);
    const y0=dragonOffset(u,t),y1=dragonOffset(v,t);
    // y'=y+slope*(x-x0)+y0, matching adjacent strip at its border.
    const slope=(y1-y0)/width;
    ctx.save();ctx.transform(1,slope,0,1,0,y0-slope*x);
    ctx.drawImage(img,a,0,b-a,sh,x,-55,width,152);
    ctx.restore();
  }
  ctx.restore();
}

/** F106: original elemental crest for characters without an available portrait.
 * This is presentation only; no generated or substituted character artwork. */
export function drawIdentityPortrait(ctx:Ctx,f:Pick<Fighter,"char">,x:number,y:number,w:number,h:number){
  const id=f.char.id,color=ELEMENT_COLORS[presentationOf(id).element].core;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.fillStyle="#111827";ctx.fillRect(x,y,w,h);
  const im=portraits.get(id);
  const boss=f.char.boss&&animeEnabled()?bossArtProfile(id):undefined;
  if(im?.complete&&im.naturalWidth>0&&im.naturalHeight>0){
    const scale=Math.max(w/im.naturalWidth,h/im.naturalHeight);
    ctx.drawImage(im,x+(w-im.naturalWidth*scale)*.5,y+(h-im.naturalHeight*scale)*.32,im.naturalWidth*scale,im.naturalHeight*scale);
  }else if(boss){
    drawBossPortrait(ctx,boss,x,y,w,h);
  }else{
    ctx.translate(x+w/2,y+h/2);const r=Math.min(w,h)*.35;
    ctx.fillStyle=f.char.palette.main;ctx.beginPath();
    for(let i=0;i<6;i++){const a=Math.PI*i/3-Math.PI/2;const px=Math.cos(a)*r,py=Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();
    ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
    // Unique sigil uses the character's initial, not an invented portrait.
    ctx.fillStyle=color;ctx.font="bold 19px sans-serif";ctx.textBaseline="middle";ctx.textAlign="center";ctx.fillText(f.char.name.slice(0,1),0,0);
  }
  ctx.restore();
}
const cutinDuration=(f:Fighter)=>Math.min(.76,Math.max(.34,(f.move?.startup??0)+Math.min(.18,f.move?.active??0)));
export function powerCutinAlpha(f:Fighter){
  if(!cinematicEnabled()||reducedEffects()||!f.move||f.move.button!=="super"||f.ko||f.stun>0||f.bromCaught||f.aldricCaught||f.bromCinematicPose||f.presenting||f.won||f.transTime>11.15)return 0;
  const duration=cutinDuration(f),age=f.moveTime;
  if(!Number.isFinite(age)||age<=0||age>=duration)return 0;
  return Math.min(1,age/.085,(duration-age)/.16);
}
export function drawPowerCutin(ctx:Ctx,f:Fighter):boolean{
  const alpha=powerCutinAlpha(f);if(alpha<=0||!f.move)return false;
  const w=180,h=60,side=f.side===0?0:1;
  const x=side?WIDTH-w-14:14,y=106;
  const accent=ELEMENT_COLORS[presentationOf(f.char.id).element];
  const label=f.move.tier==="hidden"?"TÉCNICA SECRETA":f.move.tier==="max"?"MODO MAX":f.move.cost>=200?"DESESPERACIÓN":"SÚPER";
  ctx.save();ctx.globalAlpha=alpha;
  ctx.beginPath();ctx.moveTo(x+8,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w-8,y+h);ctx.lineTo(x,y+h);ctx.closePath();ctx.clip();
  const grad=ctx.createLinearGradient(x,y,x+w,y+h);grad.addColorStop(0,"#101422");grad.addColorStop(.72,"#22263a");grad.addColorStop(1,accent.edge);
  ctx.fillStyle=grad;ctx.fillRect(x,y,w,h);
  const ix=side?x+w-54:x;
  drawIdentityPortrait(ctx,f,ix,y,54,h);
  ctx.fillStyle=accent.edge;ctx.fillRect(side?ix-2:ix+54,y,2,h);
  const tx=side?x+7:x+61;
  ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillStyle=accent.core;ctx.font="bold 10px sans-serif";ctx.fillText(label,tx,y+12,110);
  ctx.font="bold 12px sans-serif";ctx.fillStyle="#ffffff";ctx.fillText(f.char.name,tx,y+29,110);
  ctx.font="bold 10px sans-serif";ctx.fillStyle="#e4eaf6";ctx.fillText(f.move.name,tx,y+44,110);
  ctx.fillStyle=accent.core;ctx.fillRect(x,y+h-3,w*clamp(1-f.moveTime/cutinDuration(f)),3);
  ctx.restore();return true;
}
