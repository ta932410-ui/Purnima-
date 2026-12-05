import * as THREE from 'three';
import { ChapterDefinition, GraphicsQuality, ThemeConfig } from '../../types/game';
import { Portal3DHandle, buildSupernaturalPortal } from './portal3d';
import { ProceduralTextureSet } from './proceduralTextures';
import { buildSculptedTerrain, getTerrainHeight } from './terrain';
import {
  ColliderBox,
  ColliderCircle,
  VegetationHandle,
  buildBrokenFenceSegment,
  populateForestVegetation,
  seededRand,
} from './vegetation';

export interface InteractiveNode {
  id: string;
  type: 'collectible' | 'puzzle' | 'document' | 'hide' | 'exit' | 'npc' | 'evidence';
  label: string;
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Object3D;
  consumed?: boolean;
  revealed?: boolean;
  payload?: unknown;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  circleColliders: ColliderCircle[];
  boxColliders: ColliderBox[];
  interactives: InteractiveNode[];
  flickerLights: THREE.PointLight[];
  lanternPivots: THREE.Object3D[];
  disturbProps: THREE.Object3D[];
  mistLayers: THREE.Mesh[];
  moonMesh: THREE.Mesh;
  moonGlow: THREE.Mesh;
  portal: Portal3DHandle;
  vegetation: VegetationHandle | null;
  exitUnlocked: boolean;
}

function addBoxCollider(
  boxes: ColliderBox[],
  cx: number,
  cz: number,
  w: number,
  d: number,
): void {
  boxes.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
  });
}

/**
 * Builds a multi-part 3D sculpture for every collectible item (zero 2D sprites or planes).
 */
function build3DCollectibleMesh(iconKey: string): THREE.Group {
  const g = new THREE.Group();

  if (iconKey.includes('key')) {
    const brass = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.25 });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 16), brass);
    bow.position.y = 0.24;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 8), brass);
    shaft.position.y = -0.02;
    const bit1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.03), brass);
    bit1.position.set(0.06, -0.14, 0);
    const bit2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.03), brass);
    bit2.position.set(0.045, -0.07, 0);
    g.add(bow, shaft, bit1, bit2);
  } else if (iconKey.includes('medkit')) {
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.5, roughness: 0.4 });
    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.18), boxMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.2), crossMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.2), crossMat);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 10, Math.PI), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    handle.position.y = 0.17;
    g.add(caseMesh, crossH, crossV, handle);
  } else if (iconKey.includes('potion')) {
    const liquidHex = iconKey.includes('blue') ? 0x38bdf8 : iconKey.includes('green') ? 0x34d399 : 0xef4444;
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: liquidHex, emissive: liquidHex, emissiveIntensity: 0.85, roughness: 0.15, metalness: 0.2 }),
    );
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2 }));
    neck.position.y = 0.22;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.08, 8), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
    cork.position.y = 0.31;
    g.add(bottle, neck, cork);
  } else if (iconKey.includes('lantern')) {
    const brass = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.78, roughness: 0.32 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 8), brass);
    base.position.y = -0.18;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.2 }),
    );
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.14, 8), brass);
    cap.position.y = 0.2;
    g.add(base, core, cap);
  } else if (iconKey.includes('weapon')) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.64), steel);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.26), grip);
    stock.position.set(0, -0.06, 0.24);
    g.add(barrel, stock);
  } else {
    const gemHex = iconKey.includes('red') ? 0xef4444 : iconKey.includes('purple') ? 0xa855f7 : 0xfacc15;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: gemHex, emissive: gemHex, emissiveIntensity: 1.25, roughness: 0.12, metalness: 0.3 }),
    );
    gem.scale.set(0.85, 1.3, 0.85);
    g.add(gem);
  }

  return g;
}

/**
 * Builds a 3D rolled parchment story scroll with wooden spindles and crimson wax seal.
 */
function build3DScrollMesh(): THREE.Group {
  const g = new THREE.Group();
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0x78350f, emissiveIntensity: 0.35, roughness: 0.72 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.8 });
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.5, roughness: 0.4 });

  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.04), paperMat);
  const topRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 10), paperMat);
  topRoll.rotation.z = Math.PI / 2;
  topRoll.position.y = 0.2;
  const botRoll = topRoll.clone();
  botRoll.position.y = -0.2;

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), rodMat);
  spindle.rotation.z = Math.PI / 2;
  spindle.position.y = 0.2;

  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 10), waxMat);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, -0.02, 0.03);

  g.add(sheet, topRoll, botRoll, spindle, seal);
  return g;
}

