import type { MoveDef } from "../characters";
import { GROUND_Y, LEFT_WALL, RIGHT_WALL } from "../types";
import { ALDRIC_MOVES } from "./config";

export type AldricKind = "dragon" | "swords";
export interface AldricSequence {
  kind:AldricKind; attacker:0|1; dir:1|-1; move:MoveDef; time:number;
  x:number; y:number; landingX:number; swing:number;
  hits:number; fullDamage:number; remainingDamage:number; slammed:boolean;
}
const unit=(n:number)=>Math.max(0,Math.min(1,n));
const mix=(a:number,b:number,k:number)=>a+(b-a)*k;
const ease=(k:number)=>k*k*(3-2*k);
const wall=(x:number)=>Math.max(LEFT_WALL+30,Math.min(RIGHT_WALL-30,x));

// Contacto inicial + 19 mordidas/descargas en ascenso. Luego 14
// contactos descendentes y el impacto 35 exactamente al tocar el suelo.
export const DRAGON = {rise:2.05, dive:2.29, slam:3.69, end:4.10,height:116} as const; // 60 % más rápido
export const DRAGON_HITS = [
  ...Array.from({length:20},(_,i)=>i*DRAGON.rise/19),
  ...Array.from({length:15},(_,i)=>mix(DRAGON.dive+.06,DRAGON.slam,i/14))
] as readonly number[];

export const SWORDS = {waves:5, perWave:5, interval:.158, gap:.85, last:4.20,end:4.88} as const;
export const SWORD_HITS = Array.from({length:25},(_,i)=>i===24?SWORDS.last:Math.floor(i/5)*SWORDS.gap+(i%5)*SWORDS.interval) as readonly number[];

export const aldricKind=(id:string):AldricKind=>id===ALDRIC_MOVES.dragon?"dragon":"swords";
export const hitTimes=(kind:AldricKind)=>kind==="dragon"?DRAGON_HITS:SWORD_HITS;
export const sequenceEnd=(kind:AldricKind)=>kind==="dragon"?DRAGON.end:SWORDS.end;

/** Fracciones del daño original, no 35/25 veces el daño de un súper. */
export function aldricHitWeight(kind:AldricKind,index:number):number{
  if(kind==="dragon")return index===34?.30:index<20?.35/20:.35/14;
  return index===24?.28:.72/24;
}

export function makeAldricSequence(kind:AldricKind,attacker:0|1,dir:1|-1,move:MoveDef,x:number,y:number,attX:number,fullDamage:number,firstDamage:number):AldricSequence{
  const landingX=wall(x+dir*(kind==="dragon"?48:30));
  const room=dir===1?RIGHT_WALL-30-x:x-(LEFT_WALL+30);
  // La hélice se vuelve hacia el interior al llegar al borde, sin atravesar
  // una pared ni invertir artificialmente la dirección del luchador.
  const swing=room>65?dir*48:-dir*Math.min(44,Math.max(12,Math.abs(x-attX)-55));
  return {kind,attacker,dir,move,time:0,x,y,landingX,swing,hits:1,fullDamage,remainingDamage:Math.max(0,fullDamage-firstDamage),slammed:false};
}

export function dragonTarget(seq:AldricSequence,time:number){
  const r=unit(time/DRAGON.rise),d=unit((time-DRAGON.dive)/(DRAGON.slam-DRAGON.dive));
  const top=Math.min(seq.y,GROUND_Y-DRAGON.height);
  // El avance vertical es continuo; la última cuarta parte de la caída
  // acelera mucho más que la bajada en espiral que la precede.
  const rise=.58*r+.42*ease(r),drop=.35*d+.65*d**4.1;
  const advance=time<DRAGON.rise?.50*ease(r):.50+.50*ease(d);
  const sway=time<DRAGON.rise?Math.sin(r*Math.PI*2.0)*Math.sin(r*Math.PI)
    :Math.sin(d*Math.PI*2.5)*Math.sin(d*Math.PI);
  return {x:wall(mix(seq.x,seq.landingX,advance)+seq.swing*sway),
    y:time<DRAGON.rise?mix(seq.y,top,rise):mix(top,GROUND_Y,drop)};
}
export function swordsTarget(seq:AldricSequence,time:number){
  const k=unit(time/SWORDS.last);
  return {x:wall(mix(seq.x,seq.landingX,ease(k))),y:mix(seq.y,GROUND_Y,ease(unit(time/.55)))};
}

/** Cada espada tiene una trayectoria propia, con punta en el lugar del golpe. */
export function swordRay(index:number,dir:1|-1){
  const wave=Math.floor(index/5),slot=index%5;
  const routes=[[-.26,-.12,0,.12,.26],[.68,.38,.03,-.38,-.68],
    [Math.PI-.52,-.54,Math.PI+.24,.48,Math.PI],
    [1.03,.72,-.67,1.12,-.94],[-.38,.82,Math.PI-.52,-.66,.12]];
  const base=routes[Math.min(4,wave)][slot];
  const angle=dir===1?base:Math.PI-base;
  const height=[88,113,63,103,78][slot];
  return {angle,height,length:index===24?155:84+((slot+wave)%3)*9,travel:index===24?165:105+wave*8};
}

/** El punto exacto del contacto y la fase de embestida del dragón comparten
 * el mismo reloj de combate, sin aleatoriedad entre dos teléfonos. */
export function dragonHead(seq:AldricSequence,t:number){
  const p=dragonTarget(seq,t),up=unit(t/DRAGON.rise),down=unit((t-DRAGON.dive)/(DRAGON.slam-DRAGON.dive));
  const times=DRAGON_HITS;
  let next=times.findIndex(v=>v>t);
  if(next===-1)next=times.length-1;
  const prev=times[Math.max(0,next-1)],span=Math.max(.03,times[next]-prev);
  const phase=unit((t-prev)/span),lunge=Math.sin(phase*Math.PI)**2;
  const spin=t<DRAGON.dive?up*Math.PI*3:Math.PI*3+down*Math.PI*3;
  const turn=.57*ease(unit((t-DRAGON.rise)/(DRAGON.dive-DRAGON.rise)))+.43*ease(down);
  const ascentAngle=-Math.PI/2*ease(unit(t/.24));
  const angle=ascentAngle+Math.PI*turn+.29*Math.sin(spin);
  return {x:p.x-seq.dir*(12+18*lunge)+Math.sin(spin)*18,y:p.y-87+12*lunge+Math.cos(spin)*10,
    angle,scale:.69+.10*Math.sin(Math.PI*up)-.09*turn*(1-down)+.11*down,lunge};
}
