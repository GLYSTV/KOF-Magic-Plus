import assert from "node:assert/strict";
import { BOSS, CHARACTERS, SECRET_BOSSES, NORMALS, moveList } from "../src/game/characters";
import { FightEngine } from "../src/game/engine";
import { Fighter } from "../src/game/fighter";
import { InputManager } from "../src/game/input";
import { STAGES, DIFFICULTIES, GROUND_Y, WIDTH } from "../src/game/types";
import { DRAGON_COUNTS } from "../src/game/aldric/config";
import { totalDamage } from "../src/game/damage";
import { tacticalSpecials, cpuReactionDelay } from "../src/game/ai";
import { CHAPTERS, campaignConfig, campaignOpponents, validateCampaign, completeChapter } from "../src/game/campaign";
import { DUMMY_MODES, dummyCommand, improveDrillRecord, loadDrillRecord, saveDrillRecord } from "../src/game/training";
import { arenaScore } from "../src/game/stageMusic";
import { PROTOCOL, parseNetMessage, MAX_FRAME_AHEAD, type NetMessage } from "../src/net/protocol";
import { Lockstep, stateHash } from "../src/net/lockstep";
import { ReplayRecorder, ReplayReader, replayInput, packCommand, unpackCommand } from "../src/game/replay";
import { noCommand } from "../src/game/types";
import { statureFactor } from "../src/game/stature";

