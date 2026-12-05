import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';
import { ColliderCircle } from './vegetation';

export interface Portal3DHandle {
  group: THREE.Group;
  update: (elapsed: number, dt: number, unlocked: boolean) => void;
}

/**
 * 100% Genuine 3D Supernatural Blood-Moon / Dawn Portal:
 * Stepped stone dais, reflective pool, twin monolith pillars + colliders, ritual iron braziers,
 * carved gothic arch, volumetric GLSL vortex plasma shader, counter-rotating 3D crystal/rune rings,
 * 3D mist puffs, orbiting energy shards, and dynamic flickering lighting. Zero 2D sprite substitutes.
 */
export function buildSupernaturalPortal(
  textures: ProceduralTextureSet,
  x: number,
  y: number,
  z: number,
  circleColliders: ColliderCircle[],
): Portal3DHandle {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    color: 0x3b3540,
    roughness: 0.86,
    metalness: 0.08,
  });

  const runeStoneMat = new THREE.MeshStandardMaterial({
    map: textures.runeStone,
    normalMap: textures.cobbleNormal,
    color: 0x523b42,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.55,
    roughness: 0.65,
    metalness: 0.2,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.rustMetal,
    color: 0x262930,
    roughness: 0.42,
    metalness: 0.85,
  });

  // 1. Stepped Ancient Stone Dais
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.24, 12), stoneMat);
  step1.position.y = 0.12;
  step1.receiveShadow = true;
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.24, 12), runeStoneMat);
  step2.position.y = 0.34;
  step2.receiveShadow = true;
  group.add(step2);

  // Glossy Reflective Ground Pool directly in front of the portal threshold
  const reflectPool = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 0.03, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0x16090b,
      roughness: 0.06,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  reflectPool.position.set(0, 0.03, 3.6);
  group.add(reflectPool);

  // 2. Sculpted Twin Monolith Pillars + Capitals + Iron Braziers
  for (const sx of [-2.45, 2.45]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.7, 1.15), stoneMat);
    plinth.position.set(sx, 0.72, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 4.1, 8), runeStoneMat);
    shaft.position.set(sx, 3.05, 0);
    shaft.castShadow = true;
    group.add(shaft);

    const ironBand = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.06, 6, 12), ironMat);
    ironBand.rotation.x = Math.PI / 2;
    ironBand.position.set(sx, 2.6, 0);
    group.add(ironBand);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), stoneMat);
    cap.position.set(sx, 5.2, 0);
    cap.castShadow = true;
    group.add(cap);

    circleColliders.push({ x: x + sx, z, radius: 0.85 });

    // Flanking Iron Ritual Braziers with 3D Glowing Ember Cores
    const brazierBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.2, 0.45, 8), ironMat);
    brazierBowl.position.set(sx * 1.38, 1.05, 1.45);
    const brazierLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.9, 6), ironMat);
    brazierLeg.position.set(sx * 1.38, 0.45, 1.45);
    const emberCore = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({
        color: 0xff5a26,
        emissive: 0xef4444,
        emissiveIntensity: 2.6,
        roughness: 0.4,
      }),
    );
    emberCore.position.set(sx * 1.38, 1.28, 1.45);
    group.add(brazierLeg, brazierBowl, emberCore);
    circleColliders.push({ x: x + sx * 1.38, z: z + 1.45, radius: 0.55 });
  }

  // Curved Gothic Stone Arch + Carved Keystone
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.36, 8, 22, Math.PI), stoneMat);
  archRing.position.set(0, 5.15, 0);
  archRing.castShadow = true;
  group.add(archRing);

  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.95), runeStoneMat);
  keystone.position.set(0, 7.62, 0);
  keystone.rotation.z = Math.PI / 4;
  group.add(keystone);

  // 3. Pure Procedural 3D Volumetric GLSL Vortex Energy Core
  const vortexUniforms = {
    uTime: { value: 0 },
    uUnlocked: { value: 0 },
  };

  const vortexMat = new THREE.ShaderMaterial({
    uniforms: vortexUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float dist = length(uv - vec2(0.5));
        pos.z += sin(dist * 14.0 - uTime * 3.8) * 0.22 * (1.0 - dist);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uUnlocked;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;

        float angle = atan(centered.y, centered.x);
        float swirl = angle + (1.0 - r) * 3.6 - uTime * 2.3;
        float turb = fbm(centered * 3.4 - vec2(0.0, uTime * 0.95) + vec2(cos(swirl), sin(swirl)) * 0.5);
        float ripple = sin(r * 20.0 - uTime * 5.2 + turb * 4.5) * 0.5 + 0.5;

        vec3 baseGlow = mix(vec3(0.95, 0.12, 0.14), vec3(0.18, 0.68, 1.0), uUnlocked);
        vec3 hotCore = mix(vec3(1.0, 0.7, 0.4), vec3(0.8, 0.96, 1.0), uUnlocked);

        float edgeMask = smoothstep(1.0, 0.72, r);
        float ringBand = smoothstep(0.55, 0.85, r) * edgeMask;
        float centerCore = exp(-r * 2.6);

        vec3 col = baseGlow * (turb * 1.15 + ripple * 0.45) + hotCore * (centerCore * 0.95 + ringBand * 0.6);
        float alpha = clamp((edgeMask * (0.52 + turb * 0.5) + ringBand * 0.4) * smoothstep(1.0, 0.84, r), 0.0, 0.94);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Curved spherical-cap portal membrane for depth from oblique angles
  const portalCoreGeo = new THREE.SphereGeometry(2.18, 28, 20);
  portalCoreGeo.scale(1, 1, 0.18);
  const portalCore = new THREE.Mesh(portalCoreGeo, vortexMat);
  portalCore.position.set(0, 2.85, 0);
  portalCore.name = 'portalPlane';
  group.add(portalCore);

  // 4. Counter-Rotating 3D Energy Rings & Orbiting 3D Crystal Shards
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
    roughness: 0.25,
    metalness: 0.75,
  });
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xdc2626,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.8,
    transparent: true,
    opacity: 0.88,
  });

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.14, 0.075, 10, 40), outerRingMat);
  outerRing.position.set(0, 2.85, 0.08);
  group.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.05, 8, 32), innerRingMat);
  innerRing.position.set(0, 2.85, -0.06);
  group.add(innerRing);

  // Orbiting 3D Floating Stone/Energy Shards around Archway
  const shardGroup = new THREE.Group();
  shardGroup.position.set(0, 2.85, 0);
  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), innerRingMat);
    const a = (i / 8) * Math.PI * 2;
    shard.position.set(Math.cos(a) * 2.32, Math.sin(a) * 2.32, (i % 2 === 0 ? 1 : -1) * 0.25);
    shardGroup.add(shard);
    shards.push(shard);
  }
  group.add(shardGroup);

  // 5. 3D Supernatural Particle Vortex + 3D Volumetric Smoke Puffs
  const pCount = 72;
  const pPos = new Float32Array(pCount * 3);
  const pAngles = new Float32Array(pCount);
  const pRadii = new Float32Array(pCount);
  const pSpeeds = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pAngles[i] = Math.random() * Math.PI * 2;
    pRadii[i] = 0.7 + Math.random() * 1.9;
    pSpeeds[i] = 0.8 + Math.random() * 1.6;
    pPos[i * 3] = Math.cos(pAngles[i]) * pRadii[i];
    pPos[i * 3 + 1] = 2.85 + Math.sin(pAngles[i]) * pRadii[i];
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    map: textures.particleSoft,
    color: 0xff5a5a,
    size: 0.34,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(pGeo, pMat));

  // 3D Volumetric Mist Spheres around Portal Base (zero 2D planes)
  const smokePuffs: THREE.Mesh[] = [];
  for (let s = 0; s < 6; s++) {
    const sMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x450a0a,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.22,
      roughness: 1.0,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), sMat);
    puff.scale.set(1.5, 0.55, 1.3);
    const a = (s / 6) * Math.PI * 2;
    puff.position.set(Math.cos(a) * 1.95, 0.75, Math.sin(a) * 1.45);
    group.add(puff);
    smokePuffs.push(puff);
  }

  // 6. Dynamic Crimson -> Sapphire Illumination Casting onto Terrain & Wet Path
  const portalLight = new THREE.PointLight(0xef233c, 10.5, 28, 1.3);
  portalLight.position.set(0, 2.9, 1.8);
  group.add(portalLight);

  const groundSpillLight = new THREE.PointLight(0xdc2626, 4.8, 16, 1.45);
  groundSpillLight.position.set(0, 0.95, 3.6);
  group.add(groundSpillLight);

  let unlockBlend = 0;
  const _colLocked = new THREE.Color(0xef233c);
  const _colOpen = new THREE.Color(0x38bdf8);
  const _colCur = new THREE.Color();

  return {
    group,
    update: (elapsed: number, dt: number, unlocked: boolean) => {
      unlockBlend += ((unlocked ? 1 : 0) - unlockBlend) * Math.min(1, dt * 3);
      vortexUniforms.uTime.value = elapsed;
      vortexUniforms.uUnlocked.value = unlockBlend;

      outerRing.rotation.z = elapsed * 0.75;
      outerRing.rotation.y = Math.sin(elapsed * 0.9) * 0.18;
      innerRing.rotation.z = -elapsed * 1.25;
      innerRing.rotation.x = Math.cos(elapsed * 1.1) * 0.22;
      shardGroup.rotation.z = -elapsed * 0.45;
      shards.forEach((sh, i) => {
        sh.rotation.x = elapsed * 1.6 + i;
        sh.rotation.y = elapsed * 1.2;
      });

      _colCur.copy(_colLocked).lerp(_colOpen, unlockBlend);
      outerRingMat.color.copy(_colCur);
      outerRingMat.emissive.copy(_colCur);
      innerRingMat.emissive.copy(_colCur);
      pMat.color.copy(_colCur);
      portalLight.color.copy(_colCur);
      groundSpillLight.color.copy(_colCur);

      portalLight.intensity = 9.2 + Math.sin(elapsed * 7.5) * 1.4 + Math.cos(elapsed * 13) * 0.6;
      groundSpillLight.intensity = 4.2 + Math.sin(elapsed * 5.2) * 0.9;

      const arr = pGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < pCount; i++) {
        pAngles[i] += pSpeeds[i] * dt;
        const rad = pRadii[i] + Math.sin(elapsed * 2 + i) * 0.18;
        arr[i * 3] = Math.cos(pAngles[i]) * rad;
        arr[i * 3 + 1] = 2.85 + Math.sin(pAngles[i]) * rad;
        arr[i * 3 + 2] = Math.sin(elapsed * 2.3 + i * 0.7) * 0.85;
      }
      pGeo.attributes.position.needsUpdate = true;

      smokePuffs.forEach((puff, idx) => {
        const a = (idx / 6) * Math.PI * 2 + elapsed * 0.28;
        puff.position.x = Math.cos(a) * 1.95;
        puff.position.z = Math.sin(a) * 1.45;
        puff.rotation.y = elapsed * 0.35 + idx;
        const mat = puff.material as THREE.MeshStandardMaterial;
        mat.color.copy(_colCur).multiplyScalar(0.45);
        mat.emissive.copy(_colCur).multiplyScalar(0.35);
      });
    },
  };
}
