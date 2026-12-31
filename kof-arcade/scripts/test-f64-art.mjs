// Canvas RGBA real. Compara los dibujos de combate originales y cel/ink.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
const {Image,createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const pending=[];
globalThis.Image=class extends Image{
  set src(v){const name=String(v).split("?")[0],file=name.startsWith("/sprites/")?root+"/public"+name:path.isAbsolute(name)?name:path.join(root,"public",name);if(fs.existsSync(file)){super.src=fs.readFileSync(file);pending.push(this.decode());}}
};
let allocations=0;
globalThis.document={createElement(){allocations++;return createCanvas(1,1);}};
const code=await build({stdin:{contents:`
export {setCinematicEnabled} from "./src/game/cinematicVisual.ts";
export {drawSprite,preloadSprites,prepareSprites} from "./src/game/sprite.ts";
export {Fighter} from "./src/game/fighter.ts";
export {CHARACTERS,NORMALS} from "./src/game/characters.ts";
export {GROUND_Y} from "./src/game/types.ts";
export {setVisualProfile} from "./src/game/animeVisual.ts";
export {celInkPixels,fighterArt,getKingArtEnabled,setKingArtEnabled,setRosterArtEnabled} from "./src/game/animeFighterArt.ts";`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f64"}));b.onLoad({filter:/.*/,namespace:"f64"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
const {setCinematicEnabled,drawSprite,preloadSprites,prepareSprites,Fighter,CHARACTERS,NORMALS,GROUND_Y,setVisualProfile,celInkPixels,fighterArt,getKingArtEnabled,setKingArtEnabled,setRosterArtEnabled}=await import("data:text/javascript;base64,"+Buffer.from(code.outputFiles[0].text).toString("base64"));
setCinematicEnabled(false);setRosterArtEnabled(false); // Aísla el shader F64 de la deformación visual F65.
const source=new Uint8ClampedArray([80,70,60,0,196,113,45,190,39,38,43,255,100,180,245,128]);
const sourceBefore=new Uint8ClampedArray(source);
for(const id of ["f1","f2"]){
 const styled=celInkPixels(source,2,2,id);
 assert.deepEqual(source,sourceBefore);
 assert.deepEqual([...styled.filter((_,i)=>i%4===3)],[0,190,255,128]);
 assert.notDeepEqual(styled,source);
}
console.log("OK cel/ink no muta RGBA original y conserva el canal alfa exacto.");
const sourceCanvas=createCanvas(50,50);
const sc=sourceCanvas.getContext("2d");sc.fillStyle="#ba8541";sc.fillRect(6,6,35,35);
const reg={image:sourceCanvas,x:0,y:0,w:50,h:50};
setVisualProfile("classic");assert.equal(fighterArt("f1",reg).image,sourceCanvas);
setVisualProfile("anime");const art=fighterArt("f1",reg);
assert.notEqual(art.image,sourceCanvas);
const a=allocations;assert.equal(fighterArt("f1",reg).image,art.image);assert.equal(allocations,a);
assert.equal(fighterArt("f13",reg).image,sourceCanvas);
setKingArtEnabled(false);assert.equal(getKingArtEnabled(),false);assert.equal(fighterArt("f1",reg).image,sourceCanvas);
setKingArtEnabled(true);assert.equal(fighterArt("f1",reg).image,art.image);
setVisualProfile("classic");assert.equal(fighterArt("f1",reg).image,sourceCanvas);
console.log("OK caché sin nuevas lecturas/alocaciones repetidas, otros luchadores y Clásico intactos.");
setVisualProfile("anime");
preloadSprites(["f1","f2","f13"]);await Promise.all(pending);
let progress=0;await prepareSprites(["f1","f2"],p=>progress=p);assert.equal(progress,1);
function fighter(id,side=0){return new Fighter(CHARACTERS.find(c=>c.id===id),side,250,side===1?-1:1);}
function raster(f,profile,t=0){
 setVisualProfile(profile);
 const c=createCanvas(550,400),g=c.getContext("2d");
 g.translate(20,350-GROUND_Y);
 assert(drawSprite(g,f,t,true));
 return {c,data:Buffer.from(g.getImageData(0,0,c.width,c.height).data)};
}
const alpha=(data)=>Buffer.from(data.filter((_,i)=>i%4===3));
const active=(f,move)=>{f.move=move;f.moveTime=move.startup+Math.min(.03,move.active*.5);};
const poses=[
 ["reposo",()=>{}],
 ["marcha",f=>{f.vx=100;}],
 ["salto",f=>{f.y=GROUND_Y-50;f.vy=-300;}],
 ["guardia",f=>{f.blocking=true;}],
 ["guardia baja",f=>{f.blocking=true;f.crouching=true;}],
 ["agachado",f=>{f.crouching=true;}],
 ["puño",f=>active(f,NORMALS.jab)],
 ["patada",f=>active(f,NORMALS.heavyKick)],
 ["especial",f=>active(f,f.char.specials[0])],
 ["súper transformado",f=>{f.transTime=10;active(f,f.char.super);}],
 ["daño",f=>{f.stun=.25;f.flash=.08;}],
 ["derrota",f=>{f.hp=0;}],
 ["victoria",f=>{f.won=true;}],
];
let count=0;const examples=[];
for(const id of ["f1","f2"])for(const side of [0,1])for(const [name,setup] of poses){
 const f=fighter(id,side);setup(f);
 const before=[f.x,f.y,f.hp,f.power,f.facing,f.moveTime,f.transTime,f.vx,f.vy];
 const classic=raster(f,"classic",.021);
 const anime=raster(f,"anime",.021);
 assert(alpha(classic.data).some(Boolean),id+" "+name+" silueta vacía");
 assert.deepEqual(alpha(anime.data),alpha(classic.data),id+" "+name+" máscara distinta");
 assert(!classic.data.equals(anime.data),id+" "+name+" tratamiento sin cambios");
 assert.deepEqual([f.x,f.y,f.hp,f.power,f.facing,f.moveTime,f.transTime,f.vx,f.vy],before);
 const afterAlloc=allocations;raster(f,"anime",.021);assert.equal(allocations,afterAlloc,id+" "+name+" caché no reutilizada");
 const classicAgain=raster(f,"classic",.021);assert.deepEqual(classicAgain.data,classic.data,id+" "+name+" modo clásico no restablecido");
 if(side===0&&name==="reposo")examples.push({id,classic:classic.c,anime:anime.c});
 count++;
}
for(const id of ["f1","f2"]){
 const f=fighter(id);
 const classic=raster(f,"classic").data;
 setKingArtEnabled(false);
 assert.deepEqual(raster(f,"anime").data,classic);
 setKingArtEnabled(true);
}
console.log("OK opción independiente desactiva el acabado sin desactivar el perfil Anime.");
const other=fighter("f13");
assert.deepEqual(raster(other,"classic").data,raster(other,"anime").data);
console.log("OK "+count+" combinaciones de 13 poses × 2 luchadores × 2 orientaciones: máscara/estatura/estado intactos, RGB cambia y Clásico vuelve a ser idéntico.");
console.log("OK Reina de Hielo idéntica entre perfiles (sin cambios del shader).");
const output=process.env.F64_PREVIEW;
if(output){
 const c=createCanvas(1440,1100),g=c.getContext("2d");
 g.fillStyle="#111b29";g.fillRect(0,0,c.width,c.height);
 g.fillStyle="#f4f0de";g.font="bold 30px sans-serif";g.textAlign="center";
 g.fillText("ALDRIC Y BROM · PRUEBA REAL DEL RENDER",720,45);
 for(const [i,name] of ["CLÁSICO","ANIME CEL / INK"].entries()){
  const x=80+i*680;g.fillStyle="#203143";g.fillRect(x,78,600,930);
  g.fillStyle="#e4e7ef";g.font="bold 24px sans-serif";g.fillText(name,x+300,115);
  examples.forEach((f,j)=>{
   const art=i===0?f.classic:f.anime;
   g.save();g.translate(x+300,167+j*420);g.scale(1.47,1.47);
   // recorte de lectura sólo en esta lámina; dibujo de combate intacto
   g.drawImage(art,80,105,370,260,-185,0,370,260);g.restore();
   g.fillStyle="#fff";g.font="bold 21px sans-serif";g.fillText(f.id==="f1"?"REY ALDRIC":"BROM",x+300,151+j*420);
  });
 }
 g.fillStyle="#aebcce";g.font="18px sans-serif";g.fillText("Mismos atlas y poses · cambio de color, sombreado y tinta · no son ilustraciones nuevas",720,1059);
 fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,c.toBuffer("image/png"));
}
