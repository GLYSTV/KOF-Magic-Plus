// Original geometric elemental accents. Local, deterministic, no new effects in the engine.
import type { Element } from "./elements";
import { ELEMENT_COLORS } from "./rosterPresentation";
import { getQuality } from "./quality";
type Ctx=CanvasRenderingContext2D;
export function drawElementAccent(ctx:Ctx,el:Element,x:number,y:number,r:number,alpha:number,t:number,dir:1|-1=1){
  if(alpha<=0||r<=0)return;
  const color=ELEMENT_COLORS[el];
  const count={low:3,medium:5,high:7}[getQuality()];
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.globalAlpha*=Math.min(.8,alpha);
  ctx.strokeStyle=color.core;ctx.fillStyle=color.edge;ctx.lineWidth=1.4;ctx.lineJoin="round";ctx.lineCap="round";
  for(let i=0;i<count;i++){
    const a=i*2.39996+t*2.2,px=Math.cos(a)*r*(.65+(i%3)*.22),py=Math.sin(a)*r*.72;
    const s=3+(i%3);
    ctx.save();ctx.translate(px,py);ctx.rotate(a);
    ctx.beginPath();
    switch(el){
      case "fuego":
        ctx.moveTo(-s,0);ctx.quadraticCurveTo(0,-s*2,s*2,-s);ctx.quadraticCurveTo(s*.5,0,-s,0);ctx.fill();break;
      case "hielo":
        ctx.moveTo(-s,0);ctx.lineTo(0,-s*1.8);ctx.lineTo(s,0);ctx.lineTo(0,s*1.8);ctx.closePath();ctx.fill();ctx.stroke();break;
      case "rayo":
        ctx.moveTo(-s*1.4,-s);ctx.lineTo(s*.1,-s*.1);ctx.lineTo(-s*.5,s*.2);ctx.lineTo(s*1.8,s);ctx.stroke();break;
      case "sombra":
        ctx.ellipse(0,0,s*1.5,s*.6,0,0,Math.PI*1.45);ctx.stroke();break;
      case "hojas":
        ctx.moveTo(-s*1.3,0);ctx.quadraticCurveTo(0,-s*1.4,s*1.4,0);ctx.quadraticCurveTo(0,s,-s*1.3,0);ctx.fill();break;
      case "luz":
        ctx.moveTo(-s*1.4,0);ctx.lineTo(s*1.4,0);ctx.moveTo(0,-s*1.4);ctx.lineTo(0,s*1.4);ctx.stroke();break;
      case "viento":
        ctx.ellipse(0,0,s*1.9,s*.65,0,-1.1,1.1);ctx.stroke();break;
      case "metal":
        ctx.moveTo(-s*1.8,0);ctx.lineTo(s*1.8,-s*.7);ctx.lineTo(s,0);ctx.closePath();ctx.fill();break;
      case "arcano":
        for(let j=0;j<4;j++){const q=j*Math.PI/2;const rr=s*1.3;const xx=Math.cos(q)*rr,yy=Math.sin(q)*rr;if(!j)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.closePath();ctx.stroke();break;
    }
    ctx.restore();
  }
  ctx.restore();
}
