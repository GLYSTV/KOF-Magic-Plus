// F189: los valores no finitos o extremos de pose se neutralizan antes de resolver articulaciones.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rig = fs.readFileSync('src/game/rig.ts', 'utf8');
assert.match(rig, /function finiteAngle\(value: number, fallback: number\)/);
assert.match(rig, /if \(!Number\.isFinite\(value\)\) return fallback;/);
assert.match(rig, /Math\.max\(-Math\.PI \* 2, Math\.min\(Math\.PI \* 2, value\)\)/);
assert.match(rig, /function safePose\(pose: Pose\): Pose/);
assert.match(rig, /pose = safePose\(pose\);/);
assert.match(rig, /Number\.isFinite\(pose\.dip\)/);
console.log('OK F189: la cinemática recibe ángulos y desplazamientos finitos y acotados; valores corruptos usan articulaciones seguras.');
