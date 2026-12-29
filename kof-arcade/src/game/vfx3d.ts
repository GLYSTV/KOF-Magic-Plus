import * as THREE from 'three';
import type { UltimatePhaseName } from './aldric/ultimate3d';

export class StormVFX3D {
  public group = new THREE.Group();
  private vortexRing: THREE.Mesh;
  private debrisMesh: THREE.InstancedMesh;
  private debrisVelocities: THREE.Vector3[] = [];
  private debrisCount = 42;
  private dragonCurve: THREE.CatmullRomCurve3;
  private dragonTube: THREE.Mesh;

  constructor() {
    const ringGeo = new THREE.TorusGeometry(2.6, 0.14, 10, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    this.vortexRing = new THREE.Mesh(ringGeo, ringMat);
    this.vortexRing.rotation.x = Math.PI / 2;
    this.group.add(this.vortexRing);

    const rockGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.85,
      metalness: 0.15,
    });
    this.debrisMesh = new THREE.InstancedMesh(rockGeo, rockMat, this.debrisCount);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.debrisCount; i++) {
      const angle = (i / this.debrisCount) * Math.PI * 2;
      const radius = 1.5 + (i % 5) * 0.65;
      dummy.position.set(Math.cos(angle) * radius, 0.3, Math.sin(angle) * radius);
      dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, dummy.matrix);
      this.debrisVelocities.push(
        new THREE.Vector3(Math.cos(angle) * 2.2, 1.8 + (i % 4) * 0.6, Math.sin(angle) * 2.2)
      );
    }
    this.group.add(this.debrisMesh);

    this.dragonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4, 2, -2),
      new THREE.Vector3(-1.5, 5.5, -1),
      new THREE.Vector3(1.5, 7.2, 0.5),
      new THREE.Vector3(4.5, 5.0, -0.5),
    ]);
    const dragonGeo = new THREE.TubeGeometry(this.dragonCurve, 36, 0.22, 10, false);
    const dragonMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    this.dragonTube = new THREE.Mesh(dragonGeo, dragonMat);
    this.group.add(this.dragonTube);
  }

  update(dt: number, elapsed: number, phase: UltimatePhaseName, centerX: number, targetX: number) {
    this.group.position.x = centerX;

    const ringMat = this.vortexRing.material as THREE.MeshBasicMaterial;
    const dragonMat = this.dragonTube.material as THREE.MeshBasicMaterial;

    const active = phase !== 'idle';
    ringMat.opacity = active ? (phase === 'impact' ? 0.9 : 0.55) : Math.max(0, ringMat.opacity - dt * 2.5);
    dragonMat.opacity = active ? (phase === 'lock' || phase === 'impact' ? 0.92 : 0.5) : Math.max(0, dragonMat.opacity - dt * 2.5);

    this.vortexRing.rotation.z += dt * (phase === 'ascent' ? 8.5 : 3.2);
    this.vortexRing.position.y = phase === 'ascent' ? 2.4 + Math.sin(elapsed * 4) * 0.4 : 0.6;

    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();

    for (let i = 0; i < this.debrisCount; i++) {
      this.debrisMesh.getMatrixAt(i, mat4);
      pos.setFromMatrixPosition(mat4);

      if (phase === 'impact') {
        const dx = pos.x - (targetX - centerX);
        const dz = pos.z;
        pos.x += dx * dt * 2.2;
        pos.z += dz * dt * 2.2;
        pos.y = Math.max(0.15, pos.y + (this.debrisVelocities[i].y - 9.8 * 0.35) * dt);
      } else if (active) {
        const angle = dt * 3.1;
        const nx = pos.x * Math.cos(angle) - pos.z * Math.sin(angle);
        const nz = pos.x * Math.sin(angle) + pos.z * Math.cos(angle);
        pos.x = nx;
        pos.z = nz;
        pos.y = ((pos.y + dt * 2.1) % 6.5) + 0.15;
      } else {
        pos.y = Math.max(0.15, pos.y - dt * 4);
      }

      dummy.position.copy(pos);
      dummy.rotation.set(elapsed * 2 + i, elapsed * 1.6, i);
      const scale = active ? 1 : 0.001;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    this.dragonTube.rotation.y = Math.sin(elapsed * 1.4) * 0.35;
    this.dragonTube.position.y = phase === 'ascent' ? 1.8 : 0.4;
  }

  dispose() {
    this.vortexRing.geometry.dispose();
    (this.vortexRing.material as THREE.Material).dispose();
    this.debrisMesh.geometry.dispose();
    (this.debrisMesh.material as THREE.Material).dispose();
    this.dragonTube.geometry.dispose();
    (this.dragonTube.material as THREE.Material).dispose();
  }
}
