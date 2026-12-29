import * as THREE from 'three';

export function createStormArenaProps(scene: THREE.Scene): THREE.Group {
  const props = new THREE.Group();

  const pillarGeo = new THREE.CylinderGeometry(0.45, 0.62, 7.5, 10);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.78,
    metalness: 0.22,
  });

  const positions = [-11, -5.5, 5.5, 11];
  for (const x of positions) {
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(x, 3.75, -5.5);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    props.add(pillar);
  }

  const archGeo = new THREE.TorusGeometry(6.8, 0.32, 8, 32, Math.PI);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.55,
    metalness: 0.35,
  });
  const arch = new THREE.Mesh(archGeo, archMat);
  arch.position.set(0, 2.2, -6.5);
  props.add(arch);

  scene.add(props);
  return props;
}
