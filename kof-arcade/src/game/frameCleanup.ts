// Elimina restos aislados del cuadro contiguo y localiza el apoyo real.
// Una sola lectura por cuadro; no se inspeccionan píxeles durante cada render.
type Cut = { image: CanvasImageSource; x:number; y:number; w:number; h:number; bottom:number; top:number };
const cache=new WeakMap<HTMLImageElement,Map<string,Cut>>();
export function cleanFrame(im:HTMLImageElement,x:number,y:number,w:number,h:number,threshold=.009):Cut {
  const fallback={image:im,x,y,w,h,bottom:h,top:0};
  if(typeof document==="undefined")return fallback;
  let map=cache.get(im);if(!map){map=new Map();cache.set(im,map);}
  const key=[x,y,w,h,threshold].join(",");const old=map.get(key);if(old)return old;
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
    const largest=Math.max(...sizes);if(!largest)return fallback;
    let top=h,bottom=0;
    // Conservar partes grandes separadas (armas/capa); descartar esquirlas.
    const keep=Math.max(14,largest*threshold);
    for(let i=0;i<w*h;i++){
      if(p[i*4+3]===0)continue;
      const label=labels[i];
      if(label&&sizes[label]<keep){p[i*4+3]=0;continue;}
      if(!label){
        const xx=i%w;let near=false;
        for(const n of [i-w,i+w,xx>0?i-1:-1,xx<w-1?i+1:-1])if(n>=0&&n<w*h&&sizes[labels[n]]>=keep)near=true;
        if(!near){p[i*4+3]=0;continue;}
      }
      if(p[i*4+3]>28){const yy=Math.floor(i/w);top=Math.min(top,yy);bottom=Math.max(bottom,yy+1);}
    }
    if(bottom<=top)return fallback;
    g.putImageData(pixels,0,0);
    const result={image:c,x:0,y:0,w,h,bottom,top};map.set(key,result);return result;
  }catch{map.set(key,fallback);return fallback;}
}
