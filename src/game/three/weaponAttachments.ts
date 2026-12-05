import * as THREE from 'three';
import { WeaponVisualKind } from '../../data/characterModels';

/**
 * Builds composite 3D PBR weapon & horror equipment meshes ready to be attached
 * to character rightHandSocket or leftHandSocket so they animate seamlessly with bones.
 * In normalized GLB rig space: +Z is forward, +Y is up, -Y is down along the hand grip.
 */
export function buildWeaponAttachmentMesh(kind: WeaponVisualKind): THREE.Group | null {
  if (kind === 'none') return null;

  const group = new THREE.Group();
  group.name = `weapon_attach_${kind}`;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.88,
    roughness: 0.24,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    metalness: 0.82,
    roughness: 0.34,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4a2e1b,
    metalness: 0.08,
    roughness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.84,
    roughness: 0.26,
  });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x450a0a,
    emissiveIntensity: 0.35,
    metalness: 0.35,
    roughness: 0.35,
  });

  if (kind === 'iron_knife' || kind === 'ritual_dagger') {
    const isRitual = kind === 'ritual_dagger';
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.12, 8), woodMat);
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.018, 0.026),
      isRitual ? brassMat : darkIronMat,
    );
    guard.position.set(0, 0.055, 0);

    const bladeGeo = new THREE.ConeGeometry(0.024, 0.26, 4);
    bladeGeo.scale(0.35, 1, 1.3);
    const blade = new THREE.Mesh(bladeGeo, isRitual ? bloodMat : steelMat);
    blade.position.set(0, 0.19, 0.01);

    group.add(grip, guard, blade);
    group.rotation.x = Math.PI * 0.42;
    group.position.set(0, -0.02, 0.04);
  } else if (kind === 'nail_bat') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.016, 0.62, 10), woodMat);
    shaft.position.y = 0.24;
    group.add(shaft);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const nail = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.065, 5), steelMat);
      const ny = 0.36 + (i % 3) * 0.07;
      nail.position.set(Math.cos(a) * 0.04, ny, Math.sin(a) * 0.04);
      nail.rotation.z = -Math.cos(a) * (Math.PI / 2);
      nail.rotation.x = Math.sin(a) * (Math.PI / 2);
      group.add(nail);
    }
    group.rotation.x = Math.PI * 0.36;
    group.position.set(0, -0.01, 0.03);
  } else if (kind === 'revolver' || kind === 'hunter_rifle') {
    const isRifle = kind === 'hunter_rifle';
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.048), woodMat);
    grip.position.set(0, -0.03, -0.02);
    grip.rotation.x = -0.25;

    const barrelLen = isRifle ? 0.62 : 0.24;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, barrelLen, 8), darkIronMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, barrelLen * 0.5 - 0.02);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.052, isRifle ? 0.26 : 0.13),
      steelMat,
    );
    frame.position.set(0, 0.032, 0.04);
    group.add(grip, barrel, frame);

    if (isRifle) {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.085, 0.22), woodMat);
      stock.position.set(0, 0.005, -0.14);
      group.add(stock);
    }
    group.position.set(0, -0.02, 0.05);
  } else if (kind === 'flashlight') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.19, 10), darkIronMat);
    body.rotation.x = Math.PI / 2;
    body.position.z = 0.06;

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.045, 10), steelMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.16;

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.027, 0.008, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: 0xffe4a0,
        emissiveIntensity: 2.8,
        roughness: 0.1,
      }),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.185;
    group.add(body, head, lens);
    group.position.set(0, -0.02, 0.03);
  } else if (kind === 'sacred_lantern') {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 12, Math.PI), brassMat);
    handle.position.y = -0.01;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.06, 8), brassMat);
    cap.position.y = -0.06;
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, 0.12, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.6,
        roughness: 0.15,
      }),
    );
    glass.position.y = -0.14;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.03, 8), brassMat);
    base.position.y = -0.21;
    group.add(handle, cap, glass, base);
    group.position.set(0, -0.02, 0.05);
  } else if (kind === 'shaman_staff' || kind === 'eclipse_scepter') {
    const isEclipse = kind === 'eclipse_scepter';
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 1.48, 8),
      isEclipse ? darkIronMat : woodMat,
    );
    pole.position.y = 0.22;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.016, 6, 16),
      isEclipse ? bloodMat : brassMat,
    );
    ring.position.y = 1.02;

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.05, 1),
      new THREE.MeshStandardMaterial({
        color: isEclipse ? 0xef4444 : 0xfbbf24,
        emissive: isEclipse ? 0xdc2626 : 0xf59e0b,
        emissiveIntensity: 2.2,
        roughness: 0.15,
      }),
    );
    orb.position.y = 1.02;
    group.add(pole, ring, orb);
    group.rotation.x = 0.22;
    group.position.set(0, -0.04, 0.05);
  } else if (kind === 'ritual_scythe' || kind === 'crypt_halberd') {
    const isScythe = kind === 'ritual_scythe';
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 1.55, 8), darkIronMat);
    pole.position.y = 0.28;
    group.add(pole);

    if (isScythe) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.022), steelMat);
      blade.position.set(0.18, 1.01, 0);
      blade.rotation.z = -0.28;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), bloodMat);
      tip.position.set(0.39, 0.92, 0);
      tip.rotation.z = -1.95;
      group.add(blade, tip);
    } else {
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 4), steelMat);
      spear.position.y = 1.15;
      const axe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.024), steelMat);
      axe.position.set(0.11, 0.96, 0);
      group.add(spear, axe);
    }
    group.rotation.x = 0.25;
    group.position.set(0, -0.02, 0.04);
  } else if (kind === 'bone_saw') {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.055), woodMat);
    handle.position.set(0, -0.02, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.34, 0.075), steelMat);
    blade.position.set(0, 0.18, 0.015);
    const stain = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.05), bloodMat);
    stain.position.set(0, 0.25, 0.02);
    group.add(handle, blade, stain);
    group.rotation.x = Math.PI * 0.44;
    group.position.set(0, -0.02, 0.04);
  } else if (kind === 'claw_gauntlet') {
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.11, 8), darkIronMat);
    cuff.position.y = 0.01;
    group.add(cuff);
    for (const cx of [-0.026, 0, 0.026]) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.2, 4), steelMat);
      talon.position.set(cx, -0.11, 0.03);
      talon.rotation.x = Math.PI * 0.85;
      group.add(talon);
    }
  }

  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return group;
}
