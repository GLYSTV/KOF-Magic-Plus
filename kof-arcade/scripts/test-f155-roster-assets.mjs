// F155: integridad del roster base y disponibilidad de recursos de escenarios.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const read = (file) => readFileSync(resolve(process.cwd(), file), 'utf8');
const characters = read('src/game/characters.ts');
const stage = read('src/game/stage.ts');

const rosterMatch = characters.match(/const ROSTER = `([\s\S]*?)`;/);
assert.ok(rosterMatch, 'No se encontró la tabla ROSTER');
const rows = rosterMatch[1].split('\n').map(row => row.trim()).filter(Boolean);
assert.equal(rows.length, 31, `Se esperaban 30 filas base, encontradas ${rows.length}`);
for (const [index, row] of rows.entries()) {
  const fields = row.split('|');
  assert.equal(fields.length, 10, `Fila ${index + 1} debe tener 10 campos`);
  assert.ok(fields[0].trim(), `Fila ${index + 1} sin nombre`);
  assert.ok(fields[1].trim(), `Fila ${index + 1} sin título`);
  assert.match(fields[2], /^[0-9a-f]{6}$/i, `Color inválido en fila ${index + 1}`);
  assert.ok(Number.isFinite(Number(fields[9])) && Number(fields[9]) > 0, `Escala corporal inválida en fila ${index + 1}`);
}

const retiredMatch = characters.match(/const RETIRED = new Set\(\[([^\]]+)\]\)/);
assert.ok(retiredMatch, 'No se encontró la lista de luchadores retirados');
const retired = [...retiredMatch[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);
assert.equal(retired.length, 5, 'La lista de retirados cambió; revisar selección del roster');
assert.match(characters, /export const CHARACTERS:[\s\S]*?\.filter\(\(c\) => !RETIRED\.has\(c\.id\)\)/);
assert.match(characters, /id: "abaddon"/);
assert.match(characters, /id: "abaddon_ascendido"/);
assert.match(characters, /id: "senor_abismo"/);

const imports = [...stage.matchAll(/^import\s+\w+\s+from\s+["'](\.[^"']+)["'];/gm)].map(match => match[1]);
assert.ok(imports.length >= 15, `Se esperaban al menos 15 recursos importados de escenarios; encontrados ${imports.length}`);
for (const asset of imports) {
  const file = resolve(dirname(resolve(process.cwd(), 'src/game/stage.ts')), asset);
  assert.ok(existsSync(file), `Falta recurso de escenario: ${asset}`);
}

console.log(`OK F155: 31 fichas base, ${31 - retired.length} disponibles tras retirar ${retired.length}, 3 jefes y ${imports.length} recursos de escenario presentes.`);
