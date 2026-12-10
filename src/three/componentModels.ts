import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AnyHardwarePart,
  CoolerPart,
  CpuPart,
  GpuPart,
  HeadsetPart,
  KeyboardPart,
  MonitorPart,
  MotherboardPart,
  MousePart,
  PsuPart,
  RamPart,
  RouterPart,
  SsdPart,
} from '../types/hardware';
import {
  createAioScreenTexture,
  createCpuLidTexture,
  createMonitorScreenTexture,
  createMotherboardPcbTexture,
  createPsuLabelTexture,
} from './textures';

export interface AnimatedFanRef {
  hub: THREE.Object3D;
  rgbRingMat?: THREE.MeshStandardMaterial;
}

export interface BuiltPartResult {
  group: THREE.Group;
  fans: AnimatedFanRef[];
  rgbMaterials: THREE.MeshStandardMaterial[];
  aioScreenCtx?: CanvasRenderingContext2D;
  aioScreenTex?: THREE.CanvasTexture;
  monitorScreenCtx?: CanvasRenderingContext2D;
  monitorScreenTex?: THREE.CanvasTexture;
  monitorPanelLabel?: string;
}

interface FanGeoBundle {
  housingGeo: THREE.BufferGeometry;
  ringGeo: THREE.BufferGeometry;
  rotorGeo: THREE.BufferGeometry;
}

// Cache merged fan geometries by dimensions so identical fans share GPU buffers
const fanGeoCache = new Map<string, FanGeoBundle>();

export function clearFanGeoCache() {
  fanGeoCache.forEach((bundle) => {
    bundle.housingGeo.dispose();
    bundle.ringGeo.dispose();
    bundle.rotorGeo.dispose();
  });
  fanGeoCache.clear();
}

const sharedMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getSharedStandardMat(
  key: string,
  params: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  const cached = sharedMatCache.get(key);
  if (cached) return cached;
  const mat = new THREE.MeshStandardMaterial(params);
  mat.userData.sharedMat = true;
  sharedMatCache.set(key, mat);
  return mat;
}

export function clearSharedMaterialCache() {
  sharedMatCache.forEach((mat) => mat.dispose());
  sharedMatCache.clear();
}

function getFanGeoBundle(
  radius: number,
  depth: number,
  bladeCount: number,
): FanGeoBundle {
  const key = `${radius.toFixed(3)}_${depth.toFixed(3)}_${bladeCount}`;
  const cached = fanGeoCache.get(key);
  if (cached) return cached;

  const outerShape = new THREE.Shape();
  outerShape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, radius * 0.86, 0, Math.PI * 2, true);
  outerShape.holes.push(holePath);

  const housingGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 20,
  });
  housingGeo.center();

  const ringGeo = new THREE.TorusGeometry(radius * 0.86, 0.018, 8, 24);

  // Merge central hub + all angled impeller blades into 1 single draw-call geometry
  const partsToMerge: THREE.BufferGeometry[] = [];
  const hubGeo = new THREE.CylinderGeometry(
    radius * 0.28,
    radius * 0.28,
    depth * 0.72,
    16,
  );
  hubGeo.rotateX(Math.PI / 2);
  partsToMerge.push(hubGeo.toNonIndexed());

  const mat = new THREE.Matrix4();
  const qRotZ = new THREE.Quaternion();
  const qRotX = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    0.48,
  );
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);
  const zAxis = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2;
    const bGeo = new THREE.BoxGeometry(
      radius * 0.56,
      radius * 0.16,
      depth * 0.14,
    ).toNonIndexed();

    qRotZ.setFromAxisAngle(zAxis, angle);
    pos.set(Math.cos(angle) * radius * 0.52, Math.sin(angle) * radius * 0.52, 0);
    qRotZ.multiply(qRotX);
    mat.compose(pos, qRotZ, scale);
    bGeo.applyMatrix4(mat);
    partsToMerge.push(bGeo);
  }

  const rotorGeo = mergeGeometries(partsToMerge, false);
  partsToMerge.forEach((g) => g.dispose());

  const bundle = { housingGeo, ringGeo, rotorGeo };
  fanGeoCache.set(key, bundle);
  return bundle;
}

