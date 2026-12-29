import { useRef, useState } from 'react';

export interface Ultimate3DController {
  ultimateElapsedSec: number;
  triggerImpact: boolean;
  startUltimate: () => void;
  stopUltimate: () => void;
  stepUltimate: (dtSec: number) => void;
}

/**
 * Hook ligero para sincronizar el temporizador de la definitiva (0..10s)
 * y el pulso de impacto desde FightScreen.tsx o el bucle del motor.
 */
export function useUltimate3D(): Ultimate3DController {
  const [ultimateElapsedSec, setUltimateElapsedSec] = useState(0);
  const [triggerImpact, setTriggerImpact] = useState(false);
  const runningRef = useRef(false);
  const elapsedRef = useRef(0);
  const impactedRef = useRef(false);

  const startUltimate = () => {
    runningRef.current = true;
    elapsedRef.current = 0.01;
    impactedRef.current = false;
    setTriggerImpact(false);
    setUltimateElapsedSec(0.01);
  };

  const stopUltimate = () => {
    runningRef.current = false;
    elapsedRef.current = 0;
    impactedRef.current = false;
    setTriggerImpact(false);
    setUltimateElapsedSec(0);
  };

  const stepUltimate = (dtSec: number) => {
    if (!runningRef.current) return;
    elapsedRef.current += dtSec;

    if (elapsedRef.current >= 7.0 && !impactedRef.current) {
      impactedRef.current = true;
      setTriggerImpact(true);
    } else if (impactedRef.current) {
      setTriggerImpact(false);
    }

    if (elapsedRef.current > 10.0) {
      stopUltimate();
      return;
    }

    setUltimateElapsedSec(elapsedRef.current);
  };

  return { ultimateElapsedSec, triggerImpact, startUltimate, stopUltimate, stepUltimate };
}
