// Reuse the real game renderer and the local images in Node Canvas.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";
import {createRequire} from "node:module";
export const {Image,createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const pending=[];
globalThis.Image=class extends Image {
 set src(v){
  const file=String(v).startsWith("/sprites/")?root+"/public"+v:path.isAbsolute(String(v))?String(v):path.join(root,"public",String(v));
  if(fs.existsSync(file)){super.src=file;pending.push(this.decode());}
 }
};
globalThis.document={createElement:()=>createCanvas(1,1)};
export async function loadGame(){
 const bundle=await build({stdin:{contents:`
export * from "./src/game/animeVisual.ts";
export * from "./src/game/cinematicVisual.ts";
export * from "./src/game/comfort.ts";
export * from "./src/game/frameCleanup.ts";
export * from "./src/game/quality.ts";
export * from "./src/game/combatCues.ts";
export * from "./src/game/rosterPresentation.ts";
export {drawScene,drawTransBars} from "./src/game/render.ts";
export {prepareStage,releaseStageResources} from "./src/game/stage.ts";
export {drawSprite,slashFrame,preloadSprites,prepareSprites,releaseSprites} from "./src/game/sprite.ts";
export {FightEngine} from "./src/game/engine.ts";
export * from "./src/game/animeFighterArt.ts";
export * from "./src/game/locomotionArt.ts";
export * from "./src/game/projectileArt.ts";
export * from "./src/game/strikeArt.ts";
export * from "./src/game/defenseArt.ts";
export * from "./src/game/airActing.ts";
export {drawStageLanding,drawStageImpactLight} from "./src/game/stagePresentation.ts";
export * from "./src/game/contactArt.ts";
export * from "./src/game/limbPose.ts";
export * from "./src/game/defenses.ts";
export * from "./src/game/transformationArt.ts";
export {drawBackFx} from "./src/game/vfx.ts";
export * from "./src/game/awakeningAudio.ts";
export {Fighter,Projectile} from "./src/game/fighter.ts";
export {SHEETS} from "./src/game/sheets.ts";
export * from "./src/game/roundActing.ts";
export * from "./src/game/ceremonyFx.ts";
export * from "./src/game/bossArt.ts";
export * from "./src/game/bossArtCache.ts";
export * from "./src/game/bossCombatActing.ts";
export * from "./src/game/stageDepth.ts";
export {statureFactor} from "./src/game/stature.ts";
export {stageDimStrength,drawStageDim} from "./src/game/vfx.ts";
export {drawFighter} from "./src/game/model.ts";
export {bromPose} from "./src/game/brom/sprites.ts";
export {CHARACTERS,BOSS,SECRET_BOSSES,NORMALS} from "./src/game/characters.ts";
export {stateHash} from "./src/net/lockstep.ts";
export {STAGES,DIFFICULTIES,WIDTH,HEIGHT,GROUND_Y} from "./src/game/types.ts";
`,resolveDir:root},bundle:true,write:false,format:"esm",platform:"node",plugins:[{name:"assets",setup(b){b.onResolve({filter:/\.(webp|png|jpg|jpeg|mp3|ogg|wav)(\?inline)?$/},a=>({path:path.resolve(a.resolveDir,a.path.split("?")[0]),namespace:"f108"}));b.onLoad({filter:/.*/,namespace:"f108"},a=>({contents:"export default "+JSON.stringify(a.path),loader:"js"}));}}]});
 return import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].text).toString("base64"));
}
export async function prepare(game,ids){
 game.preloadSprites(ids);await Promise.all(pending);
 await game.prepareSprites(ids,()=>{});await Promise.all(pending);
}
export function arena(g,id1,id2,stage="bosque",gap=240){
 const roster=[...g.CHARACTERS,g.BOSS,...g.SECRET_BOSSES];
 const press=new Set(),held=new Set();
 const e=new g.FightEngine({teams:[[roster.find(c=>c.id===id1)],[roster.find(c=>c.id===id2)]],stage:g.STAGES.find(s=>s.id===stage)??g.STAGES[0],difficulty:g.DIFFICULTIES[0],player2:"human",training:false},{poll(){},isHeld(p,a){return p===0&&held.has(a);},wasPressed(p,a){return p===0&&press.has(a);},consumePresses(){press.clear();}});
 e.phase="fight";e.message=e.messageSub="";e.fighters[0].x=480-gap/2;e.fighters[1].x=480+gap/2;
 e.fighters.forEach(f=>f.presenting=false);
 return {e,press,held,tick:()=>e.step(1/60)};
}
