import { getQuality, type Quality } from "./quality";
import type { Fighter } from "./fighter";
import { cinematicEnabled } from "./cinematicVisual";
import { fighterArt, fighterArtEnabled } from "./animeFighterArt";
import { cleanFrame } from "./frameCleanup";
// Algunas hojas originales no contienen una patada sin espada o energía.
// Articulación de la pierna del propio dibujo RGBA, no un tercer miembro ni
// un personaje genérico. Coordenadas locales del fotograma de reposo.
type Leg = { hip:[number,number]; points:number[] };
const LEGS:Record<string,Leg>={
  f11:{hip:[121,111],points:[113,110,133,111,140,135,148,160,154,194,170,226,137,226,129,186,121,155,111,133]},
  f13:{hip:[129,106],points:[121,109,138,106,145,133,151,156,155,190,174,227,141,227,134,190,129,161,118,131]},
  f20:{hip:[147,108],points:[138,106,160,112,169,138,171,165,174,198,190,232,151,232,146,212,147,177,137,150]},
  f21:{hip:[124,92],points:[115,91,137,92,145,110,151,132,154,151,173,191,145,196,133,166,126,140,114,112]},
  f23:{hip:[119,108],points:[108,105,132,106,144,146,148,168,158,189,172,215,139,216,128,198,123,171,113,144]},
  f24:{hip:[104,112],points:[92,108,116,112,124,141,121,170,124,188,138,213,104,215,101,188,102,167,91,138]},
  f25:{hip:[125,119],points:[114,117,140,120,147,147,146,174,150,209,174,243,134,243,125,221,126,195,116,158]},
  f26:{hip:[110,105],points:[101,103,123,103,137,128,143,154,144,177,158,210,129,212,121,189,119,162,106,132]}
};
type Rig={body:HTMLCanvasElement;leg:HTMLCanvasElement;hip:[number,number]};
const rigs=new Map<string,Rig>();
let rigQuality:Quality|undefined;
function rigKey(id:string){
  const q=getQuality();
  if(q!==rigQuality){releaseLimbPoses();rigQuality=q;}
  return id+":"+Number(fighterArtEnabled(id));
}
function trace(g:CanvasRenderingContext2D,p:number[]){
  g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();
}
function getRig(id:string,img:HTMLImageElement,rect:[number,number,number,number]):Rig|undefined{
  const data=LEGS[id];if(!data||typeof document==="undefined")return;
  const key=rigKey(id);const previous=rigs.get(key);if(previous)return previous;
  try{
    const [x,y,w,h]=rect,cut=cleanFrame(img,x,y,w,h);
    const body=document.createElement("canvas"),leg=document.createElement("canvas");
    body.width=leg.width=w;body.height=leg.height=h;
    const b=body.getContext("2d"),l=leg.getContext("2d");if(!b||!l)return;
    const art=fighterArt(id,cut);
    b.drawImage(art.image,art.x,art.y,w,h,0,0,w,h);
    l.save();trace(l,data.points);l.clip();l.drawImage(body,0,0);l.restore();
    b.globalCompositeOperation="destination-out";trace(b,data.points);b.fill();
    const rig={body,leg,hip:data.hip};rigs.set(key,rig);return rig;
  }catch{return;}
}
export function hasArticulatedKick(id:string):boolean{return !!LEGS[id];}
export function drawArticulatedKick(ctx:CanvasRenderingContext2D,f:Fighter,img:HTMLImageElement,rect:[number,number,number,number],anchor:number,scale:number):boolean{
  const m=f.move;if(!m||m.button!=="kick"||m.kind!=="strike"||(m.motion&&m.id!==f.char.id+"-k"))return false;
  const rig=getRig(f.char.id,img,rect);if(!rig)return false;
  const t=f.moveTime,start=m.startup,end=start+m.active;
  const heavy=/heavy|sweep|blowback/i.test(m.id);
  let amount=0;
  if(t<start)amount=.42*Math.min(1,t/Math.max(.01,start));
  else if(t<=end){
    const k=(t-start)/Math.max(.01,m.active);
    const phase=(k*(m.hits??1))%1;
    amount=(m.hits??1)>1?.30+.70*Math.sin(Math.PI*phase):.88+.12*Math.sin(Math.PI*k);
  }else amount=.88*Math.max(0,1-(t-end)/Math.max(.01,m.recovery));
  if(cinematicEnabled()){
    // The active attack reaches full extension, retracting between multihits.
    // Endpoints are continuous; exact existing startup/active/recovery clocks.
    if(t<start)amount=.32*Math.max(0,Math.min(1,t/Math.max(.01,start)));
    else if(t<=end){const k=Math.max(0,Math.min(1,(t-start)/Math.max(.01,m.active)));amount=.32+.68*Math.sin(Math.PI*(k*(m.hits??1)%1));}
    else amount=.32*Math.max(0,1-(t-end)/Math.max(.01,m.recovery));
  }
  ctx.save();ctx.translate(-anchor*scale,-rect[3]*scale);ctx.scale(scale,scale);
  ctx.drawImage(rig.body,0,0);
  const [hx,hy]=rig.hip;ctx.translate(hx,hy);
  const angle=f.crouching?-.82:heavy?-1.62:-1.18;
  ctx.rotate(angle*amount);ctx.drawImage(rig.leg,-hx,-hy);
  ctx.restore();return true;
}

