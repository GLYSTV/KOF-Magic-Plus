// F117/F120: small LRU for static, locally drawn armor parts.
// Cached resolution is independent of physics and of the scene's world scale.
import { getQuality, type Quality } from "./quality";
type Ctx=CanvasRenderingContext2D;
type Box={x:number;y:number;w:number;h:number};
type Entry={canvas:HTMLCanvasElement;bytes:number};
const limitFor=(q:Quality)=>(q==="high"?8:q==="medium"?4:2)*1024*1024;
let activeQuality:Quality|undefined;
let bytes=0,hits=0,misses=0,evictions=0;
const parts=new Map<string,Entry>();
export function bossPartCacheStats(){return {entries:parts.size,bytes,hits,misses,evictions,limit:limitFor(activeQuality??getQuality())};}
export function releaseBossPartCache(){parts.clear();activeQuality=undefined;bytes=hits=misses=evictions=0;}
/** A group rasterization is not equivalent to individual translucent fills.
 * In that situation (e.g. a fade) use the exact vector path instead. */
export function cachedBossPart(ctx:Ctx,key:string,box:Box,paint:(ctx:Ctx)=>void){
  if(typeof document==="undefined"||ctx.globalAlpha!==1||ctx.globalCompositeOperation!=="source-over"){
    paint(ctx);return;
  }
  const q=getQuality(),density=q==="high"?7:q==="medium"?5:3,limit=limitFor(q);
  // Never retain high-quality surfaces when the user switches to low.
  if(activeQuality!==q){evictions+=parts.size;parts.clear();bytes=0;activeQuality=q;}
  const k=q+":"+key;
  let part=parts.get(k);
  if(part){
    hits++;parts.delete(k);parts.set(k,part);
  }else{
    misses++;
    const w=Math.ceil(box.w*density),h=Math.ceil(box.h*density),size=w*h*4;
    if(size>limit){paint(ctx);return;}
    try{
      const c=document.createElement("canvas");c.width=w;c.height=h;
      const g=c.getContext("2d");
      if(!g){paint(ctx);return;}
      g.setTransform(w/box.w,0,0,h/box.h,-box.x*w/box.w,-box.y*h/box.h);
      g.lineJoin="round";g.lineCap="round";paint(g);
      while(bytes+size>limit&&parts.size){
        const first=parts.keys().next().value!;
        bytes-=parts.get(first)!.bytes;parts.delete(first);evictions++;
      }
      part={canvas:c,bytes:size};parts.set(k,part);bytes+=size;
    }catch{paint(ctx);return;}
  }
  ctx.save();
  try{ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    ctx.drawImage(part.canvas,box.x,box.y,box.w,box.h);
  }catch{paint(ctx);}
  finally{ctx.restore();}
}
