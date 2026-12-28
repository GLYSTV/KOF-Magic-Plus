import type { CharacterDef } from "./characters";

/** Talla visual permanente: depende solo de la ficha del personaje, nunca
 * de POW, MAX, transformación, daño, vida ni animación. Conservamos la
 * escala original del atlas dedicado de Brom; el resto respeta su complexión. */
export function statureFactor(c: Pick<CharacterDef,"id"|"build">): number {
  return c.id==="f2"?1:Math.max(.88,Math.min(1.13,.60+.40*c.build));
}
