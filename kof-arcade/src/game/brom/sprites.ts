import { motionActing } from "../airActing";
import { defenseShear } from "../defenseArt";
import { anchoredStrike, strikeShear } from "../strikeArt";
import { gaitFrame } from "../locomotionArt";
import { ceremonyShear, type RoundActing } from "../roundActing";
import { attackActing } from "../actionMotion";
import { reducedEffects } from "../comfort";
import { cinematicEnabled, applyPoseLean } from "../cinematicVisual";
import { animeEnabled, spriteSampling } from "../animeVisual";
import { fighterArt, getKingArtEnabled } from "../animeFighterArt";
import type { Fighter } from "../fighter";
import { GROUND_Y } from "../types";
import { cleanFrame } from "../frameCleanup";
import { BROM_MOVES } from "./config";
import bodyAtlasUrl from "../brom_sheet.webp";
import transformUrl from "../brom_trans.webp";
import effectAtlasUrl from "./effects.webp";
import reserveUrl from "./idle-reserve.webp?inline";

const FRAME_NAMES = [
  "entrada_01","entrada_02","reposo_01","reposo_02","caminar_01","caminar_02","caminar_03",
  "salto_01","salto_02","salto_03","puno_tirano","garra_carmesi","rodilla_imperial","patada_exterminio",
  "puno_abismo","ruptura_infernal","embestida_tirano","esfera_condenacion","armadura_infierno",
  "contraataque_imperial","escape_abismo","transformacion","juicio_emperador","victoria","derrota"
] as const;
type Frame = typeof FRAME_NAMES[number];
const FX_NAMES = ["corte","anillo","orbe","rayo","ruptura","fuego","onda","impacto","esfera","portal"] as const;
type Fx = typeof FX_NAMES[number];
// Los archivos se importan desde src: Vite genera URLs con hash y las adapta
// a GitHub Pages, cualquier subdirectorio y Android WebView. No depende de
// URLs relativas de public/ ni se recurre al antiguo Brom de casco/martillo.
const cache = new Map<string, HTMLImageElement>();
function image(url: string): HTMLImageElement {
  let im = cache.get(url);
  if (!im) { im = new Image(); im.decoding = "async"; im.src = url; cache.set(url, im); }
  return im;
}
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
const CELL_W = 360, CELL_H = 300, ATLAS_COLS = 5;
const FX_W = 210, FX_H = 160;
type Cut = { im: HTMLImageElement; sx: number; sy: number; sw: number; sh: number; frame: Frame };
const cell = (im: HTMLImageElement, frame: Frame, i: number, sw = CELL_W, sh = CELL_H): Cut =>
  ({im, frame, sx: (i % ATLAS_COLS) * sw, sy: Math.floor(i / ATLAS_COLS) * sh, sw, sh});
function pose(frame: Frame): Cut | undefined {
  const atlas = image(bodyAtlasUrl);
  if (frame === "transformacion") {
    const trans = image(transformUrl);
    if (ready(trans)) return cell(trans, "armadura_infierno", 0);
    if (ready(atlas)) return cell(atlas, "armadura_infierno", FRAME_NAMES.indexOf("armadura_infierno"));
  }
  if (ready(atlas)) return cell(atlas, frame, FRAME_NAMES.indexOf(frame));
  // La reserva está embebida en el JS. Aunque falle toda la descarga del atlas,
  // el luchador sigue siendo Brom de pelo blanco, nunca el personaje retirado.
  const reserve = image(reserveUrl);
  if (ready(reserve)) return cell(reserve, "reposo_01", 0);
  return undefined;
}
export function preloadBromAssets() {
  image(reserveUrl); image(bodyAtlasUrl); image(transformUrl); image(effectAtlasUrl);
}
/** Precalcula el tratamiento del atlas al cargar el combate, no dentro del
 * bucle por cada fotograma. Las pausas entregan el hilo al navegador. */
