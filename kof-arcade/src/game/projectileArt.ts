// F123: localized painted energy ribbons behind existing projectile cores.
// These shapes follow the actual Projectile; they never create a hit or a light flash.
import type { Fighter,Projectile } from "./fighter";
import { GROUND_Y } from "./types";
import { cinematicEnabled } from "./cinematicVisual";
import { reducedEffects } from "./comfort";
import { getQuality } from "./quality";
import { ELEMENT_COLORS,presentationOf } from "./rosterPresentation";
import { isAldricPower } from "./aldric/config";
const TAU=Math.PI*2;
export function projectileArtEligible(p:Projectile,f:Fighter):boolean {
  const d=p.move.projectile;
  // F167: also paint eligible special-move projectiles. Their gameplay data
  // remains owned by FightEngine; this layer only adds decorative rendering.
  const supportedShape=!!d&&(d.shape==="orb"||d.shape==="wave"||d.shape==="fire"||d.shape==="bigorb"||d.shape==="kunai");
  const regularMove=p.move.cost<200;
  const specialMove=p.move.cost>=200&&(p.move.tier==="max"||p.move.tier==="hidden"||p.move.button==="super");
  return !!d&&p.alive&&d.speed>0&&supportedShape&&(regularMove||specialMove)&&
    !isAldricPower(p.move.id)&&f.char.id!=="f2";
}
export function drawProjectileArt(ctx:CanvasRenderingContext2D,p:Projectile,f:Fighter){
  if(!cinematicEnabled()||reducedEffects()||!projectileArtEligible(p,f))return;
  const d=p.move.projectile!,el=presentationOf(f.char.id).element,palette=ELEMENT_COLORS[el];
  const q=getQuality(),n=q==="high"?6:q==="medium"?4:2;
  const rx=Math.max(8,Math.min(42,d.w*.5)),ry=Math.max(6,Math.min(30,d.h*.5));
  const spread=Math.min(1,.25+p.age*7);
  const remaining=Math.max(0,Math.min(1,(d.life-p.age)*9));
  const fade=spread*remaining;
  if(fade<=0)return;
  ctx.save();ctx.translate(p.x,GROUND_Y-p.height);ctx.scale(p.dir,1);
  const inherited=ctx.globalAlpha;
  // Soft translucent ribbon, narrow around actual projectile trajectory.
  const grad=ctx.createLinearGradient(-rx*2.8,0,rx*.95,0);
  grad.addColorStop(0,"#00000000");grad.addColorStop(.56,palette.edge);grad.addColorStop(1,palette.core);
  ctx.globalAlpha=inherited*.26*fade;ctx.fillStyle=grad;
  ctx.beginPath();ctx.moveTo(rx*.9,0);
  ctx.bezierCurveTo(rx*.2,-ry*.92,-rx*1.7,-ry*.34,-rx*2.8,-ry*.18);
  ctx.bezierCurveTo(-rx*1.5,ry*.75,-rx*.8,ry*.8,rx*.9,0);ctx.fill();
  // Nine distinctive accents: flame curves, ice facets, electric forks,
  // void arcs, leaves, metal slashes, light rays, wind and arcane diamonds.
  for(let i=0;i<n;i++){
    const u=(i+.5)/n,side=i%2?-1:1;
    const a=p.age*6+u*TAU, x=-rx*(.42+u*1.98),y=side*ry*(.62+.45*Math.sin(a));
    ctx.globalAlpha=inherited*fade*(.38+.22*(1-u));ctx.lineWidth=1.3+(1-u)*.9;
    ctx.strokeStyle=i%3===0?palette.core:palette.edge;ctx.fillStyle=palette.edge;
    ctx.beginPath();
    switch(el){
      case "fuego":ctx.moveTo(x-rx*.45,y+side*ry*.25);ctx.quadraticCurveTo(x-rx*.17,y-side*ry*.48,x+rx*.35,y);ctx.quadraticCurveTo(x,y+side*ry*.35,x-rx*.45,y+side*ry*.25);ctx.fill();break;
      case "hielo":ctx.moveTo(x+rx*.34,y);ctx.lineTo(x-rx*.22,y-side*ry*.27);ctx.lineTo(x-rx*.38,y+side*ry*.32);ctx.closePath();ctx.fill();ctx.stroke();break;
      case "rayo":ctx.moveTo(x-rx*.48,y);ctx.lineTo(x-rx*.12,y-side*ry*.35);ctx.lineTo(x+rx*.02,y+side*ry*.22);ctx.lineTo(x+rx*.34,y-side*ry*.19);ctx.stroke();break;
      case "sombra":ctx.ellipse(x,y,rx*.34,ry*.38,side*.23,-1.7,1.3);ctx.stroke();break;
      case "hojas":ctx.moveTo(x-rx*.4,y+side*ry*.17);ctx.quadraticCurveTo(x,y-side*ry*.42,x+rx*.27,y);ctx.quadraticCurveTo(x,y+side*ry*.42,x-rx*.4,y+side*ry*.17);ctx.fill();break;
      case "luz":ctx.moveTo(x-rx*.5,y+side*ry*.19);ctx.lineTo(x+rx*.38,y);ctx.lineTo(x-rx*.05,y-side*ry*.18);ctx.stroke();break;
      case "viento":ctx.moveTo(x-rx*.52,y+side*ry*.12);ctx.quadraticCurveTo(x,y-side*ry*.65,x+rx*.4,y);ctx.stroke();break;
      case "metal":ctx.moveTo(x-rx*.34,y+side*ry*.3);ctx.lineTo(x+rx*.41,y-side*ry*.28);ctx.stroke();break;
      case "arcano":ctx.moveTo(x-rx*.18,y);ctx.lineTo(x,y-side*ry*.27);ctx.lineTo(x+rx*.18,y);ctx.lineTo(x,y+side*ry*.27);ctx.closePath();ctx.stroke();break;
    }
  }
  // F168: boss supers receive a restrained identity sigil around the existing
  // projectile. This is paint only; the projectile and its collision stay untouched.
  if(f.char.boss && p.move.button==="super"){
    const bossId=f.char.id;
    const rune=bossId==="abaddon"?"#ff6957":bossId==="abaddon_ascendido"?"#f1a2ff":bossId==="senor_abismo"?"#8df4ac":"#ffffff";
    const r=Math.max(5,Math.min(rx*.72,ry*1.15));
    ctx.globalAlpha=inherited*.48*fade;ctx.strokeStyle=rune;ctx.lineWidth=1.35;
    ctx.beginPath();ctx.arc(0,0,r,-.92,2.2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-r*.72,-r*.18);ctx.lineTo(-r*.34,-r*.55);ctx.lineTo(r*.05,-r*.22);
    ctx.moveTo(r*.48,r*.12);ctx.lineTo(r*.78,r*.42);ctx.stroke();
    ctx.globalAlpha=inherited*.62*fade;ctx.fillStyle=rune;
    ctx.beginPath();ctx.arc(r*.1,-r*.08,Math.max(1.4,r*.07),0,TAU);ctx.fill();
  }
  ctx.restore();
}

