import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Arena3DRenderer, type Fighter3DState } from '../game/render3d';
import { StormVFX3D } from '../game/vfx3d';
import { createStormLightingRig } from '../game/lighting3d';
import { LightningShockwave3D } from '../game/lightning3d';
import { getAldricUltimate3DState } from '../game/aldric/ultimate3d';
import { get3DProfile, type Render3DMode } from '../game/quality3d';
import { loadFighterGLB, playModelAction, type LoadedFighterModel } from '../game/modelLoader3d';

export interface Fight3DOverlayV5Props {
  mode: Render3DMode;
  p1: Fighter3DState;
  p2: Fighter3DState;
  ultimateElapsedSec: number;
  triggerImpact?: boolean;
}

interface StormDragonRig {
  group: THREE.Group;
  segments: THREE.Mesh[];
  auraRing: THREE.Mesh;
  impactFlash: THREE.Mesh;
  update: (dt: number, elapsed: number, phase: string, p1X: number, p2X: number) => void;
  dispose: () => void;
}

function createStormDragonRig(): StormDragonRig {
  const group = new THREE.Group();
  const segments: THREE.Mesh[] = [];

  const segGeo = new THREE.OctahedronGeometry(0.32, 1);
  const segMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.9,
    roughness: 0.18,
    metalness: 0.72,
    transparent: true,
    opacity: 0.9,
  });

  for (let i = 0; i < 14; i++) {
    const scale = Math.max(0.28, 1.18 - i * 0.065);
    const seg = new THREE.Mesh(segGeo, segMat);
    seg.scale.setScalar(scale);
    group.add(seg);
    segments.push(seg);
  }

  const ringGeo = new THREE.TorusGeometry(1.65, 0.055, 12, 48);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
  });
  const auraRing = new THREE.Mesh(ringGeo, ringMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.22;
  group.add(auraRing);

  const flashGeo = new THREE.SphereGeometry(1.8, 16, 16);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const impactFlash = new THREE.Mesh(flashGeo, flashMat);
  impactFlash.position.y = 1.6;
  group.add(impactFlash);

  const update = (dt: number, elapsed: number, phase: string, p1X: number, p2X: number) => {
    const active = phase === 'windup' || phase === 'ascent' || phase === 'lock' || phase === 'impact';
    const ringMatRef = auraRing.material as THREE.MeshBasicMaterial;
    const flashMatRef = impactFlash.material as THREE.MeshBasicMaterial;

    if (!active) {
      group.visible = false;
      ringMatRef.opacity = Math.max(0, ringMatRef.opacity - dt * 4);
      flashMatRef.opacity = Math.max(0, flashMatRef.opacity - dt * 6);
      return;
    }

    group.visible = true;
    const midX = (p1X + p2X) * 0.5;
    const span = Math.max(3.2, Math.abs(p2X - p1X) + 2.4);
    const baseY = phase === 'impact' ? 2.4 : 4.2;

    for (let i = 0; i < segments.length; i++) {
      const t = i / (segments.length - 1);
      const x = midX - span * 0.5 + t * span;
      const waveY = Math.sin(elapsed * 8.5 - i * 0.55) * (phase === 'impact' ? 1.45 : 0.9);
      const waveZ = Math.cos(elapsed * 7.2 - i * 0.55) * 0.85;
      segments[i].position.set(x, baseY + waveY, waveZ);
      segments[i].rotation.y += dt * 4.5;
    }

    auraRing.position.set(p2X, 0.24, 0);
    auraRing.rotation.z += dt * (phase === 'impact' ? 5.5 : 2.0);
    const targetOpacity = phase === 'impact' ? 0.92 : phase === 'lock' ? 0.65 : 0.35;
    ringMatRef.opacity += (targetOpacity - ringMatRef.opacity) * Math.min(1, dt * 10);

    impactFlash.position.set(p2X, 1.65, 0.2);
    const targetFlash = phase === 'impact' ? 0.55 : 0;
    flashMatRef.opacity += (targetFlash - flashMatRef.opacity) * Math.min(1, dt * 14);
    const flashScale = phase === 'impact' ? 1.0 + Math.sin(elapsed * 28) * 0.22 : 0.7;
    impactFlash.scale.setScalar(flashScale);
  };

  const dispose = () => {
    segGeo.dispose();
    segMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    flashGeo.dispose();
    flashMat.dispose();
  };

  return { group, segments, auraRing, impactFlash, update, dispose };
}

