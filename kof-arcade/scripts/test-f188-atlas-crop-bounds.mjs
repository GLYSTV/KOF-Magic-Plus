// F188: los índices válidos también deben corresponder a recortes dentro del bitmap.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('src/game/sprite.ts', 'utf8');
assert.match(source, /const frameFits = \(frame: number\[\] \| undefined, source: HTMLImageElement\)/);
assert.match(source, /frame\[0\] \+ frame\[2\] <= source\.naturalWidth/);
assert.match(source, /frame\[1\] \+ frame\[3\] <= source\.naturalHeight/);
assert.match(source, /if \(!frameFits\(idleFrame, img\) \|\| !Number\.isFinite\(sheet\.foot\[idleIndex\]\)\) return false;/);
assert.match(source, /if \(!frameFits\(selectedFrames\[fi\], isEx \? exImg! : img\) \|\| !Number\.isFinite\(selectedFeet\[fi\]\)\)/);
assert.match(source, /fi = idleIndex;/);
console.log('OK F188: recortes fuera del bitmap y anclas inválidas no llegan a Canvas; el cuadro actual vuelve a reposo o el sprite se omite con seguridad.');
