import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Arena3DRenderer, type Fighter3DState } from '../game/render3d';
import { StormVFX3D } from '../game/vfx3d';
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
 * Capa 3D v12: recrea el WebGLRenderer con alpha: true si el renderer base no lo
 * habilitó, para que el fondo sea realmente transparente sobre el combate 2D.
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
    const holder = renderer as unknown as {
      scene: THREE.Scene;
      camera: THREE.Camera;
      renderer: THREE.WebGLRenderer;
    };
    const scene = holder.scene;
    const camera = holder.camera;
    const oldWebgl = holder.renderer;

    const width = el.clientWidth || 1280;
    const height = el.clientHeight || 720;

    // Si el canvas base no tiene canal alpha, sustituimos el renderer por uno con alpha: true.
    let activeWebgl = oldWebgl;
    const glCtx = oldWebgl.getContext?.();
    const hasAlpha = Boolean(glCtx?.getContextAttributes?.()?.alpha);

    if (!hasAlpha) {
      const alphaWebgl = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      alphaWebgl.setSize(width, height);
      alphaWebgl.setPixelRatio(profile.pixelRatio);
      alphaWebgl.shadowMap.enabled = profile.shadows;
      alphaWebgl.setClearColor(0x000000, 0);
      alphaWebgl.domElement.style.position = 'absolute';
      alphaWebgl.domElement.style.inset = '0';
      alphaWebgl.domElement.style.width = '100%';
      alphaWebgl.domElement.style.height = '100%';
      alphaWebgl.domElement.style.pointerEvents = 'none';
      alphaWebgl.domElement.style.background = 'transparent';

      if (oldWebgl.domElement?.parentElement) {
        oldWebgl.domElement.parentElement.removeChild(oldWebgl.domElement);
      }
      oldWebgl.dispose();
      el.appendChild(alphaWebgl.domElement);
      holder.renderer = alphaWebgl;
      activeWebgl = alphaWebgl;
    } else {
      activeWebgl.setPixelRatio(profile.pixelRatio);
      activeWebgl.shadowMap.enabled = profile.shadows;
      activeWebgl.setClearColor(0x000000, 0);
      activeWebgl.domElement.style.background = 'transparent';
    }

    scene.background = null;

    // Oculta mallas placeholder (cápsulas y piso opaco) para conservar el 2D limpio.
    const hiddenObjects: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const geo = obj.geometry;
        const isCapsule = geo && geo.type === 'CapsuleGeometry';
        const isPlane = geo && geo.type === 'PlaneGeometry';
        if (isCapsule || isPlane) {
          obj.visible = false;
          hiddenObjects.push(obj);
        }
      }
    });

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

      for (const obj of hiddenObjects) {
        obj.visible = false;
      }

      if (!hasAlpha && camera) {
        activeWebgl.render(scene, camera);
      }

      rafId = requestAnimationFrame(loop);
    };

    const onResize = () => {
      if (!containerRef.current || !rendererRef.current) return;
      const w = containerRef.current.clientWidth || 1280;
      const h = containerRef.current.clientHeight || 720;
      rendererRef.current.resize(w, h);
      if (!hasAlpha) {
        activeWebgl.setSize(w, h);
      }
    };

    window.addEventListener('resize', onResize);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      for (const obj of hiddenObjects) {
        obj.visible = true;
      }
      shockwave.dispose();
      vfx.dispose();
      lighting.dispose();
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
        background: 'transparent',
        zIndex: 5,
      }}
    />
  );
}
