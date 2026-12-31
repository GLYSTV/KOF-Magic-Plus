import assert from "node:assert/strict";
import {CHARACTERS} from "../src/game/characters";
import {createBracket,bracketOpponent,resolveBracket,bracketRoundName} from "../src/game/bracket";
import {normalizeChampionshipStats,recordChampionshipMatch,getUnlockedSecretBosses,getFighterStandings,saveChampionshipStats,loadChampionshipStats} from "../src/game/championship";

const player=CHARACTERS.slice(0,3);
for(const size of [8,16] as const){
  const rivals=Array.from({length:size-1},(_,i)=>[CHARACTERS[(i+3)%CHARACTERS.length]]);
  const initial=createBracket(player,rivals);
  const total=Math.log2(size),all=new Set<string>();
  let run=initial;
  for(let index=0;index<total;index++){
    assert.equal(run.status,"active");
    assert.equal(run.rounds[index].length,size/(2**(index+1)));
    const opponent=bracketOpponent(run,index)!;assert(opponent&&!all.has(opponent.id));all.add(opponent.id);
    const snapshot=JSON.stringify(run);
    const lost=resolveBracket(run,index,false,()=>.7);
    assert.equal(lost.status,"lost");assert.equal(lost.rounds.length,index+1);
    assert.equal(lost.rounds[index].find(m=>!m.simulated)!.winner,opponent.id);
    assert.strictEqual(resolveBracket(lost,index,true),lost);
    assert.equal(JSON.stringify(run),snapshot);
    const next=resolveBracket(run,index,true,()=>.7);
    assert.equal(JSON.stringify(run),snapshot);
    assert(next.rounds[index].every(m=>m.winner===m.a.id||m.winner===m.b.id));
    assert.strictEqual(resolveBracket(next,index,true),next);
    if(index<total-1){
      const winners=next.rounds[index].map(m=>m.winner);
      assert.deepEqual(next.rounds[index+1].flatMap(m=>[m.a.id,m.b.id]),winners);
    }
    run=next;
  }
  assert.equal(run.status,"won");assert.equal(run.rounds.at(-1)![0].winner,"player");
  assert.equal(run.rounds.flat().length,size-1);assert.equal(bracketRoundName(size,total-1),"Final");
  assert.equal(initial.rounds.length,1);assert(initial.rounds[0].every(m=>m.winner===null));
}
console.log("OK eliminatorias completas de 8 y 16 equipos: 7/15 emparejamientos, avances, derrota en cada ronda, campeón y rechazo de callbacks repetidos.");
const legacy={played:11,wins:10,losses:1,titles:3,points:40,bestStreak:5,currentStreak:2,
  fighters:{[player[0].id]:{name:"anterior",wins:8,losses:1,points:24}},
  champions:[{date:"2025-01-01T00:00:00Z",title:"Campeón del Torneo Arcade",team:player.map(c=>c.name)}]};
let stats=normalizeChampionshipStats(legacy);
assert.equal(stats.bracketTitles,0);assert.equal(stats.titles,3);assert.equal(stats.fighters[player[0].id].wins,8);
const unlocked=getUnlockedSecretBosses(stats);assert.equal(unlocked.length,2);
const before=JSON.stringify(stats);
stats=recordChampionshipMatch(stats,true,false,player,[CHARACTERS[3]],true);
assert.equal(stats.bracketTitles,1);assert.equal(stats.titles,3);assert.equal(stats.points,43);
assert.equal(stats.champions[0].title,"Campeón de las Eliminatorias");assert.deepEqual(getUnlockedSecretBosses(stats),unlocked);
assert.equal(JSON.stringify(normalizeChampionshipStats(legacy)),before);
stats=recordChampionshipMatch(stats,true,true,player,[CHARACTERS[3]]);
assert.equal(stats.titles,4);assert.equal(stats.bracketTitles,1);assert.equal(stats.points,48);
stats=recordChampionshipMatch(stats,false,false,player,[CHARACTERS[3]],true);
assert.equal(stats.bracketTitles,1);assert.equal(stats.currentStreak,0);
const corrupt=normalizeChampionshipStats({played:"Infinity",wins:-4,points:3.9,fighters:{[player[0].id]:{wins:-1,points:"bad"}},champions:[null,{},legacy.champions[0]]});
assert.equal(corrupt.played,0);assert.equal(corrupt.wins,0);assert.equal(corrupt.points,3);
assert.equal(corrupt.champions.length,1);assert.equal(getFighterStandings(corrupt).length,CHARACTERS.length);
const storage=new Map<string,string>();Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)}});
storage.set("kof_arcade_championship_stats_v1",JSON.stringify(legacy));assert.equal(loadChampionshipStats().titles,3);
saveChampionshipStats(stats);assert.deepEqual(loadChampionshipStats(),stats);
Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("blocked");}});
assert.equal(loadChampionshipStats().played,0);saveChampionshipStats(stats);
console.log("OK migración histórica v1/v2, títulos independientes, desbloqueos preservados, corrupción y almacenamiento bloqueado.");
