import {
  CORE_SLOT_ORDER,
  DEFAULT_BIOS_SETTINGS,
  HARDWARE_CATALOG,
  PERIPHERAL_SLOT_ORDER,
  SLOT_ORDER,
} from '../data/catalog';
import {
  AnyHardwarePart,
  BiosSettings,
  BootStage,
  BuildMetrics,
  ClientContract,
  CompatibilityIssue,
  CoolerPart,
  CpuPart,
  GpuPart,
  InstalledBuild,
  MonitorPart,
  MotherboardPart,
  PostBeepType,
  PsuPart,
  RamPart,
  SsdPart,
  StorageDrive,
  SystemSoftwareState,
  VfsNode,
} from '../types/hardware';

export function createInitialVfs(): VfsNode {
  return {
    name: '/',
    type: 'dir',
    children: {
      home: {
        name: 'home',
        type: 'dir',
        children: {
          builder: {
            name: 'builder',
            type: 'dir',
            children: {
              Desktop: {
                name: 'Desktop',
                type: 'dir',
                children: {
                  'readme.txt': {
                    name: 'readme.txt',
                    type: 'file',
                    sizeBytes: 420,
                    content:
                      'RigForge Workstation Ready.\nUse System Info, ForgeMark, Hardware Monitor, RGB Control, Fan Control, and Disk Manager from the desktop or terminal.',
                  },
                },
              },
              Documents: {
                name: 'Documents',
                type: 'dir',
                children: {
                  'build-notes.txt': {
                    name: 'build-notes.txt',
                    type: 'file',
                    sizeBytes: 280,
                    content:
                      'Thermal paste applied. XMP/EXPO verified. Check fan curves before running sustained ForgeMark torture loops.',
                  },
                },
              },
              Downloads: {
                name: 'Downloads',
                type: 'dir',
                children: {
                  'rigforge-chipset-24.8.pkg': {
                    name: 'rigforge-chipset-24.8.pkg',
                    type: 'file',
                    sizeBytes: 64200,
                    content: 'Signed RigForge Chipset Driver Package v24.8',
                  },
                },
              },
            },
          },
        },
      },
      etc: {
        name: 'etc',
        type: 'dir',
        children: {
          hostname: {
            name: 'hostname',
            type: 'file',
            sizeBytes: 9,
            content: 'rigforge',
          },
          fstab: {
            name: 'fstab',
            type: 'file',
            sizeBytes: 185,
            content:
              'UUID=RF-9001  /          ext4  defaults,noatime  0 1\nUUID=RF-EFI   /boot/efi  vfat  umask=0077        0 2',
          },
        },
      },
      var: {
        name: 'var',
        type: 'dir',
        children: {
          log: {
            name: 'log',
            type: 'dir',
            children: {
              'boot.log': {
                name: 'boot.log',
                type: 'file',
                sizeBytes: 312,
                content:
                  '[OK] RigForge UEFI POST completed.\n[OK] Mounted NVMe root filesystem.\n[OK] Started thermal & fan telemetry daemon.',
              },
            },
          },
        },
      },
    },
  };
}

