// Called after Capacitor generates android/app/build.gradle; no SDK needed.
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
const root=resolve(process.argv[2]??".");
const release=JSON.parse(readFileSync(resolve(root,"native/release.json"),"utf8"));
const code=Number(process.argv[3]??process.env.GITHUB_RUN_NUMBER);
if(!Number.isSafeInteger(code)||code<1||code>2100000000)throw new Error("versionCode inválido; usa un entero ascendente de la misma línea de compilación");
if(!/^\d+\.\d+\.\d+$/.test(release.versionName)||release.versionName.split(".").at(-1)!==String(release.phase))throw new Error("Versión de lanzamiento no coincide con fase");
const gradle=resolve(root,"android/app/build.gradle"),text=readFileSync(gradle,"utf8");
function replaceOnce(source,re,replacement){if([...source.matchAll(re)].length!==1)throw new Error("Campo Android inexistente o ambiguo: "+re);return source.replace(re,replacement);}
let next=replaceOnce(text,/^([ \t]*versionCode[ \t]+)\d+[ \t]*$/gm,(_,prefix)=>prefix+code);
next=replaceOnce(next,/^([ \t]*versionName[ \t]+)"[^"]+"[ \t]*$/gm,(_,prefix)=>prefix+'"'+release.versionName+'"');
if(!next.includes('applicationId "'+release.appId+'"'))throw new Error("applicationId no coincide con la versión existente");
writeFileSync(gradle,next);
console.log(`Android ${release.versionName} · versionCode ${code}`);