/**
 * Builds wrought-iron cemetery gate & stone cross pillars matching the Blood Moon key art road.
 */
function buildWroughtIronGate(textures: ProceduralTextureSet, openWidth: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    color: 0x525866,
    roughness: 0.88,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.rustMetal,
    color: 0x1b1e24,
    metalness: 0.82,
    roughness: 0.38,
  });

  const halfSpan = openWidth * 0.5 + 1.8;
  for (const side of [-1, 1]) {
    // Stone Gate Pillar
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.3, 0.95), stoneMat);
    pillar.position.set(side * halfSpan, 1.65, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), stoneMat);
    cap.position.set(side * halfSpan, 3.4, 0);
    g.add(cap);

    // Stone Cross atop Pillar
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.2), stoneMat);
    crossV.position.set(side * halfSpan, 3.85, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.2), stoneMat);
    crossH.position.set(side * halfSpan, 3.96, 0);
    g.add(crossV, crossH);

    // Swung-open iron gate leaf flanking road
    const leaf = new THREE.Group();
    leaf.position.set(side * (halfSpan - 0.55), 0, 0);
    leaf.rotation.y = side * -0.58;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.08), ironMat);
    topBar.position.set(-side * 1.05, 2.35, 0);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.08), ironMat);
    botBar.position.set(-side * 1.05, 0.45, 0);
    leaf.add(topBar, botBar);

    for (let r = 0; r < 7; r++) {
      const rx = -side * (0.18 + r * 0.29);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.45, 6), ironMat);
      bar.position.set(rx, 1.3, 0);
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), ironMat);
      spear.position.set(rx, 2.58, 0);
      leaf.add(bar, spear);
    }
    g.add(leaf);
  }

  return g;
}

/**
 * Looming 3D Gothic Haunted Mansion perched overlooking the northern ridge (key art backdrop).
 */
function buildDistantHauntedMansion(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    color: 0x262a34,
    roughness: 0.9,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x13161e, roughness: 0.78 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xea580c,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });

  // Main Keep & Wings
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 8), stoneMat);
  mainBody.position.y = 4.5;
  g.add(mainBody);

  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(11.5, 4.5, 4), roofMat);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.position.y = 11.2;
  g.add(mainRoof);

  // Gothic Towers & Spires
  for (const [tx, th, tr] of [[-7.2, 13, 2.1], [7.2, 12, 1.9], [0, 15.5, 2.4]] as const) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr * 1.08, th, 8), stoneMat);
    tower.position.set(tx, th * 0.5, 1.2);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(tr * 1.25, 5.2, 8), roofMat);
    spire.position.set(tx, th + 2.5, 1.2);
    g.add(tower, spire);
  }

  // Glowing Amber Arched Windows
  for (let wx = -5.5; wx <= 5.5; wx += 2.75) {
    for (const wy of [3.2, 6.4]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, 0.25), windowMat);
      win.position.set(wx, wy, 4.05);
      g.add(win);
    }
  }
  return g;
}

function buildHouseOrCabin(
  w: number,
  h: number,
  d: number,
  textures: ProceduralTextureSet,
  wallColor: number,
  roofColor: number,
  litWindows: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: wallColor,
    roughness: 0.88,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    normalMap: textures.barkNormal,
    color: 0x2b1d14,
    roughness: 0.92,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    color: roofColor,
    roughness: 0.9,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: litWindows ? 0xfbbf24 : 0x0b0f17,
    emissive: litWindows ? 0xd97706 : 0x000000,
    emissiveIntensity: litWindows ? 1.55 : 0,
    roughness: 0.25,
  });

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), stoneMat);
  foundation.position.y = 0.25;
  foundation.receiveShadow = true;
  g.add(foundation);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 0.5 + h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const cx of [-w * 0.5, w * 0.5]) {
    for (const cz of [-d * 0.5, d * 0.5]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.1, 0.24), timberMat);
      beam.position.set(cx, 0.5 + h * 0.5, cz);
      g.add(beam);
    }
  }

  const roofPitchAngle = 0.58;
  const roofSlopeW = w * 0.68;
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeW, 0.16, d + 0.9), stoneMat);
    slope.position.set(side * (w * 0.26), 0.5 + h + 0.62, 0);
    slope.rotation.z = -side * roofPitchAngle;
    slope.castShadow = true;
    g.add(slope);
  }

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, h * 0.72, 0.75), stoneMat);
  chimney.position.set(w * 0.28, 0.5 + h + h * 0.3, -d * 0.2);
  chimney.castShadow = true;
  g.add(chimney);

  const porch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 1.3), timberMat);
  porch.position.set(0, 0.125, d * 0.5 + 0.65);
  g.add(porch);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.3, 0.16),
    new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x24150d, roughness: 0.78 }),
  );
  door.position.set(0, 1.65, d * 0.5 + 0.06);
  g.add(door);

  for (const sx of [-1, 1]) {
    const wx = sx * (w * 0.29);
    const wy = 0.5 + h * 0.54;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.12), timberMat);
    frame.position.set(wx, wy, d * 0.5 + 0.04);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.15), winMat);
    glass.position.set(wx, wy, d * 0.5 + 0.05);
    g.add(frame, glass);
  }

  return g;
}