export function createInitialDrives(
  ssd?: SsdPart,
  includeInstalledPaneOs = true,
  includeInstalledTuxLab = false,
): StorageDrive[] {
  const totalGb = (ssd?.capacityTb ?? 2) * 1000;
  const partitions: StorageDrive['partitions'] = [];

  if (includeInstalledPaneOs && includeInstalledTuxLab) {
    const half = Math.floor((totalGb - 4) / 2);
    partitions.push(
      {
        id: 'p1',
        label: 'EFI System',
        sizeGb: 2,
        usedGb: 0.4,
        fs: 'FAT32',
        bootable: true,
      },
      {
        id: 'p2',
        label: 'Pane OS System',
        sizeGb: half,
        usedGb: 68,
        fs: 'NTFS',
        os: 'pane-os',
        bootable: true,
      },
      {
        id: 'p3',
        label: 'Tux Lab Root',
        sizeGb: totalGb - 2 - half,
        usedGb: 28,
        fs: 'ext4',
        os: 'tux-lab',
        bootable: true,
      },
    );
  } else if (includeInstalledPaneOs) {
    partitions.push(
      {
        id: 'p1',
        label: 'EFI System',
        sizeGb: 2,
        usedGb: 0.3,
        fs: 'FAT32',
        bootable: true,
      },
      {
        id: 'p2',
        label: 'Pane OS System',
        sizeGb: totalGb - 2,
        usedGb: 64,
        fs: 'NTFS',
        os: 'pane-os',
        bootable: true,
      },
    );
  } else if (includeInstalledTuxLab) {
    partitions.push(
      {
        id: 'p1',
        label: 'EFI System',
        sizeGb: 2,
        usedGb: 0.3,
        fs: 'FAT32',
        bootable: true,
      },
      {
        id: 'p2',
        label: 'Tux Lab Root',
        sizeGb: totalGb - 2,
        usedGb: 26,
        fs: 'ext4',
        os: 'tux-lab',
        bootable: true,
      },
    );
  }

  return [
    {
      id: 'nvme0',
      name: ssd ? `${ssd.brand} ${ssd.name}` : 'Uninstalled NVMe Bay',
      bus: 'NVMe PCIe',
      totalGb,
      healthPct: 99,
      tempC: ssd ? 39 : 30,
      partitions,
    },
    {
      id: 'usb0',
      name: 'RigForge Live USB Installer',
      bus: 'USB 3.2',
      totalGb: 32,
      healthPct: 100,
      tempC: 34,
      partitions: [
        {
          id: 'usb-p1',
          label: 'RIGFORGE_LIVE',
          sizeGb: 32,
          usedGb: 8.4,
          fs: 'FAT32',
          bootable: true,
        },
      ],
    },
  ];
}

export function createInitialSoftwareState(
  ssd?: SsdPart,
  withOs = true,
): SystemSoftwareState {
  return {
    drives: createInitialDrives(ssd, withOs, false),
    defaultBootOs: 'pane-os',
    drivers: {
      chipset: true,
      gpu: true,
      audio: true,
      network: true,
    },
    installedLinuxPackages: ['neofetch', 'lm-sensors', 'stress-ng', 'mesa-vulkan'],
    malware: [],
    paneWallpaper: 'obsidian',
    powerPlan: 'balanced',
    vfs: createInitialVfs(),
  };
}

export function getInstalledOses(drives: StorageDrive[]): ('pane-os' | 'tux-lab')[] {
  const found = new Set<'pane-os' | 'tux-lab'>();
  for (const drive of drives) {
    if (drive.id !== 'nvme0') continue;
    for (const part of drive.partitions) {
      if (part.os) found.add(part.os);
    }
  }
  return Array.from(found);
}

export function computeFanDutyAtTemp(
  tempC: number,
  points: [number, number, number, number],
): number {
  const temps = [40, 55, 70, 85];
  if (tempC <= temps[0]) return points[0];
  if (tempC >= temps[3]) return points[3];
  for (let i = 0; i < 3; i++) {
    if (tempC >= temps[i] && tempC <= temps[i + 1]) {
      const ratio = (tempC - temps[i]) / (temps[i + 1] - temps[i]);
      return Math.round(points[i] + ratio * (points[i + 1] - points[i]));
    }
  }
  return points[1];
}

