import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync('src/game/sprite.ts', 'utf8');
assert.equal((source.match(/\bchosen\b/g) ?? []).length, 0,
  'No debe quedar ninguna referencia a chosen sin declarar.');
assert.match(source, /!f\.blocking && fi >= 0/,
  'La reacción de impacto debe consultar el índice de frame ya seleccionado.');
assert.match(source, /!f\.grounded && fi < 0/,
  'La rama aérea debe usar el mismo índice de frame validado.');
assert.match(source, /moving && \(fi < 0 \|\| sheet\.bob\)/,
  'La condición de bob debe usar el índice de frame validado.');
console.log('OK: sprite.ts ya no referencia chosen; las tres condiciones usan fi.');
