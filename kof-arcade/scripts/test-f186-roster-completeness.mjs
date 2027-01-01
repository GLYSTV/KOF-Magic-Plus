// F186: cobertura verificable de arte/animación para todo el roster seleccionable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');
const characters = read('src/game/characters.ts');
const sheets = read('src/game/sheets.ts');
const sprite = read('src/game/sprite.ts');
const brom = read('src/game/brom/sprites.ts');

const rosterBlock = characters.match(/const ROSTER = `([\s\S]*?)`;/)?.[1];
assert.ok(rosterBlock, 'No se encontró la tabla ROSTER');
const rosterRows = rosterBlock.split('\n').filter(Boolean);
assert.equal(rosterRows.length, 31, `Roster base inesperado: ${rosterRows.length}`);
const retiredBlock = characters.match(/const RETIRED = new Set\(\[([^\]]*)\]\)/)?.[1] ?? '';
const retired = new Set([...retiredBlock.matchAll(/"(f\d+)"/g)].map(x => x[1]));
const active = rosterRows.map((_, i) => `f${i + 1}`).filter(id => !retired.has(id));
assert.equal(active.length, 26, `Se esperaban 26 luchadores seleccionables; hay ${active.length}`);

const imports = new Map([...sheets.matchAll(/^import\s+(\w+)\s+from\s+["'](\.[^"']+)["'];/gm)].map(m => [m[1], m[2]]));
const entries = [...sheets.matchAll(/^  (f\d+): \{ url: (\w+), frames: /gm)];
const sheetIds = new Set(entries.map(m => m[1]));
assert.equal(sheetIds.size, entries.length, 'Hay IDs de atlas duplicados');

function extractArray(source, key) {
  const at = source.indexOf(`${key}:`);
  if (at < 0) return null;
  const start = source.indexOf('[', at);
  if (start < 0) return null;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    if (source[i] === '[') depth++;
    else if (source[i] === ']' && --depth === 0) return source.slice(start, i + 1);
  }
  return null;
}
function tupleCount(value) { return [...value.matchAll(/\[\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\]/g)].length; }
function scalarCount(value) { return [...value.matchAll(/-?\d+(?:\.\d+)?/g)].length; }

for (let i = 0; i < entries.length; i++) {
  const id = entries[i][1];
  const start = entries[i].index;
  const end = i + 1 < entries.length ? entries[i + 1].index : sheets.indexOf('\n};', start);
  const block = sheets.slice(start, end);
  const file = imports.get(entries[i][2]);
  assert.ok(file, `${id}: falta import de imagen`);
  assert.ok(fs.existsSync(path.resolve('src/game', file)), `${id}: no existe ${file}`);
  const frames = extractArray(block, 'frames');
  const foot = extractArray(block, 'foot');
  const multAt = block.indexOf('mult:');
  assert.ok(frames && foot && multAt >= 0, `${id}: metadata incompleta`);
  const frameCount = tupleCount(frames);
  const footCount = scalarCount(foot);
  const multText = block.slice(multAt, block.indexOf(', idle:', multAt) > -1 ? block.indexOf(', idle:', multAt) : block.length);
  const fill = multText.match(/Array\((\d+)\)\.fill\(/);
  const multCount = fill ? Number(fill[1]) : scalarCount(extractArray(block, 'mult') ?? '');
  assert.ok(frameCount >= 38, `${id}: atlas con menos de 38 cuadros (${frameCount})`);
  assert.equal(footCount, frameCount, `${id}: ${footCount} anclas para ${frameCount} cuadros`);
  assert.equal(multCount, frameCount, `${id}: ${multCount} escalas para ${frameCount} cuadros`);
}

for (const id of active) {
  assert.ok(sheetIds.has(id) || id === 'f2', `${id}: no tiene atlas ni renderizador especial`);
}
assert.match(sprite, /if \(f\.char\.id === BROM_ID\)\s*\{\s*drawBromSprite/);
assert.match(brom, /FRAME_NAMES = \[/);
assert.match(brom, /reserveUrl/);
assert.equal(sheetIds.has('f2'), false, 'Brom no debe duplicarse en el atlas general');
const bosses = ['abaddon', 'abaddon_ascendido', 'senor_abismo'];
for (const id of bosses) assert.match(characters, new RegExp('id: \"' + id + '\"'), `Falta definición del jefe ${id}`);

console.log(`OK F186: ${active.length} luchadores seleccionables cubiertos; ${sheetIds.size} atlas generales validados y Brom con renderizador/atlas propio; ${retired.size} fichas retiradas excluidas y ${bosses.length} jefes confirmados.`);
