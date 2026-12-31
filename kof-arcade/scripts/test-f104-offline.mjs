// Executes the real generated worker with in-memory CacheStorage and actual build files.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {resolve,relative} from "node:path";
import {webcrypto,createHash} from "node:crypto";
import vm from "node:vm";
const root=resolve("dist"),scope="https://example.test/magic/",source=await readFile(resolve(root,"service-worker.js"),"utf8");
const match=source.match(/const RELEASE=(".*?"), ASSETS=(\[.*?\]);/);
assert(match);const release=JSON.parse(match[1]),assets=JSON.parse(match[2]);
const records=new Map(assets.map(a=>[new URL(a.path,scope).href,a]));
async function walk(dir){const result=[];for(const entry of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,entry.name);if(entry.isDirectory())result.push(...await walk(p));else if(entry.name!=="service-worker.js")result.push(relative(root,p).split("/").map(encodeURIComponent).join("/"));}return result;}
assert.deepEqual(assets.map(a=>a.path).sort(),(await walk(root)).sort());
for(const a of assets){const bytes=await readFile(resolve(root,decodeURIComponent(a.path)));assert.equal(bytes.length,a.bytes);assert.equal(createHash("sha256").update(bytes).digest("hex"),a.sha);}
console.log("OK",assets.length,"recursos compilados verificados por SHA-256,",assets.reduce((n,a)=>n+a.bytes,0),"bytes.");
const handlers=new Map(),cacheData=new Map();let online=true,requests=0,bad="",claimed=false;
const caches={
 async open(name){if(!cacheData.has(name))cacheData.set(name,new Map());const cache=cacheData.get(name);return{match:async url=>cache.get(String(url))?.clone(),put:async(url,r)=>cache.set(String(url),r),keys:async()=>[...cache.keys()].map(url=>({url}))};},
 keys:async()=>[...cacheData.keys()],delete:async k=>cacheData.delete(k),
};
const fakeFetch=async url=>{
 requests++;if(!online)throw Error("offline");const a=records.get(String(url));if(!a)return new Response("",{status:404});
 return new Response(url===bad?"incorrect version":await readFile(resolve(root,decodeURIComponent(a.path))));
};
const self={registration:{scope},addEventListener:(k,f)=>handlers.set(k,f),clients:{claim:async()=>{claimed=true;}}};
vm.runInNewContext(source,{self,caches,fetch:fakeFetch,crypto:webcrypto,URL,Response,Uint8Array,Map,Set,Promise,Array,Error,console});
async function lifecycle(name){let promise;handlers.get(name)({waitUntil:p=>promise=p});await promise;}
async function message(type){const messages=[];let promise;handlers.get("message")({data:{type},ports:[{postMessage:m=>messages.push(m)}],waitUntil:p=>promise=p});await promise;return messages;}
async function request(url,mode="cors",method="GET"){let promise;handlers.get("fetch")({request:{url,mode,method,headers:new Headers()},respondWith:p=>promise=p});return promise?await promise:undefined;}
await caches.open("mba-offline:/magic/:obsolete");await caches.open("mba-offline:/another/:keep");
await lifecycle("install");await lifecycle("activate");assert(claimed);assert(!(await caches.keys()).includes("mba-offline:/magic/:obsolete"));assert((await caches.keys()).includes("mba-offline:/another/:keep"));
let status=(await message("status")).at(-1);assert(!status.ready);assert(status.saved>0);
const asset=assets.find(a=>a.bytes>1000000&&!a.path.includes("menu_"));bad=new URL(asset.path,scope).href;
let attempt=await message("download");assert.equal(attempt.at(-1).type,"error");status=(await message("status")).at(-1);assert(!status.ready);
bad="";attempt=await message("download");status=attempt.at(-1);assert(status.ready);assert.equal(status.saved,status.total);assert.equal(status.release,release);
assert(attempt.some(m=>m.type==="progress"));online=false;const before=requests;
const home=await request(scope,"navigate");assert.equal(home.status,200);assert((await home.text()).includes("Magic Battle Arena"));
for(const a of assets){const response=await request(new URL(a.path,scope).href);assert.equal(response.status,200);assert.equal((await response.arrayBuffer()).byteLength,a.bytes);}
assert.equal(requests,before);assert.equal(await request("https://another.test/other"),undefined);assert.equal(await request(scope,"cors","POST"),undefined);
console.log("OK shell, scoped activation, corrupt response rejected, resumed full download and offline playback asset access without network. Worker VM test, not a browser.");
