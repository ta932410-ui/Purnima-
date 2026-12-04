import * as THREE from 'three';
import { ENEMY_DEFINITIONS, PLAYABLE_CHARACTERS } from '../../data/characters';
import { CharacterId, EnemyType } from '../../types/game';
import { ProceduralTextureSet } from './proceduralTextures';

export type ActorAnimState = 'idle' | 'walk' | 'run' | 'crouch' | 'attack' | 'death';

export interface ArticulatedRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  accessory?: THREE.Object3D;
  auraMesh?: THREE.Mesh;
  flashlightMount?: THREE.Object3D;
}

function addContactShadow(root: THREE.Group, textures: ProceduralTextureSet, radius: number): void {
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);
}

/**
 * Composite 8–11 part articulated 3D protagonist model (Aarav, Mira, Elder Kael, Riya).
 */
export function buildPlayerRig(
  charId: CharacterId,
  textures: ProceduralTextureSet,
): ArticulatedRig {
  const def = PLAYABLE_CHARACTERS.find((c) => c.id === charId) ?? PLAYABLE_CHARACTERS[0];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  addContactShadow(root, textures, 0.65);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99679, roughness: 0.72, metalness: 0.02 });
  const coatMat = new THREE.MeshStandardMaterial({ color: def.coatColor, roughness: 0.85, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1b212c, roughness: 0.88, metalness: 0.04 });
  const gearMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.4, metalness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: charId === 'elder' ? 0xd4d4d8 : 0x120f0f,
    roughness: 0.9,
  });

  // Legs (2)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.78, 0);
  const legGeo = new THREE.CapsuleGeometry(0.1, 0.56, 4, 6);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.36;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.78, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.36;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  bodyPivot.add(rightLeg);

  // Torso + Coat collar + Backpack/Shawl (3 parts)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), coatMat);
  torso.position.y = 1.1;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.18), gearMat);
  backpack.position.set(0, 1.12, 0.2);
  backpack.castShadow = true;
  bodyPivot.add(backpack);

  // Head + Hair/Turban (2 parts)
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(
    charId === 'elder' ? new THREE.CylinderGeometry(0.18, 0.19, 0.15, 10) : new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat,
  );
  hair.position.y = charId === 'elder' ? 0.12 : 0.03;
  head.add(hair);
  bodyPivot.add(head);

  // Arms + Flashlight/Lantern mount (4 parts)
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.44, 4, 6);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.34, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, coatMat);
  leftArmMesh.position.y = -0.24;
  leftArm.add(leftArmMesh);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.34, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, coatMat);
  rightArmMesh.position.y = -0.24;
  rightArm.add(rightArmMesh);

  const flashlight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.038, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.3, metalness: 0.85 }),
  );
  flashlight.rotation.x = Math.PI / 2;
  flashlight.position.set(0, -0.45, -0.14);
  rightArm.add(flashlight);

  const flashlightMount = new THREE.Object3D();
  flashlightMount.position.set(0, -0.45, -0.26);
  rightArm.add(flashlightMount);
  bodyPivot.add(rightArm);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    flashlightMount,
  };
}

