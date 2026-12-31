// Fases 65–72: presentation only. No writes to a Fighter or FightEngine.
import { animeEnabled } from "./animeVisual";
import type { Fighter } from "./fighter";
import { getQuality } from "./quality";
import { WIDTH } from "./types";
import aldricPortrait from "./f1_portrait.webp";
import bromPortrait from "./f2_portrait.webp";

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
  if (!cinematicEnabled() || f.ko || f.downTimer > 0 || f.roll > 0 ||
    f.bromCinematicPose || f.bromCaught || f.aldricCaught || f.presenting || f.won) return 0;
  if (f.blocking || f.blockStun > 0) return .045 + .04 * clamp(f.blockStun / .25);
  if (f.stun > 0 || f.flash > 0) return .09 * clamp(f.flash / .12);
  if (f.move) {
    const m = f.move, t = f.moveTime;
    // Both endpoints of every interval are continuous; no gameplay clock changes.
    if (t < m.startup) return .045 * Math.sin(Math.PI * clamp(t / Math.max(.001,m.startup)));
    if (t < m.startup + m.active) {
      const p = clamp((t - m.startup) / Math.max(.001,m.active));
      return -(m.button === "kick" ? .09 : .065) * Math.sin(Math.PI * p);
    }
    const p = clamp((t-m.startup-m.active)/Math.max(.001,m.recovery));
    return .023 * Math.sin(Math.PI*p);
  }
  if (!f.grounded) return -.055 * Math.max(-1,Math.min(1,f.vx * f.facing / 300));
  if (Math.abs(f.vx) > 18) return -Math.sign(f.vx*f.facing) * (.035 + .016*Math.sin(time*16));
  if (f.crouching) return 0;
  return .012 * Math.sin(time*2.7);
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
export function drawCinematicActions(ctx: Ctx, f: Fighter, t: number) {
  if (!cinematicEnabled()||f.ko||f.downTimer>0) return;
  const color=f.char.id==="f1"?"#a3f3ff":f.char.id==="f2"?"#ffc3ec":f.char.palette.glow;
  ctx.save();
  ctx.translate(f.x,f.y);ctx.scale(f.facing,1);
  if(f.grounded && Math.abs(f.vx)>45 && !f.move && !f.blocking){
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
}

const portraits = new Map<string, HTMLImageElement>();
export function prepareCinematicPortraits(){
  if(typeof Image==="undefined") return;
  for(const [id,url] of [["f1",aldricPortrait],["f2",bromPortrait]]){
    if(!portraits.has(id)){const im=new Image();im.src=url;portraits.set(id,im);}
  }
}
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
    const col=f.char.id==="f1"?"#a5edff":"#fb9ee7";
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
  return Math.sin(t*4-u*10)*10*weight*weight;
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
