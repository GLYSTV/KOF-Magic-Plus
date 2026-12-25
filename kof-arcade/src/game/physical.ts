/** Súper poderes físicos: uno de puños y otro de patadas por luchador. */
import type { CharacterDef, Dir, MoveDef } from "./characters";

const NAMES: Record<string, [string, string]> = {
  f1: ["Puño del Trueno Real", "Patada Tempestad"],
  f2: ["Puños de Forja", "Coz de Hierro"],
  f3: ["Ráfaga de Jade", "Patada Liana"],
  f4: ["Puño del Vacío", "Patada Penumbra"],
  f5: ["Puños de Magma", "Tacón Ígneo"],
  f6: ["Ráfaga Zafiro", "Patada Relámpago Azul"],
  f8: ["Martillazo Gamma", "Patada Sísmica"],
  f9: ["Puño Escarlata", "Patada Pétalo Rojo"],
  f11: ["Golpes de Medianoche", "Guadaña Nocturna"],
  f12: ["Puño Bushido", "Patada del Halcón"],
  f13: ["Puño de Escarcha", "Patada Ventisca"],
  f14: ["Puños Fénix", "Patada Meteoro"],
  f15: ["Puño Cazador", "Patada Flecha"],
  f16: ["Puño Seráfico", "Patada Alada"],
  f17: ["Puños Cibernéticos", "Patada Láser"],
  f18: ["Puño Solemne", "Patada Cruzada de Luz"],
  f19: ["Palma Estelar", "Patada Constelación"],
  f20: ["Puños Voltaicos", "Patada del Rayo"],
  f21: ["Puño Fantasma", "Patada Espectro"],
  f22: ["Puños Shinobi", "Patada Sakura"],
  f23: ["Puño del Héroe", "Patada Valiente"],
  f24: ["Puños Ciclón", "Patada Tornado"],
  f25: ["Puño Supernova", "Patada Cometa"],
  f26: ["Palma Divina", "Patada Aurora"],
  f30: ["Puño Solar", "Patada Imperial"],
  f31: ["Puño del Alba", "Patada Amanecer"],
  abaddon: ["Puños del Abismo", "Patada Infernal"],
};

const QCB = ["D", "DB", "B"] as Dir[];
const DP = ["F", "D", "DF"] as Dir[];

export function addPhysical(c: CharacterDef, index: number): CharacterDef {
  const [punch, kick] = NAMES[c.id] ?? ["Puños de Furia", "Patada Huracán"];
  const base: MoveDef = {
    id: "", name: "", kind: "strike", button: "punch", stance: "stand", motion: null,
    cost: 0, startup: 0.14, active: 0.2, recovery: 0.42, damage: 12, hitstun: 0.3,
    blockstun: 0.18, knockback: 130, energy: 9, box: { xo: 6, yt: 120, w: 90, h: 80 },
    pose: { windup: { fArm: [-0.4, 2.4] }, hit: { fArm: [1.7, 1.8], lean: 0.25 } },
  };
  const punches: Partial<MoveDef>[] = [
    {
      hits: 5, active: 0.5, lunge: 130, hitstun: 0.22, knockback: 60,
      pose: { windup: { lean: -0.12, fArm: [-0.45, 2.55], bArm: [0.45, 2.2] },
        hit: { lean: 0.28, fArm: [1.7, 1.55], bArm: [1.55, 1.75] } },
    },
    {
      launch: -430, rise: -360, knockdown: true, box: { xo: 4, yt: 155, w: 76, h: 155 },
      pose: { windup: { dip: 12, lean: -0.22, fArm: [0.1, 2.5] },
        hit: { dip: -3, lean: 0.32, fArm: [2.65, 2.8], bArm: [2.1, 2.5], fLeg: [0.7, 1.2] } },
    },
    {
      startup: 0.2, lunge: 520, active: 0.26, knockdown: true, knockback: 260,
      pose: { windup: { lean: -0.32, fArm: [-0.55, 2.7], bArm: [0.25, 2.3] },
        hit: { lean: 0.5, fArm: [1.9, 1.45], bArm: [1.5, 1.65], fLeg: [0.2, 0.0] } },
    },
  ];
  const kicks: Partial<MoveDef>[] = [
    {
      rise: -420, lunge: 420, active: 0.3, knockdown: true,
      pose: { windup: { lean: -0.18, fLeg: [0.95, 0.45], bLeg: [-0.35, 0.0] },
        hit: { lean: 0.28, fLeg: [1.55, 1.7], bLeg: [-0.2, 0.25], fArm: [1.8, 2.5] } },
    },
    {
      hits: 3, active: 0.42, lunge: 160, hitstun: 0.22, knockback: 70,
      pose: { windup: { lean: -0.2, fLeg: [0.9, 0.35], bLeg: [-0.4, -0.05] },
        hit: { lean: 0.32, fLeg: [1.48, 1.62], bLeg: [-0.18, 0.22], fArm: [1.8, 2.3] } },
    },
    {
      startup: 0.12, launch: -470, rise: -400, knockdown: true, box: { xo: 4, yt: 160, w: 90, h: 160 },
      pose: { windup: { dip: 10, lean: -0.25, fLeg: [0.85, 0.4] },
        hit: { dip: -2, lean: 0.3, fLeg: [1.65, 1.75], bLeg: [0.2, 0.4], fArm: [2.1, 2.5] } },
    },
  ];
  return {
    ...c,
    specials: [
      ...c.specials.slice(0, 4),
      { ...base, ...punches[index % 3], id: `${c.id}-p`, name: punch, motion: QCB },
      {
        ...base, ...kicks[index % 3], id: `${c.id}-k`, name: kick, motion: DP, button: "kick",
        pose: { windup: { fLeg: [0.9, 0.5] }, hit: { fLeg: [1.45, 1.55], lean: 0.2 } },
      },
    ],
  };
}
