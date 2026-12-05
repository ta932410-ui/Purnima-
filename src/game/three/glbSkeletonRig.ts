import * as THREE from 'three';
import { CharacterGlbSpec } from '../../data/characterModels';
import { applyCharacterPbrMaterials, ensureMeshUvAndNormals } from './glbTextures';

export interface RiggedGlbResult {
  rootGroup: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: Record<string, THREE.Bone>;
  clips: THREE.AnimationClip[];
  rightHandSocket: THREE.Object3D;
  leftHandSocket: THREE.Object3D;
  hasNativeWeaponMesh: boolean;
  hasDualEyes: boolean;
  uvsGeneratedCount: number;
  embeddedTextureCount: number;
  synthesizedTextureCount: number;
}

type AnatomicalBoneId =
  | 'Hips'
  | 'Chest'
  | 'NeckHead'
  | 'L_Shoulder'
  | 'L_Elbow'
  | 'L_Wrist'
  | 'R_Shoulder'
  | 'R_Elbow'
  | 'R_Wrist'
  | 'L_Hip'
  | 'L_Knee'
  | 'L_Ankle'
  | 'R_Hip'
  | 'R_Knee'
  | 'R_Ankle'
  | string;

interface MeshClassification {
  boneId: AnatomicalBoneId;
  semanticName: string;
  isEye: boolean;
  isWeapon: boolean;
}

