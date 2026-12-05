import * as THREE from 'three';
import { ENEMY_DEFINITIONS, PLAYABLE_CHARACTERS } from '../../data/characters';
import { CharacterId, EnemyType } from '../../types/game';
import { ProceduralTextureSet } from './proceduralTextures';
import { GlbAnimationController } from './glbLoader';

export type ActorAnimState = 'idle' | 'walk' | 'run' | 'crouch' | 'jump' | 'attack' | 'death';

export interface ArticulatedRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee?: THREE.Object3D;
  rightKnee?: THREE.Object3D;
  accessory?: THREE.Object3D;
  auraMesh?: THREE.Mesh;
  flashlightMount?: THREE.Object3D;
  flashlightCone?: THREE.Mesh;
  flashlightLens?: THREE.Mesh;
  glbAnimator?: GlbAnimationController;
  isGlbBacked?: boolean;
}

/**
 * Replaces a procedural bodyPivot's geometry with an asynchronously loaded real `.glb` scene
 * and attaches its AnimationMixer controller while preserving contact shadows, root collision, and aura rings.
 */
export function upgradeRigWithGlb(
  rig: ArticulatedRig,
  glbScene: THREE.Group,
  animator: GlbAnimationController,
): void {
  rig.glbAnimator?.dispose();
  while (rig.bodyPivot.children.length > 0) {
    rig.bodyPivot.remove(rig.bodyPivot.children[0]);
  }
  glbScene.rotation.y = Math.PI;
  rig.bodyPivot.add(glbScene);
  rig.glbAnimator = animator;
  rig.isGlbBacked = true;
}

function addContactShadow(root: THREE.Group, textures: ProceduralTextureSet, radius: number): void {
  const shadowDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.012, 18),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);
}

/**
 * Sets runtime cloak / phase opacity on any character or monster rig without breaking original material flags.
 */
export function setRigCloakOpacity(rig: ArticulatedRig, factor: number): void {
  const clamped = THREE.MathUtils.clamp(factor, 0.04, 1);
  rig.bodyPivot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if (m.userData.baseOpacity === undefined) {
        m.userData.baseOpacity = m.opacity ?? 1;
        m.userData.baseTransparent = m.transparent ?? false;
      }
      const targetOp = m.userData.baseOpacity * clamped;
      m.transparent = clamped < 0.99 || m.userData.baseTransparent;
      m.opacity = targetOp;
    });
  });
}

/**
 * Builds high-detail articulated 3D playable survivors:
 * - Aarav: Open weathered navy denim jacket + rolled sleeves + grey inner crewneck tee +
 *          dark wristwatch + blue jeans + brown leather backpack & tan straps + bearded face & wavy hair + LED flashlight
 * - Mira: Crimson dress + dark flowing hair + scarf + brass lantern
 * - Elder Kael: Layered turban + white beard + mystic robe + gold-tipped staff
 * - Riya: Ranger jacket + ponytail + nailed bat/torch
 */