function buildStoneWell(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    color: 0x6b7280,
    roughness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    normalMap: textures.barkNormal,
    color: 0x452d1d,
    roughness: 0.85,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.24, 1.05, 14, 1, true), stoneMat);
  base.position.y = 0.52;
  base.castShadow = true;
  g.add(base);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.12, 6, 16), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.05;
  g.add(rim);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.04, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x0a1926, roughness: 0.08, metalness: 0.5, clearcoat: 1.0 }),
  );
  water.position.y = 0.45;
  g.add(water);

  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 6), woodMat);
    post.position.set(sx * 0.95, 1.5, 0);
    g.add(post);
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.9, 4), woodMat);
  roof.position.y = 2.8;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);

  return g;
}

function buildAbandonedCar(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.rustMetal,
    color: 0x5c3a32,
    roughness: 0.7,
    metalness: 0.42,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1c2630, roughness: 0.15, metalness: 0.6 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 4.3), bodyMat);
  chassis.position.y = 0.65;
  chassis.castShadow = true;
  g.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 2.1), glassMat);
  cabin.position.set(0, 1.32, -0.2);
  g.add(cabin);

  for (const wx of [-0.98, 0.98]) {
    for (const wz of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.36, wz);
      g.add(wheel);
    }
  }
  return g;
}

function buildStreetLamp(
  flickerLights: THREE.PointLight[],
  lanternPivots: THREE.Object3D[],
  x: number,
  y: number,
  z: number,
  colorHex: number,
): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.42, metalness: 0.85 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 4.4, 8), ironMat);
  pole.position.y = 2.2;
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.08), ironMat);
  arm.position.set(0.3, 4.3, 0);
  g.add(arm);

  const pivot = new THREE.Group();
  pivot.position.set(0.6, 4.25, 0);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6, 1, true), ironMat);
  cage.position.y = -0.22;
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 2.5 }),
  );
  flame.position.y = -0.22;
  pivot.add(cage, flame);
  g.add(pivot);
  lanternPivots.push(pivot);

  const light = new THREE.PointLight(colorHex, 3.2, 18, 1.45);
  light.position.set(x + 0.6, y + 4.0, z);
  g.position.set(x, y, z);
  flickerLights.push(light);
  return g;
}

function buildGraveMarker(textures: ProceduralTextureSet, variant: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    color: 0x62666e,
    roughness: 0.9,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.85, variant % 2 === 0 ? 1.45 : 1.15, 0.24), stoneMat);
  slab.position.y = variant % 2 === 0 ? 0.72 : 0.58;
  slab.rotation.z = ((variant % 3) - 1) * 0.06;
  slab.castShadow = true;
  g.add(slab);

  if (variant % 2 === 0) {
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), stoneMat);
    crossV.position.y = 1.62;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), stoneMat);
    crossH.position.y = 1.7;
    g.add(crossV, crossH);
  }
  return g;
}

function buildHidingWardrobe(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodNormal,
    color: 0x3b2316,
    roughness: 0.85,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.9), mat);
  box.position.y = 1.15;
  box.castShadow = true;
  g.add(box);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 1.0), mat);
  crown.position.y = 2.36;
  g.add(crown);
  return g;
}

/**
 * Builds a 3D UV-reactive Paranormal Evidence trace node (faint crystalline glyphs until UV beam hits).
 */
function buildEvidenceTraceNode(): THREE.Group {
  const g = new THREE.Group();
  const uvMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.18,
    roughness: 0.2,
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 6, 18), uvMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  for (let i = 0; i < 3; i++) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), uvMat);
    const a = (i / 3) * Math.PI * 2;
    shard.position.set(Math.cos(a) * 0.22, 0.26, Math.sin(a) * 0.22);
    shard.rotation.z = (i - 1) * 0.2;
    g.add(shard);
  }
  return g;
}

