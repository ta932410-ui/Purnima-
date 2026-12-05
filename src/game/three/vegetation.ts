import * as THREE from 'three';
import { LocationId } from '../../types/game';
import { ProceduralTextureSet } from './proceduralTextures';
import { getTerrainHeight } from './terrain';

export type TreeSpecies =
  | 'tall_pine'
  | 'dead_tree'
  | 'giant_ancient'
  | 'twisted_haunted'
  | 'broken_tree'
  | 'hollow_tree'
  | 'leafless_tree'
  | 'dense_forest'
  | 'hanging_root'
  | 'moss_covered';

export interface ColliderCircle {
  x: number;
  z: number;
  radius: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface VegetationHandle {
  group: THREE.Group;
  updateWind: (elapsed: number) => void;
}

export function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds an organic gnarled, vertex-displaced bark trunk using a multi-ring radial profile.
 */
function createGnarledTrunkGeo(
  baseR: number,
  topR: number,
  height: number,
  twist: number,
  rand: () => number,
): THREE.BufferGeometry {
  const radSegs = 9;
  const hSegs = 7;
  const geo = new THREE.CylinderGeometry(topR, baseR, height, radSegs, hSegs, false);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const bendX = (rand() - 0.5) * twist * 1.4;
  const bendZ = (rand() - 0.5) * twist * 1.4;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / height));

    const flare = t < 0.22 ? 1 + (1 - t / 0.22) * 0.42 : 1;
    const ang = Math.atan2(z, x);
    const ridge = 1 + Math.sin(ang * 5 + t * 4) * 0.08 * (1 - t * 0.5);
    const curveOffset = Math.sin(t * Math.PI * 0.85) * t;

    pos.setX(i, x * flare * ridge + bendX * curveOffset);
    pos.setZ(i, z * flare * ridge + bendZ * curveOffset);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a curved 3D wooden branch via TubeGeometry.
 */
