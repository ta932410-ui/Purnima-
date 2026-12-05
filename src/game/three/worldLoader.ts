import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
dracoLoader.preload();

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

export function getChapterWorldFilename(chapterId: number): string {
  if (chapterId <= 2) return '01_haunted_village.glb';
  if (chapterId <= 4) return '02_cursed_forest.glb';
  if (chapterId <= 6) return '03_haunted_mansion.glb';
  if (chapterId <= 8) return '04_blood_moon_cemetery.glb';
  return '05_blood_moon_boss_arena.glb';
}

export function resolveWorldGlbUrl(fileName: string): string {
  return `/assets/worlds/${fileName}`;
}

const worldCache = new Map<string, Promise<THREE.Group>>();

export async function loadWorldGlb(chapterId: number): Promise<THREE.Group> {
  const fileName = getChapterWorldFilename(chapterId);
  const url = resolveWorldGlbUrl(fileName);

  let promise = worldCache.get(url);
  if (!promise) {
    promise = (async () => {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) {
        throw new Error(`Failed to load world GLB "${fileName}" (HTTP ${res.status})`);
      }
      const buffer = await res.arrayBuffer();
      const gltf: GLTF = await gltfLoader.parseAsync(buffer, '/assets/worlds/');
      const scene = gltf.scene;

      // Z-up to Y-up normalization and shadow setup
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene);
      const size = new THREE.Vector3();
      box.getSize(size);

      if (size.z > size.y * 1.3) {
        scene.rotation.x = -Math.PI / 2;
      }

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.geometry && !mesh.geometry.attributes.normal) {
          mesh.geometry.computeVertexNormals();
        }
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;

        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const std = mat as THREE.MeshStandardMaterial;
          if (std.map) {
            std.map.colorSpace = THREE.SRGBColorSpace;
            std.map.needsUpdate = true;
          }
          if (std.roughness !== undefined && std.roughness > 0.95) {
            std.roughness = 0.7;
          }
          std.needsUpdate = true;
        });
      });

      const wrapper = new THREE.Group();
      wrapper.name = `world_env_${fileName}`;
      wrapper.add(scene);
      return wrapper;
    })().catch((err) => {
      worldCache.delete(url);
      throw err;
    });
    worldCache.set(url, promise);
  }

  const cachedGroup = await promise;
  return cachedGroup.clone(true);
}
