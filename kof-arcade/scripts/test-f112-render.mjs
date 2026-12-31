// Real Canvas: every roster identity/form, both facings, new acting and light.
import assert from "node:assert/strict";
import fs from "node:fs";
import {createCanvas,loadGame,prepare,arena} from "./f108-canvas.mjs";
const g=await loadGame(),roster=[...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES];
g.setQuality("low");g.setVisualProfile("anime");g.setCinematicEnabled(true);g.setReducedEffects(false);
const c=createCanvas(540,500),ctx=c.getContext("2d");
const rgba=()=>Buffer.from(ctx.getImageData(0,0,c.width,c.height).data);
function clear(){ctx.resetTransform();ctx.globalAlpha=1;ctx.clearRect(0,0,c.width,c.height);}
function bodyBounds(px){let l=c.width,r=-1,t=c.height,b=-1,count=0;for(let y=0;y<g.GROUND_Y;y++)for(let x=0;x<c.width;x++)if(px[(y*c.width+x)*4+3]>100){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++;}return {l,r,t,b,count,h:b-t+1};}
function body(f,acting,time=0){clear();const m=ctx.getTransform();g.drawFighter(ctx,f,time,true,false,acting);assert.deepEqual(ctx.getTransform(),m);assert.equal(ctx.globalAlpha,1);return bodyBounds(rgba());}
const gallery=createCanvas(1680,Math.ceil(roster.length/5)*245+68),gg=gallery.getContext("2d");
gg.fillStyle="#0a111f";gg.fillRect(0,0,gallery.width,gallery.height);
gg.fillStyle="#f2d18a";gg.font="bold 29px sans-serif";gg.fillText("MAGIC BATTLE ARENA  ·  F112",22,36);
gg.fillStyle="#c2cbd9";gg.font="17px sans-serif";gg.fillText("Poses en el motor real  ·  Victoria / KO  ·  29 identidades",24,58);
let count=0,unique=0;
for(const [i,char] of roster.entries()){
 await prepare(g,[char.id]);
 let base=0;
 for(const side of [0,1]){
  const f=new g.Fighter(char,side,270,side?-1:1);f.presenting=false;
  const idle=body(f,null);assert(idle.count>1800,char.id+" idle");base=idle.h;
  const a={kind:"victory",age:1.8,still:false};f.won=true;
  const win=body(f,a,.1);
  assert(win.count>1200,char.id+" victory invisible");assert(win.h<=idle.h+16,char.id+" height "+win.h+" idle "+idle.h);
  const p1=rgba();body(f,a,8.1);const p2=rgba();
  // Atlas poses deterministic at fixed round age; procedural cloth may still move.
  if(g.SHEETS[char.id]||char.id==="f2")assert(p1.equals(p2),char.id+" victory depends on wall clock");
  if(!side){
    const x=(i%5)*336,y=68+Math.floor(i/5)*245;
    gg.fillStyle=i%2?"#1b2637":"#142132";gg.fillRect(x+5,y+5,326,235);
    gg.fillStyle="#e3e8f2";gg.font="bold 16px sans-serif";gg.fillText(char.name,x+15,y+28,308);
    gg.save();gg.beginPath();gg.rect(x+5,y+32,326,178);gg.clip();
    gg.translate(x+84,y+207);gg.scale(.65,.65);gg.translate(-270,-g.GROUND_Y);g.drawFighter(gg,f,0,true,false,a);gg.restore();
    gg.fillStyle="#e9ce9b";gg.font="13px sans-serif";gg.textAlign="center";gg.fillText("VICTORIA",x+85,y+228);gg.fillText("K.O.",x+251,y+228);gg.textAlign="left";
  }
  f.won=false;f.hp=0;const defeat={kind:"defeat",age:1.2,still:false};
  const down=body(f,defeat);assert(down.count>300,char.id+" KO invisible");
  if(!side){
    const x=(i%5)*336,y=68+Math.floor(i/5)*245;
    gg.save();gg.beginPath();gg.rect(x+169,y+32,162,178);gg.clip();gg.translate(x+251,y+207);gg.scale(.65,.65);gg.translate(-270,-g.GROUND_Y);g.drawFighter(gg,f,0,true,false,defeat);gg.restore();
  }
  f.hp=f.maxHp;
  for(const [kind,age] of [["intro",.55],["transform",.4],["timeout",.9]]){
    const act={kind,age,still:false};const bounds=body(f,act);
    assert(bounds.count>1200,char.id+" "+kind);
    assert(bounds.h<=base+23,char.id+" "+kind+" height "+bounds.h+" idle "+base);
  }
  count+=5;
 }
 // Accents are visible, local and restore context; zero in static comfort.
 const f=new g.Fighter(char,0,270,1),a={kind:"transform",age:.35,still:false};
 clear();ctx.globalAlpha=.72;const m=ctx.getTransform();g.drawCeremonyAccent(ctx,f,a);
 assert.deepEqual(ctx.getTransform(),m);assert(Math.abs(ctx.globalAlpha-.72)<.01);
 const px=rgba();let n=0;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(px[(y*c.width+x)*4+3]){assert(x>=155&&x<=385&&y>=260&&y<=465);n++;}
 assert(n>100,char.id);unique+=1;
 clear();g.drawCeremonyAccent(ctx,f,{...a,still:true});assert.equal(bodyBounds(rgba()).count,0);
 g.releaseSprites();
}
console.log("OK "+count+" poses de escena reales (29 × dos lados × cinco estados), altura acotada, victoria estable y "+unique+" efectos acotados.");
if(process.env.F112_PREVIEW)fs.writeFileSync(process.env.F112_PREVIEW,gallery.toBuffer("image/png"));
// Actual engine KO/timeout and transformation, drawn without mutations.
await prepare(g,["f1","f2"]);await g.prepareStage("mba_murallas");
const scene=createCanvas(960,540),sc=scene.getContext("2d");
function render(z){const before=g.stateHash(z.e);g.drawScene(sc,z.e,z.e.phaseTime);g.drawTransBars(sc,z.e.fighters,z.e.phaseTime);assert.equal(g.stateHash(z.e),before);}
const z=arena(g,"f1","f2","mba_murallas");z.e.fighters[0].trans=100;z.press.add("trans");z.tick();assert(z.e.fighters[0].transTime>0);for(let i=0;i<20;i++)z.tick();render(z);
if(process.env.F112_TRANSFORM)fs.writeFileSync(process.env.F112_TRANSFORM,scene.toBuffer("image/png"));
const t=arena(g,"f1","f2","mba_murallas");t.e.timeLeft=0;t.e.fighters[1].hp-=20;t.tick();assert.equal(t.e.phase,"ko");assert(t.e.fighters[0].won&&!t.e.fighters[1].ko);
for(let i=0;i<90;i++)t.tick();assert.equal(t.e.speech()?.win,true);render(t);
const k=arena(g,"f2","f1","mba_murallas");k.e.fighters[1].hp=0;k.tick();assert.equal(k.e.phase,"ko");assert(k.e.fighters[0].won&&k.e.fighters[1].ko);for(let i=0;i<90;i++)k.tick();render(k);
g.setReducedEffects(true);render(z);render(t);render(k);
const bars=createCanvas(960,540),bc=bars.getContext("2d");const full=[{trans:100,transTime:0,novaReady:false},{trans:100,transTime:0,novaReady:false}];
g.drawTransBars(bc,full,0);const b0=Buffer.from(bc.getImageData(0,0,960,540).data);bc.clearRect(0,0,960,540);g.drawTransBars(bc,full,7.5);assert(b0.equals(Buffer.from(bc.getImageData(0,0,960,540).data)));
console.log("OK activación, victoria por tiempo y K.O. reales + perfil reducido, hash sin cambios y barra estática.");
g.releaseSprites();
