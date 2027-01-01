// F162: protege el límite solicitado de 20 impactos reales del Dragón de Aldric.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const config = fs.readFileSync('src/game/aldric/config.ts', 'utf8');
const sequence = fs.readFileSync('src/game/aldric/sequence.ts', 'utf8');
const characters = fs.readFileSync('src/game/characters.ts', 'utf8');

const rise = Number(config.match(/const\s+RISE_HITS\s*=\s*(\d+)/)?.[1]);
const fall = Number(config.match(/const\s+FALL_HITS\s*=\s*(\d+)/)?.[1]);
assert.ok(Number.isFinite(rise) && Number.isFinite(fall), 'Deben declararse los contactos de ascenso y descenso');
assert.equal(rise + fall, 20, 'El Dragón debe sumar exactamente 20 impactos reales');
assert.match(config, /total\s*:\s*RISE_HITS\s*\+\s*FALL_HITS/, 'El total debe derivarse de ambas fases');
assert.match(sequence, /Array\.from\(\{length:DRAGON_COUNTS\.rise\}/, 'Los impactos de ascenso deben usar el conteo protegido');
assert.match(sequence, /Array\.from\(\{length:DRAGON_COUNTS\.fall\}/, 'Los impactos de descenso deben usar el conteo protegido');
assert.match(sequence, /kind==="dragon"\?DRAGON_HITS:SWORD_HITS/, 'El conteo del dragón no debe alterar la técnica de espadas');
assert.match(characters, /\$\{DRAGON_COUNTS\.total\} impactos/, 'La instrucción del luchador debe mostrar el total real');

console.log(`OK F162: Dragón limitado a ${rise + fall} impactos (${rise} al subir + ${fall} al caer); espada sin cambios.`);