export function buildPlayerRig(
  charId: CharacterId,
  textures: ProceduralTextureSet,
): ArticulatedRig {
  const def = PLAYABLE_CHARACTERS.find((c) => c.id === charId) ?? PLAYABLE_CHARACTERS[0];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  addContactShadow(root, textures, 0.72);

  const skinMat = new THREE.MeshStandardMaterial({
    map: charId === 'aarav' ? textures.aaravFace : undefined,
    color: charId === 'aarav' ? 0xffffff : 0xc98d6e,
    roughness: 0.64,
    metalness: 0.02,
  });
  const armSkinMat = new THREE.MeshStandardMaterial({
    color: charId === 'mira' ? 0xd29c7f : 0xc48768,
    roughness: 0.66,
    metalness: 0.02,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    map: charId === 'aarav' ? textures.aaravDenim : undefined,
    color: charId === 'aarav' ? 0xffffff : def.coatColor,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.8,
    metalness: 0.06,
  });
  const teeMat = new THREE.MeshStandardMaterial({
    color: charId === 'aarav' ? 0xa3abb8 : charId === 'mira' ? 0x7f1d1d : 0x262630,
    roughness: 0.88,
    metalness: 0.02,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: charId === 'aarav' ? 0x8a5b36 : 0x29211b,
    roughness: 0.72,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x171a21,
    roughness: 0.52,
    metalness: 0.24,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: charId === 'aarav' ? textures.aaravDenim : undefined,
    color: charId === 'aarav' ? 0xcbd5e1 : charId === 'mira' ? 0x881337 : 0x1b212c,
    roughness: 0.86,
    metalness: 0.04,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b130f, roughness: 0.7, metalness: 0.14 });
  const packMat = new THREE.MeshStandardMaterial({
    color: charId === 'aarav' ? 0x4b382a : def.accentColor,
    roughness: 0.86,
    metalness: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: charId === 'elder' ? 0xe5e7eb : 0x120e0d,
    roughness: 0.88,
  });

  // 1. Articulated Hips & Two-Segment Legs + Boots
  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.135, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 4, 8), pantsMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.26, 4, 8), pantsMat);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.13, 0.27), bootMat);
    boot.position.set(0, -0.4, -0.045);
    boot.castShadow = true;
    knee.add(boot);

    hip.add(knee);
    bodyPivot.add(hip);
    return { hip, knee };
  };

  const leftLegPair = buildLeg(-1);
  const rightLegPair = buildLeg(1);

  // 2. Layered Torso: Grey Inner T-Shirt + Open Denim Jacket Lapels + Backpack & Chest Straps
  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);
  bodyPivot.add(torso);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.25), pantsMat);
  pelvis.position.y = 0.02;
  torso.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.27), strapMat);
  belt.position.y = 0.09;
  torso.add(belt);

  // Inner shirt core
  const innerChest = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.34, 6, 10), teeMat);
  innerChest.scale.set(1.06, 1.0, 0.68);
  innerChest.position.y = 0.32;
  innerChest.castShadow = true;
  torso.add(innerChest);

  // Open left & right jacket panels (for Aarav open denim jacket silhouette)
  if (charId === 'aarav' || charId === 'survivor') {
    for (const side of [-1, 1]) {
      const jacketSide = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.48, 0.29), coatMat);
      jacketSide.position.set(side * 0.145, 0.33, 0.01);
      jacketSide.castShadow = true;
      torso.add(jacketSide);

      // Upturned lapel collar wing
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.1), coatMat);
      lapel.position.set(side * 0.11, 0.56, -0.1);
      lapel.rotation.z = side * -0.25;
      torso.add(lapel);
    }
    const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.12), coatMat);
    jacketBack.position.set(0, 0.33, 0.09);
    torso.add(jacketBack);
  } else {
    const outerCoat = new THREE.Mesh(new THREE.CapsuleGeometry(0.215, 0.36, 6, 10), coatMat);
    outerCoat.scale.set(1.08, 1.0, 0.74);
    outerCoat.position.y = 0.32;
    outerCoat.castShadow = true;
    torso.add(outerCoat);
  }

  // Mira skirt / scarf wrap or Elder robe hem
  if (charId === 'mira') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.58, 12), coatMat);
    skirt.position.set(0, -0.18, 0);
    skirt.castShadow = true;
    torso.add(skirt);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), teeMat);
    scarf.rotation.x = Math.PI / 2.2;
    scarf.position.set(0, 0.56, 0.01);
    torso.add(scarf);
  }

  // Jacket Collar
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.048, 6, 12, Math.PI * 1.4), coatMat);
  neckCollar.rotation.x = Math.PI / 2.2;
  neckCollar.rotation.z = -Math.PI * 0.2;
  neckCollar.position.set(0, 0.57, 0.04);
  torso.add(neckCollar);

  // Survival Backpack & Tan Leather Shoulder Straps
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.17), packMat);
  backpack.position.set(0, 0.34, 0.21);
  backpack.castShadow = true;
  torso.add(backpack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 8), strapMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.57, 0.21);
  torso.add(bedroll);

  for (const sx of [-0.115, 0.115]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.44, 0.33), strapMat);
    strap.position.set(sx, 0.34, 0.02);
    torso.add(strap);
  }

  // 3. Head, Jawline, Layered Wavy Hair / Turban / Ponytail
  const head = new THREE.Group();
  head.position.set(0, 0.72, -0.01);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 8), armSkinMat);
  neck.position.y = -0.06;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), skinMat);
  skull.scale.set(0.92, 1.08, 0.96);
  skull.rotation.y = Math.PI;
  skull.castShadow = true;
  head.add(skull);

  if (charId === 'elder') {
    const turban = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.16, 12), hairMat);
    turban.position.set(0, 0.12, 0.01);
    head.add(turban);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 8), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.14, -0.09);
    head.add(beard);
  } else {
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    hairCrown.position.set(0, 0.035, 0.025);
    head.add(hairCrown);

    // Sculpted wavy hair locks / bangs
    for (let w = -2; w <= 2; w++) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.08, 4, 6), hairMat);
      lock.position.set(w * 0.042, 0.125, -0.095 + Math.abs(w) * 0.015);
      lock.rotation.set(0.45, 0, w * 0.14);
      head.add(lock);
    }

    if (charId === 'mira') {
      const backHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 6, 8), hairMat);
      backHair.position.set(0, -0.06, 0.13);
      backHair.rotation.x = 0.12;
      head.add(backHair);
    }
  }
  torso.add(head);

  // 4. Two-Segment Arms: Rolled-Up Denim Sleeves + Exposed Forearms + Wristwatch + Flashlight
  const buildArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.275, 0.5, 0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.21, 4, 8), coatMat);
    upper.position.y = -0.145;
    upper.castShadow = true;
    shoulder.add(upper);

    // Rolled denim cuff at elbow for Aarav
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.018, 6, 10), coatMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.265;
    shoulder.add(cuff);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.31, 0);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.054, 0.19, 4, 8),
      charId === 'aarav' ? armSkinMat : coatMat,
    );
    forearm.position.y = -0.135;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), armSkinMat);
    hand.position.set(0, -0.265, 0);
    elbow.add(hand);

    // Wristwatch on right/left wrist (Aarav holds flashlight with watch visible on wrist)
    if (charId === 'aarav' && side === 1) {
      const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.032, 10), trimMat);
      watchBand.position.y = -0.215;
      elbow.add(watchBand);
      const watchDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e293b, roughness: 0.2, metalness: 0.8 }),
      );
      watchDial.rotation.x = Math.PI / 2;
      watchDial.position.set(0, -0.215, -0.054);
      elbow.add(watchDial);
    }

    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArmPair = buildArm(-1);
  const rightArmPair = buildArm(1);

  // Tactical LED Flashlight (or Brass Lantern for Mira) in Right Hand
  const flashlightGroup = new THREE.Group();
  flashlightGroup.position.set(0, -0.28, -0.06);

  const torchMat = new THREE.MeshStandardMaterial({
    color: charId === 'mira' ? 0xb45309 : 0x262b33,
    roughness: 0.28,
    metalness: 0.88,
  });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.22, 10), torchMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = -0.06;
  flashlightGroup.add(barrel);

  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.06, 10), torchMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.z = -0.18;
  flashlightGroup.add(bezel);

  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe4a0,
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });
  // 3D lens disc (cylinder) rather than 2D CircleGeometry
  const flashlightLens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 10), lensMat);
  flashlightLens.rotation.x = Math.PI / 2;
  flashlightLens.position.z = -0.212;
  flashlightGroup.add(flashlightLens);

  // Volumetric Soft Flashlight Beam Cone cutting through forest mist
  const coneGeo = new THREE.ConeGeometry(1.55, 7.5, 18, 1, true);
  coneGeo.translate(0, -3.75, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xfff1c9) },
      uOpacity: { value: 0.14 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float lengthFade = smoothstep(0.0, 0.95, vUv.y);
        float edgeSoft = pow(abs(dot(vNormal, vViewDir)), 1.3);
        float alpha = lengthFade * edgeSoft * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const flashlightCone = new THREE.Mesh(coneGeo, coneMat);
  flashlightCone.position.z = -0.22;
  flashlightGroup.add(flashlightCone);

  const flashlightMount = new THREE.Object3D();
  flashlightMount.position.set(0, 0, -0.22);
  flashlightGroup.add(flashlightMount);
  rightArmPair.elbow.add(flashlightGroup);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: leftArmPair.shoulder,
    rightArm: rightArmPair.shoulder,
    leftElbow: leftArmPair.elbow,
    rightElbow: rightArmPair.elbow,
    leftLeg: leftLegPair.hip,
    rightLeg: rightLegPair.hip,
    leftKnee: leftLegPair.knee,
    rightKnee: rightLegPair.knee,
    flashlightMount,
    flashlightCone,
    flashlightLens,
  };
}

