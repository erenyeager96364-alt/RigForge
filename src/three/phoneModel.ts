import * as THREE from 'three';

export type PhoneFinishId = 'black' | 'violet' | 'amber' | 'silver';

export interface PhoneFinishSpec {
  id: PhoneFinishId;
  label: string;
  frameHex: string;
  railAccentHex: string;
  backGlassHex: string;
  cameraIslandHex: string;
  sPenShaftHex: string;
  swatchHex: string;
}

export const PHONE_FINISHES: Record<PhoneFinishId, PhoneFinishSpec> = {
  violet: {
    id: 'violet',
    label: 'Titanium Cobalt Violet',
    frameHex: '#6b6e8c',
    railAccentHex: '#8d90b3',
    backGlassHex: '#4f5278',
    cameraIslandHex: '#5a5d82',
    sPenShaftHex: '#3c3e5a',
    swatchHex: '#6f73a8',
  },
  black: {
    id: 'black',
    label: 'Titanium Black',
    frameHex: '#252830',
    railAccentHex: '#424754',
    backGlassHex: '#181a20',
    cameraIslandHex: '#22252d',
    sPenShaftHex: '#1c1e24',
    swatchHex: '#252830',
  },
  amber: {
    id: 'amber',
    label: 'Titanium Amber Gold',
    frameHex: '#b49c78',
    railAccentHex: '#d4be9b',
    backGlassHex: '#8f7b5d',
    cameraIslandHex: '#9e8867',
    sPenShaftHex: '#6c5c44',
    swatchHex: '#bfa57a',
  },
  silver: {
    id: 'silver',
    label: 'Titanium Silver',
    frameHex: '#b8bdc4',
    railAccentHex: '#dce0e6',
    backGlassHex: '#cfd4db',
    cameraIslandHex: '#b4b9c2',
    sPenShaftHex: '#7d828b',
    swatchHex: '#c4c9d0',
  },
};

export interface PhoneTextureSet {
  wallpaperViolet: THREE.Texture;
  wallpaperObsidian: THREE.Texture;
  frontCam: THREE.Texture;
  sPenNormal: THREE.Texture;
  lensWide: THREE.Texture;
  lensUltraWide: THREE.Texture;
  lensPeriscope: THREE.Texture;
  lensTele3x: THREE.Texture;
  sensorToF: THREE.Texture;
  flashLed: THREE.Texture;
  samsungWordmark: THREE.CanvasTexture;
}

// Exact Samsung Galaxy S26 Ultra proportions (1 unit = 50mm, 20x meters from CAD guide)
export const PHONE_DIMS = {
  width: 1.562, // 78.1mm
  height: 3.256, // 162.8mm
  depth: 0.165, // 8.25mm
  cornerRadius: 0.115,
  screenWidth: 1.466, // 73.3mm
  screenHeight: 3.168, // 158.4mm
  screenCornerRadius: 0.088,
};

const ASSET_BASE = '/assets/aistudio';

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.49, hh * 0.49);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return shape;
}

function normalizeShapeUVs(geo: THREE.BufferGeometry, w: number, h: number) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / w + 0.5, y / h + 0.5);
  }
  uv.needsUpdate = true;
}

