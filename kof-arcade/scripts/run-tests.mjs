// Suites de regresión reproducibles; se ejecutan en procesos independientes.
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let build;
try {
  ({ build } = await import("esbuild"));
} catch (error) {
  console.error("No se puede iniciar el ejecutor de pruebas: falta la dependencia esbuild.");
  console.error("Desde la carpeta kof-arcade ejecuta: npm ci");
  console.error("Detalle: " + (error?.message ?? String(error)));
  process.exit(1);
}
const temp = await mkdtemp(join(tmpdir(), "mba-tests-"));
const realCanvas = process.argv.includes("--canvas");
const scripts = join(root, "scripts");
const files = await readdir(scripts);
const names = realCanvas
  ? files.filter(n => /^test-.*\.mjs$/.test(n)).sort()
  : [
      ...files.filter(n => /^(test|verify)-.*\.ts$/.test(n)).sort(),
      ...["test-f153-regression.mjs", "test-f155-roster-assets.mjs", "test-f156-package-integrity.mjs", "test-f157-release-manifest.mjs", "test-f158-runner-preflight.mjs", "test-f159-local-assets.mjs", "test-f160-audio-intro.mjs", "test-f161-impact-audio.mjs", "test-f162-dragon-20-hits.mjs", "test-f163-roster-combos.mjs", "test-f164-impact-timing.mjs", "test-f165-directional-impact-vfx.mjs", "test-f166-projectile-color.mjs", "test-f167-special-projectile-art.mjs", "test-f168-boss-super-sigil.mjs", "test-f169-boss-recovery-art.mjs", "test-f170-boss-attack-poses.mjs", "test-f171-boss-cloth-response.mjs", "test-f172-boss-cloth-ripple.mjs", "test-f173-boss-strike-brace-pulse.mjs", "test-f174-boss-shoulder-followthrough.mjs", "test-f175-boss-wrist-echo.mjs", "test-f175-boss-strike-anticipation.mjs", "test-f176-boss-elbow-recovery-echo.mjs", "test-f177-boss-anticipation-brace.mjs", "test-f178-boss-anticipation-wrist.mjs", "test-f179-boss-cloth-settle-echo.mjs", "test-f180-boss-strike-wrist-snap.mjs", "test-f181-boss-head-counter-tilt.mjs", "test-f182-boss-strike-forearm-follow.mjs", "test-f183-boss-torso-followthrough.mjs", "test-f184-boss-movement-family-profiles.mjs", "test-f185-release-pipeline.mjs", "test-f186-roster-completeness.mjs", "test-f187-animation-frame-guard.mjs", "test-f188-atlas-crop-bounds.mjs", "test-f189-pose-finite-guard.mjs", "test-f190-pose-shortest-arc.mjs", "test-f191-hit-recoil.mjs", "test-f192-landing-recovery.mjs", "test-f193-directional-gait.mjs", "test-f194-dodge-turn-pose.mjs"].filter(n => files.includes(n)),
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
