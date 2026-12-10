import * as THREE from 'three';
import {
  AnyHardwarePart,
  CoolerPart,
  GpuPart,
  KeyboardPart,
  MonitorPart,
} from '../types/hardware';

export const WORKSHOP_FLOOR_Y = -4.2;

export const DELIVERY_DOOR_ZONE = {
  x: -1.5,
  y: WORKSHOP_FLOOR_Y,
  z: 13.8,
  width: 5.4,
  depth: 2.8,
};

export const TRASH_BIN_POS = new THREE.Vector3(-9.9, WORKSHOP_FLOOR_Y, 1.85);
export const BUYBACK_TRAY_POS = new THREE.Vector3(9.2, -0.5, -2.4);

const boxTexCache = new Map<string, THREE.CanvasTexture>();

export function clearWorkshopPropTextureCache() {
  boxTexCache.forEach((tex) => tex.dispose());
  boxTexCache.clear();
}

export function getBoxDimensionsForPart(
  part: AnyHardwarePart,
): [number, number, number] {
  switch (part.slot) {
    case 'cpu':
      return [0.62, 0.34, 0.62];
    case 'ram':
      return [0.74, 0.28, 0.56];
    case 'ssd':
      return [0.58, 0.24, 0.68];
    case 'mouse':
      return [0.64, 0.36, 0.78];
    case 'psu':
      return [1.08, 0.68, 0.94];
    case 'motherboard':
      return [1.34, 0.42, 1.18];
    case 'cooler': {
      const c = part as CoolerPart;
      if (c.coolerType === 'aio-240') return [1.56, 0.62, 1.14];
      if (c.coolerType === 'air-dual') return [1.06, 0.78, 0.96];
      return [0.88, 0.68, 0.84];
    }
    case 'gpu': {
      const g = part as GpuPart;
      if (g.lengthTier === 'flagship') return [1.56, 0.64, 0.98];
      if (g.lengthTier === 'standard') return [1.34, 0.56, 0.88];
      return [1.08, 0.5, 0.78];
    }
    case 'keyboard': {
      const kb = part as KeyboardPart;
      const w = kb.layoutTier === 'full' ? 1.82 : kb.layoutTier === 'tkl' ? 1.54 : 1.32;
      return [w, 0.32, 0.72];
    }
    case 'headset':
      return [1.04, 0.88, 0.76];
    case 'monitor': {
      const mon = part as MonitorPart;
      return mon.ultrawide ? [2.95, 1.48, 0.66] : [2.42, 1.36, 0.62];
    }
    case 'router':
      return [1.05, 0.42, 0.78];
  }
}

export function getLoosePartBaseOffsetY(part: AnyHardwarePart): number {
  switch (part.slot) {
    case 'motherboard':
      return 0.08;
    case 'cpu':
      return 0.05;
    case 'ram':
      return 0.16;
    case 'ssd':
      return 0.04;
    case 'cooler':
      return 0.34;
    case 'gpu':
      return 0.28;
    case 'psu':
      return 0.36;
    case 'monitor':
      return 0.02;
    case 'keyboard':
    case 'mouse':
      return 0.03;
    case 'headset':
      return 0.04;
    case 'router':
      return 0.04;
  }
}