function createCurvedLimb(
  start: THREE.Vector3,
  mid: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3([start, mid, end]);
  const geo = new THREE.TubeGeometry(curve, 6, radius, 6, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Creates a sculpted 3D pine frond spray volume (zero 2D PlaneGeometry).
 */
function create3DPineSprayGeo(length: number, width: number, rand: () => number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Taper forward toward tip (+Z), flatten vertically, add needle cluster irregularity
    const tipT = THREE.MathUtils.clamp((vz + 1) * 0.5, 0, 1);
    const taper = 1 - tipT * 0.68;
    const jitter = 0.84 + rand() * 0.34;
    const droop = -Math.pow(tipT, 1.8) * 0.22;
    pos.setXYZ(
      i,
      vx * width * 0.45 * taper * jitter,
      vy * 0.22 * jitter + droop,
      (vz * 0.5 + 0.5) * length,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a 3D organic foliage crown cluster (zero 2D PlaneGeometry).
 */
function create3DLeafVolumeGeo(radius: number, rand: () => number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.78 + 0.36 * Math.sin(vx * 3.1 + vz * 2.7 + rand() * 0.5);
    pos.setXYZ(i, vx * n * 1.15, vy * n * 0.78, vz * n * 1.15);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds multi-sub-branch 3D volumetric pine sprays (100% real 3D geometry).
 */
function addPineBoughCluster(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  yaw: number,
  length: number,
  width: number,
  droop: number,
  pineMat: THREE.Material,
  rand: () => number,
): void {
  const boughHolder = new THREE.Group();
  boughHolder.position.set(x, y, z);
  boughHolder.rotation.y = yaw;
  boughHolder.rotation.x = droop;

  const mainSpray = new THREE.Mesh(create3DPineSprayGeo(length, width, rand), pineMat);
  mainSpray.castShadow = true;
  mainSpray.receiveShadow = true;
  boughHolder.add(mainSpray);

  // Two angled side needle sprays for authentic pine silhouette from any orbit angle
  for (const side of [-1, 1]) {
    const subSpray = new THREE.Mesh(create3DPineSprayGeo(length * 0.72, width * 0.7, rand), pineMat);
    subSpray.position.set(side * width * 0.14, -0.05, length * 0.18);
    subSpray.rotation.y = side * 0.42;
    subSpray.rotation.z = side * 0.14;
    subSpray.castShadow = true;
    boughHolder.add(subSpray);
  }

  parent.add(boughHolder);
}

/**
 * Adds a 3D multi-lobe sculpted leaf canopy cluster.
 */
function addLeafCanopyCluster(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  size: number,
  leafMat: THREE.Material,
  rand: () => number,
): void {
  const cluster = new THREE.Group();
  cluster.position.set(x, y, z);

  for (let p = 0; p < 3; p++) {
    const lobe = new THREE.Mesh(create3DLeafVolumeGeo(size * 0.36, rand), leafMat);
    const a = (p / 3) * Math.PI * 2 + rand() * 0.5;
    lobe.position.set(Math.cos(a) * size * 0.18, (p - 1) * size * 0.1, Math.sin(a) * size * 0.18);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    cluster.add(lobe);
  }
  parent.add(cluster);
}

/**
 * Builds realistic multi-part 3D trees for all 10 horror forest species (100% 3D geometry).
 */
export function buildTreeModel(
  species: TreeSpecies,
  textures: ProceduralTextureSet,
  rand: () => number,
  scale = 1,
): THREE.Group {
  const group = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({
    map: species === 'moss_covered' ? textures.mossBark : textures.bark,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color:
      species === 'dead_tree' || species === 'leafless_tree'
        ? 0x6b6057
        : species === 'twisted_haunted'
          ? 0x473832
          : 0x7d6454,
    roughness: 0.9,
    metalness: 0.03,
  });

  const pineMat = new THREE.MeshStandardMaterial({
    map: textures.mossBark,
    normalMap: textures.barkNormal,
    color: species === 'tall_pine' ? 0x2c4b37 : 0x263f2f,
    roughness: 0.84,
    metalness: 0.02,
  });

  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.mossBark,
    normalMap: textures.soilNormal,
    color:
      species === 'moss_covered'
        ? 0x3f5e38
        : species === 'giant_ancient'
          ? 0x2c4a32
          : 0x354d34,
    roughness: 0.82,
    metalness: 0.02,
  });

  const trunkH =
    species === 'giant_ancient'
      ? 9.6
      : species === 'tall_pine'
        ? 10.4
        : species === 'broken_tree'
          ? 3.4
          : 6.2 + rand() * 1.8;
  const trunkR = species === 'giant_ancient' ? 0.68 : species === 'hollow_tree' ? 0.54 : 0.32;
  const twist = species === 'twisted_haunted' ? 1.45 : species === 'dead_tree' ? 0.9 : 0.45;

  const trunk = new THREE.Mesh(
    createGnarledTrunkGeo(trunkR * 1.18, trunkR * 0.34, trunkH, twist, rand),
    barkMat,
  );
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.45;
    const rootLimb = createCurvedLimb(
      new THREE.Vector3(Math.cos(a) * trunkR * 0.45, 0.95, Math.sin(a) * trunkR * 0.45),
      new THREE.Vector3(Math.cos(a) * trunkR * 1.35, 0.32, Math.sin(a) * trunkR * 1.35),
      new THREE.Vector3(Math.cos(a) * trunkR * 2.1, -0.25, Math.sin(a) * trunkR * 2.1),
      trunkR * 0.24,
      barkMat,
    );
    group.add(rootLimb);
  }

  if (species === 'hollow_tree') {
    const cavity = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.38, trunkR * 0.44, 1.45, 7),
      new THREE.MeshStandardMaterial({ color: 0x050304, roughness: 0.98 }),
    );
    cavity.position.set(0, 1.35, trunkR * 0.72);
    group.add(cavity);
  }

  if (species === 'tall_pine') {
    const tiers = 6;
    for (let tier = 0; tier < tiers; tier++) {
      const ty = 2.6 + tier * 1.25;
      const tierFrac = 1 - tier / (tiers + 0.6);
      const boughCount = tier < 4 ? 5 : 4;
      const limbLen = 2.55 * tierFrac + 0.65;
      for (let b = 0; b < boughCount; b++) {
        const yaw = (b / boughCount) * Math.PI * 2 + tier * 0.55 + (rand() - 0.5) * 0.3;
        const limb = createCurvedLimb(
          new THREE.Vector3(0, ty, 0),
          new THREE.Vector3(Math.cos(yaw) * limbLen * 0.45, ty - 0.18, Math.sin(yaw) * limbLen * 0.45),
          new THREE.Vector3(Math.cos(yaw) * limbLen * 0.85, ty - 0.42, Math.sin(yaw) * limbLen * 0.85),
          0.065 * tierFrac + 0.025,
          barkMat,
        );
        group.add(limb);

        addPineBoughCluster(
          group,
          Math.cos(yaw) * 0.22,
          ty,
          Math.sin(yaw) * 0.22,
          yaw,
          limbLen * 1.15,
          1.45 * tierFrac + 0.55,
          0.2,
          pineMat,
          rand,
        );
      }
    }
    addPineBoughCluster(group, 0, trunkH - 0.55, 0, rand() * Math.PI, 1.35, 0.85, -0.45, pineMat, rand);
  } else if (species === 'dense_forest' || species === 'giant_ancient' || species === 'moss_covered') {
    const limbCount = species === 'giant_ancient' ? 6 : 5;
    for (let b = 0; b < limbCount; b++) {
      const a = (b / limbCount) * Math.PI * 2 + rand() * 0.45;
      const reach = (species === 'giant_ancient' ? 3.2 : 2.35) * (0.85 + rand() * 0.3);
      const startY = trunkH * (0.58 + (b % 3) * 0.11);
      const endX = Math.cos(a) * reach;
      const endZ = Math.sin(a) * reach;
      const endY = startY + 1.3 + rand() * 0.9;

      const limb = createCurvedLimb(
        new THREE.Vector3(0, startY, 0),
        new THREE.Vector3(endX * 0.5, startY + 0.75, endZ * 0.5),
        new THREE.Vector3(endX, endY, endZ),
        trunkR * 0.28,
        barkMat,
      );
      group.add(limb);

      addLeafCanopyCluster(
        group,
        endX * 0.85,
        endY + 0.35,
        endZ * 0.85,
        species === 'giant_ancient' ? 3.2 : 2.4,
        leafMat,
        rand,
      );

      if (species === 'moss_covered') {
        const mossStrand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.008, 1.9, 5),
          new THREE.MeshStandardMaterial({ color: 0x3b5932, roughness: 0.92 }),
        );
        mossStrand.position.set(endX * 0.75, endY - 0.95, endZ * 0.75);
        group.add(mossStrand);
      }
    }
    addLeafCanopyCluster(
      group,
      0,
      trunkH + 0.6,
      0,
      species === 'giant_ancient' ? 3.8 : 2.8,
      leafMat,
      rand,
    );
  } else {
    const limbCount = species === 'broken_tree' ? 2 : 5;
    for (let b = 0; b < limbCount; b++) {
      const a = (b / limbCount) * Math.PI * 2 + rand() * 0.5;
      const reach = species === 'twisted_haunted' ? 2.9 : 2.1;
      const sy = trunkH * (0.56 + (b % 3) * 0.14);
      const ex = Math.cos(a) * reach;
      const ez = Math.sin(a) * reach;
      const ey = sy + (species === 'twisted_haunted' ? 1.55 : 0.95);

      const mainLimb = createCurvedLimb(
        new THREE.Vector3(0, sy, 0),
        new THREE.Vector3(ex * 0.45 + 0.2, sy + 0.65, ez * 0.45 - 0.15),
        new THREE.Vector3(ex, ey, ez),
        trunkR * 0.24,
        barkMat,
      );
      group.add(mainLimb);

      const twigA = a + (b % 2 === 0 ? 0.65 : -0.65);
      const twig = createCurvedLimb(
        new THREE.Vector3(ex * 0.55, sy + 0.6, ez * 0.55),
        new THREE.Vector3(ex * 0.75 + Math.cos(twigA) * 0.6, ey + 0.3, ez * 0.75 + Math.sin(twigA) * 0.6),
        new THREE.Vector3(ex * 0.85 + Math.cos(twigA) * 1.1, ey + 0.9, ez * 0.85 + Math.sin(twigA) * 1.1),
        trunkR * 0.1,
        barkMat,
      );
      group.add(twig);

      if (species === 'hanging_root') {
        const vine = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.01, 2.5, 5),
          new THREE.MeshStandardMaterial({ color: 0x2d3b27, roughness: 0.9 }),
        );
        vine.position.set(ex * 0.8, ey - 1.25, ez * 0.8);
        group.add(vine);
      }
    }
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Builds a multi-part broken wooden horror fence segment seated cleanly on terrain.
 */
