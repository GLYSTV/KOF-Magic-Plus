// Canvas real F65–72: movimiento, efecto localizado, retrato, dragón y escena completa.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
const {Image,createCanvas} = createRequire(import.meta.url)("@napi-rs/canvas");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const pending=[];
globalThis.Image=class extends Image {
  set src(v) {
    const file=String(v).startsWith("/sprites/")?root+"/public"+v:path.isAbsolute(String(v))?String(v):path.join(root,"public",String(v));
    if(fs.existsSync(file)) { super.src=fs.readFileSync(file);pending.push(this.decode()); }
  }
};
globalThis.document={createElement:()=>createCanvas(1,1)};
const bundle=await build({stdin:{contents:`
export * from "./src/game/animeVisual.ts";
export * from "./src/game/cinematicVisual.ts";
export {drawSprite,prepareSprites} from "./src/game/sprite.ts";
export {NORMALS} from "./src/game/characters.ts";
export {stateHash} from "./src/net/lockstep.ts";
export {drawAldricDragonSprite} from "./src/game/summons.ts";
export {drawScene} from "./src/game/render.ts";
export {preloadSprites} from "./src/game/sprite.ts";
export {FightEngine} from "./src/game/engine.ts";
export {CHARACTERS} from "./src/game/characters.ts";
export {STAGES,DIFFICULTIES,WIDTH,HEIGHT} from "./src/game/types.ts";
export {setQuality} from "./src/game/quality.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|jpeg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f63"}));b.onLoad({filter:/.*/,namespace:"f63"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {drawScene,drawSprite,prepareSprites,preloadSprites,FightEngine,CHARACTERS,NORMALS,STAGES,DIFFICULTIES,WIDTH,HEIGHT,setVisualProfile,setQuality,poseLean,applyPoseLean,drawCinematicAtmosphere,drawCinematicActions,drawTransformationPortraits,drawBendingDragon,drawAnimeContact,drawAldricDragonSprite,dragonOffset,visualBudget,setCinematicEnabled,stateHash}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
const p1=CHARACTERS.find(x=>x.id==="f1"),p2=CHARACTERS.find(x=>x.id==="f2");
preloadSprites([p1.id,p2.id]);await Promise.all(pending);await prepareSprites([p1.id,p2.id],()=>{});
function arena(){
  const press=new Set(),held=new Set();
  const e=new FightEngine({teams:[[p1],[p2]],stage:STAGES.find(s=>s.id==="bosque"),difficulty:DIFFICULTIES[0],player2:"human",training:false},{poll(){},isHeld(p,a){return p===0&&held.has(a);},wasPressed(p,a){return p===0&&press.has(a);},consumePresses(){press.clear();}});
  e.phase="fight";e.message=e.messageSub="";e.fighters[0].x=360;e.fighters[1].x=600;e.fighters.forEach(f=>f.presenting=false);
  return {e,press,held,tick:()=>e.step(1/60)};
}
const {e}=arena(), [a,b]=e.fighters;
const canvas=createCanvas(WIDTH,HEIGHT),g=canvas.getContext("2d");
const matrix=ctx=>{const m=ctx.getTransform();return [m.a,m.b,m.c,m.d,m.e,m.f];};
const rgba=c=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
const clear=()=>{g.resetTransform();g.globalAlpha=1;g.clearRect(0,0,WIDTH,HEIGHT);};
setVisualProfile("anime");setCinematicEnabled(true);setQuality("high");
for(const f of [a,b]){
  f.move=NORMALS.heavyKick;f.moveTime=f.move.startup+f.move.active*.5;
  assert(poseLean(f,.8)<-.05);
  for(const clock of [0,f.move.startup,f.move.startup+f.move.active,f.move.startup+f.move.active+f.move.recovery]){
    f.moveTime=clock;assert(Math.abs(poseLean(f,.8))<1e-9);
  }
  f.moveTime=f.move.startup+f.move.active*.5;
  g.resetTransform();g.translate(f.x,f.y);g.scale(f.facing,1);const prev=g.getTransform();
  applyPoseLean(g,f,.8);const m=g.getTransform();
  for(const [x,y] of [[0,0],[40,-100],[-30,-200]]){
    assert.equal(m.b*x+m.d*y+m.f,prev.b*x+prev.d*y+prev.f);
  }
  assert.equal(m.e,prev.e);assert.notEqual(m.c,prev.c);
  f.move=null;f.blocking=true;f.blockStun=.16;
  assert(poseLean(f,1)>.04);
  f.blocking=false;f.blockStun=0;
  f.vx=120*f.facing;
  assert(poseLean(f,1)<0);
  f.vx=0;
}
clear();a.vx=180;setCinematicEnabled(false);drawSprite(g,a,.7,false);const flat=rgba(canvas);
clear();setCinematicEnabled(true);drawSprite(g,a,.7,false);assert(!flat.equals(rgba(canvas)));
clear();setVisualProfile("classic");drawSprite(g,a,.7,false);const classic=rgba(canvas);
clear();setCinematicEnabled(false);drawSprite(g,a,.7,false);assert.deepEqual(rgba(canvas),classic);
a.vx=0;setVisualProfile("anime");setCinematicEnabled(true);
console.log("OK poses continuas, anclaje y altura vertical invariantes en ambas orientaciones; diferencia real y Clásico sin deformación.");
// Per-quality budget and screen/world context restoration, no output when disabled.
const lowHigh=[];for(const q of ["low","medium","high"]){setQuality(q);lowHigh.push(visualBudget());}
assert(lowHigh[0].atmosphere<lowHigh[1].atmosphere&&lowHigh[1].atmosphere<lowHigh[2].atmosphere);
assert.deepEqual(lowHigh.map(x=>x.trails),[1,2,3]);
clear();g.translate(11,5);g.globalAlpha=.71;const before=matrix(g);
drawCinematicAtmosphere(g,1,32,false);
assert(rgba(canvas).some(Boolean));assert.deepEqual(matrix(g),before);assert(Math.abs(g.globalAlpha-.71)<.01);
clear();setCinematicEnabled(false);drawCinematicAtmosphere(g,1,32,false);assert(!rgba(canvas).some(Boolean));
setCinematicEnabled(true);a.blockStun=.16;clear();drawCinematicActions(g,a,1);assert(rgba(canvas).some(Boolean));
a.blockStun=0;clear();drawCinematicActions(g,a,1);assert(!rgba(canvas).some(Boolean));
clear();a.transTime=11.7;drawTransformationPortraits(g,[a,b]);assert(rgba(canvas).some(Boolean));
a.transTime=11;clear();drawTransformationPortraits(g,[a,b]);assert(!rgba(canvas).some(Boolean));a.transTime=0;
clear();const contact={x:480,y:280,t:.03,who:"Rey Aldric"};drawAnimeContact(g,contact);const cold=rgba(canvas);
clear();drawAnimeContact(g,{...contact,who:"Brom"});assert(!cold.equals(rgba(canvas)));
console.log("OK capas, paletas y retrato con duración limitada; contexto restaurado y presupuesto bajo/medio/alto.");
const img=new globalThis.Image();img.src="powers/rey-aldric.png";await Promise.all(pending);
assert(img.complete&&img.naturalWidth>0);
for(const t of [0,.2,1,2])for(const u of [.68,.75,.99,1])assert.equal(dragonOffset(u,t),0);
function dragon(t,enabled=true){
  setCinematicEnabled(enabled);
  const c=createCanvas(420,240),ctx=c.getContext("2d");ctx.translate(310,85);const m=matrix(ctx);
  drawBendingDragon(ctx,img,t);assert.deepEqual(matrix(ctx),m);return c;
}
const d0=dragon(.2),d1=dragon(.9);
assert(!rgba(d0).equals(rgba(d1)));
const head=c=>Buffer.from(c.getContext("2d").getImageData(260,0,100,240).data);
assert.deepEqual(head(d0),head(d1));assert(head(d0).some(Boolean));
assert.deepEqual(rgba(dragon(.2,false)),rgba(dragon(.9,false)));
console.log("OK deformación del dragón con imagen real, cabeza píxel a píxel inmóvil, reversibilidad.");
// Use real engine inputs for transformation and Aldric's dragon.
setCinematicEnabled(true);setQuality("medium");
const test=arena();test.press.add("trans");test.tick();assert(test.e.fighters[0].transTime>11.9);
for(let i=0;i<19;i++)test.tick();
drawScene(g,test.e,1);await Promise.all(pending); // stage decode
const hash=stateHash(test.e);
const tFrame=createCanvas(WIDTH,HEIGHT);drawScene(tFrame.getContext("2d"),test.e,1);
assert.equal(stateHash(test.e),hash);
const z=arena();z.press.add("sup");z.tick();
for(let i=0;i<600&&!z.e.aldricDragon;i++)z.tick();
assert(z.e.aldricDragon,"secuencia real del dragón");
for(let i=0;i<35;i++)z.tick();
assert(z.e.aldricDragon);
const h=stateHash(z.e), frames=[];
for(const profile of ["classic","anime","uhd"]){
  setVisualProfile(profile);const s=profile==="uhd"?4:1,c=createCanvas(WIDTH*s,HEIGHT*s);
  drawScene(c.getContext("2d"),z.e,2);assert.equal(stateHash(z.e),h);
  assert(rgba(c).some(Boolean));frames.push(c);
}
assert.deepEqual([frames[2].width,frames[2].height],[3840,2160]);
assert(!rgba(frames[0]).equals(rgba(frames[1])));
console.log("OK transformación por entrada real, dragón real y escena 4K; hash del motor inalterado en tres perfiles.");
if(process.env.F72_PREVIEW){
  const out=createCanvas(960,1092),ctx=out.getContext("2d");
  ctx.fillStyle="#080b16";ctx.fillRect(0,0,960,1092);
  ctx.drawImage(tFrame,0,0);ctx.drawImage(frames[1],0,552);
  fs.writeFileSync(process.env.F72_PREVIEW,out.toBuffer("image/png"));
}
