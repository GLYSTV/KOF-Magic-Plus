// F133–136: deterministic visual acting from real movement/reaction clocks.
// No control, collision, damage, stature or invulnerability changes.
import type { Fighter } from "./fighter";
import { cinematicEnabled } from "./cinematicVisual";
import { reducedEffects } from "./comfort";
import { motionProfile } from "./rosterPresentation";
import { lerpPose, type Pose } from "./pose";
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export const LAND_DURATION=.16;
export const LAND_FX_DURATION=.30;
export type MotionActing={kind:"air"|"land"|"roll"|"dodge"|"hurt";shear:number;dip:number;phase:number};
function available(f:Fighter){
  return cinematicEnabled()&&!reducedEffects()&&!f.ko&&!f.won&&!f.presenting&&!f.bromCaught&&!f.aldricCaught&&!f.bromCinematicPose&&!f.bromDizzy&&f.bromCounterTime<=0&&f.iceLock<=0&&f.tauntTime<=0;
}
export function landingCue(f:Fighter){
  if(!available(f)||!f.grounded||!f.lastLanding)return null;
  const {at,x,speed}=f.lastLanding;
  const age=f.animTime-at;
  if(age<0||age>=LAND_FX_DURATION||speed<100)return null;
  return {x,age,strength:clamp(speed/900)};
}
export function motionActing(f:Fighter):MotionActing|null{
  if(!available(f)||f.downTimer>0||f.blocking||f.blockStun>0||f.parryWindow>0||
    f.defense?.type==="shield"||f.defense?.type==="counter")return null;
  const lean=motionProfile(f.char.id).lean;
  if(f.stun>0||f.flash>0){
    // Use the known knockback direction; recoil decays, never translates the anchor.
    const pulse=Math.max(.20*clamp(f.stun/.25),clamp(f.flash/.12));
    const dir=Math.abs(f.vx)>8?Math.sign(f.vx*f.facing):-1;
    return {kind:"hurt",shear:-dir*(.025+.12*pulse)*lean,dip:0,phase:pulse};
  }
  if(f.grounded&&f.roll>0){
    const phase=clamp(1-f.roll/.4),pulse=Math.sin(Math.PI*phase);
    const dir=Math.sign((f.rollVx||f.vx||f.facing)*f.facing);
    return {kind:"roll",shear:-dir*.23*lean*pulse,dip:.28*pulse,phase};
  }
  if(f.grounded&&f.defense?.type==="dodge"&&f.defTime>0){
    const phase=clamp(1-f.defTime/Math.max(.001,f.defense.duration));
    const dir=Math.sign((f.dashVx||f.vx||-f.facing)*f.facing);
    return {kind:"dodge",shear:-dir*.17*lean*Math.sin(Math.PI*phase),dip:0,phase};
  }
  if(f.move||f.defense)return null;
  if(!f.grounded){
    const drift=Math.max(-1,Math.min(1,f.vx*f.facing/320));
    const speed=Math.max(-1,Math.min(1,f.vy/950));
    return {kind:"air",shear:(-.095*drift+.04*speed)*lean,dip:0,phase:clamp((speed+1)/2)};
  }
  const land=landingCue(f);
  if(land&&land.age<LAND_DURATION&&!f.crouching&&f.dash<=0&&Math.abs(f.vx)<65){
    const phase=clamp(land.age/LAND_DURATION),pulse=Math.sin(Math.PI*(.24+.76*phase))*land.strength;
    return {kind:"land",shear:-.07*lean*pulse,dip:.14*pulse,phase};
  }
  return null;
}
/** Short knee flexion for the procedural bosses, keeping the feet solved on floor. */
export function motionRigPose(pose:Pose,acting:MotionActing|null):Pose{
  if(!acting||acting.dip<=0)return pose;
  const target:Pose={...pose,dip:pose.dip+28, fLeg:[.96,-.56],bLeg:[-.70,.44]};
  return lerpPose(pose,target,clamp(acting.dip*3));
}
