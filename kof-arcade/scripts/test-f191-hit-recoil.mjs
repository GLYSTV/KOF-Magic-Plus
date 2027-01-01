// F191: la pose de daño incorpora un retroceso visual amortiguado y acotado.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('src/game/pose.ts', 'utf8');
assert.match(source, /if \(f\.stun > 0\) \{/);
assert.match(source, /const recovery = Math\.max\(0, Math\.min\(1, f\.stun \/ 0\.42\)\)/);
assert.match(source, /Math\.sin\(f\.animTime \* 24\) \* recovery/);
assert.match(source, /lean: HURT\.lean - recoil \* 0\.075/);
assert.match(source, /fArm: \[HURT\.fArm\[0\] - recoil \* 0\.09/);
assert.match(source, /if \(!f\.grounded\) return JUMP/);
const amp = stun => Math.max(0, Math.min(1, stun / 0.42));
assert.equal(amp(0), 0);
assert.equal(amp(0.21), 0.5);
assert.equal(amp(1), 1);
console.log('OK F191: retroceso corporal amortiguado durante stun; amplitud acotada y pose aérea intacta.');
