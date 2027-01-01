// F171: la capa acompaña la familia de movimiento sin alterar combate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/bossCombatActing.ts','utf8');
const runner=fs.readFileSync('scripts/run-tests.mjs','utf8');
assert.match(source,/const family=m\.kind==="projectile"\?"projectile":m\.grab\?"grab":m\.button==="kick"\?"kick":m\.id==="guadana"\?"scythe":"strike"/);
assert.match(source,/const clothScale=profile\.cloth/);
assert.match(source,/cape:\(flow\*4\.8\+flutter\+clothEcho\)\*style\*clothScale/);
assert.match(runner,/test-f170-boss-attack-poses\.mjs/);
assert.match(runner,/test-f171-boss-cloth-response\.mjs/);
for(const forbidden of ['damage =','.damage =','hitbox =','.speed =','moveTime =']) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log('OK F171: respuesta de capa diferenciada por familia de movimiento; sin cambios de combate.');
