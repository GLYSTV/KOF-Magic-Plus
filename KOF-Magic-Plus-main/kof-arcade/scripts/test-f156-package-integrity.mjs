// F156: comprueba que cada prueba invocada por los scripts npm y run-tests existe.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (file) => readFileSync(resolve(process.cwd(), file), 'utf8');
const pkg = JSON.parse(read('package.json'));
const runner = read('scripts/run-tests.mjs');
const validator = read('scripts/validate-project.mjs');

const runnerFiles = [...new Set([...runner.matchAll(/['"]((?:test|verify)-[^'"]+\.(?:mjs|ts))['"]/g)].map(m => m[1]))];
assert.ok(runnerFiles.length >= 10, `No se pudieron detectar suficientes pruebas en run-tests.mjs (${runnerFiles.length})`);
for (const name of runnerFiles) {
  assert.ok(existsSync(resolve(process.cwd(), 'scripts', name)), `run-tests.mjs referencia un archivo inexistente: scripts/${name}`);
}

for (const [scriptName, command] of Object.entries(pkg.scripts ?? {})) {
  if (!['test', 'test:render', 'test:visual', 'test:http', 'test:offline'].includes(scriptName)) continue;
  const match = command.match(/(?:node\s+)?scripts\/([\w.-]+\.mjs)/);
  if (match) assert.ok(existsSync(resolve(process.cwd(), 'scripts', match[1])), `${scriptName} apunta a un archivo inexistente: scripts/${match[1]}`);
}

for (const name of ['test-f155-roster-assets.mjs', 'test-f156-package-integrity.mjs', 'test-f153-regression.mjs']) {
  assert.ok(existsSync(resolve(process.cwd(), 'scripts', name)), `Falta prueba requerida: scripts/${name}`);
}
assert.match(validator, /test-f156-package-integrity\.mjs/);
console.log(`OK F156: ${runnerFiles.length} referencias de pruebas del ejecutor y los comandos npm apuntan a archivos presentes; F153, F155 y F156 existen.`);