export function buildChapterEnvironment(
  scene: THREE.Scene,
  chapter: ChapterDefinition,
  theme: ThemeConfig,
  textures: ProceduralTextureSet,
  quality: GraphicsQuality,
): BuiltEnvironment {
  const group = new THREE.Group();
  const circleColliders: ColliderCircle[] = [];
  const boxColliders: ColliderBox[] = [];
  const interactives: InteractiveNode[] = [];
  const flickerLights: THREE.PointLight[] = [];
  const lanternPivots: THREE.Object3D[] = [];
  const disturbProps: THREE.Object3D[] = [];
  const mistLayers: THREE.Mesh[] = [];
  const rand = seededRand(chapter.id * 9137);

  // 1. Dark Outer Horizon Ground Skirt (below Y=0 so the GLB ground slab at Y=0 sits cleanly on top)
  const outerSkirt = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({
      map: textures.soil,
      color: 0x161719,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );
  outerSkirt.rotation.x = -Math.PI / 2;
  outerSkirt.position.y = -0.42;
  outerSkirt.receiveShadow = true;
  group.add(outerSkirt);

  const horizonGeo = new THREE.CylinderGeometry(72, 76, 16, 36, 1, true);
  const horizonMat = new THREE.MeshBasicMaterial({
    color: theme.skyHex,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const horizon = new THREE.Mesh(horizonGeo, horizonMat);
  horizon.position.y = 7;
  group.add(horizon);

  // 2. Cratered Crimson Blood Moon + Secondary Cold Moon Halo
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(7.6, 26, 24),
    new THREE.MeshBasicMaterial({ map: textures.bloodMoon, color: theme.moonHex }),
  );
  moonMesh.position.set(-14, 41, -68);
  group.add(moonMesh);

  const moonGlow = new THREE.Mesh(
    new THREE.SphereGeometry(12.5, 20, 16),
    new THREE.MeshBasicMaterial({
      color: theme.moonGlowHex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  moonGlow.position.copy(moonMesh.position);
  group.add(moonGlow);

  const coldMoon = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xcfe8ff }),
  );
  coldMoon.position.set(-34, 34, -72);
  group.add(coldMoon);

  // 3. 3D Volumetric Mist Ellipsoids drifting above Y=0 ground
  const mistCount = quality === 'low' ? 6 : 14;
  for (let m = 0; m < mistCount; m++) {
    const mx = (rand() - 0.5) * 38;
    const mz = (rand() - 0.5) * 42;
    const my = 0.45 + rand() * 0.55;
    const mistMat = new THREE.MeshBasicMaterial({
      color: theme.fogHex,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const mist = new THREE.Mesh(new THREE.SphereGeometry(3.5, 10, 8), mistMat);
    mist.scale.set(1.8 + rand() * 0.7, 0.22, 1.3 + rand() * 0.5);
    mist.position.set(mx, my, mz);
    group.add(mist);
    mistLayers.push(mist);
  }

  // 4. Atmospheric Moonlight Accent Lanterns along main trail (non-intrusive lighting)
  for (const [lx, lz] of [[-4.8, 16], [4.8, 2], [-4.8, -14]]) {
    const lamp = buildStreetLamp(flickerLights, lanternPivots, lx, 0, lz, theme.keyHex);
    group.add(lamp);
    group.add(flickerLights[flickerLights.length - 1]);
    circleColliders.push({ x: lx, z: lz, radius: 0.35 });
  }

  // 5. Hiding Wardrobes (placed clear of GLB building footprints)
  for (const [hx, hz] of [[-6.8, 12], [6.8, -10]]) {
    const hideSpot = buildHidingWardrobe(textures);
    hideSpot.position.set(hx, 0, hz);
    group.add(hideSpot);
    circleColliders.push({ x: hx, z: hz, radius: 0.75 });
    interactives.push({
      id: `hide_${hx}_${hz}`,
      type: 'hide',
      label: 'Hide Inside',
      x: hx,
      z: hz,
      radius: 2.3,
      mesh: hideSpot,
    });
  }

  // 6. Genuine 3D Collectibles Seated on Y=0 GLB Ground
  chapter.collectibles.forEach((col) => {
    const node = new THREE.Group();
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.45, 8),
      new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x3b302a, roughness: 0.7 }),
    );
    ped.position.y = 0.22;
    node.add(ped);

    const mesh3D = build3DCollectibleMesh(col.iconKey);
    mesh3D.position.y = 1.02;
    node.add(mesh3D);

    const glowLight = new THREE.PointLight(0xfbbf24, 1.8, 7, 1.7);
    glowLight.position.y = 1.1;
    node.add(glowLight);

    node.position.set(col.x, 0, col.z);
    group.add(node);

    interactives.push({
      id: col.id,
      type: 'collectible',
      label: `Pick up ${col.name}`,
      x: col.x,
      z: col.z,
      radius: 2.4,
      mesh: node,
      payload: col,
    });
  });

  // 7. Discoverable 3D Story Scrolls
  chapter.documents.forEach((doc, idx) => {
    const dx = idx === 0 ? -3.4 : 3.4;
    const dz = 16 - idx * 14;
    const scrollGroup = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.7, 0.8),
      new THREE.MeshStandardMaterial({ map: textures.woodPlank, normalMap: textures.woodNormal, color: 0x4a3324, roughness: 0.85 }),
    );
    crate.position.y = 0.35;
    scrollGroup.add(crate);

    const scroll3D = build3DScrollMesh();
    scroll3D.position.y = 1.06;
    scrollGroup.add(scroll3D);

    scrollGroup.position.set(dx, 0, dz);
    group.add(scrollGroup);
    circleColliders.push({ x: dx, z: dz, radius: 0.55 });

    interactives.push({
      id: doc.id,
      type: 'document',
      label: `Read: ${doc.title}`,
      x: dx,
      z: dz,
      radius: 2.4,
      mesh: scrollGroup,
      payload: doc,
    });
  });

  // 8. Ghost Hunting UV Paranormal Evidence Trace Nodes (3 per chapter, clear of buildings/mausoleum)
  const evidenceCoords: Array<[number, number, string]> = [
    [-3.2, 8.5, 'UV Ectoplasm Footprint'],
    [3.6, -3.5, 'Spectral Cold-Spot Residue'],
    [-6.4, -14.5, 'Cursed Handprint Trace'],
  ];
  evidenceCoords.forEach(([ex, ez, label], idx) => {
    const evMesh = buildEvidenceTraceNode();
    evMesh.position.set(ex, 0, ez);
    group.add(evMesh);
    interactives.push({
      id: `evidence_${chapter.id}_${idx}`,
      type: 'evidence',
      label: `Scan Evidence: ${label}`,
      x: ex,
      z: ez,
      radius: 2.6,
      mesh: evMesh,
      revealed: false,
      payload: { label },
    });
  });

  // 9. Puzzle Terminal Pedestal
  const puzzleX = 3.2;
  const puzzleZ = chapter.exitPosition.z + 3.8;
  const terminal = new THREE.Group();
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.4, 0.9),
    new THREE.MeshStandardMaterial({ map: textures.runeStone, normalMap: textures.cobbleNormal, roughness: 0.65 }),
  );
  plinth.position.y = 0.7;
  terminal.add(plinth);
  const sigilRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.05, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.9 }),
  );
  sigilRing.position.y = 1.72;
  terminal.add(sigilRing);
  terminal.position.set(puzzleX, 0, puzzleZ);
  group.add(terminal);
  circleColliders.push({ x: puzzleX, z: puzzleZ, radius: 0.68 });

  interactives.push({
    id: chapter.puzzle.id,
    type: 'puzzle',
    label: `Solve: ${chapter.puzzle.title}`,
    x: puzzleX,
    z: puzzleZ,
    radius: 2.6,
    mesh: terminal,
    payload: chapter.puzzle,
  });

  // 10. Dramatic 3D Supernatural Exit Portal
  const portal = buildSupernaturalPortal(
    textures,
    chapter.exitPosition.x,
    0,
    chapter.exitPosition.z,
    circleColliders,
  );
  group.add(portal.group);

  interactives.push({
    id: 'exit',
    type: 'exit',
    label: 'Enter Chapter Exit',
    x: chapter.exitPosition.x,
    z: chapter.exitPosition.z,
    radius: 3.1,
    mesh: portal.group,
  });

  scene.add(group);
  return {
    group,
    circleColliders,
    boxColliders,
    interactives,
    flickerLights,
    lanternPivots,
    disturbProps,
    mistLayers,
    moonMesh,
    moonGlow,
    portal,
    vegetation: null,
    exitUnlocked: false,
  };
}
