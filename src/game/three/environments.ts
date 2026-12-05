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
  const loc = chapter.locationId;

  const densityMultiplier = quality === 'low' ? 0.6 : quality === 'medium' ? 0.85 : 1.08;

  // 1. Sculpted Rolling Terrain & Wet Cobblestone / Muddy Pathway
  const terrain = buildSculptedTerrain(loc, textures, theme);
  group.add(terrain);

  // 2. Cratered Crimson Blood Moon + Secondary Cold Moon Halo (Key Art Sky Composition)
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
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  moonGlow.position.copy(moonMesh.position);
  group.add(moonGlow);

  // Secondary pale cold moon offset left-background as in key art
  const coldMoon = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xcfe8ff }),
  );
  coldMoon.position.set(-34, 34, -72);
  group.add(coldMoon);

  // 3. Detailed 100%-3D Forest Vegetation, Skulls, Wildflowers, Boulders & Volumetric 3D Mist
  let vegetation: VegetationHandle | null = null;
  if (loc === 'village' || loc === 'forest' || loc === 'cabin' || loc === 'cemetery') {
    vegetation = populateForestVegetation(
      scene,
      loc,
      textures,
      circleColliders,
      loc === 'forest' ? 6.2 : 10.5,
      48,
      densityMultiplier,
      chapter.id * 401,
    );
    group.add(vegetation.group);

    // 3D Volumetric Mist Ellipsoids (zero 2D PlaneGeometry)
    const mistCount = quality === 'low' ? 7 : 15;
    for (let m = 0; m < mistCount; m++) {
      const mx = (rand() - 0.5) * 38;
      const mz = (rand() - 0.5) * 44;
      const my = getTerrainHeight(mx, mz, loc) + 0.55 + rand() * 0.55;
      const mistMat = new THREE.MeshBasicMaterial({
        color: theme.fogHex,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const mist = new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 8), mistMat);
      mist.scale.set(1.8 + rand() * 0.7, 0.22, 1.3 + rand() * 0.5);
      mist.position.set(mx, my, mz);
      group.add(mist);
      mistLayers.push(mist);
    }

    // Looming 3D Gothic Haunted Mansion Overlook on distant northern hill
    const overlook = buildDistantHauntedMansion(textures);
    overlook.position.set(22, getTerrainHeight(22, -46, loc) + 1.5, -46);
    overlook.rotation.y = -0.35;
    group.add(overlook);
  }

  // 4. Location-Specific 3D Architecture Seated on Terrain Height
  if (loc === 'village') {
    const houseCoords = [
      [-13, 10, 6, 4.2, 7],
      [13, 8, 6.5, 4.4, 7.5],
      [-14, -8, 7, 4.5, 8],
      [14, -10, 6.2, 4.0, 6.8],
    ];
    houseCoords.forEach(([x, z, w, h, d], idx) => {
      const hMesh = buildHouseOrCabin(w, h, d, textures, 0x6e523e, 0x2a1d17, idx % 2 === 0);
      hMesh.position.set(x, getTerrainHeight(x, z, loc) - 0.15, z);
      hMesh.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(hMesh);
      addBoxCollider(boxColliders, x, z, d, w);
    });

    // Wrought-Iron Cemetery Gate & Stone Cross Pillars flanking central path
    const gateZ = -12;
    const gate = buildWroughtIronGate(textures, 7.2);
    gate.position.set(Math.sin(gateZ * 0.12) * 1.4, getTerrainHeight(0, gateZ, loc) - 0.08, gateZ);
    group.add(gate);
    circleColliders.push({ x: gate.position.x - 5.4, z: gateZ, radius: 0.65 });
    circleColliders.push({ x: gate.position.x + 5.4, z: gateZ, radius: 0.65 });

    const wellY = getTerrainHeight(7.5, 5, loc);
    const well = buildStoneWell(textures);
    well.position.set(7.5, wellY, 5);
    group.add(well);
    circleColliders.push({ x: 7.5, z: 5, radius: 1.45 });
    disturbProps.push(well);

    const carY = getTerrainHeight(-6.5, -2, loc);
    const car = buildAbandonedCar(textures);
    car.position.set(-6.5, carY, -2);
    car.rotation.y = 0.45;
    group.add(car);
    circleColliders.push({ x: -6.5, z: -2, radius: 2.15 });

    for (let f = -18; f <= 18; f += 5.2) {
      if (Math.abs(f) < 4.5) continue;
      const fence = buildBrokenFenceSegment(textures, rand);
      fence.position.set(f, getTerrainHeight(f, -24.5, loc), -24.5);
      group.add(fence);
      addBoxCollider(boxColliders, f, -24.5, 4.6, 0.5);
    }
    for (const [fx, fz, rotY] of [[-5.6, 13, 1.48], [5.8, -11, -1.52], [-5.8, -15, 1.62]]) {
      const sideFence = buildBrokenFenceSegment(textures, rand);
      sideFence.position.set(fx, getTerrainHeight(fx, fz, loc), fz);
      sideFence.rotation.y = rotY;
      group.add(sideFence);
      addBoxCollider(boxColliders, fx, fz, 0.65, 4.4);
    }

    for (const [lx, lz] of [[-4.5, 16], [4.5, 2], [-4.5, -14]]) {
      const ly = getTerrainHeight(lx, lz, loc);
      const lamp = buildStreetLamp(flickerLights, lanternPivots, lx, ly, lz, theme.keyHex);
      group.add(lamp);
      group.add(flickerLights[flickerLights.length - 1]);
      circleColliders.push({ x: lx, z: lz, radius: 0.35 });
    }
  } else if (loc === 'forest') {
    const creek = new THREE.Mesh(
      new THREE.BoxGeometry(90, 0.08, 5.4),
      new THREE.MeshPhysicalMaterial({ color: 0x07131e, roughness: 0.06, metalness: 0.55, clearcoat: 1.0 }),
    );
    creek.position.set(0, -0.2, -6);
    group.add(creek);

    const bridge = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.25, 6.4),
      new THREE.MeshStandardMaterial({
        map: textures.woodPlank,
        normalMap: textures.woodNormal,
        color: 0x5c3e28,
        roughness: 0.88,
      }),
    );
    deck.position.y = 0.2;
    bridge.add(deck);
    for (const rx of [-2.4, 2.4]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.9, 6.4),
        new THREE.MeshStandardMaterial({ map: textures.bark, normalMap: textures.barkNormal, color: 0x3b281c }),
      );
      rail.position.set(rx, 0.7, 0);
      bridge.add(rail);
      addBoxCollider(boxColliders, rx, -6, 0.35, 6.4);
    }
    bridge.position.set(0, 0, -6);
    group.add(bridge);

    const shrineY = getTerrainHeight(-4.5, -12, loc);
    const shrine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 2.6, 6),
      new THREE.MeshStandardMaterial({ map: textures.runeStone, roughness: 0.7 }),
    );
    shrine.position.set(-4.5, shrineY + 1.3, -12);
    group.add(shrine);
    circleColliders.push({ x: -4.5, z: -12, radius: 0.95 });
    disturbProps.push(shrine);
  } else if (loc === 'cabin') {
    const cabinWallMat = new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      normalMap: textures.woodNormal,
      color: 0x4b3121,
      roughness: 0.88,
    });
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 13), cabinWallMat);
    leftW.position.set(-7, 2.1, 0);
    const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 13), cabinWallMat);
    rightW.position.set(7, 2.1, 0);
    const backL = new THREE.Mesh(new THREE.BoxGeometry(5, 4.2, 0.4), cabinWallMat);
    backL.position.set(-4.5, 2.1, -6.5);
    const backR = new THREE.Mesh(new THREE.BoxGeometry(5, 4.2, 0.4), cabinWallMat);
    backR.position.set(4.5, 2.1, -6.5);
    group.add(leftW, rightW, backL, backR);
    addBoxCollider(boxColliders, -7, 0, 0.6, 13);
    addBoxCollider(boxColliders, 7, 0, 0.6, 13);
    addBoxCollider(boxColliders, -4.5, -6.5, 5, 0.6);
    addBoxCollider(boxColliders, 4.5, -6.5, 5, 0.6);

    const hearth = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.6, 1.4),
      new THREE.MeshStandardMaterial({ map: textures.cobble, normalMap: textures.cobbleNormal, color: 0x4b4e54, roughness: 0.92 }),
    );
    hearth.position.set(-5.2, 1.3, 0);
    group.add(hearth);
    addBoxCollider(boxColliders, -5.2, 0, 2.8, 1.4);

    const fireLight = new THREE.PointLight(0xff6b2b, 4.8, 16, 1.5);
    fireLight.position.set(-4.2, 0.9, 0);
    group.add(fireLight);
    flickerLights.push(fireLight);

    const table = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.9, 1.5),
      new THREE.MeshStandardMaterial({ map: textures.woodPlank, normalMap: textures.woodNormal, color: 0x3b2416, roughness: 0.78 }),
    );
    table.position.set(2, 0.45, 0);
    group.add(table);
    addBoxCollider(boxColliders, 2, 0, 2.6, 1.5);
    disturbProps.push(table);
  } else if (loc === 'mansion') {
    const wallMat = new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      normalMap: textures.woodNormal,
      color: 0x2c1813,
      roughness: 0.85,
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.8, roughness: 0.3 });
    for (const sx of [-10, 10]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 54), wallMat);
      wall.position.set(sx, 3.1, 0);
      group.add(wall);
      addBoxCollider(boxColliders, sx, 0, 0.8, 54);
    }

    for (let z = -16; z <= 16; z += 8) {
      for (const sx of [-5.2, 5.2]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.48, 6.0, 10),
          new THREE.MeshStandardMaterial({ map: textures.cobble, normalMap: textures.cobbleNormal, color: 0x3f2e28, roughness: 0.7 }),
        );
        pillar.position.set(sx, 3.0, z);
        pillar.castShadow = true;
        group.add(pillar);
        circleColliders.push({ x: sx, z, radius: 0.55 });
      }
      // Sculpted 3D Gothic Wall Frame & Relief Crest + Sconce (no 2D PlaneGeometry portrait)
      const relief = new THREE.Group();
      const frameBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 1.9), brassMat);
      const innerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 1.5), wallMat);
      const crestOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brassMat);
      crestOrb.position.x = 0.14;
      relief.add(frameBox, innerPanel, crestOrb);
      relief.position.set(-9.6, 2.8, z);
      group.add(relief);
      disturbProps.push(relief);
    }

    const chandLight = new THREE.PointLight(0xffaa44, 4.2, 22, 1.4);
    chandLight.position.set(0, 5.2, 0);
    group.add(chandLight);
    flickerLights.push(chandLight);
  } else if (loc === 'hospital') {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b4d4b, roughness: 0.72 });
    for (const sx of [-10, 10]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.0, 54), wallMat);
      wall.position.set(sx, 2.5, 0);
      group.add(wall);
      addBoxCollider(boxColliders, sx, 0, 0.8, 54);
    }

    const bedMat = new THREE.MeshStandardMaterial({ map: textures.rustMetal, color: 0x6b7280, metalness: 0.65, roughness: 0.4 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xb8c2bf, roughness: 0.9 });

    for (let z = -14; z <= 14; z += 7) {
      for (const sx of [-6.8, 6.8]) {
        const bed = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 1.3), bedMat);
        frame.position.y = 0.33;
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.15), sheetMat);
        mattress.position.y = 0.76;
        bed.add(frame, mattress);
        bed.position.set(sx, 0, z);
        group.add(bed);
        addBoxCollider(boxColliders, sx, z, 2.4, 1.3);
        disturbProps.push(bed);
      }

      const fluoro = new THREE.PointLight(0x5eead4, 2.8, 16, 1.6);
      fluoro.position.set(0, 4.4, z);
      group.add(fluoro);
      flickerLights.push(fluoro);
    }

    // 3D Crimson Ichor Puddle & Fallen Surgical IV Stand
    const puddle = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.65, 0.015, 16),
      new THREE.MeshPhysicalMaterial({ color: 0x7f1d1d, roughness: 0.14, metalness: 0.2, clearcoat: 0.9 }),
    );
    puddle.position.set(0, 0.02, -2);
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 8), bedMat);
    ivPole.position.set(0.9, 0.25, -2);
    ivPole.rotation.z = 1.38;
    group.add(puddle, ivPole);
    disturbProps.push(ivPole);
  } else if (loc === 'cemetery') {
    for (let row = -16; row <= 16; row += 5.5) {
      for (const gx of [-11, -7, 7, 11]) {
        const gy = getTerrainHeight(gx, row, loc);
        const grave = buildGraveMarker(textures, Math.abs(Math.round(row + gx)));
        grave.position.set(gx, gy, row);
        group.add(grave);
        circleColliders.push({ x: gx, z: row, radius: 0.65 });
        disturbProps.push(grave);
      }
    }

    const gate = buildWroughtIronGate(textures, 7.6);
    gate.position.set(0, getTerrainHeight(0, 12, loc) - 0.06, 12);
    group.add(gate);

    const ironMat = new THREE.MeshStandardMaterial({ map: textures.rustMetal, color: 0x22262b, metalness: 0.7, roughness: 0.45 });
    for (const sx of [-16, 16]) {
      const fence = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 54), ironMat);
      fence.position.set(sx, getTerrainHeight(sx, 0, loc) + 1.1, 0);
      group.add(fence);
      addBoxCollider(boxColliders, sx, 0, 0.5, 54);
    }
  } else {
    const cryptMat = new THREE.MeshStandardMaterial({
      map: textures.cobble,
      normalMap: textures.cobbleNormal,
      color: 0x2c2832,
      roughness: 0.88,
    });
    for (const sx of [-14, 14]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.0, 56), cryptMat);
      wall.position.set(sx, 3.5, 0);
      group.add(wall);
      addBoxCollider(boxColliders, sx, 0, 1.0, 56);
    }

    // 3D Raised Ritual Altar Dais & Glowing Inlaid Sigil Bars
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.9, 0.24, 24), cryptMat);
    dais.position.set(0, 0.12, -4);
    group.add(dais);
    const sigilMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 1.8 });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.09, 6, 36), sigilMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(0, 0.26, -4);
    group.add(outerRing);
    for (let s = 0; s < 5; s++) {
      const a1 = (s / 5) * Math.PI * 2;
      const a2 = ((s + 2) / 5) * Math.PI * 2;
      const x1 = Math.cos(a1) * 5.4;
      const z1 = -4 + Math.sin(a1) * 5.4;
      const x2 = Math.cos(a2) * 5.4;
      const z2 = -4 + Math.sin(a2) * 5.4;
      const len = Math.hypot(x2 - x1, z2 - z1);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, len), sigilMat);
      bar.position.set((x1 + x2) * 0.5, 0.27, (z1 + z2) * 0.5);
      bar.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      group.add(bar);
    }

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 8.5;
      const pz = -4 + Math.sin(a) * 8.5;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 5.8, 8), cryptMat);
      pillar.position.set(px, 2.9, pz);
      pillar.castShadow = true;
      group.add(pillar);
      circleColliders.push({ x: px, z: pz, radius: 0.75 });

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.65, 6),
        new THREE.MeshBasicMaterial({ color: theme.accent }),
      );
      flame.position.set(px, 6.1, pz);
      group.add(flame);

      const tLight = new THREE.PointLight(theme.keyHex, 3.0, 18, 1.5);
      tLight.position.set(px, 6.0, pz);
      group.add(tLight);
      flickerLights.push(tLight);
    }
  }

  // 5. Hiding Spots
  for (const [hx, hz] of [[-5.5, 9], [5.5, -9]]) {
    const hy = getTerrainHeight(hx, hz, loc);
    const hideSpot = buildHidingWardrobe(textures);
    hideSpot.position.set(hx, hy, hz);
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

  // 6. Genuine 3D Collectibles Seated on Terrain Height
  chapter.collectibles.forEach((col) => {
    const cy = getTerrainHeight(col.x, col.z, loc);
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

    node.position.set(col.x, cy, col.z);
    group.add(node);

    interactives.push({
      id: col.id,
      type: 'collectible',
      label: `Pick up ${col.name}`,
      x: col.x,
      z: col.z,
      radius: 2.3,
      mesh: node,
      payload: col,
    });
  });

  // 7. Discoverable 3D Story Scrolls
  chapter.documents.forEach((doc, idx) => {
    const dx = idx === 0 ? -3.4 : 3.4;
    const dz = 16 - idx * 14;
    const dy = getTerrainHeight(dx, dz, loc);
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

    scrollGroup.position.set(dx, dy, dz);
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

  // 8. Ghost Hunting UV Paranormal Evidence Trace Nodes (3 per chapter)
  const evidenceCoords: Array<[number, number, string]> = [
    [-2.8, 8.5, 'UV Ectoplasm Footprint'],
    [2.6, -3.5, 'Spectral Cold-Spot Residue'],
    [-2.4, -14.5, 'Cursed Handprint Trace'],
  ];
  evidenceCoords.forEach(([ex, ez, label], idx) => {
    const ey = getTerrainHeight(ex, ez, loc);
    const evMesh = buildEvidenceTraceNode();
    evMesh.position.set(ex, ey, ez);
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
  const puzzleY = getTerrainHeight(puzzleX, puzzleZ, loc);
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
  terminal.position.set(puzzleX, puzzleY, puzzleZ);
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
  const portalY = getTerrainHeight(chapter.exitPosition.x, chapter.exitPosition.z, loc);
  const portal = buildSupernaturalPortal(
    textures,
    chapter.exitPosition.x,
    portalY,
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
    vegetation,
    exitUnlocked: false,
  };
}
