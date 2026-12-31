// F109 — render-only direction for introductions, victories and defeats.
// All ages come from the simulation, not the wall clock or render count.
import type { Fighter } from "./fighter";
import type { SheetData } from "./sheets";
import type { Pose } from "./pose";
import { presentationOf } from "./rosterPresentation";
export type RoundActing={kind:"intro"|"victory"|"defeat"|"timeout"|"transform";age:number;still:boolean};
type F=Pick<Fighter,"char"|"ko"|"grounded"|"won"|"move"|"stun"|"blockStun"|"blocking"|"defense"|"roll"|"dash"|"downTimer"|"crouching"|"transTime"|"bromCaught"|"aldricCaught"|"bromCinematicPose"|"iceLock"|"vx">;
const safeAge=(t:number)=>Number.isFinite(t)?Math.max(0,t):0;
const ease=(t:number)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
export function roundActing(f:F,phase:string,phaseTime:number,speech:{win:boolean;age:number}|undefined,lost:boolean,still=false):RoundActing|undefined{
  const age=safeAge(phaseTime);
  if(phase==="ko"||phase==="end"){
    if(f.ko)return {kind:"defeat",age,still};
    if(f.won&&f.grounded&&f.downTimer<=0)return {kind:"victory",age,still};
    if(lost&&f.grounded&&!f.move&&f.stun<=0&&f.downTimer<=0)return {kind:"timeout",age,still};
    return;
  }
  if(phase==="intro"&&speech&&!speech.win&&f.grounded&&!f.ko)return {kind:"intro",age:safeAge(speech.age),still};
  // No visual override for any state that can participate in active combat.
  if(phase==="fight"&&f.transTime>11.15&&f.transTime<=12&&f.grounded&&!f.ko&&!f.move&&!f.stun&&!f.blockStun&&!f.blocking&&!f.defense&&!f.roll&&!f.dash&&!f.downTimer&&!f.crouching&&!f.bromCaught&&!f.aldricCaught&&!f.bromCinematicPose&&!f.iceLock&&Math.abs(f.vx)<18)
    return {kind:"transform",age:12-f.transTime,still};
}
const CUSTOM:Record<string,number[]>={f1:[0,1,2],f3:[0,1,2],f4:[0,1],f5:[0,38],f30:[0,6],f31:[0,2]};
export function ceremonyFrames(id:string,s:SheetData):number[]{
  const idle=s.idle??0;
  const seq=CUSTOM[id]??[idle,...(s.winAnim??[s.win??idle]),s.win??idle];
  const valid=seq.filter(n=>Number.isInteger(n)&&n>=0&&n<s.frames.length);
  return valid.length?valid.filter((n,i)=>i===0||n!==valid[i-1]):[idle];
}
export function ceremonyFrame(id:string,s:SheetData,a:RoundActing,grounded:boolean):number{
  const idle=s.idle??0,frames=ceremonyFrames(id,s);
  const motion=presentationOf(id).motion;
  const pace=motion==="heavy"?.29:motion==="mystic"?.25:motion==="agile"?.16:.21;
  const age=safeAge(a.age);
  const last=frames[frames.length-1];
  if(a.kind==="defeat"){
    if(!grounded)return Math.min(33,s.frames.length-1);
    return Math.min(s.frames.length-1,a.still?37:34+Math.min(3,Math.floor(age/.13)));
  }
  // A time-out does not depict new damage or a second knockdown.
  if(a.kind==="timeout")return idle;
  if(a.kind==="victory")return a.still?last:frames[Math.min(frames.length-1,Math.floor(age/pace))];
  if(a.kind==="intro"){
    if(age>=1.1||a.still)return idle;
    return frames[Math.min(frames.length-1,Math.floor(age/.24))];
  }
  if(a.still||age>=.74)return idle;
  return age<.13?idle:frames[Math.min(frames.length-1,1+Math.floor((age-.13)/.22))];
}
/** Small foot-anchored horizontal shear: no change in y, scale or facing. */
export function ceremonyShear(id:string,a:RoundActing):number{
  if(a.still||a.kind==="defeat")return 0;
  const style=presentationOf(id).motion;
  const weight=style==="heavy"?.45:style==="agile"?1:style==="blade"?.82:.65;
  if(a.kind==="timeout")return .13*ease(a.age/.5)*weight;
  if(a.kind==="victory")return -.035*ease(a.age/.45)*weight;
  const duration=a.kind==="intro"?1.1:.74;
  return -.055*Math.sin(Math.PI*Math.max(0,Math.min(1,a.age/duration)))*weight;
}
// Used only by procedural rigs, never written into Fighter.pose.
export function ceremonialRigPose(pose:Pose,id:string,a:RoundActing):Pose{
  if(a.kind==="defeat")return pose;
  const style=presentationOf(id).motion;
  const p=a.still?1:ease(a.age/.42);
  const blend=(x:number,y:number)=>x+(y-x)*p;
  const arms=(x:[number,number],y:[number,number]):[number,number]=>[blend(x[0],y[0]),blend(x[1],y[1])];
  if(a.kind==="timeout")return {...pose,lean:blend(pose.lean,.09),head:blend(pose.head,.3),fArm:arms(pose.fArm,[.12,.32]),bArm:arms(pose.bArm,[-.12,.28])};
  if(a.kind==="intro"||a.kind==="transform"){
    const k=a.still?0:Math.sin(Math.PI*Math.max(0,Math.min(1,a.age/(a.kind==="intro"?1.1:.74))));
    const L=(x:number,y:number)=>x+(y-x)*k;
    return {...pose,head:L(pose.head,-.13),fArm:[L(pose.fArm[0],1.35),L(pose.fArm[1],2.2)],bArm:[L(pose.bArm[0],.95),L(pose.bArm[1],2.2)]};
  }
  return {...pose,head:blend(pose.head,-.07),fArm:arms(pose.fArm,style==="heavy"?[1.35,2.1]:[1.6,2.35]),bArm:arms(pose.bArm,[.4,1.05])};
}
