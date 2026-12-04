import * as THREE from 'three';

export interface ProceduralTextureSet {
  bark: THREE.CanvasTexture;
  mossBark: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  hospitalTile: THREE.CanvasTexture;
  rustMetal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeStone: THREE.CanvasTexture;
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
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Bark
  const [barkC, barkCtx] = makeCanvas(256, 256);
  barkCtx.fillStyle = '#2c2019';
  barkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 256;
    const w = 2 + Math.random() * 6;
    barkCtx.fillStyle = i % 3 === 0 ? '#18100c' : i % 2 === 0 ? '#3d2c22' : '#241812';
    barkCtx.fillRect(x, 0, w, 256);
  }
  const bark = finishTexture(barkC, 1, 2, maxAnisotropy);

  // 2. Moss Bark
  const [mossC, mossCtx] = makeCanvas(256, 256);
  mossCtx.drawImage(barkC, 0, 0);
  for (let i = 0; i < 120; i++) {
    mossCtx.fillStyle = `rgba(42, 82, 38, ${0.25 + Math.random() * 0.45})`;
    mossCtx.beginPath();
    mossCtx.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 16, 0, Math.PI * 2);
    mossCtx.fill();
  }
  const mossBark = finishTexture(mossC, 1, 2, maxAnisotropy);

  // 3. Soil / Forest Floor
  const [soilC, soilCtx] = makeCanvas(256, 256);
  soilCtx.fillStyle = '#1b1612';
  soilCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const c = i % 4 === 0 ? '#2b2219' : i % 3 === 0 ? '#141712' : '#231d16';
    soilCtx.fillStyle = c;
    soilCtx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 6, 3 + Math.random() * 6);
  }
  const soil = finishTexture(soilC, 18, 18, maxAnisotropy);

  // 4. Cobble / Crypt Stone
  const [cobC, cobCtx] = makeCanvas(256, 256);
  cobCtx.fillStyle = '#1a1b20';
  cobCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 6; col++) {
      const x = col * 44 + (row % 2 ? 22 : 0) - 10;
      const y = row * 32 + 2;
      const shade = 36 + Math.floor(Math.random() * 26);
      cobCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
      cobCtx.fillRect(x, y, 40, 28);
    }
  }
  const cobble = finishTexture(cobC, 12, 12, maxAnisotropy);

  // 5. Dark Mansion Wood Planks
  const [woodC, woodCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#29170f';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    woodCtx.fillStyle = '#140a06';
    woodCtx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 18; g++) {
      woodCtx.fillStyle = `rgba(62, 34, 21, ${0.2 + Math.random() * 0.25})`;
      woodCtx.fillRect(0, y + 3 + Math.random() * 26, 256, 2);
    }
  }
  const woodPlank = finishTexture(woodC, 8, 8, maxAnisotropy);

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
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 9. Rune Stone
  const [runeC, runeCtx] = makeCanvas(256, 256);
  runeCtx.drawImage(cobC, 0, 0);
  runeCtx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
  runeCtx.lineWidth = 4;
  runeCtx.beginPath();
  runeCtx.arc(128, 128, 92, 0, Math.PI * 2);
  runeCtx.stroke();
  runeCtx.beginPath();
  runeCtx.moveTo(128, 36);
  runeCtx.lineTo(208, 180);
  runeCtx.lineTo(48, 180);
  runeCtx.closePath();
  runeCtx.stroke();
  const runeStone = finishTexture(runeC, 1, 1, maxAnisotropy);

  return {
    bark,
    mossBark,
    soil,
    cobble,
    woodPlank,
    hospitalTile,
    rustMetal,
    contactShadow,
    runeStone,
  };
}

export function disposeProceduralTextures(set: ProceduralTextureSet): void {
  Object.values(set).forEach((t) => t.dispose());
}