export function canInstallPart(
  build: InstalledBuild,
  part: AnyHardwarePart,
): { ok: boolean; reason?: string; missingSlot?: AnyHardwarePart['slot'] } {
  const slotMeta = SLOT_ORDER.find((s) => s.id === part.slot);
  if (slotMeta?.requires) {
    for (const req of slotMeta.requires) {
      if (!build[req]) {
        const reqLabel = SLOT_ORDER.find((s) => s.id === req)?.label ?? req;
        return {
          ok: false,
          reason: `Install ${reqLabel} first`,
          missingSlot: req,
        };
      }
    }
  }

  if (part.slot === 'cpu') {
    const mobo = build.motherboard as MotherboardPart | undefined;
    if (mobo && part.socket !== mobo.socket) {
      return {
        ok: false,
        reason: `Socket mismatch (${part.socket} vs ${mobo.socket})`,
        missingSlot: 'motherboard',
      };
    }
  }

  if (part.slot === 'motherboard') {
    const cpu = build.cpu as CpuPart | undefined;
    if (cpu && cpu.socket !== part.socket) {
      return {
        ok: false,
        reason: `Conflicts with installed ${cpu.socket} CPU`,
        missingSlot: 'cpu',
      };
    }
  }

  return { ok: true };
}

export function evaluateBuild(
  build: InstalledBuild,
  bios: BiosSettings = DEFAULT_BIOS_SETTINGS,
  software?: SystemSoftwareState,
): BuildMetrics {
  const issues: CompatibilityIssue[] = [];
  const mobo = build.motherboard as MotherboardPart | undefined;
  const psu = build.psu as PsuPart | undefined;
  const cpu = build.cpu as CpuPart | undefined;
  const ram = build.ram as RamPart | undefined;
  const cooler = build.cooler as CoolerPart | undefined;
  const gpu = build.gpu as GpuPart | undefined;
  const monitor = build.monitor as MonitorPart | undefined;

  const coreParts = CORE_SLOT_ORDER.map((s) => build[s.id]).filter(
    Boolean,
  ) as AnyHardwarePart[];
  const peripheralParts = PERIPHERAL_SLOT_ORDER.map((s) => build[s.id]).filter(
    Boolean,
  ) as AnyHardwarePart[];

  const corePrice = coreParts.reduce((sum, p) => sum + p.price, 0);
  const peripheralPrice = peripheralParts.reduce((sum, p) => sum + p.price, 0);
  const totalPrice = corePrice + peripheralPrice;

  // BIOS OC calculations
  const ocSteps = bios.cpuMultiplierOffset; // -4 .. +8 (each step = 0.1 GHz)
  const voltMv = bios.cpuVoltageOffsetMv;
  const planBoostW = software?.powerPlan === 'high-performance' ? 12 : 0;
  const ocPowerMultiplier =
    ocSteps > 0 ? 1 + ocSteps * 0.06 + Math.max(0, voltMv) * 0.0009 : 1;

  const baseOverheadW = mobo ? 25 : 0;
  const rawPartWatts = coreParts.reduce((sum, p) => {
    if (p.slot === 'cpu') {
      return sum + Math.round(p.wattage * ocPowerMultiplier);
    }
    return sum + p.wattage;
  }, 0);
  const estimatedDrawW = rawPartWatts + baseOverheadW + planBoostW;
  const psuCapacityW = psu?.capacityW ?? 0;

  if (mobo && cpu && mobo.socket !== cpu.socket) {
    issues.push({
      id: 'socket-mismatch',
      severity: 'error',
      message: `CPU socket ${cpu.socket} does not match ${mobo.socket} motherboard.`,
    });
  }

  if (psu && estimatedDrawW > psu.capacityW) {
    issues.push({
      id: 'psu-underpowered',
      severity: 'error',
      message: `System draw (${estimatedDrawW}W) exceeds ${psu.capacityW}W PSU capacity.`,
    });
  } else if (psu && estimatedDrawW > psu.capacityW * 0.85) {
    issues.push({
      id: 'psu-tight',
      severity: 'warning',
      message: `PSU headroom is tight (${estimatedDrawW}W / ${psu.capacityW}W).`,
    });
  }

  // Overclock stability check
  // Safe OC needs enough VCore for high multiplier, VRM tier support, and not extreme voltage
  const requiredMvForOc = Math.max(0, ocSteps - 1) * 18;
  const maxSafeOc = mobo ? (mobo.vrmTier === 3 ? 6 : 4) : 4;
  let ocStability: 'stable' | 'marginal' | 'unstable' = 'stable';

  if (ocSteps > maxSafeOc || voltMv > 140 || (ocSteps >= 3 && voltMv < requiredMvForOc - 25)) {
    ocStability = 'unstable';
    issues.push({
      id: 'oc-unstable',
      severity: 'warning',
      message: `BIOS CPU overclock (+${(ocSteps * 0.1).toFixed(1)}GHz @ ${voltMv >= 0 ? '+' : ''}${voltMv}mV) is unstable under load.`,
    });
  } else if (ocSteps > 2 || voltMv > 90 || (ocSteps > 0 && voltMv < requiredMvForOc - 10)) {
    ocStability = 'marginal';
  }

  // Fan duty + cooling math
  const baselineLoadTemp = cpu && cooler
    ? cpu.baseTempC + 24 + Math.max(0, cpu.wattage * ocPowerMultiplier - cooler.coolingCapacityW * 0.55) * 0.42
    : 64;
  const fanDutyPct = computeFanDutyAtTemp(
    baselineLoadTemp,
    bios.fanCurvePoints,
  );
  const fanRpm = Math.round(520 + (fanDutyPct / 100) * 1780);
  // Higher fan duty reduces temperatures up to ~9°C, low fan curves let heat creep up
  const fanCoolingOffsetC = (55 - fanDutyPct) * 0.16;

  let cpuTempIdleC = 34;
  let cpuTempLoadC = 64;
  if (cpu && cooler) {
    const effectiveCpuW = cpu.wattage * ocPowerMultiplier;
    const heatDelta = Math.max(
      0,
      effectiveCpuW - cooler.coolingCapacityW * 0.55,
    );
    const coolingEfficiency = 180 / Math.max(120, cooler.coolingCapacityW);
    cpuTempIdleC = Math.max(
      27,
      Math.round(
        cpu.baseTempC + coolingEfficiency * 4 + (35 - bios.fanCurvePoints[0]) * 0.1,
      ),
    );
    cpuTempLoadC = Math.max(
      cpuTempIdleC + 10,
      Math.round(
        cpu.baseTempC +
          24 +
          heatDelta * 0.42 +
          coolingEfficiency * 12 +
          fanCoolingOffsetC +
          Math.max(0, voltMv) * 0.05,
      ),
    );
    if (effectiveCpuW > cooler.coolingCapacityW || cpuTempLoadC > 90) {
      issues.push({
        id: 'thermal-throttle',
        severity: 'warning',
        message: `${cpu.name} (${Math.round(effectiveCpuW)}W) exceeds ${cooler.name} cooling headroom (${cpuTempLoadC}°C).`,
      });
    }
  }

  const gpuTempIdleC = gpu ? gpu.baseTempC : 32;
  const gpuTempLoadC = gpu
    ? Math.round(
        gpu.baseTempC +
          (gpu.fanCount === 2 ? 36 : 30) +
          (gpu.wattage > 350 ? 6 : 0) +
          fanCoolingOffsetC * 0.45,
      )
    : 58;

  const noiseDba = cooler
    ? Math.max(
        19,
        Math.round(
          cooler.noiseDba +
            (gpu?.fanCount === 2 ? 4 : 2) +
            (fanDutyPct - 52) * 0.15,
        ),
      )
    : 24;

  // RAM speed profile math
  let effectiveRamSpeedMhz = 4800;
  if (ram) {
    if (bios.ramProfile === 'jedec-4800') {
      effectiveRamSpeedMhz = 4800;
    } else if (bios.ramProfile === 'xmp-expo') {
      effectiveRamSpeedMhz = mobo
        ? Math.min(ram.speedMhz, mobo.maxRamSpeed)
        : ram.speedMhz;
    } else {
      effectiveRamSpeedMhz = Math.min(
        Math.round(ram.speedMhz * 1.07),
        mobo ? mobo.maxRamSpeed + 200 : ram.speedMhz + 200,
      );
    }
  }

  const effectiveCpuClockGhz = cpu
    ? Number(Math.max(2.4, cpu.boostClockGhz + ocSteps * 0.1).toFixed(2))
    : 0;

  const throttleFactor =
    cpu && cooler && (cpu.wattage * ocPowerMultiplier > cooler.coolingCapacityW || cpuTempLoadC > 92)
      ? 0.84
      : 1.0;

  // Driver & malware penalties
  const missingGpuDriver = software ? !software.drivers.gpu : false;
  const missingChipsetDriver = software ? !software.drivers.chipset : false;
  const driverFactor =
    (missingGpuDriver ? 0.72 : 1.0) * (missingChipsetDriver ? 0.91 : 1.0);
  const malwarePenalty = software
    ? software.malware.reduce((acc, m) => acc * (1 - m.fpsPenaltyRatio), 1)
    : 1;

  const ramBonus = ram ? 1 + (effectiveRamSpeedMhz - 4800) / 14000 : 1;
  const ocScoreBonus = 1 + ocSteps * 0.032;
  const rawScore = coreParts.reduce((sum, p) => sum + p.performanceScore, 0);
  const benchmarkScore = Math.round(
    rawScore * ramBonus * ocScoreBonus * throttleFactor * driverFactor * malwarePenalty,
  );

  const cpuFpsFactor = cpu
    ? 0.9 + ((cpu.performanceScore * ocScoreBonus) / 2850) * 0.16
    : 0.85;
  const estimatedFps = gpu
    ? Math.round(
        gpu.fps1440p *
          cpuFpsFactor *
          throttleFactor *
          driverFactor *
          malwarePenalty,
      )
    : 0;

  const missingCore = CORE_SLOT_ORDER.filter((s) => !build[s.id]);
  const hasErrors = issues.some((i) => i.severity === 'error');
  const canBoot = missingCore.length === 0 && !hasErrors;

  return {
    installedCount: coreParts.length,
    peripheralCount: peripheralParts.length,
    corePrice,
    peripheralPrice,
    totalPrice,
    estimatedDrawW,
    psuCapacityW,
    cpuTempIdleC,
    cpuTempLoadC,
    gpuTempIdleC,
    gpuTempLoadC,
    noiseDba,
    fanDutyPct,
    fanRpm,
    effectiveCpuClockGhz,
    effectiveRamSpeedMhz,
    ocStability,
    estimatedFps,
    benchmarkScore,
    monitorRefreshHz: monitor?.refreshHz ?? 0,
    issues,
    canBoot,
  };
}

