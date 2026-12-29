import { useEffect, useRef } from 'react';
import { Arena3DRenderer, type Fighter3DState } from '../game/render3d';
import { StormVFX3D } from '../game/vfx3d';
import { createStormArenaProps } from '../game/stage3d';
import { getAldricUltimate3DState } from '../game/aldric/ultimate3d';

export interface Fight3DOverlayProps {
  enabled: boolean;
  p1: Fighter3DState;
  p2: Fighter3DState;
  ultimateElapsedSec: number;
  triggerImpact?: boolean;
}

/**
 * Capa 3D opcional para FightScreen.tsx.
 * Mantiene el motor 2D intacto y superpone escena PBR + VFX del ataque definitivo.
 */
export function Fight3DOverlay({
  enabled,
  p1,
  p2,
  ultimateElapsedSec,
  triggerImpact = false,
}: Fight3DOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<Arena3DRenderer | null>(null);
  const vfxRef = useRef<StormVFX3D | null>(null);
  const stateRef = useRef({ p1, p2, ultimateElapsedSec, triggerImpact });
  stateRef.current = { p1, p2, ultimateElapsedSec, triggerImpact };

  useEffect(() => {
    if (!enabled || !containerRef.current) return;

    const el = containerRef.current;
    const renderer = new Arena3DRenderer(el);
    const vfx = new StormVFX3D();
    createStormArenaProps((renderer as unknown as { scene: any }).scene);
    (renderer as unknown as { scene: any }).scene.add(vfx.group);

    rendererRef.current = renderer;
    vfxRef.current = vfx;

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      const elapsed = (now - startTime) / 1000;
      lastTime = now;

      const cur = stateRef.current;
      const ult = getAldricUltimate3DState(cur.ultimateElapsedSec);

      const mapX = (x: number) => (x - 640) * 0.015;
      const midX = (mapX(cur.p1.x) + mapX(cur.p2.x)) * 0.5;
      const targetX = mapX(cur.p2.x);

      vfx.update(dt, elapsed, ult.phase, midX, targetX);
      renderer.update(dt, cur.p1, cur.p2, cur.triggerImpact, {
        phase: ult.phase,
        progress: ult.progress,
      });

      rafId = requestAnimationFrame(loop);
    };

    const onResize = () => {
      if (!containerRef.current || !rendererRef.current) return;
      rendererRef.current.resize(
        containerRef.current.clientWidth || 1280,
        containerRef.current.clientHeight || 720
      );
    };

    window.addEventListener('resize', onResize);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      vfx.dispose();
      renderer.dispose();
      rendererRef.current = null;
      vfxRef.current = null;
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 5,
      }}
    />
  );
}
