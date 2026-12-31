// Isolated samples of the actual foreground heads and behind-body trails.
// Each sample uses a Projectile with a real move definition from the roster.
import fs from "node:fs";
import {loadGame,createCanvas,arena} from "./f108-canvas.mjs";
const g=await loadGame();g.setQuality("high");g.setVisualProfile("uhd");g.setCinematicEnabled(true);g.setReducedEffects(false);
const c=createCanvas(1500,960),ctx=c.getContext("2d");
ctx.fillStyle="#101925";ctx.fillRect(0,0,1500,960);
ctx.font="bold 39px sans-serif";ctx.fillStyle="#f5d293";ctx.fillText("MAGIC BATTLE ARENA   /   PODERES F124",32,54);
ctx.font="20px sans-serif";ctx.fillStyle="#cbd9e4";ctx.fillText("Nueve familias · núcleos y estelas del motor real · muestras aisladas",32,91);
const seen=new Set();
for(const char of g.CHARACTERS){
 const el=g.presentationOf(char.id).element;if(seen.has(el))continue;
 const {e}=arena(g,char.id,"f1");const f=e.fighters[0];
 const move=char.specials.find(m=>m.projectile&&g.projectileArtEligible(new g.Projectile(m,0,180,1),f));if(!move)continue;
 const i=seen.size,x=24+492*(i%3),y=120+274*Math.floor(i/3);seen.add(el);
 const bg=ctx.createLinearGradient(x,y,x+470,y+256);bg.addColorStop(0,"#24374d");bg.addColorStop(1,"#101e30");ctx.fillStyle=bg;ctx.fillRect(x,y,468,256);
 ctx.font="bold 25px sans-serif";ctx.fillStyle=g.ELEMENT_COLORS[el].core;ctx.fillText(el.toUpperCase(),x+20,y+34);
 ctx.font="18px sans-serif";ctx.fillStyle="#d4dfeb";ctx.fillText(char.name+" — "+move.name,x+20,y+63,428);
 const p=new g.Projectile(move,0,0,1);p.age=.24;p.height=g.GROUND_Y;
 ctx.save();ctx.translate(x+310,y+162);ctx.scale(2.55,2.55);
 g.drawProjectileArt(ctx,p,f);g.drawProjectileCore(ctx,p,f);ctx.restore();
}
if(seen.size!==9)throw Error("Faltan elementos");
fs.writeFileSync(process.env.F124_VFX_GALLERY,c.toBuffer("image/png"));
