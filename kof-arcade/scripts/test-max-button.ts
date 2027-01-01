import assert from "node:assert/strict";
import { InputManager } from "../src/game/input";
import { FightEngine } from "../src/game/engine";
import { CHARACTERS } from "../src/game/characters";
import { STAGES, DIFFICULTIES } from "../src/game/types";

// El botón MAX pulsa B + C a la vez: debe funcionar con todo el elenco.
const fails: string[] = [];
for (const c of CHARACTERS) {
  const input = new InputManager();
  const e = new FightEngine({ teams: [[c], [CHARACTERS[0]]], stage: STAGES[0], difficulty: DIFFICULTIES[0], player2: "dummy", training: true }, input);
  e.phase = "fight"; e.phaseTime = 0; e.fighters.forEach((f) => (f.presenting = false));
  const a = e.fighters[0];
  const step = (n: number) => { for (let i = 0; i < n; i++) e.step(1 / 60); };
  step(2);
  input.setTouch("b", true); input.setTouch("c", true); step(3);
  input.setTouch("b", false); input.setTouch("c", false);
  const max = a.maxMode;
  step(45);
  // F (dragón en Aldric), atrás + F (Brom) o abajo + F (resto).
  const dir = c.id === "f1" ? null : c.id === "f2" ? "left" : "down";
  if (dir) input.setTouch(dir, true);
  step(2);
  input.setTouch("sup", true); step(2);
  const name = a.move?.name ?? "-";
  console.log(`${max && a.move?.tier === "max" ? "OK" : "FALLA"} ${c.id} ${c.name}: ${name}`);
  if (!max || a.move?.tier !== "max") fails.push(c.id);
}
assert.deepEqual(fails, []);