/**
 * Composite 8–16 part articulated 3D horror monster & ghost rigs for all 12 supernatural archetypes.
 * Used identically inside the 3D world AND in the 3D Ghost Collection Gallery!
 */
export function buildEnemyRig(
  enemyType: EnemyType,
  textures: ProceduralTextureSet,
): ArticulatedRig {
  const def = ENEMY_DEFINITIONS[enemyType];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isBoss = def.isBoss === true;
  const scale = isBoss ? 1.55 : enemyType === 'shadow_child' ? 0.74 : enemyType === 'forest_beast' ? 1.18 : 1.0;
  addContactShadow(root, textures, 0.75 * scale);

  const isGhostly = enemyType === 'ghost' || enemyType === 'weeping_bride' || enemyType === 'moon_mother';
  const primaryMat = new THREE.MeshStandardMaterial({
    color: def.primaryColor,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: isGhostly ? 0.32 : 0.85,
    metalness: enemyType === 'cemetery_guardian' ? 0.45 : 0.1,
    transparent: isGhostly,
    opacity: enemyType === 'ghost' ? 0.76 : isGhostly ? 0.88 : 1.0,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: def.secondaryColor,
    roughness: 0.65,
    metalness: 0.25,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: def.eyeColor,
    emissive: def.eyeColor,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.82, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.82, 0);

  if (enemyType === 'ghost' || enemyType === 'weeping_bride' || enemyType === 'moon_mother' || enemyType === 'blood_priest') {
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.38, 12), primaryMat);
    skirt.position.y = 0.69;
    skirt.castShadow = !isGhostly;
    bodyPivot.add(skirt);

    // Tattered trailing shroud ribbons
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.04), secondaryMat);
      strip.position.set(Math.cos(a) * 0.28, 0.56, Math.sin(a) * 0.28);
      strip.rotation.y = a;
      bodyPivot.add(strip);
    }
  } else {
    const legMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.58, 4, 6), primaryMat);
    legMeshL.position.y = -0.38;
    legMeshL.castShadow = true;
    leftLeg.add(legMeshL);

    const legMeshR = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.58, 4, 6), primaryMat);
    legMeshR.position.y = -0.38;
    legMeshR.castShadow = true;
    rightLeg.add(legMeshR);
  }
  bodyPivot.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.set(0, 1.18, 0);
  const torsoMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(enemyType === 'hollow_man' ? 0.18 : 0.24, 0.44, 6, 8),
    primaryMat,
  );
  torsoMesh.castShadow = !isGhostly;
  torso.add(torsoMesh);

  const shoulderWrap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.22, 0.34), secondaryMat);
  shoulderWrap.position.y = 0.26;
  torso.add(shoulderWrap);

  // Archetype torso details (ribcages, bandages, fur spine)
  if (enemyType === 'zombie' || enemyType === 'cemetery_guardian') {
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe5dec9, roughness: 0.7 });
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.28), boneMat);
      rib.position.set(0, 0.16 - r * 0.11, -0.02);
      torso.add(rib);
    }
  } else if (enemyType === 'hospital_creature') {
    const bandageMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.92 });
    for (let b = 0; b < 4; b++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 6, 12), bandageMat);
      wrap.rotation.x = Math.PI / 2 + (b % 2 === 0 ? 0.15 : -0.15);
      wrap.position.y = -0.1 + b * 0.12;
      torso.add(wrap);
    }
  } else if (enemyType === 'forest_beast') {
    for (let s = 0; s < 4; s++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), secondaryMat);
      tuft.rotation.x = 0.65;
      tuft.position.set(0, 0.32 - s * 0.14, 0.22);
      torso.add(tuft);
    }
  }
  bodyPivot.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), primaryMat);
  head.add(skull);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), eyeMat);
  eyeL.position.set(-0.072, 0.03, -0.175);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), eyeMat);
  eyeR.position.set(0.072, 0.03, -0.175);
  head.add(eyeL, eyeR);

  if (enemyType === 'demon') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.42, 6), secondaryMat);
      horn.position.set(side * 0.14, 0.24, -0.02);
      horn.rotation.z = -side * 0.35;
      head.add(horn);
    }
  } else if (enemyType === 'forest_beast') {
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.22), primaryMat);
    snout.position.set(0, -0.04, -0.22);
    head.add(snout);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 5), primaryMat);
      ear.position.set(side * 0.12, 0.22, 0.02);
      ear.rotation.z = -side * 0.22;
      head.add(ear);
    }
  } else if (enemyType === 'moon_mother') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 6, 18), eyeMat);
    crown.rotation.x = Math.PI / 2.4;
    crown.position.y = 0.28;
    head.add(crown);
    const hairL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.48, 4, 6), new THREE.MeshStandardMaterial({ color: 0x09080a }));
    hairL.position.set(-0.18, -0.08, 0.04);
    const hairR = hairL.clone();
    hairR.position.x = 0.18;
    head.add(hairL, hairR);
  } else if (enemyType === 'weeping_bride') {
    const veil = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 8), secondaryMat);
    veil.position.set(0, -0.05, 0.08);
    head.add(veil);
    const ravenHairL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.45, 4, 6), new THREE.MeshStandardMaterial({ color: 0x0b0a0c }));
    ravenHairL.position.set(-0.16, -0.1, -0.04);
    const ravenHairR = ravenHairL.clone();
    ravenHairR.position.x = 0.16;
    head.add(ravenHairL, ravenHairR);
  } else if (enemyType === 'blood_priest') {
    // Wide-brimmed cult/reaper hat matching key art silhouette
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.035, 14), primaryMat);
    brim.position.y = 0.14;
    const crownHat = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.34, 10), primaryMat);
    crownHat.position.y = 0.3;
    head.add(brim, crownHat);
  } else if (enemyType === 'possessed') {
    const habit = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.48, 10), secondaryMat);
    habit.position.set(0, 0.04, 0.04);
    head.add(habit);
  }
  bodyPivot.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 1.44, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.58, 4, 6), primaryMat);
  armL.position.y = -0.28;
  leftArm.add(armL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 1.44, 0);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.58, 4, 6), primaryMat);
  armR.position.y = -0.28;
  rightArm.add(armR);

  // Clawed fingertips for aggressive monsters
  if (enemyType === 'forest_beast' || enemyType === 'demon' || enemyType === 'moon_mother') {
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.6 });
    for (const armGrp of [leftArm, rightArm]) {
      for (const cx of [-0.04, 0, 0.04]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.15, 4), clawMat);
        claw.rotation.x = Math.PI;
        claw.position.set(cx, -0.64, -0.02);
        armGrp.add(claw);
      }
    }
  }

  let accessory: THREE.Object3D | undefined;
  if (enemyType === 'blood_priest' || enemyType === 'cemetery_guardian') {
    const staff = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6),
      new THREE.MeshStandardMaterial({ color: 0x2a1d19, roughness: 0.7 }),
    );
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.09, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.88, roughness: 0.22 }),
    );
    blade.position.set(-0.26, 0.9, 0);
    blade.rotation.z = 0.28;
    staff.add(pole, blade);
    staff.position.set(0, -0.45, -0.15);
    staff.rotation.x = -0.35;
    rightArm.add(staff);
    accessory = staff;
  }

  bodyPivot.add(leftArm, rightArm);

  let auraMesh: THREE.Mesh | undefined;
  if (isBoss || def.difficultyLevel >= 4) {
    auraMesh = new THREE.Mesh(
      new THREE.TorusGeometry(isBoss ? 1.15 : 0.78, 0.045, 6, 28),
      new THREE.MeshBasicMaterial({
        color: def.eyeColor,
        transparent: true,
        opacity: isBoss ? 0.62 : 0.35,
      }),
    );
    auraMesh.rotation.x = Math.PI / 2;
    auraMesh.position.y = 0.08;
    root.add(auraMesh);
  }

  root.scale.setScalar(scale);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    accessory,
    auraMesh,
  };
}

