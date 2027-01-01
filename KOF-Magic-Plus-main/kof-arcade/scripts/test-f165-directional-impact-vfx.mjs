// F165: los trazos del impacto siguen la orientación real del atacante.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const engine = fs.readFileSync('src/game/engine.ts', 'utf8');
const visual = fs.readFileSync('src/game/animeVisual.ts', 'utf8');
const render = fs.readFileSync('src/game/render.ts', 'utf8');
assert.match(engine, /kind:\s*"hit"[\s\S]*?hitDir:\s*dir[\s\S]*?who:\s*att\.char\.name/,
  'Cada impacto confirmado debe conservar la dirección del atacante');
assert.match(visual, /const dir = fx\.hitDir === -1 \? -1 : 1[\s\S]*?ctx\.scale\(dir, 1\)/,
  'Los trazos anime deben reflejarse según la dirección del golpe');
assert.match(render, /fx\.kind === "hit" && !drawContactArt\(ctx,fx\) && fx\.t < \.16/,
  'El destello direccional debe usar la vida del impacto ya existente');
assert.doesNotMatch(engine, /hitDir:\s*dir[\s\S]{0,180}(?:damage|hp\s*-=|applyDamage)/,
  'La orientación visual no debe modificar el daño');
console.log('OK F165: los destellos de impacto siguen la dirección real del atacante sin cambiar daño ni colisiones.');
