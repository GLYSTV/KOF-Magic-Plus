import type { ArcadeSound } from "./sound";
import type { Fighter } from "./fighter";
import { LEFT_WALL, RIGHT_WALL } from "./types";
import { motionProfile } from "./rosterPresentation";
import { getEnhancedSfxEnabled } from "./combatCues";

type Output=Pick<ArcadeSound,"fx"|"shout"|"sample"|"cue">;
/** Observe state transitions after simulation. Never changes combat or netcode. */
export function createCombatAudio(sound: Output) {
  const prev = [0, 1].map(() => ({
    id:"",hp:0,move:null as Fighter["move"],serial:-1,moveTime:0,down:0,roll:0,wall:false,
    grounded:true,dash:0,x:0,travel:0,stepAt:-1,active:false,trans:false,
  }));
  const combo = [{ n: 0, at: 0 }, { n: 0, at: 0 }];
  return (fighters: readonly Fighter[], now: number, active=true) => {
    fighters.forEach((f, i) => {
      const p = prev[i];if(!p)return;
      const id = f.char.id;
      const wall = f.stun > 0 && (f.x <= LEFT_WALL + 4 || f.x >= RIGHT_WALL - 4);
      const same=p.id===id&&p.active&&active&&f.hp<=p.hp+.01;
      const cinematic=!!f.bromCinematicPose||f.bromCaught||f.aldricCaught;
      const enhanced=getEnhancedSfxEnabled();
      if (same) {
        if(enhanced&&f.transTime>0&&!p.trans&&!f.ko)sound.cue("awakening",id,i,.66);
        const fresh=!!f.move&&(f.moveSerial!==p.serial||f.move!==p.move||f.moveTime<p.moveTime);
        if (f.move && fresh) {
          if (!enhanced&&/kick|sweep|patada/i.test(f.move.id)) sound.fx(900, 200, 0.12, "sine", 0.15);
          if (f.move.cost > 0) sound.shout(id, "spec");
          else if (Math.random() < 0.4) sound.shout(id, "atk");
        }
        // Puños y patadas suenan al contacto confirmado desde engine.ts,
        // no al comenzar la ventana activa: evita Foley adelantado o duplicado.
        // Solo se conserva el aviso de energía para técnicas especiales.
        if(enhanced&&!cinematic&&!f.ko&&f.stun<=0&&f.move&&f.move.cost>0&&
          f.moveTime>=f.move.startup&&f.moveTime<f.move.startup+f.move.active+.06&&
          (fresh||p.moveTime<f.move.startup)){
          sound.cue("power",id,i);
        }
        if (f.hp < p.hp - 1) {
          const c = combo[1 - i];
          c.n = now - c.at < 1 ? c.n + 1 : 1;
          c.at = now;
          if (c.n >= 2&&!enhanced) sound.fx(300 + Math.min(c.n, 5) * 160, 600 + Math.min(c.n, 5) * 200, 0.1, "square", 0.1);
          if (f.hp <= 0) sound.shout(id, "ko");
          else sound.shout(id, "hurt", 60);
        }
        if (f.downTimer > 0 && p.down <= 0) sound.sample(f.hp > 0 ? "fall" : "wall");
        if (f.roll > 0 && p.roll <= 0){
          if(enhanced)sound.cue("roll",id,i);else sound.fx(250,1200,.18,"sine",.14);
        }
        if (wall && !p.wall) sound.sample("snap");
        if(enhanced&&!cinematic&&!f.ko&&f.stun<=0&&f.downTimer<=0){
          if(!f.grounded&&p.grounded&&f.vy<0&&!f.move)sound.cue("jump",id,i);
          if(f.grounded&&!p.grounded&&!f.move)sound.cue("land",id,i);
          if(f.dash>0&&p.dash<=0)sound.cue("dash",id,i);
          const distance=Math.abs(f.x-p.x);
          if(f.grounded&&p.grounded&&f.dash<=0&&f.roll<=0&&!f.move&&!f.blocking&&Math.abs(f.vx)>35&&distance<80){
            p.travel+=distance;
            const stride=motionProfile(id).stride*(f.running?1.28:1);
            if(p.travel>=stride&&now-p.stepAt>=.13){
              sound.cue("step",id,i,f.running?.8:.62);p.travel%=stride;p.stepAt=now;
            }
          }else p.travel=0;
        }else p.travel=0;
      }else{p.travel=0;p.stepAt=-1;combo[i].n=0;}
      Object.assign(p,{id,hp:f.hp,move:f.move,serial:f.moveSerial,moveTime:f.moveTime,down:f.downTimer,roll:f.roll,wall,grounded:f.grounded,dash:f.dash,x:f.x,active,trans:f.transTime>0});
    });
  };
}
