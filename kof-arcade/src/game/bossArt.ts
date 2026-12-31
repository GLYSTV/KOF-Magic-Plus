// F113–115. Original articulated cel-shaded boss artwork.
// All coordinates are in the existing rig's local space. No combat dependencies.
import { getQuality } from "./quality";
import { reducedEffects } from "./comfort";
type Ctx = CanvasRenderingContext2D;
type Point = {x:number;y:number};
type Profile = {dark:string;shadow:string;plate:string;mid:string;light:string;edge:string;core:string;kind:0|1|2};
const profiles:Record<string,Profile>={
  abaddon:{dark:"#130d18",shadow:"#361725",plate:"#7d2634",mid:"#b65a49",light:"#ffd6a1",edge:"#de9854",core:"#ff6957",kind:0},
  abaddon_ascendido:{dark:"#151329",shadow:"#30254c",plate:"#594380",mid:"#9a85c8",light:"#eee8ff",edge:"#c49fed",core:"#f1a2ff",kind:1},
  senor_abismo:{dark:"#071b1b",shadow:"#123b37",plate:"#24665a",mid:"#5ea18a",light:"#e8fbc2",edge:"#b6cf78",core:"#8df4ac",kind:2},
};
export const bossArtProfile=(id:string)=>profiles[id];
const ink="#090b16";
const detailed=()=>getQuality()!=="low";
function poly(ctx:Ctx,points:number[],fill:string,stroke:string|null=ink,width=.85){
  ctx.beginPath();ctx.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function line(ctx:Ctx,points:number[],color:string,width=.75){
  ctx.beginPath();ctx.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function gem(ctx:Ctx,p:Profile,x:number,y:number,r:number){
  poly(ctx,[x,y-r,x+r*.72,y,x,y+r,x-r*.72,y],p.core,p.edge);
  poly(ctx,[x,y-r,x,y+r,x-r*.72,y],p.light,null);
}
// Identity motif: flame split, prism, or tri-spined abyss crest.
function seal(ctx:Ctx,p:Profile,x:number,y:number,r:number){
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);
  poly(ctx,[0,-1.25,1,-.55,.83,.66,0,1.15,-.83,.66,-1,-.55],p.dark,p.edge,.12);
  const paths=[
    [-.64,.38,-.09,-.95,.08,-.12,.56,-.58,.38,.62,0,.86,-.64,.38],
    [-.66,.42,0,-.92,.66,.42,0,.12,-.66,.42,0,.88,.66,.42],
    [-.68,-.62,-.45,.63,0,-.3,.45,.63,.68,-.62]
  ];
  line(ctx,paths[p.kind],p.core,.16);ctx.restore();
}
/** Helm uses the original head anchor, cheek envelope and horn height (-28). */
export function drawBossHelm(ctx:Ctx,p:Profile){
  ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
  // Original horn outlines and stroke width, with new interior facets.
  const horns=[[-8,-11,-18,-27,-2,-15],[4,-16,15,-28,10,-10]];
  for(const h of horns){
    poly(ctx,h,p.shadow,"rgba(4,6,14,0.62)",1);
    ctx.save();ctx.clip();
    poly(ctx,[h[2],h[3],h[4],h[5],(h[0]+h[4])/2,(h[1]+h[5])/2],p.mid,null);
    if(p.kind===0)line(ctx,[h[0]+1,h[1]-3,h[2]+3,h[3]+5],p.edge,1.1);
    else if(p.kind===1)line(ctx,[h[0],h[1]-2,h[4]-2,h[5]-2,h[2]+2,h[3]+3],p.light,.9);
    else line(ctx,[h[0],h[1]-3,h[4]-1,h[5]-2,h[2]+3,h[3]+4],p.edge,1.3);
    ctx.restore();
  }
  poly(ctx,[-12,-8,-8,-15,1,-17,10,-12,14,-4,12,8,7,14,-2,15,-10,9],p.shadow);
  poly(ctx,[-12,-8,-8,-15,1,-17,10,-12,12,-6,1,-9,-6,-4,-11,-2],p.plate);
  poly(ctx,[-8,-14,1,-17,10,-12,11,-9,2,-13,-4,-11],p.mid,null);
  poly(ctx,[-12,-4,-5,-4,-3,2,-5,10,-10,7],p.mid);
  poly(ctx,[-4,2,7,3,12,1,10,10,7,14,-2,14,-5,10],p.plate);
  poly(ctx,[0,5,9,4,6,12,1,12],p.shadow,null);
  poly(ctx,[-3,-5,3,-6,14,-4,12,2,2,2,-2,0],p.dark);
  poly(ctx,[2,-3,12,-3,10,-.6,4,.1],p.core,null);
  line(ctx,[5,-2.3,10,-2.5],p.light,1);
  if(p.kind===0){
    line(ctx,[-7,-12,-1,-8,4,-12],p.edge,1.1);
    line(ctx,[-2,5,1,10,7,9],p.edge,1);
  }else if(p.kind===1){
    gem(ctx,p,1,-11,3.5);line(ctx,[-9,-8,-5,-5,-7,4],p.light,1);
  }else{
    line(ctx,[-8,-10,-4,-14,0,-9,5,-14,9,-9],p.edge,1.2);
    line(ctx,[-2,5,1,9,3,5,6,10,8,5],p.edge,1);
  }
  line(ctx,[-9,-14,-3,-15],p.light,.65);
  if(detailed()){line(ctx,[-9,1,-7,5,-8,7],p.edge,.75);line(ctx,[2,12,6,12],p.mid,.85);}
  ctx.restore();
}
/** Segment plates ride along the existing limb endpoints; back limbs are shaded. */
export function drawBossSegment(ctx:Ctx,p:Profile,a:Point,b:Point,width:number,back=false){
  const len=Math.hypot(b.x-a.x,b.y-a.y);if(len<1)return;
  ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
  const w=width;
  poly(ctx,[len*.06,0,len*.19,-w,len*.69,-w*.82,len*.92,-w*.45,len*.98,0,len*.84,w*.66,len*.24,w],p.dark);
  poly(ctx,[len*.13,0,len*.23,-w*.83,len*.66,-w*.72,len*.86,-w*.32,len*.8,w*.32,len*.25,w*.74],back?p.shadow:p.plate);
  poly(ctx,[len*.23,-w*.83,len*.66,-w*.72,len*.86,-w*.32,len*.53,-w*.21,len*.21,-w*.21],back?p.plate:p.mid,null);
  line(ctx,[len*.23,-w*.56,len*.61,-w*.48,len*.75,-w*.14],p.edge,.85);
  for(let i=0;i<(detailed()?2:1);i++){
    const x=len*(.45+i*.21);line(ctx,[x-w*.25,-w*.16,x+w*.25,0,x-w*.25,w*.28],p.kind===2?p.edge:p.core,.8);
  }
  ctx.restore();
}
export function drawBossJoint(ctx:Ctx,p:Profile,at:Point,r:number,back=false){
  ctx.save();ctx.translate(at.x,at.y);
  poly(ctx,[-r,0,-r*.55,-r*.8,r*.55,-r*.8,r,0,r*.55,r*.8,-r*.55,r*.8],back?p.shadow:p.plate);
  line(ctx,[-r*.6,-r*.35,0,-r*.6,r*.6,-r*.35],p.edge,.85);
  ctx.restore();
}
/** Called with torso-local origin at hip; clipped to the original cuirass. */
export function drawBossCuirass(ctx:Ctx,p:Profile,b:number){
  ctx.save();ctx.scale(b,1);
  poly(ctx,[-15,-47,12,-47,14,-34,10,-19,10,-2,-11,-2,-14,-23],p.dark);
  for(let i=0;i<3;i++){
    const y=-27+i*8,w=12-i*.8;
    poly(ctx,[-w,y,w,y,w*.84,y+6,1,y+9,-w*.89,y+6],i%2?p.shadow:p.plate);
    line(ctx,[-w*.88,y+1,1,y+4,w*.84,y+1],p.mid,.85);
  }
  poly(ctx,[-13,-46,-4,-45,1,-37,7,-45,13,-43,15,-33,9,-25,1,-20,-10,-25,-14,-35],p.plate);
  poly(ctx,[-13,-45,-4,-44,1,-37,-1,-29,-9,-32],p.mid,null);
  poly(ctx,[7,-44,13,-42,14,-34,9,-28,2,-31],p.mid,null);
  line(ctx,[-12,-42,-7,-39,-1,-33,7,-39,11,-42],p.edge,1.15);
  line(ctx,[-12,-32,-8,-27,1,-23,9,-27,13,-32],p.edge,.85);
  seal(ctx,p,1,-34,5.2);
  if(detailed()){
    line(ctx,[-12,-36,-9,-32],p.light,.9);
    line(ctx,[8,-36,11,-39],p.light,.9);
    for(const x of [-8,9])for(const y of [-19,-10]){ctx.fillStyle=p.edge;ctx.fillRect(x-.6,y-.6,1.2,1.2);}
  }
  ctx.restore();
}
/** Distinct overlapping shoulder plates, constrained to the existing pauldrons. */
export function drawBossShoulder(ctx:Ctx,p:Profile,b:number,back=false){
  ctx.save();ctx.scale(b,b);
  const silhouette=p.kind===0?[-10,2,-9,-5,-3,-8,5,-7,10,-2,8,5,1,7,-6,5]
      :p.kind===1?[-10,1,-7,-6,0,-8,7,-6,10,0,4,7,-4,5]
      :[-10,2,-8,-5,-3,-8,0,-5,5,-7,10,-1,8,5,0,7,-6,5];
  poly(ctx,silhouette,p.shadow);
  poly(ctx,[-9,1,-6,-5,0,-6,6,-4,9,0,5,3,-1,4,-6,3],back?p.plate:p.mid);
  poly(ctx,[-8,1,-1,0,6,1,5,5,-1,6,-6,4],p.plate);
  line(ctx,[-7,-3,-1,-5,6,-3],p.edge,1);
  if(p.kind===1)gem(ctx,p,0,-1,2.6);
  else line(ctx,p.kind===0?[-4,-1,0,3,4,-1]:[-4,-1,-2,3,0,0,2,3,4,-1],p.core,1);
  ctx.restore();
}
/** Blade length and grip anchor are unchanged (tip x=52). */
export function drawBossSword(ctx:Ctx,p:Profile,t:number){
  ctx.save();
  poly(ctx,[-10,-2,3,-2,3,2,-10,2],p.dark);gem(ctx,p,-10,0,2.8);
  if(detailed())for(let x=-6;x<2;x+=2)line(ctx,[x,-1.7,x+1,1.7],p.mid,.55);
  const guard=p.kind===0?[-2,-8,5,-6,9,-3,9,3,5,6,-2,8,2,1,2,-1]
      :p.kind===1?[0,-8,8,-4,6,0,8,4,0,8,3,0]
      :[-1,-8,4,-6,7,-8,9,-3,6,0,9,3,7,8,4,6,-1,8,2,0];
  poly(ctx,guard,p.plate,p.edge,1);
  const blade=p.kind===0?[6,-5,18,-5,20,-3.9,42,-3,52,0,43,3.5,17,4.6,6,5]
      :p.kind===1?[6,-4,15,-6,22,-4,43,-2.8,52,0,43,2.8,22,4,15,6,6,4]
      :[6,-5,15,-4,20,-5,32,-3.5,37,-4,52,0,37,4,32,3,20,5,15,4,6,5];
  poly(ctx,blade,p.shadow,p.edge,.9);
  poly(ctx,[7,-3.8,15,-3.4,42,-2,51,0,16,-.1,7,1],p.mid,null);
  line(ctx,[8,-3,16,-3,42,-1.7,50,0],p.light,.8);
  line(ctx,[9,0,18,1.4,26,0,35,1,46,.2],p.core,.9);
  gem(ctx,p,7,0,2.1);
  if(!reducedEffects()&&detailed()){
    const x=12+((Math.sin(t*2.4)+1)*.5)*29;line(ctx,[x,-2,x+5,-1.6],p.light,1.2);
  }
  ctx.restore();
}
/** Portrait drawn from the same helm and armor, without loading additional textures. */
export function drawBossPortrait(ctx:Ctx,p:Profile,x:number,y:number,w:number,h:number){
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.fillStyle=p.dark;ctx.fillRect(x,y,w,h);
  ctx.translate(x+w*.48,y+h*.5);const s=Math.min(w/42,h/56);ctx.scale(s,s);
  ctx.fillStyle=p.shadow;ctx.beginPath();ctx.arc(0,0,23,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.translate(0,45);drawBossCuirass(ctx,p,1.25);ctx.restore();
  ctx.save();ctx.translate(-11,16);drawBossShoulder(ctx,p,1.1,true);ctx.restore();
  ctx.save();ctx.translate(11,17);drawBossShoulder(ctx,p,1.1);ctx.restore();
  ctx.translate(0,-3);drawBossHelm(ctx,p);ctx.restore();
}
/** Local phase accent. Fixed budgets; calm mode is static and low alpha. */
export function drawBossPresence(ctx:Ctx,p:Profile,x:number,y:number,phase:number,t:number){
  if(phase<2)return;
  const calm=reducedEffects(),q=getQuality(),strong=phase>=3;
  const r=strong?118:91,count=calm?0:q==="low"?4:q==="medium"?7:11;
  const clock=calm?0:t;
  ctx.save();ctx.translate(x,y);
  const g=ctx.createRadialGradient(0,-74,6,0,-74,r);
  g.addColorStop(0,p.core+"18");g.addColorStop(.58,p.edge+(strong?"30":"20"));g.addColorStop(1,p.dark+"00");
  ctx.fillStyle=g;ctx.fillRect(-r,-74-r,r*2,r*2);
  ctx.strokeStyle=p.edge+(calm?"36":"70");ctx.lineWidth=1.2;
  ctx.beginPath();ctx.ellipse(0,1,strong?58:46,strong?12:9,0,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<count;i++){
    const a=clock*(strong?1.2:.7)+i*Math.PI*2/count;
    const xx=Math.cos(a)*(36+i%3*8), yy=-20-((clock*.44+i*.137)%1)*134;
    ctx.globalAlpha=.28+.30*(1-((clock*.44+i*.137)%1));
    ctx.save();ctx.translate(xx,yy);
    if(p.kind===0)poly(ctx,[0,-6,2,0,0,2,-2,-1],p.core,null);
    else if(p.kind===1)poly(ctx,[0,-4,3,0,0,4,-3,0],p.core,null);
    else line(ctx,[-3,-3,0,3,3,-3],p.core,1.5);
    ctx.restore();
  }
  ctx.restore();
}
