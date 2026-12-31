import { useEffect,useState } from "react";
import { offlineAvailable,offlineRequest,type OfflineStatus } from "../game/offline";
export default function OfflinePanel(){
 const [available]=useState(offlineAvailable);
 const [status,setStatus]=useState<OfflineStatus>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [progress,setProgress]=useState(0);
 useEffect(()=>{if(!available)return;let active=true;void offlineRequest("status").then(s=>{if(active)setStatus(s);}).catch(e=>{if(active)setError(String(e.message));});return()=>{active=false;};},[available]);
 if(!available)return null;
 const start=async()=>{
   setBusy(true);setError("");setProgress(status?status.saved/status.total:0);
   try{const result=await offlineRequest("download",p=>setProgress(p.saved/p.total));setStatus(result);}
   catch(e){setError(e instanceof Error?e.message:"Descarga incompleta.");}
   finally{setBusy(false);}
 };
 return <section className="mba-offline-panel max-w-2xl rounded-xl border border-cyan-300/25 bg-slate-950/90 text-sm text-slate-100" aria-label="Juego sin conexión">
   <div className="flex flex-wrap items-center justify-between gap-2"><div><b>Juego sin Internet</b><p className="text-xs text-slate-300">{status?.ready?"Recursos de esta versión guardados en el navegador.":status?`Descarga completa: ${Math.ceil(status.total/1e6)} MB. Mantén el juego abierto.`:"Preparando almacenamiento local…"}</p></div>
   {!status?.ready&&<button type="button" disabled={busy} onClick={()=>void start()} className="rounded-lg bg-cyan-800 px-3 py-2 font-bold disabled:opacity-50">{busy?`Descargando ${Math.floor(progress*100)}%`:error?"Reintentar":"Descargar para jugar offline"}</button>}</div>
   {busy&&<progress aria-label="Descarga" value={progress} max={1} className="mt-2 w-full"/>}
   {error&&<p role="status" className="mt-2 text-amber-200">{error}</p>}
   {status?.ready&&<p className="mt-1 text-xs text-slate-400">El navegador puede liberar el almacenamiento. El modo Wi-Fi sigue necesitando una red compatible.</p>}
 </section>;
}
