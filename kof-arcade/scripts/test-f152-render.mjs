import assert from "node:assert/strict";
import {loadGame,arena,createCanvas} from "./f108-canvas.mjs";
const g=await loadGame();
g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);g.setQuality("high");
const canvas=createCanvas(280,260),ctx=canvas.getContext("2d");
const bytes=()=>Buffer.from(ctx.getImageData(0,0,canvas.width,canvas.height).data);
const clear=()=>{ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.globalAlpha=.82;};
let checks=0;
const types=["guard","break","parry","shield","counter","armor"];
for(const c of [...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES])for(const dir of [-1,1]){
  const variants=[];
  for(const type of types){
    const z=arena(g,"f1",c.id,"torneo",56),[a,b]=z.e.fighters;
    a.x=480-dir*28;b.x=480+dir*28;a.facing=dir;b.facing=-dir;
    const move=g.NORMALS.jab;a.move=move;a.moveTime=move.startup+.01;
    if(type==="guard"||type==="break"){b.blocking=true;b.guard=type==="break"?1:100;}
    if(type==="parry")b.parryWindow=.1;
    if(type==="shield"||type==="counter"){b.defense={name:"Prueba",type,duration:.7,cooldown:3,color:"#69cfff",reduction:.75,blurb:""};b.defTime=.6;}
    if(type==="armor"){b.move=g.NORMALS.jab;b.moveTime=0;b.armor=1;}
    const events=[];z.e.onSound=(kind,id)=>events.push([kind,id]);
    const hb=a.hitRect(),hurt=b.hurtbox;
    const point={x:(Math.max(hb.x,hurt.x)+Math.min(hb.x+hb.w,hurt.x+hurt.w))/2,y:(Math.max(hb.y,hurt.y)+Math.min(hb.y+hb.h,hurt.y+hurt.h))/2};
    z.e.resolveHits();
    const fx=z.e.effects.find(e=>e.contact);assert(fx,c.id+" "+type);
    assert.deepEqual(fx.contact,{...point,id:c.id,dir:-dir,type});
    const audioType=type==="guard"?"block":type==="break"?"guardBreak":type==="counter"?"riposte":type;
    assert.equal(events.filter(e=>e[0]===audioType).length,1,c.id+" "+type);
    assert.equal(z.e.trainingFeedback,null);
    fx.t=.09;const snapshot=JSON.stringify(fx),hash=g.stateHash(z.e);
    const draw=()=>{clear();ctx.translate(140-point.x,130-point.y);const tr=ctx.getTransform(),alpha=ctx.globalAlpha;
      assert(g.drawContactArt(ctx,fx));assert.deepEqual(ctx.getTransform(),tr);assert.equal(ctx.globalAlpha,alpha);return bytes();};
    const pixels=draw();assert(pixels.some(Boolean));assert(pixels.equals(draw()));
    assert.equal(JSON.stringify(fx),snapshot);assert.equal(g.stateHash(z.e),hash);
    g.setReducedEffects(true);assert(!g.drawContactArt(ctx,fx));g.setReducedEffects(false);
    variants.push(pixels);checks++;
  }
  for(let i=0;i<variants.length;i++)for(let j=i+1;j<variants.length;j++)assert(!variants[i].equals(variants[j]),c.id+" indistinct "+types[i]+"/"+types[j]);
}
assert.equal(checks,348);
console.log("OK 348 contactos de defensa/armadura: 29 luchadores, 6 resultados × 2 sentidos, coordenadas de colisión reales, eventos de audio y diferencias RGBA.");
// Practice feedback uses the collision, not just the fact that a button was pressed.
const z=arena(g,"f1","f13","torneo",56);z.e.config.training=true;
const [a,b]=z.e.fighters;const move=g.NORMALS.crouchLightKick;
a.move=move;a.moveTime=move.startup+.01;a.crouching=true;b.blocking=true;b.crouching=false;
z.e.resolveHits();
assert.equal(z.e.trainingFeedback?.result,"low");assert(z.e.popups.some(p=>p.text==="¡GOLPE BAJO!"));
z.e.resetTraining();assert.equal(z.e.trainingFeedback,null);
console.log("OK diagnóstico de guardia baja conectada y reinicio de práctica.");
// All 20 battlegrounds, at every effect quality: actual contact point not legacy torso.
// The drawing stays on the matte floor, never adds camera or gameplay mutations.
const floor=createCanvas(960,540),fc=floor.getContext("2d");
let floors=0;
for(const stage of g.STAGES)for(const q of ["low","medium","high"]){
  g.setQuality(q);
  const hit={kind:"hit",x:700,y:300,t:.06,size:1.8,color:"#c1eaff",contact:{x:240,y:g.GROUND_Y-25,type:"strike"}};
  fc.clearRect(0,0,960,540);fc.globalAlpha=.75;const state=fc.getTransform(),alpha=fc.globalAlpha;
  g.drawStageImpactLight(fc,stage,[hit]);
  assert.equal(fc.globalAlpha,alpha);assert.deepEqual(fc.getTransform(),state);
  const px=fc.getImageData(0,0,960,540).data;
  let colored=0;for(let y=0;y<540;y++)for(let x=0;x<960;x++)if(px[(y*960+x)*4+3]){assert(y>=g.GROUND_Y-1&&y<=g.GROUND_Y+45);assert(x>135&&x<345);colored++;}
  assert(colored>0,stage.id);
  fc.clearRect(0,0,960,540);g.drawStageImpactLight(fc,stage,[{...hit,contact:{...hit.contact,y:g.GROUND_Y-220}}]);
  assert(!fc.getImageData(0,0,960,540).data.some(Boolean));floors++;
}
assert.equal(floors,60);console.log("OK 60 pruebas de luz localizada: 20 escenarios × 3 calidades; contacto aéreo alto excluido.");
