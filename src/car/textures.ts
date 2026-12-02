import * as THREE from 'three';

export interface ProceduralTextureBundle {
  paintFlakeNormal: THREE.CanvasTexture;
  carbonAlbedo: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  honeycombAlbedo: THREE.CanvasTexture;
  honeycombBump: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  brakeRotorAlbedo: THREE.CanvasTexture;
  brakeRotorRoughness: THREE.CanvasTexture;
  studioFloorRoughness: THREE.CanvasTexture;
  contactShadowAlpha: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates 100% procedural studio-grade automotive textures using HTML5 2D Canvas:
 * metallic paint micro-flake normal map, 2x2 twill carbon weave, high-contrast 3D RS
 * hexagonal honeycomb grille, tire tread & shoulder sipes, cross-drilled ceramic brake disc,
 * studio floor micro-roughness, and soft radial contact shadow.
 */
export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureBundle {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));

  // Deterministic PRNG for reproducible micro-grain textures
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  // 0. Ultra-fine Metallic Paint Micro-Flake Normal Map (underneath glass-smooth clearcoat!)
  const [flakeCanvas, flakeCtx] = makeCanvas(128, 128);
  const flakeImg = flakeCtx.createImageData(128, 128);
  for (let i = 0; i < flakeImg.data.length; i += 4) {
    const nx = 128 + Math.round((rand() - 0.5) * 28);
    const ny = 128 + Math.round((rand() - 0.5) * 28);
    flakeImg.data[i] = nx;
    flakeImg.data[i + 1] = ny;
    flakeImg.data[i + 2] = 250;
    flakeImg.data[i + 3] = 255;
  }
  flakeCtx.putImageData(flakeImg, 0, 0);
  const paintFlakeNormal = configureTexture(new THREE.CanvasTexture(flakeCanvas), aniso, false, 36, 36);

  // 1. 2x2 Twill Carbon Fiber Albedo & Bump
  const [cColCanvas, cColCtx] = makeCanvas(128, 128);
  const [cBumpCanvas, cBumpCtx] = makeCanvas(128, 128);
  cColCtx.fillStyle = '#14161b';
  cColCtx.fillRect(0, 0, 128, 128);
  cBumpCtx.fillStyle = '#5c5c5c';
  cBumpCtx.fillRect(0, 0, 128, 128);

  const cell = 16;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 128; x += cell) {
      const phase = ((x / cell) + (y / cell)) % 4;
      const isWarp = phase < 2;
      const gradCol = isWarp
        ? cColCtx.createLinearGradient(x, y, x + cell, y)
        : cColCtx.createLinearGradient(x, y, x, y + cell);
      gradCol.addColorStop(0, '#101216');
      gradCol.addColorStop(0.5, isWarp ? '#383d48' : '#242933');
      gradCol.addColorStop(1, '#101216');
      cColCtx.fillStyle = gradCol;
      cColCtx.fillRect(x, y, cell - 1, cell - 1);

      const gradBump = isWarp
        ? cBumpCtx.createLinearGradient(x, y, x + cell, y)
        : cBumpCtx.createLinearGradient(x, y, x, y + cell);
      gradBump.addColorStop(0, '#404040');
      gradBump.addColorStop(0.5, isWarp ? '#ececec' : '#a6a6a6');
      gradBump.addColorStop(1, '#404040');
      cBumpCtx.fillStyle = gradBump;
      cBumpCtx.fillRect(x, y, cell - 1, cell - 1);
    }
  }
  const carbonAlbedo = configureTexture(new THREE.CanvasTexture(cColCanvas), aniso, true, 14, 14);
  const carbonBump = configureTexture(new THREE.CanvasTexture(cBumpCanvas), aniso, false, 14, 14);

  // 2. High-Contrast 3D RS Hexagonal Honeycomb Grille Albedo & Bump
  const [hexColCanvas, hexColCtx] = makeCanvas(256, 256);
  const [hexBumpCanvas, hexBumpCtx] = makeCanvas(256, 256);
  hexColCtx.fillStyle = '#050608';
  hexColCtx.fillRect(0, 0, 256, 256);
  hexBumpCtx.fillStyle = '#080808';
  hexBumpCtx.fillRect(0, 0, 256, 256);

  const r = 15;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 256 / dy + 2; row++) {
    for (let col = -1; col < 256 / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);

      const drawHex = (ctx: CanvasRenderingContext2D, radius: number) => {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = cx + Math.cos(a) * radius;
          const py = cy + Math.sin(a) * radius;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // Deep dark inner honeycomb cell cavity
      drawHex(hexColCtx, r - 2.5);
      hexColCtx.fillStyle = '#07080b';
      hexColCtx.fill();

      // Glossy bevelled honeycomb rib edges (high visual depth!)
      drawHex(hexColCtx, r - 1.4);
      hexColCtx.strokeStyle = '#393f4a';
      hexColCtx.lineWidth = 3.8;
      hexColCtx.stroke();

      drawHex(hexColCtx, r - 1.1);
      hexColCtx.strokeStyle = '#565e6d';
      hexColCtx.lineWidth = 1.2;
      hexColCtx.stroke();

      drawHex(hexBumpCtx, r - 1.4);
      hexBumpCtx.strokeStyle = '#f2f2f2';
      hexBumpCtx.lineWidth = 4.4;
      hexBumpCtx.stroke();
    }
  }
  const honeycombAlbedo = configureTexture(new THREE.CanvasTexture(hexColCanvas), aniso, true, 5, 2.6);
  const honeycombBump = configureTexture(new THREE.CanvasTexture(hexBumpCanvas), aniso, false, 5, 2.6);

  // 3. Performance Tire Tread & Sidewall Rib Bump Map
  const [treadCanvas, treadCtx] = makeCanvas(256, 256);
  treadCtx.fillStyle = '#c4c4c4';
  treadCtx.fillRect(0, 0, 256, 256);
  treadCtx.fillStyle = '#141414';
  for (const gx of [46, 98, 158, 210]) {
    treadCtx.fillRect(gx - 5, 0, 10, 256);
  }
  treadCtx.strokeStyle = '#1e1e1e';
  treadCtx.lineWidth = 4.5;
  for (let y = -32; y < 288; y += 20) {
    treadCtx.beginPath();
    treadCtx.moveTo(0, y);
    treadCtx.lineTo(42, y + 12);
    treadCtx.moveTo(256, y);
    treadCtx.lineTo(214, y + 12);
    treadCtx.moveTo(52, y + 8);
    treadCtx.lineTo(92, y + 16);
    treadCtx.moveTo(204, y + 8);
    treadCtx.lineTo(164, y + 16);
    treadCtx.stroke();
  }
  const tireTreadBump = configureTexture(new THREE.CanvasTexture(treadCanvas), aniso, false, 1, 10);

  // 4. Cross-Drilled Carbon-Ceramic Brake Rotor Albedo & Roughness
  const [rotColCanvas, rotColCtx] = makeCanvas(512, 512);
  const [rotRghCanvas, rotRghCtx] = makeCanvas(512, 512);
  rotColCtx.fillStyle = '#626873';
  rotColCtx.fillRect(0, 0, 512, 512);
  rotRghCtx.fillStyle = '#666666';
  rotRghCtx.fillRect(0, 0, 512, 512);

  for (let rad = 95; rad <= 248; rad += 2.2) {
    const shade = 86 + Math.round(Math.sin(rad * 0.75) * 16);
    rotColCtx.strokeStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
    rotColCtx.lineWidth = 1.5;
    rotColCtx.beginPath();
    rotColCtx.arc(256, 256, rad, 0, Math.PI * 2);
    rotColCtx.stroke();

    const rShade = 68 + Math.round(Math.cos(rad * 0.65) * 18);
    rotRghCtx.strokeStyle = `rgb(${rShade}, ${rShade}, ${rShade})`;
    rotRghCtx.beginPath();
    rotRghCtx.arc(256, 256, rad, 0, Math.PI * 2);
    rotRghCtx.stroke();
  }

  for (let arm = 0; arm < 12; arm++) {
    const baseAngle = (arm / 12) * Math.PI * 2;
    for (let h = 0; h < 4; h++) {
      const hr = 124 + h * 30;
      const ha = baseAngle + h * 0.085;
      const hx = 256 + Math.cos(ha) * hr;
      const hy = 256 + Math.sin(ha) * hr;

      rotColCtx.fillStyle = '#121418';
      rotColCtx.beginPath();
      rotColCtx.arc(hx, hy, 5.0, 0, Math.PI * 2);
      rotColCtx.fill();

      rotRghCtx.fillStyle = '#f2f2f2';
      rotRghCtx.beginPath();
      rotRghCtx.arc(hx, hy, 5.4, 0, Math.PI * 2);
      rotRghCtx.fill();
    }
  }
  const brakeRotorAlbedo = configureTexture(new THREE.CanvasTexture(rotColCanvas), aniso, true, 1, 1);
  const brakeRotorRoughness = configureTexture(new THREE.CanvasTexture(rotRghCanvas), aniso, false, 1, 1);

  // 5. Studio Cyclorama Floor Fine Micro-Roughness (eliminates blotchy specular glare)
  const [floorCanvas, floorCtx] = makeCanvas(256, 256);
  const imgData = floorCtx.createImageData(256, 256);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const n = 148 + Math.floor(rand() * 24);
    imgData.data[i] = n;
    imgData.data[i + 1] = n;
    imgData.data[i + 2] = n;
    imgData.data[i + 3] = 255;
  }
  floorCtx.putImageData(imgData, 0, 0);
  const studioFloorRoughness = configureTexture(new THREE.CanvasTexture(floorCanvas), aniso, false, 14, 14);

  // 6. Deep Soft Elliptical + 4-Tire Contact Shadow Alpha Map
  const [shCanvas, shCtx] = makeCanvas(512, 512);
  shCtx.clearRect(0, 0, 512, 512);
  const outerGrad = shCtx.createRadialGradient(256, 256, 40, 256, 256, 240);
  outerGrad.addColorStop(0, 'rgba(0,0,0,0.96)');
  outerGrad.addColorStop(0.58, 'rgba(0,0,0,0.74)');
  outerGrad.addColorStop(0.84, 'rgba(0,0,0,0.22)');
  outerGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
  shCtx.fillStyle = outerGrad;
  shCtx.fillRect(0, 0, 512, 512);

  const tireSpots = [
    [138, 128],
    [374, 128],
    [138, 384],
    [374, 384],
  ];
  for (const [tx, ty] of tireSpots) {
    const tGrad = shCtx.createRadialGradient(tx, ty, 8, tx, ty, 58);
    tGrad.addColorStop(0, 'rgba(0,0,0,0.98)');
    tGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
    shCtx.fillStyle = tGrad;
    shCtx.beginPath();
    shCtx.arc(tx, ty, 58, 0, Math.PI * 2);
    shCtx.fill();
  }
  const contactShadowAlpha = new THREE.CanvasTexture(shCanvas);
  contactShadowAlpha.colorSpace = THREE.NoColorSpace;
  contactShadowAlpha.anisotropy = aniso;
  contactShadowAlpha.needsUpdate = true;

  return {
    paintFlakeNormal,
    carbonAlbedo,
    carbonBump,
    honeycombAlbedo,
    honeycombBump,
    tireTreadBump,
    brakeRotorAlbedo,
    brakeRotorRoughness,
    studioFloorRoughness,
    contactShadowAlpha,
    dispose: () => {
      paintFlakeNormal.dispose();
      carbonAlbedo.dispose();
      carbonBump.dispose();
      honeycombAlbedo.dispose();
      honeycombBump.dispose();
      tireTreadBump.dispose();
      brakeRotorAlbedo.dispose();
      brakeRotorRoughness.dispose();
      studioFloorRoughness.dispose();
      contactShadowAlpha.dispose();
    },
  };
}