// Guardias sin un fotograma de antebrazos en la hoja: elevar los antebrazos
// recortados de la propia pose, en vez de sustituirlos por círculos de energía.
type Arm={pivot:[number,number];outline:number[];angle:number};
const ARMS:Record<string,Arm[]>={
  f11:[
    {pivot:[83,73],outline:[77,68,91,70,85,90,76,113,54,146,44,151,62,116,65,99,71,83],angle:2.20},
    {pivot:[136,95],outline:[130,89,140,89,148,107,157,125,179,151,174,154,151,135,141,122,135,109],angle:-2.28}
  ],
  f13:[
    {pivot:[91,77],outline:[85,70,101,74,95,97,88,120,73,120,75,104,80,88],angle:2.20},
    {pivot:[141,89],outline:[135,82,148,83,154,101,166,118,161,125,149,124,140,103],angle:-2.20}
  ],
  f21:[
    {pivot:[89,78],outline:[83,72,94,73,96,91,91,108,80,109,77,99],angle:2.25},
    {pivot:[136,74],outline:[128,66,139,65,145,83,157,90,156,105,142,105,135,90],angle:-2.16}
  ]
};
const guardRigs=new Map<string,HTMLCanvasElement>();
export function guardArtwork(id:string,img:HTMLImageElement,rect:[number,number,number,number]):HTMLCanvasElement|undefined{
  const arms=ARMS[id];if(!arms||typeof document==="undefined")return;
  const key=rigKey(id);const previous=guardRigs.get(key);if(previous)return previous;
  try{
    const [x,y,w,h]=rect,cut=cleanFrame(img,x,y,w,h),body=document.createElement("canvas");
    body.width=w;body.height=h;const g=body.getContext("2d");if(!g)return;
    const art=fighterArt(id,cut);
    g.drawImage(art.image,art.x,art.y,w,h,0,0,w,h);
    const limbs=arms.map(a=>{
      const c=document.createElement("canvas");c.width=w;c.height=h;const l=c.getContext("2d")!;
      trace(l,a.outline);l.clip();l.drawImage(body,0,0);
      return c;
    });
    g.globalCompositeOperation="destination-out";
    for(const a of arms){trace(g,a.outline);g.fill();}
    g.globalCompositeOperation="source-over";
    arms.forEach((a,i)=>{g.save();g.translate(...a.pivot);g.rotate(a.angle);g.drawImage(limbs[i],-a.pivot[0],-a.pivot[1]);g.restore();});
    guardRigs.set(key,body);return body;
  }catch{return;}
}

// Warm the original limb surfaces before the first physical guard or kick.
export function prepareLimbPoses(id:string,img:HTMLImageElement,rect:[number,number,number,number]){
  if(LEGS[id])getRig(id,img,rect);
  if(ARMS[id])guardArtwork(id,img,rect);
}
export function releaseLimbPoses(){rigs.clear();guardRigs.clear();rigQuality=undefined;}
export function limbPoseStats(){return {legs:rigs.size,guards:guardRigs.size};}
