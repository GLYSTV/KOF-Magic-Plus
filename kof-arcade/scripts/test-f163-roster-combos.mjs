// F163: cobertura de rutas de combo y remates para todo el roster activo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('src/game/characters.ts', 'utf8');
const retiredMatch = source.match(/const RETIRED\s*=\s*new Set\(\[([^\]]+)\]\)/);
assert.ok(retiredMatch, 'Debe existir la lista explícita de luchadores retirados');
const retired = new Set([...retiredMatch[1].matchAll(/"(f\d+)"/g)].map(m => m[1]));
const routeBlock = source.match(/const SIGNATURE_ROUTES:[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
assert.ok(routeBlock, 'Debe existir el registro de combos propios');
const routeIds = new Set([...routeBlock[1].matchAll(/\b(f\d+|abaddon(?:_ascendido)?|senor_abismo)\s*:/g)].map(m => m[1]));
const activeFighters = Array.from({length:31}, (_, i) => `f${i+1}`).filter(id => !retired.has(id));
const missing = activeFighters.filter(id => !routeIds.has(id));
assert.deepEqual(missing, [], `Faltan rutas de combo para luchadores activos: ${missing.join(', ')}`);
for (const boss of ['abaddon', 'abaddon_ascendido', 'senor_abismo']) assert.ok(routeIds.has(boss), `Falta combo propio del jefe ${boss}`);
assert.match(source, /const KEY_MOVE:/, 'Debe existir el mapeo de teclas a golpes base');
assert.match(source, /c\.signature\s*=\s*\{/, 'Las rutas deben materializarse como combos de personaje');
assert.match(source, /finisher:\s*m\s*\?/, 'El combo debe conservar un remate especial');
console.log(`OK F163: ${activeFighters.length} luchadores activos y 3 jefes con rutas de combo registradas.`);
