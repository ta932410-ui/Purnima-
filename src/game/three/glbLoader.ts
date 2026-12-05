import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedScene } from 'three/addons/utils/SkeletonUtils.js';
import {
  CHARACTER_ASSET_BASE_PATH,
  CharacterGlbSpec,
  PURNIMA_CHARACTER_MODELS,
  resolveCharacterGlbUrl,
} from '../../data/characterModels';

export type GlbAnimClipState = 'idle' | 'walk' | 'run' | 'crouch' | 'jump' | 'attack' | 'death';

export interface GlbAuditResult {
  spec: CharacterGlbSpec;
  url: string;
  exists: boolean;
  byteLength: number;
  error?: string;
}

export class MissingGlbAssetError extends Error {
  public readonly fileName: string;
  public readonly url: string;

  constructor(fileName: string, url: string, reason = 'File does not exist in public/assets/characters/') {
    super(`Missing GLB asset "${fileName}" (${url}): ${reason}`);
    this.name = 'MissingGlbAssetError';
    this.fileName = fileName;
    this.url = url;
  }
}

export interface LoadedCharacterInstance {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  animator: GlbAnimationController;
  spec: CharacterGlbSpec;
}

export class GlbAnimationController {
  public readonly mixer: THREE.AnimationMixer;
  public readonly clips: THREE.AnimationClip[];
  private readonly targetRoot: THREE.Object3D;
  private actions = new Map<GlbAnimClipState, THREE.AnimationAction>();
  private currentState: GlbAnimClipState = 'idle';
  private activeAction: THREE.AnimationAction | null = null;
  private proceduralTime = 0;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.targetRoot = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = clips;

    if (clips.length === 0) return;

    const findBestClip = (patterns: RegExp[]): THREE.AnimationClip | undefined => {
      for (const p of patterns) {
        const match = clips.find((c) => p.test(c.name));
        if (match) return match;
      }
      return undefined;
    };

    const idleClip = findBestClip([/idle/i, /breath/i, /stand/i]) ?? clips[0];
    const walkClip = findBestClip([/walk/i, /patrol/i, /shamble/i, /move/i]) ?? idleClip;
    const runClip = findBestClip([/run/i, /sprint/i, /chase/i, /gallop/i]) ?? walkClip;
    const crouchClip = findBestClip([/crouch/i, /sneak/i, /duck/i]) ?? idleClip;
    const jumpClip = findBestClip([/jump/i, /leap/i, /hop/i]) ?? runClip;
    const attackClip =
      findBestClip([/attack/i, /slash/i, /bite/i, /punch/i, /hit/i, /swing/i]) ?? idleClip;
    const deathClip = findBestClip([/death/i, /die/i, /fall/i, /collapse/i]) ?? idleClip;

    const map: Record<GlbAnimClipState, THREE.AnimationClip | undefined> = {
      idle: idleClip,
      walk: walkClip,
      run: runClip,
      crouch: crouchClip,
      jump: jumpClip,
      attack: attackClip,
      death: deathClip,
    };

    (Object.keys(map) as GlbAnimClipState[]).forEach((state) => {
      const clip = map[state];
      if (!clip) return;
      const action = this.mixer.clipAction(clip);
      if (state === 'death' || state === 'jump') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions.set(state, action);
    });

