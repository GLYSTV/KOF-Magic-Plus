// F175: anticipación visual dentro de la fase startup existente.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/bossCombatActing.ts','utf8');
assert.match(source,/if\(t<startup\)/);
assert.match(source,/anticipationBrace=Math\.sin\(Math\.PI\*p\)\*\.022\*profile\.brace/);
assert.match(source,/anticipationWrist=Math\.sin\(Math\.PI\*p\)\*\.018\*wristScale/);
assert.match(source,/brace:\(angle\*\.48\+bracePulse\+recoveryBrace\+anticipationBrace\)/);
for(const forbidden of ['damage =','.damage =','hitbox =','.speed =','moveTime =']) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log('OK F175: anticipación diferenciada de brazo y muñeca en startup; sin cambios de combate.');