function createBoxLabelTexture(
  part: AnyHardwarePart,
  sealed: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `${part.id}_${sealed ? 'sealed' : 'empty'}`;
  const cached = boxTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Corrugated cardboard base
  ctx.fillStyle = sealed ? '#b48a5a' : '#967047';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle corrugated lines
  ctx.strokeStyle = 'rgba(72, 48, 24, 0.14)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // White shipping sticker
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(26, 26, 460, 204);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, 460, 204);

  // Header stripe
  ctx.fillStyle = sealed ? '#14213d' : '#475569';
  ctx.fillRect(26, 26, 460, 44);
  ctx.fillStyle = '#ff9f1c';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('RIGFORGE EXPRESS', 42, 56);

  ctx.fillStyle = sealed ? '#e2e8f0' : '#fca5a5';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(sealed ? part.slot.toUpperCase() : 'EMPTY BOX', 470, 55);
  ctx.textAlign = 'left';

  // Product title
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  const fullName = `${part.brand} ${part.name}`;
  ctx.fillText(fullName.slice(0, 28), 42, 114);
  if (fullName.length > 28) {
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(fullName.slice(28, 56), 42, 142);
  }

  ctx.fillStyle = '#475569';
  ctx.font = '16px monospace';
  ctx.fillText(
    sealed ? `SPEC: ${part.description.slice(0, 38)}` : 'UNBOXED · PLACE IN TRASH BIN',
    42,
    176,
  );

  // Barcode stripes
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 34; i++) {
    const bw = (i * 7 + part.id.length) % 3 === 0 ? 5 : 2;
    ctx.fillRect(42 + i * 7, 190, bw, 26);
  }
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`$${part.price}`, 470, 212);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.userData.cachedTex = true;
  boxTexCache.set(key, tex);
  return tex;
}

export function buildDeliveryBoxMesh(
  part: AnyHardwarePart,
  sealed: boolean,
  maxAnisotropy: number,
): THREE.Group {
  const group = new THREE.Group();
  const [w, h, d] = getBoxDimensionsForPart(part);

  const cardMat = new THREE.MeshStandardMaterial({
    color: sealed ? 0xb88f60 : 0x9c764b,
    roughness: 0.88,
    metalness: 0.02,
  });
  const innerCardMat = new THREE.MeshStandardMaterial({
    color: 0x7d5d39,
    roughness: 0.92,
    metalness: 0.02,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.35,
    metalness: 0.05,
  });
  const labelTex = createBoxLabelTexture(part, sealed, maxAnisotropy);
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.65,
    metalness: 0.02,
  });

  if (sealed) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
      cardMat,
      cardMat,
      cardMat,
      cardMat,
      labelMat,
      labelMat,
    ]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Top tape strip & amber band
    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.99, 0.012, Math.min(0.16, d * 0.22)),
      tapeMat,
    );
    tape.position.y = h + 0.005;
    group.add(tape);

    // Top small shipping sticker
    const topLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w * 0.65, 0.68), Math.min(d * 0.52, 0.34)),
      labelMat,
    );
    topLabel.rotation.x = -Math.PI / 2;
    topLabel.position.set(0, h + 0.008, d * 0.16);
    group.add(topLabel);
  } else {
    // Hollow open cardboard box with folded flaps
    const wallT = 0.025;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(w, wallT, d),
      innerCardMat,
    );
    base.position.y = wallT / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const frontWall = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, wallT),
      labelMat,
    );
    frontWall.position.set(0, h / 2, d / 2 - wallT / 2);
    frontWall.castShadow = true;
    group.add(frontWall);

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, wallT),
      labelMat,
    );
    backWall.position.set(0, h / 2, -d / 2 + wallT / 2);
    backWall.castShadow = true;
    group.add(backWall);

    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, h, d - wallT * 2),
      cardMat,
    );
    leftWall.position.set(-w / 2 + wallT / 2, h / 2, 0);
    leftWall.castShadow = true;
    group.add(leftWall);

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, h, d - wallT * 2),
      cardMat,
    );
    rightWall.position.set(w / 2 - wallT / 2, h / 2, 0);
    rightWall.castShadow = true;
    group.add(rightWall);

    // Flared-open top flaps
    const flapDepth = Math.min(d * 0.45, 0.24);
    const flapF = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, 0.015, flapDepth),
      cardMat,
    );
    flapF.position.set(0, h + 0.02, d / 2 + flapDepth * 0.35);
    flapF.rotation.x = 0.55;
    group.add(flapF);

    const flapB = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, 0.015, flapDepth),
      cardMat,
    );
    flapB.position.set(0, h + 0.02, -d / 2 - flapDepth * 0.35);
    flapB.rotation.x = -0.55;
    group.add(flapB);
  }

  return group;
}

export function createSignBannerTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `banner_${title}_${subtitle}_${accentHex}`;
  const cached = boxTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 76);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(subtitle, 256, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.userData.cachedTex = true;
  boxTexCache.set(key, tex);
  return tex;
}
