// F157: audita todos los comandos npm que apuntan a scripts y las dependencias raíz del lockfile.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file) => readFileSync(resolve(process.cwd(), file), "utf8");
const pkg = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const runner = read("scripts/run-tests.mjs");
const scriptsDir = resolve(process.cwd(), "scripts");

assert.equal(pkg.name, "kof-arcade", "package.json no corresponde al proyecto esperado");
assert.ok(lock.packages?.[""] , "package-lock.json no contiene packages[\"\"]");

// Todo comando npm con un destino scripts/*.mjs debe resolver a un archivo real.
const npmTargets = [];
for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
  for (const match of command.matchAll(/(?:^|\s)node\s+scripts\/([\w.-]+\.mjs)/g)) {
    npmTargets.push({ name, file: match[1] });
    assert.ok(existsSync(resolve(scriptsDir, match[1])), `${name} apunta a un archivo ausente: scripts/${match[1]}`);
  }
}
assert.ok(npmTargets.length >= 4, `Se detectaron pocos destinos npm: ${npmTargets.length}`);

// El ejecutor estándar y el modo render deben conservar todos sus destinos declarados.
const runnerTargets = [...new Set([...runner.matchAll(/['\"]((?:test|verify)-[^'\"]+\.(?:mjs|ts))['\"]/g)].map(m => m[1]))];
assert.ok(runnerTargets.length >= 10, `Se detectaron pocas pruebas en run-tests.mjs: ${runnerTargets.length}`);
for (const file of runnerTargets) {
  assert.ok(existsSync(resolve(scriptsDir, file)), `run-tests.mjs referencia un archivo ausente: scripts/${file}`);
}

// La raíz del lockfile debe reflejar las dependencias declaradas (sin exigir node_modules).
const locked = lock.packages[""];
for (const group of ["dependencies", "devDependencies"]) {
  const declared = pkg[group] ?? {};
  const actual = locked[group] ?? {};
  for (const [name, version] of Object.entries(declared)) {
    assert.equal(actual[name], version, `package-lock desactualizado para ${group}.${name}: package.json=${version}, lock=${actual[name] ?? "ausente"}`);
  }
}

console.log(`OK F157: ${npmTargets.length} destinos npm y ${runnerTargets.length} referencias de pruebas existen; dependencias raíz sincronizadas con package-lock.`);
