import assert from "node:assert/strict";
import {CHARACTERS,BOSS,SECRET_BOSSES,NORMALS} from "../src/game/characters";
import {Fighter} from "../src/game/fighter";
import {SHEETS} from "../src/game/sheets";
import {roundActing,ceremonyFrame,ceremonyShear,ceremonialRigPose, type RoundActing} from "../src/game/roundActing";
import {ceremonyEnvelope} from "../src/game/ceremonyFx";
import {setEnhancedSfxEnabled} from "../src/game/combatCues";
import {createRoundDialogue} from "../src/game/roundAudio";
import {createCombatAudio} from "../src/game/combatAudio";
import {stageDimStrength} from "../src/game/vfx";
import {FightEngine} from "../src/game/engine";
import {STAGES,DIFFICULTIES,GROUND_Y} from "../src/game/types";
import {stateHash} from "../src/net/lockstep";
const roster=[...CHARACTERS,BOSS,...SECRET_BOSSES];
const kinds:RoundActing["kind"][]=["intro","victory","defeat","timeout","transform"];
let checked=0;
for(const c of roster){
  const f=new Fighter(c,0,350,1);
  const s=SHEETS[c.id];
  const before=JSON.stringify(f.pose);
  for(const kind of kinds)for(const still of [true,false])for(let i=0;i<=150;i++){
    const t=i/50,a={kind,still,age:t};
    if(s){
      const n=ceremonyFrame(c.id,s,a,f.grounded);
      assert(Number.isInteger(n)&&n>=0&&n<s.frames.length,c.id+" "+kind+" "+n);
      if(kind==="victory"&&t>=2)assert.equal(n,ceremonyFrame(c.id,s,{...a,age:30},true));
      if(kind==="defeat"&&t>=.4)assert.equal(n,Math.min(37,s.frames.length-1));
    }
    const shear=ceremonyShear(c.id,a);assert(Number.isFinite(shear)&&Math.abs(shear)<=.13);
    const alpha=ceremonyEnvelope(a);assert(alpha>=0&&alpha<=1);
    if(still||kind==="defeat"||kind==="timeout")assert.equal(alpha,0);
    if(still)assert.equal(shear,0);
    if(c.boss)assert(Object.values(ceremonialRigPose(f.pose,c.id,a)).flat().every(Number.isFinite));
    checked++;
  }
  assert.equal(JSON.stringify(f.pose),before);
  f.transTime=11.75;
  assert.equal(roundActing(f,"fight",0,undefined,false)?.kind,"transform",c.id);
  f.move=NORMALS.jab;assert.equal(roundActing(f,"fight",0,undefined,false),undefined);f.move=null;
  f.blocking=true;assert.equal(roundActing(f,"fight",0,undefined,false),undefined);f.blocking=false;
  f.vx=100;assert.equal(roundActing(f,"fight",0,undefined,false),undefined);f.vx=0;
  f.y=GROUND_Y-30;assert.equal(roundActing(f,"fight",0,undefined,false),undefined);f.y=GROUND_Y;
  f.hp=0;assert.equal(roundActing(f,"ko",.6,undefined,true)?.kind,"defeat");
}
console.log("OK "+checked+" muestras de poses, 29 identidades, final estable, sin mutar configuración/rig; prioridad al movimiento real.");
setEnhancedSfxEnabled(true);
const sounds:string[]=[];
const voice=createRoundDialogue({shout:(id,kind)=>{sounds.push(id+":"+kind);},cue:(k,id)=>{sounds.push(id+":"+k);}});
const intro={id:"f1",side:0 as const,win:false},win={id:"f2",side:1 as const,win:true};
voice(1,"intro",intro);voice(1,"intro",intro);voice(1,"fight",null);
voice(1,"ko",null);assert.deepEqual(sounds,["f1:intro"]); // double KO/no speech
voice(1,"ko",win);voice(1,"ko",win);voice(1,"end",win);
assert.deepEqual(sounds,["f1:intro","f2:resolve","f2:win"]);
voice(2,"intro",intro);voice(2,"fight",null);setEnhancedSfxEnabled(false);voice(2,"ko",win);
assert.deepEqual(sounds.slice(-2),["f1:intro","f2:win"]);
const f=new Fighter(CHARACTERS[0],0,340,1),b=new Fighter(CHARACTERS[1],1,620,-1),cues:string[]=[];
const watch=createCombatAudio({cue:(cue,id)=>{cues.push(id+":"+cue);},shout:()=>{},fx:()=>{},sample:()=>{}});
setEnhancedSfxEnabled(true);watch([f,b],0);f.transTime=12;watch([f,b],.1);watch([f,b],.2);f.transTime=0;watch([f,b],.3);f.transTime=12;watch([f,b],.4);
assert.deepEqual(cues,["f1:awakening","f1:awakening"]);
watch([f,b],.5,false);b.transTime=12;watch([f,b],.6);assert.equal(cues.length,2);
console.log("OK diálogo real una vez por ronda, doble KO silencioso, victoria por tiempo, modo clásico y activación sonora inequívoca.");
const make=()=>new FightEngine({teams:[[CHARACTERS[0]],[CHARACTERS[1]]],stage:STAGES[0],difficulty:DIFFICULTIES[0],player2:"human"},{poll(){},isHeld(){return false},wasPressed(){return false},consumePresses(){}});
const a=make(),z=make();a.phase="fight";z.phase="fight";
a.fighters[0].move=a.fighters[0].char.desperation;
a.fighters[0].moveTime=.3;
const h=stateHash(a),d=stageDimStrength(a);
assert(d>0&&d<=.20);for(let i=0;i<60;i++)assert.equal(stageDimStrength(a),d);
assert.equal(stageDimStrength(z),0);assert.equal(stateHash(a),h);
a.fighters[0].move=null;assert.equal(stageDimStrength(a),0);
console.log("OK gradación <=20%, estable al repetir dibujo y aislada entre motores.");
