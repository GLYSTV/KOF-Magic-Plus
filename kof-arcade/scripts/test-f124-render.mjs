// Real atlas / simulation regression for F121–124.
import assert from "node:assert/strict";
import fs from "node:fs";
import {loadGame,prepare,createCanvas,arena} from "./f108-canvas.mjs";
const g=await loadGame();
g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);
const pcanvas=createCanvas(390,250),pctx=pcanvas.getContext("2d");
const pixels=c=>Buffer.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data);
const clear=()=>{pctx.resetTransform();pctx.clearRect(0,0,390,250);pctx.globalAlpha=1;};
const source=new Uint8ClampedArray(16*16*4);
for(let i=0;i<256;i++){source[i*4]=(i*31)%256;source[i*4+1]=(i*61)%256;source[i*4+2]=(i*89)%256;source[i*4+3]=(i*43)%256;}
let total=0;
for(const c of g.CHARACTERS){
 const low=g.celInkPixels(source,16,16,c.id,"low");
 const high=g.celInkPixels(source,16,16,c.id,"high");
 const med=g.celInkPixels(source,16,16,c.id,"medium");
 for(const data of [low,med,high])for(let i=0;i<256;i++)assert.equal(data[i*4+3],source[i*4+3]);
 assert.notDeepEqual(high,low);assert.notDeepEqual(med,low);assert.notDeepEqual(high,med);
 assert.deepEqual(high,g.celInkPixels(source,16,16,c.id,"high"));total++;
}
console.log("OK "+total+" identidades: tres acabados RGB deterministas, alfa idéntico.");
// Actual cache surface limits and mode changes, using two source regions at different quality.
const surface=createCanvas(400,400),sc=surface.getContext("2d");sc.fillStyle="#8d83ae";sc.fillRect(20,20,360,360);
const region={image:surface,x:0,y:0,w:400,h:400};
for(const [q,mb] of [["high",48],["medium",36],["low",20]]){
 g.setQuality(q);assert.equal(g.artCacheStats().bytes,0);assert.equal(g.artCacheStats().limit,mb*1048576);
 const a=g.fighterArt("f1",region);assert.notEqual(a.image,surface);assert.equal(g.fighterArt("f1",region),a);
 assert.equal(g.artCacheStats().bytes,640000);
 if(q==="low"){
   for(let i=0;i<36;i++){const c=createCanvas(400,400);c.getContext("2d").fillRect(0,0,400,400);g.fighterArt("f1",{image:c,x:0,y:0,w:400,h:400});}
   assert(g.artCacheStats().bytes<=mb*1048576);assert(g.artCacheStats().entries<37);assert.notEqual(g.fighterArt("f1",region),a);
 }
}
g.releaseSprites();assert.equal(g.artCacheStats().bytes,0);
console.log("OK límite real LRU 20/36/48 MiB, cambio de calidad invalida grado previo y liberación total.");
// Walk animation at a fixed physical position must not advance from drawing.
// Real walking cycles are tested both directions on all 26 fighters.
g.setQuality("high");
let walks=0;
for(const c of g.CHARACTERS){
 const {e}=arena(g,c.id,"f1","bosque",320);const f=e.fighters[0];
 for(const facing of [1,-1]){
   f.facing=facing;f.vx=110*facing;f.x=350;
   const frame=t=>c.id==="f2"?g.bromPose(f,t).frame:g.slashFrame(f,t);
   const first=frame(.08);assert.equal(frame(1.05),first,c.id);assert.equal(g.poseLean(f,.08),g.poseLean(f,1.05));
   const frames=new Set();const cycle=g.motionProfile(c.id).stride*2;
   for(let i=0;i<32;i++){f.x=350+facing*cycle*i/32;frames.add(frame(i/60));}
   assert(frames.size>=(c.id==="f2"?3:8),c.id+" "+frames.size);
   f.x=350+facing*cycle*.1;const a=g.gaitFrame(f,8);f.x+=facing*cycle/8;assert.equal(g.gaitFrame(f,8),(a+1)%8);
   f.x-=facing*cycle/4;assert.equal(g.gaitFrame(f,8),(a+7)%8);
   walks++;
 }
}
console.log("OK "+walks+" ciclos de marcha en ida/vuelta; 8 cuadros (Brom 3 originales), fase de distancia y cadera fija al pausar.");
// Actual directional command through FightEngine, then render at two times.
const moving=arena(g,"f5","f13","bosque",340);const walker=moving.e.fighters[0],x0=walker.x;
moving.held.add("right");for(let i=0;i<12;i++)moving.tick();assert(walker.x>x0);
const moveHash=g.stateHash(moving.e),moveFrame=g.slashFrame(walker,.2);assert.equal(g.slashFrame(walker,5),moveFrame);
await prepare(g,["f5","f13"]);const mc=createCanvas(960,540);g.drawScene(mc.getContext("2d"),moving.e,.2);g.drawScene(mc.getContext("2d"),moving.e,5);
assert.equal(g.stateHash(moving.e),moveHash);console.log("OK entrada real de derecha, movimiento físico y stateHash intacto tras dos renders.");
// Each actual roster projectile, including ice kunai. Bound the accent to
// the actual projectile location. The original attack definition is not altered.
const elements=new Set(),looks=new Set();let projectiles=0;
for(const c of g.CHARACTERS){
 const {e}=arena(g,c.id,"f1","bosque",330);const f=e.fighters[0];
 for(const m of c.specials.filter(m=>m.projectile)){
   const p=new g.Projectile(m,0,195,1);p.age=.2;p.height=g.GROUND_Y-125;
   if(!g.projectileArtEligible(p,f))continue;
   elements.add(g.presentationOf(c.id).element);
   const before=JSON.stringify(p),hash=g.stateHash(e);
   for(const dir of [1,-1]){
     const actual=new g.Projectile(m,0,195,dir);actual.age=.2;actual.height=p.height;
     for(const q of ["low","medium","high"]){
       g.setQuality(q);clear();pctx.globalAlpha=.73;const matrix=pctx.getTransform();
       g.drawProjectileArt(pctx,actual,f);assert(g.drawProjectileCore(pctx,actual,f));const data=pixels(pcanvas);
       assert(data.some(Boolean),m.id);assert.deepEqual(pctx.getTransform(),matrix);assert(Math.abs(pctx.globalAlpha-.73)<.01);
       for(let y=0;y<250;y++)for(let x=0;x<390;x++)if(data[(y*390+x)*4+3])assert(Math.abs(x-195)<130&&Math.abs(y-125)<60,m.id+" fuera del área");
       if(q==="high"&&dir===1)looks.add(data.toString("base64"));
       assert.equal(g.stateHash(e),hash);
     }
   }
   assert.equal(JSON.stringify(p),before);
   clear();g.setReducedEffects(true);g.drawProjectileArt(pctx,p,f);assert(!g.drawProjectileCore(pctx,p,f));assert(!pixels(pcanvas).some(Boolean));g.setReducedEffects(false);
   clear();g.setVisualProfile("classic");g.drawProjectileArt(pctx,p,f);assert(!g.drawProjectileCore(pctx,p,f));assert(!pixels(pcanvas).some(Boolean));g.setVisualProfile("anime");
   p.alive=false;clear();g.drawProjectileArt(pctx,p,f);assert(!g.drawProjectileCore(pctx,p,f));assert(!pixels(pcanvas).some(Boolean));projectiles++;
 }
}
assert.equal(elements.size,9);assert(looks.size>=9);
console.log("OK "+projectiles+" proyectiles reales de catálogo × 2 sentidos × 3 calidades, nueve elementos; límites, modo clásico, reducido y caducidad.");
// Capture real combat with registered attack objects, layered behind fighters.
g.setQuality("high");g.setVisualProfile("uhd");await prepare(g,["f5","f13"]);await g.prepareStage("mba_templo");
const scene=arena(g,"f5","f13","mba_templo",420);
const [a,b]=scene.e.fighters;
for(const f of [a,b]){
 const m=f.char.specials.find(m=>m.projectile);assert(m);
 f.move=m;f.moveTime=m.startup-.005;f.shotFired=false;
}
scene.tick();
assert(scene.e.projectiles.length>=2,"motor debe crear proyectiles al alcanzar startup");
for(let i=0;i<8;i++)scene.tick();
const active=scene.e.projectiles.filter(p=>p.alive);assert(active.length>0);
const hash=g.stateHash(scene.e),c=createCanvas(3840,2160),ctx=c.getContext("2d");g.drawScene(ctx,scene.e,.2);g.drawTransBars(ctx,scene.e.fighters,.2);
assert.equal(g.stateHash(scene.e),hash);assert(pixels(c).some(Boolean));
if(process.env.F124_UHD)fs.writeFileSync(process.env.F124_UHD,c.toBuffer("image/jpeg",94));
g.releaseSprites();g.releaseStageResources();console.log("OK render integrado UHD 3840×2160 con disparos creados por FightEngine; hash intacto.");