export function createSpinningFanGroup(
  radius: number,
  depth: number,
  bladeCount: number,
  frameMat: THREE.Material,
  bladeMat: THREE.Material,
  rgbRingMat?: THREE.MeshStandardMaterial,
): { fanGroup: THREE.Group; hub: THREE.Mesh } {
  const fanGroup = new THREE.Group();
  const { housingGeo, ringGeo, rotorGeo } = getFanGeoBundle(
    radius,
    depth,
    bladeCount,
  );

  const housingMesh = new THREE.Mesh(housingGeo, frameMat);
  housingMesh.userData.sharedGeo = true;
  housingMesh.castShadow = false;
  housingMesh.receiveShadow = true;
  fanGroup.add(housingMesh);

  if (rgbRingMat) {
    const ringMesh = new THREE.Mesh(ringGeo, rgbRingMat);
    ringMesh.userData.sharedGeo = true;
    ringMesh.position.z = depth * 0.42;
    fanGroup.add(ringMesh);
  }

  // Single merged rotor mesh (1 draw call instead of 10!)
  const hub = new THREE.Mesh(rotorGeo, bladeMat);
  hub.userData.sharedGeo = true;
  fanGroup.add(hub);

  return { fanGroup, hub };
}

export function buildHardwareModel(
  part: AnyHardwarePart,
  maxAnisotropy: number,
  initialRgbHex: string,
): BuiltPartResult {
  const group = new THREE.Group();
  const fans: AnimatedFanRef[] = [];
  const rgbMaterials: THREE.MeshStandardMaterial[] = [];

  const makeRgbMat = (hex = initialRgbHex) => {
    const m = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      emissive: new THREE.Color(hex),
      emissiveIntensity: 0.0,
      roughness: 0.25,
      metalness: 0.1,
    });
    rgbMaterials.push(m);
    return m;
  };

  if (part.slot === 'motherboard') {
    const mobo = part as MotherboardPart;
    const pcbTex = createMotherboardPcbTexture(
      mobo.bodyColor,
      mobo.accentColor,
      `${mobo.brand} ${mobo.name}`,
      maxAnisotropy,
    );
    const pcbMat = new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.55,
      metalness: 0.15,
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(mobo.accentColor),
      roughness: 0.28,
      metalness: 0.86,
    });
    const darkArmorMat = getSharedStandardMat('dark_armor', {
      color: 0x1a1e26,
      roughness: 0.42,
      metalness: 0.65,
    });
    const steelSlotMat = getSharedStandardMat('steel_slot', {
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.92,
    });
    const copperMat = getSharedStandardMat('copper', {
      color: 0xb87333,
      roughness: 0.25,
      metalness: 0.9,
    });

    // 1. Main ATX PCB
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.0, 0.055), pcbMat);
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    group.add(pcb);

    // 2. Rear I/O Armor Shroud + Accent RGB Strip
    const ioShroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 1.35, 0.28),
      darkArmorMat,
    );
    ioShroud.position.set(-0.98, 0.72, 0.16);
    ioShroud.castShadow = true;
    group.add(ioShroud);

    const ioAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.05, 0.03),
      makeRgbMat(),
    );
    ioAccent.position.set(-0.77, 0.72, 0.305);
    group.add(ioAccent);

    // 3. Top & Left Finned VRM Heatsinks
    const vrmTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.26, 0.22),
      alloyMat,
    );
    vrmTop.position.set(-0.18, 1.24, 0.13);
    vrmTop.castShadow = true;
    group.add(vrmTop);

    const vrmLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.9, 0.2),
      alloyMat,
    );
    vrmLeft.position.set(-0.66, 0.62, 0.12);
    vrmLeft.castShadow = true;
    group.add(vrmLeft);

    // 4. CPU Socket Retention Frame + Latch Lever
    const socketBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.6, 0.05),
      darkArmorMat,
    );
    socketBase.position.set(-0.16, 0.55, 0.05);
    group.add(socketBase);

    const socketClamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.52, 0.025),
      steelSlotMat,
    );
    socketClamp.position.set(-0.16, 0.55, 0.075);
    group.add(socketClamp);

    // 5. 4x DDR5 DIMM Slots
    for (let i = 0; i < 4; i++) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 1.05, 0.09),
        i % 2 === 1 ? alloyMat : darkArmorMat,
      );
      slot.position.set(0.44 + i * 0.1, 0.58, 0.07);
      group.add(slot);
    }

    // 6. Steel-Reinforced PCIe x16 Slots
    const pcie1 = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.09, 0.1),
      steelSlotMat,
    );
    pcie1.position.set(-0.24, -0.6, 0.075);
    group.add(pcie1);

    const pcie2 = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.08, 0.09),
      darkArmorMat,
    );
    pcie2.position.set(-0.24, -1.05, 0.07);
    group.add(pcie2);

    // 7. Chipset Heatsink + CMOS Coin Battery + 24-pin Header
    const chipset = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.64, 0.14),
      mobo.vrmTier === 3 ? alloyMat : darkArmorMat,
    );
    chipset.position.set(0.68, -0.82, 0.095);
    chipset.castShadow = true;
    group.add(chipset);

    const cmos = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16),
      steelSlotMat,
    );
    cmos.rotation.x = Math.PI / 2;
    cmos.position.set(0.18, -0.85, 0.045);
    group.add(cmos);

    const atx24 = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.44, 0.12),
      darkArmorMat,
    );
    atx24.position.set(1.06, 0.25, 0.085);
    group.add(atx24);

    // Subtle VRM Capacitors (InstancedMesh)
    const capGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.08, 10);
    capGeo.rotateX(Math.PI / 2);
    const capInst = new THREE.InstancedMesh(capGeo, copperMat, 14);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 7; i++) {
      dummy.position.set(-0.52 + i * 0.11, 1.05, 0.065);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(-0.5, 0.15 + i * 0.11, 0.065);
      dummy.updateMatrix();
      capInst.setMatrixAt(7 + i, dummy.matrix);
    }
    capInst.instanceMatrix.needsUpdate = true;
    capInst.computeBoundingSphere();
    group.add(capInst);

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'psu') {
    const psu = part as PsuPart;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(psu.bodyColor),
      roughness: 0.45,
      metalness: 0.6,
    });
    const labelTex = createPsuLabelTexture(
      psu.brand,
      psu.capacityW,
      psu.efficiency,
      psu.accentColor,
      maxAnisotropy,
    );
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.35,
      metalness: 0.2,
    });
    const trimMat = getSharedStandardMat('psu_trim', {
      color: 0x0f1217,
      roughness: 0.55,
      metalness: 0.4,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.78, 1.28), bodyMat);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.62), labelMat);
    plate.position.set(0, 0, 0.642);
    group.add(plate);

    const grille = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.04, 20),
      trimMat,
    );
    grille.position.set(0, 0.39, 0);
    group.add(grille);

    // Modular cable connector bank merged into 1 draw call
    const portGeos: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const g = new THREE.BoxGeometry(0.05, 0.14, 0.2);
        g.translate(0.71, -0.14 + r * 0.24, -0.3 + c * 0.26);
        portGeos.push(g);
      }
    }
    const mergedPorts = mergeGeometries(portGeos, false);
    portGeos.forEach((g) => g.dispose());
    group.add(new THREE.Mesh(mergedPorts, trimMat));

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'cpu') {
    const cpu = part as CpuPart;
    const substrateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cpu.bodyColor),
      roughness: 0.45,
      metalness: 0.2,
    });
    const ihsTex = createCpuLidTexture(cpu.brand, cpu.name, maxAnisotropy);
    const ihsMat = new THREE.MeshStandardMaterial({
      map: ihsTex,
      roughness: 0.2,
      metalness: 0.88,
    });
    const goldMat = getSharedStandardMat('gold_pads', {
      color: 0xd4af37,
      roughness: 0.25,
      metalness: 0.95,
    });

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.024),
      substrateMat,
    );
    group.add(pcb);

    const ihs = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.036),
      ihsMat,
    );
    ihs.position.z = 0.028;
    ihs.castShadow = true;
    group.add(ihs);

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.37, 0.01),
      goldMat,
    );
    pad.position.z = 0.015;
    group.add(pad);

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'ram') {
    const ram = part as RamPart;
    const spreaderMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ram.bodyColor),
      roughness: 0.28,
      metalness: 0.82,
    });
    const pcbMat = getSharedStandardMat('dark_pcb', {
      color: 0x0f1217,
      roughness: 0.58,
      metalness: 0.12,
    });
    const lightMat = ram.hasRgb
      ? makeRgbMat()
      : new THREE.MeshStandardMaterial({
          color: new THREE.Color(ram.accentColor),
          roughness: 0.35,
          metalness: 0.7,
        });

    const pcbGeo = new THREE.BoxGeometry(0.025, 0.96, 0.16);
    const bodyGeo = new THREE.BoxGeometry(0.052, 1.0, 0.22);
    const barGeo = new THREE.BoxGeometry(0.044, 0.98, 0.055);

    const xOffsets = [-0.1, 0.1];
    xOffsets.forEach((xo) => {
      const stick = new THREE.Group();
      stick.position.set(xo, 0, 0);

      const pcb = new THREE.Mesh(pcbGeo, pcbMat);
      stick.add(pcb);

      const body = new THREE.Mesh(bodyGeo, spreaderMat);
      body.position.z = 0.04;
      body.castShadow = true;
      stick.add(body);

      const topBar = new THREE.Mesh(barGeo, lightMat);
      topBar.position.z = 0.165;
      stick.add(topBar);

      group.add(stick);
    });

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'ssd') {
    const ssd = part as SsdPart;
    const pcbMat = getSharedStandardMat('dark_pcb', {
      color: 0x0f1217,
      roughness: 0.58,
      metalness: 0.12,
    });
    const sinkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ssd.bodyColor),
      roughness: 0.26,
      metalness: 0.84,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ssd.accentColor),
      roughness: 0.3,
      metalness: 0.85,
    });

    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.21, 0.02), pcbMat);
    group.add(pcb);

    const sink = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.2, 0.055),
      sinkMat,
    );
    sink.position.z = 0.032;
    sink.castShadow = true;
    group.add(sink);

    // Finned ridges merged into 1 draw call
    const finGeos: THREE.BufferGeometry[] = [];
    for (let i = -2; i <= 2; i++) {
      const g = new THREE.BoxGeometry(0.64, 0.018, 0.025);
      g.translate(0, i * 0.042, 0.068);
      finGeos.push(g);
    }
    const mergedFins = mergeGeometries(finGeos, false);
    finGeos.forEach((g) => g.dispose());
    group.add(new THREE.Mesh(mergedFins, accentMat));

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'cooler') {
    const cooler = part as CoolerPart;
    const metalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cooler.bodyColor),
      roughness: 0.28,
      metalness: 0.84,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: cooler.coolerType === 'air-dual' ? 0x262a32 : 0xb8c2ce,
      roughness: 0.32,
      metalness: 0.86,
    });
    const copperMat = getSharedStandardMat('copper', {
      color: 0xb87333,
      roughness: 0.25,
      metalness: 0.9,
    });
    const fanFrameMat = getSharedStandardMat('fan_frame', {
      color: 0x161a21,
      roughness: 0.48,
      metalness: 0.24,
    });
    const fanBladeMat = getSharedStandardMat(
      cooler.coolerType === 'air-dual' ? 'fan_blade_noctua' : 'fan_blade',
      {
        color: cooler.coolerType === 'air-dual' ? 0x7c4a2d : 0x3b4252,
        roughness: 0.34,
        metalness: 0.3,
      },
    );

    if (cooler.coolerType === 'aio-240') {
      const pumpBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.3, 0.28, 24),
        metalMat,
      );
      pumpBody.rotation.x = Math.PI / 2;
      pumpBody.position.z = 0.15;
      pumpBody.castShadow = true;
      group.add(pumpBody);

      const pumpRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.018, 10, 28),
        makeRgbMat(),
      );
      pumpRing.position.z = 0.295;
      group.add(pumpRing);

      const aioTex = createAioScreenTexture(36, false, initialRgbHex);
      const aioCtx = (aioTex.image as HTMLCanvasElement).getContext('2d')!;
      const screenMat = new THREE.MeshBasicMaterial({ map: aioTex });
      const screen = new THREE.Mesh(
        new THREE.CircleGeometry(0.21, 24),
        screenMat,
      );
      screen.position.z = 0.298;
      group.add(screen);

      const radGroup = new THREE.Group();
      radGroup.position.set(0.55, 0.9, 0.28);

      const radCore = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.22, 0.94),
        metalMat,
      );
      radCore.castShadow = true;
      radGroup.add(radCore);

      for (const fx of [-0.52, 0.52]) {
        const ringMat = makeRgbMat();
        const { fanGroup, hub } = createSpinningFanGroup(
          0.44,
          0.16,
          9,
          fanFrameMat,
          fanBladeMat,
          ringMat,
        );
        fanGroup.rotation.x = Math.PI / 2;
        fanGroup.position.set(fx, -0.19, 0);
        radGroup.add(fanGroup);
        fans.push({ hub, rgbRingMat: ringMat });
      }
      group.add(radGroup);

      const tubeMat = getSharedStandardMat('aio_tube', {
        color: 0x161920,
        roughness: 0.72,
        metalness: 0.1,
      });
      for (const tz of [-0.07, 0.07]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.24, 0.04 + tz * 0.5, 0.18),
          new THREE.Vector3(0.62, 0.12, 0.42 + tz),
          new THREE.Vector3(1.18, 0.42, 0.42 + tz),
          new THREE.Vector3(1.42, 0.82, 0.28 + tz),
        ]);
        const tubeGeo = new THREE.TubeGeometry(curve, 14, 0.036, 7, false);
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        group.add(tube);
      }

      return {
        group,
        fans,
        rgbMaterials,
        aioScreenCtx: aioCtx,
        aioScreenTex: aioTex,
      };
    }

    const isDual = cooler.coolerType === 'air-dual';
    const coldplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.38, 0.08),
      copperMat,
    );
    coldplate.position.z = 0.04;
    group.add(coldplate);

    // Bent Copper Heatpipes merged into 1 draw call
    const pipeOffsets = isDual ? [-0.14, -0.05, 0.05, 0.14] : [-0.1, 0, 0.1];
    const pipeGeos = pipeOffsets.map((po) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(po, -0.25, 0.06),
        new THREE.Vector3(po * 1.4, -0.1, 0.25),
        new THREE.Vector3(po * 1.4, 0.1, 0.58),
        new THREE.Vector3(po, 0.28, 0.75),
      ]);
      return new THREE.TubeGeometry(curve, 14, 0.022, 7, false);
    });
    const mergedPipes = mergeGeometries(pipeGeos, false);
    pipeGeos.forEach((g) => g.dispose());
    group.add(new THREE.Mesh(mergedPipes, copperMat));

    const finCount = isDual ? 26 : 16;
    const finGeo = new THREE.BoxGeometry(0.76, isDual ? 0.82 : 0.72, 0.012);
    const finInst = new THREE.InstancedMesh(finGeo, finMat, finCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < finCount; i++) {
      const zPos = 0.22 + (i / finCount) * (isDual ? 0.62 : 0.42);
      dummy.position.set(0, 0, zPos);
      dummy.updateMatrix();
      finInst.setMatrixAt(i, dummy.matrix);
    }
    finInst.instanceMatrix.needsUpdate = true;
    finInst.computeBoundingSphere();
    finInst.castShadow = true;
    group.add(finInst);

    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.04, isDual ? 0.66 : 0.46),
      metalMat,
    );
    topCap.position.set(0, isDual ? 0.42 : 0.37, isDual ? 0.53 : 0.43);
    group.add(topCap);

    const { fanGroup, hub } = createSpinningFanGroup(
      0.35,
      0.14,
      9,
      fanFrameMat,
      fanBladeMat,
    );
    fanGroup.rotation.y = Math.PI / 2;
    fanGroup.position.set(0.47, 0, isDual ? 0.53 : 0.43);
    group.add(fanGroup);
    fans.push({ hub });

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'gpu') {
    const gpu = part as GpuPart;
    const length =
      gpu.lengthTier === 'compact'
        ? 1.75
        : gpu.lengthTier === 'standard'
        ? 2.25
        : 2.65;
    const thickness = gpu.lengthTier === 'flagship' ? 0.44 : 0.32;
    const depth = gpu.lengthTier === 'flagship' ? 0.96 : 0.8;
    const isWhiteIce = gpu.id === 'gpu-5090-aorus-ice';

    const shroudMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(gpu.bodyColor),
      roughness: isWhiteIce ? 0.25 : 0.34,
      metalness: isWhiteIce ? 0.45 : 0.72,
    });
    const backplateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(gpu.accentColor),
      roughness: isWhiteIce ? 0.22 : 0.26,
      metalness: isWhiteIce ? 0.72 : 0.88,
    });
    const pcbMat = getSharedStandardMat('dark_pcb', {
      color: 0x0f1217,
      roughness: 0.58,
      metalness: 0.12,
    });
    const copperMat = getSharedStandardMat('copper', {
      color: 0xb87333,
      roughness: 0.25,
      metalness: 0.9,
    });
    const fanFrameMat = getSharedStandardMat(
      isWhiteIce ? 'fan_frame_ice' : 'fan_frame',
      {
        color: isWhiteIce ? 0xd8dee9 : 0x161a21,
        roughness: 0.42,
        metalness: 0.24,
      },
    );
    const fanBladeMat = getSharedStandardMat(
      isWhiteIce ? 'fan_blade_gpu_ice' : 'fan_blade_gpu',
      {
        color: isWhiteIce ? 0xf1f5f9 : 0x262d38,
        roughness: 0.26,
        metalness: isWhiteIce ? 0.18 : 0.35,
      },
    );

    const centerX = -1.1 + length / 2;

    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, thickness + 0.08, 0.9),
      backplateMat,
    );
    bracket.position.set(-1.12, -0.02, depth * 0.48);
    group.add(bracket);

    const backplate = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.035, depth),
      backplateMat,
    );
    backplate.position.set(centerX, thickness * 0.45, depth * 0.5);
    backplate.castShadow = true;
    backplate.receiveShadow = true;
    group.add(backplate);

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(length * 0.84, 0.028, depth * 0.86),
      pcbMat,
    );
    pcb.position.set(centerX - length * 0.05, thickness * 0.38, depth * 0.48);
    group.add(pcb);

    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(length, thickness * 0.72, depth * 0.96),
      shroudMat,
    );
    shroud.position.set(centerX, 0, depth * 0.5);
    shroud.castShadow = true;
    group.add(shroud);

    // Merge GPU copper heatpipes into 1 draw call
    const gpuPipeGeos: THREE.BufferGeometry[] = [];
    for (let p = 0; p < 2; p++) {
      const g = new THREE.CylinderGeometry(0.02, 0.02, length * 0.82, 10);
      g.rotateZ(Math.PI / 2);
      g.translate(centerX, 0.06 - p * 0.07, depth * 0.97);
      gpuPipeGeos.push(g);
    }
    const mergedGpuPipes = mergeGeometries(gpuPipeGeos, false);
    gpuPipeGeos.forEach((g) => g.dispose());
    group.add(new THREE.Mesh(mergedGpuPipes, copperMat));

    const rgbBar = new THREE.Mesh(
      new THREE.BoxGeometry(length * 0.54, 0.052, 0.032),
      makeRgbMat(),
    );
    rgbBar.position.set(centerX, thickness * 0.24, depth * 0.985);
    group.add(rgbBar);

    const fanRadius = gpu.lengthTier === 'flagship' ? 0.33 : 0.28;
    for (let f = 0; f < gpu.fanCount; f++) {
      const frac = (f + 0.5) / gpu.fanCount;
      const fx = -1.1 + frac * length;
      const haloMat = isWhiteIce || gpu.quadFan ? makeRgbMat() : undefined;
      const { fanGroup, hub } = createSpinningFanGroup(
        fanRadius,
        0.06,
        9,
        fanFrameMat,
        fanBladeMat,
        haloMat,
      );
      fanGroup.rotation.x = Math.PI / 2;
      fanGroup.position.set(fx, -thickness * 0.36, depth * 0.5);
      group.add(fanGroup);
      fans.push({ hub, rgbRingMat: haloMat });
    }

    // Quad-fan top push-through fan on ROG Astral RTX 5090 OC
    if (gpu.quadFan) {
      const topRingMat = makeRgbMat();
      const { fanGroup, hub } = createSpinningFanGroup(
        0.29,
        0.05,
        9,
        fanFrameMat,
        fanBladeMat,
        topRingMat,
      );
      fanGroup.rotation.x = -Math.PI / 2;
      fanGroup.position.set(centerX + length * 0.24, thickness * 0.48, depth * 0.5);
      group.add(fanGroup);
      fans.push({ hub, rgbRingMat: topRingMat });
    }

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'monitor') {
    const mon = part as MonitorPart;
    const screenW = mon.ultrawide ? 3.15 : 2.38;
    const screenH = mon.ultrawide ? 1.34 : 1.38;
    const screenY = 1.62;

    const standMat = getSharedStandardMat('steel_slot', {
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.92,
    });
    const chassisMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(mon.bodyColor),
      roughness: 0.42,
      metalness: 0.45,
    });

    // Weighted desk base (sits flush at y = 0)
    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.05, 0.72),
      chassisMat,
    );
    basePlate.position.set(0, 0.025, -0.05);
    basePlate.castShadow = true;
    basePlate.receiveShadow = true;
    group.add(basePlate);

    // Brushed aluminum neck column
    const neck = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.58, 0.14),
      standMat,
    );
    neck.position.set(0, 0.82, -0.22);
    neck.castShadow = true;
    group.add(neck);

    // Rear VESA mount hub
    const vesaHub = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.46, 0.1),
      chassisMat,
    );
    vesaHub.position.set(0, screenY, -0.1);
    group.add(vesaHub);

    if (mon.hasRgb) {
      const rearRgb = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.022, 8, 28),
        makeRgbMat(),
      );
      rearRgb.position.set(0, screenY, -0.155);
      group.add(rearRgb);
    }

    // Monitor display housing + chin bezel
    const panelBack = new THREE.Mesh(
      new THREE.BoxGeometry(screenW + 0.08, screenH + 0.1, 0.065),
      chassisMat,
    );
    panelBack.position.set(0, screenY, 0);
    panelBack.castShadow = true;
    group.add(panelBack);

    const chinTrim = new THREE.Mesh(
      new THREE.BoxGeometry(screenW + 0.08, 0.055, 0.072),
      standMat,
    );
    chinTrim.position.set(0, screenY - screenH * 0.5 - 0.03, 0.005);
    group.add(chinTrim);

    const panelLabel = `${mon.sizeInches}" ${mon.panelType} · ${mon.refreshHz}Hz`;
    const monTex = createMonitorScreenTexture(
      false,
      36,
      144,
      0,
      initialRgbHex,
      panelLabel,
    );
    const monCtx = (monTex.image as HTMLCanvasElement).getContext('2d')!;
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(screenW, screenH),
      new THREE.MeshBasicMaterial({ map: monTex }),
    );
    screenMesh.position.set(0, screenY + 0.01, 0.035);
    group.add(screenMesh);

    return {
      group,
      fans,
      rgbMaterials,
      monitorScreenCtx: monCtx,
      monitorScreenTex: monTex,
      monitorPanelLabel: panelLabel,
    };
  }

  if (part.slot === 'keyboard') {
    const kb = part as KeyboardPart;
    const width =
      kb.layoutTier === '65' ? 1.24 : kb.layoutTier === 'tkl' ? 1.54 : 1.88;
    const depth = 0.54;
    const cols = kb.layoutTier === '65' ? 14 : kb.layoutTier === 'tkl' ? 17 : 21;
    const rows = 5;

    const deckMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(kb.bodyColor),
      roughness: 0.34,
      metalness: 0.72,
    });
    const keycapMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.08,
    });

    const tiltGroup = new THREE.Group();
    tiltGroup.position.set(0, 0.04, 0);
    tiltGroup.rotation.x = 0.07;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.06, depth),
      deckMat,
    );
    deck.castShadow = true;
    deck.receiveShadow = true;
    tiltGroup.add(deck);

    if (kb.hasRgb) {
      const glowBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.96, 0.018, depth * 0.96),
        makeRgbMat(),
      );
      glowBar.position.y = 0.025;
      tiltGroup.add(glowBar);
    }

    if (kb.layoutTier === 'full') {
      const wristRest = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.036, 0.24),
        getSharedStandardMat('dark_pcb', {
          color: 0x0f1217,
          roughness: 0.58,
          metalness: 0.12,
        }),
      );
      wristRest.position.set(0, -0.01, depth * 0.5 + 0.14);
      tiltGroup.add(wristRest);
    }

    // Instanced keycaps (1 draw call for up to 105 individual keys!)
    const totalKeys = cols * rows;
    const keyGeo = new THREE.BoxGeometry(0.068, 0.032, 0.072);
    const keyInst = new THREE.InstancedMesh(keyGeo, keycapMat, totalKeys);
    const dummy = new THREE.Object3D();
    const baseCapColor = new THREE.Color('#272d38');
    const accentCapColor = new THREE.Color(kb.accentColor);
    const modCapColor = new THREE.Color('#3b4252');

    let k = 0;
    const startX = -(width - 0.16) / 2;
    const stepX = (width - 0.16) / Math.max(1, cols - 1);
    const startZ = -(depth - 0.14) / 2;
    const stepZ = (depth - 0.14) / (rows - 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(startX + c * stepX, 0.044, startZ + r * stepZ);
        dummy.updateMatrix();
        keyInst.setMatrixAt(k, dummy.matrix);

        if (r === 0 && c === 0) {
          keyInst.setColorAt(k, accentCapColor);
        } else if (r === rows - 1 && c >= 4 && c <= 8) {
          keyInst.setColorAt(k, accentCapColor);
        } else if (c === 0 || c === cols - 1 || r === 0) {
          keyInst.setColorAt(k, modCapColor);
        } else {
          keyInst.setColorAt(k, baseCapColor);
        }
        k++;
      }
    }
    keyInst.instanceMatrix.needsUpdate = true;
    if (keyInst.instanceColor) keyInst.instanceColor.needsUpdate = true;
    keyInst.computeBoundingSphere();
    tiltGroup.add(keyInst);

    group.add(tiltGroup);
    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'mouse') {
    const mouse = part as MousePart;
    const shellMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(mouse.bodyColor),
      roughness: mouse.shapeTier === 'magnesium' ? 0.28 : 0.44,
      metalness: mouse.shapeTier === 'magnesium' ? 0.8 : 0.25,
    });
    const skateMat = getSharedStandardMat('dark_pcb', {
      color: 0x0f1217,
      roughness: 0.58,
      metalness: 0.12,
    });

    // Sleek desk pad mat under mouse
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.014, 0.92),
      skateMat,
    );
    pad.position.set(0, 0.007, 0);
    pad.receiveShadow = true;
    group.add(pad);

    // Sculpted mouse lower body + upper palm shell
    const baseHull = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.05, 0.44),
      skateMat,
    );
    baseHull.position.set(0, 0.04, 0);
    baseHull.castShadow = true;
    group.add(baseHull);

    const palmDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 12),
      shellMat,
    );
    palmDome.scale.set(0.88, 0.45, 1.48);
    palmDome.position.set(0, 0.068, 0.02);
    palmDome.castShadow = true;
    group.add(palmDome);

    // Scroll wheel
    const wheelMat = mouse.hasRgb
      ? makeRgbMat()
      : getSharedStandardMat('steel_slot', {
          color: 0xcbd5e1,
          roughness: 0.22,
          metalness: 0.92,
        });
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.022, 14),
      wheelMat,
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.088, -0.12);
    group.add(wheel);

    if (mouse.hasRgb) {
      const tailRgb = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.015, 0.02),
        makeRgbMat(),
      );
      tailRgb.position.set(0, 0.045, 0.215);
      group.add(tailRgb);
    }

    return { group, fans, rgbMaterials };
  }

  if (part.slot === 'router') {
    const router = part as RouterPart;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(router.bodyColor),
      roughness: 0.36,
      metalness: 0.55,
    });
    const trimMat = getSharedStandardMat('dark_heatsink', {
      color: 0x0f141d,
      roughness: 0.48,
      metalness: 0.4,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(router.accentColor),
      emissive: new THREE.Color(router.accentColor),
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    rgbMaterials.push(ledMat);

    // Base rubber feet + beveled router chassis
    const baseFoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.03, 0.52),
      trimMat,
    );
    baseFoot.position.set(0, 0.015, 0);
    group.add(baseFoot);

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.14, 0.58),
      bodyMat,
    );
    chassis.position.set(0, 0.1, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    // Angled top vent ridge
    const topRidge = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.035, 0.44),
      trimMat,
    );
    topRidge.position.set(0, 0.175, -0.02);
    topRidge.castShadow = true;
    group.add(topRidge);

    // Front status LED bar + 3 link activity pips
    const ledStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.02, 0.02),
      ledMat,
    );
    ledStrip.position.set(0, 0.1, 0.292);
    group.add(ledStrip);

    // Rear LAN/WAN RJ45 port bank accent
    const portBank = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.06, 0.03),
      trimMat,
    );
    portBank.position.set(0, 0.09, -0.295);
    group.add(portBank);

    // Antennas scaled by router tier (2 for Basic, 4 for Pro/Fiber)
    const antXs =
      router.tier === 'slow'
        ? [-0.34, 0.34]
        : [-0.39, -0.15, 0.15, 0.39];
    const antHeight = router.tier === 'fiber' ? 0.54 : router.tier === 'fast' ? 0.44 : 0.34;
    for (let i = 0; i < antXs.length; i++) {
      const x = antXs[i];
      const antenna = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, antHeight, 0.065),
        bodyMat,
      );
      antenna.position.set(x, 0.14 + antHeight * 0.46, -0.24);
      antenna.rotation.z = x < 0 ? 0.14 : -0.14;
      antenna.rotation.x = -0.12;
      antenna.castShadow = true;
      group.add(antenna);

      if (router.tier === 'fiber') {
        const antTip = new THREE.Mesh(
          new THREE.BoxGeometry(0.038, 0.06, 0.068),
          ledMat,
        );
        antTip.position.set(
          x + (x < 0 ? -0.03 : 0.03),
          0.14 + antHeight * 0.9,
          -0.27,
        );
        antTip.rotation.z = antenna.rotation.z;
        antTip.rotation.x = antenna.rotation.x;
        group.add(antTip);
      }
    }

    return { group, fans, rgbMaterials };
  }

  // Headset on aluminum desk stand
  const headset = part as HeadsetPart;
  const standMat = getSharedStandardMat('steel_slot', {
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.92,
  });
  const cupMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(headset.bodyColor),
    roughness: 0.34,
    metalness: 0.65,
  });
  const padMat = getSharedStandardMat('dark_pcb', {
    color: 0x0f1217,
    roughness: 0.72,
    metalness: 0.08,
  });

  // Desk stand base (y = 0)
  const standBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.04, 20),
    standMat,
  );
  standBase.position.set(0, 0.02, 0);
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  group.add(standBase);

  const standPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.036, 1.18, 12),
    standMat,
  );
  standPost.position.set(0, 0.61, -0.04);
  standPost.castShadow = true;
  group.add(standPost);

  const standRest = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 0.2),
    cupMat,
  );
  standRest.position.set(0, 1.2, 0);
  group.add(standRest);

  // Curved headband resting on cradle
  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.29, 0.032, 10, 24, Math.PI * 1.12),
    cupMat,
  );
  headband.position.set(0, 0.93, 0.03);
  headband.rotation.z = -Math.PI * 0.06;
  headband.castShadow = true;
  group.add(headband);

  // Left & Right Earcups + Cushions
  for (const side of [-1, 1]) {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.17, 0.09, 18),
      cupMat,
    );
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.28, 0.75, 0.03);
    cup.castShadow = true;
    group.add(cup);

    const cushion = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.042, 10, 18),
      padMat,
    );
    cushion.rotation.y = Math.PI / 2;
    cushion.position.set(side * 0.23, 0.75, 0.03);
    group.add(cushion);

    if (headset.hasRgb) {
      const rgbRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.115, 0.014, 8, 20),
        makeRgbMat(),
      );
      rgbRing.rotation.y = Math.PI / 2;
      rgbRing.position.set(side * 0.33, 0.75, 0.03);
      group.add(rgbRing);
    }
  }

  return { group, fans, rgbMaterials };
}
