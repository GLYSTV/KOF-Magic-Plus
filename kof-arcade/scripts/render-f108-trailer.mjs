// Directed footage from the actual game engine, with the game's procedural
// non-musical sound cues. Run: node scripts/render-f108-trailer.mjs /absolute/output.mp4
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createCanvas,loadGame,prepare,arena} from "./f108-canvas.mjs";
const output=resolve(process.argv[2]??"mba-f108.mp4");
const dir=mkdtempSync(join(tmpdir(),"mba-f108-trailer-"));
const g=await loadGame();
const W=1280,H=720,FPS=24,SR=48000,c=createCanvas(W,H),ctx=c.getContext("2d");
const sounds=[];let frame=0;
g.setQuality("high");g.setVisualProfile("uhd");g.setCinematicEnabled(true);g.setReducedEffects(false);
function cue(kind,style="balanced",gain=1,at=frame/FPS){sounds.push({data:g.makeCombatCue(kind,style,SR),gain,at});}
function save(){writeFileSync(join(dir,String(frame++).padStart(5,"0")+".jpg"),c.toBuffer("image/jpeg",94));}
function header(sub,title){
 ctx.resetTransform();ctx.fillStyle="#080e1d";ctx.fillRect(0,0,W,H);
 const grad=ctx.createRadialGradient(W/2,H/2,20,W/2,H/2,W*.64);grad.addColorStop(0,"#26304d");grad.addColorStop(1,"#080e1d");ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle="#dfa95a";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(280,H/2-90);ctx.lineTo(1000,H/2-90);ctx.moveTo(280,H/2+88);ctx.lineTo(1000,H/2+88);ctx.stroke();
 ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#efce8e";ctx.font="bold 56px sans-serif";ctx.fillText(title,W/2,H/2-10,1120);ctx.fillStyle="#e3e8f2";ctx.font="22px sans-serif";ctx.fillText(sub,W/2,H/2+48,1000);
}
function title(sub,name,duration){
 cue("power","mystic",.55);for(let n=0;n<Math.round(duration*FPS);n++){header(sub,name);save();}
}
function overlay(text){
 ctx.resetTransform();ctx.fillStyle="rgba(9,15,27,.92)";ctx.fillRect(W/2-117,H-45,234,28);
 ctx.fillStyle="#fff0c8";ctx.font="bold 15px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,W/2,H-31,220);
}
async function combat({p1,p2,stage,gap=240,seconds,act,label,expect}){
 await prepare(g,[p1,p2]);
 const z=arena(g,p1,p2,stage,gap);const {e,press,held,tick}=z;
 e.fighters[0].power=300;e.fighters[1].power=300;let elapsed=0;
 e.onSound=(kind,id,strength)=>{
  const k=kind==="block"?"guard":(["super","aldricRoar","eclipseBlast","bromBlast","aldricSlam","aldricSwords"].includes(kind)?"power":"contact");
  cue(k,g.presentationOf(id??p1).motion,(kind==="aldricTick"||kind==="aldricBlade")?.75:Math.min(1.4,.7+(strength??0)*.23),frame/FPS);
 };
 // Start at an actual engine pose and permit lazy stage assets to decode.
 await g.prepareStage(stage);g.drawScene(ctx,e,0);
 let played=false;
 for(let i=0;i<Math.round(seconds*FPS);i++){
  const desired=Math.floor((i+1)*60/FPS);
  while(elapsed<desired){
   if(elapsed===18){act(press,held);played=true;cue("power",g.presentationOf(p1).motion,.8);}
   tick();if(elapsed===18)held.clear();elapsed++;
  }
  g.drawScene(ctx,e,elapsed/60);g.drawTransBars(ctx,e.fighters,elapsed/60);
  if(label)overlay(label);
  save();
 }
 if(expect){assert(played);assert.equal(e.comboHits[0],expect);console.log("Combo comprobado en escena:",e.comboHits[0]);}
 g.releaseSprites();
}
try{
 title("FASES 105–108  ·  CAPTURAS DEL MOTOR REAL","MAGIC BATTLE ARENA",1.25);
 await combat({p1:"f13",p2:"f22",stage:"mba_templo",gap:85,seconds:2.25,act:(p)=>p.add("sup"),label:"TÉCNICAS CINEMATOGRÁFICAS"});
 await combat({p1:"f1",p2:"f2",stage:"mba_murallas",gap:240,seconds:6.75,act:p=>p.add("sup"),expect:20,label:"DRAGÓN · 20 IMPACTOS"});
 await combat({p1:"f2",p2:"f1",stage:"mba_volcan",gap:85,seconds:10.75,act:(p,h)=>{h.add("left");p.add("sup");},expect:26,label:"JUICIO · 26 IMPACTOS"});
 title("IMPACTOS REALES · 29 IDENTIDADES DE COMBATE","EVOLUCIÓN 108",1.5);
 const total=frame/FPS,samples=new Float32Array(Math.ceil(total*SR));
 for(const s of sounds){const offset=Math.round(s.at*SR);for(let i=0;i<s.data.length&&offset+i<samples.length;i++)samples[offset+i]+=s.data[i]*s.gain;}
 let peak=.7;for(const v of samples)peak=Math.max(peak,Math.abs(v));const b=Buffer.alloc(44+samples.length*2);
 b.write("RIFF",0);b.writeUInt32LE(b.length-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(samples.length*2,40);
 for(let i=0;i<samples.length;i++)b.writeInt16LE(Math.round(samples[i]*.87/peak*32767),44+i*2);
 const wav=join(dir,"effects.wav");writeFileSync(wav,b);
 const result=spawnSync("ffmpeg",["-y","-v","error","-framerate",String(FPS),"-i",join(dir,"%05d.jpg"),"-i",wav,"-c:v","libx264","-pix_fmt","yuv420p","-crf","20","-preset","fast","-c:a","aac","-b:a","128k","-movflags","+faststart","-shortest",output],{stdio:"inherit"});
 assert.equal(result.status,0);console.log(`Video: ${total}s, ${frame} cuadros, ${sounds.length} efectos sincronizados.`);
}finally{rmSync(dir,{recursive:true,force:true});}
