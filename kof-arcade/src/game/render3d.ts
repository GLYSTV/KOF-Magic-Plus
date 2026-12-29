import * as THREE from 'three';

export interface Fighter3DState {
  id: string;
  x: number;
  y: number;
  facing: 1 | -1;
  chargingBeam?: boolean;
  hitStop?: boolean;
}

export interface Ultimate3DPhase {
  phase: 'idle' | 'windup' | 'ascent' | 'lock' | 'impact';
  progress: number;
}

export class Arena3DRenderer {
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private fighters = new Map<string, THREE.Mesh>();
  private beamMesh: THREE.Mesh;
  private stormLight: THREE.PointLight;
  private shakeTime = 0;

  constructor(container: HTMLElement) {
    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 200);
    this.camera.position.set(0, 4.5, 14);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    this.scene.fog = new THREE.FogExp2(0x0b1020, 0.035);
    this.scene.add(new THREE.HemisphereLight(0x88b4ff, 0x1b1410, 0.85));

    const dirLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    dirLight.position.set(6, 12, 8);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    this.stormLight = new THREE.PointLight(0x5ce1ff, 0, 28);
    this.stormLight.position.set(0, 8, 2);
    this.scene.add(this.stormLight);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 18),
      new THREE.MeshStandardMaterial({
        color: 0x242933,
        roughness: 0.72,
        metalness: 0.18,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const beamGeo = new THREE.CylinderGeometry(0.45, 0.95, 24, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x5ce1ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.beamMesh = new THREE.Mesh(beamGeo, beamMat);
    this.scene.add(this.beamMesh);
  }

  private getOrCreateFighter(id: string): THREE.Mesh {
    let mesh = this.fighters.get(id);
    if (!mesh) {
      const color = id.toLowerCase().includes('aldric') ? 0x2a66c9 : 0x8f2222;
      mesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.55, 1.4, 6, 12),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.35,
          metalness: 0.75,
        })
      );
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.fighters.set(id, mesh);
    }
    return mesh;
  }

  update(
    dt: number,
    p1: Fighter3DState,
    p2: Fighter3DState,
    triggerImpact = false,
    ultimate?: Ultimate3DPhase
  ) {
    const mapX = (x: number) => (x - 640) * 0.015;
    const mapY = (y: number) => Math.max(0, (540 - y) * 0.015);

    for (const f of [p1, p2]) {
      const mesh = this.getOrCreateFighter(f.id);
      mesh.position.set(mapX(f.x), mapY(f.y) + 1.25, 0);
      mesh.rotation.y = f.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    }

    if (triggerImpact) {
      this.shakeTime = 0.38;
      this.stormLight.intensity = 6.5;
    } else {
      this.stormLight.intensity = Math.max(0, this.stormLight.intensity - dt * 10);
    }

    const beamMat = this.beamMesh.material as THREE.MeshBasicMaterial;
    if (p1.chargingBeam || ultimate?.phase === 'impact') {
      this.beamMesh.position.set(mapX(p2.x), 12, 0);
      this.stormLight.position.set(mapX(p2.x), 5, 2);
      beamMat.opacity = 0.88;
    } else {
      beamMat.opacity = Math.max(0, beamMat.opacity - dt * 3.5);
    }

    const midX = (mapX(p1.x) + mapX(p2.x)) * 0.5;
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      shakeX = (Math.random() - 0.5) * 0.45;
      shakeY = (Math.random() - 0.5) * 0.45;
    }

    const targetZ = ultimate?.phase === 'lock' ? 11.2 : 13.5;
    const targetY = ultimate?.phase === 'ascent' ? 5.8 : 4.2;

    this.camera.position.lerp(
      new THREE.Vector3(midX + shakeX, targetY + shakeY, targetZ),
      Math.min(1, dt * 8)
    );
    this.camera.lookAt(midX, 2.2, 0);
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose() {
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
