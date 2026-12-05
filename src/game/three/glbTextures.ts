import * as THREE from 'three';
import { CharacterGlbSpec } from '../../data/characterModels';

export type SemanticPartKind =
  | 'skin_face'
  | 'skin_limb'
  | 'eye'
  | 'hair'
  | 'cloth_torso'
  | 'cloth_pants'
  | 'boot_leather'
  | 'backpack_leather'
  | 'bone_armor'
  | 'wood_staff'
  | 'arachnid_chitin';

const textureCache = new Map<string, THREE.CanvasTexture>();
const normalTextureCache = new Map<string, THREE.CanvasTexture>();

export function classifyNodePart(nodeName: string, spec: CharacterGlbSpec): SemanticPartKind {
  const n = nodeName.toLowerCase();
  if (n.includes('eye')) return 'eye';
  if (n.includes('hair') || n.includes('beard')) return 'hair';
  if (n.includes('head')) return 'skin_face';
  if (n.includes('neck') || n.includes('hand')) return 'skin_limb';
  if (n.includes('boot')) return 'boot_leather';
  if (n.includes('backpack') || n.includes('pendant')) return 'backpack_leather';
  if (n.includes('staff')) return 'wood_staff';
  if (n.includes('armor') || n.includes('horn') || n.includes('rib')) return 'bone_armor';
  if (n.includes('spider') || n.includes('abdomen')) return 'arachnid_chitin';
  if (n.includes('thigh') || n.includes('shin') || n.includes('pelvis')) {
    return spec.category === 'cryptid' ? 'arachnid_chitin' : 'cloth_pants';
  }
  return 'cloth_torso';
}

function makeCanvasTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  srgb = true,
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function makeSubtleFabricNormalMap(key: string): THREE.CanvasTexture {
  const existing = normalTextureCache.get(key);
  if (existing) return existing;

  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const n = ((x * 37 + y * 91) % 24) - 12;
      const r = 128 + n;
      const g = 128 + (((x * 53 - y * 29) % 20) - 10);
      ctx.fillStyle = `rgb(${r},${g},255)`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  normalTextureCache.set(key, tex);
  return tex;
}

function hexToCss(hex: number, mul = 1.0): string {
  const c = new THREE.Color(hex).multiplyScalar(mul);
  return `rgb(${Math.min(255, Math.round(c.r * 255))},${Math.min(255, Math.round(c.g * 255))},${Math.min(255, Math.round(c.b * 255))})`;
}

