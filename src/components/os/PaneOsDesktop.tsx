import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Fan,
  Flame,
  Folder,
  Gauge,
  Globe,
  HardDrive,
  Info,
  Palette,
  Power,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ReactNode, useMemo, useState } from 'react';
import {
  AnyHardwarePart,
  BiosSettings,
  BuildMetrics,
  InstalledBuild,
  MonitorPart,
  RgbEffectId,
  RgbPresetId,
  SystemSoftwareState,
  VfsNode,
} from '../../types/hardware';
import { RigForgePartsShop } from './RigForgePartsShop';
import { WindowFrame } from './WindowFrame';

export type PaneAppId =
  | 'explorer'
  | 'taskmgr'
  | 'devicemanager'
  | 'drivers'
  | 'browser'
  | 'settings'
  | 'sysinfo'
  | 'forgemark'
  | 'hwmonitor'
  | 'stress'
  | 'diskmgr'
  | 'rgb'
  | 'fans';

interface OpenWin {
  id: PaneAppId;
  minimized: boolean;
  z: number;
}

interface PaneOsDesktopProps {
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  software: SystemSoftwareState;
  rgbPreset: RgbPresetId;
  rgbEffect: RgbEffectId;
  onUpdateSoftware: (updater: (prev: SystemSoftwareState) => SystemSoftwareState) => void;
  onUpdateBios: (updater: (prev: BiosSettings) => BiosSettings) => void;
  onInstallPartFromShop: (part: AnyHardwarePart) => void;
  onInstallPartsFromShop?: (parts: AnyHardwarePart[]) => void;
  onChangeRgbPreset: (id: RgbPresetId) => void;
  onChangeRgbEffect: (id: RgbEffectId) => void;
  onTriggerCrash: (reason: string) => void;
  onReboot: () => void;
  onEnterBios: () => void;
  onPowerOff: () => void;
  renderSharedApp?: (appId: PaneAppId) => ReactNode;
}

const APP_META: Record<
  PaneAppId,
  { title: string; icon: ReactNode; desktop?: boolean }
> = {
  explorer: {
    title: 'File Explorer',
    icon: <Folder className="w-4 h-4 text-amber-400" />,
    desktop: true,
  },
  browser: {
    title: 'RigWeb Browser',
    icon: <Globe className="w-4 h-4 text-sky-400" />,
    desktop: true,
  },
  drivers: {
    title: 'Driver Installer',
    icon: <Download className="w-4 h-4 text-emerald-400" />,
    desktop: true,
  },
  taskmgr: {
    title: 'Task Manager',
    icon: <Activity className="w-4 h-4 text-sky-300" />,
    desktop: true,
  },
  devicemanager: {
    title: 'Device Manager',
    icon: <Wrench className="w-4 h-4 text-slate-300" />,
    desktop: true,
  },
  settings: {
    title: 'Pane Settings',
    icon: <Settings className="w-4 h-4 text-slate-300" />,
    desktop: true,
  },
  sysinfo: {
    title: 'System Info',
    icon: <Info className="w-4 h-4 text-sky-400" />,
    desktop: true,
  },
  forgemark: {
    title: 'ForgeMark',
    icon: <Gauge className="w-4 h-4 text-amber-400" />,
    desktop: true,
  },
  hwmonitor: {
    title: 'Hardware Monitor',
    icon: <Cpu className="w-4 h-4 text-emerald-400" />,
    desktop: true,
  },
  stress: {
    title: 'Stress Test',
    icon: <Flame className="w-4 h-4 text-rose-400" />,
    desktop: true,
  },
  diskmgr: {
    title: 'Disk Manager',
    icon: <HardDrive className="w-4 h-4 text-sky-400" />,
    desktop: true,
  },
  rgb: {
    title: 'RGB Control',
    icon: <Palette className="w-4 h-4 text-purple-400" />,
    desktop: true,
  },
  fans: {
    title: 'Fan Control',
    icon: <Fan className="w-4 h-4 text-cyan-400" />,
    desktop: true,
  },
};

