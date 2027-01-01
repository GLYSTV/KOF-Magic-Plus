import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('src/game/sprite.ts', 'utf8');
assert.match(source, /const selectedFrames = isEx \? sheet\.ex!\.frames : sheet\.frames;/);
assert.match(source, /const selectedFeet = isEx \? sheet\.ex!\.foot : sheet\.foot;/);
assert.match(source, /if \(!frameFits\(selectedFrames\[fi\], isEx \? exImg! : img\) \|\| !Number\.isFinite\(selectedFeet\[fi\]\)\)\s*\{[\s\S]*?isEx = false;[\s\S]*?fi = idleIndex;/);
assert.match(source, /const \[rawX, rawY, bw, rawH\] = isEx \? sheet\.ex!\.frames\[fi\] : sheet\.frames\[fi\];/);
console.log('OK F187: índices inválidos y recortes no utilizables no se pasan a Canvas.');
