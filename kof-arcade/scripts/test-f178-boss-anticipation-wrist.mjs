// F178: contrapeso sutil de muñeca durante la anticipación del jefe.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/anticipationWrist=Math\.sin\(Math\.PI\*p\)\*\.018\*wristScale/);
assert.match(source,/wrist:\(angle\+anticipationWrist\+activeWristSnap\)\*style/);
assert.match(source,/m\.kind==="projectile"\?\.82:m\.grab\?\.58:1/);
assert.match(runner,/test-f178-boss-anticipation-wrist\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F178: contrapeso visual de muñeca en anticipación; sin cambios de combate.");
