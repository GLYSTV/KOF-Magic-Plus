import assert from "node:assert/strict";
import fs from "node:fs";
import {loadGame,prepare,arena,createCanvas} from "./f108-canvas.mjs";
const g=await loadGame();
g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);g.setQuality("high");
const roster=[...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES];
const c=createCanvas(480,400),ctx=c.getContext("2d");
const clear=()=>{ctx.resetTransform();ctx.globalAlpha=1;ctx.clearRect(0,0,c.width,c.height);};
const pixels=()=>Buffer.from(ctx.getImageData(0,0,c.width,c.height).data);
const gallery=createCanvas(1320,1250),gg=gallery.getContext("2d");
gg.fillStyle="#111827";gg.fillRect(0,0,1320,1250);gg.fillStyle="#e6f0ff";gg.font="bold 24px sans-serif";gg.fillText("MAGIC BATTLE ARENA · F136 · MOVIMIENTO",18,32);
let states=0;
for(const [i,char] of roster.entries()){
  await prepare(g,[char.id]);
  const views=[
    ["air",f=>{f.y=g.GROUND_Y-75;f.vy=-550;f.vx=180*f.facing;}],
    ["air",f=>{f.y=g.GROUND_Y-95;f.vy=430;f.vx=-160*f.facing;}],
    ["land",f=>{f.lastLanding={at:f.animTime-.05,x:f.x,speed:800};}],
    ["roll",f=>{f.roll=.20;f.rollVx=-380*f.facing;f.invuln=.20;}],
    ["dodge",f=>{f.defense={type:"dodge",duration:.32};f.defTime=.16;f.dashVx=380*f.facing;f.dash=.16;}],
    ["hurt",f=>{f.stun=.23;f.flash=.09;f.vx=-210*f.facing;}],
    ["hurt",f=>{f.y=g.GROUND_Y-65;f.stun=.23;f.flash=.09;f.vx=210*f.facing;f.vy=-100;}],
  ];
  for(const face of [1,-1])for(const [j,[kind,setup]] of views.entries()){
    const f=new g.Fighter(char,0,240,face);f.presenting=false;setup(f);
    const motion=g.motionActing(f);assert.equal(motion?.kind,kind,char.id+" "+kind);
    assert(Number.isFinite(motion.shear)&&Math.abs(motion.shear)<.3);
    const before=JSON.stringify(f);
    clear();ctx.translate(0,325-g.GROUND_Y);ctx.globalAlpha=.83;
    const matrix=ctx.getTransform(),alpha=ctx.globalAlpha,transforms=[];
    const proxy=new Proxy(ctx,{get(t,k){const v=t[k];if(k==="transform")return (...args)=>{transforms.push(args);return v.apply(t,args);};return typeof v==="function"?v.bind(t):v;},set(t,k,v){t[k]=v;return true;}});
    g.drawFighter(proxy,f,.4);
    const p=pixels();assert(p.some(Boolean),char.id);
    assert(transforms.some(a=>Math.abs(a[2]-motion.shear)<1e-9&&a[0]===1&&a[1]===0&&a[3]===1&&a[4]===0&&a[5]===0),char.id+" "+kind);
    assert.deepEqual(ctx.getTransform(),matrix);assert.equal(ctx.globalAlpha,alpha);assert.equal(JSON.stringify(f),before);
    clear();ctx.translate(0,325-g.GROUND_Y);ctx.globalAlpha=.83;g.drawFighter(ctx,f,.4);assert(p.equals(pixels()),char.id+" "+kind+" nonrepeatable");
    g.setReducedEffects(true);assert.equal(g.motionActing(f),null);g.setReducedEffects(false);
    g.setVisualProfile("classic");assert.equal(g.motionActing(f),null);g.setVisualProfile("anime");
    f.aldricCaught=true;assert.equal(g.motionActing(f),null);f.aldricCaught=false;
    states++;
    if(face===1&&j===3){
      const x=8+i%6*218,y=48+Math.floor(i/6)*238;
      gg.fillStyle="#263347";gg.fillRect(x,y,210,230);gg.font="bold 14px sans-serif";gg.fillStyle="#eff6ff";gg.fillText(char.name,x+7,y+19,196);
      gg.save();gg.beginPath();gg.rect(x+2,y+23,206,205);gg.clip();gg.translate(x+105,y+205);gg.scale(.78,.78);gg.translate(-f.x,-f.y);g.drawFighter(gg,f,.4);gg.restore();
    }
  }
  g.releaseSprites();
}
assert.equal(states,406);console.log("OK "+states+" poses renderizadas: 29 identidades × 7 estados × 2 sentidos, transformación anclada, determinismo y exclusiones.");
// Verify actual jump, landing and roll inputs for each playable identity, not just visual fixtures.
let realInputs=0;
for(const char of roster){
  const z=arena(g,char.id,"f13","mba_templo",220);
  const f=z.e.fighters[0];
  z.press.add("up");z.held.add("up");
  let flew=false;
  for(let i=0;i<120;i++){z.tick();flew||=!f.grounded;if(flew&&f.grounded&&f.lastLanding)break;}
  assert(flew&&f.grounded&&f.lastLanding,char.id+" actual landing");
  z.held.delete("up");
  for(let i=0;i<22;i++)z.tick();
  z.press.add("evade");z.tick();assert(f.roll>0,char.id+" actual evade");
  realInputs++;
}
assert.equal(realInputs,29);console.log("OK 29 identidades: salto, contacto y esquiva con comandos reales.");
// Actual jump with input; render only one of two identical engines. No gameplay/hash divergence.
const a=arena(g,"f1","f13","mba_templo",220),b=arena(g,"f1","f13","mba_templo",220);
await prepare(g,["f1","f13"]);await g.prepareStage("mba_templo");
for(const z of [a,b]){z.press.add("up");z.held.add("up");}
let flight=false,land=false;
for(let i=0;i<120;i++){
  a.tick();b.tick();const f=a.e.fighters[0];
  flight||=!f.grounded;
  if(flight&&f.grounded&&f.lastLanding){
    land=true;assert(f.lastLanding.speed>0);assert(g.landingCue(f));
  }
  clear();g.drawScene(ctx,a.e,i/60);
  assert.equal(g.stateHash(a.e),g.stateHash(b.e));
  if(land)break;
}
assert(flight&&land,"jump and landing via actual controls");
const f=a.e.fighters[0];
assert.equal(g.motionActing(f)?.kind,"land");
const cue=g.landingCue(f);assert(cue);
let materials=0;
for(const stage of g.STAGES)for(const q of ["low","medium","high"]){
  g.setQuality(q);clear();ctx.translate(240-cue.x,320-g.GROUND_Y);const t=ctx.getTransform();
  assert(g.drawStageLanding(ctx,stage,f));const p=pixels();assert(p.some(Boolean));
  assert.deepEqual(ctx.getTransform(),t);clear();ctx.translate(240-cue.x,320-g.GROUND_Y);g.drawStageLanding(ctx,stage,f);assert(p.equals(pixels()));materials++;
}
assert.equal(materials,g.STAGES.length*3);
g.setQuality("high");
const uhd=createCanvas(3840,2160),hash=g.stateHash(a.e);g.setVisualProfile("uhd");g.drawScene(uhd.getContext("2d"),a.e,.7);assert.equal(g.stateHash(a.e),hash);
if(process.env.F136_UHD)fs.writeFileSync(process.env.F136_UHD,uhd.toBuffer("image/jpeg",85));
if(process.env.F136_GALLERY)fs.writeFileSync(process.env.F136_GALLERY,gallery.toBuffer("image/jpeg",85));
g.setVisualProfile("anime");
for(let i=0;i<25;i++){a.tick();b.tick();}
assert.equal(g.landingCue(f),null);f.enter(240,1);assert.equal(f.lastLanding,null);
a.press.add("evade");a.tick();assert(a.e.fighters[0].roll>0);assert.equal(g.motionActing(a.e.fighters[0])?.kind,"roll");
g.releaseSprites();g.releaseStageResources();
console.log("OK salto/aterrizaje/esquiva con entradas reales, 2 motores sincronizados, "+materials+" variantes de suelo y captura UHD 3840×2160.");