export async function prepareBromArt(current:()=>boolean=()=>true) {
  if(!animeEnabled()||!getKingArtEnabled()||typeof document==="undefined")return;
  const atlas=image(bodyAtlasUrl),trans=image(transformUrl),reserve=image(reserveUrl);
  for(const im of [atlas,trans,reserve]){
    try{await im.decode();}catch{continue;}
    if(!current())return;
    if(!ready(im))continue;
    const frames=im===atlas?FRAME_NAMES:["reposo_01" as Frame];
    for(let i=0;i<frames.length;i++){
      if(!current())return;
      const selected=cell(im,frames[i],i);
      const cut=cleanFrame(im,selected.sx,selected.sy,selected.sw,selected.sh);
      fighterArt("f2",cut);
      if(i%3===2)await new Promise<void>(ok=>setTimeout(ok,0));
    }
  }
  // Guardias/quieto bajo tienen su composición original; también se prepara.
  if(current()&&ready(atlas)){
    const lower=cell(atlas,"puno_tirano",FRAME_NAMES.indexOf("puno_tirano"));
    for(const guard of [true,false])for(const low of [true,false]){
      const name=guard?"salto_03":"reposo_01";
      const upper=cell(atlas,name,FRAME_NAMES.indexOf(name));
      const stance=composedStance(upper,lower,guard,low);
      if(stance)fighterArt("f2",{image:stance.canvas,x:0,y:0,w:420,h:stance.h});
    }
  }
}
// Iniciar decodificación del respaldo mientras se navega por el menú.
if (typeof Image !== "undefined") image(reserveUrl);

// El eje corresponde al centro corporal, no al centro de la capa o del efecto.
// Coordenadas sobre los PNG 720x600. Ajustes iniciales, independientes de la caja de golpe.
const ANCHOR: Partial<Record<Frame,number>> = {
  entrada_01:424,entrada_02:420,reposo_01:435,reposo_02:422,
  caminar_01:398,caminar_02:390,caminar_03:392,
  salto_01:402,salto_02:405,salto_03:380,
  puno_tirano:336,garra_carmesi:350,rodilla_imperial:378,patada_exterminio:306,
  puno_abismo:318,ruptura_infernal:185,embestida_tirano:337,esfera_condenacion:385,
  armadura_infierno:355,contraataque_imperial:340,escape_abismo:400,transformacion:360,
  victoria:355,derrota:360
};
const tick=(time:number,fps:number,n:number)=>Math.floor(Math.max(0,time)*fps)%n;
const walk:Frame[]=["caminar_01","caminar_02","caminar_03","caminar_02"];
const idle:Frame[]=["reposo_01","reposo_02"];
type PoseState = { frame:Frame, crouch?:boolean, guard?:boolean, rest?:boolean, angle?:number, scale?:number, dx?:number };

