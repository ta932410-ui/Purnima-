import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';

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

export function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds composite 3–12 part procedural 3D trees with bottom-center ground pivot.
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
    color: species === 'dead_tree' || species === 'leafless_tree' ? 0x5c534b : 0x735b4c,
    roughness: 0.92,
    metalness: 0.02,
  });

  const foliageColor =
    species === 'tall_pine'
      ? 0x162d20
      : species === 'moss_covered'
        ? 0x243b21
        : species === 'dense_forest'
          ? 0x1d3523
          : 0x222e1f;

  const foliageMat = new THREE.MeshStandardMaterial({
    color: foliageColor,
    roughness: 0.72,
    metalness: 0.0,
  });

  const trunkH =
    species === 'giant_ancient'
      ? 9.2
      : species === 'tall_pine'
        ? 8.5
        : species === 'broken_tree'
          ? 3.2
          : 5.5 + rand() * 1.6;
  const trunkR = species === 'giant_ancient' ? 0.72 : species === 'hollow_tree' ? 0.56 : 0.34;

  // Primary trunk
  const trunkGeo = new THREE.CylinderGeometry(trunkR * 0.58, trunkR * 1.15, trunkH, 8);
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Root flares (3 parts)
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + rand() * 0.4;
    const rootGeo = new THREE.ConeGeometry(trunkR * 0.65, 1.4, 5);
    const root = new THREE.Mesh(rootGeo, barkMat);
    root.position.set(Math.cos(angle) * trunkR * 0.75, 0.45, Math.sin(angle) * trunkR * 0.75);
    root.rotation.z = Math.cos(angle) * 0.45;
    root.rotation.x = -Math.sin(angle) * 0.45;
    group.add(root);
  }

  // Hollow dark cavity detail
  if (species === 'hollow_tree') {
    const cavity = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.4, trunkR * 0.45, 1.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x050304, roughness: 0.98 }),
    );
    cavity.position.set(0, 1.35, trunkR * 0.65);
    group.add(cavity);
  }

  // Species-specific silhouette & canopy / branches
  if (species === 'tall_pine') {
    for (let layer = 0; layer < 4; layer++) {
      const coneR = 2.4 - layer * 0.42;
      const coneH = 2.6 - layer * 0.25;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 8), foliageMat);
      cone.position.y = 3.4 + layer * 1.65;
      cone.castShadow = true;
      group.add(cone);
    }
  } else if (species === 'dense_forest' || species === 'giant_ancient' || species === 'moss_covered') {
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + rand() * 0.5;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 2.5, 6), barkMat);
      limb.position.set(Math.cos(a) * 0.9, trunkH * 0.72, Math.sin(a) * 0.9);
      limb.rotation.z = -Math.cos(a) * 0.7;
      limb.rotation.x = Math.sin(a) * 0.7;
      group.add(limb);

      const cluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(species === 'giant_ancient' ? 2.1 : 1.5, 1),
        foliageMat,
      );
      cluster.position.set(Math.cos(a) * 1.6, trunkH * 0.88 + (b % 2) * 0.6, Math.sin(a) * 1.6);
      cluster.castShadow = true;
      group.add(cluster);
    }
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(species === 'giant_ancient' ? 2.6 : 1.85, 1),
      foliageMat,
    );
    crown.position.y = trunkH + 0.7;
    crown.castShadow = true;
    group.add(crown);
  } else {
    // Dead, Twisted Haunted, Leafless, Broken, Hanging Root trees
    const branchCount = species === 'broken_tree' ? 2 : 5;
    for (let b = 0; b < branchCount; b++) {
      const a = (b / branchCount) * Math.PI * 2 + rand() * 0.5;
      const limbLen = species === 'twisted_haunted' ? 2.8 : 2.1;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, limbLen, 5), barkMat);
      limb.position.set(Math.cos(a) * 0.85, trunkH * (0.65 + (b % 3) * 0.12), Math.sin(a) * 0.85);
      limb.rotation.z = -Math.cos(a) * (species === 'twisted_haunted' ? 1.05 : 0.75);
      limb.rotation.x = Math.sin(a) * 0.75;
      limb.castShadow = true;
      group.add(limb);

      if (species === 'hanging_root') {
        const vine = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.015, 2.4, 4),
          new THREE.MeshStandardMaterial({ color: 0x263222, roughness: 0.9 }),
        );
        vine.position.set(Math.cos(a) * 1.6, trunkH * 0.55, Math.sin(a) * 1.6);
        group.add(vine);
      }
    }
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Populates InstancedMesh vegetation (grass, dry grass, bushes, ferns, mushrooms,
 * roots, vines, thorn plants, dead leaves, fallen branches) + boulders, puddles, fences.
 */