/**
 * Natural layered skeletal-style procedural animation (Idle, Walk, Run, Crouch, Jump, Attack, Death).
 */
export function animateRig(
  rig: ArticulatedRig,
  state: ActorAnimState,
  time: number,
  phaseOffset = 0,
  turnVelocity = 0,
  camPitch = 0,
  delta = 0.016,
): void {
  const t = time + phaseOffset;

  if (rig.isGlbBacked && rig.glbAnimator) {
    rig.glbAnimator.setState(state);
    rig.glbAnimator.update(delta);
    if (rig.auraMesh) {
      rig.auraMesh.rotation.z = t * 1.2;
      const s = 1 + Math.sin(t * 3) * 0.08;
      rig.auraMesh.scale.set(s, s, 1);
    }
    return;
  }

  if (state === 'death') {
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -Math.PI / 2, 0.14);
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0.2, 0.14);
    return;
  }

  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.16);
  rig.torso.rotation.z = THREE.MathUtils.lerp(rig.torso.rotation.z, THREE.MathUtils.clamp(-turnVelocity * 0.12, -0.18, 0.18), 0.15);

  if (state === 'crouch') {
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.32, 0.2);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.26, 0.18);
    rig.leftLeg.rotation.x = -0.82;
    rig.rightLeg.rotation.x = -0.62;
    if (rig.leftKnee) rig.leftKnee.rotation.x = 1.25;
    if (rig.rightKnee) rig.rightKnee.rotation.x = 1.05;
    rig.leftArm.rotation.x = -0.25;
    rig.rightArm.rotation.x = -0.82 - camPitch * 0.4;
    if (rig.rightElbow) rig.rightElbow.rotation.x = -0.55;
    return;
  }

  if (state === 'jump') {
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0.05, 0.2);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.12, 0.15);
    rig.leftLeg.rotation.x = -0.45;
    rig.rightLeg.rotation.x = 0.25;
    if (rig.leftKnee) rig.leftKnee.rotation.x = 0.85;
    if (rig.rightKnee) rig.rightKnee.rotation.x = 0.45;
    rig.leftArm.rotation.x = -0.6;
    rig.rightArm.rotation.x = -0.95;
    return;
  }

  rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0, 0.2);

  if (state === 'idle') {
    const breath = Math.sin(t * 2.1) * 0.035;
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, breath * 0.5, 0.12);
    rig.head.rotation.y = Math.sin(t * 0.85) * 0.16;
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -camPitch * 0.35, 0.12);
    rig.leftArm.rotation.x = breath;
    rig.rightArm.rotation.x = rig.flashlightMount ? -0.78 - camPitch * 0.65 + breath : -breath;
    if (rig.leftElbow) rig.leftElbow.rotation.x = -0.28;
    if (rig.rightElbow) rig.rightElbow.rotation.x = -0.58;
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, 0.2);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, 0.2);
    if (rig.leftKnee) rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.05, 0.2);
    if (rig.rightKnee) rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.05, 0.2);
  } else if (state === 'walk' || state === 'run') {
    const freq = state === 'run' ? 11.2 : 6.4;
    const amp = state === 'run' ? 0.82 : 0.48;
    const swing = Math.sin(t * freq) * amp;
    const kneeFlexL = Math.max(0, Math.cos(t * freq)) * (state === 'run' ? 0.95 : 0.5);
    const kneeFlexR = Math.max(0, -Math.cos(t * freq)) * (state === 'run' ? 0.95 : 0.5);

    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, state === 'run' ? 0.16 : 0.05, 0.15);
    rig.torso.rotation.y = Math.sin(t * freq) * 0.06;
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, 0, 0.15);
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    if (rig.leftKnee) rig.leftKnee.rotation.x = kneeFlexL;
    if (rig.rightKnee) rig.rightKnee.rotation.x = kneeFlexR;

    rig.leftArm.rotation.x = -swing * 0.85;
    if (rig.leftElbow) rig.leftElbow.rotation.x = state === 'run' ? -0.95 : -0.35;
    rig.rightArm.rotation.x = rig.flashlightMount
      ? -0.82 - camPitch * 0.65 + swing * 0.16
      : swing * 0.85;
    if (rig.rightElbow) rig.rightElbow.rotation.x = rig.flashlightMount ? -0.55 : -0.3;

    rig.bodyPivot.position.y = Math.abs(Math.sin(t * freq)) * (state === 'run' ? 0.08 : 0.035);
  } else if (state === 'attack') {
    const lunge = Math.sin(t * 15) * 1.1;
    rig.rightArm.rotation.x = -1.4 + lunge;
    rig.leftArm.rotation.x = -0.8 - lunge * 0.4;
    if (rig.rightElbow) rig.rightElbow.rotation.x = -0.2;
    rig.bodyPivot.rotation.x = 0.24;
  }

  if (rig.auraMesh) {
    rig.auraMesh.rotation.z = t * 1.2;
    const s = 1 + Math.sin(t * 3) * 0.08;
    rig.auraMesh.scale.set(s, s, 1);
  }
}
