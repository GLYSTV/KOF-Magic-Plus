// F172: ondulación secundaria de capa ligada a la envolvente del movimiento.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/const clothWindow=t<end/);
assert.match(source,/const flutter=Math\.sin\(t\*18/);
assert.match(source,/cape:\(flow\*4\.8\+flutter\+clothEcho\)\*style\*clothScale/);
assert.match(runner,/test-f172-boss-cloth-ripple\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F172: ondulación secundaria de capa ligada al movimiento; sin cambios de combate.");
