import type { Fighter } from "../fighter";
import { GROUND_Y } from "../types";
import { BROM_MOVES } from "./config";

const FRAME_NAMES = [
  "entrada_01","entrada_02","reposo_01","reposo_02","caminar_01","caminar_02","caminar_03",
  "salto_01","salto_02","salto_03","puno_tirano","garra_carmesi","rodilla_imperial","patada_exterminio",
  "puno_abismo","ruptura_infernal","embestida_tirano","esfera_condenacion","armadura_infierno",
  "contraataque_imperial","escape_abismo","transformacion","juicio_emperador","victoria","derrota"
] as const;
type Frame = typeof FRAME_NAMES[number];
const FX_NAMES = ["corte","anillo","orbe","rayo","ruptura","fuego","onda","impacto","esfera","portal"] as const;
type Fx = typeof FX_NAMES[number];
const base = "./sprites/brom/";
const cache = new Map<string,HTMLImageElement>();
function image(path:string):HTMLImageElement {
  let im = cache.get(path);
  if(!im){ im = new Image();im.decoding="async";im.src=base+path;cache.set(path,im); }
  return im;
}
const ready=(im:HTMLImageElement)=> im.complete && im.naturalWidth>0;
const pose=(name:Frame)=>image("frames/"+name+".png");
export function preloadBromAssets() {
  FRAME_NAMES.forEach(pose);
  FX_NAMES.forEach(n=>image("fx/"+n+".png"));
}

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
type PoseState = { frame:Frame, crouch?:boolean, angle?:number, scale?:number, dx?:number };

function actionPose(f:Fighter):PoseState {
  const m=f.move!;
  const t=f.moveTime, startup=t<m.startup, active=t<m.startup+m.active;
  const pair=(wind:Frame,hit:Frame,finish:Frame="reposo_02"):PoseState=>({frame:startup?wind:active?hit:finish});
  switch(m.id){
    case BROM_MOVES.abyss: return pair("garra_carmesi","puno_tirano");
    case BROM_MOVES.rupture: return startup?{frame:"rodilla_imperial",crouch:true}:{frame:active?"puno_tirano":"reposo_02",crouch:active,angle:active?.12:0};
    case BROM_MOVES.rush: return startup?{frame:"caminar_02",angle:.10}:active?{frame:"salto_01",angle:.08,dx:10}:{frame:"caminar_03"};
    case BROM_MOVES.orb:
    case BROM_MOVES.super: return pair("esfera_condenacion","puno_tirano","reposo_01");
    case BROM_MOVES.ultimate: return pair("entrada_02","garra_carmesi","reposo_02");
    case "f2-p": return {frame:startup?"garra_carmesi":active?(tick(t,18,2)?"puno_tirano":"garra_carmesi"):"reposo_02"};
    case "f2-k": return pair("caminar_02","rodilla_imperial");
    case "jab":case "crouchJab": return {...pair("reposo_02","puno_tirano"),crouch:m.stance==="crouch"};
    case "hook":case "overhead": return pair("reposo_01","garra_carmesi");
    case "kick":case "airKick": return pair("salto_03","rodilla_imperial");
    case "heavyKick": return pair("rodilla_imperial","patada_exterminio");
    case "sweep": return {...pair("rodilla_imperial","patada_exterminio"),crouch:true};
    case "airPunch":return pair("salto_02","puno_tirano","salto_03");
    case "grab":return pair("reposo_02","garra_carmesi");
    default:return pair("reposo_02",m.button==="kick"?"patada_exterminio":"puno_tirano");
  }
}
export function bromPose(f:Fighter,time:number,lost=false):PoseState {
  if(f.ko||lost) return {frame:"derrota"};
  if(f.downTimer>0) return f.downTimer>.35?{frame:"salto_01",angle:-Math.PI*.48,scale:.88,dx:14}:{frame:"rodilla_imperial",crouch:true};
  if(f.won) return {frame:"victoria"};
  if(f.presenting || f.tauntTime>0) return {frame:tick(time,2,2)?"entrada_02":"entrada_01"};
  if(f.bromCounterTime>0) return {frame:"contraataque_imperial"};
  if(f.defense?.type==="shield")return {frame:"armadura_infierno"};
  if(f.defense?.type==="counter")return {frame:"reposo_02",angle:-.05};
  if(f.defense?.type==="dodge")return {frame:walk[3-tick(time,16,4)],angle:-.15};
  if(f.transTime>11.3&&!f.move&&!f.stun)return {frame:"transformacion",scale:1.22};
  if(f.stun>0||f.flash>0)return {frame:"reposo_02",angle:-.15,dx:-8};
  if(f.move)return actionPose(f);
  if(f.roll>0)return {frame:"salto_03",angle:(1-f.roll/.4)*Math.PI*2,scale:.72};
  if(!f.grounded)return {frame:f.vy< -200?"salto_01":f.vy<130?"salto_02":"salto_03"};
  if(f.blocking)return {frame:"reposo_02",crouch:f.crouching,angle:-.08};
  if(f.crouching)return {frame:"rodilla_imperial",crouch:true};
  if(f.dash>0||Math.abs(f.vx)>18){
    const i=tick(time,f.dash>0?15:9,4);
    return {frame:walk[f.vx*f.facing<0?3-i:i],angle:f.dash>0?.07:0};
  }
  return {frame:idle[tick(time,2,2)]};
}

/** Recortes RGBA de Brom: no se dibuja texto ni la hoja completa. */
export function drawBromSprite(ctx:CanvasRenderingContext2D,f:Fighter,time:number,reflection:boolean,lost=false):boolean {
  const state=bromPose(f,time,lost);
  let im=pose(state.frame), frame=state.frame;
  if(!ready(im)){frame="reposo_01";im=pose(frame);if(!ready(im))return false;}
  const scale=.305*(state.scale??1);
  const w=720*scale,h=600*scale;
  if(!reflection){
    const air=Math.max(0,GROUND_Y-f.y);
    ctx.save();ctx.fillStyle=`rgba(0,0,0,${Math.max(.12,.42-air*.002)})`;
    ctx.beginPath();ctx.ellipse(f.x,GROUND_Y+2,Math.max(19,42-air*.12),7,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  ctx.save();ctx.translate(f.x,f.y);ctx.scale(f.facing,1);
  ctx.translate(state.dx??0,0);
  if(state.angle){
    // Mantiene el centro de una caída/rodada cerca del suelo.
    if(f.ko||f.downTimer>0||f.roll>0){ctx.translate(0,-25);ctx.rotate(state.angle);ctx.translate(0,25);}
    else ctx.rotate(state.angle);
  }
  ctx.scale(1,state.crouch?.73:1);
  const anchor=(ANCHOR[frame]??360)*scale;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  if(f.transTime>0&&!reflection) {ctx.shadowColor="#a626f5";ctx.shadowBlur=7;}
  ctx.drawImage(im,-anchor,-h,w,h);
  if(f.flash>0&&!reflection){ctx.globalCompositeOperation="lighter";ctx.globalAlpha=.20;ctx.shadowBlur=0;ctx.drawImage(im,-anchor,-h,w,h);}
  ctx.restore();
  return true;
}

/** Efectos independientes: se pintan detrás del cuerpo y a tamaño acotado. */
export function drawBromFx(ctx:CanvasRenderingContext2D,name:Fx,x:number,y:number,w:number,h:number,alpha:number,flip=1):boolean {
  const im=image("fx/"+name+".png");
  if(!ready(im))return false;
  ctx.save();ctx.translate(x,y);ctx.scale(flip,1);ctx.globalAlpha=Math.max(0,Math.min(1,alpha));
  ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();return true;
}
