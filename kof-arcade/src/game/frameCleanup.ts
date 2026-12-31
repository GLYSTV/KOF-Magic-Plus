import { getQuality } from "./quality";
// Elimina restos aislados del cuadro contiguo y localiza el apoyo real.
// Una sola lectura por cuadro; no se inspeccionan píxeles durante cada render.
type Cut = { image: CanvasImageSource; x:number; y:number; w:number; h:number; bottom:number; top:number };
let cache=new WeakMap<HTMLImageElement,Map<string,Cut>>();
const lru=new Map<Cut,{map:Map<string,Cut>;key:string;bytes:number}>();
let bytes=0;
function budget(){return (getQuality()==="low"?24:getQuality()==="medium"?40:64)*1024*1024;}
function prune(incoming=0){while(bytes+incoming>budget()&&lru.size){const [cut,entry]=lru.entries().next().value!;lru.delete(cut);entry.map.delete(entry.key);bytes-=entry.bytes;}}
export function cleanFrameStats(){return {bytes,entries:lru.size,limit:budget()};}
export function releaseCleanFrames(){cache=new WeakMap();lru.clear();bytes=0;}
function remember(cut:Cut,map:Map<string,Cut>,key:string){
  const size=cut.w*cut.h*4;
  prune(size);if(size>budget())return;
  map.set(key,cut);lru.set(cut,{map,key,bytes:size});bytes+=size;
}

export function cleanFrame(im:HTMLImageElement,x:number,y:number,w:number,h:number,threshold=.009):Cut {
  const fallback={image:im,x,y,w,h,bottom:h,top:0};
  if(typeof document==="undefined")return fallback;
  let map=cache.get(im);if(!map){map=new Map();cache.set(im,map);}
  prune();
  const key=[x,y,w,h,threshold].join(",");const old=map.get(key);
  if(old){const entry=lru.get(old);if(entry){lru.delete(old);lru.set(old,entry);}return old;}
  try{
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const g=c.getContext("2d",{willReadFrequently:true});if(!g)return fallback;
    g.drawImage(im,x,y,w,h,0,0,w,h);
    const pixels=g.getImageData(0,0,w,h),p=pixels.data;
    const labels=new Int32Array(w*h);const queue=new Int32Array(w*h);
    const sizes=[0];let id=0;
    for(let i=0;i<w*h;i++){
      if(labels[i]||p[i*4+3]<28)continue;
      id++;let head=0,tail=1;queue[0]=i;labels[i]=id;
      while(head<tail){
        const k=queue[head++],xx=k%w;
        const push=(n:number)=>{if(n>=0&&n<w*h&&!labels[n]&&p[n*4+3]>=28){labels[n]=id;queue[tail++]=n;}};
        if(xx>0)push(k-1);if(xx<w-1)push(k+1);push(k-w);push(k+w);
      }
      sizes[id]=tail;
    }
    let largest=0;for(const size of sizes)largest=Math.max(largest,size);if(!largest)return fallback;
    let top=h,bottom=0;
    // Conservar partes grandes separadas (armas/capa); descartar esquirlas.
    const keep=Math.max(14,largest*threshold);
    for(let i=0;i<w*h;i++){
      if(p[i*4+3]===0)continue;
      const label=labels[i];
      if(label&&sizes[label]<keep){p[i*4+3]=0;continue;}
      if(!label){
        const xx=i%w;const near=(i>=w&&sizes[labels[i-w]]>=keep)||(i+w<w*h&&sizes[labels[i+w]]>=keep)||(xx>0&&sizes[labels[i-1]]>=keep)||(xx<w-1&&sizes[labels[i+1]]>=keep);
        if(!near){p[i*4+3]=0;continue;}
      }
      if(p[i*4+3]>28){const yy=Math.floor(i/w);top=Math.min(top,yy);bottom=Math.max(bottom,yy+1);}
    }
    if(bottom<=top)return fallback;
    g.putImageData(pixels,0,0);
    const result={image:c,x:0,y:0,w,h,bottom,top};remember(result,map,key);return result;
  }catch{map.set(key,fallback);return fallback;}
}
