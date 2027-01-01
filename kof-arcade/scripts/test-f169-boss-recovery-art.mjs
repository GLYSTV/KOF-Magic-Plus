// F169: recuperación visual amortiguada dentro de la ventana existente.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/bossCombatActing.ts','utf8');
const runner=fs.readFileSync('scripts/run-tests.mjs','utf8');
assert.match(source,/const recoil=Math\.sin\(Math\.PI\*p\)\*Math\.sin\(Math\.PI\*p\*2\)\*\.12\*profile\.recoil/);
assert.match(source,/angle=follow\*\(1-settled\)-recoil\+wristEcho/);
assert.match(source,/clothEcho=Math\.sin\(Math\.PI\*2\*p\)\*Math\.exp\(-3\.2\*p\)\*\.11/);
assert.match(source,/cape:\(flow\*4\.8\+flutter\+clothEcho\)\*style\*clothScale/);
assert.match(runner,/test-f169-boss-recovery-art\.mjs/);
for(const forbidden of ['damage =','\.damage =','hitbox =','\.speed =','moveTime =']) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log('OK F169: retroceso y eco visual amortiguados dentro de la recuperación existente; sin cambios de combate.');
