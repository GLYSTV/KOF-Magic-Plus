import * as THREE from 'three';
import type { UltimatePhaseName } from './aldric/ultimate3d';

export class LightningShockwave3D {
  public group = new THREE.Group();
  private bolts: THREE.Line[] = [];
  private shockRing: THREE.Mesh;
  private coreFlash: THREE.Mesh;
  private boltCount = 6;

  constructor() {
    for (let i = 0; i < this.boltCount; i++) {
      const points: THREE.Vector3[] = [];
      for (let s = 0; s <= 10; s++) {
        points.push(new THREE.Vector3(0, 12 - s * 1.2, 0));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0x7dd3fc : 0xfef08a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      this.bolts.push(line);
      this.group.add(line);
    }

    const ringGeo = new THREE.RingGeometry(0.6, 1.35, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.shockRing = new THREE.Mesh(ringGeo, ringMat);
    this.shockRing.rotation.x = -Math.PI / 2;
    this.shockRing.position.y = 0.08;
    this.group.add(this.shockRing);

    const flashGeo = new THREE.SphereGeometry(0.9, 16, 12);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    this.coreFlash = new THREE.Mesh(flashGeo, flashMat);
    this.group.add(this.coreFlash);
  }

  update(dt: number, elapsed: number, phase: UltimatePhaseName, targetX: number, targetY = 1.2) {
    this.group.position.set(targetX, 0, 0);

    const active = phase === 'impact' || phase === 'lock';
    const ringMat = this.shockRing.material as THREE.MeshBasicMaterial;
    const flashMat = this.coreFlash.material as THREE.MeshBasicMaterial;

    for (let i = 0; i < this.boltCount; i++) {
      const bolt = this.bolts[i];
      const mat = bolt.material as THREE.LineBasicMaterial;
      const posAttr = bolt.geometry.getAttribute('position') as THREE.BufferAttribute;

      if (phase === 'impact') {
        mat.opacity = 0.55 + Math.random() * 0.45;
        const spread = 0.35 + i * 0.14;
        for (let s = 0; s <= 10; s++) {
          const jitter = s === 0 || s === 10 ? 0 : (Math.random() - 0.5) * spread * 2;
          const angle = (i / this.boltCount) * Math.PI * 2 + elapsed * 3;
          posAttr.setXYZ(
            s,
            Math.cos(angle) * jitter + jitter * 0.4,
            13 - s * 1.3,
            Math.sin(angle) * jitter
          );
        }
        posAttr.needsUpdate = true;
      } else if (phase === 'lock') {
        mat.opacity = 0.25 + Math.sin(elapsed * 20 + i) * 0.15;
      } else {
        mat.opacity = Math.max(0, mat.opacity - dt * 4);
      }
    }

    if (phase === 'impact') {
      const wave = ((elapsed * 2.4) % 1);
      const scale = 1 + wave * 7.5;
      this.shockRing.scale.set(scale, scale, 1);
      ringMat.opacity = (1 - wave) * 0.85;

      this.coreFlash.position.set(0, targetY, 0);
      this.coreFlash.scale.setScalar(1.2 + Math.sin(elapsed * 30) * 0.35);
      flashMat.opacity = 0.72;
    } else {
      ringMat.opacity = Math.max(0, ringMat.opacity - dt * 3);
      flashMat.opacity = Math.max(0, flashMat.opacity - dt * 5);
    }

    void active;
  }

  dispose() {
    for (const bolt of this.bolts) {
      bolt.geometry.dispose();
      (bolt.material as THREE.Material).dispose();
    }
    this.shockRing.geometry.dispose();
    (this.shockRing.material as THREE.Material).dispose();
    this.coreFlash.geometry.dispose();
    (this.coreFlash.material as THREE.Material).dispose();
  }
}
