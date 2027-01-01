// F164: puños y patadas deben sonar al contacto confirmado, no al inicio del ataque.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const audio = fs.readFileSync('src/game/combatAudio.ts', 'utf8');
const engine = fs.readFileSync('src/game/engine.ts', 'utf8');
const sound = fs.readFileSync('src/game/sound.ts', 'utf8');

assert.match(audio, /Puños y patadas suenan al contacto confirmado/);
assert.match(audio, /f\.move\.cost>0[\s\S]*?sound\.cue\("power"/);
assert.doesNotMatch(audio, /sound\.cue\(f\.move\.button==="super"\|\|f\.move\.kind!=="strike"\?"power":f\.move\.button==="kick"\?"kick":"punch"/);
assert.match(engine, /else if\(move\.id!==BROM_MOVES\.eclipse&&!armored\)this\.onSound\?\.\(move\.cost > 0 \|\| move\.button==="super" \? "super" : "hit", att\.char\.id, strength, move\.button==="kick"\?"kick":"punch"\)/);
assert.match(sound, /const cue = attack === "kick" \? "impactKick" : "impactPunch"/);
assert.match(sound, /this\.cue\(cue, characterId, attack === "kick" \? 1 : 0, heavy \? 1 : \.72\)/);

console.log('OK F164: el Foley de puño/patada se dispara en el contacto confirmado; el aviso de poder queda separado y no duplica impactos.');
