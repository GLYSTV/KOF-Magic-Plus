import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, cp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join,resolve } from "node:path";
import { spawnSync } from "node:child_process";
const temp=await mkdtemp(join(tmpdir(),"mba-native-"));
try{
  await cp(resolve("native"),join(temp,"native"),{recursive:true});
  const app=join(temp,"android/app/src/main"),java=join(app,"java/com/glystv/kofarcade");
  await mkdir(java,{recursive:true});await mkdir(join(app,"res"),{recursive:true});
  await writeFile(join(java,"MainActivity.java"),"package com.glystv.kofarcade; public class MainActivity extends BridgeActivity { public void onCreate(Bundle savedInstanceState){super.onCreate(savedInstanceState);} }");
  await writeFile(join(app,"AndroidManifest.xml"),"<manifest></manifest>");
  const script=resolve("scripts/setup-lan.mjs");
  for(let i=0;i<2;i++){const r=spawnSync(process.execPath,[script],{cwd:temp,encoding:"utf8"});assert.equal(r.status,0,r.stderr);}
  const main=await readFile(join(java,"MainActivity.java"),"utf8"),manifest=await readFile(join(app,"AndroidManifest.xml"),"utf8");
  assert.equal(main.match(/registerPlugin\(LanLinkPlugin.class\)/g)?.length,1);
  assert.equal(manifest.match(/android.permission.INTERNET/g)?.length,1);
  assert.equal(manifest.match(/android.permission.VIBRATE/g)?.length,1);
  for(const file of ["LanSocket.java","LanLinkPlugin.java"])assert.equal(await readFile(join(java,file),"utf8"),await readFile(resolve("native/android",file),"utf8"));
  console.log("OK integración nativa simulada, archivos Java, registro y permisos idempotentes.");
}finally{await rm(temp,{recursive:true,force:true});}
