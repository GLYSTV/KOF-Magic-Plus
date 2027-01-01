// Regresión F153: límite del dragón, sincronía de contacto y locución de inicio.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const read = (file) => readFileSync(resolve(process.cwd(), file), 'utf8');

const config = read('src/game/aldric/config.ts');
const sequence = read('src/game/aldric/sequence.ts');
const fight = read('src/components/FightScreen.tsx');
const engine = read('src/game/engine.ts');
const sound = read('src/game/sound.ts');

assert.match(config, /RISE_HITS\s*=\s*12/);
assert.match(config, /FALL_HITS\s*=\s*8/);
assert.match(config, /total:\s*RISE_HITS\s*\+\s*FALL_HITS/);
assert.match(sequence, /DRAGON_COUNTS\.total\s*-\s*1/);
assert.match(engine, /aldricTick.*index%5===4\?1:0/);
assert.match(engine, /aldricSlam.*aldricSwords/);
assert.match(fight, /sound\.play\(kind,\s*characterId,\s*strength,\s*attack\)/);
assert.match(sound, /const cue = attack === "kick" \? "impactKick" : "impactPunch"/);
assert.match(sound, /if \(kind === "hit"\)[\s\S]*?this\.cue\(cue, characterId/);
assert.match(fight, /if \(boss\) sound\.narrate\("finalfight"\)/);
assert.doesNotMatch(fight, /sound\.narrate\("round[1-7]"\)/);

console.log('OK F153: dragón con 20 impactos (12+8), eventos de audio conectados al contacto y sin conteo hablado de rondas al iniciar.');
