// F177: recogimiento del brazo libre durante la anticipación existente.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/bossCombatActing.ts','utf8');
const runner=fs.readFileSync('scripts/run-tests.mjs','utf8');
assert.match(source,/anticipationBrace=Math\.sin\(Math\.PI\*p\)\*\.022\*profile\.brace/);
assert.match(source,/const profile=family==="projectile"\?/);
assert.match(source,/brace:\(angle\*\.48\+bracePulse\+recoveryBrace\+anticipationBrace\)/);
assert.match(runner,/test-f177-boss-anticipation-brace\.mjs/);
for(const forbidden of ['damage =','.damage =','hitbox =','.speed =','moveTime =']) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log('OK F177: recogimiento del brazo escalado por familia de movimiento; sin cambios de combate.');