function actionPose(f:Fighter):PoseState {
  const m=f.move!;
  const t=f.moveTime, startup=t<m.startup, active=t<m.startup+m.active;
  const slice=(t-m.startup)/Math.max(.001,m.active)*(m.hits??1);
  const retract=active&&(m.hits??1)>1&&slice%1>.60;
  const pair=(wind:Frame,hit:Frame,finish:Frame="reposo_02"):PoseState=>({frame:startup||retract?wind:active?hit:finish});
  switch(m.id){
    case BROM_MOVES.abyss: return pair("garra_carmesi","puno_tirano");
    case BROM_MOVES.rupture: return startup?{frame:"rodilla_imperial",crouch:true}:{frame:active?"puno_tirano":"reposo_02",crouch:active,angle:active?.12:0};
    case BROM_MOVES.rush: return startup?{frame:"caminar_02",angle:.10}:active?{frame:"salto_01",angle:.08,dx:10}:{frame:"caminar_03"};
    case BROM_MOVES.eclipse: return startup?{frame:t<m.startup*.58?"entrada_02":"armadura_infierno",angle:-.02}:{frame:active?"garra_carmesi":"reposo_02",angle:active?.07:0};
    case BROM_MOVES.orb:
    case BROM_MOVES.super: return pair("esfera_condenacion","puno_tirano","reposo_01");
    case BROM_MOVES.dominion: return pair("garra_carmesi","puno_tirano");
    case BROM_MOVES.charge: return pair("armadura_infierno","contraataque_imperial");
    case BROM_MOVES.descent: return pair("salto_02","puno_tirano","salto_03");
    case BROM_MOVES.ultimate: return pair("garra_carmesi","puno_tirano","reposo_02");
    case "f2-p": return {frame:startup?"garra_carmesi":active?(tick(t,18,2)?"puno_tirano":"garra_carmesi"):"reposo_02"};
    case "f2-k": return pair("caminar_02","rodilla_imperial");
    case "jab":case "crouchJab": return {...pair("reposo_02","puno_tirano"),crouch:m.stance==="crouch"};
    case "crouchHeavyPunch": return {...pair("rodilla_imperial","garra_carmesi"),crouch:true};
    case "hook":case "overhead": return pair("reposo_01","garra_carmesi");
    case "crouchLightKick": return {...pair("rodilla_imperial","patada_exterminio"),crouch:true};
    case "kick":case "airKick": return pair("salto_03","rodilla_imperial");
    case "airHeavyKick":case "blowback":case "airBlowback":case "heavyKick": return pair("rodilla_imperial","patada_exterminio");
    case "sweep": return {...pair("rodilla_imperial","patada_exterminio"),crouch:true};
    case "airHeavyPunch":case "airPunch":return pair("salto_02","puno_tirano","salto_03");
    case "grab":return pair("reposo_02","garra_carmesi");
    default:return pair("reposo_02",m.button==="kick"?"patada_exterminio":"puno_tirano");
  }
}
export function bromPose(f:Fighter,time:number,lost=false,acting?:RoundActing):PoseState {
  if(acting){
    const age=acting.age;
    switch(acting.kind){
      case "defeat":return {frame:f.grounded?acting.still||age>=.38?"derrota":"rodilla_imperial":"salto_01"};
      case "timeout":return {frame:"reposo_01"};
      case "victory":return {frame:acting.still||age>=.55?"victoria":age>=.22?"entrada_02":"reposo_01"};
      case "intro":return {frame:acting.still||age>=1.1?"reposo_01":age<.45?"entrada_01":"entrada_02"};
      case "transform":return {frame:acting.still||age>=.74?"reposo_01":age<.16?"reposo_02":"entrada_02"};
    }
  }
  if(f.ko||lost) return {frame:"derrota"};
  switch(f.bromCinematicPose){
    case "punch":return {frame:"puno_tirano",dx:3};
    case "knee":return {frame:"rodilla_imperial",dx:4};
    case "hook":return {frame:"garra_carmesi",angle:.045};
    case "kick":return {frame:"patada_exterminio",dx:5};
    case "uppercut":return {frame:"salto_02",angle:-.10};
    case "windup":return {frame:"salto_03",guard:f.grounded,dx:-4};
    case "step":return {frame:walk[3-tick(time,12,4)],angle:-.06};
    case "charge":return {frame:"entrada_02",angle:-.025};
    case "beam":return {frame:"puno_tirano",angle:.035};
    case "recover":return {frame:"reposo_02"};
  }
  if(f.aldricCaught){const r=Math.min(1,f.flash/.105);return {frame:f.grounded?"reposo_02":"salto_02",angle:(f.grounded?0:-.15)+f.aldricRecoil*.18*r,dx:f.aldricRecoil*6*r};}
  if(f.bromDizzy)return {frame:"reposo_02",angle:Math.sin(time*15)*.06};
  if(f.downTimer>0) return f.downTimer>.35?{frame:"salto_01",angle:-Math.PI*.48,scale:.88,dx:14}:{frame:"rodilla_imperial",crouch:true};
  if(f.won) return {frame:"victoria"};
  if(f.presenting || f.tauntTime>0) return {frame:tick(time,2,2)?"entrada_02":"entrada_01"};
  if(f.bromCounterTime>0) return {frame:"contraataque_imperial"};
  if(f.defense?.type==="shield")return {frame:"salto_03",guard:true,crouch:f.crouching};
  if(f.defense?.type==="counter"||f.parryWindow>0)return {frame:"salto_03",guard:true,crouch:f.crouching};
  if(f.defense?.type==="dodge")return {frame:walk[3-tick(time,16,4)],angle:-.15};
  // La transformación se muestra mediante su aura, sin cambiar los píxeles del cuerpo.
  if(f.blocking||f.blockStun>0)return {frame:"salto_03",guard:true,crouch:f.crouching};
  if(f.stun>0||f.flash>0)return {frame:!f.grounded&&motionActing(f)?.kind==="hurt"?"salto_02":"reposo_02",angle:f.flash>0?-.16:-.04,dx:f.flash>0?-8:0};
  if(f.move)return actionPose(f);
  if(f.roll>0)return motionActing(f)?.kind==="roll"?{frame:"reposo_01",rest:true}:{frame:"salto_03",angle:(1-f.roll/.4)*Math.PI*2,scale:.72};
  if(!f.grounded)return {frame:f.vy< -200?"salto_01":f.vy<130?"salto_02":"salto_03"};
  if(motionActing(f)?.kind==="land")return {frame:"reposo_01",rest:true};
  if(f.crouching)return {frame:"reposo_01",rest:true,crouch:true};
  if(f.dash>0||Math.abs(f.vx)>18){
    if(cinematicEnabled()&&!reducedEffects())return {frame:walk[gaitFrame(f,4)],angle:f.dash>0?.07:0};
    const i=tick(time,f.dash>0?15:9,4);
    return {frame:walk[f.vx*f.facing<0?3-i:i],angle:f.dash>0?.07:0};
  }
  return {frame:idle[tick(time,2,2)]};
}

