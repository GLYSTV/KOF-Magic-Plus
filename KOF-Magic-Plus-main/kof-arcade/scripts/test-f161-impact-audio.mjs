// F161: asegura que el sonido de impacto siga al contacto y al tipo de ataque.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const engine = fs.readFileSync('src/game/engine.ts', 'utf8');
const sound = fs.readFileSync('src/game/sound.ts', 'utf8');
const cues = fs.readFileSync('src/game/combatCues.ts', 'utf8');

assert.match(engine, /else if\(move\.id!==BROM_MOVES\.eclipse&&!armored\)this\.onSound\?\.\(move\.cost\s*>\s*0\s*\|\|\s*move\.button===\"super\"\s*\?\s*\"super\"\s*:\s*\"hit\",\s*att\.char\.id,\s*strength,\s*move\.button===\"kick\"\?\"kick\":\"punch\"\)/,
  'El impacto normal debe emitirse desde el contacto confirmado y conservar si fue puño o patada');
assert.match(sound, /if\s*\(kind\s*===\s*\"hit\"\)\s*\{[\s\S]*?const\s+cue\s*=\s*attack\s*===\s*\"kick\"\s*\?\s*\"impactKick\"\s*:\s*\"impactPunch\";[\s\S]*?this\.cue\(cue,\s*characterId,\s*attack\s*===\s*\"kick\"\s*\?\s*1\s*:\s*0,\s*heavy\s*\?\s*1\s*:\s*\.72\)/,
  'El motor de audio debe seleccionar Foley de puño/patada y graduar el golpe');
assert.match(cues, /impactPunch:\{length:\.13/);
assert.match(cues, /impactKick:\{length:\.20/);
assert.match(sound, /if\(kind===\"bromBlast\"\|\|kind===\"eclipseBlast\"\)\{this\.detonation/,
  'Las detonaciones especiales deben conservar su tratamiento dedicado');
assert.match(sound, /if\(kind===\"aldricSlam\"\)\{this\.detonation\(false\)/,
  'El remate del dragón debe conservar el sonido grave dedicado');

console.log('OK F161: impactos sincronizados con contacto, puño/patada diferenciados y efectos especiales preservados.');