export function buildBrokenFenceSegment(
  textures: ProceduralTextureSet,
  rand: () => number,
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x5c4230,
    roughness: 0.9,
  });

  for (const px of [-2.1, 2.1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.45, 0.22), woodMat);
    post.position.set(px, 0.68, 0);
    post.rotation.z = (rand() - 0.5) * 0.16;
    post.rotation.x = (rand() - 0.5) * 0.12;
    post.castShadow = true;
    post.receiveShadow = true;
    g.add(post);
  }

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.09), woodMat);
  topRail.position.set(0, 1.05, 0.08);
  topRail.rotation.z = rand() > 0.5 ? -0.14 : 0.05;
  topRail.castShadow = true;
  g.add(topRail);

  const lowRail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.09), woodMat);
  lowRail.position.set(-0.4, 0.48, 0.08);
  lowRail.rotation.z = rand() > 0.4 ? 0.18 : 0.02;
  lowRail.castShadow = true;
  g.add(lowRail);

  for (let p = -1.6; p <= 1.6; p += 0.65) {
    if (rand() < 0.25) continue;
    const h = 0.75 + rand() * 0.55;
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.06), woodMat);
    picket.position.set(p, h * 0.5, 0.13);
    picket.rotation.z = (rand() - 0.5) * 0.2;
    picket.castShadow = true;
    g.add(picket);
  }

  return g;
}

