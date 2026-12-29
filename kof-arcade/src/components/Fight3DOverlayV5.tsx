import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Arena3DRenderer, type Fighter3DState } from '../game/render3d';
import { StormVFX3D } from '../game/vfx3d';
import { createStormArenaProps } from '../game/stage3d';
import { createStormLightingRig } from '../game/lighting3d';
import { LightningShockwave3D } from '../game/lightning3d';
import { getAldricUltimate3DState } from '../game/aldric/ultimate3d';
import { get3DProfile, type Render3DMode } from '../game/quality3d';

export interface Fight3DOverlayV5Props {
  mode: Render3DMode;
  p1: Fighter3DState;
  p2: Fighter3DState;
  ultimateElapsedSec: number;
  triggerImpact?: boolean;
}

/**
 * Capa 3D v5 integrada con iluminación de tormenta, rayos procedurales,
 * onda expansiva y perfil de rendimiento (low / high).
 */
export function Fight3DOverlayV5({
  mode,
  p1,
  p2,
  ultimateElapsedSec,
  triggerImpact = false,
}: Fight3DOverlayV5Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<Arena3DRenderer | null>(null);
  const stateRef = useRef({ mode, p1, p2, ultimateElapsedSec, triggerImpact });
  stateRef.current = { mode, p1, p2, ultimateElapsedSec, triggerImpact };

  useEffect(() => {
    if (mode === 'off' || !containerRef.current) return;

    const el = containerRef.current;
    const profile = get3DProfile(mode);
    const renderer = new Arena3DRenderer(el);
    const scene = (renderer as unknown as { scene: THREE.Scene }).scene;
    const webgl = (renderer as unknown as { renderer: THREE.WebGLRenderer }).renderer;
    webgl.setPixelRatio(profile.pixelRatio);
    webgl.shadowMap.enabled = profile.shadows;

    const stageProps = createStormArenaProps(scene);
    const lighting = createStormLightingRig();
    const vfx = new StormVFX3D();
    const shockwave = new LightningShockwave3D();

    scene.add(lighting.group);
    scene.add(vfx.group);
    scene.add(shockwave.group);
    rendererRef.current = renderer;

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

      lighting.update(dt, elapsed, ult.phase, targetX);
      vfx.update(dt, elapsed, ult.phase, midX, targetX);
      shockwave.update(dt, elapsed, ult.phase, targetX);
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
      shockwave.dispose();
      vfx.dispose();
      lighting.dispose();
      scene.remove(stageProps);
      scene.remove(lighting.group);
      scene.remove(vfx.group);
      scene.remove(shockwave.group);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [mode]);

  if (mode === 'off') return null;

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
