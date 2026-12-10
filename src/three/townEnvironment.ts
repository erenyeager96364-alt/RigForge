import * as THREE from 'three';

export interface TownEnvironmentResult {
  group: THREE.Group;
  colliders: [number, number, number, number][];
  fountainWaterMesh: THREE.Mesh;
  pondWaterMesh: THREE.Mesh;
  textures: THREE.Texture[];
}

function makeAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f2430';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 5200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    const v = 26 + ((i * 31) % 24);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Edge solid white lines
  ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.fillRect(0, 12, 512, 7);
  ctx.fillRect(0, 493, 512, 7);

  // Dashed lane dividers for 4-lane boulevard (y = 132 and y = 380)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
  for (let x = 14; x < 512; x += 64) {
    ctx.fillRect(x, 130, 32, 5);
    ctx.fillRect(x, 377, 32, 5);
  }

  // Double yellow dashed/solid centerline
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 246, 512, 6);
  ctx.fillRect(0, 260, 512, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makeSideStreetTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#202633';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 2400; i++) {
    const x = (i * 67) % 256;
    const y = (i * 151) % 512;
    const v = 28 + ((i * 23) % 20);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.fillRect(8, 0, 5, 512);
  ctx.fillRect(243, 0, 5, 512);

  ctx.fillStyle = '#eab308';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(124, y, 8, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makePavementTexture(
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#475164';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#333b4a';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  for (let i = 0; i < 950; i++) {
    const x = (i * 53) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makeGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#244d2e';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 89) % 256;
    const y = (i * 149) % 256;
    ctx.fillStyle =
      i % 3 === 0 ? '#2f653c' : i % 3 === 1 ? '#1c3e25' : '#367144';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(52, 42);
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makeCourtTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(18, 16, 476, 224);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 18, 472, 220);

  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(256, 18);
  ctx.lineTo(256, 238);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 128, 34, 0, Math.PI * 2);
  ctx.stroke();

  // Key boxes & 3-point arcs
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(20, 88, 72, 80);
  ctx.strokeRect(20, 88, 72, 80);
  ctx.fillRect(420, 88, 72, 80);
  ctx.strokeRect(420, 88, 72, 80);

  ctx.beginPath();
  ctx.arc(54, 128, 86, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(458, 128, 86, Math.PI * 0.56, Math.PI * 1.44);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makeStoreSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 64);

  ctx.fillStyle = accentHex;
  ctx.font = '600 21px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 116);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makeSkyGradientTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0c1b36');
  grad.addColorStop(0.38, '#1d3a68');
  grad.addColorStop(0.62, '#3b6496');
  grad.addColorStop(0.84, '#d98a5f');
  grad.addColorStop(1.0, '#172338');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

function makeBuildingFacadeTexture(
  baseHex: string,
  windowGlowHex: string,
  repX: number,
  repY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Architectural floor courses & trim bands
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(0, y, 256, 4);
  }

  // Illuminated apartment/office windows (4 columns x 3 stories per tile)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 18 + col * 58;
      const wy = 16 + row * 82;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 3, wy - 3, 42, 52);
      ctx.fillStyle = (row * 3 + col) % 4 === 0 ? '#1e293b' : windowGlowHex;
      ctx.fillRect(wx, wy, 36, 46);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx + 17, wy, 2, 46);
      ctx.fillRect(wx, wy + 22, 36, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = maxAniso;
  tex.userData.cachedTex = true;
  return tex;
}

// Human-scale Sedan (~16.5 long x 7.4 wide x 6.0 tall) calibrated to 7.3-unit eye height
function buildStylizedCar(
  bodyColor: number,
  trimMat: THREE.Material,
): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.34,
    metalness: 0.65,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.14,
    metalness: 0.9,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.86,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Lower hull / chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(16.2, 2.9, 7.2),
    bodyMat,
  );
  chassis.position.y = 2.45;
  car.add(chassis);

  // Front & rear bumpers
  for (const bx of [-8.2, 8.2]) {
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.95, 7.35),
      trimMat,
    );
    bumper.position.set(bx, 1.45, 0);
    car.add(bumper);
  }

  // Greenhouse cabin + glass band
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 2.5, 6.2),
    bodyMat,
  );
  cabin.position.set(-0.55, 5.05, 0);
  car.add(cabin);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(8.9, 1.9, 5.7),
    glassMat,
  );
  windshield.position.set(-0.55, 4.95, 0);
  car.add(windshield);

  // Side mirrors
  for (const mz of [-3.9, 3.9]) {
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.55, 0.8),
      trimMat,
    );
    mirror.position.set(2.5, 4.05, mz);
    car.add(mirror);
  }

  // 4 Tires + alloy hubs (radius 1.45 -> car floor height matches real sedan)
  const wheelGeo = new THREE.CylinderGeometry(1.45, 1.45, 1.1, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.78, 0.78, 1.16, 12);
  hubGeo.rotateX(Math.PI / 2);
  for (const [wx, wz] of [
    [-4.9, 3.45],
    [4.9, 3.45],
    [-4.9, -3.45],
    [4.9, -3.45],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, 1.45, wz);
    car.add(wheel);

    const hub = new THREE.Mesh(hubGeo, trimMat);
    hub.position.set(wx, 1.45, wz);
    car.add(hub);
  }

  // Headlights & taillights
  for (const zOff of [-2.35, 2.35]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 1.35), headMat);
    hl.position.set(8.14, 2.75, zOff);
    car.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 1.35), tailMat);
    tl.position.set(-8.14, 2.75, zOff);
    car.add(tl);
  }

  return car;
}

