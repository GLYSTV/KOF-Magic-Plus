// Capturas reproducibles a partir del renderizador real, no ilustraciones externas.
import fs from "node:fs";
import {loadGame,prepare,createCanvas,Image} from "./f108-canvas.mjs";
const g=await loadGame(); g.setQuality("high");g.setVisualProfile("anime");g.setCinematicEnabled(true);
const ids=["f1","f2","f5","f13","f17","f26"];
const dir=process.env.F124_BASELINE_DIR;
const gallery=createCanvas(2400,1370),ctx=gallery.getContext("2d");
ctx.fillStyle="#101926";ctx.fillRect(0,0,2400,1370);
ctx.font="bold 42px sans-serif";ctx.fillStyle="#f6d597";ctx.fillText("MAGIC BATTLE ARENA  /  F124",40,60);
ctx.font="23px sans-serif";ctx.fillStyle="#cedae7";ctx.fillText("Comparación real del acabado de sprites · misma pose, escala y orientación dentro de cada pareja",40,103);
for(let i=0;i<ids.length;i++){
 const id=ids[i],char=g.CHARACTERS.find(c=>c.id===id);
 await prepare(g,[id]);
 const f=new g.Fighter(char,0,480,1);f.presenting=false;
 const c=createCanvas(390,506),p=c.getContext("2d");
 p.translate(195,485);p.scale(id==="f1"?1.55:2,id==="f1"?1.55:2);p.translate(-f.x,-f.y);g.drawFighter(p,f,0,true);
 if(process.env.F124_BASELINE_ONLY){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+"/"+id+".png",c.toBuffer("image/png"));continue;}
 const x=22+i%3*792,y=136+Math.floor(i/3)*609;
 ctx.fillStyle="#253749";ctx.fillRect(x,y,780,590);
 ctx.font="bold 24px sans-serif";ctx.fillStyle="#e6d3ab";ctx.fillText(char.name,x+16,y+32);
 const prior=new Image();prior.src=fs.readFileSync(dir+"/"+id+".png");await prior.decode();
 ctx.font="18px sans-serif";ctx.fillStyle="#cedae7";ctx.fillText("F120",x+52,y+63);ctx.fillText("F124",x+442,y+63);
 for(const j of [0,1]){const bg=ctx.createLinearGradient(x+j*390,y+70,x+j*390,y+565);bg.addColorStop(0,"#142337");bg.addColorStop(1,"#34475a");ctx.fillStyle=bg;ctx.fillRect(x+5+j*390,y+70,390,506);}
 ctx.drawImage(prior,x+5,y+70);ctx.drawImage(c,x+395,y+70);
}
if(!process.env.F124_BASELINE_ONLY)fs.writeFileSync(process.env.F124_GALLERY,gallery.toBuffer("image/png"));
