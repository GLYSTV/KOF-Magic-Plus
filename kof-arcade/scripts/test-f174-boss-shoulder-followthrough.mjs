// F174: ajuste sutil de hombro y codo en la pose renderizada del brazo libre.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/const shoulderSet=Math\.abs\(a\.brace\)\*\.06/);
assert.match(source,/const elbowTrack=a\.brace\*\.08/);
assert.match(source,/bArm:\[pose\.bArm\[0\]-a\.brace\*\.5-counter-shoulderSet,pose\.bArm\[1\]\+a\.brace\+fold\+elbowTrack\]/);
assert.match(runner,/test-f174-boss-shoulder-followthrough\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F174: hombro y codo siguen el brace visual; sin cambios de combate.");