export function buildTownAndParkEnvironment(
  floorY: number,
  maxAnisotropy: number,
): TownEnvironmentResult {
  const group = new THREE.Group();
  const colliders: [number, number, number, number][] = [];
  const textures: THREE.Texture[] = [];

  const registerTex = (tex: THREE.CanvasTexture) => {
    textures.push(tex);
    return tex;
  };

  // Shared materials
  const asphaltTex = registerTex(makeAsphaltTexture(maxAnisotropy));
  const sideStreetTex = registerTex(makeSideStreetTexture(maxAnisotropy));
  const sidewalkTexMain = registerTex(makePavementTexture(52, 6, maxAnisotropy));
  const sidewalkTexWing = registerTex(makePavementTexture(24, 10, maxAnisotropy));
  const sidewalkTexPark = registerTex(makePavementTexture(14, 28, maxAnisotropy));
  const grassTex = registerTex(makeGrassTexture(maxAnisotropy));
  const skyTex = registerTex(makeSkyGradientTexture(maxAnisotropy));

  const sidewalkMainMat = new THREE.MeshStandardMaterial({
    map: sidewalkTexMain,
    roughness: 0.86,
    metalness: 0.05,
  });
  const sidewalkWingMat = new THREE.MeshStandardMaterial({
    map: sidewalkTexWing,
    roughness: 0.86,
    metalness: 0.05,
  });
  const parkWalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTexPark,
    roughness: 0.84,
    metalness: 0.05,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.44,
    metalness: 0.74,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x7c8594,
    roughness: 0.84,
    metalness: 0.06,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    color: 0x9c8e7c,
    roughness: 0.82,
    metalness: 0.04,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.78,
    metalness: 0.05,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  // 1. Wide Sky Dome & Outdoor Twilight Daylight Illumination
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(540, 28, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  skyDome.position.set(0, floorY + 35, 95);
  group.add(skyDome);

  const outdoorSun = new THREE.DirectionalLight('#ffdcb8', 1.15);
  outdoorSun.position.set(85, 130, 145);
  group.add(outdoorSun);

  const outdoorHemi = new THREE.HemisphereLight('#9ec5ff', '#2b3d2b', 0.68);
  outdoorHemi.position.set(0, 95, 110);
  group.add(outdoorHemi);

  // 2. Vast Continuous Terrain Base (eliminates any horizon void edge)
  const worldGrass = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 440),
    grassMat,
  );
  worldGrass.rotation.x = -Math.PI / 2;
  worldGrass.position.set(0, floorY - 0.02, 110);
  group.add(worldGrass);

  // South Sidewalk Promenade along Workshop & Neighboring Shops (z = 16.9..31.0)
  const southSidewalk = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 14.2),
    sidewalkMainMat,
  );
  southSidewalk.rotation.x = -Math.PI / 2;
  southSidewalk.position.set(0, floorY + 0.025, 24.0);
  group.add(southSidewalk);

  // West & East Sidewalk/Plaza Wings flanking the Workshop (z = -14..17.0)
  const westWingPlaza = new THREE.Mesh(
    new THREE.PlaneGeometry(98, 31),
    sidewalkWingMat,
  );
  westWingPlaza.rotation.x = -Math.PI / 2;
  westWingPlaza.position.set(-66, floorY + 0.022, 1.5);
  group.add(westWingPlaza);

  const eastWingPlaza = new THREE.Mesh(
    new THREE.PlaneGeometry(98, 31),
    sidewalkWingMat,
  );
  eastWingPlaza.rotation.x = -Math.PI / 2;
  eastWingPlaza.position.set(63, floorY + 0.022, 1.5);
  group.add(eastWingPlaza);

  // Main 4-Lane Downtown Boulevard (z = 31.0..57.0, width 26.0)
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.88,
    metalness: 0.06,
  });
  const avenue = new THREE.Mesh(new THREE.PlaneGeometry(340, 26.0), roadMat);
  avenue.rotation.x = -Math.PI / 2;
  avenue.position.set(0, floorY + 0.012, 44.0);
  group.add(avenue);

  // West & East North-South Cross Avenues (x = -124..-108 and x = 108..124)
  const sideRoadMat = new THREE.MeshStandardMaterial({
    map: sideStreetTex,
    roughness: 0.88,
    metalness: 0.06,
  });
  for (const ax of [-116, 116]) {
    const crossAve = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 260),
      sideRoadMat,
    );
    crossAve.rotation.x = -Math.PI / 2;
    crossAve.position.set(ax, floorY + 0.01, 108);
    group.add(crossAve);

    // Outer sidewalk strips outside cross avenues
    const outerWalk = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 260),
      parkWalkMat,
    );
    outerWalk.rotation.x = -Math.PI / 2;
    outerWalk.position.set(ax < 0 ? ax - 15 : ax + 15, floorY + 0.024, 108);
    group.add(outerWalk);
  }

  // Raised concrete curbs along the 4-lane Boulevard
  const curbGeo = new THREE.BoxGeometry(216, 0.52, 0.95);
  const southCurb = new THREE.Mesh(curbGeo, stoneMat);
  southCurb.position.set(0, floorY + 0.26, 30.9);
  group.add(southCurb);

  const northCurb = new THREE.Mesh(curbGeo, stoneMat);
  northCurb.position.set(0, floorY + 0.26, 57.1);
  group.add(northCurb);

  // Three Zebra Crosswalks (Workshop Door x = 6.5, West x = -51, East x = 57)
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.72,
  });
  for (const cx of [1.5, -55.0, 52.0]) {
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(1.65, 22.0),
        stripeMat,
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(cx + i * 2.55, floorY + 0.032, 44.0);
      group.add(stripe);
    }
  }

  // North Sidewalk Promenade (z = 57.0..69.0)
  const northSidewalk = new THREE.Mesh(
    new THREE.PlaneGeometry(216, 12.0),
    sidewalkMainMat,
  );
  northSidewalk.rotation.x = -Math.PI / 2;
  northSidewalk.position.set(0, floorY + 0.025, 63.0);
  group.add(northSidewalk);

  // 3. RigForge Workshop Exterior Facade (matching enlarged 4.4 x 11.0 doorway at x = 4.3..8.7)
  const facadeBrickMat = new THREE.MeshStandardMaterial({
    color: 0x262e3d,
    roughness: 0.78,
    metalness: 0.14,
  });
  const shopExtLeft = new THREE.Mesh(
    new THREE.BoxGeometry(21.2, 15.6, 0.28),
    facadeBrickMat,
  );
  shopExtLeft.position.set(-6.3, floorY + 7.8, 16.96);
  group.add(shopExtLeft);

  const shopExtRight = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 15.6, 0.28),
    facadeBrickMat,
  );
  shopExtRight.position.set(11.3, floorY + 7.8, 16.96);
  group.add(shopExtRight);

  const shopExtLintel = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 4.6, 0.28),
    facadeBrickMat,
  );
  shopExtLintel.position.set(6.5, floorY + 13.3, 16.96);
  group.add(shopExtLintel);

  // Exterior Awning & Storefront Sign well above 11.0-unit doorway
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(25.0, 0.48, 3.6),
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.55,
      metalness: 0.25,
    }),
  );
  awning.position.set(-1.5, floorY + 11.85, 18.6);
  awning.rotation.x = 0.14;
  group.add(awning);

  const shopOutdoorTex = registerTex(
    makeStoreSignTexture(
      'RIGFORGE PC WORKSHOP',
      'CUSTOM BUILDS · REPAIRS · PARTS',
      '#f59e0b',
      maxAnisotropy,
    ),
  );
  const shopOutdoorSign = new THREE.Mesh(
    new THREE.PlaneGeometry(12.8, 3.2),
    new THREE.MeshBasicMaterial({ map: shopOutdoorTex }),
  );
  shopOutdoorSign.position.set(-2.5, floorY + 13.9, 17.2);
  group.add(shopOutdoorSign);

  // Solid side, rear walls & roof of RigForge Workshop
  const shopSideWallGeo = new THREE.BoxGeometry(0.32, 15.6, 25.2);
  const extLeftWall = new THREE.Mesh(shopSideWallGeo, facadeBrickMat);
  extLeftWall.position.set(-16.75, floorY + 7.8, 4.5);
  group.add(extLeftWall);

  const extRightWall = new THREE.Mesh(shopSideWallGeo, facadeBrickMat);
  extRightWall.position.set(13.75, floorY + 7.8, 4.5);
  group.add(extRightWall);

  const extBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(31.0, 15.6, 0.32),
    facadeBrickMat,
  );
  extBackWall.position.set(-1.5, floorY + 7.8, -8.0);
  group.add(extBackWall);

  const extRoof = new THREE.Mesh(
    new THREE.BoxGeometry(31.4, 0.65, 25.8),
    darkMetalMat,
  );
  extRoof.position.set(-1.5, floorY + 15.85, 4.5);
  group.add(extRoof);

  // Outdoor colliders around workshop exterior (keeps doorway x=4.3..8.7 open!)
  colliders.push([-17.6, 14.5, -8.8, 16.72]);
  colliders.push([-17.6, 4.25, 16.5, 17.55]);
  colliders.push([8.75, 14.5, 16.5, 17.55]);

  // 4. Human-Scale Parked RigForge Delivery Van (~21 long x 8.5 wide x 10.4 tall)
  const vanGroup = new THREE.Group();
  vanGroup.position.set(-22.0, floorY, 35.8);
  const vanCargo = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 8.2, 7.6),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48 }),
  );
  vanCargo.position.set(-2.0, 5.8, 0);
  vanGroup.add(vanCargo);

  const vanStripe = new THREE.Mesh(
    new THREE.BoxGeometry(14.62, 1.45, 7.72),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.44 }),
  );
  vanStripe.position.set(-2.0, 5.0, 0);
  vanGroup.add(vanStripe);

  const vanCab = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 6.2, 7.2),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 }),
  );
  vanCab.position.set(7.8, 4.8, 0);
  vanGroup.add(vanCab);

  const vanGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 2.7, 6.3),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.14,
      metalness: 0.9,
    }),
  );
  vanGlass.position.set(10.55, 6.1, 0);
  vanGroup.add(vanGlass);

  const vanWheelGeo = new THREE.CylinderGeometry(1.65, 1.65, 1.25, 16);
  vanWheelGeo.rotateX(Math.PI / 2);
  const tireDarkMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.86,
  });
  for (const [wx, wz] of [
    [-6.2, 3.65],
    [6.8, 3.65],
    [-6.2, -3.65],
    [6.8, -3.65],
  ]) {
    const w = new THREE.Mesh(vanWheelGeo, tireDarkMat);
    w.position.set(wx, 1.65, wz);
    vanGroup.add(w);
  }
  group.add(vanGroup);
  colliders.push([-32.5, -10.8, 31.4, 40.2]);

  // Human-scale Street Cars along the 4-lane Boulevard
  const carConfigs = [
    { x: 34.0, z: 36.2, rotY: 0, color: 0x2563eb },
    { x: 78.0, z: 36.2, rotY: 0, color: 0xf59e0b },
    { x: -78.0, z: 36.2, rotY: 0, color: 0x0ea5e9 },
    { x: -34.0, z: 51.8, rotY: Math.PI, color: 0xdc2626 },
    { x: 26.0, z: 51.8, rotY: Math.PI, color: 0x059669 },
    { x: 84.0, z: 51.8, rotY: Math.PI, color: 0x7c3aed },
  ];
  for (const c of carConfigs) {
    const car = buildStylizedCar(c.color, darkMetalMat);
    car.position.set(c.x, floorY, c.z);
    car.rotation.y = c.rotY;
    group.add(car);
    colliders.push([c.x - 8.8, c.x + 8.8, c.z - 4.2, c.z + 4.2]);
  }

  // 5. Tall Multi-Story Downtown Buildings (36-58 units tall)
  const addCommercialBuilding = (
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    baseHex: string,
    glowHex: string,
    title: string,
    subtitle: string,
    accentHex: string,
    facing: 'south' | 'north' = 'south',
  ) => {
    const repX = Math.max(1, Math.round(w / 14));
    const repY = Math.max(1, Math.round(h / 16));
    const facadeTex = registerTex(
      makeBuildingFacadeTexture(baseHex, glowHex, repX, repY, maxAnisotropy),
    );
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.78 }),
    );
    bldg.position.set(cx, floorY + h / 2, cz);
    group.add(bldg);

    const roofTrim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 1.4, d + 1.2),
      darkMetalMat,
    );
    roofTrim.position.set(cx, floorY + h + 0.7, cz);
    group.add(roofTrim);

    const zDir = facing === 'south' ? -1 : 1;
    const faceZ = cz + zDir * (d / 2 + 0.14);
    const faceRotY = facing === 'south' ? Math.PI : 0;

    // Ground-floor illuminated shop display window (~10 units tall)
    const winMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.76, 9.6),
      new THREE.MeshStandardMaterial({
        color: glowHex,
        emissive: new THREE.Color(glowHex),
        emissiveIntensity: 0.36,
        roughness: 0.24,
      }),
    );
    winMesh.position.set(cx, floorY + 5.6, faceZ);
    winMesh.rotation.y = faceRotY;
    group.add(winMesh);

    // Storefront awning
    const bldgAwning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.86, 0.55, 3.8),
      darkMetalMat,
    );
    bldgAwning.position.set(cx, floorY + 11.4, cz + zDir * (d / 2 + 1.8));
    bldgAwning.rotation.x = zDir * -0.15;
    group.add(bldgAwning);

    const signTex = registerTex(
      makeStoreSignTexture(title, subtitle, accentHex, maxAnisotropy),
    );
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w - 2.4, 18.0), 4.6),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    sign.position.set(cx, floorY + 14.5, faceZ + zDir * 0.08);
    sign.rotation.y = faceRotY;
    group.add(sign);

    colliders.push([
      cx - w / 2 - 1.2,
      cx + w / 2 + 1.2,
      cz - d / 2 - 1.2,
      cz + d / 2 + 1.2,
    ]);
  };

  // South Commercial Wing Buildings flanking RigForge Workshop
  addCommercialBuilding(
    -52,
    0,
    36,
    40,
    24,
    '#2a3241',
    '#fbbf24',
    'RIGFORGE WAREHOUSE',
    'FREIGHT · BULK INVENTORY · DOCK B',
    '#f59e0b',
    'north',
  );
  addCommercialBuilding(
    52,
    0,
    36,
    38,
    24,
    '#2d3748',
    '#38bdf8',
    'METRO HARDWARE',
    'PRECISION TOOLS · CABLES · SUPPLIES',
    '#38bdf8',
    'north',
  );

  // North Boulevard Storefronts (x = -24..34 left wide open as Town Park Gateway!)
  addCommercialBuilding(
    -42,
    81,
    28,
    38,
    22,
    '#3b2f2f',
    '#fde68a',
    'BYTECAFE COFFEE',
    'ESPRESSO · PASTRIES · FREE WI-FI',
    '#fbbf24',
    'south',
  );
  addCommercialBuilding(
    -76,
    81,
    34,
    52,
    22,
    '#243044',
    '#93c5fd',
    'MICROHUB TECH',
    'CLOUD · SERVERS · FIBER NETWORKING',
    '#38bdf8',
    'south',
  );
  addCommercialBuilding(
    49,
    81,
    26,
    42,
    22,
    '#281f36',
    '#f0abfc',
    'PIXEL ARCADE',
    'RETRO CABINETS · ESPORTS ARENA',
    '#e879f9',
    'south',
  );
  addCommercialBuilding(
    94,
    81,
    22,
    46,
    22,
    '#1f3338',
    '#6ee7b7',
    'CYBER BISTRO',
    'RAMEN · COLD BREW · LATE NIGHT',
    '#34d399',
    'south',
  );

  // Grand Town Clock Tower on East Commercial Row (~88 units tall)
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(16, 68, 16),
    warmStoneMat,
  );
  towerBase.position.set(73, floorY + 34, 81);
  group.add(towerBase);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(12.2, 22, 4),
    darkMetalMat,
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.set(73, floorY + 79, 81);
  group.add(spire);

  const clockFaceMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  for (const [ox, oz, ry] of [
    [0, -8.12, Math.PI],
    [-8.12, 0, -Math.PI / 2],
    [8.12, 0, Math.PI / 2],
    [0, 8.12, 0],
  ]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24), clockFaceMat);
    face.position.set(73 + ox, floorY + 56, 81 + oz);
    face.rotation.y = ry;
    group.add(face);
  }
  colliders.push([64.0, 82.0, 72.0, 90.0]);

  // ByteCafe Outdoor Patio Tables & Umbrellas (human scale: tables ~3.2 high, umbrellas ~10.5)
  const umbrellaMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.6,
  });
  for (const px of [-49, -35]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 10.2, 8),
      darkMetalMat,
    );
    post.position.set(px, floorY + 5.1, 63.5);
    group.add(post);

    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.3, 0.28, 16),
      timberMat,
    );
    table.position.set(px, floorY + 3.25, 63.5);
    group.add(table);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(5.2, 2.4, 8),
      umbrellaMat,
    );
    canopy.position.set(px, floorY + 10.6, 63.5);
    group.add(canopy);
    colliders.push([px - 2.9, px + 2.9, 60.6, 66.4]);
  }

  // Bus Shelter on South Sidewalk & Corner Newsstand on North Sidewalk
  const shelterFrame = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.45, 5.2),
    darkMetalMat,
  );
  shelterFrame.position.set(-22, floorY + 10.2, 27.5);
  group.add(shelterFrame);
  for (const bx of [-28.8, -15.2]) {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 10.2, 0.45),
      darkMetalMat,
    );
    post.position.set(bx, floorY + 5.1, 25.4);
    group.add(post);
  }
  const shelterGlass = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 9.2, 0.22),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      roughness: 0.15,
      metalness: 0.85,
    }),
  );
  shelterGlass.position.set(-22, floorY + 4.8, 25.3);
  group.add(shelterGlass);
  colliders.push([-29.6, -14.4, 24.8, 28.4]);

  const kioskBody = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 10.5, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 }),
  );
  kioskBody.position.set(28, floorY + 5.25, 63.2);
  group.add(kioskBody);
  const kioskRoof = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.8, 7.6),
    darkMetalMat,
  );
  kioskRoof.position.set(28, floorY + 10.8, 63.2);
  group.add(kioskRoof);
  colliders.push([23.4, 32.6, 59.6, 66.8]);

  // 6. RigForge Commons Town Park (x: -108..108, z: 69..226)
  // Grand Park Entrance Archway centered at x = 6.5, z = 72 (16-unit walk-under clearance)
  for (const px of [-9.5, 22.5]) {
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 16.2, 3.8),
      warmStoneMat,
    );
    pillar.position.set(px, floorY + 8.1, 72);
    group.add(pillar);
    colliders.push([px - 2.3, px + 2.3, 69.7, 74.3]);
  }
  const archBeam = new THREE.Mesh(
    new THREE.BoxGeometry(36.5, 3.2, 2.8),
    darkMetalMat,
  );
  archBeam.position.set(6.5, floorY + 17.6, 72);
  group.add(archBeam);

  const parkSignTex = registerTex(
    makeStoreSignTexture(
      'RIGFORGE COMMONS',
      'TOWN PARK · FOUNTAIN · GAZEBO · POND · COURT',
      '#34d399',
      maxAnisotropy,
    ),
  );
  const parkSign = new THREE.Mesh(
    new THREE.PlaneGeometry(28.0, 6.2),
    new THREE.MeshBasicMaterial({ map: parkSignTex }),
  );
  parkSign.position.set(6.5, floorY + 17.8, 70.52);
  parkSign.rotation.y = Math.PI;
  group.add(parkSign);

  // Stone Park Walkways & Central Fountain Plaza
  const plazaRing = new THREE.Mesh(
    new THREE.CircleGeometry(30.0, 36),
    parkWalkMat,
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.set(6.5, floorY + 0.036, 132);
  group.add(plazaRing);

  const mainWalk = new THREE.Mesh(
    new THREE.PlaneGeometry(21.0, 146),
    parkWalkMat,
  );
  mainWalk.rotation.x = -Math.PI / 2;
  mainWalk.position.set(6.5, floorY + 0.032, 142);
  group.add(mainWalk);

  const crossWalkPath = new THREE.Mesh(
    new THREE.PlaneGeometry(204, 17.0),
    parkWalkMat,
  );
  crossWalkPath.rotation.x = -Math.PI / 2;
  crossWalkPath.position.set(0, floorY + 0.03, 132);
  group.add(crossWalkPath);

  // North park loop promenade connecting picnic grove & basketball court
  const northLoopWalk = new THREE.Mesh(
    new THREE.PlaneGeometry(132, 11.0),
    parkWalkMat,
  );
  northLoopWalk.rotation.x = -Math.PI / 2;
  northLoopWalk.position.set(0, floorY + 0.028, 194);
  group.add(northLoopWalk);

  // Central Tiered Stone Water Fountain (x = 6.5, z = 132)
  const fountainBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(13.2, 14.2, 2.4, 28),
    warmStoneMat,
  );
  fountainBasin.position.set(6.5, floorY + 1.2, 132);
  group.add(fountainBasin);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.65,
  });
  const fountainWaterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(12.1, 28),
    waterMat,
  );
  fountainWaterMesh.rotation.x = -Math.PI / 2;
  fountainWaterMesh.position.set(6.5, floorY + 2.45, 132);
  group.add(fountainWaterMesh);

  const fountainPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.6, 7.6, 16),
    warmStoneMat,
  );
  fountainPedestal.position.set(6.5, floorY + 5.2, 132);
  group.add(fountainPedestal);

  const upperBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(6.4, 2.8, 1.9, 20),
    warmStoneMat,
  );
  upperBowl.position.set(6.5, floorY + 9.2, 132);
  group.add(upperBowl);

  const sprayPlume = new THREE.Mesh(
    new THREE.ConeGeometry(1.75, 5.8, 12),
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.72,
    }),
  );
  sprayPlume.position.set(6.5, floorY + 12.6, 132);
  group.add(sprayPlume);
  colliders.push([-8.0, 21.0, 117.5, 146.5]);

  // Wooden Park Gazebo / Pavilion (x = -62, z = 132, 13.5-unit posts, walkable inside)
  const gazeboBase = new THREE.Mesh(
    new THREE.CylinderGeometry(15.5, 16.5, 0.8, 8),
    warmStoneMat,
  );
  gazeboBase.position.set(-62, floorY + 0.4, 132);
  group.add(gazeboBase);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gx = -62 + Math.cos(a) * 12.6;
    const gz = 132 + Math.sin(a) * 12.6;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.7, 13.5, 8),
      timberMat,
    );
    post.position.set(gx, floorY + 7.1, gz);
    group.add(post);
  }
  const gazeboRoof = new THREE.Mesh(
    new THREE.ConeGeometry(17.5, 8.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.75 }),
  );
  gazeboRoof.position.set(-62, floorY + 18.2, 132);
  group.add(gazeboRoof);

  const gazeboLantern = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 12, 10),
    lampGlowMat,
  );
  gazeboLantern.position.set(-62, floorY + 13.0, 132);
  group.add(gazeboLantern);

  // Large Reflecting Pond & Wide Timber Footbridge (x = 66, z = 152)
  const pondWaterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(24.0, 32),
    waterMat,
  );
  pondWaterMesh.rotation.x = -Math.PI / 2;
  pondWaterMesh.scale.set(1.25, 1, 0.92);
  pondWaterMesh.position.set(66, floorY + 0.045, 152);
  group.add(pondWaterMesh);

  const pondRim = new THREE.Mesh(
    new THREE.TorusGeometry(24.2, 1.35, 8, 36),
    stoneMat,
  );
  pondRim.rotation.x = Math.PI / 2;
  pondRim.scale.set(1.25, 0.92, 1);
  pondRim.position.set(66, floorY + 0.35, 152);
  group.add(pondRim);

  // Wide walkable wooden footbridge spanning N-S across the pond center
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.65, 48),
    timberMat,
  );
  bridgeDeck.position.set(66, floorY + 0.95, 152);
  group.add(bridgeDeck);
  for (const bx of [61.6, 70.4]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 3.6, 48),
      timberMat,
    );
    rail.position.set(bx, floorY + 2.8, 152);
    group.add(rail);
  }
  // Collide on left and right sides of the pond, keeping bridge lane (x = 62..70) open
  colliders.push([36.0, 61.2, 129.0, 175.0]);
  colliders.push([70.8, 96.0, 129.0, 175.0]);

  // North Picnic Grove Pergola & Tables (x = -56, z = 194)
  const picnicPad = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.35, 24),
    warmStoneMat,
  );
  picnicPad.position.set(-56, floorY + 0.17, 194);
  group.add(picnicPad);
  for (const [px, pz] of [
    [-64, 188],
    [-48, 188],
    [-64, 200],
    [-48, 200],
  ]) {
    const pTable = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.35, 4.2),
      timberMat,
    );
    pTable.position.set(px, floorY + 3.25, pz);
    group.add(pTable);
    for (const lx of [px - 2.6, px + 2.6]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 3.1, 3.4),
        darkMetalMat,
      );
      leg.position.set(lx, floorY + 1.55, pz);
      group.add(leg);
    }
    colliders.push([px - 4.1, px + 4.1, pz - 2.6, pz + 2.6]);
  }

  // Streetball Court & Hoops (x = 58, z = 196)
  const courtTex = registerTex(makeCourtTexture(maxAnisotropy));
  const courtSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 26),
    new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.8 }),
  );
  courtSurface.rotation.x = -Math.PI / 2;
  courtSurface.position.set(58, floorY + 0.038, 196);
  group.add(courtSurface);

  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.35,
    metalness: 0.6,
  });
  for (const [hx, dir] of [
    [36.5, 1],
    [79.5, -1],
  ]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.45, 14.5, 10),
      darkMetalMat,
    );
    pole.position.set(hx, floorY + 7.25, 196);
    group.add(pole);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 4.4, 6.8),
      boardMat,
    );
    board.position.set(hx + dir * 1.4, floorY + 13.8, 196);
    group.add(board);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.12, 8, 18),
      rimMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hx + dir * 2.5, floorY + 12.6, 196);
    group.add(rim);
    colliders.push([hx - 1.2, hx + 1.2, 194.8, 197.2]);
  }

  // 7. Instanced Human-Scale Streetlamps & Park Lanterns (20 units tall)
  const lampPositions: [number, number][] = [
    [-30, 29.2],
    [-4, 29.2],
    [18, 29.2],
    [46, 29.2],
    [78, 29.2],
    [-64, 29.2],
    [-64, 58.8],
    [-26, 58.8],
    [24, 58.8],
    [60, 58.8],
    [94, 58.8],
    [-5.5, 92],
    [18.5, 92],
    [-5.5, 114],
    [18.5, 114],
    [-5.5, 154],
    [18.5, 154],
    [-5.5, 180],
    [18.5, 180],
    [-34, 123],
    [-34, 141],
    [34, 123],
    [34, 141],
    [-86, 123],
    [86, 123],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.32, 0.48, 19.6, 8);
  const headGeo = new THREE.SphereGeometry(0.95, 10, 8);
  const lampPoles = new THREE.InstancedMesh(
    poleGeo,
    darkMetalMat,
    lampPositions.length,
  );
  const lampHeads = new THREE.InstancedMesh(
    headGeo,
    lampGlowMat,
    lampPositions.length,
  );
  const dummy = new THREE.Object3D();

  lampPositions.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, floorY + 9.8, lz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, floorY + 20.1, lz);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(idx, dummy.matrix);
  });
  lampPoles.computeBoundingSphere();
  lampHeads.computeBoundingSphere();
  group.add(lampPoles);
  group.add(lampHeads);

  // 8. Instanced Park, Boulevard & Horizon Forest Trees (20-34 units tall)
  const treeCoords: [number, number, number][] = [
    // Street trees along West & East plazas
    [-82, 26, 1.05],
    [82, 26, 1.0],
    [-98, 26, 1.15],
    [98, 26, 1.1],
    // Park perimeter & inner groves
    [-94, 106, 1.25],
    [-74, 104, 1.15],
    [-46, 108, 1.1],
    [-22, 104, 1.2],
    [34, 104, 1.15],
    [56, 108, 1.25],
    [86, 106, 1.2],
    [-96, 152, 1.3],
    [-82, 170, 1.2],
    [-34, 166, 1.15],
    [-16, 174, 1.25],
    [28, 170, 1.15],
    [94, 176, 1.3],
    [-94, 214, 1.35],
    [-70, 218, 1.2],
    [-36, 216, 1.3],
    [-10, 218, 1.25],
    [22, 218, 1.3],
    [48, 218, 1.2],
    [82, 216, 1.35],
    [98, 212, 1.25],
    // Outer woodland backdrop ring (horizon depth beyond playable bounds)
    [-152, 48, 1.4],
    [-156, 96, 1.45],
    [-150, 148, 1.5],
    [-158, 200, 1.45],
    [152, 48, 1.4],
    [156, 98, 1.5],
    [150, 152, 1.4],
    [158, 202, 1.45],
    [-110, 248, 1.55],
    [-64, 252, 1.5],
    [-18, 250, 1.6],
    [28, 254, 1.5],
    [76, 248, 1.55],
    [118, 250, 1.45],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x52341e,
    roughness: 0.9,
  });
  const leafMat1 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
  });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.95, 1.45, 12.5, 8);
  const canopyLowGeo = new THREE.DodecahedronGeometry(7.2, 1);
  const canopyHighGeo = new THREE.DodecahedronGeometry(5.5, 1);

  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    trunkMat,
    treeCoords.length,
  );
  const canopiesLow = new THREE.InstancedMesh(
    canopyLowGeo,
    leafMat1,
    treeCoords.length,
  );
  const canopiesHigh = new THREE.InstancedMesh(
    canopyHighGeo,
    leafMat2,
    treeCoords.length,
  );
  const paletteLow = [0x1f5f31, 0x266e3a, 0x1b542b, 0x2c783f];
  const paletteHigh = [0x2e8242, 0x36944b, 0x29753c, 0x3ea352];
  const tmpColor = new THREE.Color();

  treeCoords.forEach(([tx, tz, sc], idx) => {
    const jitter = 0.88 + ((idx * 37) % 25) * 0.01;
    const s = sc * jitter;
    dummy.position.set(tx, floorY + 6.25 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, floorY + 14.2 * s, tz);
    dummy.updateMatrix();
    canopiesLow.setMatrixAt(idx, dummy.matrix);
    canopiesLow.setColorAt(idx, tmpColor.setHex(paletteLow[idx % paletteLow.length]));

    dummy.position.set(tx + 1.1 * s, floorY + 19.6 * s, tz - 0.8 * s);
    dummy.updateMatrix();
    canopiesHigh.setMatrixAt(idx, dummy.matrix);
    canopiesHigh.setColorAt(idx, tmpColor.setHex(paletteHigh[idx % paletteHigh.length]));
  });
  if (canopiesLow.instanceColor) canopiesLow.instanceColor.needsUpdate = true;
  if (canopiesHigh.instanceColor) canopiesHigh.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopiesLow.computeBoundingSphere();
  canopiesHigh.computeBoundingSphere();
  group.add(trunks);
  group.add(canopiesLow);
  group.add(canopiesHigh);

  // 9. Human-Scale Park Benches (seat y = floorY + 2.0, width 7.2) & Flowerbeds
  const benchPositions: [number, number, number][] = [
    [18.5, 21.5, 0],
    [-9.5, 21.5, 0],
    [-6.2, 98, Math.PI / 2],
    [19.2, 98, -Math.PI / 2],
    [-6.2, 118, Math.PI / 2],
    [19.2, 118, -Math.PI / 2],
    [-16.0, 132, Math.PI / 4],
    [29.0, 132, -Math.PI / 4],
    [-6.2, 152, Math.PI / 2],
    [19.2, 152, -Math.PI / 2],
    [-6.2, 178, Math.PI / 2],
    [19.2, 178, -Math.PI / 2],
  ];
  const benchSeatGeo = new THREE.BoxGeometry(7.2, 0.42, 2.3);
  const benchBackGeo = new THREE.BoxGeometry(7.2, 2.05, 0.4);
  const benchSeats = new THREE.InstancedMesh(
    benchSeatGeo,
    timberMat,
    benchPositions.length,
  );
  const benchBacks = new THREE.InstancedMesh(
    benchBackGeo,
    timberMat,
    benchPositions.length,
  );

  benchPositions.forEach(([bx, bz, ry], idx) => {
    dummy.position.set(bx, floorY + 2.0, bz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchSeats.setMatrixAt(idx, dummy.matrix);

    const sin = Math.sin(ry);
    const cos = Math.cos(ry);
    dummy.position.set(bx - sin * 0.98, floorY + 3.15, bz - cos * 0.98);
    dummy.updateMatrix();
    benchBacks.setMatrixAt(idx, dummy.matrix);
  });
  benchSeats.computeBoundingSphere();
  benchBacks.computeBoundingSphere();
  group.add(benchSeats);
  group.add(benchBacks);

  // Flowerbed planters near Park Gateway & Fountain Plaza
  const flowerColors = [0xf43f5e, 0xfbbf24, 0xa855f7, 0xfb7185];
  for (const [fx, fz, colIdx] of [
    [-11, 82, 0],
    [24, 82, 1],
    [-11, 108, 2],
    [24, 108, 3],
    [-21, 132, 0],
    [34, 132, 1],
  ]) {
    const bed = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 1.35, 14),
      warmStoneMat,
    );
    bed.position.set(fx, floorY + 0.67, fz);
    group.add(bed);

    const blooms = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.7, 0),
      new THREE.MeshStandardMaterial({
        color: flowerColors[colIdx],
        roughness: 0.72,
      }),
    );
    blooms.scale.set(1.1, 0.5, 1.1);
    blooms.position.set(fx, floorY + 1.55, fz);
    group.add(blooms);
  }

  return {
    group,
    colliders,
    fountainWaterMesh,
    pondWaterMesh,
    textures,
  };
}