export interface PostDiagnosticResult {
  canPowerOn: boolean;
  postPassed: boolean;
  beepCode: PostBeepType;
  ledFault: 'NONE' | 'PSU' | 'CPU' | 'DRAM' | 'VGA' | 'BOOT';
  headline: string;
  logs: string[];
  hasMonitor: boolean;
  availableOses: ('pane-os' | 'tux-lab')[];
  firstBootDevice: 'nvme' | 'usb' | 'network';
}

export function evaluatePost(
  build: InstalledBuild,
  bios: BiosSettings,
  software: SystemSoftwareState,
): PostDiagnosticResult {
  const metrics = evaluateBuild(build, bios, software);
  const logs: string[] = [
    'RigForge UEFI BIOS v2.40 — Power-On Self Test',
  ];

  if (!build.psu || !build.motherboard) {
    return {
      canPowerOn: false,
      postPassed: false,
      beepCode: 'psu-trip',
      ledFault: 'PSU',
      headline: !build.psu
        ? 'No Power Supply installed — cannot energize motherboard rails.'
        : 'No Motherboard installed — ATX 24-pin standby rail open.',
      logs: [...logs, '[FAIL] 12V/5V standby check failed.'],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  if (metrics.estimatedDrawW > (build.psu as PsuPart).capacityW) {
    return {
      canPowerOn: false,
      postPassed: false,
      beepCode: 'psu-trip',
      ledFault: 'PSU',
      headline: `PSU Over-Current Protection tripped (${metrics.estimatedDrawW}W draw > ${(build.psu as PsuPart).capacityW}W limit).`,
      logs: [
        ...logs,
        `[OK] Motherboard: ${build.motherboard.brand} ${build.motherboard.name}`,
        `[FAIL] PSU OCP Trip: ${metrics.estimatedDrawW}W exceeds capacity.`,
      ],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  logs.push(`[OK] Power Rail: ${(build.psu as PsuPart).capacityW}W nominal`);
  logs.push(`[OK] Board: ${build.motherboard.brand} ${build.motherboard.name}`);

  if (!build.cpu) {
    return {
      canPowerOn: true,
      postPassed: false,
      beepCode: 'no-cpu',
      ledFault: 'CPU',
      headline: 'POST Halt (5 Beeps): No CPU detected in socket.',
      logs: [...logs, '[FAIL] EZ-Debug CPU LED solid — Install processor.'],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  const mobo = build.motherboard as MotherboardPart;
  const cpu = build.cpu as CpuPart;
  if (mobo.socket !== cpu.socket) {
    return {
      canPowerOn: true,
      postPassed: false,
      beepCode: 'no-cpu',
      ledFault: 'CPU',
      headline: `POST Halt (5 Beeps): CPU socket ${cpu.socket} incompatible with ${mobo.socket}.`,
      logs: [...logs, `[FAIL] Socket mismatch (${cpu.socket} vs ${mobo.socket}).`],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  logs.push(
    `[OK] CPU: ${cpu.brand} ${cpu.name} @ ${metrics.effectiveCpuClockGhz} GHz`,
  );

  if (!build.ram) {
    return {
      canPowerOn: true,
      postPassed: false,
      beepCode: 'no-ram',
      ledFault: 'DRAM',
      headline: 'POST Halt (3 Beeps): No DDR5 memory detected.',
      logs: [...logs, '[FAIL] EZ-Debug DRAM LED solid — Install RAM kit.'],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  const ram = build.ram as RamPart;
  logs.push(
    `[OK] Memory: ${ram.capacityGb}GB DDR5-${metrics.effectiveRamSpeedMhz} (${bios.ramProfile.toUpperCase()})`,
  );

  if (!build.cooler) {
    return {
      canPowerOn: true,
      postPassed: false,
      beepCode: 'no-cpu',
      ledFault: 'CPU',
      headline: 'POST Halt: CPU Fan / Cooler missing — thermal protection active.',
      logs: [...logs, '[FAIL] CPU_FAN header RPM = 0. Install CPU cooler.'],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  logs.push(`[OK] Cooling: ${build.cooler.brand} ${build.cooler.name} (${metrics.fanRpm} RPM)`);

  if (!build.gpu) {
    return {
      canPowerOn: true,
      postPassed: false,
      beepCode: 'no-gpu',
      ledFault: 'VGA',
      headline: 'POST Halt (1 Long, 3 Short Beeps): No VGA / Graphics Card found.',
      logs: [...logs, '[FAIL] EZ-Debug VGA LED solid — Install GPU in PCIe x16.'],
      hasMonitor: Boolean(build.monitor),
      availableOses: [],
      firstBootDevice: bios.bootOrder[0],
    };
  }

  logs.push(`[OK] Graphics: ${build.gpu.brand} ${build.gpu.name}`);

  const ssd = build.ssd as SsdPart | undefined;
  const availableOses = ssd ? getInstalledOses(software.drives) : [];
  if (ssd) {
    logs.push(`[OK] NVMe0: ${ssd.brand} ${ssd.name} (${ssd.capacityTb}TB)`);
  } else {
    logs.push('[WARN] NVMe0: Empty — No internal SSD installed');
  }
  logs.push('[OK] USB0: RigForge Live USB Installer (32GB)');

  if (!build.monitor) {
    return {
      canPowerOn: true,
      postPassed: true,
      beepCode: 'ok',
      ledFault: 'NONE',
      headline: 'Tower POST passed, but no Monitor is connected to DisplayPort.',
      logs: [...logs, '[WARN] DisplayPort output disconnected.'],
      hasMonitor: false,
      availableOses,
      firstBootDevice: bios.bootOrder[0],
    };
  }

  return {
    canPowerOn: true,
    postPassed: true,
    beepCode: 'ok',
    ledFault: 'NONE',
    headline: 'POST Passed — System Ready',
    logs,
    hasMonitor: true,
    availableOses,
    firstBootDevice: bios.bootOrder[0],
  };
}

export interface JobCheckItem {
  label: string;
  pass: boolean;
  actual: string;
}

export function createJobSetup(contract: ClientContract): {
  build: InstalledBuild;
  bios: BiosSettings;
  software: SystemSoftwareState;
} {
  const byId = (id: string) => HARDWARE_CATALOG.find((p) => p.id === id);

  const baseBuild: InstalledBuild = {
    motherboard: byId('mobo-b650'),
    psu: byId('psu-650'),
    cpu: byId('cpu-7600x'),
    ram: byId('ram-32'),
    ssd: byId('ssd-1tb'),
    cooler: byId('cooler-air-dual'),
    gpu: byId('gpu-4060'),
    monitor: byId('mon-27-144'),
    keyboard: byId('kb-tkl-brown'),
    mouse: byId('mouse-ultralight'),
    headset: byId('hs-studio'),
  };

  if (
    contract.scenario === 'fix-drivers' ||
    contract.scenario === 'remove-malware' ||
    contract.scenario === 'dual-boot'
  ) {
    baseBuild.motherboard = byId('mobo-z790');
    baseBuild.psu = byId('psu-850');
    baseBuild.cpu = byId('cpu-14700k');
    baseBuild.ssd = byId('ssd-2tb');
    baseBuild.gpu = byId('gpu-7800xt');
    baseBuild.cooler = byId('cooler-aio-240');
    baseBuild.monitor = byId('mon-34-oled');
  }

  const bios: BiosSettings = {
    ...DEFAULT_BIOS_SETTINGS,
    bootOrder:
      contract.scenario === 'repair-boot'
        ? ['network', 'usb', 'nvme']
        : [...DEFAULT_BIOS_SETTINGS.bootOrder],
    fanCurvePoints: [...DEFAULT_BIOS_SETTINGS.fanCurvePoints] as [
      number,
      number,
      number,
      number,
    ],
  };

  const withOs = contract.scenario !== 'install-os';
  const software = createInitialSoftwareState(baseBuild.ssd as SsdPart, withOs);

  if (contract.scenario === 'fix-drivers') {
    software.drivers = {
      chipset: false,
      gpu: false,
      audio: true,
      network: true,
    };
  }

  if (contract.scenario === 'remove-malware') {
    const malwareEntry = {
      id: 'mal-miner-1',
      processName: 'cryptomine_svc.exe',
      filePath: '/home/builder/Downloads/cryptomine_svc.exe',
      cpuPenaltyPct: 42,
      fpsPenaltyRatio: 0.34,
    };
    software.malware = [malwareEntry];
    const dlChildren = software.vfs.children?.home?.children?.builder?.children?.Downloads?.children;
    if (dlChildren) {
      dlChildren['cryptomine_svc.exe'] = {
        name: 'cryptomine_svc.exe',
        type: 'file',
        sizeBytes: 1843200,
        malware: true,
        content:
          '[UNSIGNED EXECUTABLE]\nProcess: cryptomine_svc.exe\nStatus: Unauthorized background GPU/CPU compute miner.',
      };
    }
  }

  return { build: baseBuild, bios, software };
}

export function evaluateJobChecklist(
  contract: ClientContract,
  build: InstalledBuild,
  bios: BiosSettings,
  software: SystemSoftwareState,
  metrics: BuildMetrics,
  bootStage: BootStage,
): { passed: boolean; checks: JobCheckItem[] } {
  if (contract.scenario === 'hardware-build') {
    const ramGb = (build.ram as RamPart | undefined)?.capacityGb ?? 0;
    const ssdTb = (build.ssd as SsdPart | undefined)?.capacityTb ?? 0;
    const budgetUsed = contract.requiresPeripherals
      ? metrics.totalPrice
      : metrics.corePrice;

    const checks: JobCheckItem[] = [
      {
        label: `${contract.requiresPeripherals ? 'Full Setup Budget' : 'Rig Budget'} <= $${contract.maxBudget.toLocaleString()}`,
        pass: budgetUsed <= contract.maxBudget,
        actual: `$${budgetUsed.toLocaleString()}`,
      },
      {
        label: `1440p FPS >= ${contract.minFps1440p}`,
        pass: metrics.estimatedFps >= contract.minFps1440p,
        actual: `${metrics.estimatedFps} FPS`,
      },
      {
        label: `Benchmark Score >= ${contract.minScore.toLocaleString()}`,
        pass: metrics.benchmarkScore >= contract.minScore,
        actual: metrics.benchmarkScore.toLocaleString(),
      },
    ];
    if (contract.minRamGb) {
      checks.push({
        label: `Memory >= ${contract.minRamGb}GB`,
        pass: ramGb >= contract.minRamGb,
        actual: `${ramGb}GB`,
      });
    }
    if (contract.minStorageTb) {
      checks.push({
        label: `Storage >= ${contract.minStorageTb}TB`,
        pass: ssdTb >= contract.minStorageTb,
        actual: `${ssdTb}TB`,
      });
    }
    if (contract.requiresPeripherals) {
      checks.push({
        label: 'Desk Peripherals (4/4)',
        pass: metrics.peripheralCount === 4,
        actual: `${metrics.peripheralCount}/4`,
      });
    }
    return {
      passed: metrics.canBoot && checks.every((c) => c.pass),
      checks,
    };
  }

  const oses = getInstalledOses(software.drives);
  const checks: JobCheckItem[] = [
    {
      label: 'Hardware POST Valid',
      pass: metrics.canBoot,
      actual: metrics.canBoot ? 'Healthy' : 'Incomplete',
    },
  ];

  if (contract.requiresNvmeFirstBoot) {
    checks.push({
      label: 'BIOS Boot Priority #1: NVMe',
      pass: bios.bootOrder[0] === 'nvme',
      actual: bios.bootOrder[0].toUpperCase(),
    });
  }

  if (contract.requiredOs) {
    const hasOs = oses.includes(contract.requiredOs);
    checks.push({
      label: `OS Installed (${contract.requiredOs === 'pane-os' ? 'Pane OS' : 'Tux Lab'})`,
      pass: hasOs,
      actual: hasOs ? 'Installed' : 'Missing',
    });
  }

  if (contract.requiresDualBoot) {
    const dual = oses.includes('pane-os') && oses.includes('tux-lab');
    checks.push({
      label: 'Dual Boot Configured (Pane OS + Tux Lab)',
      pass: dual,
      actual: oses.length > 0 ? oses.join(' + ') : 'None',
    });
  }

  if (contract.requiresCleanDrivers) {
    const clean = Object.values(software.drivers).every(Boolean);
    const missing = Object.entries(software.drivers)
      .filter(([, ok]) => !ok)
      .map(([k]) => k.toUpperCase());
    checks.push({
      label: 'All Hardware Drivers Installed',
      pass: clean,
      actual: clean ? 'All Updated' : `Missing: ${missing.join(', ')}`,
    });
  }

  if (contract.requiresZeroMalware) {
    const clean = software.malware.length === 0;
    checks.push({
      label: 'Malware / Miners Removed',
      pass: clean,
      actual: clean ? '0 Threats' : `${software.malware.length} Active`,
    });
  }

  if (contract.scenario === 'repair-boot' || contract.scenario === 'install-os') {
    const booted = bootStage === 'pane-os' || bootStage === 'tux-lab';
    checks.push({
      label: 'Booted Cleanly Into OS',
      pass: booted,
      actual: booted ? bootStage : 'Not Booted',
    });
  }

  return {
    passed: checks.every((c) => c.pass),
    checks,
  };
}

