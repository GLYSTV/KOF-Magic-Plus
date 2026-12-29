import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface LoadedFighterModel {
  root: THREE.Group;
  mixer?: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
}

const loader = new GLTFLoader();

/**
 * Carga un modelo 3D .glb/.gltf (por ejemplo /models/aldric.glb o /models/brom.glb).
 * Activa sombras en todas las mallas y prepara el AnimationMixer si el archivo trae clips.
 */
export async function loadFighterGLB(
  url: string,
  targetHeight = 2.6
): Promise<LoadedFighterModel> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const root = new THREE.Group();
        const model = gltf.scene;

        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        if (size.y > 0) {
          const scale = targetHeight / size.y;
          model.scale.setScalar(scale);
        }

        const scaledBox = new THREE.Box3().setFromObject(model);
        model.position.y -= scaledBox.min.y;
        root.add(model);

        const actions = new Map<string, THREE.AnimationAction>();
        let mixer: THREE.AnimationMixer | undefined;

        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          for (const clip of gltf.animations) {
            actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
          }
        }

        resolve({ root, mixer, actions });
      },
      undefined,
      (err) => reject(err)
    );
  });
}

export function playModelAction(
  model: LoadedFighterModel,
  name: string,
  fadeSec = 0.15
) {
  if (!model.mixer) return;
  const target = model.actions.get(name.toLowerCase());
  if (!target) return;

  for (const action of model.actions.values()) {
    if (action !== target) action.fadeOut(fadeSec);
  }
  target.reset().fadeIn(fadeSec).play();
}
