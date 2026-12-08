import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function createWorkbenchMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cached = textureCache.get('workbench_mat');
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // ESD Anti-static charcoal rubber mat with subtle radial vignette
  const bgGrad = ctx.createRadialGradient(512, 512, 80, 512, 512, 720);
  bgGrad.addColorStop(0, '#181d27');
  bgGrad.addColorStop(1, '#12161e');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Precision millimeter/centimeter grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= 1024; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Major grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += step * 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Border rule & corner fiducials
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 976);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.font = '600 18px monospace';
  ctx.fillText('RIGFORGE // ESD WORKBENCH MAT · SCALE 1:1', 44, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  tex.userData.cachedTex = true;
  textureCache.set('workbench_mat', tex);
  return tex;
}

export function createMotherboardPcbTexture(
  baseHex: string,
  accentHex: string,
  label: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `mobo_${baseHex}_${accentHex}_${label}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 640);

  // Subtle fiberglass weave
  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 640; i += 6) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Copper PCB traces
  ctx.strokeStyle = 'rgba(217, 155, 67, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const y = 170 + i * 11;
    ctx.beginPath();
    ctx.moveTo(260, y);
    ctx.lineTo(315, y);
    ctx.lineTo(335, y + 14);
    ctx.lineTo(440, y + 14);
    ctx.stroke();
  }

  // PCIe data bus traces
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  for (let i = 0; i < 12; i++) {
    const y = 390 + i * 7;
    ctx.beginPath();
    ctx.moveTo(140, y);
    ctx.lineTo(290, y);
    ctx.lineTo(310, y - 16);
    ctx.lineTo(370, y - 16);
    ctx.stroke();
  }

  // Silkscreen markings & standoff rings
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.4)';
  ctx.lineWidth = 2;
  const standoffs = [
    [28, 28],
    [256, 28],
    [484, 28],
    [28, 320],
    [256, 320],
    [484, 320],
    [28, 612],
    [256, 612],
    [484, 612],
  ];
  for (const [sx, sy] of standoffs) {
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d4a359';
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Accent pinstripe & silkscreen label
  ctx.fillStyle = accentHex;
  ctx.fillRect(36, 560, 160, 6);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(label.toUpperCase(), 36, 545);
  ctx.font = '500 13px monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.fillText('DDR5 DUAL-CHANNEL · PCIE GEN5', 36, 588);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  tex.userData.cachedTex = true;
  textureCache.set(key, tex);
  return tex;
}

export function createCpuLidTexture(
  brand: string,
  model: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `cpu_${brand}_${model}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Nickel-plated brushed IHS metal
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c8d0da');
  grad.addColorStop(0.5, '#e2e8f0');
  grad.addColorStop(1, '#aeb8c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal lines
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Laser-etched markings
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(brand, 128, 92);
  ctx.font = '600 21px monospace';
  ctx.fillText(model, 128, 134);
  ctx.font = '500 13px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText('DIFFUSED IN TAIWAN', 128, 174);

  // Corner pin-1 triangle
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(22, 234);
  ctx.lineTo(44, 234);
  ctx.lineTo(22, 212);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  tex.userData.cachedTex = true;
  textureCache.set(key, tex);
  return tex;
}

export function createPsuLabelTexture(
  brand: string,
  capacityW: number,
  efficiency: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `psu_${brand}_${capacityW}_${accentHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151921';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 18, 256);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(brand, 44, 72);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 64px monospace';
  ctx.fillText(`${capacityW}W`, 44, 156);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px monospace';
  ctx.fillText(`${efficiency.toUpperCase()} · ATX 3.0`, 44, 206);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  tex.userData.cachedTex = true;
  textureCache.set(key, tex);
  return tex;
}

export function clearTextureCache() {
  textureCache.forEach((tex) => tex.dispose());
  textureCache.clear();
}

export function createAioScreenTexture(
  tempC: number,
  poweredOn: boolean,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  drawAioScreen(ctx, tempC, poweredOn, accentHex);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function drawAioScreen(
  ctx: CanvasRenderingContext2D,
  tempC: number,
  poweredOn: boolean,
  accentHex: string,
) {
  ctx.fillStyle = '#090c10';
  ctx.fillRect(0, 0, 256, 256);

  if (!poweredOn) {
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148,163,184,0.38)';
    ctx.textAlign = 'center';
    ctx.font = '600 20px monospace';
    ctx.fillText('STANDBY', 128, 135);
    return;
  }

  // Outer glowing telemetry ring
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 94, 0, Math.PI * 2);
  ctx.stroke();

  const ratio = Math.min(1, Math.max(0.15, (tempC - 25) / 70));
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 94, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px monospace';
  ctx.fillText(`${Math.round(tempC)}°`, 128, 138);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px monospace';
  ctx.fillText('LIQUID TEMP', 128, 174);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export type MonitorScreenVisualMode =
  | 'off'
  | 'post'
  | 'bios'
  | 'boot-menu'
  | 'installer'
  | 'pane-os'
  | 'tux-lab'
  | 'crash';

export function createMonitorScreenTexture(
  poweredOn: boolean,
  tempC: number,
  fps: number,
  stressLoad: number,
  accentHex: string,
  panelLabel: string,
  mode: MonitorScreenVisualMode = 'pane-os',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  drawMonitorScreen(
    ctx,
    poweredOn,
    tempC,
    fps,
    stressLoad,
    accentHex,
    panelLabel,
    mode,
  );
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function drawMonitorScreen(
  ctx: CanvasRenderingContext2D,
  poweredOn: boolean,
  tempC: number,
  fps: number,
  stressLoad: number,
  accentHex: string,
  panelLabel: string,
  mode: MonitorScreenVisualMode = 'pane-os',
) {
  ctx.fillStyle = '#080b10';
  ctx.fillRect(0, 0, 512, 256);

  if (!poweredOn || mode === 'off') {
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 220);
    ctx.fillStyle = 'rgba(148,163,184,0.35)';
    ctx.textAlign = 'center';
    ctx.font = '600 18px monospace';
    ctx.fillText('RIGFORGE DISPLAYPORT · STANDBY', 256, 134);
    return;
  }

  if (mode === 'crash') {
    ctx.fillStyle = '#0b3a82';
    ctx.fillRect(0, 0, 512, 256);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(':(', 44, 78);
    ctx.font = '600 16px sans-serif';
    ctx.fillText('RigForge Kernel encountered a critical fault.', 44, 114);
    ctx.font = '500 13px monospace';
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('STOP: HARDWARE_THERMAL_OR_OC_FAULT', 44, 148);
    ctx.fillText('Collecting crash telemetry... Rebooting', 44, 174);
    return;
  }

  if (mode === 'post' || mode === 'boot-menu') {
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, 512, 256);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('RIGFORGE UEFI BIOS v2.40', 28, 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 13px monospace';
    ctx.fillText(
      mode === 'post'
        ? 'POST Hardware Verification in progress...'
        : 'Boot Device Manager — Select OS / USB',
      28,
      78,
    );
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Press [DEL] BIOS Setup · [F12] Boot Menu', 28, 222);
    return;
  }

  if (mode === 'bios') {
    ctx.fillStyle = '#0b1426';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#172542';
    ctx.fillRect(0, 0, 512, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('RIGFORGE UEFI SETUP UTILITY', 20, 22);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 46, 228, 174);
    ctx.strokeRect(256, 46, 240, 174);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 13px monospace';
    ctx.fillText(`CPU TEMP: ${Math.round(tempC)}°C`, 32, 82);
    ctx.fillText('VCORE: 1.285V', 32, 108);
    ctx.fillText('RAM: XMP/EXPO', 32, 134);
    ctx.fillText('BOOT: NVMe0', 274, 82);
    ctx.fillText('FAN CURVE: ACTIVE', 274, 108);
    return;
  }

  if (mode === 'installer') {
    ctx.fillStyle = '#101829';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 38, 416, 180);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('RIGFORGE OS INSTALLER', 256, 86);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(92, 128, 328, 14);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px monospace';
    ctx.fillText('Partitioning & Installing System Files...', 256, 174);
    return;
  }

  if (mode === 'tux-lab') {
    ctx.fillStyle = '#181022';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#0e0b16';
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillStyle = '#12151f';
    ctx.fillRect(68, 44, 396, 172);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(68, 44, 396, 172);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('builder@rigforge:~$ neofetch', 84, 78);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 12px monospace';
    ctx.fillText('OS: Tux Lab 24.04 LTS · RigForge', 84, 104);
    ctx.fillText(`TEMP: ${Math.round(tempC)}°C · ${panelLabel}`, 84, 126);
    return;
  }

  // Pane OS (with live benchmark graph when stressLoad > 0.02)
  const grad = ctx.createRadialGradient(340, 110, 20, 300, 128, 280);
  grad.addColorStop(0, `${accentHex}38`);
  grad.addColorStop(0.55, '#0f1623');
  grad.addColorStop(1, '#080b10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (stressLoad > 0.02) {
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x < 490; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, 196);
      ctx.stroke();
    }
    for (let y = 24; y < 200; y += 28) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(488, y);
      ctx.stroke();
    }

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = 28 + t * 456 * stressLoad;
      const wave =
        Math.sin(t * 12 + stressLoad * 6) * 14 + Math.cos(t * 5) * 8;
      const y = 148 - stressLoad * 64 + wave;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`${Math.round(fps || 144)} FPS`, 32, 56);
    ctx.fillStyle = accentHex;
    ctx.font = '600 16px monospace';
    ctx.fillText(
      `CPU ${Math.round(tempC)}°C · LOAD ${Math.round(stressLoad * 100)}%`,
      32,
      82,
    );
  } else {
    ctx.strokeStyle = `${accentHex}66`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(340, 118, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248,250,252,0.14)';
    ctx.beginPath();
    ctx.arc(340, 118, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('RIGFORGE · PANE OS', 34, 62);
    ctx.fillStyle = 'rgba(203,213,225,0.75)';
    ctx.font = '600 14px monospace';
    ctx.fillText(panelLabel, 34, 88);
    ctx.fillStyle = accentHex;
    ctx.fillText(`IDLE ${Math.round(tempC)}°C · READY`, 34, 114);
  }

  // Bottom OS taskbar
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(0, 224, 512, 32);
  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 234, 12, 12);
  ctx.fillStyle = 'rgba(226,232,240,0.7)';
  ctx.textAlign = 'right';
  ctx.font = '600 12px monospace';
  ctx.fillText(panelLabel, 494, 244);
}

export function createWorkshopFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cached = textureCache.get('workshop_floor');
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181d26';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle industrial floor tile seams
  ctx.strokeStyle = 'rgba(15, 20, 29, 0.72)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle concrete grain speckles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  tex.userData.cachedTex = true;
  textureCache.set('workshop_floor', tex);
  return tex;
}

export function createWorkshopSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const cached = textureCache.get('workshop_sign');
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111622';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 996, 228);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('RIG', 64, 132);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('FORGE', 196, 132);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 28px monospace';
  ctx.fillText('WORKSHOP · BENCH 01 · CUSTOM ATX & DIAGNOSTICS', 64, 190);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(790, 62, 168, 132);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('ESD', 844, 118);
  ctx.font = 'bold 22px monospace';
  ctx.fillText('SAFE ZONE', 812, 154);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  tex.userData.cachedTex = true;
  textureCache.set('workshop_sign', tex);
  return tex;
}



