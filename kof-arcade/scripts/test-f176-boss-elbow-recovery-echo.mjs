// F176: eco amortiguado del codo acompaña a la muñeca durante la recuperación existente.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/recoveryBrace=Math\.sin\(Math\.PI\*2\*p\)\*Math\.exp\(-3\.5\*p\)\*\.018/);
assert.match(source,/brace:\(angle\*\.48\+bracePulse\+recoveryBrace\+anticipationBrace\)\*\(m\.grab\?0:1\)/);
assert.match(runner,/test-f176-boss-elbow-recovery-echo\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F176: eco visual amortiguado del codo dentro de la recuperación; sin cambios de combate.");
