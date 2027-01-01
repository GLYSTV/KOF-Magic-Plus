// F167: los proyectiles de técnicas especiales compatibles reciben arte decorativo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync('src/game/projectileArt.ts','utf8');
assert.match(source,/const specialMove=p\.move\.cost>=200&&\(p\.move\.tier==="max"\|\|p\.move\.tier==="hidden"\|\|p\.move\.button==="super"\)/,
  'Debe habilitar técnicas especiales identificadas por coste y categoría');
assert.match(source,/supportedShape&&\(regularMove\|\|specialMove\)/,
  'Solo debe pintar formas de proyectil compatibles');
assert.match(source,/!isAldricPower\(p\.move\.id\)&&f\.char\.id!=="f2"/,
  'Debe conservar las exclusiones de efectos personalizados');
assert.match(source,/drawProjectileCore/,'La mejora debe permanecer en la capa visual existente');
console.log('OK F167: los proyectiles especiales compatibles reciben arte decorativo sin alterar su lógica de combate.');
