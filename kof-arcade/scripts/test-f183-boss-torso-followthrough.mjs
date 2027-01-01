import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/const torsoFollow=a\.wrist\*\.012\+a\.brace\*\.008/);
assert.match(source,/lean:pose\.lean\+torsoFollow/);
assert.match(runner,/test-f183-boss-torso-followthrough\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F183: torso acompaña de forma sutil el golpe usando la pose de render; sin cambios de combate.");
