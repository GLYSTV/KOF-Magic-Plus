// F110 — short elemental entrance, victory and transformation effects.
// Pure render function: bounded world-space accents behind the existing sprite.
import type { Fighter } from "./fighter";
import type { RoundActing } from "./roundActing";
import { presentationOf,ELEMENT_COLORS } from "./rosterPresentation";
import { getQuality } from "./quality";
type Ctx=CanvasRenderingContext2D;
const TAU=Math.PI*2;
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const smooth=(n:number)=>{const p=clamp(n);return p*p*(3-2*p);};
export function ceremonyEnvelope(a:RoundActing){
  if(a.still||a.kind==="defeat"||a.kind==="timeout")return 0;
  const duration=a.kind==="transform"?.85:a.kind==="intro"?1.12:1.35;
  if(!Number.isFinite(a.age)||a.age<=0||a.age>=duration)return 0;
  const p=a.age/duration;
  return smooth(p/.22)*smooth((1-p)/.42);
}
export function drawCeremonyAccent(ctx:Ctx,f:Pick<Fighter,"char"|"x"|"y">,a:RoundActing){
  const alpha=ceremonyEnvelope(a);if(alpha<=0)return;
  const {element,motion}=presentationOf(f.char.id),colors=ELEMENT_COLORS[element];
  const p=clamp(a.age/(a.kind==="transform"?.85:a.kind==="intro"?1.12:1.35));
  const radius=(motion==="heavy"?70:motion==="agile"?53:62);
  const count=getQuality()==="low"?4:getQuality()==="medium"?6:9;
  ctx.save();ctx.translate(f.x,f.y);
  // No full-screen flashes, blur passes or scaling of the character.
  ctx.globalCompositeOperation="source-over";
  ctx.globalAlpha=alpha*.44;
  const floor=ctx.createRadialGradient(0,0,3,0,0,radius*1.5);
  floor.addColorStop(0,colors.core);floor.addColorStop(.45,colors.edge);floor.addColorStop(1,"rgba(0,0,0,0)");
  ctx.save();ctx.scale(1,.15);ctx.fillStyle=floor;ctx.fillRect(-radius*1.5,-radius*1.5,radius*3,radius*3);ctx.restore();
  ctx.strokeStyle=colors.edge;ctx.lineWidth=1.8;ctx.beginPath();ctx.ellipse(0,-3,radius*(.72+.28*p),10+6*p,0,0,TAU);ctx.stroke();
  ctx.strokeStyle=colors.core;ctx.lineWidth=.9;ctx.beginPath();ctx.ellipse(0,-3,radius*(.57+.19*p),7+3*p,0,0,TAU);ctx.stroke();
  const spin=motion==="heavy"?.78:motion==="agile"?1.5:1.1;
  for(let i=0;i<count;i++){
    const theta=i*TAU/count+p*spin;
    const life=clamp(p*.8+(i%3)*.12);
    const x=Math.cos(theta)*radius*(.8+.16*Math.sin(theta*2));
    const y=-16-life*(a.kind==="victory"?95:135);
    const k=3+((i+count)%3)*1.2;
    ctx.save();ctx.translate(x,y);ctx.rotate(theta*.5);
    ctx.globalAlpha=alpha*.58*(1-life*.45);
    ctx.strokeStyle=colors.core;ctx.fillStyle=colors.edge;ctx.lineWidth=1.45;
    ctx.beginPath();
    switch(element){
      case "rayo":ctx.moveTo(-k,-k*2);ctx.lineTo(k,0);ctx.lineTo(-k*.1,0);ctx.lineTo(k,k*2);ctx.stroke();break;
      case "fuego":ctx.moveTo(0,-k*2);ctx.quadraticCurveTo(k*1.6,0,0,k*1.4);ctx.quadraticCurveTo(-k*1.6,0,0,-k*2);ctx.fill();break;
      case "hielo":ctx.moveTo(0,-k*2);ctx.lineTo(k,0);ctx.lineTo(0,k*2);ctx.lineTo(-k,0);ctx.closePath();ctx.stroke();break;
      case "hojas":ctx.moveTo(-k*1.7,k);ctx.quadraticCurveTo(-k,-k*2,k*1.7,-k);ctx.quadraticCurveTo(k,k*2,-k*1.7,k);ctx.fill();break;
      case "viento":ctx.ellipse(0,0,k*2.1,k*.7,0,-1.3,1.3);ctx.stroke();break;
      case "metal":ctx.moveTo(-k*1.8,0);ctx.lineTo(k*1.8,-k*.7);ctx.lineTo(k,0);ctx.closePath();ctx.fill();break;
      case "luz":ctx.moveTo(0,-k*1.8);ctx.lineTo(0,k*1.8);ctx.moveTo(-k*1.4,0);ctx.lineTo(k*1.4,0);ctx.stroke();break;
      case "sombra":ctx.arc(0,0,k,0,Math.PI*1.45);ctx.stroke();break;
      case "arcano":ctx.rect(-k*.7,-k*.7,k*1.4,k*1.4);ctx.stroke();break;
    }
    ctx.restore();
  }
  ctx.restore();
}