let passed=0;
function test(name:string, f:()=>void){f();passed++;console.log("OK "+name);}
const quiet = {poll(){},isHeld(){return false;},wasPressed(){return false;},consumePresses(){}};
const roster=[...CHARACTERS,BOSS,...SECRET_BOSSES];
const team=CHARACTERS.slice(0,3);
const memory = new Map<string,string>();
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)}});
test("Elenco completo: movimientos válidos, daño acotado, altura, listas de comandos",()=>{
  assert.equal(CHARACTERS.length,26);assert.equal(roster.length,29);
  assert.equal(new Set(roster.map(c=>c.id)).size,29);
  let moves=0;
  for(const c of roster){
    assert(c.specials.length>=3,c.id);
    assert(c.super&&c.desperation&&moveList(c).length>=15,c.id);
    assert(statureFactor(c)>=.88&&statureFactor(c)<=1.13);
    for(const m of [...c.specials,...(c.advanced??[]),c.super,c.desperation]){
      assert(Number.isFinite(m.cost)&&m.cost>=0,c.id+m.id);
      assert(m.startup>=0&&m.active>0&&m.recovery>=0,c.id+m.id);
      assert(totalDamage(m)>0&&totalDamage(m)<=.20,c.id+m.id);moves++;
    }
  }
  assert.deepEqual(DRAGON_COUNTS,{rise:12,fall:8,total:20});
  console.log("   "+moves+" técnicas especiales/súper/desesperadas auditadas.");
});
test("Campaña de seis capítulos: rivales y escenarios existentes, progreso exacto y fin",()=>{
  const initial={version:1 as const,team:team.map(c=>c.id),chapter:0};
  let save=validateCampaign(initial)!;
  assert(save);
  assert.equal(campaignOpponents().length,6);
  for(let i=0;i<CHAPTERS.length;i++){
    const cfg=campaignConfig(team,i);
    assert(cfg.stage&&cfg.difficulty&&cfg.teams[1].every(Boolean));
    assert(cfg.teams[1].length>0&&cfg.teams[1].length<=3);
    const e=new FightEngine(cfg,quiet);for(let j=0;j<250;j++)e.step(1/60);
    assert(e.fighters.every(f=>Number.isFinite(f.x)&&Number.isFinite(f.hp)));
    const before=save;save=completeChapter(save,i);
    assert.equal(save.chapter,i+1);assert.equal(completeChapter(save,i),save);
    assert.equal(before.chapter,i);
  }
  assert.equal(save.chapter,6);
  assert.equal(validateCampaign({...initial,chapter:7}),null);
  assert.equal(validateCampaign({...initial,team:["bad","bad","bad"]}),null);
  assert.equal(validateCampaign({...initial,team:[team[0].id,team[0].id,team[1].id]}),null);
  assert.throws(()=>campaignConfig(team,6));
});
test("Cinco modos de entrenamiento: guardias correctas a ambos lados y contraataque",()=>{
  for(const side of [-1,1]){
    const self=new Fighter(team[2],1,480+side*35,side===1?-1:1);
    const player=new Fighter(team[0],0,480-side*35,side===1?1:-1);
    assert.equal(DUMMY_MODES.length,5);
    assert.equal(dummyCommand("idle",self,player,0,1/60).moveX,0);
    assert.equal(dummyCommand("standGuard",self,player,0,1/60).moveX,side);
    assert(dummyCommand("lowGuard",self,player,0,1/60).down);
    player.move=NORMALS.sweep;assert(dummyCommand("reactive",self,player,0,1/60).down);
    player.move=NORMALS.overhead;assert(!dummyCommand("reactive",self,player,0,1/60).down);
    assert(dummyCommand("counter",self,player,.64,1/60).a);
  }
  const e = new FightEngine({teams:[[team[0]],[team[1]]],stage:STAGES[0],difficulty:DIFFICULTIES[1],training:true,player2:"dummy"},quiet);
  e.resetTraining();e.setTrainingDummy("lowGuard");e.fighters[1].x=550;e.fighters[0].x=480;
  for(let i=0;i<10;i++)e.step(1/60);
  assert(e.fighters[1].crouching&&e.fighters[1].blocking);
  const vs=new FightEngine({teams:[[team[0]],[team[1]]],stage:STAGES[0],difficulty:DIFFICULTIES[1],player2:"human"},quiet);
  vs.setTrainingDummy("counter");assert.equal(vs.trainingDummy,"idle");
});
test("Récords de práctica persistentes y resistentes a datos dañados",()=>{
  let record=loadDrillRecord(team[0].id);assert.deepEqual(record,{hits:0,damage:0});
  record=improveDrillRecord(record,20,19.94);saveDrillRecord(team[0].id,record);
  assert.deepEqual(loadDrillRecord(team[0].id),{hits:20,damage:19.9});
  assert.deepEqual(improveDrillRecord(record,4,NaN),record);
  memory.set("mba_drill_v1_"+team[0].id,"invalid");assert.deepEqual(loadDrillRecord(team[0].id),{hits:0,damage:0});
});
test("Cuatro dificultades; selección de especiales asequibles y alcance realista",()=>{
  assert.equal(DIFFICULTIES.length,4);
  assert(cpuReactionDelay(DIFFICULTIES[0].reaction)>cpuReactionDelay(DIFFICULTIES[3].reaction));
  for(const c of roster){
    const self=new Fighter(c,1,800,-1),opp=new Fighter(team[0],0,100,1);
    self.power=0;
    for(const {move} of tacticalSpecials(self,opp)){assert.equal(move.cost,0);assert.notEqual(move.kind,"strike");}
    self.power=self.powerCapacity;opp.x=750;opp.y=GROUND_Y-40;
    for(const {move} of tacticalSpecials(self,opp)){assert(!move.grab);assert(move.cost<=self.power);}
  }
});
test("116 enfrentamientos CPU: cuatro dificultades × 29 formas, simulación finita",()=>{
  const old=Math.random;let seed=123456;
  Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  try{
    let actions=0;
    for(const char of roster)for(const difficulty of DIFFICULTIES){
      const e=new FightEngine({teams:[[team[0]],[char]],stage:STAGES[3],difficulty,player2:"cpu"},quiet);
      e.phase="fight";e.fighters[0].x=440;e.fighters[1].x=548;
      for(let i=0;i<330;i++){
        e.step(1/60);
        const [a,b]=e.fighters;
        for(const f of [a,b]){
          assert(Number.isFinite(f.x)&&Number.isFinite(f.y)&&Number.isFinite(f.hp)&&Number.isFinite(f.power),char.id);
          assert(f.hp>=-1e-6&&f.hp<=f.maxHp+1e-6,char.id);
          assert(f.power>=-1e-6&&f.power<=f.powerCapacity+1e-6,char.id);
          assert(f.x>=0&&f.x<=WIDTH,char.id);
        }
      }
      actions+=e.fighters[1].moveSerial;
    }
    assert(actions>100,"CPU no ejecutó acciones");
    console.log("   "+actions+" acciones CPU iniciadas.");
  }finally{Math.random=old;}
});
test("20 escenarios tienen siete temas originales diferenciados de 16 pasos",()=>{
  const scores=new Set();
  for(const stage of STAGES){const score=arenaScore(stage.id);
    assert(score.bpm>=90&&score.bpm<=140);
    assert.equal(score.lead.length,16);assert.equal(score.bass.length,16);
    assert(score.rhythm.every(i=>i>=0&&i<16));
    scores.add(JSON.stringify(score));
  }
  assert.equal(scores.size,7);
});
test("Protocolo 14: valida equipos, máscaras, delays, tipos y mensajes corruptos",()=>{
  assert.equal(PROTOCOL,14);
  const valid:NetMessage[]=[
    {t:"hello",v:14},{t:"start",match:1,teams:[team.map(c=>c.id),team.map(c=>c.id)],stage:STAGES[0].id,delay:4},
    {t:"in",m:1,f:4,h:0,p:2},{t:"hash",m:1,f:60,x:"digest"},{t:"pick",team:[]},{t:"pong",at:1},{t:"bye"}];
  for(const m of valid)assert.deepEqual(parseNetMessage(JSON.stringify(m)),m);
  for(const raw of ["null","[]","{}",'{"t":"in","m":1,"f":-1,"h":0,"p":0}','{"t":"in","m":1,"f":4,"h":1073741824,"p":0}','{"t":"start","match":1,"teams":[[],[]],"stage":"bad","delay":999}','{"t":"pick","team":["f1","f1","f2"]}','{"t":"hash","m":1,"f":61,"x":"a"}',"x".repeat(25000)])assert.equal(parseNetMessage(raw),null,raw.slice(0,100));
});
test("Lockstep rechaza paquetes atrasados, lejanos y duplicados contradictorios",()=>{
  const l=new Lockstep(0,1,4,()=>{});
  l.receive({t:"in",m:1,f:MAX_FRAME_AHEAD+1,h:0,p:1});assert.equal(l.backlog,4);
  l.receive({t:"in",m:1,f:4,h:0,p:1});assert.equal(l.backlog,5);
  l.receive({t:"in",m:1,f:4,h:0,p:1});assert(!l.desync);
  l.receive({t:"in",m:1,f:4,h:0,p:2});assert(l.desync);
  const e=new FightEngine({teams:[[team[0]],[team[1]]],stage:STAGES[0],difficulty:DIFFICULTIES[1],player2:"human"},quiet);
  assert(!l.tick(e,new InputManager(),1/60));
  const old=stateHash(e);e.fighters[0].vx+=1;assert.notEqual(stateHash(e),old);
});
test("Repetición local: comandos opcionales y resultado CPU idéntico, sin duplicar récords",()=>{
  const base=noCommand();base.jump=true;base.special=5;base.defense=3;base.moveX=-1;
  assert.equal(unpackCommand(packCommand(base)).upHeld,undefined);
  assert.equal(unpackCommand(packCommand({...base,upHeld:false})).upHeld,false);
  assert.equal(unpackCommand(packCommand({...base,upHeld:true})).upHeld,true);
  const cfg={teams:[[team[0]],[team[2]]] as [typeof team,typeof team],stage:STAGES[0],difficulty:DIFFICULTIES[3],player2:"cpu" as const};
  const original=new FightEngine(cfg,replayInput),recorder=new ReplayRecorder();
  original.onCommands=commands=>recorder.record(commands);
  const old=Math.random;let seed=9341;
  Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  try{for(let i=0;i<30000&&original.phase!=="end";i++)original.step(1/60);}finally{Math.random=old;}
  assert.equal(original.phase,"end");assert.notEqual(original.matchWinner,null);
  const data=recorder.finish(original,original.matchWinner!)!;assert(data&&data.commands.length>0);
  const stats=JSON.stringify([...memory]);
  const copy=new FightEngine(cfg,replayInput),reader=new ReplayReader(data);
  copy.replayCommands=()=>reader.next();
  for(let i=0;i<30000&&copy.phase!=="end";i++)copy.step(1/60);
  assert.equal(copy.phase,"end");assert(reader.verify(copy),"Replay hash");assert.equal(JSON.stringify([...memory]),stats);
});
console.log(passed+" grupos nuevos de verificación de sistemas.");
