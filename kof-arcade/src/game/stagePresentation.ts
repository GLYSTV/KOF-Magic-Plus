import { landingCue, LAND_FX_DURATION } from "./airActing";
// F81–88: dirección ambiental por escenario. Sólo presentación; sin física.
import { animeEnabled } from "./animeVisual";
import { getQuality } from "./quality";
import { WIDTH, HEIGHT, GROUND_Y } from "./types";
import type { StageDef } from "./types";
import type { Fighter } from "./fighter";

export type Climate = "petals" | "sea" | "mist" | "sand" | "city" | "arena" | "embers" | "ice" | "arcane";
export type GroundMaterial = "stone" | "sand" | "street" | "canvas" | "ice" | "basalt";
export type AmbientKind = "wind" | "surf" | "crowd" | "falls" | "fire" | "frost" | "portal";
interface ArtDirection {
  shadow: string; light: string; lightX: number; lightY: number;
  climate: Climate; floor: GroundMaterial; audio: AmbientKind;
}
const p = (shadow:string, light:string, lightX:number, lightY:number, climate:Climate, floor:GroundMaterial, audio:AmbientKind):ArtDirection =>
  ({shadow, light, lightX, lightY, climate, floor, audio});
// Coordenadas en pantalla lógica, no en el mapa de colisiones.
export const STAGE_PRESENTATION: Readonly<Record<string,ArtDirection>> = {
  mba_templo:p("23,30,67","173,196,255",680,84,"petals","stone","wind"),
  mba_playa:p("49,35,72","255,186,101",490,160,"sea","stone","surf"),
  mba_montanas:p("29,64,91","178,230,255",215,90,"mist","stone","falls"),
  mba_desierto:p("65,37,41","255,207,122",497,146,"sand","sand","wind"),
  mba_barrio:p("38,48,64","255,231,181",315,73,"city","street","crowd"),
  mba_boxeo:p("13,21,55","143,186,255",480,75,"arena","canvas","crowd"),
  mba_murallas:p("41,45,73","255,221,161",470,65,"city","stone","wind"),
  mba_volcan:p("50,22,47","255,119,64",480,100,"embers","basalt","fire"),
  mba_neblina:p("35,36,65","199,216,244",620,140,"mist","stone","falls"),
  mba_ring_mar:p("15,27,65","162,210,255",480,89,"sea","canvas","surf"),
  torneo:p("22,28,57","255,227,151",480,167,"arena","stone","crowd"),
  templo:p("26,25,62","255,175,111",480,179,"petals","stone","wind"),
  playa:p("19,24,68","95,189,255",480,205,"city","street","crowd"),
  dragon:p("15,34,73","126,231,255",480,207,"arcane","stone","portal"),
  castillo:p("44,36,58","255,204,138",480,187,"arena","stone","crowd"),
  bosque:p("38,29,63","255,168,210",260,176,"petals","stone","falls"),
  mazmorra:p("29,20,57","192,130,255",480,192,"arcane","stone","portal"),
  puerto:p("46,33,64","255,176,102",480,182,"sea","stone","surf"),
  santuario:p("16,43,77","170,235,255",480,176,"ice","ice","frost"),
  volcan:p("53,20,37","255,133,64",480,203,"embers","basalt","fire"),
};
const fallback = STAGE_PRESENTATION.mba_templo;
export const stageArt = (id:string) => STAGE_PRESENTATION[id] ?? fallback;
type Ctx=CanvasRenderingContext2D;
const rgba=(rgb:string,a:number)=>"rgba("+rgb+","+a+")";
const TAU=Math.PI*2;
const fract=(x:number)=>x-Math.floor(x);
const noise=(i:number)=>fract(Math.sin(i*127.1+91.73)*43758.5453);
let cached:{id:string; canvas:HTMLCanvasElement}|undefined;
export function releaseStagePresentation(){cached=undefined;}
export function stagePresentationBytes(){return cached?WIDTH*HEIGHT*4:0;}
function glow(g:Ctx,x:number,y:number,rx:number,ry:number,color:string,opacity:number){
  g.save();g.translate(x,y);g.scale(rx,ry);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,rgba(color,opacity));grad.addColorStop(.48,rgba(color,opacity*.38));grad.addColorStop(1,rgba(color,0));
  g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
}
function createGrade(stage:StageDef){
  const c=document.createElement("canvas");c.width=WIDTH;c.height=HEIGHT;
  const g=c.getContext("2d")!, a=stageArt(stage.id);
  // Suaviza valores del fondo sin cubrir el suelo ni modificar el original.
  const vertical=g.createLinearGradient(0,0,0,HEIGHT);
  vertical.addColorStop(0,rgba(a.shadow,.07));
  vertical.addColorStop(.24,rgba(a.shadow,.19));
  vertical.addColorStop(.59,rgba(a.shadow,.24));
  vertical.addColorStop(.79,rgba(a.shadow,.085));
  vertical.addColorStop(1,rgba(a.shadow,.14));
  g.fillStyle=vertical;g.fillRect(0,0,WIDTH,HEIGHT);
  glow(g,a.lightX,a.lightY,315,190,a.light,.16);
  const vignette=g.createRadialGradient(480,270,260,480,270,555);
  vignette.addColorStop(0,rgba(a.shadow,0));vignette.addColorStop(1,rgba(a.shadow,.30));
  g.fillStyle=vignette;g.fillRect(0,0,WIDTH,HEIGHT);
  // Pista mate: luz de ambiente y sombra paralela al piso, no reflejos de luchadores.
  glow(g,a.lightX,465,420,48,a.light,.085);
  return c;
}
export function drawStageLighting(ctx:Ctx,stage:StageDef){
  if(!animeEnabled())return;
  if(!cached||cached.id!==stage.id)cached={id:stage.id,canvas:createGrade(stage)};
  ctx.save(); const res=ctx.canvas.width/WIDTH;
  ctx.setTransform(res,0,0,res,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
  ctx.drawImage(cached.canvas,0,0,WIDTH,HEIGHT);ctx.restore();
}
const colors:Record<Climate,string>={petals:"255,161,206",sea:"186,226,255",mist:"208,229,244",sand:"244,201,140",city:"255,232,178",arena:"197,218,255",embers:"255,139,56",ice:"188,235,255",arcane:"208,181,255"};
/** Dibuja a resolución de salida, detrás de las auras y de los personajes.
 * Limita partículas y evita cabecera/rótulos/piso en todos los niveles. */
export function drawStageAtmosphere(ctx:Ctx,stage:StageDef,t:number,pan:number,motion:boolean){
  if(!animeEnabled()||!motion)return;
  const a=stageArt(stage.id),q=getQuality(),count=q==="low"?7:q==="medium"?14:24;
  const res=ctx.canvas.width/WIDTH,color=colors[a.climate];
  ctx.save();ctx.setTransform(res,0,0,res,0,0);
  ctx.beginPath();ctx.rect(0,105,WIDTH,330);ctx.clip();
  if(q!=="low"&&(a.climate==="mist"||a.climate==="sea"||a.climate==="sand"||a.climate==="ice")){
    const dy=a.climate==="sea"?326:365;
    glow(ctx,245+Math.sin(t*.19)*55-pan*.06,dy,260,28,color,.085);
    glow(ctx,745+Math.cos(t*.17)*53-pan*.06,dy-12,230,30,color,.07);
  }
  // F96: animated distant light and midground weather, independent of gameplay.
  // Budgeted to keep phones in low quality at the original particle count.
  if(q!=="low"){
    const storm=a.climate==="sea"||a.climate==="arcane";
    if(storm){
      const cycle=fract(t/8.4+noise(stage.id.length*11));
      const envelope=Math.max(0,1-Math.abs(cycle-.32)/.075);
      if(envelope>0){
        const x=180+noise(Math.floor(t/8.4)+stage.id.length)*600;
        ctx.save();ctx.strokeStyle=rgba(a.light,.22*envelope);ctx.lineWidth=1.1;
        ctx.beginPath();ctx.moveTo(x,112);
        for(let j=1;j<=7;j++)ctx.lineTo(x+(noise(j*13+stage.id.length)-.5)*54,j*19+112);
        ctx.stroke();ctx.restore();
        glow(ctx,x,157,150,58,a.light,.08*envelope);
      }
    }
    if(a.climate==="city"||a.climate==="arena"||a.climate==="arcane"){
      const sweep=fract(t*.07+noise(stage.id.length))*WIDTH;
      glow(ctx,sweep,210,125,117,a.light,.064);
    }
    if(a.climate==="ice"||a.climate==="mist"||a.climate==="petals"){
      for(let j=0;j<3;j++){
        const x=fract(j*.37+t*.009-pan*.00018)*WIDTH;
        glow(ctx,x,178+j*37,162,12,color,.06);
      }
    }
  }
  // No parpadeos rápidos: envolvente suave. Semillas deterministas.
  for(let i=0;i<count;i++){
    const d=i%3===0?1:.55,phase=fract(t*(.035+.012*(i%4))+noise(i+17));
    const rise=a.climate==="embers"||a.climate==="arcane";
    const wind=a.climate==="sand"||a.climate==="sea"||a.climate==="city";
    const x=fract(noise(i+80)+(wind?phase*.58:t*.006*d)-pan*.00015*d)*WIDTH;
    const y=wind?125+noise(i+200)*299+Math.sin(t*.7+i)*6:125+(rise?1-phase:phase)*302;
    const opacity=Math.sin(Math.PI*phase)*d*(a.climate==="embers"?.62:.39);
    if(opacity<=0)continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(a.climate==="petals"?t*.7+i:wind?-.1:.3);
    ctx.fillStyle=rgba(color,opacity);
    if(a.climate==="petals"){ctx.beginPath();ctx.ellipse(0,0,3.8*d,1.8*d,0,0,TAU);ctx.fill();}
    else if(a.climate==="ice"){ctx.beginPath();ctx.moveTo(0,-3*d);ctx.lineTo(2*d,0);ctx.lineTo(0,3*d);ctx.lineTo(-2*d,0);ctx.closePath();ctx.fill();}
    else if(wind){ctx.fillRect(-4*d,0,8*d,1.1*d);}
    else{ctx.beginPath();ctx.arc(0,0,(a.climate==="embers"?2.2:1.7)*d,0,TAU);ctx.fill();}
    ctx.restore();
  }
  ctx.restore();
}
const groundColors:Record<GroundMaterial,string>={stone:"189,174,150",sand:"238,193,115",street:"181,178,173",canvas:"134,180,237",ice:"173,232,255",basalt:"231,126,75"};
/** Ground-specific landing debris, anchored at the actual physics crossing. */
export function drawStageLanding(ctx:Ctx,stage:StageDef,f:Fighter){
  const cue=landingCue(f);if(!cue)return false;
  const m=stageArt(stage.id).floor,col=groundColors[m],p=cue.age/LAND_FX_DURATION;
  const n={low:4,medium:6,high:10}[getQuality()];
  ctx.save();ctx.translate(cue.x,GROUND_Y);
  for(let i=0;i<n;i++){
    const dir=i%2?1:-1,u=(i+1)/n;
    const x=dir*(8+p*(22+40*u)*cue.strength),y=-2-Math.sin(Math.PI*p)*(4+14*u)*cue.strength;
    ctx.fillStyle=rgba(col,(1-p)*cue.strength*(m==="canvas"?.16:.52));
    ctx.beginPath();
    if(m==="ice"||m==="basalt"){ctx.moveTo(x,y-3);ctx.lineTo(x+dir*5,y);ctx.lineTo(x,y+2);ctx.closePath();}
    else ctx.ellipse(x,y,2+4*p,1.1+2*p,0,0,TAU);
    ctx.fill();
  }
  ctx.restore();return true;
}

/** Efecto de contacto añadido sólo cuando ya existe desplazamiento en suelo. */
export function drawStageFootwork(ctx:Ctx,stage:StageDef,f:Fighter,t:number){
  if(!animeEnabled()||!f.grounded||f.ko||f.downTimer>0||f.move||f.blocking||Math.abs(f.vx)<65||f.bromCaught||f.aldricCaught)return;
  const m=stageArt(stage.id).floor,col=groundColors[m],dir=Math.sign(f.vx),q=getQuality(),n=q==="low"?2:q==="medium"?4:6;
  ctx.save();ctx.translate(f.x,f.y);
  for(let i=0;i<n;i++){
    const z=fract(t*3+i/n),x=-dir*(10+z*28),y=-2-z*(m==="sand"?10:5);
    ctx.fillStyle=rgba(col,(1-z)*(m==="canvas"?.14:.38));
    ctx.beginPath();
    if(m==="ice"||m==="basalt"){ctx.moveTo(x,y-2);ctx.lineTo(x+4,y);ctx.lineTo(x,y+1.5);ctx.closePath();}
    else ctx.ellipse(x,y,2+4*z,1.1+1.5*z,0,0,TAU);
    ctx.fill();
  }
  ctx.restore();
}

interface ExistingContact {x:number;y:number;t:number;kind:string;size?:number;color?:string;ult?:boolean;contact?:{x:number;y:number;type:string}}
/** Reflejo de luz localizado en el piso durante contactos poderosos ya
 * registrados. No agrega daño, luz sobre cuerpos, avisos ni colisiones. */
export function drawStageImpactLight(ctx:Ctx,stage:StageDef,contacts:readonly ExistingContact[]){
  if(!animeEnabled()||!contacts.length)return;
  const material=stageArt(stage.id).floor,q=getQuality();
  const n=q==="low"?1:q==="medium"?2:3;
  let count=0;
  for(let i=contacts.length-1;i>=0&&count<n;i--){
    const fx=contacts[i],defensive=fx.contact?.type==="break"||fx.contact?.type==="parry",heavy=defensive||fx.ult||fx.kind==="super"||fx.kind==="bromBlast"||fx.kind==="aldricSlam"||fx.kind==="aldricSwordsHit"||(fx.kind==="hit"&&(fx.size??1)>=1.35);
    if(!heavy||fx.t<0||fx.t>=.23)continue;
    const point=fx.contact??fx;
    const h=GROUND_Y-point.y;
    if(h>175||h< -15)continue; // golpes aéreos altos no iluminan la pista
    const match=/^#([0-9a-f]{6})$/i.exec(fx.color??"");
    const hex=match?parseInt(match[1],16):null;
    const rgb=fx.contact?.type==="break"?"255,133,83":fx.contact?.type==="parry"?"118,238,255":hex===null?stageArt(stage.id).light:[hex>>16&255,hex>>8&255,hex&255].join(",");
    const decay=(1-fx.t/.23)**2,rough=material==="canvas"||material==="sand"?.62:1;
    ctx.save();ctx.beginPath();ctx.rect(0,GROUND_Y-1,WIDTH,45);ctx.clip();
    const power=(1-h/220)*decay*rough*(defensive?.70:1);
    glow(ctx,point.x,GROUND_Y+5,52+fx.t*180,8+fx.t*20,rgb,.28*power);
    // A short matte pressure trace follows the actual contact, not the legacy
    // torso location. Ice/stone take a thin trace; loose sand/canvas do not.
    if(q!=="low"&&material!=="sand"&&material!=="canvas"){
      ctx.strokeStyle=rgba(rgb,.22*power);ctx.lineWidth=material==="ice"?1.6:1;
      ctx.beginPath();ctx.ellipse(point.x,GROUND_Y+5,26+fx.t*130,3.5+fx.t*8,0,.15,Math.PI-.15);ctx.stroke();
    }
    ctx.restore();count++;
  }
}