/**
 * Composite 5–12 part articulated 3D horror monster rigs for all 12 enemy archetypes.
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
  addContactShadow(root, textures, 0.72 * scale);

  const isGhostly = enemyType === 'ghost' || enemyType === 'weeping_bride';
  const primaryMat = new THREE.MeshStandardMaterial({
    color: def.primaryColor,
    roughness: isGhostly ? 0.35 : 0.85,
    metalness: enemyType === 'cemetery_guardian' ? 0.45 : 0.1,
    transparent: isGhostly,
    opacity: isGhostly ? 0.84 : 1.0,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: def.secondaryColor,
    roughness: 0.65,
    metalness: 0.25,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: def.eyeColor,
    emissive: def.eyeColor,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.82, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.82, 0);

  if (enemyType === 'ghost' || enemyType === 'weeping_bride' || enemyType === 'moon_mother') {
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 10), primaryMat);
    skirt.position.y = 0.68;
    skirt.castShadow = !isGhostly;
    bodyPivot.add(skirt);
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

  // Torso + Rib/Cloak accent
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.3), primaryMat);
  torso.position.y = 1.18;
  torso.castShadow = !isGhostly;
  bodyPivot.add(torso);

  const shoulderWrap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.34), secondaryMat);
  shoulderWrap.position.y = 1.45;
  bodyPivot.add(shoulderWrap);

  // Head + Glowing Eyes + Unique Monster Feature (Horns, Crown, Hair, Skull Jaw)
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), primaryMat);
  head.add(skull);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
  eyeL.position.set(-0.07, 0.03, -0.17);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
  eyeR.position.set(0.07, 0.03, -0.17);
  head.add(eyeL, eyeR);

  if (enemyType === 'demon' || enemyType === 'forest_beast') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.36, 6), secondaryMat);
      horn.position.set(side * 0.13, 0.22, -0.02);
      horn.rotation.z = -side * 0.35;
      head.add(horn);
    }
  } else if (enemyType === 'moon_mother') {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 6, 16), eyeMat);
    crown.rotation.x = Math.PI / 2.4;
    crown.position.y = 0.26;
    head.add(crown);
  } else if (enemyType === 'weeping_bride') {
    const veil = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.52, 8), secondaryMat);
    veil.position.set(0, -0.05, 0.08);
    head.add(veil);
  }
  bodyPivot.add(head);

  // Arms + Claws / Scythe
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 1.44, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.56, 4, 6), primaryMat);
  armL.position.y = -0.28;
  leftArm.add(armL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 1.44, 0);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.56, 4, 6), primaryMat);
  armR.position.y = -0.28;
  rightArm.add(armR);

  let accessory: THREE.Object3D | undefined;
  if (enemyType === 'blood_priest' || enemyType === 'cemetery_guardian') {
    const staff = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.85, 6),
      new THREE.MeshStandardMaterial({ color: 0x2a1d19, roughness: 0.7 }),
    );
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.08, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.88, roughness: 0.22 }),
    );
    blade.position.set(-0.24, 0.88, 0);
    blade.rotation.z = 0.28;
    staff.add(pole, blade);
    staff.position.set(0, -0.45, -0.15);
    staff.rotation.x = -0.35;
    rightArm.add(staff);
    accessory = staff;
  }

  bodyPivot.add(leftArm, rightArm);

  let auraMesh: THREE.Mesh | undefined;
  if (isBoss) {
    auraMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 24),
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    );
    auraMesh.rotation.x = -Math.PI / 2;
    auraMesh.position.y = 0.06;
    root.add(auraMesh);
  }

  root.scale.setScalar(scale);

  return {
    root,
    bodyPivot,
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
 * Procedural animation state machine (Idle, Walk, Run, Crouch, Attack, Death).
 */
export function animateRig(
  rig: ArticulatedRig,
  state: ActorAnimState,
  time: number,
  phaseOffset = 0,
): void {
  const t = time + phaseOffset;

  if (state === 'death') {
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -Math.PI / 2, 0.14);
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0.2, 0.14);
    return;
  }

  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.15);

  if (state === 'crouch') {
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, -0.36, 0.2);
    rig.leftLeg.rotation.x = -0.65;
    rig.rightLeg.rotation.x = 0.45;
    rig.leftArm.rotation.x = -0.4;
    rig.rightArm.rotation.x = -0.85;
    return;
  }

  rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, 0, 0.2);

  if (state === 'idle') {
    const breath = Math.sin(t * 2.2) * 0.04;
    rig.head.rotation.y = Math.sin(t * 0.9) * 0.12;
    rig.leftArm.rotation.x = breath;
    rig.rightArm.rotation.x = rig.flashlightMount ? -0.95 + breath : -breath;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
  } else if (state === 'walk' || state === 'run') {
    const freq = state === 'run' ? 11.5 : 6.5;
    const amp = state === 'run' ? 0.85 : 0.48;
    const swing = Math.sin(t * freq) * amp;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.85;
    rig.rightArm.rotation.x = rig.flashlightMount ? -1.05 + swing * 0.2 : swing * 0.85;
    rig.bodyPivot.position.y = Math.abs(Math.sin(t * freq)) * (state === 'run' ? 0.09 : 0.04);
  } else if (state === 'attack') {
    const lunge = Math.sin(t * 14) * 1.1;
    rig.rightArm.rotation.x = -1.4 + lunge;
    rig.leftArm.rotation.x = -0.8 - lunge * 0.4;
    rig.bodyPivot.rotation.x = 0.25;
  }

  if (rig.auraMesh) {
    rig.auraMesh.rotation.z = t * 1.2;
    const s = 1 + Math.sin(t * 3) * 0.08;
    rig.auraMesh.scale.set(s, s, 1);
  }
}