export function getSemanticPartTexture(
  part: SemanticPartKind,
  spec: CharacterGlbSpec,
  baseHex: number,
): THREE.CanvasTexture {
  const key = `${spec.id}_${part}_${baseHex.toString(16)}`;
  return makeCanvasTexture(key, 256, (ctx, s) => {
    if (part === 'eye') {
      // Crisp sclera + detailed iris + pupil + highlight catchlight
      ctx.fillStyle = spec.category === 'playable' ? '#f3f1eb' : '#1b0d10';
      ctx.fillRect(0, 0, s, s);
      const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.04, s * 0.5, s * 0.5, s * 0.42);
      grad.addColorStop(0, '#070709');
      grad.addColorStop(0.28, '#0b0b0e');
      grad.addColorStop(0.32, hexToCss(spec.eyeColorHex ?? 0xef4444, 1.15));
      grad.addColorStop(0.7, hexToCss(spec.eyeColorHex ?? 0xef4444, 0.72));
      grad.addColorStop(0.84, spec.category === 'playable' ? '#e7e4dc' : '#12080a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(s * 0.4, s * 0.38, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (part === 'skin_face') {
      const base = hexToCss(baseHex, 1.05);
      const shade = hexToCss(baseHex, 0.82);
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, base);
      g.addColorStop(0.65, base);
      g.addColorStop(1, shade);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Warm skin pores & micro-variation
      for (let i = 0; i < 420; i++) {
        const px = (i * 73) % s;
        const py = (i * 139) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,235,215,0.06)';
        ctx.fillRect(px, py, 3, 3);
      }
      // Subtle jaw beard stubble / horror markings depending on character
      if (spec.playableId === 'aarav' || spec.playableId === 'elder') {
        ctx.fillStyle = 'rgba(18, 13, 12, 0.24)';
        ctx.fillRect(0, s * 0.64, s, s * 0.36);
      } else if (spec.category !== 'playable') {
        ctx.fillStyle = 'rgba(110, 12, 16, 0.28)';
        for (let i = 0; i < 18; i++) {
          ctx.fillRect((i * 29) % s, (i * 41) % s, 6, 22);
        }
      }
      return;
    }

    if (part === 'skin_limb') {
      ctx.fillStyle = hexToCss(baseHex, 1.0);
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 280; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,220,200,0.05)';
        ctx.fillRect((i * 59) % s, (i * 103) % s, 4, 2);
      }
      return;
    }

    if (part === 'hair') {
      ctx.fillStyle = hexToCss(spec.hairColorHex ?? 0x1f2937, 1.0);
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 0, 2, s);
      }
      return;
    }

    if (part === 'boot_leather' || part === 'backpack_leather') {
      ctx.fillStyle = hexToCss(baseHex, 1.0);
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 360; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.14)';
        ctx.fillRect((i * 47) % s, (i * 89) % s, 5, 3);
      }
      // Seam stitch lines
      ctx.strokeStyle = 'rgba(210, 175, 130, 0.32)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, s - 20, s - 20);
      return;
    }

    // Clothing / fabric weave / armor / chitin
    ctx.fillStyle = hexToCss(baseHex, 1.0);
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, y, s, 2);
    }
    for (let x = 0; x < s; x += 6) {
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, 0, 2, s);
    }
    if (part === 'cloth_torso' && spec.playableId === 'aarav') {
      // Denim center placket & grey inner shirt stripe hint
      ctx.fillStyle = 'rgba(155, 165, 178, 0.45)';
      ctx.fillRect(s * 0.43, 0, s * 0.14, s);
    } else if (spec.category !== 'playable' && (part === 'cloth_torso' || part === 'cloth_pants')) {
      // Blood & grime weathering on horror monsters
      ctx.fillStyle = 'rgba(120, 12, 16, 0.25)';
      for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        ctx.arc((i * 61) % s, (i * 97) % s, 10 + (i % 12), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

/**
 * Generates clean cylindrical UV coordinates if a GLB mesh exported without TEXCOORD_0.
 */
export function ensureMeshUvAndNormals(mesh: THREE.Mesh, nodeName = ''): boolean {
  const geo = mesh.geometry;
  if (!geo) return false;

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }

  let generatedUv = false;
  if (!geo.attributes.uv && geo.attributes.position) {
    const pos = geo.attributes.position;
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const cx = (bb.min.x + bb.max.x) * 0.5;
    const cz = (bb.min.z + bb.max.z) * 0.5;
    const width = Math.max(0.001, bb.max.x - bb.min.x);
    const height = Math.max(0.001, bb.max.y - bb.min.y);
    const uvArr = new Float32Array(pos.count * 2);
    const isEye = nodeName.toLowerCase().includes('eye') || mesh.name.toLowerCase().includes('eye');

    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      if (isEye) {
        uvArr[i * 2] = THREE.MathUtils.clamp((px - bb.min.x) / width, 0, 1);
        uvArr[i * 2 + 1] = THREE.MathUtils.clamp((py - bb.min.y) / height, 0, 1);
      } else {
        const vx = px - cx;
        const vz = pz - cz;
        const u = Math.atan2(vx, vz) / (Math.PI * 2) + 0.5;
        const v = (py - bb.min.y) / height;
        uvArr[i * 2] = u;
        uvArr[i * 2 + 1] = THREE.MathUtils.clamp(v, 0, 1);
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    generatedUv = true;
  }

  return generatedUv;
}

/**
 * Enhances GLB materials so every mesh shows textured PBR skin, eyes, hair, clothing, leather, or armor
 * while preserving embedded GLB textures and vertex colors if present.
 */
export function applyCharacterPbrMaterials(
  mesh: THREE.Mesh,
  nodeName: string,
  spec: CharacterGlbSpec,
): { embeddedCount: number; synthesizedCount: number } {
  const part = classifyNodePart(nodeName, spec);
  const normalMap = makeSubtleFabricNormalMap('purnima_cloth_normal');
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

  let embeddedCount = 0;
  let synthesizedCount = 0;

  const updated = mats.map((m) => {
    const mat = (m ? m.clone() : new THREE.MeshStandardMaterial()) as THREE.MeshStandardMaterial;
    const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);
    if (hasVertexColors) {
      mat.vertexColors = true;
    }

    if (mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace;
      mat.map.anisotropy = 4;
      mat.map.needsUpdate = true;
      embeddedCount += 1;
    } else {
      // Determine rich color tone from material baseColor (falling back to spec character palette if grey/white)
      const origHex = mat.color ? mat.color.getHex() : 0xffffff;
      const isNeutralGrey =
        Math.abs(((origHex >> 16) & 255) - ((origHex >> 8) & 255)) < 10 &&
        Math.abs(((origHex >> 8) & 255) - (origHex & 255)) < 10 &&
        ((origHex >> 16) & 255) > 195;

      const targetHex =
        part === 'skin_face' || part === 'skin_limb'
          ? isNeutralGrey
            ? (spec.skinToneHex ?? 0xd4a373)
            : origHex
          : part === 'eye'
            ? (spec.eyeColorHex ?? 0xef4444)
            : part === 'hair'
              ? (spec.hairColorHex ?? 0x1f2937)
              : part === 'cloth_torso'
                ? isNeutralGrey
                  ? (spec.clothPrimaryHex ?? 0x3b82f6)
                  : origHex
                : part === 'cloth_pants'
                  ? isNeutralGrey
                    ? (spec.clothSecondaryHex ?? 0x1e293b)
                    : origHex
                  : isNeutralGrey
                    ? 0x2b221e
                    : origHex;

      const tex = getSemanticPartTexture(part, spec, targetHex);
      mat.map = tex;
      mat.color.setHex(0xffffff);
      synthesizedCount += 1;
    }

    if (part === 'eye') {
      mat.roughness = 0.2;
      mat.metalness = 0.05;
      if (spec.category !== 'playable') {
        mat.emissive = new THREE.Color(spec.eyeColorHex ?? 0xef4444);
        mat.emissiveIntensity = 1.15;
      }
    } else if (nodeName.toLowerCase().includes('staff_top')) {
      mat.roughness = 0.25;
      mat.metalness = 0.4;
      mat.emissive = new THREE.Color(0xf59e0b);
      mat.emissiveIntensity = 1.4;
    } else if (part === 'skin_face' || part === 'skin_limb') {
      mat.roughness = 0.62;
      mat.metalness = 0.02;
      mat.normalMap = normalMap;
      mat.normalScale.set(0.12, 0.12);
    } else if (part === 'boot_leather' || part === 'backpack_leather') {
      mat.roughness = 0.58;
      mat.metalness = 0.14;
      mat.normalMap = normalMap;
      mat.normalScale.set(0.24, 0.24);
    } else if (part === 'bone_armor') {
      mat.roughness = 0.42;
      mat.metalness = 0.48;
    } else {
      mat.roughness = 0.78;
      mat.metalness = 0.06;
      mat.normalMap = normalMap;
      mat.normalScale.set(0.2, 0.2);
    }

    mat.envMapIntensity = 0.9;
    mat.needsUpdate = true;
    return mat;
  });

  mesh.material = updated.length === 1 ? updated[0] : updated;
  return { embeddedCount, synthesizedCount };
}
