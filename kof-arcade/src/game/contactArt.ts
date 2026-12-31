// F130: inked, directional contact at the actual hit/hurt overlap.
// Contact accents distinguish confirmed finishes and counters without changing damage or lifetime.
import type { Effect } from "./engine";
import { cinematicEnabled } from "./cinematicVisual";
import { reducedEffects } from "./comfort";
import { getQuality } from "./quality";
import { ELEMENT_COLORS, presentationOf } from "./rosterPresentation";
import { drawElementAccent } from "./rosterEffects";
export function contactArtActive(fx:Effect):boolean {
  return !!fx.contact&&cinematicEnabled()&&!reducedEffects();
}
export function drawContactArt(ctx:CanvasRenderingContext2D,fx:Effect):boolean{
  if(!contactArtActive(fx))return false;
  const c=fx.contact!, type=c.type, strike=type==="strike", guard=type==="guard"||type==="shield",broken=type==="break",armored=type==="armor";
  const duration=strike?.27:guard?.31:.34;
  if(fx.t<0||fx.t>=duration)return true; // replaces the old contact, no late duplicate
  const k=fx.t/duration, fade=(1-k)*(1+k), size=strike?Math.min(1.65,Math.max(.6,fx.size??1)):type==="shield"?1.15:1;
  const el=presentationOf(c.id).element, colors=ELEMENT_COLORS[el];
  const accent=strike?fx.contactAccent:undefined;
  const edge=broken?"#ff7855":type==="parry"?"#76eeff":type==="counter"?"#f8cf79":armored?"#e4a85c":accent==="counter"?"#f59e0b":c.id==="f2"?"#d24bba":guard&&type==="guard"?"#6fa5df":colors.edge;
  const core=broken?"#ffe0ba":type==="parry"?"#f5ffff":type==="counter"?"#fff4cc":armored?"#ffe6b0":accent==="counter"?"#fff4b5":c.id==="f2"?"#ffe2f6":guard?"#e5f7ff":colors.core;
  const count={low:4,medium:6,high:9}[getQuality()];
  const r=(19+31*Math.sqrt(k))*size;
  ctx.save();ctx.translate(c.x,c.y);ctx.scale(c.dir,1);ctx.globalCompositeOperation="source-over";ctx.globalAlpha*=fade;
  ctx.lineCap="round";ctx.lineJoin="round";
  // Broken pressure rings; leave the centre and much of the character visible.
  ctx.strokeStyle=edge;ctx.lineWidth=(2.4-1.25*k)*size;
  ctx.beginPath();
  if(strike){
    ctx.ellipse(0,0,r*.82,r*.53,-.24,-1.33,1.10);
    ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,r*.82,r*.53,-.24,1.93,3.8);
  }else if(!broken){
    const spread=type==="guard"?1.04:1.29;
    ctx.ellipse(-r*.12,0,r*.43,r*.92,0,-spread,spread);
    ctx.stroke();ctx.beginPath();ctx.ellipse(-r*.12,0,r*.64,r*1.08,0,-spread*.75,spread*.75);
  }
  ctx.stroke();
  for(let i=0;i<count;i++){
    const a=strike?(-1.38+i*2.76/Math.max(1,count-1)+(i%2)*.23):(i%2?1:-1)*(.46+i*.13);
    const dx=Math.cos(a),dy=Math.sin(a), start=r*(.44+(i%3)*.12), end=start+r*(.52+(i%3)*.16)*(1-k*.55);
    const w=(2.7-k*1.7)*size, sign=strike?1:-1;
    ctx.beginPath();ctx.moveTo(sign*dx*start-dy*w,dy*start+dx*w);
    ctx.lineTo(sign*dx*end,dy*end);ctx.lineTo(sign*dx*start+dy*w,dy*start-dx*w);
    ctx.closePath();ctx.fillStyle=i%2?core:edge;ctx.fill();
  }
  // Distinct inked crest for a real personal-combo finish, not every heavy kick.
  // Strokes stay around the overlap so the characters remain readable.
  if(accent==="signature"){
    ctx.save();ctx.strokeStyle="#ffe6a3";ctx.lineWidth=(2.9-1.4*k)*size;
    ctx.rotate(-.23);const R=r*1.23;
    for(const side of [1,-1]){
      ctx.beginPath();ctx.moveTo(side*R*.35,-R*.75);
      ctx.lineTo(side*R*.88,-R*.28);ctx.lineTo(side*R*.99,R*.08);
      ctx.lineTo(side*R*.43,R*.64);ctx.stroke();
    }
    ctx.restore();
  }
  // Each defensive outcome has an independent silhouette and rhythm.
  if(broken||armored||type==="parry"||type==="counter"||type==="shield"){
    ctx.save();ctx.lineWidth=(2.6-1.4*k)*size;
    ctx.strokeStyle=edge;ctx.fillStyle=core;
    if(broken){
      // Separated angular fragments instead of an intact protective ring.
      for(let i=0;i<count;i++){
        const a=-1.25+i*2.5/(count-1),d=r*(.75+k*.38),x=-Math.cos(a)*d,y=Math.sin(a)*d;
        ctx.beginPath();ctx.moveTo(x-5*size,y-4*size);ctx.lineTo(x+5*size,y-2*size);
        ctx.lineTo(x+1*size,y+6*size);ctx.closePath();ctx.stroke();
      }
    }else if(type==="parry"){
      // Fine centered four-point glint: one timed contact, no screen flash.
      const d=r*.86;
      for(const sign of [-1,1]){
        ctx.beginPath();ctx.moveTo(0,sign*d);ctx.lineTo(sign*d*.15,sign*d*.18);
        ctx.lineTo(sign*d*.65,0);ctx.stroke();
      }
    }else if(type==="counter"){
      // Hook returning in the defender's facing direction.
      ctx.beginPath();ctx.arc(0,0,r*.78,-1.45,1.15);ctx.stroke();
      ctx.beginPath();ctx.moveTo(r*.32,r*.71);ctx.lineTo(r*.78,r*.51);ctx.lineTo(r*.72,r*1.03);ctx.stroke();
    }else if(armored){
      // Compact metal plates, not a shield bubble or impact from the attacker.
      for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(-r*.55,side*r*.38);ctx.lineTo(-r*.15,side*r*.68);
        ctx.lineTo(r*.32,side*r*.50);ctx.stroke();}
    }else{
      // Hexagonal facet of the elemental barrier.
      ctx.beginPath();for(let i=0;i<6;i++){const a=Math.PI/3*i;
        const x=-r*.12+Math.cos(a)*r*.43,y=Math.sin(a)*r*.82;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
      ctx.closePath();ctx.stroke();
    }
    ctx.restore();
  }
  // Short cel-style contact core, disappearing earlier than the pressure ring.
  if(k<.47){
    const s=(1-k/.47)*(strike?15:11)*size;
    ctx.beginPath();ctx.moveTo(-s,0);ctx.lineTo(-s*.22,-s*.27);ctx.lineTo(s*.17,-s*.9);
    ctx.lineTo(s*.30,-s*.22);ctx.lineTo(s*1.18,0);ctx.lineTo(s*.30,s*.22);
    ctx.lineTo(0,s*.72);ctx.lineTo(-s*.24,s*.29);ctx.closePath();
    ctx.fillStyle=edge;ctx.strokeStyle="#21172c";ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
    ctx.fillStyle=core;ctx.beginPath();ctx.ellipse(0,0,s*.44,s*.22,-.2,0,Math.PI*2);ctx.fill();
  }
  if(type!=="guard")drawElementAccent(ctx,el,0,0,r*.70,.60,k*1.5,1);
  ctx.restore();return true;
}
