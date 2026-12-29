import { useState } from 'react';
import { Fight3DOverlayV5 } from './Fight3DOverlayV5';
import { Quality3DToggle } from './Quality3DToggle';
import { getSaved3DMode, type Render3DMode } from '../game/quality3d';
import type { Fighter3DState } from '../game/render3d';

export interface Fight3DLayerProps {
  p1: Fighter3DState;
  p2: Fighter3DState;
  ultimateElapsedSec: number;
  triggerImpact?: boolean;
}

/**
 * Fight3DLayer v6: conecta el selector 2D / 3D Ligero / 3D Alto
 * directamente con Fight3DOverlayV5 (iluminación, escenario, VFX y rayos).
 */
export function Fight3DLayer({
  p1,
  p2,
  ultimateElapsedSec,
  triggerImpact = false,
}: Fight3DLayerProps) {
  const [mode, setMode] = useState<Render3DMode>(() => getSaved3DMode());

  return (
    <>
      <div style={{ position: 'absolute', top: 10, right: 12, zIndex: 45 }}>
        <Quality3DToggle mode={mode} onChange={setMode} />
      </div>

      <Fight3DOverlayV5
        mode={mode}
        p1={p1}
        p2={p2}
        ultimateElapsedSec={ultimateElapsedSec}
        triggerImpact={triggerImpact}
      />
    </>
  );
}