function classifyMeshAndBone(
  rawName: string,
  box: THREE.Box3,
  targetHeight: number,
): MeshClassification {
  const n = rawName.toLowerCase();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const H = Math.max(0.5, targetHeight);
  const ny = center.y / H;
  const ax = Math.abs(center.x) / H;
  const maxDim = Math.max(size.x, size.y, size.z) / H;

  // 1. Spider cryptid legs (tunnel_arachnid)
  const spiderMatch = n.match(/spiderleg(\d+)_(a|b)/i);
  if (spiderMatch) {
    const idx = spiderMatch[1];
    const seg = spiderMatch[2].toUpperCase();
    return {
      boneId: seg === 'A' ? `SpiderCoxa_${idx}` : `SpiderKnee_${idx}`,
      semanticName: rawName,
      isEye: false,
      isWeapon: false,
    };
  }

  // 2. Native weapon / staff meshes
  if (
    n.includes('staff') ||
    n.includes('scythe') ||
    n.includes('halberd') ||
    n.includes('sword') ||
    n.includes('weapon') ||
    n.includes('toy')
  ) {
    const isLeft = n.startsWith('l_') || center.x < -0.04 * H;
    return {
      boneId: isLeft ? 'L_Wrist' : 'R_Wrist',
      semanticName: rawName,
      isEye: false,
      isWeapon: true,
    };
  }

  // 3. Explicit node names (lowercase GLB set)
  if (n.includes('eye')) {
    return { boneId: 'NeckHead', semanticName: 'Eye', isEye: true, isWeapon: false };
  }
  if (
    n.includes('head') ||
    n.includes('neck') ||
    n.includes('hair') ||
    n.includes('beard') ||
    n.includes('horn') ||
    n.includes('hood') ||
    n.includes('veil')
  ) {
    const isLongBackHair = n.includes('hair_back') && ny < 0.72;
    return {
      boneId: isLongBackHair ? 'Chest' : 'NeckHead',
      semanticName: rawName,
      isEye: false,
      isWeapon: false,
    };
  }
  if (n.includes('l_upperarm')) return { boneId: 'L_Shoulder', semanticName: 'L_UpperArm', isEye: false, isWeapon: false };
  if (n.includes('l_forearm')) return { boneId: 'L_Elbow', semanticName: 'L_Forearm', isEye: false, isWeapon: false };
  if (n.includes('l_hand')) return { boneId: 'L_Wrist', semanticName: 'L_Hand', isEye: false, isWeapon: false };
  if (n.includes('r_upperarm')) return { boneId: 'R_Shoulder', semanticName: 'R_UpperArm', isEye: false, isWeapon: false };
  if (n.includes('r_forearm')) return { boneId: 'R_Elbow', semanticName: 'R_Forearm', isEye: false, isWeapon: false };
  if (n.includes('r_hand')) return { boneId: 'R_Wrist', semanticName: 'R_Hand', isEye: false, isWeapon: false };
  if (n.includes('l_thigh')) return { boneId: 'L_Hip', semanticName: 'L_Thigh', isEye: false, isWeapon: false };
  if (n.includes('l_shin')) return { boneId: 'L_Knee', semanticName: 'L_Shin', isEye: false, isWeapon: false };
  if (n.includes('l_boot')) return { boneId: 'L_Ankle', semanticName: 'L_Boot', isEye: false, isWeapon: false };
  if (n.includes('r_thigh')) return { boneId: 'R_Hip', semanticName: 'R_Thigh', isEye: false, isWeapon: false };
  if (n.includes('r_shin')) return { boneId: 'R_Knee', semanticName: 'R_Shin', isEye: false, isWeapon: false };
  if (n.includes('r_boot')) return { boneId: 'R_Ankle', semanticName: 'R_Boot', isEye: false, isWeapon: false };
  if (n.includes('pelvis') || n.includes('abdomen') || n.includes('skirt')) {
    return { boneId: 'Hips', semanticName: rawName, isEye: false, isWeapon: false };
  }
  if (
    n.includes('torso') ||
    n.includes('backpack') ||
    n.includes('cape') ||
    n.includes('collar') ||
    n.includes('pendant') ||
    n.includes('shoulderarmor') ||
    n.includes('rib') ||
    n.includes('shroud') ||
    n.includes('bodice') ||
    n.includes('clothtear') ||
    n.includes('extraspine')
  ) {
    return { boneId: 'Chest', semanticName: rawName, isEye: false, isWeapon: false };
  }

  // 4. Spatial bounding-box classification for indexed GLB parts (e.g. Aarav_0..20, Moon_Mother_0..25)
  // Eyes: tiny spheres on upper front of skull
  if (ny > 0.78 && maxDim < 0.08 && center.z > 0.04 * H) {
    return { boneId: 'NeckHead', semanticName: 'Eye', isEye: true, isWeapon: false };
  }

  // Head / Hair / Horns / Hats
  if (ny >= 0.78 && ax < 0.18 && size.x < 0.34 * H) {
    const isHairStrand = maxDim > 0.16 && size.x < 0.12 * H;
    return {
      boneId: 'NeckHead',
      semanticName: isHairStrand ? 'Hair' : 'Head',
      isEye: false,
      isWeapon: false,
    };
  }

  // Veils / Tall headwear behind head
  if (ny >= 0.72 && center.z < -0.02 * H && ax < 0.20) {
    return { boneId: 'NeckHead', semanticName: 'Hood', isEye: false, isWeapon: false };
  }

  // Arms (outer lateral bands in upper half of body)
  const isSideLeft = center.x < 0;
  if (ax > 0.105 && ny >= 0.36 && ny <= 0.82 && size.x < 0.20 * H) {
    if (ny < 0.45) {
      return {
        boneId: isSideLeft ? 'L_Wrist' : 'R_Wrist',
        semanticName: isSideLeft ? 'L_Hand' : 'R_Hand',
        isEye: false,
        isWeapon: false,
      };
    }
    if (ny < 0.62) {
      return {
        boneId: isSideLeft ? 'L_Elbow' : 'R_Elbow',
        semanticName: isSideLeft ? 'L_Forearm' : 'R_Forearm',
        isEye: false,
        isWeapon: false,
      };
    }
    return {
      boneId: isSideLeft ? 'L_Shoulder' : 'R_Shoulder',
      semanticName: isSideLeft ? 'L_UpperArm' : 'R_UpperArm',
      isEye: false,
      isWeapon: false,
    };
  }

  // Legs (left/right lower columns; exclude wide robes/skirts)
  if (ny < 0.42 && ax > 0.035 && ax < 0.20 && size.x < 0.22 * H) {
    if (ny < 0.095) {
      return {
        boneId: isSideLeft ? 'L_Ankle' : 'R_Ankle',
        semanticName: isSideLeft ? 'L_Boot' : 'R_Boot',
        isEye: false,
        isWeapon: false,
      };
    }
    if (ny < 0.225) {
      return {
        boneId: isSideLeft ? 'L_Knee' : 'R_Knee',
        semanticName: isSideLeft ? 'L_Shin' : 'R_Shin',
        isEye: false,
        isWeapon: false,
      };
    }
    return {
      boneId: isSideLeft ? 'L_Hip' : 'R_Hip',
      semanticName: isSideLeft ? 'L_Thigh' : 'R_Thigh',
      isEye: false,
      isWeapon: false,
    };
  }

  // Lower pelvis / flowing gown / robe hem
  if (ny < 0.48) {
    return {
      boneId: 'Hips',
      semanticName: size.x > 0.36 * H ? 'Torso_Skirt' : 'Pelvis',
      isEye: false,
      isWeapon: false,
    };
  }

  return {
    boneId: 'Chest',
    semanticName: 'Torso',
    isEye: false,
    isWeapon: false,
  };
}

