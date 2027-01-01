// F160: protege la presentación de audio del inicio de combate y evita narrar el conteo.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const fight = fs.readFileSync('src/components/FightScreen.tsx', 'utf8');
const roundAudio = fs.readFileSync('src/game/roundAudio.ts', 'utf8');

// Los rótulos ROUND n se reconocen, pero no disparan voz; el jefe conserva su anuncio.
assert.match(fight, /const round = \/\^ROUND/,
  'FightScreen debe identificar los rótulos ROUND n');
assert.match(fight, /if\s*\(round\s*\|\|\s*boss\)\s*\{\s*if\s*\(boss\)\s*sound\.narrate\("finalfight"\)/,
  'Los rótulos ROUND n deben quedar mudos; el jefe solo anuncia finalfight');
assert.match(fight, /else if\s*\(announced\s*===\s*"¡PELEA!"\)\s*sound\.narrate\("fight"\)/,
  'El anuncio audible normal debe coincidir con el comienzo real de la pelea');
assert.doesNotMatch(fight, /sound\.narrate\(\s*["'](?:uno|dos|tres|round[1-7])["']\s*\)/,
  'No se deben reproducir números ni clips ROUND durante el inicio');
assert.match(roundAudio, /phase\s*===\s*"intro"\s*&&\s*!speech\.win/,
  'El diálogo de introducción debe limitarse a la fase intro');

console.log('OK F160: el conteo ROUND no se narra; JEFE FINAL y ¡PELEA! conservan sus anuncios correctos.');
