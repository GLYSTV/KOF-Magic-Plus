// F119: cinematic lighting volumes behind the action, no change to the source
// backdrop, camera, fighter lighting, gameplay, HUD or matte floor.
import { animeEnabled } from "./animeVisual";
import { getQuality } from "./quality";
import { stageArt, type Climate } from "./stagePresentation";
import { WIDTH, type StageDef } from "./types";
type Ctx=CanvasRenderingContext2D;
const TOP=105,HEIGHT=330,PAD=64,W=WIDTH+2*PAD;
const rgba=(rgb:string,a:number)=>`rgba(${rgb},${a})`;
const fract=(x:number)=>x-Math.floor(x);
const noise=(x:number)=>fract(Math.sin(x*49.17+72.53)*32718.06);
type DepthProfile={beams:number;slant:number;reach:number;haze:number;spread:number};
const profiles:Record<Climate,DepthProfile>={
  petals:{beams:4,slant:-155,reach:255,haze:.14,spread:100},
  sea:{beams:3,slant:95,reach:210,haze:.18,spread:165},
  mist:{beams:2,slant:150,reach:280,haze:.20,spread:210},
  sand:{beams:3,slant:-120,reach:240,haze:.18,spread:190},
  city:{beams:3,slant:45,reach:230,haze:.09,spread:100},
  arena:{beams:4,slant:110,reach:285,haze:.10,spread:108},
  embers:{beams:2,slant:-70,reach:210,haze:.17,spread:140},
  ice:{beams:3,slant:90,reach:270,haze:.16,spread:160},
  arcane:{beams:4,slant:-95,reach:270,haze:.14,spread:100},
};
let cached:{id:string;quality:string;canvas:HTMLCanvasElement}|undefined;
let builds=0,hits=0;
export function stageDepthStats(){return {entries:cached?1:0,bytes:cached?cached.canvas.width*cached.canvas.height*4:0,builds,hits};}
export function releaseStageDepth(){cached=undefined;builds=hits=0;}
function fog(ctx:Ctx,x:number,y:number,rx:number,ry:number,rgb:string,a:number){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const gr=ctx.createRadialGradient(0,0,0,0,0,1);gr.addColorStop(0,rgba(rgb,a));gr.addColorStop(.38,rgba(rgb,a*.53));gr.addColorStop(1,rgba(rgb,0));
  ctx.fillStyle=gr;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function beam(ctx:Ctx,x:number,y:number,dx:number,length:number,w:number,col:string,a:number){
  // Soft width ramp + tapered polygon, all in the cached local environment.
  const left=Math.min(x,x+dx-w),right=Math.max(x,x+dx+w);
  const grad=ctx.createLinearGradient(left,0,right,0);
  grad.addColorStop(0,rgba(col,0));grad.addColorStop(.25,rgba(col,a*.30));grad.addColorStop(.53,rgba(col,a));grad.addColorStop(.8,rgba(col,a*.27));grad.addColorStop(1,rgba(col,0));
  ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(x-8,y);ctx.lineTo(x+8,y);
  ctx.lineTo(x+dx+w,y+length);ctx.lineTo(x+dx-w,y+length);ctx.closePath();ctx.fill();
}
function build(stage:StageDef,q:string){
  const c=document.createElement("canvas");c.width=W;c.height=HEIGHT;
  const ctx=c.getContext("2d");if(!ctx)return;
  const art=stageArt(stage.id),p=profiles[art.climate];
  ctx.translate(PAD,0);
  const seed=[...stage.id].reduce((n,ch)=>n+ch.charCodeAt(0),0);
  const n=q==="low"?Math.min(2,p.beams):p.beams;
  for(let i=0;i<n;i++){
    // Stage-specific origin and angle; alternate mirrored arena lights.
    const x=art.climate==="arena"?(i+.5)*WIDTH/n:art.lightX+(i-(n-1)/2)*p.spread;
    const dir=art.climate==="arena"?(x<WIDTH/2?1:-1):1;
    const slant=p.slant*dir+(noise(seed+i)-.5)*55;
    beam(ctx,x,-25,slant,p.reach+((i%2)*45),42+(i%3)*22,art.light,q==="low"?.105:.145);
  }
  const y=art.climate==="sea"?218:art.climate==="embers"?262:243;
  fog(ctx,art.lightX-210,y,310,50,art.light,p.haze);
  fog(ctx,art.lightX+215,y-54,270,32,art.light,p.haze*.54);
  // A few long bands give separation between foreground and far scenery
  // without hiding the artwork; each stage's light and shadow palette is used.
  if(q!=="low"){
    const color=art.climate==="arcane"||art.climate==="ice"?art.light:art.shadow;
    for(let i=0;i<3;i++)fog(ctx,noise(seed+i*17)*WIDTH,165+i*47,260,14,color,.08);
  }
  // Fade top and bottom of the layer, guaranteeing no hard horizontal edge.
  ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation="destination-in";
  const mask=ctx.createLinearGradient(0,0,0,HEIGHT);mask.addColorStop(0,"rgba(0,0,0,0)");mask.addColorStop(.14,"#000");mask.addColorStop(.72,"#000");mask.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=mask;ctx.fillRect(0,0,W,HEIGHT);
  return c;
}
/** No layer in classic/OFF/reduced. One bounded texture + one composite draw. */
export function drawStageDepth(ctx:Ctx,stage:StageDef,t:number,pan:number,enabled:boolean){
  if(!enabled||!animeEnabled()||typeof document==="undefined")return;
  const q=getQuality();
  if(!cached||cached.id!==stage.id||cached.quality!==q){
    const canvas=build(stage,q);if(!canvas)return;
    cached={id:stage.id,quality:q,canvas};builds++;
  }else hits++;
  const res=ctx.canvas.width/WIDTH,clock=Number.isFinite(t)?t:0,offset=Math.max(-PAD+4,Math.min(PAD-4,-(Number.isFinite(pan)?pan:0)*.13+Math.sin(clock*.23)*13));
  ctx.save();ctx.setTransform(res,0,0,res,0,0);
  ctx.beginPath();ctx.rect(0,TOP,WIDTH,HEIGHT);ctx.clip();
  ctx.globalAlpha=(q==="low"?.76:1)*(.91+.09*Math.cos(clock*.36));
  ctx.globalCompositeOperation="source-over";ctx.drawImage(cached.canvas,-PAD+offset,TOP,W,HEIGHT);
  ctx.restore();
}