export function PaneOsDesktop({
  build,
  metrics,
  software,
  onUpdateSoftware,
  onInstallPartFromShop,
  onInstallPartsFromShop,
  onTriggerCrash,
  onReboot,
  onEnterBios,
  onPowerOff,
  renderSharedApp,
}: PaneOsDesktopProps) {
  const [windows, setWindows] = useState<OpenWin[]>([
    { id: 'sysinfo', minimized: false, z: 10 },
  ]);
  const [zTop, setZTop] = useState(11);
  const [startOpen, setStartOpen] = useState(false);

  // Explorer state
  const [explorerPath, setExplorerPath] = useState<string[]>([
    'home',
    'builder',
  ]);
  const [selectedFile, setSelectedFile] = useState<VfsNode | null>(null);

  // Browser state
  const [browserTab, setBrowserTab] = useState<'shop' | 'drivers' | 'defender'>(
    'shop',
  );

  // Driver installer state
  const [installingDriver, setInstallingDriver] = useState<string | null>(null);

  const openApp = (id: PaneAppId) => {
    setStartOpen(false);
    setZTop((prev) => {
      const nextZ = prev + 1;
      setWindows((wins) => {
        const exists = wins.find((w) => w.id === id);
        if (exists) {
          return wins.map((w) =>
            w.id === id ? { ...w, minimized: false, z: nextZ } : w,
          );
        }
        return [...wins, { id, minimized: false, z: nextZ }];
      });
      return nextZ;
    });
  };

  const focusWin = (id: string) => {
    setZTop((prev) => {
      const nextZ = prev + 1;
      setWindows((wins) =>
        wins.map((w) => (w.id === id ? { ...w, z: nextZ } : w)),
      );
      return nextZ;
    });
  };

  const toggleMinimize = (id: string) => {
    setWindows((wins) =>
      wins.map((w) => (w.id === id ? { ...w, minimized: !w.minimized } : w)),
    );
  };

  const closeWin = (id: string) => {
    setWindows((wins) => wins.filter((w) => w.id !== id));
  };

  // Resolve current directory in shared VFS
  const currentDir = useMemo(() => {
    let node: VfsNode = software.vfs;
    for (const seg of explorerPath) {
      if (node.children?.[seg]?.type === 'dir') {
        node = node.children[seg];
      }
    }
    return node;
  }, [software.vfs, explorerPath]);

  const missingDriverCount = Object.values(software.drivers).filter(
    (v) => !v,
  ).length;

  const wallpaperBg =
    software.paneWallpaper === 'amber-grid'
      ? 'radial-gradient(circle at 70% 25%, rgba(245,158,11,0.22), #0d1320 65%)'
      : software.paneWallpaper === 'cobalt'
      ? 'radial-gradient(circle at 25% 20%, rgba(56,189,248,0.28), #0b1528 65%)'
      : 'radial-gradient(circle at 75% 20%, rgba(56,189,248,0.16), #0b1019 70%)';

  const handleInstallDriver = (
    key: keyof SystemSoftwareState['drivers'],
  ) => {
    setInstallingDriver(key);
    window.setTimeout(() => {
      onUpdateSoftware((prev) => ({
        ...prev,
        drivers: { ...prev.drivers, [key]: true },
      }));
      setInstallingDriver(null);
    }, 550);
  };

  const handleRemoveMalware = (id: string, filePath?: string) => {
    onUpdateSoftware((prev) => {
      const clone = structuredClone(prev.vfs) as VfsNode;
      if (filePath) {
        const parts = filePath.split('/').filter(Boolean);
        const fileName = parts.pop();
        let cur: VfsNode | undefined = clone;
        for (const seg of parts) {
          cur = cur?.children?.[seg];
        }
        if (cur?.children && fileName) {
          delete cur.children[fileName];
        }
      }
      return {
        ...prev,
        malware: prev.malware.filter((m) => m.id !== id),
        vfs: clone,
      };
    });
  };

  const renderWindowBody = (id: PaneAppId) => {
    if (
      (id === 'sysinfo' ||
        id === 'forgemark' ||
        id === 'hwmonitor' ||
        id === 'stress' ||
        id === 'diskmgr' ||
        id === 'rgb' ||
        id === 'fans') &&
      renderSharedApp
    ) {
      return renderSharedApp(id);
    }

    if (id === 'explorer') {
      const entries = Object.values(currentDir.children ?? {});
      return (
        <div className="h-full flex flex-col text-xs">
          <div className="bg-[#121826] border-b border-white/10 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono-tabular">
              <button
                type="button"
                disabled={explorerPath.length === 0}
                onClick={() => {
                  setExplorerPath((p) => p.slice(0, -1));
                  setSelectedFile(null);
                }}
                className="px-2 py-0.5 bg-slate-800 disabled:opacity-35 rounded text-slate-200 cursor-pointer"
              >
                Up
              </button>
              <span className="text-slate-400">
                C:\{explorerPath.join('\\')}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExplorerPath(['home', 'builder', 'Desktop'])}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() =>
                  setExplorerPath(['home', 'builder', 'Downloads'])
                }
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
              >
                Downloads
              </button>
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 min-h-0">
            <div className="p-3 space-y-1 border-r border-white/10 overflow-y-auto">
              {entries.map((entry) => (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => {
                    if (entry.type === 'dir') {
                      setExplorerPath((p) => [...p, entry.name]);
                      setSelectedFile(null);
                    } else {
                      setSelectedFile(entry);
                    }
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between cursor-pointer ${
                    selectedFile?.name === entry.name
                      ? 'bg-sky-500/20 text-white'
                      : 'hover:bg-white/5 text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Folder
                      className={`w-3.5 h-3.5 shrink-0 ${
                        entry.type === 'dir'
                          ? 'text-amber-400'
                          : entry.malware
                          ? 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{entry.name}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-slate-500">
                    {entry.type === 'dir'
                      ? 'DIR'
                      : `${entry.sizeBytes ?? 128} B`}
                  </span>
                </button>
              ))}
            </div>

            <div className="p-3 bg-[#0a0f18] space-y-2">
              {selectedFile ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      {selectedFile.name}
                    </span>
                    {selectedFile.malware && (
                      <button
                        type="button"
                        onClick={() => {
                          const m = software.malware.find((x) =>
                            x.filePath.endsWith(selectedFile.name),
                          );
                          if (m) handleRemoveMalware(m.id, m.filePath);
                          setSelectedFile(null);
                        }}
                        className="px-2 py-1 bg-rose-500 hover:bg-rose-400 text-white rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete Threat</span>
                      </button>
                    )}
                  </div>
                  <pre className="p-2.5 bg-[#070b12] border border-white/10 rounded text-[11px] font-mono-tabular text-slate-300 whitespace-pre-wrap">
                    {selectedFile.content ?? 'Binary file'}
                  </pre>
                </>
              ) : (
                <div className="text-slate-500">
                  Select a file to inspect its contents.
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (id === 'taskmgr') {
      const cpuMalwarePct = software.malware.reduce(
        (s, m) => s + m.cpuPenaltyPct,
        0,
      );
      const baseCpuPct = Math.min(99, 7 + cpuMalwarePct);
      const ramGb =
        build.ram?.slot === 'ram' ? build.ram.capacityGb : 16;
      const usedRam = (3.4 + software.malware.length * 1.8).toFixed(1);

      return (
        <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
              <div className="text-slate-400">CPU Load</div>
              <div
                className={`text-base font-bold font-mono-tabular ${
                  cpuMalwarePct > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {baseCpuPct}%
              </div>
            </div>
            <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
              <div className="text-slate-400">Memory</div>
              <div className="text-base font-bold font-mono-tabular text-sky-300">
                {usedRam} / {ramGb} GB
              </div>
            </div>
            <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
              <div className="text-slate-400">Power Plan</div>
              <div className="text-base font-bold text-amber-300 capitalize">
                {software.powerPlan}
              </div>
            </div>
          </div>

          <div className="border border-white/10 rounded overflow-hidden">
            <div className="bg-[#141c2e] px-3 py-1.5 font-semibold text-slate-300 flex justify-between">
              <span>Process Name</span>
              <span>CPU / Action</span>
            </div>
            <div className="divide-y divide-white/5">
              {software.malware.map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2 flex items-center justify-between bg-rose-500/10"
                >
                  <div>
                    <div className="font-semibold text-rose-300">
                      {m.processName}
                    </div>
                    <div className="text-[11px] text-rose-200/70 font-mono-tabular">
                      Unsigned miner · {m.filePath}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-rose-300">
                      {m.cpuPenaltyPct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMalware(m.id, m.filePath)}
                      className="px-2.5 py-1 bg-rose-500 hover:bg-rose-400 text-white rounded text-[11px] font-semibold cursor-pointer"
                    >
                      End &amp; Delete
                    </button>
                  </div>
                </div>
              ))}
              {[
                { name: 'RigForge Shell Host', cpu: '2%' },
                { name: 'DisplayPort Telemetry Service', cpu: '1%' },
                { name: 'Fan & ARGB Controller Daemon', cpu: '1%' },
                { name: 'System Kernel (rigforge.nt)', cpu: '3%' },
              ].map((proc) => (
                <div
                  key={proc.name}
                  className="px-3 py-2 flex items-center justify-between text-slate-300"
                >
                  <span>{proc.name}</span>
                  <span className="font-mono-tabular text-slate-400">
                    {proc.cpu}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (id === 'devicemanager') {
      const devices = [
        {
          cat: 'Display Adapters',
          name: build.gpu ? `${build.gpu.brand} ${build.gpu.name}` : 'Basic Display',
          ok: software.drivers.gpu,
        },
        {
          cat: 'System Chipset & PCIe',
          name: build.motherboard
            ? `${build.motherboard.brand} ${build.motherboard.name}`
            : 'Motherboard Controller',
          ok: software.drivers.chipset,
        },
        {
          cat: 'Processors',
          name: build.cpu
            ? `${build.cpu.brand} ${build.cpu.name} (${build.cpu.slot === 'cpu' ? build.cpu.cores : ''} Cores)`
            : 'CPU',
          ok: true,
        },
        {
          cat: 'Audio Endpoints',
          name: build.headset
            ? `${build.headset.brand} ${build.headset.name}`
            : 'RigForge HD Audio',
          ok: software.drivers.audio,
        },
        {
          cat: 'Network Controllers',
          name: 'RigForge 2.5GbE LAN Adapter',
          ok: software.drivers.network,
        },
      ];

      return (
        <div className="p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              Installed Hardware Devices
            </span>
            {missingDriverCount > 0 && (
              <button
                type="button"
                onClick={() => openApp('drivers')}
                className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded cursor-pointer"
              >
                Fix {missingDriverCount} Missing Drivers
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {devices.map((d) => (
              <div
                key={d.cat}
                className="p-2.5 bg-[#121928] border border-white/10 rounded flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-slate-400">{d.cat}</div>
                  <div className="font-medium text-white">{d.name}</div>
                </div>
                {d.ok ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Working</span>
                  </span>
                ) : (
                  <span className="text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Missing Driver</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (id === 'drivers') {
      const driverItems: {
        key: keyof SystemSoftwareState['drivers'];
        title: string;
        desc: string;
      }[] = [
        {
          key: 'gpu',
          title: 'Graphics Game-Ready Driver v566.14',
          desc: 'Unlocks full 1440p FPS rasterization and shader cache.',
        },
        {
          key: 'chipset',
          title: 'Motherboard Chipset & PCIe Gen5 Driver',
          desc: 'Optimizes CPU thread scheduling and NVMe I/O queues.',
        },
        {
          key: 'audio',
          title: 'RigForge Spatial HD Audio Codec',
          desc: 'Enables low-latency DAC and headset spatial tuning.',
        },
        {
          key: 'network',
          title: '2.5GbE Ethernet & Wi-Fi 7 Stack',
          desc: 'Required for RigWeb Browser & online ForgeMark leaderboards.',
        },
      ];

      return (
        <div className="p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-white text-sm">
                RigForge Driver Installer
              </div>
              <div className="text-slate-400">
                {missingDriverCount === 0
                  ? 'All hardware drivers are verified and up to date.'
                  : `${missingDriverCount} driver package(s) need installation.`}
              </div>
            </div>
            {missingDriverCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateSoftware((prev) => ({
                    ...prev,
                    drivers: {
                      chipset: true,
                      gpu: true,
                      audio: true,
                      network: true,
                    },
                  }))
                }
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded cursor-pointer"
              >
                Install All Missing
              </button>
            )}
          </div>

          <div className="space-y-2">
            {driverItems.map((item) => {
              const installed = software.drivers[item.key];
              const busy = installingDriver === item.key;
              return (
                <div
                  key={item.key}
                  className="p-3 bg-[#121928] border border-white/10 rounded-lg flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {item.desc}
                    </div>
                  </div>
                  {installed ? (
                    <span className="text-emerald-400 font-semibold shrink-0">
                      Installed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleInstallDriver(item.key)}
                      className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded shrink-0 cursor-pointer"
                    >
                      {busy ? 'Installing...' : 'Install'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (id === 'browser') {
      return (
        <div className="h-full flex flex-col text-xs">
          {/* Browser Tabs + Address Bar */}
          <div className="bg-[#121826] border-b border-white/10 p-2 space-y-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBrowserTab('shop')}
                className={`px-3 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  browserTab === 'shop'
                    ? 'bg-sky-500/20 text-white border border-sky-400/40'
                    : 'bg-[#0b0f18] text-slate-400'
                }`}
              >
                <ShoppingBag className="w-3 h-3 text-amber-400" />
                <span>RigForge Shop</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowserTab('drivers')}
                className={`px-3 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  browserTab === 'drivers'
                    ? 'bg-sky-500/20 text-white border border-sky-400/40'
                    : 'bg-[#0b0f18] text-slate-400'
                }`}
              >
                <Download className="w-3 h-3 text-emerald-400" />
                <span>Driver Portal</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowserTab('defender')}
                className={`px-3 py-1 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                  browserTab === 'defender'
                    ? 'bg-sky-500/20 text-white border border-sky-400/40'
                    : 'bg-[#0b0f18] text-slate-400'
                }`}
              >
                <ShieldCheck className="w-3 h-3 text-sky-400" />
                <span>ForgeDefender</span>
              </button>
            </div>
            <div className="px-2.5 py-0.5 bg-[#080c14] border border-white/10 rounded font-mono-tabular text-[11px] text-slate-400">
              https://rigforge.store/
              {browserTab === 'shop'
                ? 'hardware-catalog'
                : browserTab === 'drivers'
                ? 'support/drivers'
                : 'security/scanner'}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {browserTab === 'shop' ? (
              <RigForgePartsShop
                build={build}
                onInstallPart={onInstallPartFromShop}
                onInstallParts={onInstallPartsFromShop}
                compact
              />
            ) : (
              <div className="h-full overflow-y-auto p-3 space-y-3">

            {browserTab === 'drivers' && (
              <div className="p-4 bg-[#121928] border border-white/10 rounded-lg space-y-2">
                <div className="font-bold text-white">
                  Official RigForge Driver Center
                </div>
                <p className="text-slate-400">
                  Keep your Chipset and GPU drivers updated for peak ForgeMark
                  performance.
                </p>
                <button
                  type="button"
                  onClick={() => openApp('drivers')}
                  className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded cursor-pointer"
                >
                  Open Driver Installer Utility
                </button>
              </div>
            )}

            {browserTab === 'defender' && (
              <div className="p-4 bg-[#121928] border border-white/10 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">
                    ForgeDefender Threat Scanner
                  </span>
                  <span
                    className={
                      software.malware.length === 0
                        ? 'text-emerald-400 font-semibold'
                        : 'text-rose-400 font-semibold'
                    }
                  >
                    {software.malware.length === 0
                      ? 'System Clean'
                      : `${software.malware.length} Threat(s) Detected`}
                  </span>
                </div>

                {software.malware.length > 0 ? (
                  <div className="space-y-2">
                    {software.malware.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 bg-rose-500/15 border border-rose-400/35 rounded flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-rose-200">
                            {m.processName}
                          </div>
                          <div className="text-[11px] text-rose-300/80 font-mono-tabular">
                            {m.filePath}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMalware(m.id, m.filePath)}
                          className="px-3 py-1 bg-rose-500 hover:bg-rose-400 text-white font-semibold rounded cursor-pointer"
                        >
                          Quarantine
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                    <p className="text-slate-400">
                      No fake miners, spyware, or startup hijackers found.
                    </p>
                  )}
                </div>
              )}
              </div>
            )}
          </div>
        </div>
      );
    }

    // Settings
    const monitor = build.monitor as MonitorPart | undefined;
    return (
      <div className="p-4 space-y-4 text-xs">
        <div className="space-y-2">
          <div className="font-semibold text-white">Desktop Theme</div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'obsidian', label: 'Obsidian Slate' },
                { id: 'amber-grid', label: 'RigForge Amber' },
                { id: 'cobalt', label: 'Cobalt Blue' },
              ] as const
            ).map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() =>
                  onUpdateSoftware((prev) => ({
                    ...prev,
                    paneWallpaper: wp.id,
                  }))
                }
                className={`p-2.5 rounded border text-left cursor-pointer ${
                  software.paneWallpaper === wp.id
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-[#121928] border-white/10 text-slate-300'
                }`}
              >
                {wp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-semibold text-white">Power &amp; Performance Plan</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'balanced', label: 'Balanced (Quiet Idle)' },
                { id: 'high-performance', label: 'High Performance (+Clocks)' },
              ] as const
            ).map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() =>
                  onUpdateSoftware((prev) => ({ ...prev, powerPlan: plan.id }))
                }
                className={`p-2.5 rounded border text-left cursor-pointer ${
                  software.powerPlan === plan.id
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-[#121928] border-white/10 text-slate-300'
                }`}
              >
                {plan.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 bg-[#121928] border border-white/10 rounded space-y-1">
          <div className="font-semibold text-white">Display Output</div>
          <div className="text-slate-400 font-mono-tabular">
            {monitor
              ? `${monitor.brand} ${monitor.name} · 2560×1440 @ ${monitor.refreshHz}Hz (${monitor.panelType})`
              : 'Generic Display'}
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
          <span className="text-slate-400">
            Simulate Kernel / Driver Fault Screen
          </span>
          <button
            type="button"
            onClick={() =>
              onTriggerCrash('MANUAL_KERNEL_DIAGNOSTIC_TEST')
            }
            className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 rounded text-rose-200 cursor-pointer"
          >
            Trigger Crash Screen
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="w-full h-full relative overflow-hidden flex flex-col select-none"
      style={{ background: wallpaperBg }}
    >
      {/* Desktop Area */}
      <div className="flex-1 relative p-2 overflow-hidden">
        {/* Desktop Icons Grid (compact 2-column strip on left) */}
        <div className="grid grid-flow-col grid-rows-7 gap-0.5 w-fit">
          {(Object.keys(APP_META) as PaneAppId[]).map((appId) => (
            <button
              key={appId}
              type="button"
              onClick={() => openApp(appId)}
              className="w-16 px-1 py-0.5 rounded-lg hover:bg-white/10 flex flex-col items-center gap-0.5 text-center transition-colors cursor-pointer"
            >
              <div className="w-6 h-6 rounded-md bg-[#141c2d] border border-white/12 flex items-center justify-center">
                {APP_META[appId].icon}
              </div>
              <span className="text-[10px] leading-tight text-slate-100 drop-shadow line-clamp-1">
                {APP_META[appId].title}
              </span>
            </button>
          ))}
        </div>

        {/* Open Windows */}
        {windows.map((w, idx) => (
          <WindowFrame
            key={w.id}
            id={w.id}
            title={APP_META[w.id].title}
            icon={APP_META[w.id].icon}
            zIndex={w.z}
            minimized={w.minimized}
            initialX={142 + (idx % 3) * 18}
            initialY={8 + (idx % 3) * 14}
            widthClass="w-[min(560px,calc(100%-152px))]"
            heightClass="h-[min(346px,calc(100%-16px))]"
            accent="pane"
            onFocus={focusWin}
            onMinimize={toggleMinimize}
            onClose={closeWin}
          >
            {renderWindowBody(w.id)}
          </WindowFrame>
        ))}

        {/* Start Menu Popover */}
        {startOpen && (
          <div className="absolute bottom-2 left-2 z-50 w-72 bg-[#101726] border border-white/15 rounded-xl shadow-2xl p-3 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-bold text-xs text-white">
                Pane OS 12 · RigForge
              </span>
              <span className="text-[11px] font-mono-tabular text-amber-400">
                {metrics.cpuTempIdleC}°C
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto rig-scroll">
              {(Object.keys(APP_META) as PaneAppId[]).map((appId) => (
                <button
                  key={appId}
                  type="button"
                  onClick={() => openApp(appId)}
                  className="p-2 rounded-lg bg-[#151f33] hover:bg-[#1e2c48] text-left flex items-center gap-2 text-[11px] text-slate-100 cursor-pointer"
                >
                  {APP_META[appId].icon}
                  <span className="truncate">{APP_META[appId].title}</span>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={onEnterBios}
                className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 cursor-pointer"
              >
                BIOS
              </button>
              <button
                type="button"
                onClick={onReboot}
                className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reboot</span>
              </button>
              <button
                type="button"
                onClick={onPowerOff}
                className="flex-1 py-1.5 bg-rose-500/20 hover:bg-rose-500/35 rounded text-rose-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Power className="w-3 h-3" />
                <span>Off</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Pane OS Taskbar */}
      <div className="h-9 bg-[#0b101b] border-t border-white/10 px-2.5 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto rig-scroll">
          <button
            type="button"
            onClick={() => setStartOpen((s) => !s)}
            className="px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Start</span>
          </button>

          {windows.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => {
                if (w.minimized) {
                  toggleMinimize(w.id);
                  focusWin(w.id);
                } else {
                  focusWin(w.id);
                }
              }}
              className={`px-2.5 py-1 rounded border flex items-center gap-1.5 text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                w.minimized
                  ? 'bg-[#101726] border-white/8 text-slate-400'
                  : 'bg-[#1a243a] border-sky-400/40 text-white'
              }`}
            >
              {APP_META[w.id].icon}
              <span>{APP_META[w.id].title}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 text-[11px] font-mono-tabular text-slate-300 shrink-0">
          {missingDriverCount > 0 && (
            <button
              type="button"
              onClick={() => openApp('drivers')}
              className="text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{missingDriverCount} Drivers</span>
            </button>
          )}
          {software.malware.length > 0 && (
            <button
              type="button"
              onClick={() => openApp('taskmgr')}
              className="text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{software.malware.length} Threat</span>
            </button>
          )}
          <span>{metrics.cpuTempIdleC}°C</span>
          <span>18:06</span>
        </div>
      </div>
    </div>
  );
}
