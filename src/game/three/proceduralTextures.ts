import * as THREE from 'three';

export interface ProceduralTextureSet {
  bark: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  mossBark: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  soilNormal: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  cobbleNormal: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  hospitalTile: THREE.CanvasTexture;
  rustMetal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeStone: THREE.CanvasTexture;
  pineNeedle: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  mistSoft: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  aaravFace: THREE.CanvasTexture;
  aaravDenim: THREE.CanvasTexture;
  bloodMoon: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  isDataMap = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isDataMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tangent-space normal map from an albedo/height canvas via Sobel gradient.
 */
function buildNormalFromCanvas(
  srcCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const srcCtx = srcCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const [nCanvas, nCtx] = makeCanvas(w, h);
  const outImg = nCtx.createImageData(w, h);
  const out = outImg.data;

  const lumAt = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    const idx = (cy * w + cx) * 4;
    return (srcData[idx] * 0.299 + srcData[idx + 1] * 0.587 + srcData[idx + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = lumAt(x - 1, y - 1);
      const t = lumAt(x, y - 1);
      const tr = lumAt(x + 1, y - 1);
      const l = lumAt(x - 1, y);
      const r = lumAt(x + 1, y);
      const bl = lumAt(x - 1, y + 1);
      const b = lumAt(x, y + 1);
      const br = lumAt(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(outImg, 0, 0);
  return finishTexture(nCanvas, repeatX, repeatY, maxAnisotropy, true);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Furrowed Tree Bark (512x512) + Normal Map
  const [barkC, barkCtx] = makeCanvas(512, 512);
  barkCtx.fillStyle = '#2d211a';
  barkCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 2 + Math.random() * 7;
    const h = 40 + Math.random() * 140;
    barkCtx.fillStyle =
      i % 4 === 0 ? '#140e0a' : i % 3 === 0 ? '#423125' : i % 2 === 0 ? '#241913' : '#523e30';
    barkCtx.fillRect(x, y, w, h);
    if (y + h > 512) barkCtx.fillRect(x, y - 512, w, h);
  }
  // Subtle lichen speckles
  for (let i = 0; i < 90; i++) {
    barkCtx.fillStyle = `rgba(92, 108, 88, ${0.12 + Math.random() * 0.18})`;
    barkCtx.beginPath();
    barkCtx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 7, 0, Math.PI * 2);
    barkCtx.fill();
  }
  const bark = finishTexture(barkC, 2, 3, maxAnisotropy);
  const barkNormal = buildNormalFromCanvas(barkC, 2.8, 2, 3, maxAnisotropy);

  // 2. Moss Bark
  const [mossC, mossCtx] = makeCanvas(512, 512);
  mossCtx.drawImage(barkC, 0, 0);
  for (let i = 0; i < 220; i++) {
    mossCtx.fillStyle = `rgba(44, 92, 40, ${0.22 + Math.random() * 0.42})`;
    mossCtx.beginPath();
    mossCtx.arc(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 22, 0, Math.PI * 2);
    mossCtx.fill();
  }
  const mossBark = finishTexture(mossC, 2, 3, maxAnisotropy);

  // 3. Detailed Forest Floor Soil / Mud / Needles (512x512) + Normal Map
  const [soilC, soilCtx] = makeCanvas(512, 512);
  soilCtx.fillStyle = '#211c16';
  soilCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const pick = i % 5;
    soilCtx.fillStyle =
      pick === 0
        ? '#33281e'
        : pick === 1
          ? '#161b13'
          : pick === 2
            ? '#2a241b'
            : pick === 3
              ? '#1a1410'
              : '#3c3024';
    const r = 2 + Math.random() * 8;
    soilCtx.fillRect(Math.random() * 512, Math.random() * 512, r, r * (0.6 + Math.random() * 0.8));
  }
  // Scattered fallen pine needles & pebbles
  for (let i = 0; i < 350; i++) {
    soilCtx.strokeStyle = i % 2 === 0 ? 'rgba(68, 52, 32, 0.5)' : 'rgba(34, 48, 28, 0.45)';
    soilCtx.lineWidth = 1.4;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * Math.PI * 2;
    soilCtx.beginPath();
    soilCtx.moveTo(x, y);
    soilCtx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    soilCtx.stroke();
  }
  const soil = finishTexture(soilC, 22, 22, maxAnisotropy);
  const soilNormal = buildNormalFromCanvas(soilC, 2.2, 22, 22, maxAnisotropy);

  // 4. Weathered Cobblestone / Crypt Stone + Normal Map
  const [cobC, cobCtx] = makeCanvas(512, 512);
  cobCtx.fillStyle = '#181a1f';
  cobCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 7; col++) {
      const x = col * 78 + (row % 2 ? 38 : 0) - 20;
      const y = row * 52 + 4;
      const shade = 44 + Math.floor(Math.random() * 34);
      cobCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 7})`;
      cobCtx.fillRect(x, y, 70, 44);
      cobCtx.strokeStyle = 'rgba(10, 10, 12, 0.75)';
      cobCtx.lineWidth = 2;
      cobCtx.strokeRect(x, y, 70, 44);
    }
  }
  for (let i = 0; i < 350; i++) {
    cobCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.18)';
    cobCtx.fillRect(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 10, 4 + Math.random() * 10);
  }
  const cobble = finishTexture(cobC, 12, 12, maxAnisotropy);
  const cobbleNormal = buildNormalFromCanvas(cobC, 3.0, 12, 12, maxAnisotropy);

  // 5. Weathered Timber Planks + Normal Map
  const [woodC, woodCtx] = makeCanvas(512, 512);
  woodCtx.fillStyle = '#362015';
  woodCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const shade = 38 + Math.floor(Math.random() * 20);
    woodCtx.fillStyle = `rgb(${shade + 16}, ${shade}, ${Math.max(10, shade - 10)})`;
    woodCtx.fillRect(0, y + 2, 512, 60);
    woodCtx.fillStyle = '#120804';
    woodCtx.fillRect(0, y, 512, 3);
    for (let g = 0; g < 36; g++) {
      woodCtx.fillStyle = `rgba(24, 12, 6, ${0.22 + Math.random() * 0.28})`;
      woodCtx.fillRect(0, y + 4 + Math.random() * 54, 512, 1.8);
    }
  }
  const woodPlank = finishTexture(woodC, 6, 6, maxAnisotropy);
  const woodNormal = buildNormalFromCanvas(woodC, 2.4, 6, 6, maxAnisotropy);

  // 6. Hospital Stained Tiles
  const [hospC, hospCtx] = makeCanvas(256, 256);
  hospCtx.fillStyle = '#3f4d4b';
  hospCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      const v = 58 + Math.floor(Math.random() * 22);
      hospCtx.fillStyle = `rgb(${v}, ${v + 10}, ${v + 8})`;
      hospCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  for (let i = 0; i < 16; i++) {
    hospCtx.fillStyle = 'rgba(115, 16, 16, 0.35)';
    hospCtx.beginPath();
    hospCtx.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 0, Math.PI * 2);
    hospCtx.fill();
  }
  const hospitalTile = finishTexture(hospC, 10, 10, maxAnisotropy);

  // 7. Rust Metal
  const [rustC, rustCtx] = makeCanvas(256, 256);
  rustCtx.fillStyle = '#2e2522';
  rustCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    rustCtx.fillStyle = i % 2 === 0 ? 'rgba(112, 46, 22, 0.45)' : 'rgba(26, 24, 24, 0.5)';
    rustCtx.beginPath();
    rustCtx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 14, 0, Math.PI * 2);
    rustCtx.fill();
  }
  const rustMetal = finishTexture(rustC, 2, 2, maxAnisotropy);

  // 8. Soft Radial Contact Shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 9. Rune Stone
  const [runeC, runeCtx] = makeCanvas(512, 512);
  runeCtx.drawImage(cobC, 0, 0);
  runeCtx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
  runeCtx.lineWidth = 6;
  runeCtx.beginPath();
  runeCtx.arc(256, 256, 184, 0, Math.PI * 2);
  runeCtx.stroke();
  runeCtx.beginPath();
  runeCtx.moveTo(256, 72);
  runeCtx.lineTo(416, 360);
  runeCtx.lineTo(96, 360);
  runeCtx.closePath();
  runeCtx.stroke();
  const runeStone = finishTexture(runeC, 1, 1, maxAnisotropy);

  // 10. Detailed Alpha-Cutout Pine Bough Needle Branch Texture (256x256)
  const [pineC, pineCtx] = makeCanvas(256, 256);
  pineCtx.clearRect(0, 0, 256, 256);
  // Central woody twig
  pineCtx.strokeStyle = '#3d2a1d';
  pineCtx.lineWidth = 5;
  pineCtx.beginPath();
  pineCtx.moveTo(128, 250);
  pineCtx.quadraticCurveTo(124, 130, 128, 14);
  pineCtx.stroke();
  // Sub-twigs & dense pine needles
  for (let b = 0; b < 14; b++) {
    const py = 232 - b * 15;
    const span = (1 - b / 16) * 108 + 14;
    for (const dir of [-1, 1]) {
      pineCtx.strokeStyle = '#35251a';
      pineCtx.lineWidth = 2.4;
      pineCtx.beginPath();
      pineCtx.moveTo(128, py);
      pineCtx.lineTo(128 + dir * span, py - 24);
      pineCtx.stroke();

      for (let n = 0; n < 22; n++) {
        const t = n / 22;
        const bx = 128 + dir * span * t;
        const by = py - 24 * t;
        const nLen = 14 + Math.random() * 14;
        const ang = (dir === 1 ? -0.45 : Math.PI + 0.45) + (Math.random() - 0.5) * 0.9;
        pineCtx.strokeStyle =
          n % 3 === 0 ? '#183623' : n % 2 === 0 ? '#244a30' : '#0f2618';
        pineCtx.lineWidth = 2.2;
        pineCtx.beginPath();
        pineCtx.moveTo(bx, by);
        pineCtx.lineTo(bx + Math.cos(ang) * nLen, by + Math.sin(ang) * nLen);
        pineCtx.stroke();
      }
    }
  }
  const pineNeedle = finishTexture(pineC, 1, 1, maxAnisotropy);
  pineNeedle.wrapS = THREE.ClampToEdgeWrapping;
  pineNeedle.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Organic Forest Leaf Cluster Alpha Texture (256x256)
  const [leafC, leafCtx] = makeCanvas(256, 256);
  leafCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const r = Math.random() * 98;
    const a = Math.random() * Math.PI * 2;
    const lx = 128 + Math.cos(a) * r;
    const ly = 128 + Math.sin(a) * r;
    const rot = Math.random() * Math.PI * 2;
    leafCtx.save();
    leafCtx.translate(lx, ly);
    leafCtx.rotate(rot);
    leafCtx.fillStyle =
      i % 4 === 0 ? '#1d3622' : i % 3 === 0 ? '#2b4728' : i % 2 === 0 ? '#16291a' : '#324024';
    leafCtx.beginPath();
    leafCtx.ellipse(0, 0, 14 + Math.random() * 10, 7 + Math.random() * 5, 0, 0, Math.PI * 2);
    leafCtx.fill();
    leafCtx.restore();
  }
  const leafCluster = finishTexture(leafC, 1, 1, maxAnisotropy);
  leafCluster.wrapS = THREE.ClampToEdgeWrapping;
  leafCluster.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Soft Mist Wisps & Particle Glow
  const [mistC, mistCtx] = makeCanvas(256, 256);
  mistCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const cx = 64 + Math.random() * 128;
    const cy = 64 + Math.random() * 128;
    const rad = 32 + Math.random() * 68;
    const mg = mistCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    mg.addColorStop(0, 'rgba(255,255,255,0.16)');
    mg.addColorStop(1, 'rgba(255,255,255,0)');
    mistCtx.fillStyle = mg;
    mistCtx.beginPath();
    mistCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    mistCtx.fill();
  }
  const mistSoft = finishTexture(mistC, 1, 1, maxAnisotropy);

  const [partC, partCtx] = makeCanvas(64, 64);
  const pg = partCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pg.addColorStop(0, 'rgba(255,255,255,1)');
  pg.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  pg.addColorStop(1, 'rgba(255,255,255,0)');
  partCtx.fillStyle = pg;
  partCtx.fillRect(0, 0, 64, 64);
  const particleSoft = finishTexture(partC, 1, 1, 1);

  // 13. Aarav Face Skin/Brow/Stubble/Beard Detail Map (256x256)
  const [faceC, faceCtx] = makeCanvas(256, 256);
  faceCtx.fillStyle = '#c98e70';
  faceCtx.fillRect(0, 0, 256, 256);
  // Forehead & cheekbone warm highlights
  const cheekGrad = faceCtx.createRadialGradient(128, 118, 12, 128, 118, 95);
  cheekGrad.addColorStop(0, 'rgba(226, 174, 144, 0.45)');
  cheekGrad.addColorStop(1, 'rgba(130, 78, 56, 0.25)');
  faceCtx.fillStyle = cheekGrad;
  faceCtx.fillRect(0, 0, 256, 256);
  // Sculpted trimmed beard + mustache on lower jaw
  const jawGrad = faceCtx.createLinearGradient(0, 132, 0, 256);
  jawGrad.addColorStop(0, 'rgba(26, 18, 16, 0)');
  jawGrad.addColorStop(0.35, 'rgba(26, 18, 16, 0.58)');
  jawGrad.addColorStop(1, 'rgba(18, 12, 10, 0.88)');
  faceCtx.fillStyle = jawGrad;
  faceCtx.fillRect(46, 134, 164, 122);
  // Mustache & mouth
  faceCtx.fillStyle = '#18110e';
  faceCtx.fillRect(102, 152, 52, 9);
  faceCtx.fillStyle = '#8b4e43';
  faceCtx.fillRect(110, 164, 36, 6);
  // Brows & Eyes on front UV region
  faceCtx.fillStyle = '#17110e';
  faceCtx.fillRect(74, 92, 36, 10);
  faceCtx.fillRect(146, 92, 36, 10);
  faceCtx.fillStyle = '#f8fafc';
  faceCtx.fillRect(80, 110, 24, 11);
  faceCtx.fillRect(152, 110, 24, 11);
  faceCtx.fillStyle = '#1d1410';
  faceCtx.fillRect(88, 110, 11, 11);
  faceCtx.fillRect(158, 110, 11, 11);
  const aaravFace = finishTexture(faceC, 1, 1, maxAnisotropy);

  // 14. Aarav Weathered Denim Twill Texture (256x256)
  const [denimC, denimCtx] = makeCanvas(256, 256);
  denimCtx.fillStyle = '#1e3354';
  denimCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    denimCtx.strokeStyle = y % 6 === 0 ? 'rgba(15, 25, 44, 0.42)' : 'rgba(92, 128, 178, 0.16)';
    denimCtx.beginPath();
    denimCtx.moveTo(0, y);
    denimCtx.lineTo(256, y + 8);
    denimCtx.stroke();
  }
  const aaravDenim = finishTexture(denimC, 2, 2, maxAnisotropy);

  // 15. Blood Moon Cratered Crimson Surface (256x256)
  const [moonC, moonCtx] = makeCanvas(256, 256);
  const mGrad = moonCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
  mGrad.addColorStop(0, '#ff8a5b');
  mGrad.addColorStop(0.55, '#dc2626');
  mGrad.addColorStop(1, '#6b0f1a');
  moonCtx.fillStyle = mGrad;
  moonCtx.fillRect(0, 0, 256, 256);
  for (let c = 0; c < 48; c++) {
    const cx = 24 + Math.random() * 208;
    const cy = 24 + Math.random() * 208;
    const cr = 5 + Math.random() * 22;
    moonCtx.fillStyle = c % 2 === 0 ? 'rgba(65, 8, 12, 0.45)' : 'rgba(255, 195, 140, 0.18)';
    moonCtx.beginPath();
    moonCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    moonCtx.fill();
  }
  const bloodMoon = finishTexture(moonC, 1, 1, maxAnisotropy);

  return {
    bark,
    barkNormal,
    mossBark,
    soil,
    soilNormal,
    cobble,
    cobbleNormal,
    woodPlank,
    woodNormal,
    hospitalTile,
    rustMetal,
    contactShadow,
    runeStone,
    pineNeedle,
    leafCluster,
    mistSoft,
    particleSoft,
    aaravFace,
    aaravDenim,
    bloodMoon,
  };
}

export function disposeProceduralTextures(set: ProceduralTextureSet): void {
  Object.values(set).forEach((t) => t.dispose());
}
