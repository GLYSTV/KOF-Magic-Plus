// F175: pequeño eco amortiguado de muñeca dentro de la recuperación existente.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/const wristEcho=Math\.sin\(Math\.PI\*2\*p\)\*Math\.exp\(-3\*p\)\*\.025/);
assert.match(source,/angle=follow\*\(1-settled\)-recoil\+wristEcho/);
assert.match(runner,/test-f175-boss-wrist-echo\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F175: eco de muñeca amortiguado dentro de la recuperación; sin cambios de combate.");
