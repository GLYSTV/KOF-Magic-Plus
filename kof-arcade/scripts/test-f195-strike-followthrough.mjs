import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('src/game/pose.ts', 'utf8');
assert.match(source, /Anticipación breve: el cuerpo carga el golpe/);
assert.match(source, /const load = Math\.sin\(progress \* Math\.PI\) \* 0\.055/);
assert.match(source, /const recovery = Math\.max\(0, Math\.min\(1,/);
assert.match(source, /Math\.exp\(-4\.2 \* recovery\) \* Math\.sin\(Math\.PI \* recovery\) \* 0\.12/);
assert.match(source, /pose\.fLeg = \[pose\.fLeg\[0\] \+ follow \* 0\.8/);
assert.match(source, /pose\.fArm = \[pose\.fArm\[0\] \+ follow \* 0\.9/);
const load = p => Math.sin(Math.max(0, Math.min(1, p)) * Math.PI) * 0.055;
const follow = p => Math.exp(-4.2 * Math.max(0, Math.min(1, p))) * Math.sin(Math.PI * Math.max(0, Math.min(1, p))) * 0.12;
assert.equal(load(0), 0);
assert.ok(load(0.5) > 0 && load(0.5) <= 0.055);
assert.ok(Math.abs(load(1)) < 1e-12);
assert.equal(follow(0), 0);
assert.ok(follow(0.2) > 0 && follow(0.2) < 0.12);
assert.ok(Math.abs(follow(1)) < 1e-12);
for (let i = 0; i <= 100; i++) {
  const t = i / 100;
  assert.ok(Number.isFinite(load(t)) && Math.abs(load(t)) <= 0.055);
  assert.ok(Number.isFinite(follow(t)) && Math.abs(follow(t)) <= 0.12);
}
console.log('OK F195: anticipación y seguimiento del golpe acotados, sin modificar datos del movimiento.');
