import {useEffect,useRef,useState} from "react";
import { FightEngine } from "../game/engine";
import { ReplayReader, replayInput, type ReplayData } from "../game/replay";
import { drawScene,drawTransBars } from "../game/render";
import { prepareStage } from "../game/stage";
import { prepareSprites } from "../game/sprite";
import { HEIGHT,WIDTH } from "../game/types";

/** No network, recording, rankings or audio during playback. */
export default function InstantReplay({data,onClose}:{data:ReplayData;onClose:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),playing=useRef(true),speed=useRef(1);
 const [paused,setPaused]=useState(false),[rate,setRate]=useState(1),[status,setStatus]=useState("Cargando repetición…"),[progress,setProgress]=useState(0),[version,reset]=useState(0);
 useEffect(()=>{
   const ctx=canvas.current?.getContext("2d");if(!ctx)return;
   const reader=new ReplayReader(data),engine=new FightEngine(data.config,replayInput);
   engine.replayCommands=()=>reader.next();let raf=0,last=0,acc=0,disposed=false,sample=0;
   const frame=(now:number)=>{
     if(disposed)return;
     if(!last)last=now;
     const dt=Math.min(.08,(now-last)/1000);last=now;
     try{
       if(playing.current){
         acc=Math.min(8/60,acc+dt*1.45*speed.current);
         while(acc>=1/60&&engine.phase!=="end"){engine.step(1/60);acc-=1/60;}
       }
       drawScene(ctx,engine,now/1000);drawTransBars(ctx,engine.fighters,now/1000);
       if(now-sample>150){sample=now;setProgress(reader.progress);}
       if(engine.phase==="end"){setProgress(1);setStatus(reader.verify(engine)?"Repetición finalizada · resultado verificado":"Repetición finalizada · resultado no coincide");return;}
       raf=requestAnimationFrame(frame);
     }catch{setStatus("No se pudo reproducir este combate.");}
   };
   setStatus("Repetición · sin alterar resultados");setProgress(0);
   Promise.allSettled([prepareStage(data.config.stage.id),prepareSprites(data.config.teams.flat().map(c=>c.id),()=>{})]).then(()=>{if(!disposed)raf=requestAnimationFrame(frame);});
   return()=>{disposed=true;cancelAnimationFrame(raf);};
 },[data,version]);
 return <div role="dialog" aria-label="Repetición del combate" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-2 overflow-auto bg-black p-2 text-white">
   <canvas ref={canvas} width={WIDTH} height={HEIGHT} className="max-h-[76dvh] max-w-full object-contain"/>
   <div className="flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2">
     <span role="status" className="text-xs text-slate-200">{status}</span>
     <progress aria-label="Progreso de repetición" max={1} value={progress} className="w-24"/>
     <button className="rounded border border-slate-500 px-3 py-2" onClick={()=>{playing.current=paused;setPaused(!paused);}}>{paused?"Continuar":"Pausa"}</button>
     <button className="rounded border border-slate-500 px-3 py-2" onClick={()=>{speed.current=rate===1?2:1;setRate(speed.current);}}>{rate}×</button>
     <button className="rounded border border-slate-500 px-3 py-2" onClick={()=>{playing.current=true;setPaused(false);reset(v=>v+1);}}>Reiniciar</button>
     <button className="rounded bg-amber-300 px-3 py-2 font-bold text-black" onClick={onClose}>Cerrar</button>
   </div>
 </div>;
}
