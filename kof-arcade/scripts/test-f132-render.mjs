import assert from "node:assert/strict";
import fs from "node:fs";
import {loadGame,prepare,arena,createCanvas} from "./f108-canvas.mjs";
const g=await loadGame();
g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);g.setQuality("high");
const roster=[...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES];
const canvas=createCanvas(480,360),ctx=canvas.getContext("2d");
const clear=()=>{ctx.resetTransform();ctx.globalAlpha=1;ctx.clearRect(0,0,480,360);};
const pixels=()=>Buffer.from(ctx.getImageData(0,0,480,360).data);
const bounds=()=>{const data=pixels();let l=480,r=-1,t=360,b=-1;for(let y=0;y<360;y++)for(let x=0;x<480;x++)if(data[(y*480+x)*4+3]>16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return {l,r,t,b};};
const gallery=createCanvas(1280,1140),gg=gallery.getContext("2d");
gg.fillStyle="#101826";gg.fillRect(0,0,1280,1140);gg.fillStyle="#eaf1ff";gg.font="bold 25px sans-serif";gg.fillText("MAGIC BATTLE ARENA · F132 · GUARDIA REAL",16,32);
// These four original slots include baked magic halos, not a physical guard.
for(const [id,frame] of [["f6",1],["f8",1],["f18",1],["f26",40]]){
 const f=new g.Fighter(roster.find(c=>c.id===id),0,240,1);f.presenting=false;f.y=g.GROUND_Y;f.blocking=true;assert.equal(g.slashFrame(f,.4),frame);
}
let poses=0,defenses=0;
for(const [i,char] of roster.entries()){
  await prepare(g,[char.id]);
  for(const face of [1,-1])for(const low of [false,true]){
    const f=new g.Fighter(char,0,240,face);f.presenting=false;f.y=g.GROUND_Y;f.blocking=true;f.crouching=low;f.blockStun=.16;
    const shear=g.defenseShear(f);assert(shear>0&&shear<.16,char.id);
    const before=JSON.stringify([f.x,f.y,f.pose,f.hurtbox,f.blockStun,f.hp]);
    const transforms=[];
    const traced=new Proxy(ctx,{get(target,key){const v=target[key];if(key==="transform")return (...args)=>{transforms.push(args);return v.apply(target,args);};return typeof v==="function"?v.bind(target):v;},set(target,key,value){target[key]=value;return true;}});
    clear();ctx.translate(0,316-g.GROUND_Y);const matrix=ctx.getTransform();g.drawFighter(traced,f,.4);
    assert(transforms.some(a=>a[0]===1&&a[1]===0&&Math.abs(a[2]-shear)<1e-8&&a[3]===1&&a[4]===0&&a[5]===0),char.id);
    assert.deepEqual(ctx.getTransform(),matrix);assert(bounds().t<290,char.id);assert.equal(JSON.stringify([f.x,f.y,f.pose,f.hurtbox,f.blockStun,f.hp]),before);poses++;
    f.blockStun=0;assert(g.defenseShear(f)<shear);
    f.blocking=false;f.parryWindow=.087;assert(g.defenseShear(f)<0);
    f.parryWindow=0;assert.equal(g.defenseShear(f),null);
    f.blocking=true;f.aldricCaught=true;assert.equal(g.defenseShear(f),null);f.aldricCaught=false;
    g.setReducedEffects(true);assert.equal(g.defenseShear(f),null);g.setReducedEffects(false);
    g.setVisualProfile("classic");assert.equal(g.defenseShear(f),null);g.setVisualProfile("anime");
  }
  const f=new g.Fighter(char,0,240,1);f.presenting=false;f.y=g.GROUND_Y;
  for(const d of g.defensesOf(char).filter(d=>d.type==="shield"||d.type==="counter")){
    f.defense=d;f.defTime=d.duration*.55;
    for(const q of ["low","medium","high"]){g.setQuality(q);clear();ctx.translate(0,315-g.GROUND_Y);ctx.globalAlpha=.65;const m=ctx.getTransform(),alpha=ctx.globalAlpha;assert(g.drawDefenseArt(ctx,f));const a=pixels(),b=bounds();assert(b.l>=240&&b.r<=326&&b.t>=150&&b.b<=300,char.id+JSON.stringify(b));assert.equal(ctx.globalAlpha,alpha);assert.deepEqual(ctx.getTransform(),m);clear();ctx.translate(0,315-g.GROUND_Y);ctx.globalAlpha=.65;g.drawDefenseArt(ctx,f);assert(a.equals(pixels()));defenses++;}
    f.defTime=0;clear();assert(!g.drawDefenseArt(ctx,f));assert(!pixels().some(Boolean));
  }
  g.setQuality("high");f.defense=null;f.blocking=true;f.blockStun=.16;f.crouching=i%2===1;f.y=g.GROUND_Y;
  const x=8+i%6*212,y=48+Math.floor(i/6)*215;gg.fillStyle="#202d3e";gg.fillRect(x,y,205,207);gg.fillStyle="#eaf0ff";gg.font="bold 13px sans-serif";gg.fillText(char.name,x+6,y+18,193);
  gg.save();gg.beginPath();gg.rect(x+1,y+22,202,182);gg.clip();gg.translate(x+102,y+191);gg.scale(.73,.73);gg.translate(-f.x,-f.y);g.drawFighter(gg,f,.4);gg.restore();
  g.releaseSprites();
}
assert.equal(poses,116);assert.equal(defenses,3*roster.flatMap(c=>g.defensesOf(c).filter(d=>d.type==="shield"||d.type==="counter")).length);assert(defenses>75);console.log("OK 116 guardias reales (29 identidades × dos alturas × dos sentidos); "+defenses+" defensas activas por calidad.");
if(process.env.F132_GALLERY)fs.writeFileSync(process.env.F132_GALLERY,gallery.toBuffer("image/jpeg",85));
let contacts=0;
function collision(id,face,move,type="strike"){
  const z=arena(g,id,"f13","torneo",56),[a,b]=z.e.fighters;
  a.x=480-face*28;b.x=480+face*28;a.facing=face;b.facing=-face;a.move=move;a.moveTime=move.startup+.01;
  if(type==="guard"){b.blocking=true;b.crouching=move.level==="low";}
  if(type==="parry")b.parryWindow=.1;
  if(type==="shield"||type==="counter"){b.defense={name:"fixture",type,duration:.7,cooldown:3,color:"#69cfff",reduction:.75,blurb:""};b.defTime=.6;}
  const hb=a.hitRect(),hurt=b.hurtbox;
  const point={x:(Math.max(hb.x,hurt.x)+Math.min(hb.x+hb.w,hurt.x+hurt.w))/2,y:(Math.max(hb.y,hurt.y)+Math.min(hb.y+hb.h,hurt.y+hurt.h))/2};
  z.e.resolveHits();const fx=z.e.effects.find(x=>x.contact);assert(fx,id+" "+type);assert.equal(fx.contact.type,type);
  assert.equal(fx.contact.x,point.x);assert.equal(fx.contact.y,point.y);assert.equal(fx.contact.dir,type==="strike"?face:-face);
  assert.equal(fx.contact.id,type==="strike"?id:"f13");
  const snap=g.stateHash(z.e);const before=JSON.stringify(fx);
  for(const q of ["low","medium","high"]){g.setQuality(q);clear();ctx.translate(240-point.x,180-point.y);ctx.globalAlpha=.75;const matrix=ctx.getTransform(),alpha=ctx.globalAlpha;fx.t=.065;assert(g.drawContactArt(ctx,fx));const p=pixels(),b=bounds();assert(b.l>=142&&b.r<=338&&b.t>=82&&b.b<=278,JSON.stringify(b));assert.equal(ctx.globalAlpha,alpha);assert.deepEqual(ctx.getTransform(),matrix);clear();ctx.translate(240-point.x,180-point.y);ctx.globalAlpha=.75;g.drawContactArt(ctx,fx);assert(p.equals(pixels()));}
  fx.t=.36;clear();assert(g.drawContactArt(ctx,fx));assert(!pixels().some(Boolean));fx.t=0;
  assert.equal(JSON.stringify(fx),before);assert.equal(g.stateHash(z.e),snap);g.setReducedEffects(true);assert(!g.drawContactArt(ctx,fx));g.setReducedEffects(false);g.setVisualProfile("classic");assert(!g.drawContactArt(ctx,fx));g.setVisualProfile("anime");
  contacts++;return {z,fx};
}
for(const c of roster)for(const face of [1,-1]){
  const high=collision(c.id,face,g.NORMALS.jab).fx,low=collision(c.id,face,g.NORMALS.crouchLightKick).fx;assert(low.contact.y-high.contact.y>75);
  collision(c.id,face,g.NORMALS.crouchLightKick,"guard");
}
for(const t of ["parry","shield","counter"])for(const dir of [1,-1])collision("f1",dir,g.NORMALS.jab,t);
assert.equal(contacts,180);console.log("OK 180 colisiones reales con metadatos exactos, pies/pecho, espejo, 3 calidades y 5 tipos de contacto.");
// Projectile contact from a real Projectile's overlap; a whiff must not create any contact.
const z=arena(g,"f5","f13","torneo",190),[a,b]=z.e.fighters;
const m=a.char.specials.find(x=>x.kind==="projectile");assert(m);const p=new g.Projectile(m,0,b.x,1);z.e.projectiles=[p];z.e.resolveHits();const shot=z.e.effects.find(x=>x.contact);assert(shot&&shot.contact.type==="strike");
const miss=arena(g,"f1","f13","torneo",350);miss.e.fighters[0].move=g.NORMALS.jab;miss.e.fighters[0].moveTime=.05;miss.e.resolveHits();assert(!miss.e.effects.some(x=>x.contact));
console.log("OK contacto de proyectil confirmado; ningún efecto para golpe fallido.");
// Cache composed art uses the active quality. A quality change invalidates stale surfaces.
await prepare(g,["f13"]);assert(g.limbPoseStats().guards>0&&g.limbPoseStats().legs>0);
const f=new g.Fighter(g.CHARACTERS.find(c=>c.id==="f13"),0,240,1);f.presenting=false;f.blocking=true;f.y=g.GROUND_Y;
g.setQuality("low");clear();ctx.translate(0,316-g.GROUND_Y);g.drawSprite(ctx,f,.4);assert.equal(g.limbPoseStats().legs,0);const lowPixels=pixels();
g.setQuality("high");clear();ctx.translate(0,316-g.GROUND_Y);g.drawSprite(ctx,f,.4);assert.equal(g.limbPoseStats().guards,1);assert(!lowPixels.equals(pixels()));
g.releaseSprites();assert.deepEqual(g.limbPoseStats(),{legs:0,guards:0});
console.log("OK precarga de extremidades, invalidación de calidad y liberación de caché.");
// A real button causes an actual hit which is rendered at UHD with state unchanged.
await prepare(g,["f13","f1"]);await g.prepareStage("mba_templo");
const fight=arena(g,"f1","f13","mba_templo",67);fight.press.add("a");fight.tick();
for(let i=0;i<16&&!fight.e.effects.some(e=>e.contact);i++)fight.tick();
assert(fight.e.effects.some(e=>e.contact),"entrada real sin contacto");
g.setVisualProfile("uhd");const uhd=createCanvas(3840,2160),hash=g.stateHash(fight.e);
g.drawScene(uhd.getContext("2d"),fight.e,.53);assert.equal(g.stateHash(fight.e),hash);
if(process.env.F132_UHD)fs.writeFileSync(process.env.F132_UHD,uhd.toBuffer("image/jpeg",85));
g.releaseStageResources();g.releaseSprites();console.log("OK combate por entrada real, UHD 3840×2160, hash intacto.");
