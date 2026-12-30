import type { Fighter3DState } from '../game/render3d';

export interface Fight3DLayerProps {
  p1: Fighter3DState;
  p2: Fighter3DState;
  ultimateElapsedSec: number;
  triggerImpact?: boolean;
}

/** La capa 3D se retiró: el juego usa 2.5D y el selector tapaba la barra de vida. */
export function Fight3DLayer(_props: Fight3DLayerProps) {
  return null;
}
