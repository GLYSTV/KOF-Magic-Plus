import { createHash } from "node:crypto";
import { readdir,readFile,writeFile } from "node:fs/promises";
import { join,relative,resolve } from "node:path";
import type { Plugin } from "vite";
const hash=(data:string|Buffer)=>createHash("sha256").update(data).digest("hex");
export function offlineBuild():Plugin{
 let out="";
 return {name:"mba-offline-release",apply:"build",configResolved(config){out=resolve(config.root,config.build.outDir);},
 async closeBundle(){
   const template=await readFile(new URL("./offline-worker.js",import.meta.url),"utf8");
   async function visit(dir:string):Promise<string[]>{
     const items=await readdir(dir,{withFileTypes:true});
     const result:string[]=[];
     for(const item of items){const path=join(dir,item.name);if(item.isDirectory())result.push(...await visit(path));else if(item.isFile()&&item.name!=="service-worker.js")result.push(path);}
     return result;
   }
   const files=(await visit(out)).sort();
   const entries=await Promise.all(files.map(async file=>{
     const data=await readFile(file);return {path:relative(out,file).split("/").map(encodeURIComponent).join("/"),bytes:data.length,sha:hash(data)};
   }));
   const release=hash(template+JSON.stringify(entries)).slice(0,16);
   await writeFile(join(out,"service-worker.js"),template.replace("__MBA_RELEASE__",JSON.stringify(release)).replace("__MBA_ASSETS__",JSON.stringify(entries)));
 }};
}