export function projectileArtActive(p:Projectile,f:Fighter):boolean {
  return cinematicEnabled()&&!reducedEffects()&&projectileArtEligible(p,f);
}
/** Painted foreground head. Returns true only if it replaces a legacy
 * projectile (its hitbox, age, collision and damage remain in FightEngine). */
export function drawProjectileCore(ctx:CanvasRenderingContext2D,p:Projectile,f:Fighter):boolean {
  if(!projectileArtActive(p,f))return false;
  const d=p.move.projectile!,el=presentationOf(f.char.id).element,palette=ELEMENT_COLORS[el];
  const rx=Math.max(8,Math.min(42,d.w*.5)),ry=Math.max(6,Math.min(30,d.h*.5));
  const fade=Math.min(1,Math.max(0,(d.life-p.age)*12));
  if(fade<=0)return true;
  ctx.save();ctx.translate(p.x,GROUND_Y-p.height);ctx.scale(p.dir,1);
  const opacity=ctx.globalAlpha*fade;
  const glow=ctx.createRadialGradient(0,0,0,0,0,Math.max(rx,ry)*1.25);
  glow.addColorStop(0,palette.edge);glow.addColorStop(1,"#00000000");
  ctx.globalAlpha=opacity*.28;ctx.fillStyle=glow;ctx.beginPath();ctx.ellipse(0,0,rx*1.25,ry*1.25,0,0,TAU);ctx.fill();
  ctx.globalAlpha=opacity*.97;
  const grad=ctx.createLinearGradient(-rx,-ry,rx,ry);
  grad.addColorStop(0,"#22304b");grad.addColorStop(.35,palette.edge);grad.addColorStop(.58,palette.core);grad.addColorStop(.82,palette.edge);grad.addColorStop(1,"#233045");
  ctx.fillStyle=grad;ctx.strokeStyle=palette.edge;ctx.lineWidth=1.25;ctx.lineJoin="round";
  const light=()=>{ctx.strokeStyle=palette.core;ctx.lineWidth=1.5;ctx.globalAlpha=opacity*.86;ctx.stroke();};
  if(d.shape==="kunai"){
    // Long jewel-like head, with beveled facets instead of a flat white triangle.
    ctx.beginPath();ctx.moveTo(rx,0);ctx.lineTo(-rx*.36,-ry*.83);ctx.lineTo(-rx*.9,-ry*.23);
    ctx.lineTo(-rx*.8,ry*.37);ctx.lineTo(-rx*.36,ry*.76);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=palette.core;ctx.globalAlpha=opacity*.7;ctx.beginPath();ctx.moveTo(rx*.84,0);ctx.lineTo(-rx*.32,-ry*.58);ctx.lineTo(-rx*.55,-ry*.08);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(-rx*.55,-ry*.08);ctx.lineTo(rx*.84,0);light();
    ctx.globalAlpha=opacity*.50;ctx.strokeStyle="#15283e";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(rx*.84,0);ctx.lineTo(-rx*.37,ry*.48);ctx.lineTo(-rx*.75,ry*.22);ctx.stroke();
  }else if(el==="fuego"||d.shape==="fire"){
    // Tapered tongues wrap a hot core; each silhouette ends in a curved tip.
    const flutter=Math.sin(p.age*13)*ry*.11;
    ctx.beginPath();ctx.moveTo(rx,0);
    ctx.bezierCurveTo(rx*.46,-ry*.91,-rx*.14,-ry*.91,-rx*.96,-ry*.55+flutter);
    ctx.bezierCurveTo(-rx*.58,-ry*.15,-rx*.66,-ry*.03,-rx*1.15,ry*.36);
    ctx.bezierCurveTo(-rx*.25,ry*1.02,rx*.57,ry*.76,rx,0);ctx.fill();ctx.stroke();
    ctx.fillStyle=palette.core;ctx.globalAlpha=opacity*.92;ctx.beginPath();ctx.moveTo(rx*.72,0);
    ctx.bezierCurveTo(rx*.27,-ry*.49,-rx*.19,-ry*.3,-rx*.62,-ry*.05);
    ctx.bezierCurveTo(-rx*.19,ry*.44,rx*.25,ry*.41,rx*.72,0);ctx.fill();
    ctx.beginPath();ctx.moveTo(-rx*.7,-ry*.53+flutter);ctx.quadraticCurveTo(rx*.3,-ry*.77,rx*.72,-ry*.14);light();
  }else if(d.shape==="wave"){
    // Crescent with long tapered ends; the interior edge is translucent.
    ctx.beginPath();ctx.moveTo(-rx*.72,-ry);
    ctx.bezierCurveTo(rx*.55,-ry*1.04,rx*1.13,-ry*.38,rx*.96,0);
    ctx.bezierCurveTo(rx*1.02,ry*.51,rx*.39,ry*1.05,-rx*.72,ry);
    ctx.bezierCurveTo(rx*.25,ry*.38,rx*.49,-ry*.3,-rx*.72,-ry);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(-rx*.40,-ry*.93);ctx.bezierCurveTo(rx*.92,-ry*.65,rx*.87,ry*.64,-rx*.4,ry*.93);light();
    if(el==="rayo"){ctx.beginPath();ctx.moveTo(-rx*.9,-ry*.2);ctx.lineTo(-rx*.32,-ry*.31);ctx.lineTo(-rx*.12,ry*.24);ctx.lineTo(rx*.53,0);light();}
  }else{
    // Layered glass sphere: bounded textured nucleus and two thin orbital edges.
    const orb=ctx.createRadialGradient(-rx*.22,-ry*.26,0,0,0,Math.max(rx,ry));
    orb.addColorStop(0,el==="sombra"?"#251336":palette.core);orb.addColorStop(.42,el==="sombra"?"#39264a":palette.edge);
    orb.addColorStop(.74,el==="sombra"?palette.edge:palette.core);orb.addColorStop(1,"#25314e");
    ctx.fillStyle=orb;ctx.beginPath();ctx.ellipse(0,0,rx*.86,ry*.92,0,0,TAU);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,0,rx*.73,ry*.78,-.4,-2.6,-.41);light();
    ctx.globalAlpha=opacity*.68;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,rx,ry*.55,.4+p.age*.8,-1.6,1.6);ctx.stroke();
  }
  ctx.restore();return true;
}