/**
 * Creates displaced organic boulder geometry.
 */
function createBoulderGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.7, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 1 + 0.22 * Math.sin(vx * 4.2 + vz * 3.1) + 0.14 * Math.cos(vy * 5.0);
    pos.setXYZ(i, vx * n, vy * n * 0.78, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic multi-part 3D human skull prop (matching key art roadside detail).
 */
function build3DSkullProp(boneMat: THREE.Material, hollowMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), boneMat);
  cranium.scale.set(0.92, 0.95, 1.06);
  cranium.position.y = 0.19;
  cranium.castShadow = true;
  g.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.2), boneMat);
  jaw.position.set(0, 0.08, -0.05);
  g.add(jaw);

  for (const sx of [-0.058, 0.058]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), hollowMat);
    socket.position.set(sx, 0.18, -0.155);
    g.add(socket);
  }
  return g;
}

/**
 * Populates dense 100%-3D trees, prism grass blades, sculpted shrubs, boulders, roadside skulls,
 * crimson wildflowers, glowing mushrooms, fallen logs, and glossy reflective puddles on terrain.
 */
export function populateForestVegetation(
  scene: THREE.Scene,
  locationId: LocationId,
  textures: ProceduralTextureSet,
  colliders: ColliderCircle[],
  clearCenterRadius: number,
  worldRadius: number,
  densityMultiplier: number,
  seed: number,
): VegetationHandle {
  const vegGroup = new THREE.Group();
  const rand = seededRand(seed);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const windUniform = { value: 0 };

  const allSpecies: TreeSpecies[] = [
    'tall_pine',
    'dead_tree',
    'giant_ancient',
    'twisted_haunted',
    'broken_tree',
    'hollow_tree',
    'leafless_tree',
    'dense_forest',
    'hanging_root',
    'moss_covered',
  ];

  // 1. Rich 3D Tree Placement
  const treeCount = Math.floor(58 * densityMultiplier);
  for (let i = 0; i < treeCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = clearCenterRadius + rand() * (worldRadius - clearCenterRadius);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    const pathCurveX = Math.sin(z * 0.12) * 1.4;
    if (Math.abs(x - pathCurveX) < 4.2 && z > -28 && z < 26) continue;
    if (Math.hypot(x, z + 26) < 6.8) continue;
    if (Math.hypot(x, z - 22) < 5.5) continue;

    const species = allSpecies[i % allSpecies.length];
    const s = 0.85 + rand() * 0.45;
    const tree = buildTreeModel(species, textures, rand, s);
    const ty = getTerrainHeight(x, z, locationId) - 0.18;
    tree.position.set(x, ty, z);
    tree.rotation.y = rand() * Math.PI * 2;
    vegGroup.add(tree);
    colliders.push({ x, z, radius: species === 'giant_ancient' ? 0.95 : 0.62 });
  }

  // 2. Wind-Swaying 3D Triangular Prism Grass Blades (zero PlaneGeometry!)
  const grassCount = Math.floor(380 * densityMultiplier);
  const bladeGeo = new THREE.CylinderGeometry(0.004, 0.058, 0.72, 3, 3);
  bladeGeo.translate(0, 0.36, 0);
  const bPos = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i);
    const t = y / 0.72;
    bPos.setZ(i, bPos.getZ(i) + t * t * 0.16);
  }
  bladeGeo.computeVertexNormals();

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float hFactor = clamp(position.y / 0.72, 0.0, 1.0);
      vec4 worldInst = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uWindTime * 2.1 + worldInst.x * 0.6 + worldInst.z * 0.5) * 0.16 * hFactor * hFactor;
      transformed.x += sway;
      transformed.z += sway * 0.5;
      `,
    );
  };

  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.9;
    const z = (rand() - 0.5) * worldRadius * 1.9;
    const gy = getTerrainHeight(x, z, locationId) - 0.02;
    dummy.position.set(x, gy, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(0.85 + rand() * 0.8, 0.7 + rand() * 0.95, 0.85 + rand() * 0.6);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 3 === 0 ? 0x5c4f31 : 0x2b4528).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    grassInst.setColorAt(i, color);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  vegGroup.add(grassInst);

  // 3. Detailed 3D Sculpted Bushes & Shrub Volumes (zero PlaneGeometry!)
  const bushCount = Math.floor(90 * densityMultiplier);
  const bushGeo = create3DLeafVolumeGeo(0.68, rand);
  bushGeo.translate(0, 0.42, 0);
  const bushMat = new THREE.MeshStandardMaterial({
    map: textures.mossBark,
    normalMap: textures.soilNormal,
    color: 0xffffff,
    roughness: 0.86,
  });
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount * 2);
  let bi = 0;
  for (let i = 0; i < bushCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.85;
    const z = (rand() - 0.5) * worldRadius * 1.85;
    const pathCurveX = Math.sin(z * 0.12) * 1.4;
    if (Math.abs(x - pathCurveX) < 3.4) continue;
    const gy = getTerrainHeight(x, z, locationId) - 0.05;
    const sc = 0.72 + rand() * 0.75;
    for (let c = 0; c < 2; c++) {
      dummy.position.set(x + (c === 0 ? -0.25 : 0.25), gy, z + (c === 0 ? 0.15 : -0.15));
      dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, 0);
      dummy.scale.set(sc * (1 + rand() * 0.2), sc * (0.75 + rand() * 0.35), sc);
      dummy.updateMatrix();
      bushInst.setMatrixAt(bi, dummy.matrix);
      color.setHex(i % 4 === 0 ? 0x4b3b30 : 0x2d4a30);
      bushInst.setColorAt(bi, color);
      bi++;
    }
  }
  bushInst.count = bi;
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  vegGroup.add(bushInst);

  // 4. Sculpted Boulders & Mossy Stones
  const rockCount = Math.floor(48 * densityMultiplier);
  const rockGeo = createBoulderGeo();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    color: 0x767b82,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.8;
    const z = (rand() - 0.5) * worldRadius * 1.8;
    const pathCurveX = Math.sin(z * 0.12) * 1.4;
    if (Math.abs(x - pathCurveX) < 3.8 && z > -28 && z < 26) continue;
    const sc = 0.55 + rand() * 1.2;
    const gy = getTerrainHeight(x, z, locationId);
    dummy.position.set(x, gy + sc * 0.24, z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(sc * 1.25, sc * 0.85, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    if (sc > 0.95) colliders.push({ x, z, radius: sc * 0.72 });
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  vegGroup.add(rockInst);

  // 5. Roadside 3D Skulls & Crimson Nightshade Wildflowers (Key Art Foreground Motif)
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.75 });
  const hollowMat = new THREE.MeshStandardMaterial({ color: 0x0b0708, roughness: 0.95 });
  for (let s = 0; s < 6; s++) {
    const sz = -18 + s * 7;
    const side = s % 2 === 0 ? -1 : 1;
    const sx = Math.sin(sz * 0.12) * 1.4 + side * (3.6 + rand() * 1.4);
    const skull = build3DSkullProp(boneMat, hollowMat);
    skull.position.set(sx, getTerrainHeight(sx, sz, locationId) + 0.02, sz);
    skull.rotation.y = rand() * Math.PI * 2;
    vegGroup.add(skull);
  }

  const flowerCount = Math.floor(28 * densityMultiplier);
  const flowerHeadGeo = new THREE.DodecahedronGeometry(0.11, 0);
  flowerHeadGeo.scale(1.2, 0.45, 1.2);
  flowerHeadGeo.translate(0, 0.34, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.4,
    roughness: 0.65,
  });
  const flowerInst = new THREE.InstancedMesh(flowerHeadGeo, flowerMat, flowerCount);
  for (let i = 0; i < flowerCount; i++) {
    const fz = -22 + rand() * 44;
    const side = i % 2 === 0 ? -1 : 1;
    const fx = Math.sin(fz * 0.12) * 1.4 + side * (3.1 + rand() * 3.8);
    dummy.position.set(fx, getTerrainHeight(fx, fz, locationId), fz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.setScalar(0.8 + rand() * 0.7);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
  }
  flowerInst.instanceMatrix.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  vegGroup.add(flowerInst);

  // 6. Bioluminescent Forest Mushrooms
  const mushCount = Math.floor(38 * densityMultiplier);
  const mushGeo = new THREE.ConeGeometry(0.14, 0.22, 6);
  mushGeo.translate(0, 0.18, 0);
  const mushMat = new THREE.MeshStandardMaterial({
    color: 0x99f6e4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.75,
    roughness: 0.38,
  });
  const mushInst = new THREE.InstancedMesh(mushGeo, mushMat, mushCount);
  for (let i = 0; i < mushCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.7;
    const z = (rand() - 0.5) * worldRadius * 1.7;
    dummy.position.set(x, getTerrainHeight(x, z, locationId), z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.7 + rand() * 0.8);
    dummy.updateMatrix();
    mushInst.setMatrixAt(i, dummy.matrix);
  }
  mushInst.instanceMatrix.needsUpdate = true;
  mushInst.computeBoundingSphere();
  vegGroup.add(mushInst);

  // 7. Fallen Mossy Logs / Branches
  const branchCount = Math.floor(28 * densityMultiplier);
  const branchGeo = new THREE.CylinderGeometry(0.1, 0.14, 2.2, 6);
  branchGeo.rotateZ(Math.PI / 2);
  const branchMat = new THREE.MeshStandardMaterial({
    map: textures.mossBark,
    normalMap: textures.barkNormal,
    color: 0x5c4738,
    roughness: 0.94,
  });
  const branchInst = new THREE.InstancedMesh(branchGeo, branchMat, branchCount);
  for (let i = 0; i < branchCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.6;
    const z = (rand() - 0.5) * worldRadius * 1.6;
    dummy.position.set(x, getTerrainHeight(x, z, locationId) + 0.08, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.7 + rand() * 0.8);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i, dummy.matrix);
  }
  branchInst.instanceMatrix.needsUpdate = true;
  branchInst.computeBoundingSphere();
  vegGroup.add(branchInst);

  // 8. Glossy Volumetric Water Puddles Along Pathway Reflecting Moon & Portal
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x101820,
    roughness: 0.06,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (let p = 0; p < 8; p++) {
    const pz = -21 + p * 5.2;
    const px = Math.sin(pz * 0.12) * 1.4 + (rand() - 0.5) * 2.4;
    const r = 0.95 + rand() * 0.9;
    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.02, 14), puddleMat);
    puddle.position.set(px, getTerrainHeight(px, pz, locationId) + 0.035, pz);
    vegGroup.add(puddle);
  }

  scene.add(vegGroup);
  return {
    group: vegGroup,
    updateWind: (elapsed: number) => {
      windUniform.value = elapsed;
    },
  };
}