function isPlaceholderGeometry(obj: THREE.Object3D): obj is THREE.Mesh {
  if (!(obj instanceof THREE.Mesh)) return false;
  const geo = obj.geometry;
  if (!geo) return false;
  return (
    geo.type === 'CapsuleGeometry' ||
    geo.type === 'PlaneGeometry' ||
    geo.type === 'CylinderGeometry'
  );
}

function resolveModelUrl(fileName: string): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}models/${fileName}`;
}

/**
 * Capa 3D v16:
 * - Resuelve rutas GLB con import.meta.env.BASE_URL (compatible con GitHub Pages y Capacitor)
 * - Intenta cargar modelos .glb en 'high' y 'light' (si existen en public/models/) con fallback limpio
 * - Mantiene transparencia WebGL, ocultación de placeholders, dragón eléctrico y cámara dinámica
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
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
    };
    const scene = holder.scene;
    const camera = holder.camera;
    const oldWebgl = holder.renderer;

    const width = el.clientWidth || 1280;
    const height = el.clientHeight || 720;

    let activeWebgl = oldWebgl;
    const glCtx = oldWebgl.getContext?.();
    const hasAlpha = Boolean(glCtx?.getContextAttributes?.()?.alpha);

    if (!hasAlpha) {
      const alphaWebgl = new THREE.WebGLRenderer({
        antialias: mode === 'high',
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

    const hiddenObjects: THREE.Object3D[] = [];
    const collectHidden = () => {
      hiddenObjects.length = 0;
      scene.traverse((obj) => {
        if (isPlaceholderGeometry(obj)) {
          obj.visible = false;
          hiddenObjects.push(obj);
        }
      });
    };
    collectHidden();

    const lighting = createStormLightingRig();
    const vfx = new StormVFX3D();
    const shockwave = new LightningShockwave3D();
    const dragon = createStormDragonRig();

    scene.add(lighting.group);
    scene.add(vfx.group);
    scene.add(shockwave.group);
    scene.add(dragon.group);
    rendererRef.current = renderer;

    let disposed = false;
    let p1Model: LoadedFighterModel | null = null;
    let p2Model: LoadedFighterModel | null = null;

    const p1Url = resolveModelUrl('aldric.glb');
    const p2Url = resolveModelUrl('brom.glb');

    loadFighterGLB(p1Url, 2.7)
      .then((loaded) => {
        if (disposed) return;
        p1Model = loaded;
        scene.add(loaded.root);
        playModelAction(loaded, 'idle');
      })
      .catch(() => {});

    loadFighterGLB(p2Url, 2.85)
      .then((loaded) => {
        if (disposed) return;
        p2Model = loaded;
        scene.add(loaded.root);
        playModelAction(loaded, 'idle');
      })
      .catch(() => {});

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
      const p1X = mapX(cur.p1.x);
      const p2X = mapX(cur.p2.x);
      const midX = (p1X + p2X) * 0.5;

      lighting.update(dt, elapsed, ult.phase, p2X);
      vfx.update(dt, elapsed, ult.phase, midX, p2X);
      shockwave.update(dt, elapsed, ult.phase, p2X);
      dragon.update(dt, elapsed, ult.phase, p1X, p2X);

      renderer.update(dt, cur.p1, cur.p2, cur.triggerImpact, {
        phase: ult.phase,
        progress: ult.progress,
      });

      collectHidden();

      if (p1Model) {
        p1Model.root.position.set(p1X, 0, 0);
        p1Model.root.rotation.y = cur.p1.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        p1Model.mixer?.update(dt);
      }

      if (p2Model) {
        p2Model.root.position.set(p2X, 0, 0);
        p2Model.root.rotation.y = cur.p2.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        p2Model.mixer?.update(dt);
      }

      if (camera && camera.position) {
        const shake = ult.phase === 'impact' ? Math.sin(elapsed * 55) * 0.16 : 0;
        const targetZ = ult.phase === 'impact' ? 11.2 : ult.phase === 'lock' ? 10.4 : 13.5;
        camera.position.x += (midX * 0.35 + shake - camera.position.x) * Math.min(1, dt * 8);
        camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 6);
        camera.lookAt(midX * 0.4, 2.2, 0);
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
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      for (const obj of hiddenObjects) {
        obj.visible = true;
      }
      if (p1Model) scene.remove(p1Model.root);
      if (p2Model) scene.remove(p2Model.root);
      dragon.dispose();
      shockwave.dispose();
      vfx.dispose();
      lighting.dispose();
      scene.remove(dragon.group);
      scene.remove(shockwave.group);
      scene.remove(vfx.group);
      scene.remove(lighting.group);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [mode]);

  if (mode === 'off') return null;

  return (
    <div
      ref={containerRef}
      className="fight-3d-overlay"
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
