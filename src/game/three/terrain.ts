import * as THREE from 'three';
import { LocationId, ThemeConfig } from '../../types/game';
import { ProceduralTextureSet } from './proceduralTextures';

/**
 * Deterministic terrain elevation shared by ground mesh, trees, props, player, enemies, and camera collision.
 * Keeps building footprints, indoor floors, and central path smooth while sculpting realistic rolling forest terrain.
 */
export function getTerrainHeight(x: number, z: number, locationId: LocationId): number {
  if (locationId === 'mansion' || locationId === 'hospital' || locationId === 'crypt') {
    return 0;
  }

  // Smooth fade-out near central pathway (|x| < 3.6) so walking stays crisp
  const pathFlat = THREE.MathUtils.smoothstep(Math.abs(x), 2.4, 7.2);

  // Subtle macro hills & organic micro-undulation
  const hills =
    Math.sin(x * 0.09) * Math.cos(z * 0.085) * 1.45 +
    Math.sin(x * 0.21 + 1.1) * Math.sin(z * 0.17 - 0.6) * 0.52;

  let h = hills * pathFlat;

  // Perimeter forest ridge rising gently at outer edges (natural horizon enclosure)
  const r = Math.hypot(x, z);
  const rim = THREE.MathUtils.smoothstep(r, 32, 68) * 5.2;
  h += rim;

  // Flatten around village house footprints or cabin interior
  if (locationId === 'cabin') {
    const inCabin = THREE.MathUtils.smoothstep(Math.max(Math.abs(x) - 8, Math.abs(z) - 8), 0, 5);
    h *= inCabin;
  } else if (locationId === 'forest') {
    // Sunken creek bed around z = -6
    const creekDip = Math.exp(-Math.pow((z + 6) / 2.9, 2)) * -0.55;
    h += creekDip * THREE.MathUtils.smoothstep(Math.abs(x), 2.6, 5.0);
  }

  // Gentle raised dais plateau near northern exit portal (z ≈ -26)
  const portalFlatten = THREE.MathUtils.smoothstep(Math.hypot(x, z + 26), 4.5, 11);
  h = h * portalFlatten + (1 - portalFlatten) * 0.05;

  return h;
}

export function buildSculptedTerrain(
  locationId: LocationId,
  textures: ProceduralTextureSet,
  theme: ThemeConfig,
): THREE.Group {
  const terrainGroup = new THREE.Group();
  const isIndoor = locationId === 'mansion' || locationId === 'hospital' || locationId === 'crypt';

  const segs = isIndoor ? 24 : 96;
  const geo = new THREE.PlaneGeometry(180, 180, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z, locationId);
    pos.setY(i, y);

    if (isIndoor) {
      col.setRGB(1, 1, 1);
    } else {
      // Blend muddy path center -> damp moss/pine-needle soil -> shadowy ridge forest floor
      const onPath = 1 - THREE.MathUtils.smoothstep(Math.abs(x + Math.sin(z * 0.12) * 1.4), 1.6, 4.4);
      const damp = 0.5 + 0.5 * Math.sin(x * 0.35 + z * 0.28);
      if (onPath > 0.35) {
        col.setRGB(0.46, 0.36, 0.29).lerp(new THREE.Color(0x30241c), damp * 0.45);
      } else {
        col.setRGB(0.32, 0.39, 0.28).lerp(new THREE.Color(0x231d17), damp * 0.65);
      }
      if (locationId === 'cemetery') {
        col.lerp(new THREE.Color(0x3a4654), 0.38);
      }
      if (y > 2.0) {
        col.multiplyScalar(0.75);
      }
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const floorTex =
    locationId === 'hospital'
      ? textures.hospitalTile
      : locationId === 'mansion' || locationId === 'cabin'
        ? textures.woodPlank
        : locationId === 'crypt'
          ? textures.cobble
          : textures.soil;

  const floorNormal =
    locationId === 'mansion' || locationId === 'cabin'
      ? textures.woodNormal
      : locationId === 'crypt'
        ? textures.cobbleNormal
        : textures.soilNormal;

  const groundMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    normalMap: floorNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    vertexColors: true,
    color:
      locationId === 'hospital'
        ? 0x9bb3af
        : locationId === 'mansion'
          ? 0x805b44
          : 0xa2a89a,
    roughness: locationId === 'hospital' ? 0.42 : 0.9,
    metalness: 0.04,
  });

  const groundMesh = new THREE.Mesh(geo, groundMat);
  groundMesh.receiveShadow = true;
  terrainGroup.add(groundMesh);

  // Winding Muddy Pathway / Velvet Runner conforming to terrain height
  if (!isIndoor) {
    const pathGeo = new THREE.PlaneGeometry(4.4, 62, 10, 64);
    pathGeo.rotateX(-Math.PI / 2);
    const pPos = pathGeo.attributes.position as THREE.BufferAttribute;
    const pCol = new Float32Array(pPos.count * 3);
    for (let i = 0; i < pPos.count; i++) {
      const lx = pPos.getX(i);
      const lz = pPos.getZ(i);
      const curveX = lx + Math.sin(lz * 0.12) * 1.4;
      const py = getTerrainHeight(curveX, lz, locationId) + 0.032;
      pPos.setX(i, curveX);
      pPos.setY(i, py);
      // Tire/rut darkening along twin tracks
      const rut = Math.exp(-Math.pow((Math.abs(lx) - 0.95) / 0.45, 2));
      const shade = 1 - rut * 0.45;
      pCol[i * 3] = 0.48 * shade;
      pCol[i * 3 + 1] = 0.37 * shade;
      pCol[i * 3 + 2] = 0.29 * shade;
    }
    pathGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    pathGeo.computeVertexNormals();

    const pathMat = new THREE.MeshStandardMaterial({
      map: locationId === 'village' || locationId === 'cemetery' ? textures.cobble : textures.soil,
      normalMap: textures.cobbleNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.receiveShadow = true;
    terrainGroup.add(pathMesh);
  } else {
    // Ornate mansion velvet runner or hospital corridor strip
    const stripColor = locationId === 'mansion' ? 0x73141b : locationId === 'hospital' ? 0x263b39 : 0x291d24;
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 56),
      new THREE.MeshStandardMaterial({
        color: stripColor,
        roughness: 0.75,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.025;
    strip.receiveShadow = true;
    terrainGroup.add(strip);
  }

  // Subtle Moonlit Distant Silhouette Horizon Ring (dark tree/mountain horizon)
  if (!isIndoor) {
    const horizonGeo = new THREE.CylinderGeometry(72, 76, 14, 36, 1, true);
    const horizonMat = new THREE.MeshBasicMaterial({
      color: theme.skyHex,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const horizon = new THREE.Mesh(horizonGeo, horizonMat);
    horizon.position.y = 6;
    terrainGroup.add(horizon);
  }

  return terrainGroup;
}
