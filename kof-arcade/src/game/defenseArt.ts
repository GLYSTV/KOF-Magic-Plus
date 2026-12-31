// F129/F131: visual acting driven only by actual defensive state.
import type { Fighter } from "./fighter";
import { cinematicEnabled } from "./cinematicVisual";
import { reducedEffects } from "./comfort";
import { getQuality } from "./quality";
import { motionProfile, presentationOf, ELEMENT_COLORS } from "./rosterPresentation";
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function defenseShear(f:Fighter):number|null {
  if(!cinematicEnabled()||reducedEffects()||!f.grounded||f.ko||f.won||f.presenting||
    f.downTimer>0||f.roll>0||f.stun>0||f.iceLock>0||f.bromDizzy||f.bromCaught||f.aldricCaught||f.bromCinematicPose||f.bromCounterTime>0)return null;
  const lean=motionProfile(f.char.id).lean, low=f.crouching?.76:1;
  if(f.parryWindow>0)return -.065*lean*Math.sin(Math.PI*clamp(f.parryWindow/.17))*low;
  const d=f.defense;
  if(d&&(d.type==="shield"||d.type==="counter")&&f.defTime>0){
    const q=clamp(1-f.defTime/Math.max(.001,d.duration));
    const brace=Math.sin(Math.PI*q);
    return (d.type==="shield"?.035+.042*brace:-.025-.055*brace)*lean*low;
  }
  if(f.blocking||f.blockStun>0)return (.036+.095*clamp(f.blockStun/.25))*lean*low;
  return null;
}
export function activeDefenseArt(f:Fighter):boolean{
  return defenseShear(f)!==null&&(f.defense?.type==="shield"||f.defense?.type==="counter"||f.parryWindow>0);
}
/** Thin foreground armor, not an extra hitbox. Never fills the fighter silhouette. */
export function drawDefenseArt(ctx:CanvasRenderingContext2D,f:Fighter):boolean{
  if(!activeDefenseArt(f))return false;
  const d=f.defense, parry=f.parryWindow>0, counter=parry||d?.type==="counter";
  const q=parry?clamp(1-f.parryWindow/.17):clamp(1-f.defTime/Math.max(.001,d!.duration));
  const fade=.48+.38*Math.sin(Math.PI*q), low=f.crouching;
  const colors=ELEMENT_COLORS[presentationOf(f.char.id).element];
  const edge=f.char.id==="f2"?"#b846ee":d?.color??colors.edge;
  const core=parry?"#eaffff":f.char.id==="f2"?"#ffe0f4":colors.core;
  const ry=low?43:64, rx=counter?31:43, y=low?-55:-86, base=counter?23:25;
  const n={low:3,medium:5,high:7}[getQuality()];
  ctx.save();ctx.translate(f.x,f.y+y);ctx.scale(f.facing,1);ctx.globalCompositeOperation="source-over";
  ctx.globalAlpha*=fade;ctx.lineJoin="round";ctx.lineCap="round";
  const path=(inset:number)=>{
    ctx.beginPath();
    for(let i=0;i<=n*2;i++){const a=-1.18+i*2.36/(n*2),r=rx-inset;const x=base+Math.cos(a)*r,yy=Math.sin(a)*(ry-inset);i?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}
  };
  ctx.strokeStyle="#17152a";ctx.lineWidth=5;path(0);ctx.stroke();
  ctx.strokeStyle=edge;ctx.lineWidth=3;path(0);ctx.stroke();
  ctx.strokeStyle=core;ctx.lineWidth=1.1;path(3);ctx.stroke();
  for(let i=0;i<n;i++){
    const a=-1.02+i*2.04/Math.max(1,n-1),x=base+Math.cos(a)*(rx+3),yy=Math.sin(a)*ry;
    ctx.save();ctx.translate(x,yy);ctx.rotate(a);
    ctx.beginPath();
    if(counter){ctx.moveTo(0,-5);ctx.lineTo(6,0);ctx.lineTo(0,5);ctx.lineTo(2,0);}
    else{ctx.moveTo(-1,-6);ctx.lineTo(6,-3);ctx.lineTo(6,3);ctx.lineTo(-1,6);}
    ctx.closePath();ctx.fillStyle=edge;ctx.fill();ctx.strokeStyle=core;ctx.lineWidth=.9;ctx.stroke();ctx.restore();
  }
  ctx.restore();return true;
}
