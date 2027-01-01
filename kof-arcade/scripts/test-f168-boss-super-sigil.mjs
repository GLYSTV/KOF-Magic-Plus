// F168: verifies the decorative boss-super treatment without gameplay edits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/projectileArt.ts','utf8');
const runner=fs.readFileSync('scripts/run-tests.mjs','utf8');
assert.match(source,/if\(f\.char\.boss && p\.move\.button===\"super\"\)/, 'El sigilo solo debe aplicarse a superataques de jefes');
for (const id of ['abaddon','abaddon_ascendido','senor_abismo']) assert.ok(source.includes(`bossId===\"${id}\"`), `Falta identidad visual de ${id}`);
assert.match(source,/ctx\.arc\(0,0,r/, 'El detalle debe ser una capa de dibujo');
assert.match(source,/drawProjectileCore/, 'Debe permanecer en la capa de arte de proyectiles');
assert.match(runner,/test-f168-boss-super-sigil\.mjs/, 'El ejecutor debe incluir la prueba F168');
for (const forbidden of ['damage =','\.damage =','hitbox =','\.speed =','\.life =']) assert.ok(!source.includes(forbidden), `No modificar lógica de combate: ${forbidden}`);
console.log('OK F168: los superataques de los tres jefes reciben un sigilo visual; la lógica de combate permanece intacta.');
