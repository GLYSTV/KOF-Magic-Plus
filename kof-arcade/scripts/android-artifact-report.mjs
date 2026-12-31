// Integrity receipt for already compiled/verified APK/AAB files.
import {readFileSync,writeFileSync,mkdirSync,statSync,createReadStream} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,basename} from "node:path";
const [mode,out,...args]=process.argv.slice(2);
if(!["debug","release"].includes(mode)||!out||!args.length)throw new Error("Uso: android-artifact-report.mjs debug|release salida paquete...");
const release=JSON.parse(readFileSync("native/release.json","utf8"));
const versionCode=Number(process.env.GITHUB_RUN_NUMBER);
if(!Number.isSafeInteger(versionCode)||versionCode<1||versionCode>2100000000)throw new Error("GITHUB_RUN_NUMBER inválido");
const files=[],names=new Set();
for(const input of args){
  const p=resolve(input),name=basename(p);
  if(!/^[\w.-]+\.(apk|aab)$/.test(name)||names.has(name))throw new Error("Nombre de paquete inválido o repetido: "+name);
  const st=statSync(p);if(!st.isFile()||!st.size)throw new Error("Paquete vacío: "+p);
  const hash=createHash("sha256");for await(const chunk of createReadStream(p))hash.update(chunk);
  files.push({name,bytes:st.size,sha256:hash.digest("hex")});names.add(name);
}
if(!files.some(f=>f.name.endsWith(".apk"))||(mode==="release"&&!files.some(f=>f.name.endsWith(".aab"))))throw new Error("Falta APK/AAB requeridos");
files.sort((a,b)=>a.name.localeCompare(b.name));
mkdirSync(out,{recursive:true});
writeFileSync(resolve(out,"SHA256SUMS"),files.map(f=>f.sha256+"  "+f.name).join("\n")+"\n");
writeFileSync(resolve(out,"BUILD-INFO.json"),JSON.stringify({...release,versionCode,mode,commit:process.env.GITHUB_SHA??null,runId:process.env.GITHUB_RUN_ID??null,artifacts:files},null,2)+"\n");
console.log("Recibo SHA-256: "+files.length+" paquetes");
