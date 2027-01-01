// F179: contrabalance amortiguado de capa durante la recuperación del jefe.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/clothEcho=Math\.sin\(Math\.PI\*2\*p\)\*Math\.exp\(-3\.2\*p\)\*\.11/);
assert.match(source,/cape:\(flow\*4\.8\+flutter\+clothEcho\)\*style\*clothScale/);
assert.match(runner,/test-f179-boss-cloth-settle-echo\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F179: contrabalance amortiguado de capa en recuperación; sin cambios de combate.");