// Poses compuestas con el propio arte de Brom. El empalme de cintura se
// funde y se alinea por el eje del torso; los pies quedan sobre el suelo.
const stanceCache=new Map<string,{canvas:HTMLCanvasElement,h:number}>();
export function releaseBromAssets(){cache.clear();stanceCache.clear();}
export function bromCacheStats(){return {images:cache.size,stances:stanceCache.size};}
function composedStance(upper:Cut,lower:Cut,guard:boolean,low:boolean){
  if(typeof document==="undefined")return undefined;
  const key=guard+":"+low;
  const saved=stanceCache.get(key);if(saved)return saved;
  try{
    const top=guard?135:175,split=guard?145:170;
    const lowerH=Math.round((300-split)*(low?.72:1)),blend=12;
    const h=top+lowerH-blend;
    const canvas=document.createElement("canvas");canvas.width=420;canvas.height=h;
    const layer=document.createElement("canvas");layer.width=420;layer.height=top;
    const g=canvas.getContext("2d"),u=layer.getContext("2d");if(!g||!u)return undefined;
    const lo=cleanFrame(lower.im,lower.sx,lower.sy,lower.sw,lower.sh,.025);
    const up=cleanFrame(upper.im,upper.sx,upper.sy,upper.sw,upper.sh,.025);
    g.drawImage(lo.image,lo.x,lo.y+split,360,300-split,210-168,top-blend,360,lowerH);
    u.drawImage(up.image,up.x,up.y,360,top,210-(guard?224:217),0,360,top);
    u.globalCompositeOperation="destination-in";
    const fade=u.createLinearGradient(0,top-blend,0,top);
    fade.addColorStop(0,"#fff");fade.addColorStop(1,"rgba(255,255,255,0)");
    u.fillStyle=fade;u.fillRect(0,0,420,top);
    g.drawImage(layer,0,0);
    const final=cleanFrame(canvas as unknown as HTMLImageElement,0,0,420,h,.027);
    const result={canvas:final.image as HTMLCanvasElement,h};stanceCache.set(key,result);return result;
  }catch{return undefined;}
}

