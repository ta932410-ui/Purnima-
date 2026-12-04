import * as THREE from 'three';
import { ChapterDefinition, GraphicsQuality, ThemeConfig } from '../../types/game';
import { atlasManager } from '../assets/atlasManager';
import { ProceduralTextureSet } from './proceduralTextures';
import { ColliderBox, ColliderCircle, populateForestVegetation, seededRand } from './vegetation';

export interface InteractiveNode {
  id: string;
  type: 'collectible' | 'puzzle' | 'document' | 'hide' | 'exit' | 'npc';
  label: string;
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Object3D;
  consumed?: boolean;
  payload?: unknown;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  circleColliders: ColliderCircle[];
  boxColliders: ColliderBox[];
  interactives: InteractiveNode[];
  flickerLights: THREE.PointLight[];
  moonMesh: THREE.Mesh;
  moonGlow: THREE.Mesh;
  exitGateMesh: THREE.Object3D;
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
    color: wallColor,
    roughness: 0.88,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    color: roofColor,
    roughness: 0.92,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: litWindows ? 0xf59e0b : 0x0b0f17,
    emissive: litWindows ? 0xd97706 : 0x000000,
    emissiveIntensity: litWindows ? 1.4 : 0,
    roughness: 0.25,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.68, 4), roofMat);
  roof.position.y = h + h * 0.34;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, h * 0.65, 0.7), roofMat);
  chimney.position.set(w * 0.28, h + h * 0.35, -d * 0.2);
  g.add(chimney);

  // Door & Windows
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.2, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.75 }),
  );
  door.position.set(0, 1.1, d * 0.5 + 0.05);
  g.add(door);

  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.12), winMat);
    win.position.set(sx * (w * 0.28), h * 0.54, d * 0.5 + 0.05);
    g.add(win);
  }

  return g;
}

function buildStoneWell(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x6b7280, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.bark, color: 0x452d1d, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.0, 12, 1, true), stoneMat);
  base.position.y = 0.5;
  base.castShadow = true;
  g.add(base);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x0a1926, roughness: 0.1, metalness: 0.5 }),
  );
  water.rotation.x = -Math.PI / 2;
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
  const bodyMat = new THREE.MeshStandardMaterial({ map: textures.rustMetal, color: 0x5c3a32, roughness: 0.72, metalness: 0.4 });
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

function buildStreetLamp(flickerLights: THREE.PointLight[], x: number, z: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.45, metalness: 0.8 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 8), ironMat);
  pole.position.y = 2.2;
  pole.castShadow = true;
  g.add(pole);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 2.2 }),
  );
  head.position.set(0, 4.5, 0);
  g.add(head);

  const light = new THREE.PointLight(colorHex, 2.6, 15, 1.6);
  light.position.set(x, 4.3, z);
  g.position.set(x, 0, z);
  flickerLights.push(light);
  return g;
}

