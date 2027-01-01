// F173: contrapulso visual del hombro acompaña los beats de golpes existentes.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/let angle=0,flow=0,bracePulse=0/);
assert.match(source,/if\(m\.kind==="strike"&&n>0\)bracePulse=Math\.sin\(Math\.PI\*phase\)\*Math\.sin\(Math\.PI\*phase\*2\)\*\.035/);
assert.match(source,/brace:\(angle\*\.48\+bracePulse\+recoveryBrace\+anticipationBrace\)\*\(m\.grab\?0:1\)/);
assert.match(runner,/test-f173-boss-strike-brace-pulse\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F173: contrapulso visual acompaña los golpes existentes; sin cambios de combate.");