/** Recortes RGBA de Brom: no se dibuja texto ni la hoja completa. */
export function drawBromSprite(ctx:CanvasRenderingContext2D,f:Fighter,time:number,reflection:boolean,lost=false,acting?:RoundActing):boolean {
  const state=bromPose(f,time,lost,acting);
  const selected = pose(state.frame);
  // Si todavía se está decodificando, el render exclusivo consume el turno;
  // no se permite al motor de hojas o al cuerpo antiguo dibujar a f2.
  if (!selected) return true;
  const {im, sx, sy, sw, sh, frame} = selected;
  const scale=.305*(state.scale??1);
  const w=720*scale,h=600*scale;
  const planted=!acting&&!reflection&&!state.guard&&anchoredStrike(f);
  const brace=!acting&&!reflection&&state.guard?defenseShear(f):null;
  const motion=!acting?motionActing(f):null;
  if(!reflection){
    const air=Math.max(0,GROUND_Y-f.y);
    ctx.save();ctx.fillStyle=`rgba(0,0,0,${Math.max(.12,.42-air*.002)})`;
    ctx.beginPath();ctx.ellipse(f.x,GROUND_Y+2,Math.max(19,42-air*.12),7,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  ctx.save();ctx.translate(f.x,f.y);ctx.scale(f.facing,1);
  ctx.translate(planted||brace!==null||motion?0:state.dx??0,0);
  if(!planted&&!acting&&!reflection&&cinematicEnabled()&&!reducedEffects()&&f.move&&!f.move.motion&&f.move.button!=="super"&&!f.bromCinematicPose&&!f.aldricCaught&&!f.bromCaught&&!f.ko&&f.downTimer<=0&&!state.guard)ctx.translate(attackActing(f.char.id,f.move,f.moveTime).offset*.65,0);
  if (!reflection){if(acting)ctx.transform(1,0,ceremonyShear(f.char.id,acting),1,0,0);else if(brace!==null)ctx.transform(1,0,brace,1,0,0);else if(planted)ctx.transform(1,0,strikeShear(f,h),1,0,0);else if(motion)ctx.transform(1,0,motion.shear,1,0,0);else applyPoseLean(ctx,f,time);}
  if(state.angle&&!planted&&brace===null&&!motion){
    // Mantiene el centro de una caída/rodada cerca del suelo.
    if(f.ko||f.downTimer>0||f.roll>0){ctx.translate(0,-25);ctx.rotate(state.angle);ctx.translate(0,25);}
    else ctx.rotate(state.angle);
  }
  if (state.crouch&&!state.rest&&!state.guard&&!motion) ctx.scale(1,.76);
  const anchor=(ANCHOR[frame]??360)*scale;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=spriteSampling();
  if(f.transTime>0&&!reflection) {ctx.shadowColor="#a626f5";ctx.shadowBlur=7;}
  const paint=()=>{
    // Se reutilizan partes del atlas original: torso con ambos puños
    // levantados de salto_03 + piernas plantadas del reposo. No es rodillazo.
    // En agachado se baja la cadera; cabeza y torso conservan escala.
    if(state.guard||state.rest){
      const lower=pose("puno_tirano");
      if(lower&&lower.frame==="puno_tirano" && (frame==="salto_03"||frame==="reposo_01")){
        const composed=selected.im===lower.im?composedStance(selected,lower,!!state.guard,!!state.crouch):undefined;
        if(composed){
          const art=fighterArt("f2",{image:composed.canvas,x:0,y:0,w:420,h:composed.h});
          const height=composed.h*2*scale;
          if(motion?.dip){const split=Math.round(composed.h*.53),upper=split*2*scale,lower=(height-upper)*(1-motion.dip);
            ctx.drawImage(art.image,art.x,art.y,420,split,-420*scale,-upper-lower,840*scale,upper);
            ctx.drawImage(art.image,art.x,art.y+split,420,composed.h-split,-420*scale,-lower,840*scale,lower);
          }else ctx.drawImage(art.image,art.x,art.y,420,composed.h,-420*scale,-height,840*scale,height);
          return;
        }
        const split=state.guard?145:170,foot=300,lowerScale=state.crouch?.72:1;
        const lo=(foot-split)*2*scale*lowerScale*(1-(motion?.dip??0));
        const top=state.guard?135:175;
        const upperH=top*2*scale;
        const baseAnchor=(ANCHOR.puno_tirano??336)*scale;
        ctx.drawImage(lower.im,lower.sx,lower.sy+split,lower.sw,foot-split,-baseAnchor,-lo,w,lo);
        const topAnchor=(state.guard?448:435)*scale;
        ctx.drawImage(im,sx,sy,sw,top,-topAnchor,-lo-upperH,w,upperH);
        return;
      }
    }
    const cut=cleanFrame(im,sx,sy,sw,sh);
    // El recorte no altera el tamaño: se conserva el lienzo original.
    const art=fighterArt("f2",cut);
    if(motion?.dip){const split=Math.round(sh*.52),upper=h*split/sh,lower=(h-upper)*(1-motion.dip);
      ctx.drawImage(art.image,art.x,art.y,sw,split,-anchor,-upper-lower,w,upper);
      ctx.drawImage(art.image,art.x,art.y+split,sw,sh-split,-anchor,-lower,w,lower);
    }else ctx.drawImage(art.image,art.x,art.y,sw,sh,-anchor,-h,w,h);
  };
  paint();
  if(!acting&&f.flash>0&&!reflection&&!reducedEffects()){ctx.globalCompositeOperation="lighter";ctx.globalAlpha=.14;ctx.shadowBlur=0;paint();}
  ctx.restore();
  return true;
}

/** Efectos independientes: se pintan detrás del cuerpo y a tamaño acotado. */
export function drawBromFx(ctx:CanvasRenderingContext2D,name:Fx,x:number,y:number,w:number,h:number,alpha:number,flip=1):boolean {
  const im=image(effectAtlasUrl);
  if(!ready(im))return false;
  const i=FX_NAMES.indexOf(name);
  ctx.save();ctx.translate(x,y);ctx.scale(flip,1);ctx.globalAlpha=Math.max(0,Math.min(1,alpha));
  ctx.drawImage(im,(i%ATLAS_COLS)*FX_W,Math.floor(i/ATLAS_COLS)*FX_H,FX_W,FX_H,-w/2,-h/2,w,h);
  ctx.restore();return true;
}

/** Vista previa sin esqueleto genérico ni casco: usa el mismo dibujo del combate. */
export function drawBromPreview(ctx: CanvasRenderingContext2D): void {
  const selected = pose("reposo_01");
  if (!selected) return;
  const {im,sx,sy,sw,sh,frame}=selected;
  const scale=.305;
  const art=fighterArt("f2",{image:im,x:sx,y:sy,w:sw,h:sh});
  ctx.drawImage(art.image,art.x,art.y,sw,sh,-(ANCHOR[frame]??360)*scale,-600*scale,720*scale,600*scale);
}
