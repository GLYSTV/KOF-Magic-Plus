export type UltimatePhaseName = 'idle' | 'windup' | 'ascent' | 'lock' | 'impact';

export interface UltimatePhaseState {
  phase: UltimatePhaseName;
  progress: number;
  beamActive: boolean;
  hitStop: boolean;
}

/**
 * Mapea el tiempo transcurrido (en segundos, 0..10s) del ataque definitivo
 * de Rey Aldric a las 4 fases cinemáticas para el renderizador 3D.
 */
export function getAldricUltimate3DState(elapsedSec: number): UltimatePhaseState {
  if (elapsedSec <= 0) {
    return { phase: 'idle', progress: 0, beamActive: false, hitStop: false };
  }
  if (elapsedSec < 2.0) {
    return { phase: 'windup', progress: elapsedSec / 2.0, beamActive: false, hitStop: false };
  }
  if (elapsedSec < 5.0) {
    return { phase: 'ascent', progress: (elapsedSec - 2.0) / 3.0, beamActive: false, hitStop: false };
  }
  if (elapsedSec < 7.0) {
    return { phase: 'lock', progress: (elapsedSec - 5.0) / 2.0, beamActive: false, hitStop: true };
  }
  if (elapsedSec <= 10.0) {
    return { phase: 'impact', progress: (elapsedSec - 7.0) / 3.0, beamActive: true, hitStop: false };
  }
  return { phase: 'idle', progress: 1, beamActive: false, hitStop: false };
}
