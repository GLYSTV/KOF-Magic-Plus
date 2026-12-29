import * as THREE from 'three';

export interface StormLightingRig {
  group: THREE.Group;
  ambient: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimBlue: THREE.DirectionalLight;
  flashLight: THREE.PointLight;
  groundDecal: THREE.Mesh;
  update: (dt: number, elapsed: number, phase: string, impactX: number) => void;
  dispose: () => void;
}

/**
 * Rig de iluminación de tormenta + marca de impacto en el suelo (decal con grietas).
 */
export function createStormLightingRig(): StormLightingRig {
  const group = new THREE.Group();

  const ambient = new THREE.HemisphereLight(0x7aa7ff, 0x161822, 0.7);
  group.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xeef4ff, 1.9);
  keyLight.position.set(5, 14, 9);
  keyLight.castShadow = true;
  group.add(keyLight);

  const rimBlue = new THREE.DirectionalLight(0x38bdf8, 1.6);
  rimBlue.position.set(-7, 6, -8);
  group.add(rimBlue);

  const flashLight = new THREE.PointLight(0x60a5fa, 0, 32, 1.6);
  flashLight.position.set(0, 9, 2);
  group.add(flashLight);

  const decalGeo = new THREE.RingGeometry(0.45, 2.8, 32);
  const decalMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const groundDecal = new THREE.Mesh(decalGeo, decalMat);
  groundDecal.rotation.x = -Math.PI / 2;
  groundDecal.position.y = 0.03;
  group.add(groundDecal);

  let flashStrength = 0;

  const update = (dt: number, elapsed: number, phase: string, impactX: number) => {
    if (phase === 'windup' || phase === 'ascent') {
      const flicker = Math.sin(elapsed * 24) > 0.7 ? 3.5 : 0.8;
      flashLight.intensity = flicker;
      flashLight.position.set(impactX, 9.5, 1.5);
      decalMat.opacity = Math.max(decalMat.opacity, 0.15);
    } else if (phase === 'lock') {
      flashLight.intensity = 1.8;
      flashLight.color.setHex(0xfde047);
      decalMat.color.setHex(0xfde047);
      decalMat.opacity = 0.35;
    } else if (phase === 'impact') {
      flashStrength = 9.0;
      flashLight.color.setHex(0x60a5fa);
      flashLight.intensity = flashStrength;
      flashLight.position.set(impactX, 3.5, 1.8);
      groundDecal.position.x = impactX;
      decalMat.color.setHex(0x38bdf8);
      decalMat.opacity = 0.85;
      const pulse = 1 + Math.sin(elapsed * 18) * 0.08;
      groundDecal.scale.set(pulse, pulse, 1);
    } else {
      flashStrength = Math.max(0, flashStrength - dt * 12);
      flashLight.intensity = flashStrength;
      decalMat.opacity = Math.max(0, decalMat.opacity - dt * 1.4);
    }
  };

  const dispose = () => {
    decalGeo.dispose();
    decalMat.dispose();
  };

  return { group, ambient, keyLight, rimBlue, flashLight, groundDecal, update, dispose };
}
