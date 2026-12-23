import type { CharacterDef } from "./characters";

/**
 * Defensas especiales de cada luchador (3 por personaje, 4 para Torbellino).
 * El nombre viene del manual; el tipo se deduce del nombre para que cada defensa haga algo distinto:
 *  shield  – barrera frontal: reduce mucho el daño y casi no hay retroceso, absorbe proyectiles.
 *  buff    – aura temporal: menos daño recibido, sin retroceso y espinas.
 *  dodge   – esquiva con invulnerabilidad.
 *  counter – parada: anula el golpe y contraataca.
 *  repel   – ráfaga que aleja y aturde al rival cercano.
 */
export type DefType = "shield" | "buff" | "dodge" | "counter" | "repel";

export interface DefSpec {
  name: string;
  type: DefType;
  duration: number;
  cooldown: number;
  color: string;
  blurb: string;
  reduction?: number;
  thorns?: number;
  counterDmg?: number;
  invuln?: number;
  range?: number;
  force?: number;
  dmg?: number;
  stun?: number;
}

export const MAX_DEFENSES = 4;

const RULES: [RegExp, DefType][] = [
  [/paso|esquiv|salto|vuelo|vuela|viento|niebla|fantasma|desliz|giro|ráfaga de|relampagueante|desaparec|velo|teletrans|evasi|sombra/i, "dodge"],
  [/parada|contra|reflej|espejo|riposta|represalia|devuelv|deflect|desvío|desvia/i, "counter"],
  [/explosi|onda|pulso|repel|nova|estallido|empuj|grito|rugido|ráfaga|tormenta/i, "repel"],
  [/piel|armadura|coraza|manto|aura|ancla|furia|bendici|despertar|fortaleza|rejuven|sangre|alma|regenera|corteza|hiedra|brote/i, "buff"],
  [/escudo|barrera|muro|bloqueo|guardia|domo|cúpula|campo|defensa|protec/i, "shield"],
];

const ORDER: DefType[] = ["shield", "dodge", "buff", "counter", "repel"];

function specFor(name: string, type: DefType, color: string): DefSpec {
  switch (type) {
    case "shield":
      return { name, type, duration: 0.9, cooldown: 3.5, color, reduction: 0.75, blurb: "Barrera: casi no recibes daño ni retroceso y absorbes proyectiles." };
    case "buff":
      return { name, type, duration: 5, cooldown: 12, color, reduction: 0.4, thorns: 2, blurb: "Aura: 5 s con 40 % menos de daño, sin retroceso y devuelves daño." };
    case "dodge":
      return { name, type, duration: 0.32, cooldown: 2.2, color, invuln: 0.34, blurb: "Esquiva: desplazamiento invulnerable." };
    case "counter":
      return { name, type, duration: 0.5, cooldown: 5, color, counterDmg: 11, blurb: "Parada: anula el golpe y contraatacas." };
    case "repel":
      return { name, type, duration: 0.3, cooldown: 5, color, range: 135, force: 430, dmg: 3, stun: 0.35, blurb: "Ráfaga: empuja y aturde al rival cercano." };
  }
}

const cache = new Map<string, DefSpec[]>();

export function defensesOf(c: CharacterDef): DefSpec[] {
  const hit = cache.get(c.id);
  if (hit) return hit;
  const names = (c.defenses ?? []).slice(0, MAX_DEFENSES);
  const used = new Set<DefType>();
  const out: DefSpec[] = [];
  for (const name of names) {
    let type = RULES.find(([re]) => re.test(name))?.[1];
    if (!type || used.has(type)) type = ORDER.find((t) => !used.has(t)) ?? "shield";
    used.add(type);
    out.push(specFor(name, type, c.palette.glow));
  }
  cache.set(c.id, out);
  return out;
}