    const initial = this.actions.get('idle');
    if (initial) {
      initial.play();
      this.activeAction = initial;
    }
  }

  public setState(nextState: GlbAnimClipState): void {
    if (nextState === this.currentState) return;
    this.currentState = nextState;

    if (this.clips.length === 0) return;

    const nextAction = this.actions.get(nextState) ?? this.actions.get('idle');
    if (!nextAction || nextAction === this.activeAction) return;

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveWeight(1);
    if (this.activeAction) {
      this.activeAction.crossFadeTo(nextAction, 0.22, false);
    }
    nextAction.play();
    this.activeAction = nextAction;
  }

  public update(delta: number): void {
    const dt = Math.min(delta, 0.08);
    if (this.clips.length > 0) {
      this.mixer.update(dt);
      return;
    }

    // Responsive whole-body motion for static unrigged GLB starter meshes
    this.proceduralTime += dt;
    const t = this.proceduralTime;
    const motionRoot = this.targetRoot.children[0] ?? this.targetRoot;

    if (this.currentState === 'death') {
      this.targetRoot.rotation.x = THREE.MathUtils.lerp(this.targetRoot.rotation.x, -Math.PI / 2, 0.14);
      this.targetRoot.position.y = THREE.MathUtils.lerp(this.targetRoot.position.y, 0.22, 0.14);
      return;
    }

    this.targetRoot.rotation.x = THREE.MathUtils.lerp(this.targetRoot.rotation.x, 0, 0.18);

    if (this.currentState === 'crouch') {
      this.targetRoot.position.y = THREE.MathUtils.lerp(this.targetRoot.position.y, -0.22, 0.2);
      this.targetRoot.scale.y = THREE.MathUtils.lerp(this.targetRoot.scale.y, 0.78, 0.2);
      return;
    }

    this.targetRoot.scale.y = THREE.MathUtils.lerp(this.targetRoot.scale.y, 1.0, 0.2);

    if (this.currentState === 'jump') {
      this.targetRoot.position.y = THREE.MathUtils.lerp(this.targetRoot.position.y, 0.12, 0.2);
      return;
    }

    if (this.currentState === 'attack') {
      this.targetRoot.position.y = Math.abs(Math.sin(t * 14)) * 0.08;
      this.targetRoot.rotation.x = 0.18;
      motionRoot.rotation.z = Math.sin(t * 16) * 0.08;
      return;
    }

    if (this.currentState === 'run') {
      this.targetRoot.position.y = Math.abs(Math.sin(t * 11)) * 0.09;
      this.targetRoot.rotation.x = 0.11;
      motionRoot.rotation.z = Math.sin(t * 11) * 0.055;
      return;
    }

    if (this.currentState === 'walk') {
      this.targetRoot.position.y = Math.abs(Math.sin(t * 6.5)) * 0.045;
      this.targetRoot.rotation.x = 0.04;
      motionRoot.rotation.z = Math.sin(t * 6.5) * 0.035;
      return;
    }

    // Idle breathing cadence
    this.targetRoot.position.y = Math.sin(t * 2.1) * 0.015;
    motionRoot.rotation.z = Math.sin(t * 1.1) * 0.012;
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}

THREE.Cache.enabled = true;

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
dracoLoader.preload();

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

interface CachedGlbTemplate {
  gltf: GLTF;
  byteLength: number;
}

const templateCache = new Map<string, Promise<CachedGlbTemplate>>();

function hasValidGlbMagicHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  return magic === 0x46546c67;
}

async function fetchAndValidateGlbBuffer(
  spec: CharacterGlbSpec,
  onProgress?: (pct: number) => void,
): Promise<ArrayBuffer> {
  const url = resolveCharacterGlbUrl(spec.fileName);
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-cache' });
  } catch (err) {
    throw new MissingGlbAssetError(
      spec.fileName,
      url,
      err instanceof Error ? err.message : 'Network error',
    );
  }

  if (!res.ok) {
    throw new MissingGlbAssetError(spec.fileName, url, `HTTP ${res.status}`);
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (/text\/html|application\/xhtml/i.test(contentType)) {
    throw new MissingGlbAssetError(
      spec.fileName,
      url,
      'Server returned HTML fallback (model file not found in public/assets/characters/)',
    );
  }

  const totalHeader = res.headers.get('content-length');
  const totalBytes = totalHeader ? parseInt(totalHeader, 10) : 0;

  if (res.body && totalBytes > 0 && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        onProgress(Math.min(99, Math.round((received / totalBytes) * 100)));
      }
    }

    const merged = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    if (!hasValidGlbMagicHeader(merged.buffer)) {
      throw new MissingGlbAssetError(spec.fileName, url, 'Invalid or non-GLB binary header');
    }
    onProgress(100);
    return merged.buffer;
  }

  const buffer = await res.arrayBuffer();
  if (!hasValidGlbMagicHeader(buffer)) {
    throw new MissingGlbAssetError(spec.fileName, url, 'Invalid or non-GLB binary header');
  }
  onProgress?.(100);
  return buffer;
}

