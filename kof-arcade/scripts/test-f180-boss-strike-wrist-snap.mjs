// F180: muñeca sincronizada con el ritmo de los golpes existentes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/bossCombatActing.ts','utf8');
const runner=fs.readFileSync('scripts/run-tests.mjs','utf8');
assert.match(source,/activeWristSnap=Math\.sin\(Math\.PI\*phase\)\*Math\.sin\(Math\.PI\*\(phase\+\.18\)\)\*\.014\*profile\.snap/);
assert.match(source,/wrist:\(angle\+anticipationWrist\+activeWristSnap\)\*style/);
assert.match(runner,/test-f180-boss-strike-wrist-snap\.mjs/);
for(const forbidden of ['damage =','.damage =','hitbox =','.speed =','moveTime =']) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log('OK F180: ajuste de muñeca escalado por familia y sincronizado con golpes existentes; sin cambios de combate.');
