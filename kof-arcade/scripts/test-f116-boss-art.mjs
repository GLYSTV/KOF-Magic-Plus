// F113–116: real renderer, actual health thresholds and presentation-only regression.
import assert from "node:assert/strict";
import fs from "node:fs";
import {createCanvas,loadGame,prepare,arena} from "./f108-canvas.mjs";
const g=await loadGame(),bosses=[g.BOSS,...g.SECRET_BOSSES];
g.setCinematicEnabled(true);g.setQuality("high");g.setReducedEffects(false);
await prepare(g,["f1",...bosses.map(c=>c.id)]);
await g.prepareStage("mba_murallas");
const can=createCanvas(580,510),ctx=can.getContext("2d"),px=()=>Buffer.from(ctx.getImageData(0,0,580,510).data);
function clear(){ctx.resetTransform();ctx.globalAlpha=1;ctx.clearRect(0,0,580,510);}
function bounds(buf){
 let t=510,b=-1,n=0;for(let y=0;y<510;y++)for(let x=0;x<580;x++)if(buf[(y*580+x)*4+3]>32){t=Math.min(t,y);b=Math.max(b,y);n++;}
 return {t,b,n};
}
const gallery=createCanvas(1920,930),gg=gallery.getContext("2d");
gg.fillStyle="#0b111d";gg.fillRect(0,0,1920,930);
gg.fillStyle="#f5d79d";gg.font="bold 38px sans-serif";gg.fillText("MAGIC BATTLE ARENA  /  F116",40,55);
gg.fillStyle="#aab6c8";gg.font="22px sans-serif";gg.fillText("Motor real · Armadura articulada, siluetas originales y emblemas propios",40,92);
let rendered=0;const portraits=new Set();
for(const [i,char] of bosses.entries()){
 const f=new g.Fighter(char,0,290,1);f.presenting=false;
 const stat=g.statureFactor(char),orig=JSON.stringify(char);
 const normal=f.pose;
 const poses=[normal,{...normal,lean:.37,fArm:[2.2,1.45],bArm:[.9,1.3]}, {...normal,dip:24,lean:.12,fLeg:[.96,-.56],bLeg:[-.7,.44]}, {...normal,lean:-.28,head:-.25,fArm:[-.4,-1]}];
 for(const facing of [1,-1])for(const [j,pose] of poses.entries()){
   f.facing=facing;f.pose=pose;
   clear();g.setVisualProfile("classic");g.drawFighter(ctx,f,.5,true);const before=bounds(px());
   clear();g.setVisualProfile("anime");const mat=ctx.getTransform();g.drawFighter(ctx,f,.5,true);const after=bounds(px());
   assert.deepEqual(ctx.getTransform(),mat);assert.equal(ctx.globalAlpha,1);
   assert(after.n>1500,char.id+" invisible");
   assert(Math.abs(after.t-before.t)<=3&&Math.abs(after.b-before.b)<=3,char.id+" altura visual "+j+" "+JSON.stringify({before,after}));
   assert.equal(g.statureFactor(char),stat);assert.equal(JSON.stringify(char),orig);rendered++;
 }
 f.facing=1;f.pose=normal;
 // Same real pose, classic vs layered art, close-up portrait.
 const x=i*640+12;
 gg.fillStyle="#162333";gg.fillRect(x,120,616,794);
 gg.fillStyle="#f4e5c8";gg.font="bold 25px sans-serif";gg.fillText(char.name,x+24,160,570);
 gg.fillStyle="#aebacf";gg.font="17px sans-serif";gg.fillText("Clásico",x+35,204);gg.fillText("Anime F116",x+292,204);
 function sample(cx,prof){
   g.setVisualProfile(prof);gg.save();gg.beginPath();gg.rect(cx-132,220,288,465);gg.clip();gg.translate(cx,660);
   gg.scale(1.70,1.70);gg.translate(-f.x,-f.y);g.drawFighter(gg,f,.5,true);gg.restore();
 }
 sample(x+136,"classic");sample(x+425,"anime");
 gg.fillStyle="#25374a";gg.fillRect(x+24,700,568,1);
 g.drawIdentityPortrait(gg,f,x+30,728,130,150);
 gg.fillStyle="#d5e4ec";gg.font="bold 20px sans-serif";gg.fillText(["Forja carmesí","Prisma del caos","Jade abisal"][i],x+185,760);
 gg.font="17px sans-serif";gg.fillStyle="#aebacf";gg.fillText("Retrato del mismo casco y coraza",x+185,793,390);
 gg.fillText("Fase de aura III · vida ≤ 33%",x+185,829,390);
 clear();g.drawIdentityPortrait(ctx,f,60,60,180,180);portraits.add(px().toString("base64"));
 assert(bounds(px()).n>20000);
 for(const quality of ["low","medium","high"]){
   g.setQuality(quality);
   const art=g.bossArtProfile(char.id);assert(art);
   clear();g.drawBossPresence(ctx,art,290,420,1,.5);assert.equal(bounds(px()).n,0);
   for(const phase of [2,3]){
     g.setReducedEffects(false);clear();g.drawBossPresence(ctx,art,290,420,phase,.5);const a=px();
     assert(a.filter((v,i)=>i%4===3&&v>5).length>1000);clear();g.drawBossPresence(ctx,art,290,420,phase,1.7);assert(!a.equals(px()));
     g.setReducedEffects(true);clear();g.drawBossPresence(ctx,art,290,420,phase,.5);const calm=px();clear();g.drawBossPresence(ctx,art,290,420,phase,1.7);assert(calm.equals(px()));
     for(let yy=0;yy<510;yy++)for(let xx=0;xx<580;xx++)if(calm[(yy*580+xx)*4+3])assert(Math.abs(xx-290)<=120&&yy>=227&&yy<=465);
   }
 }
 // Exact thresholds use Fighter's real getter; no render changes hash.
 g.setReducedEffects(false);g.setQuality("high");
 const z=arena(g,char.id,"f1","mba_murallas",175);
 const boss=z.e.fighters[0],scene=createCanvas(960,540),sc=scene.getContext("2d");
 for(const [ratio,phase] of [[1,1],[.66,2],[.34,2],[.33,3]]){
   boss.hp=Math.round(boss.maxHp*ratio*100)/100;assert.equal(boss.bossPhase,phase);
   const hash=g.stateHash(z.e);g.drawScene(sc,z.e,.65);assert.equal(g.stateHash(z.e),hash);
 }
 assert.deepEqual(boss.hurtbox,{x:boss.x-24,y:boss.y-122,w:48,h:122});
 if(i===0&&process.env.F116_UHD){
   const u=createCanvas(3840,2160),uc=u.getContext("2d");uc.scale(4,4);g.setVisualProfile("uhd");g.drawScene(uc,z.e,.65);g.drawTransBars(uc,z.e.fighters,.65);
   fs.writeFileSync(process.env.F116_UHD,u.toBuffer("image/jpeg",94));
 }
}
assert.equal(portraits.size,3);assert.equal(rendered,24);
if(process.env.F116_PREVIEW)fs.writeFileSync(process.env.F116_PREVIEW,gallery.toBuffer("image/png"));
g.releaseSprites();
console.log("OK 24 poses de jefe (3 × 4 × 2 orientaciones), altura acotada a 3 px, fichas, hitbox y hash intactos.");
console.log("OK 3 retratos distintos, 36 controles de aura/perfil, fase real por salud, calidad y modo reducido estático.");
