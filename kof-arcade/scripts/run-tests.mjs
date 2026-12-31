// Suites de regresión reproducibles; se ejecutan en procesos independientes.
import { build } from "esbuild";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const temp = await mkdtemp(join(tmpdir(), "mba-tests-"));
const realCanvas = process.argv.includes("--canvas");
const scripts = join(root, "scripts");
const files = await readdir(scripts);
const names = realCanvas
  ? ["test-f57-visual.mjs", "test-f58-render.mjs", "test-f59-render.mjs", "test-f61-render.mjs", "test-f63-render.mjs", "test-f64-art.mjs", "test-f72-cinematic.mjs", "test-f80-roster.mjs", "test-f88-stage.mjs", "test-f108-render.mjs", "test-f112-render.mjs", "test-f116-boss-art.mjs", "test-f120-polish.mjs", "test-f124-render.mjs", "test-f128-render.mjs", "test-f132-render.mjs", "test-f136-render.mjs", "test-f140-render.mjs", "test-f152-render.mjs"]
  : [
      ...files.filter(n => /^(test|verify)-.*\.ts$/.test(n) && n !== "test-f60-aldric.ts").sort(),
      "test-brom-render.mjs", "test-f54-layout.mjs", "test-f56-render.mjs", "test-f103-native.mjs", "test-f103-ui.mjs", "test-f112-android.mjs",
    ];
const missing=names.filter(name=>!files.includes(name));
if(missing.length){
  console.error("Faltan archivos de pruebas requeridos: "+missing.join(", ")+". Aplica el ZIP incremental completo desde la raíz de GitHub.");
  await rm(temp,{recursive:true,force:true});
  process.exit(1);
}
const failures = [];
const assets = {
  name: "game-assets",
  setup(b) {
    b.onResolve({filter: /\.(webp|png|jpg|jpeg|mp3|ogg|wav)(\?inline)?$/}, a => ({
      path: resolve(a.resolveDir, a.path.split("?")[0]), namespace: "game-asset"
    }));
    b.onLoad({filter: /.*/, namespace: "game-asset"}, a => ({
      contents: "export default " + JSON.stringify(a.path), loader: "js"
    }));
  }
};
try {
  for (const name of names) {
    console.log("\n=== " + name + " ===");
    try {
      let entry = join(scripts, name);
      if (name.endsWith(".ts")) {
        const outfile = join(temp, name + ".mjs");
        await build({ entryPoints:[entry], bundle:true, platform:"node", format:"esm", outfile, plugins:[assets] });
        entry = outfile;
      }
      const result = spawnSync(process.execPath, [entry], { cwd:root, stdio:"inherit" });
      if (result.status !== 0 || result.error) throw result.error ?? new Error("Salida " + (result.signal || result.status));
      console.log("SUITE OK: " + name);
    } catch (error) {
      failures.push(name);
      console.error("SUITE FALLIDA: " + name + " — " + error.message);
    }
  }
} finally {
  await rm(temp, {recursive:true, force:true});
}
console.log("\n" + (names.length-failures.length) + "/" + names.length + " suites aprobadas.");
if (failures.length) {
  console.error("Fallidas: " + failures.join(", "));
  process.exitCode = 1;
}
