import { Capacitor } from "@capacitor/core";
export type OfflineStatus={type:"status";release:string;saved:number;total:number;ready:boolean};
type Progress={type:"progress";saved:number;total:number};
export const offlineAvailable=()=>typeof window!=="undefined"&&import.meta.env.PROD&&window.isSecureContext&&"serviceWorker"in navigator&&!Capacitor.isNativePlatform();
let registration:Promise<ServiceWorkerRegistration>|undefined;
export function registerOffline(){
 if(!offlineAvailable())return Promise.reject(new Error("Disponible en la web publicada mediante HTTPS."));
 if(!registration)registration=navigator.serviceWorker.register(new URL("./service-worker.js",document.baseURI),{scope:"./"}).then(async reg=>{await navigator.serviceWorker.ready;return reg;}).catch(e=>{registration=undefined;throw e;});
 return registration;
}
export async function offlineRequest(type:"status"|"download",progress?:(value:Progress)=>void):Promise<OfflineStatus>{
 const reg=await registerOffline(),worker=navigator.serviceWorker.controller??reg.active;
 if(!worker)throw Error("El almacenamiento aún no está listo.");
 return new Promise((resolve,reject)=>{
   const channel=new MessageChannel();let timer:number;
   const reset=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{channel.port1.close();reject(Error("No hubo respuesta. Reintenta con conexión."));},60000);};reset();
   channel.port1.onmessage=event=>{
     const d=event.data;if(d?.type==="progress"){reset();progress?.(d);return;}
     window.clearTimeout(timer);channel.port1.close();
     if(d?.type==="status")resolve(d);else reject(Error(d?.message??"No se pudo completar la descarga."));
   };
   worker.postMessage({type},[channel.port2]);
 });
}
