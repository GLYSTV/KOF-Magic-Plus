// F171: la capa acompaña el tipo de acción sin alterar la lógica de combate.
import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("src/game/bossCombatActing.ts","utf8");
const runner=fs.readFileSync("scripts/run-tests.mjs","utf8");
assert.match(source,/const clothScale=m\.kind==="projectile"\?\.72:m\.grab\?\.58:m\.button==="kick"\?1\.08:1/);
assert.match(source,/cape:flow\*4\.8\*style\*clothScale/);
assert.match(runner,/test-f170-boss-attack-poses\.mjs/);
assert.match(runner,/test-f171-boss-cloth-response\.mjs/);
for(const forbidden of ["damage =",".damage =","hitbox =",".speed =","moveTime ="]) assert.ok(!source.includes(forbidden),`No modificar combate: ${forbidden}`);
console.log("OK F171: respuesta de capa diferenciada por tipo de acción; sin cambios de combate.");