/**
 * Normalizes orientation (handles Z-up GLB exports cleanly), uniform scale, ground pivot (y = 0),
 * missing vertex normals, shadows, and PBR vertexColor/texture settings.
 */
function normalizeGlbScene(sceneRoot: THREE.Group, spec: CharacterGlbSpec): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `glb_actor_${spec.id}`;

  // Detect Z-up exports (e.g. Blender/trimesh where height spans Z instead of Y)
  sceneRoot.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(sceneRoot);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  if (rawSize.z > rawSize.y * 1.4) {
    sceneRoot.rotation.x = -Math.PI / 2;
  }

  // Re-measure upright bounds and ground bottom-center at (0, 0, 0)
  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeHeight = size.y > 0.001 ? size.y : 1.0;
  const uniformScale = spec.targetHeight / safeHeight;

  sceneRoot.scale.multiplyScalar(uniformScale);
  sceneRoot.position.x -= center.x * uniformScale;
  sceneRoot.position.z -= center.z * uniformScale;
  sceneRoot.position.y -= box.min.y * uniformScale;
  if (spec.rotationOffsetY) {
    sceneRoot.rotation.y += spec.rotationOffsetY;
  }

  sceneRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    if (mesh.geometry && !mesh.geometry.attributes.normal) {
      mesh.geometry.computeVertexNormals();
    }

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;

    const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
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
      if (std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        std.emissiveMap.needsUpdate = true;
      }
      if (typeof std.roughness === 'number' && std.roughness > 0.92) {
        std.roughness = 0.65;
      }
      if (typeof std.envMapIntensity === 'number') {
        std.envMapIntensity = 0.9;
      }
      std.needsUpdate = true;
    });
  });

  wrapper.add(sceneRoot);
  return wrapper;
}

export async function loadCharacterGLB(
  spec: CharacterGlbSpec,
  onProgress?: (pct: number) => void,
): Promise<LoadedCharacterInstance> {
  const url = resolveCharacterGlbUrl(spec.fileName);

  let templatePromise = templateCache.get(url);
  if (!templatePromise) {
    templatePromise = (async () => {
      const buffer = await fetchAndValidateGlbBuffer(spec, onProgress);
      const gltf = await gltfLoader.parseAsync(buffer, CHARACTER_ASSET_BASE_PATH);
      return { gltf, byteLength: buffer.byteLength };
    })().catch((err) => {
      templateCache.delete(url);
      throw err;
    });
    templateCache.set(url, templatePromise);
  } else {
    onProgress?.(100);
  }

  const { gltf } = await templatePromise;
  const cloned = cloneSkinnedScene(gltf.scene) as THREE.Group;
  const normalizedScene = normalizeGlbScene(cloned, spec);
  const animations = gltf.animations.map((clip) => clip.clone());
  const animator = new GlbAnimationController(normalizedScene, animations);

  return {
    scene: normalizedScene,
    animations,
    animator,
    spec,
  };
}

export async function auditAllCharacterGlbs(
  specs: CharacterGlbSpec[] = PURNIMA_CHARACTER_MODELS,
  onItemChecked?: (completed: number, total: number) => void,
): Promise<GlbAuditResult[]> {
  const results: GlbAuditResult[] = [];
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const url = resolveCharacterGlbUrl(spec.fileName);
    try {
      const buf = await fetchAndValidateGlbBuffer(spec);
      results.push({ spec, url, exists: true, byteLength: buf.byteLength });
    } catch (err) {
      results.push({
        spec,
        url,
        exists: false,
        byteLength: 0,
        error: err instanceof Error ? err.message : 'Missing GLB asset',
      });
    }
    onItemChecked?.(i + 1, specs.length);
  }
  return results;
}
