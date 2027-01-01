// F170: la pose del brazo posterior acompaña el seguimiento visual de los jefes.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/const counter=a\.wrist\*\.12/,"El antebrazo debe contrarrotar suavemente con la muñeca");
assert.match(source,/const fold=Math\.abs\(a\.wrist\)\*\.08/,"El codo debe acompañar el seguimiento del golpe");
assert.ok(source.includes("bArm:[pose.bArm[0]-a.brace*.5-counter-shoulderSet,pose.bArm[1]+a.brace+fold+elbowTrack]"),"Solo se ajusta el brazo posterior en la copia de render");
assert.match(runner,/test-f170-boss-attack-poses\.mjs/,"El ejecutor debe incluir F170");
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F170: pose secundaria de brazo de jefes acompaña el seguimiento; sin cambios de combate.");
