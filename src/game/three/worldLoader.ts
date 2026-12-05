import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { ColliderBox } from './vegetation';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
dracoLoader.preload();

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

export interface LoadedWorldEnvironment {
  group: THREE.Group;
  boxColliders: ColliderBox[];
  lights: THREE.PointLight[];
  fileName: string;
  boundsHalfExtent: number;
}

export function getChapterWorldFilename(chapterId: number): string {
  if (chapterId <= 2) return '01_haunted_village.glb';
  if (chapterId <= 4) return '02_cursed_forest.glb';
  if (chapterId <= 6) return '03_haunted_mansion.glb';
  if (chapterId <= 8) return '04_blood_moon_cemetery.glb';
  return '05_blood_moon_boss_arena.glb';
}

export function getChapterWorldHalfExtent(chapterId: number): number {
  return chapterId === 9 ? 23.5 : 28.5;
}

export function resolveWorldGlbUrl(fileName: string): string {
  return `/assets/worlds/${fileName}`;
}

interface CachedWorldTemplate {
  scene: THREE.Group;
  boxColliders: ColliderBox[];
  lightPositions: Array<{ x: number; y: number; z: number; color: number; intensity: number; distance: number }>;
  fileName: string;
  boundsHalfExtent: number;
}

const worldCache = new Map<string, Promise<CachedWorldTemplate>>();

export async function loadWorldGlb(chapterId: number): Promise<LoadedWorldEnvironment> {
  const fileName = getChapterWorldFilename(chapterId);
  const url = resolveWorldGlbUrl(fileName);
  const boundsHalfExtent = getChapterWorldHalfExtent(chapterId);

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

      // Per world_manifest.json: all 5 GLB environments are authored Z-up with ground at Z=0.
      // Rotating -90 deg around X maps (X, Y, Z) -> (X, Z, -Y), placing ground cleanly at Y=0.
      scene.rotation.set(-Math.PI / 2, 0, 0);
      scene.position.set(0, 0, 0);
      scene.updateMatrixWorld(true);

      const boxColliders: ColliderBox[] = [];
      const lightPositions: CachedWorldTemplate['lightPositions'] = [];
      const meshBox = new THREE.Box3();
      const meshSize = new THREE.Vector3();
      const meshCenter = new THREE.Vector3();

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;

        if (mesh.geometry && !mesh.geometry.attributes.normal) {
          mesh.geometry.computeVertexNormals();
        }

        meshBox.setFromObject(mesh);
        meshBox.getSize(meshSize);
        meshBox.getCenter(meshCenter);

        const isGroundSlab =
          (meshSize.x > 35 && meshSize.z > 35) || meshBox.max.y <= 0.12;

        mesh.castShadow = !isGroundSlab;
        mesh.receiveShadow = true;
        mesh.frustumCulled = true;

        const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        let isCrimsonAccent = false;

        mats.forEach((mat) => {
          if (!mat) return;
          const std = mat as THREE.MeshStandardMaterial;
          if (hasVertexColors) {
            std.vertexColors = true;
          }
          if (std.map) {
            std.map.colorSpace = THREE.SRGBColorSpace;
            std.map.needsUpdate = true;
          }
          const matName = (std.name ?? '').toLowerCase();
          if (matName.includes('blood moon crimson') || matName.includes('crimson')) {
            std.emissive = new THREE.Color(0x991b1b);
            std.emissiveIntensity = 0.72;
            std.roughness = 0.42;
            isCrimsonAccent = true;
          } else if (matName.includes('dark windows') || matName.includes('window')) {
            std.emissive = new THREE.Color(0x7c2d12);
            std.emissiveIntensity = 0.48;
            std.roughness = 0.22;
            std.metalness = 0.35;
          } else if (matName.includes('dark damp earth')) {
            std.roughness = 0.88;
            std.metalness = 0.05;
          } else if (typeof std.roughness === 'number' && std.roughness > 0.94) {
            std.roughness = 0.78;
          }
          std.needsUpdate = true;
        });

        // Add subtle atmospheric accent light on select crimson ritual/torch meshes (capped for mobile FPS)
        if (isCrimsonAccent && lightPositions.length < 6 && meshBox.max.y > 0.25) {
          lightPositions.push({
            x: meshCenter.x,
            y: Math.min(4.2, meshBox.max.y + 0.35),
            z: meshCenter.z,
            color: 0xdc2626,
            intensity: 2.6,
            distance: 14,
          });
        }

        // Extract solid ground-level obstacle colliders (exclude ground slab, stairs/low trim, and high roofs)
        if (
          !isGroundSlab &&
          meshBox.min.y < 1.75 &&
          meshBox.max.y > 0.38 &&
          meshSize.y > 0.36 &&
          meshSize.x > 0.25 &&
          meshSize.z > 0.25 &&
          meshSize.x < 32 &&
          meshSize.z < 32
        ) {
          boxColliders.push({
            minX: meshBox.min.x,
            maxX: meshBox.max.x,
            minZ: meshBox.min.z,
            maxZ: meshBox.max.z,
          });
        }
      });

      const wrapper = new THREE.Group();
      wrapper.name = `world_env_${fileName}`;
      wrapper.add(scene);

      return {
        scene: wrapper,
        boxColliders,
        lightPositions,
        fileName,
        boundsHalfExtent,
      };
    })().catch((err) => {
      worldCache.delete(url);
      throw err;
    });
    worldCache.set(url, promise);
  }

  const template = await promise;
  const group = template.scene.clone(true);
  const lights = template.lightPositions.map((lp) => {
    const pt = new THREE.PointLight(lp.color, lp.intensity, lp.distance, 1.5);
    pt.position.set(lp.x, lp.y, lp.z);
    return pt;
  });

  return {
    group,
    boxColliders: template.boxColliders.map((b) => ({ ...b })),
    lights,
    fileName: template.fileName,
    boundsHalfExtent: template.boundsHalfExtent,
  };
}