function flipGeometryWinding(geo: THREE.BufferGeometry): void {
  const index = geo.getIndex();
  if (index) {
    const arr = index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  } else {
    const pos = geo.attributes.position;
    if (pos) {
      for (let i = 0; i < pos.count; i += 3) {
        const x1 = pos.getX(i + 1);
        const y1 = pos.getY(i + 1);
        const z1 = pos.getZ(i + 1);
        pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
        pos.setXYZ(i + 2, x1, y1, z1);
      }
      pos.needsUpdate = true;
    }
  }
  geo.computeVertexNormals();
}

function makeEulerTrack(
  boneName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const values: number[] = [];
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

function makeVectorTrack(
  boneName: string,
  times: number[],
  positions: Array<[number, number, number]>,
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values);
}

function generateSkeletalAnimationClips(
  targetHeight: number,
  bones: Record<string, THREE.Bone>,
  hasSpiderLegs: boolean,
): THREE.AnimationClip[] {
  const H = targetHeight;
  const hipBaseY = H * 0.48;
  const clips: THREE.AnimationClip[] = [];

  // 1. IDLE (2.4s smooth breathing, subtle weight shift & scanning)
  {
    const t = [0, 0.6, 1.2, 1.8, 2.4];
    const tracks: THREE.KeyframeTrack[] = [
      makeVectorTrack('Hips', t, [
        [0, hipBaseY, 0],
        [0, hipBaseY + 0.008 * H, 0],
        [0, hipBaseY, 0],
        [0, hipBaseY - 0.006 * H, 0],
        [0, hipBaseY, 0],
      ]),
      makeEulerTrack('Chest', t, [
        [0.02, 0, 0],
        [0.05, 0.02, 0],
        [0.02, 0, 0],
        [0.04, -0.02, 0],
        [0.02, 0, 0],
      ]),
      makeEulerTrack('NeckHead', t, [
        [0, -0.08, 0],
        [-0.03, 0.04, 0.02],
        [0.01, 0.10, 0],
        [-0.02, -0.03, -0.02],
        [0, -0.08, 0],
      ]),
      makeEulerTrack('L_Shoulder', t, [
        [0.04, 0, 0.04],
        [0.08, 0, 0.06],
        [0.04, 0, 0.04],
        [0.01, 0, 0.03],
        [0.04, 0, 0.04],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [-0.14, 0, -0.05],
        [-0.18, 0, -0.07],
        [-0.14, 0, -0.05],
        [-0.11, 0, -0.04],
        [-0.14, 0, -0.05],
      ]),
      makeEulerTrack('R_Elbow', t, [
        [-0.38, 0, 0],
        [-0.42, 0, 0],
        [-0.38, 0, 0],
        [-0.35, 0, 0],
        [-0.38, 0, 0],
      ]),
    ];
    clips.push(new THREE.AnimationClip('idle', 2.4, tracks));
  }

  // 2. WALK (1.0s full left-right gait cycle with articulated thigh/knee/ankle flexion)
  {
    const t = [0, 0.25, 0.5, 0.75, 1.0];
    const tracks: THREE.KeyframeTrack[] = [
      makeVectorTrack('Hips', t, [
        [0, hipBaseY + 0.014 * H, 0],
        [0, hipBaseY - 0.008 * H, 0],
        [0, hipBaseY + 0.014 * H, 0],
        [0, hipBaseY - 0.008 * H, 0],
        [0, hipBaseY + 0.014 * H, 0],
      ]),
      makeEulerTrack('Hips', t, [
        [0.04, -0.05, 0.02],
        [0.04, 0, -0.02],
        [0.04, 0.05, -0.02],
        [0.04, 0, 0.02],
        [0.04, -0.05, 0.02],
      ]),
      makeEulerTrack('Chest', t, [
        [0.05, 0.06, -0.02],
        [0.06, 0, 0],
        [0.05, -0.06, 0.02],
        [0.06, 0, 0],
        [0.05, 0.06, -0.02],
      ]),
      makeEulerTrack('NeckHead', t, [
        [-0.03, -0.03, 0],
        [-0.04, 0, 0],
        [-0.03, 0.03, 0],
        [-0.04, 0, 0],
        [-0.03, -0.03, 0],
      ]),
      // Forward leg swing is -X rotation in (+Z forward, +Y up) right-handed space!
      makeEulerTrack('L_Hip', t, [
        [-0.48, 0, 0],
        [-0.04, 0, 0],
        [0.44, 0, 0],
        [-0.22, 0, 0],
        [-0.48, 0, 0],
      ]),
      // Knee bends backward (+X rotation)
      makeEulerTrack('L_Knee', t, [
        [0.12, 0, 0],
        [0.14, 0, 0],
        [0.32, 0, 0],
        [0.68, 0, 0],
        [0.12, 0, 0],
      ]),
      makeEulerTrack('L_Ankle', t, [
        [0.12, 0, 0],
        [-0.04, 0, 0],
        [-0.26, 0, 0],
        [-0.14, 0, 0],
        [0.12, 0, 0],
      ]),
      makeEulerTrack('R_Hip', t, [
        [0.44, 0, 0],
        [-0.22, 0, 0],
        [-0.48, 0, 0],
        [-0.04, 0, 0],
        [0.44, 0, 0],
      ]),
      makeEulerTrack('R_Knee', t, [
        [0.32, 0, 0],
        [0.68, 0, 0],
        [0.12, 0, 0],
        [0.14, 0, 0],
        [0.32, 0, 0],
      ]),
      makeEulerTrack('R_Ankle', t, [
        [-0.26, 0, 0],
        [-0.14, 0, 0],
        [0.12, 0, 0],
        [-0.04, 0, 0],
        [-0.26, 0, 0],
      ]),
      // Counter-swinging arms
      makeEulerTrack('L_Shoulder', t, [
        [0.38, 0, 0.05],
        [0.04, 0, 0.04],
        [-0.36, 0, 0.05],
        [0.04, 0, 0.04],
        [0.38, 0, 0.05],
      ]),
      makeEulerTrack('L_Elbow', t, [
        [-0.25, 0, 0],
        [-0.32, 0, 0],
        [-0.44, 0, 0],
        [-0.32, 0, 0],
        [-0.25, 0, 0],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [-0.42, 0, -0.05],
        [-0.12, 0, -0.04],
        [0.24, 0, -0.05],
        [-0.12, 0, -0.04],
        [-0.42, 0, -0.05],
      ]),
      makeEulerTrack('R_Elbow', t, [
        [-0.52, 0, 0],
        [-0.42, 0, 0],
        [-0.34, 0, 0],
        [-0.42, 0, 0],
        [-0.52, 0, 0],
      ]),
    ];

    if (hasSpiderLegs) {
      Object.keys(bones).forEach((bName) => {
        const coxaMatch = bName.match(/^SpiderCoxa_(\d+)$/);
        if (coxaMatch) {
          const idx = parseInt(coxaMatch[1], 10);
          const phase = idx % 2 === 0 ? 1 : -1;
          tracks.push(
            makeEulerTrack(bName, t, [
              [0.22 * phase, 0.25 * phase, 0],
              [0, 0, 0],
              [-0.22 * phase, -0.25 * phase, 0],
              [0, 0, 0],
              [0.22 * phase, 0.25 * phase, 0],
            ]),
          );
        }
        const kneeMatch = bName.match(/^SpiderKnee_(\d+)$/);
        if (kneeMatch) {
          const idx = parseInt(kneeMatch[1], 10);
          const phase = idx % 2 === 0 ? 1 : -1;
          tracks.push(
            makeEulerTrack(bName, t, [
              [0.3 * phase, 0, 0],
              [0.08, 0, 0],
              [-0.18 * phase, 0, 0],
              [0.08, 0, 0],
              [0.3 * phase, 0, 0],
            ]),
          );
        }
      });
    }
    clips.push(new THREE.AnimationClip('walk', 1.0, tracks));
  }

  // 3. RUN (0.64s high-energy sprint cycle)
  {
    const t = [0, 0.16, 0.32, 0.48, 0.64];
    const tracks: THREE.KeyframeTrack[] = [
      makeVectorTrack('Hips', t, [
        [0, hipBaseY + 0.032 * H, 0],
        [0, hipBaseY - 0.015 * H, 0],
        [0, hipBaseY + 0.032 * H, 0],
        [0, hipBaseY - 0.015 * H, 0],
        [0, hipBaseY + 0.032 * H, 0],
      ]),
      makeEulerTrack('Hips', t, [
        [0.14, -0.09, 0.03],
        [0.12, 0, 0],
        [0.14, 0.09, -0.03],
        [0.12, 0, 0],
        [0.14, -0.09, 0.03],
      ]),
      makeEulerTrack('Chest', t, [
        [0.12, 0.11, -0.03],
        [0.14, 0, 0],
        [0.12, -0.11, 0.03],
        [0.14, 0, 0],
        [0.12, 0.11, -0.03],
      ]),
      makeEulerTrack('NeckHead', t, [
        [-0.18, -0.04, 0],
        [-0.2, 0, 0],
        [-0.18, 0.04, 0],
        [-0.2, 0, 0],
        [-0.18, -0.04, 0],
      ]),
      makeEulerTrack('L_Hip', t, [
        [-0.86, 0, 0],
        [0.08, 0, 0],
        [0.72, 0, 0],
        [-0.45, 0, 0],
        [-0.86, 0, 0],
      ]),
      makeEulerTrack('L_Knee', t, [
        [0.24, 0, 0],
        [0.2, 0, 0],
        [0.64, 0, 0],
        [1.15, 0, 0],
        [0.24, 0, 0],
      ]),
      makeEulerTrack('L_Ankle', t, [
        [0.2, 0, 0],
        [-0.1, 0, 0],
        [-0.4, 0, 0],
        [-0.2, 0, 0],
        [0.2, 0, 0],
      ]),
      makeEulerTrack('R_Hip', t, [
        [0.72, 0, 0],
        [-0.45, 0, 0],
        [-0.86, 0, 0],
        [0.08, 0, 0],
        [0.72, 0, 0],
      ]),
      makeEulerTrack('R_Knee', t, [
        [0.64, 0, 0],
        [1.15, 0, 0],
        [0.24, 0, 0],
        [0.2, 0, 0],
        [0.64, 0, 0],
      ]),
      makeEulerTrack('R_Ankle', t, [
        [-0.4, 0, 0],
        [-0.2, 0, 0],
        [0.2, 0, 0],
        [-0.1, 0, 0],
        [-0.4, 0, 0],
      ]),
      makeEulerTrack('L_Shoulder', t, [
        [0.68, 0, 0.07],
        [0.05, 0, 0.05],
        [-0.68, 0, 0.07],
        [0.05, 0, 0.05],
        [0.68, 0, 0.07],
      ]),
      makeEulerTrack('L_Elbow', t, [
        [-0.82, 0, 0],
        [-0.95, 0, 0],
        [-1.08, 0, 0],
        [-0.95, 0, 0],
        [-0.82, 0, 0],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [-0.74, 0, -0.07],
        [-0.08, 0, -0.05],
        [0.54, 0, -0.07],
        [-0.08, 0, -0.05],
        [-0.74, 0, -0.07],
      ]),
      makeEulerTrack('R_Elbow', t, [
        [-1.04, 0, 0],
        [-0.92, 0, 0],
        [-0.82, 0, 0],
        [-0.92, 0, 0],
        [-1.04, 0, 0],
      ]),
    ];
    clips.push(new THREE.AnimationClip('run', 0.64, tracks));
  }

  // 4. ATTACK (0.5s windup & heavy forward weapon slash)
  {
    const t = [0, 0.14, 0.28, 0.5];
    const tracks: THREE.KeyframeTrack[] = [
      makeEulerTrack('Chest', t, [
        [0, 0, 0],
        [-0.12, 0.28, 0],
        [0.28, -0.34, 0],
        [0, 0, 0],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [-0.3, 0, -0.06],
        [-1.65, -0.25, -0.25],
        [-0.15, 0.25, -0.05],
        [-0.3, 0, -0.06],
      ]),
      makeEulerTrack('R_Elbow', t, [
        [-0.5, 0, 0],
        [-0.95, 0, 0],
        [-0.2, 0, 0],
        [-0.5, 0, 0],
      ]),
      makeEulerTrack('L_Shoulder', t, [
        [0.1, 0, 0.05],
        [-0.5, 0, 0.12],
        [0.45, 0, 0.08],
        [0.1, 0, 0.05],
      ]),
    ];
    clips.push(new THREE.AnimationClip('attack', 0.5, tracks));
  }

  // 5. HIT / STAGGER (0.45s recoil)
  {
    const t = [0, 0.12, 0.3, 0.45];
    const tracks: THREE.KeyframeTrack[] = [
      makeEulerTrack('Chest', t, [
        [0, 0, 0],
        [-0.32, 0.12, -0.08],
        [-0.14, -0.06, 0.04],
        [0, 0, 0],
      ]),
      makeEulerTrack('NeckHead', t, [
        [0, 0, 0],
        [-0.25, -0.15, 0],
        [-0.08, 0.05, 0],
        [0, 0, 0],
      ]),
      makeEulerTrack('L_Shoulder', t, [
        [0, 0, 0.05],
        [-0.65, 0, 0.22],
        [-0.25, 0, 0.1],
        [0, 0, 0.05],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [0, 0, -0.05],
        [-0.55, 0, -0.22],
        [-0.2, 0, -0.1],
        [0, 0, -0.05],
      ]),
    ];
    clips.push(new THREE.AnimationClip('hit', 0.45, tracks));
  }

  // 6. CROUCH (1.0s stealth stance)
  {
    const t = [0, 0.5, 1.0];
    const crouchY = hipBaseY * 0.72;
    const tracks: THREE.KeyframeTrack[] = [
      makeVectorTrack('Hips', t, [
        [0, crouchY, 0],
        [0, crouchY - 0.008 * H, 0],
        [0, crouchY, 0],
      ]),
      makeEulerTrack('Chest', t, [
        [0.24, 0, 0],
        [0.26, 0.02, 0],
        [0.24, 0, 0],
      ]),
      makeEulerTrack('L_Hip', t, [
        [-0.78, 0, 0],
        [-0.8, 0, 0],
        [-0.78, 0, 0],
      ]),
      makeEulerTrack('L_Knee', t, [
        [1.22, 0, 0],
        [1.24, 0, 0],
        [1.22, 0, 0],
      ]),
      makeEulerTrack('R_Hip', t, [
        [-0.62, 0, 0],
        [-0.64, 0, 0],
        [-0.62, 0, 0],
      ]),
      makeEulerTrack('R_Knee', t, [
        [1.05, 0, 0],
        [1.07, 0, 0],
        [1.05, 0, 0],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [-0.58, 0, -0.05],
        [-0.62, 0, -0.06],
        [-0.58, 0, -0.05],
      ]),
    ];
    clips.push(new THREE.AnimationClip('crouch', 1.0, tracks));
  }

  // 7. JUMP (0.65s airborne pose)
  {
    const t = [0, 0.3, 0.65];
    const tracks: THREE.KeyframeTrack[] = [
      makeVectorTrack('Hips', t, [
        [0, hipBaseY + 0.04 * H, 0],
        [0, hipBaseY + 0.08 * H, 0],
        [0, hipBaseY + 0.02 * H, 0],
      ]),
      makeEulerTrack('L_Hip', t, [
        [-0.52, 0, 0],
        [-0.68, 0, 0],
        [-0.38, 0, 0],
      ]),
      makeEulerTrack('L_Knee', t, [
        [0.85, 0, 0],
        [1.05, 0, 0],
        [0.55, 0, 0],
      ]),
      makeEulerTrack('R_Hip', t, [
        [0.24, 0, 0],
        [-0.25, 0, 0],
        [0.12, 0, 0],
      ]),
      makeEulerTrack('R_Knee', t, [
        [0.45, 0, 0],
        [0.75, 0, 0],
        [0.35, 0, 0],
      ]),
      makeEulerTrack('L_Shoulder', t, [
        [-0.65, 0, 0.2],
        [-0.95, 0, 0.25],
        [-0.45, 0, 0.15],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [-0.75, 0, -0.2],
        [-1.05, 0, -0.25],
        [-0.55, 0, -0.15],
      ]),
    ];
    clips.push(new THREE.AnimationClip('jump', 0.65, tracks));
  }

  // 8. DEATH (0.75s collapse onto ground)
  {
    const t = [0, 0.35, 0.75];
    const tracks: THREE.KeyframeTrack[] = [
      makeVectorTrack('Hips', t, [
        [0, hipBaseY, 0],
        [0, hipBaseY * 0.55, 0],
        [0, H * 0.12, 0],
      ]),
      makeEulerTrack('Hips', t, [
        [0, 0, 0],
        [-0.75, 0.1, 0.08],
        [-Math.PI / 2, 0.18, 0.12],
      ]),
      makeEulerTrack('L_Shoulder', t, [
        [0, 0, 0.05],
        [-0.4, 0, 0.35],
        [-0.7, 0, 0.55],
      ]),
      makeEulerTrack('R_Shoulder', t, [
        [0, 0, -0.05],
        [-0.3, 0, -0.35],
        [-0.6, 0, -0.55],
      ]),
    ];
    clips.push(new THREE.AnimationClip('death', 0.75, tracks));
  }

  return clips;
}

