// F126: nine original, local transformation seals; no gameplay, no camera
// motion, no floor hitbox and no additional full-screen flash.
import type { Fighter } from "./fighter";
import type { Element } from "./elements";
import { ELEMENT_COLORS,presentationOf } from "./rosterPresentation";
import { cinematicEnabled } from "./cinematicVisual";
import { reducedEffects } from "./comfort";
import { getQuality } from "./quality";
const TAU=Math.PI*2;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const k=clamp(v);return k*k*(3-2*k);};
const DURATION=1.2;
type Ctx=CanvasRenderingContext2D;
export function transformationSealActive(f:Fighter):boolean {
  return cinematicEnabled()&&!reducedEffects()&&!f.ko&&!f.bromCinematicPose&&!f.bromCaught&&!f.aldricCaught&&
    Number.isFinite(f.transTime)&&f.transTime<=12&&f.transTime>12-DURATION;
}
export function transformationEnvelope(time:number):number {
  const p=(12-time)/DURATION;
  if(!Number.isFinite(p)||p<=0||p>=1)return 0;
  return smooth(p/.24)*smooth((1-p)/.40);
}
// One glyph silhouette per elemental identity, shared by the colored outer
// facet and smaller inner gleam. Geometry written in a small local space.
function mark(ctx:Ctx,element:Element,s:number){
  ctx.beginPath();
  switch(element){
    case "fuego":ctx.moveTo(0,-s*1.8);ctx.bezierCurveTo(s*1.9,-s*.7,s*.8,s,0,s*1.2);ctx.bezierCurveTo(-s*1.3,s,-s*.9,-s*.1,0,-s*1.8);ctx.closePath();return true;
    case "hielo":ctx.moveTo(0,-s*1.8);ctx.lineTo(s*.7,-s*.1);ctx.lineTo(0,s*1.5);ctx.lineTo(-s*.7,-s*.1);ctx.closePath();return true;
    case "rayo":ctx.moveTo(s*.35,-s*1.6);ctx.lineTo(-s*.9,s*.08);ctx.lineTo(-s*.02,s*.02);ctx.lineTo(-s*.4,s*1.7);ctx.lineTo(s*1.1,-s*.42);ctx.lineTo(s*.2,-s*.32);ctx.closePath();return true;
    case "sombra":ctx.arc(0,0,s*1.1,.45,TAU-.45);ctx.quadraticCurveTo(-s*.35,0,s,0);ctx.closePath();return true;
    case "hojas":ctx.moveTo(-s*1.1,s);ctx.quadraticCurveTo(-s*1.3,-s*1.1,s*1.1,-s);ctx.quadraticCurveTo(s*1.3,s*1.1,-s*1.1,s);ctx.closePath();return true;
    case "viento":ctx.moveTo(-s*1.6,s*.35);ctx.bezierCurveTo(-s*.7,-s*1.3,s*1.5,-s*.85,s*1.35,-s*.16);ctx.moveTo(-s*1.1,s*.85);ctx.quadraticCurveTo(.1,-s*.25,s*1.4,s*.5);return false;
    case "metal":ctx.moveTo(0,-s*1.5);ctx.lineTo(s,-s*.7);ctx.lineTo(s*.75,s*.7);ctx.lineTo(0,s*1.15);ctx.lineTo(-s*.75,s*.7);ctx.lineTo(-s,-s*.7);ctx.closePath();return true;
    case "luz":for(let i=0;i<8;i++){const a=i*TAU/8,r=i%2?s*.36:s*1.5;const x=Math.sin(a)*r,y=-Math.cos(a)*r;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();return true;
    case "arcano":ctx.moveTo(0,-s*1.5);ctx.lineTo(s*1.3,s*.85);ctx.lineTo(-s*1.3,s*.85);ctx.closePath();ctx.moveTo(0,s*1.5);ctx.lineTo(-s*1.3,-s*.85);ctx.lineTo(s*1.3,-s*.85);ctx.closePath();return false;
  }
}
/** Returns true if the old broad awakening burst should be replaced. */
export function drawTransformationSeal(ctx:Ctx,f:Fighter):boolean {
  if(!transformationSealActive(f))return false;
  const age=12-f.transTime,p=clamp(age/DURATION),alpha=transformationEnvelope(f.transTime);
  if(alpha<=0)return true;
  const {element,motion}=presentationOf(f.char.id);
  const palette=f.char.id==="f2"?{edge:"#bd55e6",core:"#ffd4fa"}:ELEMENT_COLORS[element];
  const q=getQuality(),n=q==="low"?4:q==="medium"?6:9;
  const radius=(motion==="heavy"?75:motion==="agile"?61:68)*(1+.28*smooth(p));
  // Tall, translucent local aperture, with the central body left readable.
  ctx.save();ctx.translate(f.x,f.y);
  const inherited=ctx.globalAlpha;
  ctx.globalCompositeOperation="source-over";
  ctx.globalAlpha=inherited*alpha*.32;
  const halo=ctx.createRadialGradient(0,-90,18,0,-90,104);
  halo.addColorStop(0,"#00000000");halo.addColorStop(.63,palette.edge);halo.addColorStop(1,"#00000000");
  ctx.fillStyle=halo;ctx.beginPath();ctx.ellipse(0,-90,102,106,0,0,TAU);ctx.fill();
  // Broken rings and a moving vertical crown: entirely behind the body.
  for(const side of [-1,1]){
    const x=side*radius*.82,peak=-160-18*smooth(p),end=-12-20*p;
    const ribbon=ctx.createLinearGradient(x,peak,x,end);
    ribbon.addColorStop(0,"#00000000");ribbon.addColorStop(.35,palette.core);ribbon.addColorStop(.70,palette.edge);ribbon.addColorStop(1,"#00000000");
    ctx.globalAlpha=inherited*alpha*.78;ctx.fillStyle=ribbon;
    ctx.beginPath();ctx.moveTo(side*radius*.32,peak);
    ctx.bezierCurveTo(side*radius*1.23,peak+25,side*radius*1.1,end-55,side*radius*.32,end);
    ctx.bezierCurveTo(side*radius*.88,end-50,side*radius*.86,peak+40,side*radius*.32,peak);ctx.fill();
  }
  ctx.globalAlpha=inherited*alpha*.60;ctx.strokeStyle=palette.edge;ctx.lineWidth=2.1;
  ctx.beginPath();ctx.ellipse(0,-2,radius*.94,13,0,.12,Math.PI-.12);ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,-2,radius*.94,13,0,Math.PI+.12,TAU-.12);ctx.stroke();
  ctx.globalAlpha=inherited*alpha*.85;ctx.strokeStyle=palette.core;ctx.lineWidth=1;
  ctx.beginPath();ctx.ellipse(0,-2,radius*.76,9,0,0,TAU);ctx.stroke();
  for(let i=0;i<n;i++){
    const a=i*TAU/n+p*1.7;
    const x=Math.cos(a)*radius*(.83+.08*Math.sin(a*3));
    const y=-28-(i%3)*42-43*smooth(p);
    const size=5+(i%3)*1.8;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(a)*.54);
    ctx.globalAlpha=inherited*alpha*(.75-(i%3)*.10);
    ctx.fillStyle=palette.edge;ctx.strokeStyle=palette.core;ctx.lineWidth=1;
    if(mark(ctx,element,size))ctx.fill();ctx.stroke();
    ctx.restore();
  }
  ctx.restore();return true;
}
