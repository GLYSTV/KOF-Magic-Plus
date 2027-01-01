// F169: recovery recoil is decorative and remains inside the existing boss acting layer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/bossCombatActing.ts','utf8');
const runner=fs.readFileSync('scripts/run-tests.mjs','utf8');
assert.match(source,/const recoil=Math\.sin\(Math\.PI\*p\)\*Math\.sin\(Math\.PI\*p\*2\)\*\.12/, 'La recuperación debe incluir un retroceso amortiguado');
assert.match(source,/angle=follow\*\(1-settled\)-recoil/, 'El retroceso debe integrarse solo en la pose de recuperación');
assert.match(source,/return \{wrist:angle\*style,cape:flow\*4\.8\*style(?:\*clothScale)?,brace:angle\*\.48/, 'Debe conservar los canales visuales existentes');
assert.match(runner,/test-f169-boss-recovery-art\.mjs/, 'El ejecutor debe incluir la prueba F169');
for(const forbidden of ['damage =','\.damage =','hitbox =','\.speed =','moveTime =']) assert.ok(!source.includes(forbidden), `No modificar combate: ${forbidden}`);
console.log('OK F169: retroceso visual amortiguado en recuperación de jefes; sin cambios de daño, velocidad ni hitboxes.');