function createProceduralWallpaperTexture(
  variant: 'violet' | 'obsidian',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 1024);
  if (variant === 'violet') {
    grad.addColorStop(0, '#8d92e8');
    grad.addColorStop(0.5, '#a8a8f2');
    grad.addColorStop(1, '#797ee0');
  } else {
    grad.addColorStop(0, '#736c46');
    grad.addColorStop(0.45, '#20242c');
    grad.addColorStop(1, '#846542');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle S-curve ribbons matching the S26 Ultra signature wallpaper
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = variant === 'violet' ? '#c9c7ff' : '#12151c';
  ctx.beginPath();
  ctx.arc(256, 360, 175, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(256, 660, 165, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createProceduralLensTexture(
  kind: 'lens' | 'tof' | 'flash',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'flash') {
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
    g.addColorStop(0, '#ffe39f');
    g.addColorStop(0.55, '#d6b46d');
    g.addColorStop(0.88, '#8a7a56');
    g.addColorStop(1, '#1d1e22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'tof') {
    ctx.fillStyle = '#14171f';
    ctx.beginPath();
    ctx.arc(cx, cy, 115, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c1b36';
    ctx.fillRect(cx - 24, cy - 70, 48, 42);
    ctx.fillRect(cx - 24, cy + 28, 48, 42);
  } else {
    // Multi-element camera lens with violet/cobalt AR coating
    ctx.fillStyle = '#151820';
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    const optic = ctx.createRadialGradient(cx - 18, cy - 18, 6, cx, cy, 78);
    optic.addColorStop(0, '#5a78ff');
    optic.addColorStop(0.28, '#2b206e');
    optic.addColorStop(0.65, '#0c0f1a');
    optic.addColorStop(1, '#04060a');
    ctx.fillStyle = optic;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(200, 225, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx - 26, cy - 26, 13, 8, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSamsungWordmarkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAMSUNG', 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createProceduralSPenNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgb(128, 148, 255)' : 'rgb(128, 108, 255)';
    ctx.fillRect(0, y, 128, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Extracts a single circular sprite from the 3x2 BackCover_Glass_2_diffuse atlas
 * by scanning non-black pixels inside the given cell so every lens centers cleanly.
 */
function extractAtlasCircleTexture(
  img: HTMLImageElement,
  col: number,
  row: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.naturalWidth || 1024;
  srcCanvas.height = img.naturalHeight || 1024;
  const sctx = srcCanvas.getContext('2d')!;
  sctx.drawImage(img, 0, 0);

  const cw = srcCanvas.width / 3;
  const ch = srcCanvas.height / 3;
  const x0 = Math.floor(col * cw);
  const y0 = Math.floor(row * ch);
  const x1 = Math.floor((col + 1) * cw);
  const y1 = Math.floor((row + 1) * ch);
  const imgData = sctx.getImageData(x0, y0, x1 - x0, y1 - y0);
  const data = imgData.data;
  const cellW = x1 - x0;
  const cellH = y1 - y0;

  let bx0 = cellW;
  let bx1 = 0;
  let by0 = cellH;
  let by1 = 0;
  for (let y = 0; y < cellH; y += 2) {
    for (let x = 0; x < cellW; x += 2) {
      const idx = (y * cellW + x) * 4;
      const lum = data[idx] + data[idx + 1] + data[idx + 2];
      if (lum > 24) {
        if (x < bx0) bx0 = x;
        if (x > bx1) bx1 = x;
        if (y < by0) by0 = y;
        if (y > by1) by1 = y;
      }
    }
  }

  const out = document.createElement('canvas');
  out.width = 256;
  out.height = 256;
  const octx = out.getContext('2d')!;
  octx.fillStyle = '#06070a';
  octx.fillRect(0, 0, 256, 256);

  if (bx1 > bx0 && by1 > by0) {
    const pad = 2;
    const sx = Math.max(0, x0 + bx0 - pad);
    const sy = Math.max(0, y0 + by0 - pad);
    const sw = Math.min(srcCanvas.width - sx, bx1 - bx0 + pad * 2);
    const sh = Math.min(srcCanvas.height - sy, by1 - by0 + pad * 2);
    octx.save();
    octx.beginPath();
    octx.arc(128, 128, 124, 0, Math.PI * 2);
    octx.clip();
    octx.drawImage(srcCanvas, sx, sy, sw, sh, 2, 2, 252, 252);
    octx.restore();
  }

  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface BuiltPhoneModel {
  group: THREE.Group;
  sPenGroup: THREE.Group;
  displayMaterial: THREE.MeshStandardMaterial;
  frontGlassMaterial: THREE.MeshPhysicalMaterial;
  frameMaterial: THREE.MeshPhysicalMaterial;
  railAccentMaterial: THREE.MeshPhysicalMaterial;
  backGlassMaterial: THREE.MeshPhysicalMaterial;
  cameraIslandMaterial: THREE.MeshPhysicalMaterial;
  sPenShaftMaterial: THREE.MeshStandardMaterial;
  setFinish: (finish: PhoneFinishId) => void;
  setWallpaperVariant: (variant: 'violet' | 'obsidian') => void;
  setScreenLiveMode: (liveCss3dActive: boolean) => void;
  setSPenEjection: (amount: number) => void;
  dispose: () => void;
}

export function buildSamsungS26UltraModel(
  maxAnisotropy: number,
  initialFinish: PhoneFinishId = 'violet',
  onTexturesUpdated?: () => void,
): BuiltPhoneModel {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'SamsungGalaxyS26Ultra';

  const textures: PhoneTextureSet = {
    wallpaperViolet: createProceduralWallpaperTexture('violet', maxAnisotropy),
    wallpaperObsidian: createProceduralWallpaperTexture('obsidian', maxAnisotropy),
    frontCam: createProceduralLensTexture('lens', maxAnisotropy),
    sPenNormal: createProceduralSPenNormal(maxAnisotropy),
    lensWide: createProceduralLensTexture('lens', maxAnisotropy),
    lensUltraWide: createProceduralLensTexture('lens', maxAnisotropy),
    lensPeriscope: createProceduralLensTexture('lens', maxAnisotropy),
    lensTele3x: createProceduralLensTexture('lens', maxAnisotropy),
    sensorToF: createProceduralLensTexture('tof', maxAnisotropy),
    flashLed: createProceduralLensTexture('flash', maxAnisotropy),
    samsungWordmark: createSamsungWordmarkTexture(maxAnisotropy),
  };

  Object.values(textures).forEach((t) => disposables.push(t));

  const finish = PHONE_FINISHES[initialFinish];
  const { width: W, height: H, depth: D, cornerRadius: R } = PHONE_DIMS;

  // PBR Materials
  const frameMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.frameHex),
    metalness: 0.9,
    roughness: 0.24,
    anisotropy: 0.72,
    clearcoat: 0.16,
    clearcoatRoughness: 0.25,
    normalMap: textures.sPenNormal,
    normalScale: new THREE.Vector2(0.06, 0.06),
  });

  const railAccentMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.railAccentHex),
    metalness: 0.95,
    roughness: 0.16,
    anisotropy: 0.8,
  });

  const backGlassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.backGlassHex),
    metalness: 0.1,
    roughness: 0.34,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24,
  });

  const cameraIslandMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(finish.cameraIslandHex),
    metalness: 0.85,
    roughness: 0.22,
    clearcoat: 0.25,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090b10'),
    metalness: 0.2,
    roughness: 0.18,
  });

  const displayMaterial = new THREE.MeshStandardMaterial({
    map:
      initialFinish === 'black' || initialFinish === 'amber'
        ? textures.wallpaperObsidian
        : textures.wallpaperViolet,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap:
      initialFinish === 'black' || initialFinish === 'amber'
        ? textures.wallpaperObsidian
        : textures.wallpaperViolet,
    emissiveIntensity: 0.42,
    roughness: 0.12,
    metalness: 0.05,
  });

  const frontGlassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dbe8ff'),
    metalness: 0.0,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const darkCavityMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a0d'),
    roughness: 0.75,
    metalness: 0.25,
  });

  const chromeTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d2d7e0'),
    metalness: 0.95,
    roughness: 0.14,
  });

  const lensWideMat = new THREE.MeshStandardMaterial({
    map: textures.lensWide,
    roughness: 0.18,
    metalness: 0.3,
  });
  const lensUltraWideMat = new THREE.MeshStandardMaterial({
    map: textures.lensUltraWide,
    roughness: 0.18,
    metalness: 0.3,
  });
  const lensPeriscopeMat = new THREE.MeshStandardMaterial({
    map: textures.lensPeriscope,
    roughness: 0.18,
    metalness: 0.3,
  });
  const lensTele3xMat = new THREE.MeshStandardMaterial({
    map: textures.lensTele3x,
    roughness: 0.18,
    metalness: 0.3,
  });
  const sensorToFMat = new THREE.MeshStandardMaterial({
    map: textures.sensorToF,
    roughness: 0.25,
    metalness: 0.2,
  });
  const flashLedMat = new THREE.MeshStandardMaterial({
    map: textures.flashLed,
    emissive: new THREE.Color('#ffdf9a'),
    emissiveIntensity: 0.18,
    roughness: 0.25,
    metalness: 0.1,
  });
  const frontCamMat = new THREE.MeshStandardMaterial({
    map: textures.frontCam,
    emissive: new THREE.Color('#4466aa'),
    emissiveMap: textures.frontCam,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.4,
  });

  const lensGlassDomeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef4ff'),
    metalness: 0.0,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const sPenShaftMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(finish.sPenShaftHex),
    roughness: 0.38,
    metalness: 0.55,
  });

  const sPenTipMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#252830'),
    normalMap: textures.sPenNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.42,
    metalness: 0.25,
  });

  disposables.push(
    frameMaterial,
    railAccentMaterial,
    backGlassMaterial,
    cameraIslandMaterial,
    bezelMat,
    displayMaterial,
    frontGlassMaterial,
    darkCavityMat,
    chromeTrimMat,
    lensWideMat,
    lensUltraWideMat,
    lensPeriscopeMat,
    lensTele3xMat,
    sensorToFMat,
    flashLedMat,
    frontCamMat,
    lensGlassDomeMat,
    sPenShaftMaterial,
    sPenTipMaterial,
  );

  // 1. Titanium Armor Frame Body (Extruded rounded slab with precision chamfered bevel)
  const bevel = 0.014;
  const frameShape = createRoundedRectShape(W - bevel * 2, H - bevel * 2, R);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: D - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 24,
  });
  frameGeo.translate(0, 0, -(D - bevel * 2) / 2);
  frameGeo.computeVertexNormals();
  normalizeShapeUVs(frameGeo, W, H);
  disposables.push(frameGeo);

  const frameMesh = new THREE.Mesh(frameGeo, frameMaterial);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  root.add(frameMesh);

  // Antenna band break strips on left & right titanium rails
  const antennaBandGeo = new THREE.BoxGeometry(0.016, 0.032, D * 0.65);
  disposables.push(antennaBandGeo);
  for (const sx of [-W / 2 + 0.002, W / 2 - 0.002]) {
    for (const sy of [H * 0.36, -H * 0.36]) {
      const band = new THREE.Mesh(antennaBandGeo, darkCavityMat);
      band.position.set(sx, sy, 0);
      root.add(band);
    }
  }

  // 2. Side Buttons (Right rail: Volume Rocker + Power Button)
  const volBtnGeo = new THREE.BoxGeometry(0.022, 0.36, 0.056);
  const pwrBtnGeo = new THREE.BoxGeometry(0.022, 0.19, 0.056);
  disposables.push(volBtnGeo, pwrBtnGeo);

  const volBtn = new THREE.Mesh(volBtnGeo, railAccentMaterial);
  volBtn.position.set(W / 2 + 0.008, 0.48, 0);
  volBtn.castShadow = true;
  root.add(volBtn);

  const pwrBtn = new THREE.Mesh(pwrBtnGeo, railAccentMaterial);
  pwrBtn.position.set(W / 2 + 0.008, 0.06, 0);
  pwrBtn.castShadow = true;
  root.add(pwrBtn);

  // 3. Bottom Edge Details (USB-C Port, Speaker Slots, Mic, S Pen Silo Opening)
  const usbcOuterGeo = new THREE.BoxGeometry(0.145, 0.012, 0.056);
  const usbcInnerGeo = new THREE.BoxGeometry(0.116, 0.018, 0.034);
  const usbcTongueGeo = new THREE.BoxGeometry(0.088, 0.016, 0.012);
  disposables.push(usbcOuterGeo, usbcInnerGeo, usbcTongueGeo);

  const usbcRim = new THREE.Mesh(usbcOuterGeo, railAccentMaterial);
  usbcRim.position.set(0, -H / 2 + 0.004, 0);
  root.add(usbcRim);

  const usbcHole = new THREE.Mesh(usbcInnerGeo, darkCavityMat);
  usbcHole.position.set(0, -H / 2 + 0.001, 0);
  root.add(usbcHole);

  const usbcTongue = new THREE.Mesh(usbcTongueGeo, chromeTrimMat);
  usbcTongue.position.set(0, -H / 2 + 0.002, 0);
  root.add(usbcTongue);

  // Bottom speaker slot & mic pinhole
  const speakerSlotGeo = new THREE.BoxGeometry(0.19, 0.012, 0.028);
  const micHoleGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.015, 12);
  disposables.push(speakerSlotGeo, micHoleGeo);
  const speakerSlot = new THREE.Mesh(speakerSlotGeo, darkCavityMat);
  speakerSlot.position.set(0.3, -H / 2 + 0.002, 0);
  root.add(speakerSlot);

  const micHole = new THREE.Mesh(micHoleGeo, darkCavityMat);
  micHole.position.set(-0.22, -H / 2 + 0.002, 0);
  root.add(micHole);

  // S Pen Silo Cavity on bottom-left (matches CAD guide x = -0.654)
  const siloHoleGeo = new THREE.BoxGeometry(0.125, 0.016, 0.092);
  disposables.push(siloHoleGeo);
  const siloHole = new THREE.Mesh(siloHoleGeo, darkCavityMat);
  siloHole.position.set(-0.654, -H / 2 + 0.002, 0.002);
  root.add(siloHole);

  // 4. Front Bezel + Dynamic AMOLED 2X Display + Gorilla Armor Glass + Punch-Hole Camera
  const frontBezelShape = createRoundedRectShape(
    W - 0.044,
    H - 0.044,
    R - 0.014,
  );
  const frontBezelGeo = new THREE.ShapeGeometry(frontBezelShape, 24);
  disposables.push(frontBezelGeo);
  const frontBezel = new THREE.Mesh(frontBezelGeo, bezelMat);
  frontBezel.position.set(0, 0, D / 2 + 0.0006);
  root.add(frontBezel);

  const { screenWidth: SW, screenHeight: SH, screenCornerRadius: SR } = PHONE_DIMS;
  const screenShape = createRoundedRectShape(SW, SH, SR);
  const screenGeo = new THREE.ShapeGeometry(screenShape, 24);
  normalizeShapeUVs(screenGeo, SW, SH);
  disposables.push(screenGeo);

  const displayMesh = new THREE.Mesh(screenGeo, displayMaterial);
  displayMesh.position.set(0, 0, D / 2 + 0.0016);
  root.add(displayMesh);

  // Protective Gorilla Armor glass overlay for specular reflections
  const frontGlass = new THREE.Mesh(screenGeo, frontGlassMaterial);
  frontGlass.position.set(0, 0, D / 2 + 0.0026);
  frontGlass.renderOrder = 2;
  root.add(frontGlass);

  // Top hairline earpiece speaker slit
  const earpieceGeo = new THREE.BoxGeometry(0.22, 0.011, 0.006);
  disposables.push(earpieceGeo);
  const earpieceMesh = new THREE.Mesh(earpieceGeo, darkCavityMat);
  earpieceMesh.position.set(0, H / 2 - 0.032, D / 2 + 0.0018);
  root.add(earpieceMesh);

  // Front Punch-Hole Camera (top center inside active screen)
  const frontCamRingGeo = new THREE.RingGeometry(0.022, 0.031, 24);
  const frontCamLensGeo = new THREE.CircleGeometry(0.022, 24);
  disposables.push(frontCamRingGeo, frontCamLensGeo);

  const frontCamRing = new THREE.Mesh(frontCamRingGeo, bezelMat);
  frontCamRing.position.set(0, H / 2 - 0.112, D / 2 + 0.003);
  root.add(frontCamRing);

  const frontCamLens = new THREE.Mesh(frontCamLensGeo, frontCamMat);
  frontCamLens.position.set(0, H / 2 - 0.112, D / 2 + 0.0033);
  root.add(frontCamLens);

  // 5. Rear Frosted Armor Glass Back Cover + SAMSUNG Wordmark
  const backGlassShape = createRoundedRectShape(
    W - 0.056,
    H - 0.056,
    R - 0.018,
  );
  const backGlassGeo = new THREE.ShapeGeometry(backGlassShape, 24);
  normalizeShapeUVs(backGlassGeo, W - 0.056, H - 0.056);
  disposables.push(backGlassGeo);

  const backGlassMesh = new THREE.Mesh(backGlassGeo, backGlassMaterial);
  backGlassMesh.rotation.y = Math.PI;
  backGlassMesh.position.set(0, 0, -D / 2 - 0.0008);
  backGlassMesh.receiveShadow = true;
  root.add(backGlassMesh);

  // Etched SAMSUNG wordmark at lower back (rotated PI around Y to face rear)
  const brandPlaneGeo = new THREE.PlaneGeometry(0.47, 0.118);
  const brandMat = new THREE.MeshStandardMaterial({
    map: textures.samsungWordmark,
    transparent: true,
    opacity: 0.75,
    roughness: 0.28,
    metalness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  disposables.push(brandPlaneGeo, brandMat);
  const brandMesh = new THREE.Mesh(brandPlaneGeo, brandMat);
  brandMesh.rotation.y = Math.PI;
  brandMesh.position.set(0, -1.006, -D / 2 - 0.0018);
  root.add(brandMesh);

  // 6. Signature Samsung Galaxy S26 Ultra Rear Camera Island & 5-Element Quad Array
  // Rear faces -Z, so looking directly at the back of the phone:
  // Top-left when facing rear is +X in phone coordinates! (Matches CAD guide x = +0.355..+0.488, y = +0.98)
  const camGroup = new THREE.Group();
  root.add(camGroup);

  // Raised Titanium Camera Island Plateau around the 3 vertical primary lenses (S26 Ultra hallmark)
  const islandW = 0.385;
  const islandH = 1.07;
  const islandDepth = 0.026;
  const islandShape = createRoundedRectShape(islandW, islandH, 0.185);
  const islandGeo = new THREE.ExtrudeGeometry(islandShape, {
    depth: islandDepth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 24,
  });
  islandGeo.computeVertexNormals();
  disposables.push(islandGeo);

  const islandMesh = new THREE.Mesh(islandGeo, cameraIslandMaterial);
  islandMesh.rotation.y = Math.PI;
  islandMesh.position.set(0.455, 0.985, -D / 2 + 0.002);
  islandMesh.castShadow = true;
  camGroup.add(islandMesh);

  // Helper to construct a stepped titanium camera ring + optical lens disc + sapphire dome
  const addRearCameraUnit = (
    x: number,
    y: number,
    outerR: number,
    lensR: number,
    protrudeZ: number,
    lensMat: THREE.Material,
    hasSapphireGlass = true,
  ) => {
    const ringGeo = new THREE.CylinderGeometry(outerR, outerR * 1.03, protrudeZ, 32);
    ringGeo.rotateX(Math.PI / 2);
    const innerBezelGeo = new THREE.CylinderGeometry(
      outerR * 0.87,
      outerR * 0.87,
      protrudeZ + 0.003,
      32,
    );
    innerBezelGeo.rotateX(Math.PI / 2);
    const lensDiscGeo = new THREE.CircleGeometry(lensR, 32);
    disposables.push(ringGeo, innerBezelGeo, lensDiscGeo);

    const zBase = -D / 2 - protrudeZ / 2 - 0.004;

    const outerRing = new THREE.Mesh(ringGeo, railAccentMaterial);
    outerRing.position.set(x, y, zBase);
    outerRing.castShadow = true;
    camGroup.add(outerRing);

    const innerBezel = new THREE.Mesh(innerBezelGeo, darkCavityMat);
    innerBezel.position.set(x, y, zBase - 0.002);
    camGroup.add(innerBezel);

    const lensDisc = new THREE.Mesh(lensDiscGeo, lensMat);
    lensDisc.rotation.y = Math.PI;
    lensDisc.position.set(x, y, -D / 2 - protrudeZ - 0.0065);
    camGroup.add(lensDisc);

    if (hasSapphireGlass) {
      const domeGeo = new THREE.CircleGeometry(outerR * 0.84, 32);
      disposables.push(domeGeo);
      const dome = new THREE.Mesh(domeGeo, lensGlassDomeMat);
      dome.rotation.y = Math.PI;
      dome.position.set(x, y, -D / 2 - protrudeZ - 0.008);
      dome.renderOrder = 3;
      camGroup.add(dome);
    }
  };

  // Left column (when viewing back): 3 large vertical primary lenses inside the raised island
  // Top: 50MP Ultra-Wide, Mid: 200MP Wide Main, Bottom: 50MP 5x Periscope
  addRearCameraUnit(0.455, 1.335, 0.145, 0.118, 0.056, lensUltraWideMat);
  addRearCameraUnit(0.455, 0.985, 0.145, 0.118, 0.056, lensWideMat);
  addRearCameraUnit(0.455, 0.635, 0.145, 0.118, 0.056, lensPeriscopeMat);

  // Right column (when viewing back): Laser AF / ToF Sensor + Warm Amber LED Flash + 3x Telephoto
  addRearCameraUnit(0.145, 1.335, 0.095, 0.078, 0.036, sensorToFMat);
  addRearCameraUnit(0.145, 1.135, 0.058, 0.049, 0.016, flashLedMat, false);
  addRearCameraUnit(0.145, 0.945, 0.095, 0.078, 0.036, lensTele3xMat);

  // 7. Animated Removable S Pen (inside bottom-left silo at x = -0.654)
  const sPenGroup = new THREE.Group();
  const sPenRestPos = new THREE.Vector3(-0.654, -0.585, 0.002);
  sPenGroup.position.copy(sPenRestPos);
  root.add(sPenGroup);

  const penBodyH = 1.98;
  const penShape = createRoundedRectShape(0.105, penBodyH, 0.035);
  const penShaftGeo = new THREE.ExtrudeGeometry(penShape, {
    depth: 0.076,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 12,
  });
  penShaftGeo.translate(0, 0, -0.038);
  disposables.push(penShaftGeo);
  const penShaft = new THREE.Mesh(penShaftGeo, sPenShaftMaterial);
  penShaft.castShadow = true;
  sPenGroup.add(penShaft);

  // S Pen clicker end cap (protrudes flush at bottom edge when docked)
  const penCapGeo = new THREE.BoxGeometry(0.112, 0.052, 0.082);
  disposables.push(penCapGeo);
  const penCap = new THREE.Mesh(penCapGeo, railAccentMaterial);
  penCap.position.set(0, -penBodyH / 2 - 0.025, 0);
  sPenGroup.add(penCap);

  // S Pen side Air-Action button
  const penBtnGeo = new THREE.BoxGeometry(0.018, 0.14, 0.044);
  disposables.push(penBtnGeo);
  const penBtn = new THREE.Mesh(penBtnGeo, railAccentMaterial);
  penBtn.position.set(-0.055, 0.25, 0);
  sPenGroup.add(penBtn);

  // S Pen tapered cone & precision nib (with S_Pen_Tip_2_normal map!)
  const penConeGeo = new THREE.CylinderGeometry(0.018, 0.048, 0.16, 16);
  const penNibGeo = new THREE.ConeGeometry(0.014, 0.055, 16);
  disposables.push(penConeGeo, penNibGeo);

  const penCone = new THREE.Mesh(penConeGeo, sPenTipMaterial);
  penCone.position.set(0, penBodyH / 2 + 0.08, 0);
  sPenGroup.add(penCone);

  const penNib = new THREE.Mesh(penNibGeo, chromeTrimMat);
  penNib.position.set(0, penBodyH / 2 + 0.185, 0);
  sPenGroup.add(penNib);

  // Load actual user textures asynchronously and upgrade procedural fallbacks seamlessly
  let disposed = false;
  const loader = new THREE.TextureLoader();

  const applySrgbTex = (
    url: string,
    onLoaded: (tex: THREE.Texture) => void,
  ) => {
    loader.load(
      url,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        tex.needsUpdate = true;
        disposables.push(tex);
        onLoaded(tex);
        onTexturesUpdated?.();
      },
      undefined,
      () => {
        // Keep procedural fallback on error
      },
    );
  };

  applySrgbTex(`${ASSET_BASE}/Display_ActiveArea_diffuse_ed98089d.jpeg`, (tex) => {
    textures.wallpaperViolet = tex;
    if (currentWallpaperVariant === 'violet') {
      displayMaterial.map = tex;
      displayMaterial.emissiveMap = tex;
      displayMaterial.needsUpdate = true;
    }
  });

  applySrgbTex(`${ASSET_BASE}/Display_ActiveArea_emissive_2cf9e9fa.png`, (tex) => {
    textures.wallpaperObsidian = tex;
    if (currentWallpaperVariant === 'obsidian') {
      displayMaterial.map = tex;
      displayMaterial.emissiveMap = tex;
      displayMaterial.needsUpdate = true;
    }
  });

  applySrgbTex(`${ASSET_BASE}/Front_Cam_emissive_2fa3606d.png`, (tex) => {
    textures.frontCam = tex;
    frontCamMat.map = tex;
    frontCamMat.emissiveMap = tex;
    frontCamMat.needsUpdate = true;
  });

  loader.load(
    `${ASSET_BASE}/S_Pen_Tip_2_normal_362e6d23.jpeg`,
    (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;
      disposables.push(tex);
      textures.sPenNormal = tex;
      sPenTipMaterial.normalMap = tex;
      sPenTipMaterial.needsUpdate = true;
      frameMaterial.normalMap = tex;
      frameMaterial.needsUpdate = true;
      onTexturesUpdated?.();
    },
    undefined,
    () => {},
  );

  const atlasImg = new Image();
  atlasImg.crossOrigin = 'anonymous';
  atlasImg.onload = () => {
    if (disposed) return;
    const wide = extractAtlasCircleTexture(atlasImg, 0, 0, maxAnisotropy);
    const uw = extractAtlasCircleTexture(atlasImg, 0, 1, maxAnisotropy);
    const peri = extractAtlasCircleTexture(atlasImg, 0, 2, maxAnisotropy);
    const tof = extractAtlasCircleTexture(atlasImg, 1, 0, maxAnisotropy);
    const tele3x = extractAtlasCircleTexture(atlasImg, 1, 1, maxAnisotropy);
    const flash = extractAtlasCircleTexture(atlasImg, 1, 2, maxAnisotropy);
    disposables.push(wide, uw, peri, tof, tele3x, flash);

    lensWideMat.map = wide;
    lensWideMat.needsUpdate = true;
    lensUltraWideMat.map = uw;
    lensUltraWideMat.needsUpdate = true;
    lensPeriscopeMat.map = peri;
    lensPeriscopeMat.needsUpdate = true;
    sensorToFMat.map = tof;
    sensorToFMat.needsUpdate = true;
    lensTele3xMat.map = tele3x;
    lensTele3xMat.needsUpdate = true;
    flashLedMat.map = flash;
    flashLedMat.needsUpdate = true;
    onTexturesUpdated?.();
  };
  atlasImg.src = `${ASSET_BASE}/BackCover_Glass_2_diffuse_4674d8ab.png`;

  let currentWallpaperVariant: 'violet' | 'obsidian' =
    initialFinish === 'black' || initialFinish === 'amber' ? 'obsidian' : 'violet';

  const setFinish = (nextId: PhoneFinishId) => {
    const spec = PHONE_FINISHES[nextId];
    frameMaterial.color.set(spec.frameHex);
    railAccentMaterial.color.set(spec.railAccentHex);
    backGlassMaterial.color.set(spec.backGlassHex);
    cameraIslandMaterial.color.set(spec.cameraIslandHex);
    sPenShaftMaterial.color.set(spec.sPenShaftHex);
    onTexturesUpdated?.();
  };

  const setWallpaperVariant = (variant: 'violet' | 'obsidian') => {
    currentWallpaperVariant = variant;
    const tex =
      variant === 'violet' ? textures.wallpaperViolet : textures.wallpaperObsidian;
    displayMaterial.map = tex;
    displayMaterial.emissiveMap = tex;
    displayMaterial.needsUpdate = true;
    onTexturesUpdated?.();
  };

  const setScreenLiveMode = (liveCss3dActive: boolean) => {
    frontGlass.visible = !liveCss3dActive;
    displayMaterial.emissiveIntensity = liveCss3dActive ? 0.14 : 0.42;
  };

  const setSPenEjection = (amount: number) => {
    const t = THREE.MathUtils.clamp(amount, 0, 1);
    sPenGroup.position.set(
      sPenRestPos.x - t * 0.28,
      sPenRestPos.y - t * 1.62,
      sPenRestPos.z + t * 0.24,
    );
    sPenGroup.rotation.set(t * 0.18, 0, t * 0.24);
  };

  const dispose = () => {
    disposed = true;
    disposables.forEach((d) => d.dispose());
  };

  return {
    group: root,
    sPenGroup,
    displayMaterial,
    frontGlassMaterial,
    frameMaterial,
    railAccentMaterial,
    backGlassMaterial,
    cameraIslandMaterial,
    sPenShaftMaterial,
    setFinish,
    setWallpaperVariant,
    setScreenLiveMode,
    setSPenEjection,
    dispose,
  };
}
