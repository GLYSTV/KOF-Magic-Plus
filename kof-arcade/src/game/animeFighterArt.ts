import { getQuality, type Quality } from "./quality";
import { animeEnabled } from "./animeVisual";
import { ELEMENT_COLORS, isRosterArtId, presentationOf } from "./rosterPresentation";

/** Fase 64: tratamiento cel/ink sólo del arte de Aldric y Brom.
 * Las coordenadas de origen y destino, el alfa, los fotogramas y las
 * dimensiones físicas siguen siendo los del atlas original. */
type Region = { image: CanvasImageSource; x: number; y: number; w: number; h: number };
type Surface = { image: CanvasImageSource; x: number; y: number };
const ROSTER_KEY="mba_roster_anime_art";
let rosterEnabled:boolean|undefined;
export function getRosterArtEnabled():boolean {
  if(rosterEnabled!==undefined)return rosterEnabled;
  try{return rosterEnabled=globalThis.localStorage.getItem(ROSTER_KEY)!=="off";}catch{return rosterEnabled=true;}
}
export function setRosterArtEnabled(value:boolean):void {
  rosterEnabled=value;
  try{globalThis.localStorage.setItem(ROSTER_KEY,value?"on":"off");}catch{}
}
export function fighterArtEnabled(id:string):boolean {
  return animeEnabled()&&((id==="f1"||id==="f2")?getKingArtEnabled():isRosterArtId(id)&&getRosterArtEnabled());
}
const KEY="mba_king_anime_art";
let enabled:boolean|undefined;
export function getKingArtEnabled():boolean {
  if(enabled!==undefined)return enabled;
  try{return enabled=globalThis.localStorage.getItem(KEY)!=="off";}catch{return enabled=true;}
}
export function setKingArtEnabled(value:boolean):void {
  enabled=value;
  try{globalThis.localStorage.setItem(KEY,value?"on":"off");}catch{/* local only */}
}
const cache = new WeakMap<object, Map<string, Surface>>();
// Limit only the added RGBA surfaces (not the original atlas/cleanup cache).
// LRU across the roster prevents an entire tournament retaining every grade.
const BUDGET:Record<Quality,number>={low:20*1024*1024,medium:36*1024*1024,high:48*1024*1024};
let tier:Quality|undefined;
function cacheBudget(){const q=getQuality();if(q!==tier){releaseFighterArt();tier=q;}return BUDGET[q];}
let bytes=0;
const lru=new Map<Surface,{entries:Map<string,Surface>;key:string;bytes:number}>();
export function releaseFighterArt(){for(const info of lru.values())info.entries.delete(info.key);lru.clear();bytes=0;}
export function artCacheStats(){const limit=cacheBudget();return {bytes,limit,entries:lru.size};}
function touch(surface:Surface){
  const entry=lru.get(surface);if(!entry)return;
  lru.delete(surface);lru.set(surface,entry);
}
function remember(surface:Surface,entries:Map<string,Surface>,key:string,size:number){
  const limit=cacheBudget();
  while(bytes+size>limit&&lru.size){
    const first=lru.entries().next().value!;const [old,info]=first;
    lru.delete(old);info.entries.delete(info.key);bytes-=info.bytes;
  }
  if(size>limit)return;
  entries.set(key,surface);lru.set(surface,{entries,key,bytes:size});bytes+=size;
}
const levels = [0, 18, 42, 76, 118, 168, 216, 255];
const luminance = (r: number, g: number, b: number) => 0.2126*r + 0.7152*g + 0.0722*b;
const clamp = (v: number) => Math.max(0, Math.min(255, v));

function celTone(v: number): number {
  let i = 1;
  while (i < levels.length-1 && v > levels[i]) i++;
  const lo = levels[i-1], hi = levels[i];
  const k = (v-lo)/(hi-lo);
  // Sombras más planas con transición estrecha para conservar las facciones.
  const edge = Math.max(0, Math.min(1, (k-.38)/.24));
  const smooth = edge*edge*(3-2*edge);
  return lo+(hi-lo)*smooth;
}

/** Transforma RGB exclusivamente. Mantiene el alfa exacto, incluso en
 * reflejos, capas, pelo y bordes antialias. El cálculo usa el original,
 * nunca un vecino ya modificado, para que no dependa del orden de lectura. */
