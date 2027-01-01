// F166: el destello de proyectil respeta el color visual definido por el luchador.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const render = fs.readFileSync('src/game/render.ts', 'utf8');
assert.match(render, /function effectRgb\(hex: string \| undefined, fallback: string\)/,
  'Debe validar colores hexadecimales antes de usarlos en Canvas');
assert.match(render, /const rgb = effectRgb\(fx\.color, "255,150,60"\)/,
  'El destello debe leer el color del efecto y conservar un color de respaldo');
assert.match(render, /addColorStop\(0\.5, `rgba\(\$\{rgb\},\$\{flash \* 0\.72\}\)`\)/,
  'El núcleo exterior del destello debe usar el color propio del proyectil');
assert.match(render, /ctx\.strokeStyle = `rgba\(\$\{rgb\},\$\{0\.72 \* \(1 - k\)\}\)`/,
  'El anillo del proyectil debe mantener el mismo color');
console.log('OK F166: los destellos de proyectil respetan el color del efecto, con respaldo seguro.');