export function populateForestVegetation(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  colliders: ColliderCircle[],
  clearCenterRadius: number,
  worldRadius: number,
  densityMultiplier: number,
  seed: number,
): THREE.Group {
  const vegGroup = new THREE.Group();
  const rand = seededRand(seed);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // 1. Place all 10 Tree Species around playable perimeter & groves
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

  const treeCount = Math.floor(44 * densityMultiplier);
  for (let i = 0; i < treeCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = clearCenterRadius + rand() * (worldRadius - clearCenterRadius);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (Math.abs(x) < 4.5 && Math.abs(z) < worldRadius * 0.85) continue; // keep center path clear

    const species = allSpecies[i % allSpecies.length];
    const s = 0.85 + rand() * 0.35;
    const tree = buildTreeModel(species, textures, rand, s);
    tree.position.set(x, 0, z);
    tree.rotation.y = rand() * Math.PI * 2;
    vegGroup.add(tree);
    colliders.push({ x, z, radius: species === 'giant_ancient' ? 0.95 : 0.6 });
  }

  // 2. Instanced Grass & Dry Grass Blades
  const grassCount = Math.floor(240 * densityMultiplier);
  const grassGeo = new THREE.ConeGeometry(0.09, 0.55, 4);
  grassGeo.translate(0, 0.275, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.9;
    const z = (rand() - 0.5) * worldRadius * 1.9;
    dummy.position.set(x, 0, z);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    dummy.scale.set(0.8 + rand() * 0.6, 0.7 + rand() * 0.9, 0.8 + rand() * 0.6);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 3 === 0 ? 0x4c4228 : 0x233822).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
    grassInst.setColorAt(i, color);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  vegGroup.add(grassInst);

  // 3. Instanced Bushes, Ferns & Thorn Plants
  const bushCount = Math.floor(65 * densityMultiplier);
  const bushGeo = new THREE.DodecahedronGeometry(0.55, 1);
  bushGeo.translate(0, 0.35, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  for (let i = 0; i < bushCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.85;
    const z = (rand() - 0.5) * worldRadius * 1.85;
    if (Math.abs(x) < 3.5) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const sc = 0.75 + rand() * 0.8;
    dummy.scale.set(sc * 1.2, sc * 0.8, sc * 1.2);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 4 === 0 ? 0x2b1e24 : 0x1e3824);
    bushInst.setColorAt(i, color);
  }
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  vegGroup.add(bushInst);

  // 4. Instanced Glowing Mushrooms
  const mushCount = Math.floor(34 * densityMultiplier);
  const mushGeo = new THREE.ConeGeometry(0.16, 0.24, 6);
  mushGeo.translate(0, 0.2, 0);
  const mushMat = new THREE.MeshStandardMaterial({
    color: 0x99f6e4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  const mushInst = new THREE.InstancedMesh(mushGeo, mushMat, mushCount);
  for (let i = 0; i < mushCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.7;
    const z = (rand() - 0.5) * worldRadius * 1.7;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.7 + rand() * 0.8);
    dummy.updateMatrix();
    mushInst.setMatrixAt(i, dummy.matrix);
  }
  mushInst.instanceMatrix.needsUpdate = true;
  mushInst.computeBoundingSphere();
  vegGroup.add(mushInst);

  // 5. Instanced Rocks, Boulders & Fallen Branches + Dead Leaves
  const rockCount = Math.floor(42 * densityMultiplier);
  const rockGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    color: 0x62666d,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const x = (rand() - 0.5) * worldRadius * 1.8;
    const z = (rand() - 0.5) * worldRadius * 1.8;
    if (Math.abs(x) < 4 && Math.abs(z) < 20) continue;
    const sc = 0.6 + rand() * 1.1;
    dummy.position.set(x, sc * 0.28, z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(sc * 1.25, sc * 0.85, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    if (sc > 1.0) colliders.push({ x, z, radius: sc * 0.7 });
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  vegGroup.add(rockInst);

  // Fallen branches & dead leaves patches
  const branchCount = Math.floor(30 * densityMultiplier);
  const branchGeo = new THREE.CylinderGeometry(0.06, 0.09, 1.8, 5);
  branchGeo.rotateZ(Math.PI / 2);
  const branchMat = new THREE.MeshStandardMaterial({ map: textures.bark, color: 0x45352b, roughness: 0.95 });
  const branchInst = new THREE.InstancedMesh(branchGeo, branchMat, branchCount);
  for (let i = 0; i < branchCount; i++) {
    dummy.position.set((rand() - 0.5) * worldRadius * 1.6, 0.06, (rand() - 0.5) * worldRadius * 1.6);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.7 + rand() * 0.7);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i, dummy.matrix);
  }
  branchInst.instanceMatrix.needsUpdate = true;
  branchInst.computeBoundingSphere();
  vegGroup.add(branchInst);

  // Puddles (reflective dark water patches)
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x101820,
    roughness: 0.08,
    metalness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (let p = 0; p < 7; p++) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.1 + rand() * 1.2, 12), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set((rand() - 0.5) * 26, 0.02, (rand() - 0.5) * 34);
    vegGroup.add(puddle);
  }

  scene.add(vegGroup);
  return vegGroup;
}
