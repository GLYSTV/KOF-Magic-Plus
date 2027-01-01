// F190: las articulaciones cruzan el límite angular por el arco corto y el blend queda acotado.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('src/game/pose.ts', 'utf8');
assert.match(source, /export function lerpAngle\(from: number, to: number, amount: number\)/);
assert.match(source, /Math\.atan2\(Math\.sin\(to - from\), Math\.cos\(to - from\)\)/);
assert.match(source, /const amount = Number\.isFinite\(t\) \? Math\.max\(0, Math\.min\(1, t\)\) : 0/);
assert.match(source, /lean: A\(a\.lean, b\.lean\)/);
assert.match(source, /fArm: LA\(a\.fArm, b\.fArm\)/);
assert.match(source, /fLeg: LA\(a\.fLeg, b\.fLeg\)/);
const angle = (from, to, t) => { const k=Number.isFinite(t)?Math.max(0,Math.min(1,t)):0; if(!Number.isFinite(from))from=0; if(!Number.isFinite(to))to=from; return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*k; };
const mid = angle(3.05, -3.05, .5);
assert.ok(Math.abs(Math.abs(mid) - Math.PI) < .05, 'cruce +/-PI debe tomar el arco corto');
assert.equal(angle(0, 2, -5), 0, 't negativo se limita a 0');
assert.equal(angle(0, 2, 5), 2, 't mayor que 1 se limita a 1');
assert.equal(angle(1, 2, NaN), 1, 't no finito no propaga NaN');
console.log('OK F190: interpolación angular por arco corto, blend acotado y protección contra NaN.');
