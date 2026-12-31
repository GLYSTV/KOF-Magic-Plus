// F108: inventory local media for release review. No claim of authorship/license.
import {readdirSync,readFileSync,statSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,relative,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const isMedia=/\.(png|webp|jpe?g|gif|svg|mp3|wav|ogg|m4a|flac|mp4|webm|glb|gltf|fbx|obj|woff2?|ttf|otf)$/i;
const paths=[];
function scan(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const p=join(dir,entry.name);if(entry.isDirectory())scan(p);else if(entry.isFile()&&isMedia.test(entry.name))paths.push(p);}}
for(const d of ["src","public","native"])scan(join(root,d));
console.log("ruta\tbytes\tsha256\tproveniencia_licencia");
for(const p of paths.sort()){
 const data=readFileSync(p);
 console.log([relative(root,p).replaceAll("\\","/"),statSync(p).size,createHash("sha256").update(data).digest("hex"),"heredado; verificar derechos antes de publicar"].join("\t"));
}