export function celInkPixels(src: Uint8ClampedArray, w: number, h: number, id: string, quality:Quality=getQuality()): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src);
  const n = w*h;
  const identity=ELEMENT_COLORS[presentationOf(id).element];
  const king=id==="f1"||id==="f2";
  const luma = new Float32Array(n);
  for(let i=0;i<n;i++) {
    const k=i*4;
    luma[i]=luminance(src[k],src[k+1],src[k+2]);
  }
  for(let i=0;i<n;i++) {
    const k=i*4, a=src[k+3];
    if(a===0) continue;
    const r=src[k], g=src[k+1], b=src[k+2], y=luma[i];
    const x=i%w;
    let acc=y*4, weights=4, minAlpha=255, maxLum=y;
    let upperAlpha=255,frontAlpha=255,upperLum=y,lowerLum=y;
    // Filtro de vecindad conservador: sólo comprime variaciones pequeñas;
    // el brillo de la espada, bordes de pelo y contraste de metal se retienen.
    for(let d=0;d<4;d++){
      const j=d===0?(x>0?i-1:-1):d===1?(x<w-1?i+1:-1):d===2?i-w:i+w;
      if(j<0||j>=n){minAlpha=0;if(d===1)frontAlpha=0;if(d===2)upperAlpha=0;continue;}
      const ja=src[j*4+3];
      if(d===1)frontAlpha=ja;if(d===2)upperAlpha=ja;
      minAlpha=Math.min(minAlpha,ja);
      if(ja<100)continue;
      if(d===2)upperLum=luma[j];if(d===3)lowerLum=luma[j];
      maxLum=Math.max(maxLum,luma[j]);
      if(Math.abs(luma[j]-y)<24&&Math.abs(src[j*4]-r)+Math.abs(src[j*4+1]-g)+Math.abs(src[j*4+2]-b)<65){
        acc+=luma[j];weights++;
      }
    }
    const mean=acc/weights;
    const cy=king?celTone(mean)*.88+y*.12:celTone(mean)*.67+y*.33;
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    // Conservar matices, con sombras frías y reflejos cálidos de metal.
    const sat=chroma>48?1.04:1.01;
    let rr=cy+(r-y)*sat, gg=cy+(g-y)*sat, bb=cy+(b-y)*sat;
    const dark=Math.max(0,1-y/95);
    if(id==="f1"){
      rr+=2*dark;gg+=5*dark;bb+=14*dark;
      if(r>b+24&&g>b+12&&y>65){rr+=4;gg+=2;bb-=2;}
      else if(b>r+12){rr-=2;bb+=5;}
    }else if(id==="f2") {
      rr+=9*dark;gg+=2*dark;bb+=15*dark;
      if(r>g+32&&r>b+16){rr+=3;gg-=2;bb-=1;}
      else if(chroma<42&&y>110){rr-=2;gg+=1;bb+=4;}
    }
    else {
      rr+=identity.shadow[0]*dark;gg+=identity.shadow[1]*dark;bb+=identity.shadow[2]*dark;
    }
    // Tinta interior, sin ampliar la máscara de la silueta. Los trazos
    // siguen los bordes originales, no agregan miembros, armas ni volumen.
    const border=a>145&&minAlpha<80 ? .42*(1-minAlpha/80) : 0;
    const detail=maxLum-y>36&&y<145 ? Math.min(.22,(maxLum-y-36)/170) : 0;
    const ink=Math.max(border,detail)*(king?1:.83);
    rr=rr*(1-ink)+13*ink;gg=gg*(1-ink)+12*ink;bb=bb*(1-ink)+25*ink;
    // Una línea de luz interior en los bordes superiores/frontales: separa
    // la silueta de fondos complejos sin añadir ningún píxel de cobertura.
    // La espada, metal, capa y pelo conservan su familia de color.
    const lit=Math.min(upperAlpha,frontAlpha);
    if(a>170&&lit<88&&y>28){
      const rim=(king?.46:.32)*(1-lit/88)*Math.min(1,(y-28)/65);
      const warm=r>b+24;
      const color=id==="f1"?(warm?[255,219,139]:[146,215,255]):id==="f2"?(warm?[255,125,111]:[200,186,255]):warm?[255,221,169]:identity.rim;
      rr=rr*(1-rim)+color[0]*rim;gg=gg*(1-rim)+color[1]*rim;bb=bb*(1-rim)+color[2]*rim;
    }
    // F121: separación de planos iluminados y sombras en el propio dibujo.
    // Sólo colores existentes: conserva el detalle fino de ojos y accesorios.
    // La luz direccional toma señales de la textura original, no inventa bordes.
    if(quality!=="low"&&a>100){
      const strength=quality==="high"?1:.64;
      const transition=Math.max(-1,Math.min(1,(y-mean)/13));
      const plane=Math.max(-1,Math.min(1,(lowerLum-upperLum)/54));
      const richness=Math.max(0,Math.min(1,chroma/70));
      const shadow=Math.max(0,1-y/105)*(.65+.35*richness);
      const light=Math.min(1,Math.max(0,(y-88)/105))*(.75+.25*Math.max(0,plane));
      const detailGain=transition*(4.5+2*richness)+plane*2.5;
      const tone=detailGain+light*6-shadow*5;
      // Un poco de rebote elemental, controlado por luminancia. Neutraliza
      // el tinte en colores muy oscuros y no agrega líneas al exterior.
      const reflected=light*(.045+.024*Math.max(0,plane))*(1-.45*richness);
      rr+=strength*(tone+(identity.rim[0]-y)*reflected+identity.shadow[0]*shadow*.24);
      gg+=strength*(tone+(identity.rim[1]-y)*reflected+identity.shadow[1]*shadow*.32);
      bb+=strength*(tone+(identity.rim[2]-y)*reflected+identity.shadow[2]*shadow*.42);
    }
    out[k]=clamp(rr);out[k+1]=clamp(gg);out[k+2]=clamp(bb);
  }
  return out;
}

/** Cache por imagen y rectángulo; una sola lectura y escritura de píxeles.
 * Si Canvas/lectura no está disponible, retorna el atlas original. */
export function fighterArt(id: string, region: Region): Surface {
  const original = {image:region.image,x:region.x,y:region.y};
  if(!fighterArtEnabled(id)||typeof document==="undefined")return original;
  cacheBudget();
  let entries=cache.get(region.image);
  if(!entries){entries=new Map();cache.set(region.image,entries);}
  const key=[id,region.x,region.y,region.w,region.h].join(":");
  const previous=entries.get(key);
  if(previous){touch(previous);return previous;}
  try{
    const c=document.createElement("canvas");
    c.width=region.w;c.height=region.h;
    const g=c.getContext("2d",{willReadFrequently:true});
    if(!g)return original;
    g.drawImage(region.image,region.x,region.y,region.w,region.h,0,0,region.w,region.h);
    const pixels=g.getImageData(0,0,region.w,region.h);
    pixels.data.set(celInkPixels(pixels.data,region.w,region.h,id));
    g.putImageData(pixels,0,0);
    const result={image:c,x:0,y:0};
    remember(result,entries,key,region.w*region.h*4);return result;
  }catch{
    return original;
  }
}