export function buildHierarchicalRigFromGlb(
  clonedScene: THREE.Group,
  spec: CharacterGlbSpec,
  existingClips: THREE.AnimationClip[],
): RiggedGlbResult {
  const rootGroup = new THREE.Group();
  rootGroup.name = `glb_rig_${spec.id}`;

  // 1. Normalize Z-up orientation & target height across all child meshes
  clonedScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(clonedScene);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  if (rawSize.z > rawSize.y * 1.35) {
    clonedScene.rotation.x = -Math.PI / 2;
  }

  clonedScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clonedScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeHeight = size.y > 0.001 ? size.y : 1.0;
  const uniformScale = spec.targetHeight / safeHeight;

  clonedScene.scale.multiplyScalar(uniformScale);
  clonedScene.position.x -= center.x * uniformScale;
  clonedScene.position.z -= center.z * uniformScale;
  clonedScene.position.y -= box.min.y * uniformScale;
  if (spec.rotationOffsetY) {
    clonedScene.rotation.y += spec.rotationOffsetY;
  }
  clonedScene.updateMatrixWorld(true);

  let uvsGeneratedCount = 0;
  let embeddedTextureCount = 0;
  let synthesizedTextureCount = 0;
  let hasNativeWeaponMesh = false;
  let hasSkinnedMesh = false;

  clonedScene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      hasSkinnedMesh = true;
    }
  });

  // Fast path if the GLB already contains genuine Skin + AnimationClips
  if (hasSkinnedMesh && existingClips.length > 0) {
    let eyeCount = 0;
    let rightHandBone: THREE.Object3D | null = null;
    let leftHandBone: THREE.Object3D | null = null;

    clonedScene.traverse((obj) => {
      const n = obj.name.toLowerCase();
      if ((obj as THREE.Bone).isBone) {
        if (!rightHandBone && (n.includes('r_hand') || n.includes('righthand') || n.includes('r_wrist'))) {
          rightHandBone = obj;
        }
        if (!leftHandBone && (n.includes('l_hand') || n.includes('lefthand') || n.includes('l_wrist'))) {
          leftHandBone = obj;
        }
      }
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      if (n.includes('eye')) eyeCount += 1;
      if (n.includes('staff') || n.includes('weapon') || n.includes('sword') || n.includes('scythe')) {
        hasNativeWeaponMesh = true;
      }
      if (ensureMeshUvAndNormals(mesh, obj.name)) uvsGeneratedCount += 1;
      const matStats = applyCharacterPbrMaterials(mesh, obj.name, spec);
      embeddedTextureCount += matStats.embeddedCount;
      synthesizedTextureCount += matStats.synthesizedCount;
    });

    const rightHandSocket = new THREE.Group();
    rightHandSocket.name = 'R_HandSocket';
    (rightHandBone ?? clonedScene).add(rightHandSocket);

    const leftHandSocket = new THREE.Group();
    leftHandSocket.name = 'L_HandSocket';
    (leftHandBone ?? clonedScene).add(leftHandSocket);

    rootGroup.add(clonedScene);
    const allBones: THREE.Bone[] = [];
    const boneMap: Record<string, THREE.Bone> = {};
    clonedScene.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        allBones.push(o as THREE.Bone);
        boneMap[o.name] = o as THREE.Bone;
      }
    });

    return {
      rootGroup,
      skeleton: new THREE.Skeleton(allBones),
      bones: boneMap,
      clips: existingClips,
      rightHandSocket,
      leftHandSocket,
      hasNativeWeaponMesh,
      hasDualEyes: eyeCount >= 2,
      uvsGeneratedCount,
      embeddedTextureCount,
      synthesizedTextureCount,
    };
  }

  // 2. Hierarchical Bone Skeleton Path for Multi-Part Static GLBs
  const H = spec.targetHeight;
  const bones: Record<string, THREE.Bone> = {};
  const createBone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    bones[name] = b;
    return b;
  };

  const hips = createBone('Hips', rootGroup, 0, H * 0.48, 0);
  const chest = createBone('Chest', hips, 0, H * 0.2, 0);
  createBone('NeckHead', chest, 0, H * 0.18, 0);

  const lShoulder = createBone('L_Shoulder', chest, -H * 0.18, H * 0.1, 0);
  const lElbow = createBone('L_Elbow', lShoulder, 0, -H * 0.15, 0);
  const lWrist = createBone('L_Wrist', lElbow, 0, -H * 0.13, 0);

  const rShoulder = createBone('R_Shoulder', chest, H * 0.18, H * 0.1, 0);
  const rElbow = createBone('R_Elbow', rShoulder, 0, -H * 0.15, 0);
  const rWrist = createBone('R_Wrist', rElbow, 0, -H * 0.13, 0);

  const lHip = createBone('L_Hip', hips, -H * 0.09, -H * 0.03, 0);
  const lKnee = createBone('L_Knee', lHip, 0, -H * 0.21, 0);
  createBone('L_Ankle', lKnee, 0, -H * 0.18, 0);

  const rHip = createBone('R_Hip', hips, H * 0.09, -H * 0.03, 0);
  const rKnee = createBone('R_Knee', rHip, 0, -H * 0.21, 0);
  createBone('R_Ankle', rKnee, 0, -H * 0.18, 0);

  rootGroup.updateMatrixWorld(true);

  const bakedMeshes: Array<{
    mesh: THREE.Mesh;
    classification: MeshClassification;
    worldCenter: THREE.Vector3;
  }> = [];
  const meshBox = new THREE.Box3();
  const spiderIndices = new Set<string>();

  clonedScene.traverse((obj) => {
    const src = obj as THREE.Mesh;
    if (!src.isMesh || !src.geometry) return;

    const bakedGeo = src.geometry.clone();
    bakedGeo.applyMatrix4(src.matrixWorld);
    bakedGeo.computeBoundingBox();
    meshBox.copy(bakedGeo.boundingBox!);

    const nodeName = obj.name || src.name || 'Part';
    const spiderMatch = nodeName.toLowerCase().match(/spiderleg(\d+)_/);
    if (spiderMatch) {
      spiderIndices.add(spiderMatch[1]);
    }

    const classification = classifyMeshAndBone(nodeName, meshBox, H);
    if (classification.isWeapon) {
      hasNativeWeaponMesh = true;
    }

    const bakedMesh = new THREE.Mesh(bakedGeo, src.material);
    bakedMesh.name = classification.semanticName;
    bakedMesh.castShadow = true;
    bakedMesh.receiveShadow = true;
    bakedMesh.frustumCulled = true;

    if (ensureMeshUvAndNormals(bakedMesh, classification.semanticName)) {
      uvsGeneratedCount += 1;
    }
    const matStats = applyCharacterPbrMaterials(bakedMesh, classification.semanticName, spec);
    embeddedTextureCount += matStats.embeddedCount;
    synthesizedTextureCount += matStats.synthesizedCount;

    const worldCenter = new THREE.Vector3();
    meshBox.getCenter(worldCenter);
    bakedMeshes.push({ mesh: bakedMesh, classification, worldCenter });
  });

  // Create dynamic spider leg bones if cryptid legs exist
  spiderIndices.forEach((idxStr) => {
    const legA = bakedMeshes.find((m) => m.classification.boneId === `SpiderCoxa_${idxStr}`);
    const origin = legA ? legA.worldCenter : new THREE.Vector3(0, H * 0.35, 0);
    const coxa = createBone(
      `SpiderCoxa_${idxStr}`,
      hips,
      origin.x * 0.45,
      origin.y - hips.position.y,
      origin.z * 0.45,
    );
    createBone(`SpiderKnee_${idxStr}`, coxa, origin.x * 0.45, -H * 0.08, origin.z * 0.45);
  });

  rootGroup.updateMatrixWorld(true);

  // Mirror single-eye meshes (e.g. lowercase pack has one +X Eye mesh) so every actor has dual eyes
  const eyeEntries = bakedMeshes.filter((e) => e.classification.isEye);
  let eyeCount = eyeEntries.length;
  if (eyeCount === 1) {
    const srcEye = eyeEntries[0];
    const mirroredGeo = srcEye.mesh.geometry.clone();
    mirroredGeo.scale(-1, 1, 1);
    flipGeometryWinding(mirroredGeo);
    const mirroredMat = Array.isArray(srcEye.mesh.material)
      ? srcEye.mesh.material.map((m) => m.clone())
      : srcEye.mesh.material.clone();
    const mirroredEye = new THREE.Mesh(mirroredGeo, mirroredMat);
    mirroredEye.name = 'Eye_Mirrored';
    mirroredEye.castShadow = true;
    mirroredEye.receiveShadow = true;
    bakedMeshes.push({
      mesh: mirroredEye,
      classification: { ...srcEye.classification },
      worldCenter: new THREE.Vector3(-srcEye.worldCenter.x, srcEye.worldCenter.y, srcEye.worldCenter.z),
    });
    eyeCount = 2;
  }

  // Transform baked world vertices into each bone's local coordinate frame & parent cleanly
  const invBoneMat = new THREE.Matrix4();
  for (const entry of bakedMeshes) {
    const targetBone = bones[entry.classification.boneId] ?? bones.Chest;
    invBoneMat.copy(targetBone.matrixWorld).invert();
    entry.mesh.geometry.applyMatrix4(invBoneMat);
    entry.mesh.geometry.computeBoundingBox();
    entry.mesh.geometry.computeBoundingSphere();
    targetBone.add(entry.mesh);
  }

  // Hand Sockets oriented for weapon & flashlight attachments
  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'R_HandSocket';
  rightHandSocket.position.set(0, -H * 0.03, H * 0.03);
  rWrist.add(rightHandSocket);

  const leftHandSocket = new THREE.Group();
  leftHandSocket.name = 'L_HandSocket';
  leftHandSocket.position.set(0, -H * 0.03, H * 0.03);
  lWrist.add(leftHandSocket);

  const boneList = Object.values(bones);
  const skeleton = new THREE.Skeleton(boneList);
  const clips =
    existingClips.length > 0
      ? existingClips
      : generateSkeletalAnimationClips(H, bones, spiderIndices.size > 0);

  return {
    rootGroup,
    skeleton,
    bones,
    clips,
    rightHandSocket,
    leftHandSocket,
    hasNativeWeaponMesh,
    hasDualEyes: eyeCount >= 2,
    uvsGeneratedCount,
    embeddedTextureCount,
    synthesizedTextureCount,
  };
}
