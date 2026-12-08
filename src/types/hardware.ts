export type CoreSlotId =
  | 'motherboard'
  | 'psu'
  | 'cpu'
  | 'ram'
  | 'ssd'
  | 'cooler'
  | 'gpu';

export type PeripheralSlotId = 'monitor' | 'keyboard' | 'mouse' | 'headset';

export type SlotId = CoreSlotId | PeripheralSlotId;

export type SocketType = 'AM5' | 'LGA1700';

export type CaseFinishId = 'obsidian' | 'arctic' | 'titanium';

export type RgbPresetId = 'amber' | 'cyan' | 'emerald' | 'spectrum' | 'off';

export type RgbEffectId = 'static' | 'breathing' | 'rainbow' | 'temp-reactive';

export type CameraPresetId =
  | 'setup'
  | 'monitor'
  | 'overview'
  | 'motherboard'
  | 'cpu'
  | 'gpu'
  | 'psu'
  | 'peripherals';

export type GamePhase = 'title' | 'playing' | 'paused' | 'benchmark';

export type GameMode = 'career' | 'sandbox';

export type NavigationMode = 'build' | 'freeroam';

export type BootStage =
  | 'off'
  | 'post'
  | 'bios'
  | 'boot-menu'
  | 'installer'
  | 'pane-os'
  | 'tux-lab'
  | 'crash';

export type OsId = 'pane-os' | 'tux-lab';

export type BootDeviceId = 'nvme' | 'usb' | 'network';

export type RamProfileId = 'jedec-4800' | 'xmp-expo' | 'manual-tight';

export type FanCurveMode = 'silent' | 'balanced' | 'performance' | 'custom';

export type PostBeepType =
  | 'ok'
  | 'no-cpu'
  | 'no-ram'
  | 'no-gpu'
  | 'psu-trip'
  | 'no-boot';

export interface BiosSettings {
  bootOrder: BootDeviceId[];
  ramProfile: RamProfileId;
  fanCurveMode: FanCurveMode;
  /** Duty % at [40°C, 55°C, 70°C, 85°C] */
  fanCurvePoints: [number, number, number, number];
  /** Offset in 100MHz steps (-4..+8 => -0.4GHz .. +0.8GHz) */
  cpuMultiplierOffset: number;
  /** Core voltage offset in mV (-100 .. +180) */
  cpuVoltageOffsetMv: number;
  secureBoot: boolean;
  fastBoot: boolean;
}

export interface DiskPartition {
  id: string;
  label: string;
  sizeGb: number;
  usedGb: number;
  fs: 'NTFS' | 'ext4' | 'FAT32' | 'RAW';
  os?: OsId;
  bootable?: boolean;
}

export interface StorageDrive {
  id: 'nvme0' | 'usb0';
  name: string;
  bus: 'NVMe PCIe' | 'USB 3.2';
  totalGb: number;
  healthPct: number;
  tempC: number;
  partitions: DiskPartition[];
}

export interface VfsNode {
  name: string;
  type: 'dir' | 'file';
  content?: string;
  children?: Record<string, VfsNode>;
  sizeBytes?: number;
  malware?: boolean;
}

export interface DriverStatus {
  chipset: boolean;
  gpu: boolean;
  audio: boolean;
  network: boolean;
}

export interface MalwareEntry {
  id: string;
  processName: string;
  filePath: string;
  cpuPenaltyPct: number;
  fpsPenaltyRatio: number;
}

export interface SystemSoftwareState {
  drives: StorageDrive[];
  defaultBootOs: OsId;
  drivers: DriverStatus;
  installedLinuxPackages: string[];
  malware: MalwareEntry[];
  paneWallpaper: 'obsidian' | 'amber-grid' | 'cobalt';
  powerPlan: 'balanced' | 'high-performance';
  vfs: VfsNode;
}

export interface BenchmarkRunRecord {
  id: string;
  timestamp: number;
  os: OsId;
  cpuScore: number;
  gpuScore: number;
  ramScore: number;
  diskScore: number;
  totalScore: number;
  fps: number;
  cpuLabel: string;
  gpuLabel: string;
}

export interface BasePart {
  id: string;
  slot: SlotId;
  brand: string;
  name: string;
  price: number;
  wattage: number;
  performanceScore: number;
  accentColor: string;
  bodyColor: string;
  imageUrl?: string;
  description: string;
}

export interface MotherboardPart extends BasePart {
  slot: 'motherboard';
  socket: SocketType;
  chipset: string;
  ramType: 'DDR5';
  maxRamSpeed: number;
  vrmTier: number;
}

export interface CpuPart extends BasePart {
  slot: 'cpu';
  socket: SocketType;
  cores: number;
  boostClockGhz: number;
  baseTempC: number;
}

