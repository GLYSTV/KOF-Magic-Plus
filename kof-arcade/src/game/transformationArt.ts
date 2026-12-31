// Render-only elemental transformation seal. Existing transformation state owns lifetime.
import type { Fighter } from './fighter';
import { cinematicEnabled } from './cinematicVisual';
import { reducedEffects } from './comfort';
import { getQuality } from './quality';
import { ELEMENT_COLORS, presentationOf } from './rosterPresentation';

const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function drawTransformationSeal(ctx:CanvasRenderingContext2D,f:Fighter):boolean {
  if(!cinematicEnabled() || reducedEffects() || f.transTime<=0 || f.transTime>12)return false;
  const age=12-f.transTime;
  if(age>1.2)return false;
  const q=clamp(age/1.2), fade=Math.sin(Math.PI*q);
  const colors=ELEMENT_COLORS[presentationOf(f.char.id).element];
  const count={low:4,medium:6,high:8}[getQuality()];
  const radius=26+q*62;
  ctx.save();
  try {
    ctx.translate(f.x,f.y-5);
    ctx.scale(f.facing,1);
    ctx.globalAlpha*=fade*.75;
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.strokeStyle=colors.edge;ctx.lineWidth=2.5;
    ctx.beginPath();ctx.ellipse(0,0,radius,radius*.28,0,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=colors.core;ctx.lineWidth=1;
    ctx.beginPath();ctx.ellipse(0,0,radius*.82,radius*.22,0,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count;
      const x=Math.cos(a)*radius,y=Math.sin(a)*radius*.28;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.fillStyle=colors.edge;ctx.strokeStyle=colors.core;
      ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(4,0);ctx.lineTo(0,5);ctx.lineTo(-4,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
  } finally {ctx.restore();}
  return true;
}