function buildGraveMarker(textures: ProceduralTextureSet, variant: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x5c6068, roughness: 0.92 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.85, variant % 2 === 0 ? 1.45 : 1.15, 0.24), stoneMat);
  slab.position.y = variant % 2 === 0 ? 0.72 : 0.58;
  slab.rotation.z = (variant % 3 - 1) * 0.06;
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
  const mat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x3b2316, roughness: 0.85 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.9), mat);
  box.position.y = 1.15;
  box.castShadow = true;
  g.add(box);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 1.0), mat);
  crown.position.y = 2.36;
  g.add(crown);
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
  const rand = seededRand(chapter.id * 9137);

  const densityMultiplier = quality === 'low' ? 0.55 : quality === 'medium' ? 0.8 : 1.0;

  // Extended Ground Plane (never boxed in void!)
  const loc = chapter.locationId;
  const floorTex =
    loc === 'hospital'
      ? textures.hospitalTile
      : loc === 'mansion' || loc === 'cabin'
        ? textures.woodPlank
        : loc === 'crypt'
          ? textures.cobble
          : textures.soil;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: loc === 'hospital' ? 0x8ea6a2 : loc === 'mansion' ? 0x6b4b38 : 0x767a72,
      roughness: loc === 'hospital' ? 0.45 : 0.92,
      metalness: 0.04,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Dirt / Carpet Central Pathway
  const roadColor = loc === 'mansion' ? 0x6b1218 : loc === 'hospital' ? 0x263837 : 0x27201b;
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 62),
    new THREE.MeshStandardMaterial({
      color: roadColor,
      roughness: loc === 'mansion' ? 0.82 : 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.02;
  road.receiveShadow = true;
  group.add(road);

  // Blood Moon / Theme Moon in Sky
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 24, 24),
    new THREE.MeshBasicMaterial({ color: theme.moonHex }),
  );
  moonMesh.position.set(-18, 42, -68);
  group.add(moonMesh);

  const moonGlow = new THREE.Mesh(
    new THREE.CircleGeometry(14, 24),
    new THREE.MeshBasicMaterial({
      color: theme.moonGlowHex,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  moonGlow.position.set(-18, 42, -69);
  moonGlow.lookAt(0, 2, 0);
  group.add(moonGlow);

  // Outdoor vegetation around perimeter (for outdoor chapters or visible exterior beyond windows)
  if (loc === 'village' || loc === 'forest' || loc === 'cabin' || loc === 'cemetery') {
    const veg = populateForestVegetation(
      scene,
      textures,
      circleColliders,
      loc === 'forest' ? 6 : 12,
      48,
      densityMultiplier,
      chapter.id * 401,
    );
    group.add(veg);
  }

  // Location-Specific 3D Architecture
  if (loc === 'village') {
    const houseCoords = [
      [-13, 10, 6, 4.2, 7],
      [13, 8, 6.5, 4.4, 7.5],
      [-14, -8, 7, 4.5, 8],
      [14, -10, 6.2, 4.0, 6.8],
    ];
    houseCoords.forEach(([x, z, w, h, d], idx) => {
      const hMesh = buildHouseOrCabin(w, h, d, textures, 0x6e523e, 0x2a1d17, idx % 2 === 0);
      hMesh.position.set(x, 0, z);
      hMesh.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(hMesh);
      addBoxCollider(boxColliders, x, z, d, w);
    });

    const well = buildStoneWell(textures);
    well.position.set(7.5, 0, 5);
    group.add(well);
    circleColliders.push({ x: 7.5, z: 5, radius: 1.4 });

    const car = buildAbandonedCar(textures);
    car.position.set(-6.5, 0, -2);
    car.rotation.y = 0.45;
    group.add(car);
    circleColliders.push({ x: -6.5, z: -2, radius: 2.1 });

    // Broken Wooden Fences
    for (let f = -18; f <= 18; f += 6) {
      if (Math.abs(f) < 4) continue;
      const fence = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 1.3, 0.22),
        new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x453224, roughness: 0.9 }),
      );
      fence.position.set(f, 0.65, -25.5);
      group.add(fence);
      addBoxCollider(boxColliders, f, -25.5, 5.2, 0.5);
    }

    for (const [lx, lz] of [[-4.5, 16], [4.5, 2], [-4.5, -14]]) {
      const lamp = buildStreetLamp(flickerLights, lx, lz, theme.keyHex);
      group.add(lamp);
      group.add(flickerLights[flickerLights.length - 1]);
    }
  } else if (loc === 'forest') {
    // Wooden Bridge across Dark Creek
    const creek = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x07131e, roughness: 0.08, metalness: 0.55 }),
    );
    creek.rotation.x = -Math.PI / 2;
    creek.position.set(0, 0.03, -6);
    group.add(creek);

    const bridge = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.25, 6.4),
      new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x4d3524, roughness: 0.9 }),
    );
    deck.position.y = 0.2;
    bridge.add(deck);
    for (const rx of [-2.4, 2.4]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.9, 6.4),
        new THREE.MeshStandardMaterial({ map: textures.bark, color: 0x3b281c }),
      );
      rail.position.set(rx, 0.7, 0);
      bridge.add(rail);
    }
    bridge.position.set(0, 0, -6);
    group.add(bridge);

    // Forest Shrine Pillar
    const shrine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 2.6, 6),
      new THREE.MeshStandardMaterial({ map: textures.runeStone, roughness: 0.7 }),
    );
    shrine.position.set(-4.5, 1.3, -12);
    group.add(shrine);
    circleColliders.push({ x: -4.5, z: -12, radius: 0.95 });
  } else if (loc === 'cabin') {
    // Enterable Haunted Cabin in Center + Fireplace + Furniture
    const cabinWallMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x4b3121, roughness: 0.88 });
    // Left, Right, Back walls with open front door gap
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

    // Stone Fireplace with Flickering Fire Light
    const hearth = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.6, 1.4),
      new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x4b4e54, roughness: 0.92 }),
    );
    hearth.position.set(-5.2, 1.3, 0);
    group.add(hearth);
    const fireLight = new THREE.PointLight(0xff6b2b, 4.5, 16, 1.5);
    fireLight.position.set(-4.2, 0.9, 0);
    group.add(fireLight);
    flickerLights.push(fireLight);

    // Wooden Table
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.9, 1.5),
      new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x3b2416, roughness: 0.78 }),
    );
    table.position.set(2, 0.45, 0);
    group.add(table);
    addBoxCollider(boxColliders, 2, 0, 2.6, 1.5);
  } else if (loc === 'mansion') {
    // Gothic Mansion Grand Corridor, Pillars, Staircase & Atlas Portrait Paintings
    const wallMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x2c1813, roughness: 0.85 });
    for (const sx of [-10, 10]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 54), wallMat);
      wall.position.set(sx, 3.1, 0);
      group.add(wall);
      addBoxCollider(boxColliders, sx, 0, 0.8, 54);
    }

    // Ornate Mansion Pillars & Haunted Atlas Portraits
    const portraitTex1 = atlasManager.getSliceTexture('char_bride');
    const portraitTex2 = atlasManager.getSliceTexture('bg_blood_castle');
    for (let z = -16; z <= 16; z += 8) {
      for (const sx of [-5.2, 5.2]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.48, 6.0, 10),
          new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x3f2e28, roughness: 0.7 }),
        );
        pillar.position.set(sx, 3.0, z);
        pillar.castShadow = true;
        group.add(pillar);
        circleColliders.push({ x: sx, z, radius: 0.55 });
      }
      // Portrait on wall
      const pTex = z % 16 === 0 ? portraitTex1 : portraitTex2;
      if (pTex) {
        const frame = new THREE.Mesh(
          new THREE.PlaneGeometry(2.1, 2.6),
          new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.5 }),
        );
        frame.position.set(-9.6, 2.8, z);
        frame.rotation.y = Math.PI / 2;
        group.add(frame);
      }
    }

    // Chandelier light
    const chandLight = new THREE.PointLight(0xffaa44, 4.0, 22, 1.4);
    chandLight.position.set(0, 5.2, 0);
    group.add(chandLight);
    flickerLights.push(chandLight);
  } else if (loc === 'hospital') {
    // St. Purnima Sanatorium: Medical Walls, Patient Beds, Operating Theatre Lamp, Blood Decals
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b4d4b, roughness: 0.72 });
    for (const sx of [-10, 10]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.0, 54), wallMat);
      wall.position.set(sx, 2.5, 0);
      group.add(wall);
      addBoxCollider(boxColliders, sx, 0, 0.8, 54);
    }

    // Patient Beds & Operating Tables
    const bedMat = new THREE.MeshStandardMaterial({ map: textures.rustMetal, color: 0x6b7280, metalness: 0.65, roughness: 0.4 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xb8c2bf, roughness: 0.9 });
    const bloodTex = atlasManager.getSliceTexture('vfx_blood_splat');

    for (let z = -14; z <= 14; z += 7) {
      for (const sx of [-6.8, 6.8]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 1.3), bedMat);
        frame.position.set(sx, 0.33, z);
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.15), sheetMat);
        mattress.position.set(sx, 0.76, z);
        group.add(frame, mattress);
        addBoxCollider(boxColliders, sx, z, 2.4, 1.3);
      }

      const fluoro = new THREE.PointLight(0x5eead4, 2.8, 16, 1.6);
      fluoro.position.set(0, 4.4, z);
      group.add(fluoro);
      flickerLights.push(fluoro);
    }

    if (bloodTex) {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 3.4),
        new THREE.MeshBasicMaterial({ map: bloodTex, transparent: true, depthWrite: false, opacity: 0.85 }),
      );
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(0, 0.03, -2);
      group.add(decal);
    }
  } else if (loc === 'cemetery') {
    // Iron Gates + Rows of Grave Markers + Stone Crypt Mausoleum
    for (let row = -16; row <= 16; row += 5.5) {
      for (const gx of [-11, -7, 7, 11]) {
        const grave = buildGraveMarker(textures, Math.abs(Math.round(row + gx)));
        grave.position.set(gx, 0, row);
        group.add(grave);
        circleColliders.push({ x: gx, z: row, radius: 0.65 });
      }
    }

    // Iron Perimeter Fences
    const ironMat = new THREE.MeshStandardMaterial({ map: textures.rustMetal, color: 0x22262b, metalness: 0.7, roughness: 0.45 });
    for (const sx of [-16, 16]) {
      const fence = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 54), ironMat);
      fence.position.set(sx, 1.1, 0);
      group.add(fence);
      addBoxCollider(boxColliders, sx, 0, 0.5, 54);
    }
  } else {
    // Underground Crypt & Blood Moon Ritual Chamber (Chapters 7, 8, 9)
    const cryptMat = new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x2c2832, roughness: 0.88 });
    for (const sx of [-14, 14]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.0, 56), cryptMat);
      wall.position.set(sx, 3.5, 0);
      group.add(wall);
      addBoxCollider(boxColliders, sx, 0, 1.0, 56);
    }

    // Glowing Pentagram Ritual Circle from Atlas Sheet 1!
    const pentTex = atlasManager.getSliceTexture('vfx_pentagram');
    const altar = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 32),
      pentTex
        ? new THREE.MeshBasicMaterial({ map: pentTex, transparent: true, depthWrite: false })
        : new THREE.MeshBasicMaterial({ color: 0xdc2626, wireframe: true }),
    );
    altar.rotation.x = -Math.PI / 2;
    altar.position.set(0, 0.04, -4);
    group.add(altar);

    // 6 Ritual Stone Pillars with Crimson Torch Flames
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

  // Hiding Spots (2 wardrobes/bushes per chapter for stealth gameplay!)
  for (const [hx, hz] of [[-5.5, 9], [5.5, -9]]) {
    const hideSpot = buildHidingWardrobe(textures);
    hideSpot.position.set(hx, 0, hz);
    group.add(hideSpot);
    circleColliders.push({ x: hx, z: hz, radius: 0.7 });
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

  // Collectibles (3D glowing pedestals with atlas item icons!)
  chapter.collectibles.forEach((col) => {
    const node = new THREE.Group();
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b302a, roughness: 0.7 }),
    );
    ped.position.y = 0.22;
    node.add(ped);

    const iconTex = atlasManager.getSliceTexture(col.iconKey);
    const orb = new THREE.Mesh(
      iconTex ? new THREE.PlaneGeometry(0.85, 0.85) : new THREE.OctahedronGeometry(0.28, 0),
      iconTex
        ? new THREE.MeshBasicMaterial({ map: iconTex, transparent: true, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    orb.position.y = 1.0;
    node.add(orb);

    const glowLight = new THREE.PointLight(0xfbbf24, 1.6, 6, 1.8);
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
      radius: 2.3,
      mesh: node,
      payload: col,
    });
  });

  // Discoverable Story Documents (Scrolls)
  chapter.documents.forEach((doc, idx) => {
    const dx = idx === 0 ? -3.4 : 3.4;
    const dz = 16 - idx * 14;
    const scrollGroup = new THREE.Group();
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.7, 0.8),
      new THREE.MeshStandardMaterial({ map: textures.woodPlank, color: 0x4a3324, roughness: 0.85 }),
    );
    crate.position.y = 0.35;
    scrollGroup.add(crate);

    const scrollTex = atlasManager.getSliceTexture('item_scroll');
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.75),
      scrollTex
        ? new THREE.MeshBasicMaterial({ map: scrollTex, transparent: true, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0x78350f }),
    );
    paper.position.y = 1.08;
    scrollGroup.add(paper);

    scrollGroup.position.set(dx, 0, dz);
    group.add(scrollGroup);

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

  // Puzzle Terminal near the Exit Gate
  const puzzleX = 3.2;
  const puzzleZ = chapter.exitPosition.z + 3.2;
  const terminal = new THREE.Group();
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.35, 0.85),
    new THREE.MeshStandardMaterial({ map: textures.runeStone, roughness: 0.65 }),
  );
  plinth.position.y = 0.68;
  terminal.add(plinth);
  const sigilRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.05, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.8 }),
  );
  sigilRing.position.y = 1.65;
  terminal.add(sigilRing);
  terminal.position.set(puzzleX, 0, puzzleZ);
  group.add(terminal);
  circleColliders.push({ x: puzzleX, z: puzzleZ, radius: 0.65 });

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

  // Exit Portal / Gate Archway (Red when locked -> Blue/Dawn Portal when unlocked!)
  const exitGateMesh = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ map: textures.cobble, color: 0x3b353d, roughness: 0.8 });
  for (const sx of [-2.4, 2.4]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.6, 0.7), pillarMat);
    p.position.set(sx, 2.3, 0);
    p.castShadow = true;
    exitGateMesh.add(p);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.7, 0.8), pillarMat);
  lintel.position.set(0, 4.6, 0);
  exitGateMesh.add(lintel);

  const portalTex = atlasManager.getSliceTexture('vfx_portal_red');
  const portalPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 4.0),
    portalTex
      ? new THREE.MeshBasicMaterial({ map: portalTex, transparent: true, side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  portalPlane.name = 'portalPlane';
  portalPlane.position.set(0, 2.1, 0);
  exitGateMesh.add(portalPlane);

  exitGateMesh.position.set(chapter.exitPosition.x, 0, chapter.exitPosition.z);
  group.add(exitGateMesh);

  interactives.push({
    id: 'exit',
    type: 'exit',
    label: 'Enter Chapter Exit',
    x: chapter.exitPosition.x,
    z: chapter.exitPosition.z,
    radius: 2.8,
    mesh: exitGateMesh,
  });

  // Silence unused rand warning if no trees spawned
  void rand();

  scene.add(group);
  return {
    group,
    circleColliders,
    boxColliders,
    interactives,
    flickerLights,
    moonMesh,
    moonGlow,
    exitGateMesh,
    exitUnlocked: false,
  };
}
