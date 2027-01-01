// F118: secondary articulation driven only by the existing move clock.
// Body/legs/head are untouched; wrist, free hand and cloth follow the attack.
import type { Fighter } from "./fighter";
import type { Pose } from "./pose";
import type { MoveDef } from "./characters";

export type BossActing={wrist:number;cape:number;brace:number};
const ZERO:BossActing=Object.freeze({wrist:0,cape:0,brace:0});
const ease=(v:number)=>{const k=Math.max(0,Math.min(1,v));return k*k*(3-2*k);};
const blend=(a:number,b:number,k:number)=>a+(b-a)*ease(k);

export function bossAttackArt(id:string,m:MoveDef,t:number):BossActing{
  if(!Number.isFinite(t)||t<=0)return ZERO;
  const startup=Math.max(0,m.startup),active=Math.max(.001,m.active),recovery=Math.max(.001,m.recovery);
  const end=startup+active,duration=end+recovery;
  if(t>=duration)return ZERO;
  const style=id==="abaddon"?1:id==="abaddon_ascendido"?.85:1.12;
  // Keep the held weapon distinct from a projectile/grab/kick: no new strike indication.
  // F184: a single movement-family profile coordinates anticipation, impact,
  // cloth and recovery. It changes only secondary render articulation.
  const family=m.kind==="projectile"?"projectile":m.grab?"grab":m.button==="kick"?"kick":m.id==="guadana"?"scythe":"strike";
  const profile=family==="projectile"?{thrust:.10,brace:.58,cloth:.72,snap:.62,recoil:.72}
    :family==="grab"?{thrust:.04,brace:.36,cloth:.58,snap:.35,recoil:.48}
    :family==="kick"?{thrust:.08,brace:.82,cloth:1.08,snap:.72,recoil:1.12}
    :family==="scythe"?{thrust:.24,brace:1.12,cloth:1.16,snap:1.08,recoil:1.18}
    :{thrust:.20,brace:1,cloth:1,snap:1,recoil:1};
  const thrust=profile.thrust;
  const wind=-thrust*.65,follow=thrust*.32;
  let angle=0,flow=0,bracePulse=0,recoveryBrace=0,anticipationBrace=0,anticipationWrist=0,activeWristSnap=0,clothEcho=0;
  if(t<startup){
    const p=ease(t/Math.max(.001,startup));angle=wind*p;flow=-.6*p;
    // F177: the free arm subtly gathers toward the torso during anticipation,
    // preparing the silhouette before the existing attack without adding frames.
    anticipationBrace=Math.sin(Math.PI*p)*.022*profile.brace;
    // F178: the wrist makes a tiny counter-set as the free arm gathers.
    // Projectile and grab wind-ups stay softer so their silhouettes remain distinct.
    const wristScale=m.kind==="projectile"?.82:m.grab?.58:1;
    anticipationWrist=Math.sin(Math.PI*p)*.018*wristScale;
  }else if(t<end){
    const n=m.kind==="strike"?Math.max(1,Math.min(24,Math.round(m.hits??1))):1;
    const pos=(t-startup)/active*n,idx=Math.floor(pos),phase=pos-idx;
    const start=idx===0&&startup===0?0:wind;
    const stop=idx===n-1?follow:wind;
    angle=phase<.4?blend(start,thrust,phase/.4):blend(thrust,stop,(phase-.4)/.6);
    // F173: a restrained shoulder counter-pulse marks each existing strike beat.
    // It follows the authored hit count and is visual only.
    if(m.kind==="strike"&&n>0)bracePulse=Math.sin(Math.PI*phase)*Math.sin(Math.PI*phase*2)*.035;
    // F180: a restrained wrist snap clarifies the endpoint of each existing
    // strike beat. It follows the authored hit rhythm and remains render-only.
    if(m.kind==="strike"){
      activeWristSnap=Math.sin(Math.PI*phase)*Math.sin(Math.PI*(phase+.18))*.014*profile.snap;
    }
    flow=blend(-.6,1,(t-startup)/active);
  }else{
    const p=(t-end)/recovery;
    const settled=ease(p);
    // A short, damped recoil gives the existing attack a readable follow-through.
    // It is purely decorative: the move clock, hit windows and Fighter pose stay untouched.
    const recoil=Math.sin(Math.PI*p)*Math.sin(Math.PI*p*2)*.12*profile.recoil;
    // F175: a tiny damped wrist echo completes the follow-through without
    // extending the authored recovery window or changing any hit timing.
    const wristEcho=Math.sin(Math.PI*2*p)*Math.exp(-3*p)*.025;
    // F179: a small counter-sway travels through the cape as the attack settles.
    // It fades inside the authored recovery window and does not add animation frames.
    clothEcho=Math.sin(Math.PI*2*p)*Math.exp(-3.2*p)*.11;
    // F176: the free elbow follows the wrist echo with a softer, delayed return.
    // It remains inside the existing recovery envelope and is render-only.
    recoveryBrace=Math.sin(Math.PI*2*p)*Math.exp(-3.5*p)*.018;
    angle=follow*(1-settled)-recoil+wristEcho;
    flow=(1-settled)+Math.sin(Math.PI*p)*.12;
  }
  // F171: cloth reacts to the movement family, not as a constant flap.
  // Projectile/grab actions stay restrained; physical kicks carry a little more follow-through.
  const clothScale=profile.cloth;
  // F172: a small secondary ripple follows the move envelope, so the cape
  // settles between actions instead of repeating a constant flap.
  const clothWindow=t<end
    ? Math.sin(Math.PI*Math.max(0,Math.min(1,(t-startup)/active)))
    : Math.sin(Math.PI*Math.max(0,Math.min(1,1-(t-end)/recovery)));
  const flutter=Math.sin(t*18+(id==="abaddon_ascendido"?1.1:id==="senor_abismo"?2.2:0))*.16*clothWindow;
  return {wrist:(angle+anticipationWrist+activeWristSnap)*style,cape:(flow*4.8+flutter+clothEcho)*style*clothScale,brace:(angle*.48+bracePulse+recoveryBrace+anticipationBrace)*(m.grab?0:1)};
}
type F=Pick<Fighter,"char"|"move"|"moveTime"|"ko"|"won"|"stun"|"blocking"|"blockStun"|"downTimer"|"roll"|"bromCaught"|"aldricCaught"|"iceLock"|"bromCinematicPose"|"presenting">;
export function bossCombatActing(f:F,enabled:boolean):BossActing{
  if(!enabled||!f.char.boss||!f.move||f.ko||f.won||f.stun>0||f.blocking||f.blockStun>0||f.downTimer>0||f.roll>0||f.bromCaught||f.aldricCaught||f.iceLock||f.bromCinematicPose||f.presenting)return ZERO;
  return bossAttackArt(f.char.id,f.move,f.moveTime);
}
/** Only the free arm is changed in the render copy, never in Fighter.pose. */
export function bossActingPose(pose:Pose,a:BossActing):Pose{
  if(!a.brace&&!a.wrist)return pose;
  // F170: the rear elbow and forearm counter-rotate with the wrist follow-through.
  // Small angular offsets improve the silhouette without changing the authored pose.
  const counter=a.wrist*.12;
  const fold=Math.abs(a.wrist)*.08;
  // F174: the free shoulder lifts slightly as the forearm braces, then
  // releases with the existing wrist envelope. This changes only render pose.
  const shoulderSet=Math.abs(a.brace)*.06;
  const elbowTrack=a.brace*.08;
  // F181: the head makes a restrained counter-tilt against the striking arm,
  // keeping the boss silhouette visually balanced through the existing motion.
  // It is applied only to the render copy and never changes hit timing or control.
  const headCounter=-a.wrist*.045+a.brace*.025;
  // F182: the striking forearm follows the existing wrist recoil by a tiny
  // amount, adding continuity between hand and elbow in the render copy.
  const strikeElbow=a.wrist*.055;
  const strikeShoulder=a.wrist*.018;
  // F183: the torso adds a minute attack-direction follow-through, then
  // returns with the same existing wrist/brace envelope (render copy only).
  const torsoFollow=a.wrist*.012+a.brace*.008;
  return {...pose,lean:pose.lean+torsoFollow,head:pose.head+headCounter,fArm:[pose.fArm[0]+strikeShoulder,pose.fArm[1]+strikeElbow],bArm:[pose.bArm[0]-a.brace*.5-counter-shoulderSet,pose.bArm[1]+a.brace+fold+elbowTrack]};
}
