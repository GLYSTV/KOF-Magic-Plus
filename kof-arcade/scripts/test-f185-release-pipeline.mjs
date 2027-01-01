// F185: protege el flujo de publicación y sus verificaciones HTTP/offline.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const scripts = pkg.scripts ?? {};
assert.equal(scripts['test:http'], 'node scripts/test-f88-http.mjs', 'test:http debe apuntar al smoke HTTP real');
assert.equal(scripts['test:offline'], 'node scripts/test-f104-offline.mjs', 'test:offline debe apuntar a la prueba real del worker');
for (const file of ['scripts/test-f88-http.mjs', 'scripts/test-f104-offline.mjs']) {
  assert.ok(existsSync(resolve(root, file)), `Falta ${file}`);
}
const check = scripts.check ?? '';
for (const step of ['npm run typecheck', 'npm test', 'npm run build', 'npm run test:http', 'npm run test:offline']) {
  assert.ok(check.includes(step), `El flujo check no ejecuta: ${step}`);
}
assert.ok(check.indexOf('npm run build') < check.indexOf('npm run test:http'), 'HTTP debe ejecutarse después del build');
assert.ok(check.indexOf('npm run build') < check.indexOf('npm run test:offline'), 'Offline debe ejecutarse después del build');
assert.match(scripts['check:release'] ?? '', /npm run check.*npm run test:render/, 'check:release debe incluir check y Canvas');
console.log('OK F185: check:release conserva TypeScript, regresión, build, HTTP, offline y Canvas en el orden correcto.');