export interface RamPart extends BasePart {
  slot: 'ram';
  capacityGb: number;
  speedMhz: number;
  hasRgb: boolean;
  kitCount: 2;
}

export interface SsdPart extends BasePart {
  slot: 'ssd';
  capacityTb: number;
  pcieGen: 4 | 5;
  readSpeedMb: number;
}

export interface CoolerPart extends BasePart {
  slot: 'cooler';
  coolerType: 'air-single' | 'air-dual' | 'aio-240';
  coolingCapacityW: number;
  noiseDba: number;
  hasRgb: boolean;
}

export interface GpuPart extends BasePart {
  slot: 'gpu';
  vramGb: number;
  fanCount: 2 | 3;
  quadFan?: boolean;
  lengthTier: 'compact' | 'standard' | 'flagship';
  baseTempC: number;
  fps1440p: number;
}

export interface PsuPart extends BasePart {
  slot: 'psu';
  capacityW: number;
  efficiency: '80+ Bronze' | '80+ Gold' | '80+ Platinum';
  modular: boolean;
}

export interface MonitorPart extends BasePart {
  slot: 'monitor';
  sizeInches: 27 | 34;
  ultrawide: boolean;
  refreshHz: number;
  panelType: 'IPS' | 'QD-OLED' | 'OLED';
  hasRgb: boolean;
}

export interface KeyboardPart extends BasePart {
  slot: 'keyboard';
  layoutTier: '65' | 'tkl' | 'full';
  switchType: string;
  hasRgb: boolean;
}

export interface MousePart extends BasePart {
  slot: 'mouse';
  shapeTier: 'ultralight' | 'ergo' | 'magnesium';
  weightGrams: number;
  dpiMax: number;
  hasRgb: boolean;
}

export interface HeadsetPart extends BasePart {
  slot: 'headset';
  wireless: boolean;
  styleTier: 'studio' | 'rgb-wireless' | 'planar';
  hasRgb: boolean;
}

export type AnyHardwarePart =
  | MotherboardPart
  | CpuPart
  | RamPart
  | SsdPart
  | CoolerPart
  | GpuPart
  | PsuPart
  | MonitorPart
  | KeyboardPart
  | MousePart
  | HeadsetPart;

export type InstalledBuild = Partial<Record<SlotId, AnyHardwarePart>>;

export interface CompatibilityIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface BuildMetrics {
  installedCount: number;
  peripheralCount: number;
  corePrice: number;
  peripheralPrice: number;
  totalPrice: number;
  estimatedDrawW: number;
  psuCapacityW: number;
  cpuTempIdleC: number;
  cpuTempLoadC: number;
  gpuTempIdleC: number;
  gpuTempLoadC: number;
  noiseDba: number;
  fanDutyPct: number;
  fanRpm: number;
  effectiveCpuClockGhz: number;
  effectiveRamSpeedMhz: number;
  ocStability: 'stable' | 'marginal' | 'unstable';
  estimatedFps: number;
  benchmarkScore: number;
  monitorRefreshHz: number;
  issues: CompatibilityIssue[];
  canBoot: boolean;
}

export type JobScenarioId =
  | 'hardware-build'
  | 'install-os'
  | 'fix-drivers'
  | 'remove-malware'
  | 'repair-boot'
  | 'dual-boot';

export interface ClientContract {
  id: string;
  clientName: string;
  title: string;
  brief: string;
  scenario: JobScenarioId;
  maxBudget: number;
  minFps1440p: number;
  minScore: number;
  minRamGb?: number;
  minStorageTb?: number;
  requiresPeripherals?: boolean;
  requiredOs?: OsId;
  requiresDualBoot?: boolean;
  requiresCleanDrivers?: boolean;
  requiresZeroMalware?: boolean;
  requiresNvmeFirstBoot?: boolean;
  reward: number;
}

export interface CaseFinishOption {
  id: CaseFinishId;
  name: string;
  chassisHex: string;
  trimHex: string;
  shroudHex: string;
  swatchHex: string;
}

export interface RgbPresetOption {
  id: RgbPresetId;
  name: string;
  hex: string;
}

export interface PrebuiltRigPreset {
  id: string;
  name: string;
  tierLabel: string;
  summary: string;
  caseFinish: CaseFinishId;
  rgbPreset: RgbPresetId;
  rgbEffect: RgbEffectId;
  dualBoot?: boolean;
  partIds: {
    motherboard: string;
    psu: string;
    cpu: string;
    ram: string;
    ssd: string;
    cooler: string;
    gpu: string;
    monitor: string;
    keyboard: string;
    mouse: string;
    headset: string;
  };
}

