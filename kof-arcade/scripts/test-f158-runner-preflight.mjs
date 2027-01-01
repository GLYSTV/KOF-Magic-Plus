// F158: verifica que el ejecutor diagnostique claramente dependencias ausentes.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const runner = read('scripts/run-tests.mjs');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

assert.ok(pkg.devDependencies?.esbuild, 'package.json no declara esbuild');
assert.equal(lock.packages?.['']?.devDependencies?.esbuild, pkg.devDependencies.esbuild,
  'package-lock.json no coincide con la versión de esbuild');
assert.match(runner, /await import\(["']esbuild["']\)/,
  'run-tests.mjs debe cargar esbuild con import dinámico');
assert.match(runner, /falta la dependencia esbuild/i,
  'run-tests.mjs debe explicar claramente cuando falta esbuild');
assert.match(runner, /npm ci/,
  'run-tests.mjs debe indicar cómo restaurar dependencias');
assert.ok(existsSync(resolve(root, 'scripts/test-f157-release-manifest.mjs')),
  'Falta la prueba de manifiesto F157');

console.log('OK F158: el ejecutor tiene diagnóstico explícito para dependencias ausentes y el lockfile declara esbuild correctamente.');
