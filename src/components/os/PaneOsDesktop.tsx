import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Download,
  Fan,
  Flame,
  Folder,
  Gamepad2,
  Gauge,
  Globe,
  HardDrive,
  Info,
  Palette,
  Play,
  Power,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  Wrench,
  Trophy,
} from 'lucide-react';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnyHardwarePart,
  BiosSettings,
  BuildMetrics,
  InstalledBuild,
  InternetStatus,
  IspPlanId,
  MONITOR_UI_SCALE_LABELS,
  MONITOR_UI_SCALE_ORDER,
  MonitorPart,
  MonitorUiScale,
  RgbEffectId,
  RgbPresetId,
  SystemSoftwareState,
  VfsNode,
} from '../../types/hardware';
import { AchievementsModal } from './AchievementsModal';
import { ForgeTubeApp } from './ForgeTubeApp';
import { NetworkSettingsApp } from './NetworkSettingsApp';
import { RigForgePartsShop } from './RigForgePartsShop';
import { SpeedTestApp } from './SpeedTestApp';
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
  | 'forgeplay'
  | 'forgetube'
  | 'speedtest'
  | 'network'
  | 'achievements'
  | 'hwmonitor'
  | 'stress'
  | 'diskmgr'
  | 'rgb'
  | 'fans'
  | 'miner';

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
  sandboxFree?: boolean;
  keyboardConnected?: boolean;
  mouseConnected?: boolean;
  uiScale?: MonitorUiScale;
  onChangeUiScale?: (scale: MonitorUiScale) => void;
  looseParts?: { itemId: string; part: AnyHardwarePart }[];
  onSellLoosePart?: (itemId: string) => void;
  onUpdateSoftware: (updater: (prev: SystemSoftwareState) => SystemSoftwareState) => void;
  onUpdateBios: (updater: (prev: BiosSettings) => BiosSettings) => void;
  onInstallPartFromShop: (part: AnyHardwarePart) => void;
  onInstallPartsFromShop?: (parts: AnyHardwarePart[]) => void;
  onOrderDeliveryFromShop?: (parts: AnyHardwarePart[]) => void;
  onChangeRgbPreset: (id: RgbPresetId) => void;
  onChangeRgbEffect: (id: RgbEffectId) => void;
  onTriggerCrash: (reason: string) => void;
  onReboot: () => void;
  onEnterBios: () => void;
  onPowerOff: () => void;
  internetStatus: InternetStatus;
  wifiEnabled: boolean;
  onToggleWifi: () => void;
  onChangeIspPlan: (plan: IspPlanId) => void;
  onUnlockAchievement: (id: string) => void;
  unlockedAchievements: string[];
  achievementProgress?: Record<string, { current: number; target: number }>;
  renderSharedApp?: (appId: PaneAppId) => ReactNode;
}

const APP_META: Record<
  PaneAppId,
  {
    title: string;
    bgClass: string;
    renderBadgeIcon: (cls: string) => ReactNode;
    windowIcon: ReactNode;
  }
> = {
  explorer: {
    title: 'File Explorer',
    bgClass: 'from-amber-300 via-amber-400 to-amber-500 border-amber-200/80',
    renderBadgeIcon: (cls) => <Folder className={`${cls} text-amber-950 fill-amber-900/20`} />,
    windowIcon: <Folder className="w-5 h-5 text-amber-400" />,
  },
  browser: {
    title: 'RigWeb Browser',
    bgClass: 'from-cyan-400 via-sky-500 to-blue-600 border-sky-200/80',
    renderBadgeIcon: (cls) => <Globe className={`${cls} text-white`} />,
    windowIcon: <Globe className="w-5 h-5 text-sky-400" />,
  },
  drivers: {
    title: 'Driver Installer',
    bgClass: 'from-emerald-400 via-emerald-500 to-teal-600 border-emerald-200/80',
    renderBadgeIcon: (cls) => <Download className={`${cls} text-white`} />,
    windowIcon: <Download className="w-5 h-5 text-emerald-400" />,
  },
  taskmgr: {
    title: 'Task Manager',
    bgClass: 'from-sky-500 via-blue-600 to-indigo-700 border-sky-300/70',
    renderBadgeIcon: (cls) => <Activity className={`${cls} text-white`} />,
    windowIcon: <Activity className="w-5 h-5 text-sky-300" />,
  },
  devicemanager: {
    title: 'Device Manager',
    bgClass: 'from-slate-500 via-slate-600 to-slate-800 border-slate-300/70',
    renderBadgeIcon: (cls) => <Wrench className={`${cls} text-white`} />,
    windowIcon: <Wrench className="w-5 h-5 text-slate-300" />,
  },
  settings: {
    title: 'Pane Settings',
    bgClass: 'from-blue-400 via-slate-600 to-slate-800 border-blue-200/70',
    renderBadgeIcon: (cls) => <Settings className={`${cls} text-white`} />,
    windowIcon: <Settings className="w-5 h-5 text-slate-300" />,
  },
  sysinfo: {
    title: 'System Info',
    bgClass: 'from-sky-400 via-blue-500 to-blue-700 border-sky-200/80',
    renderBadgeIcon: (cls) => <Info className={`${cls} text-white`} />,
    windowIcon: <Info className="w-5 h-5 text-sky-400" />,
  },
  forgemark: {
    title: 'ForgeMark',
    bgClass: 'from-amber-400 via-orange-500 to-red-600 border-amber-200/80',
    renderBadgeIcon: (cls) => <Gauge className={`${cls} text-white`} />,
    windowIcon: <Gauge className="w-5 h-5 text-amber-400" />,
  },
  forgeplay: {
    title: 'ForgePlay',
    bgClass: 'from-violet-500 via-purple-600 to-indigo-700 border-purple-300/80',
    renderBadgeIcon: (cls) => <Gamepad2 className={`${cls} text-white`} />,
    windowIcon: <Gamepad2 className="w-5 h-5 text-amber-400" />,
  },
  forgetube: {
    title: 'ForgeTube',
    bgClass: 'from-red-500 via-rose-600 to-red-700 border-rose-200/80',
    renderBadgeIcon: (cls) => <Play className={`${cls} text-white fill-white ml-0.5`} />,
    windowIcon: <Play className="w-5 h-5 text-rose-500 fill-rose-500" />,
  },
  speedtest: {
    title: 'SpeedTest',
    bgClass: 'from-sky-400 via-blue-500 to-indigo-600 border-sky-200/80',
    renderBadgeIcon: (cls) => <Gauge className={`${cls} text-white`} />,
    windowIcon: <Gauge className="w-5 h-5 text-sky-400" />,
  },
  network: {
    title: 'Network',
    bgClass: 'from-blue-500 via-indigo-600 to-purple-700 border-indigo-200/80',
    renderBadgeIcon: (cls) => <Globe className={`${cls} text-white`} />,
    windowIcon: <Globe className="w-5 h-5 text-sky-300" />,
  },
  achievements: {
    title: 'Achievements',
    bgClass: 'from-amber-400 via-yellow-500 to-orange-600 border-amber-200/80',
    renderBadgeIcon: (cls) => <Trophy className={`${cls} text-slate-950`} />,
    windowIcon: <Trophy className="w-5 h-5 text-amber-400" />,
  },
  hwmonitor: {
    title: 'Hardware Monitor',
    bgClass: 'from-teal-400 via-emerald-500 to-green-700 border-teal-200/80',
    renderBadgeIcon: (cls) => <Cpu className={`${cls} text-white`} />,
    windowIcon: <Cpu className="w-5 h-5 text-emerald-400" />,
  },
  stress: {
    title: 'Stress Test',
    bgClass: 'from-rose-400 via-red-500 to-rose-700 border-rose-200/80',
    renderBadgeIcon: (cls) => <Flame className={`${cls} text-white`} />,
    windowIcon: <Flame className="w-5 h-5 text-rose-400" />,
  },
  diskmgr: {
    title: 'Disk Manager',
    bgClass: 'from-indigo-400 via-blue-500 to-sky-700 border-indigo-200/80',
    renderBadgeIcon: (cls) => <HardDrive className={`${cls} text-white`} />,
    windowIcon: <HardDrive className="w-5 h-5 text-sky-400" />,
  },
  rgb: {
    title: 'RGB Control',
    bgClass: 'from-fuchsia-500 via-purple-500 to-cyan-500 border-fuchsia-200/80',
    renderBadgeIcon: (cls) => <Palette className={`${cls} text-white`} />,
    windowIcon: <Palette className="w-5 h-5 text-purple-400" />,
  },
  fans: {
    title: 'Fan Control',
    bgClass: 'from-cyan-400 via-sky-500 to-teal-600 border-cyan-200/80',
    renderBadgeIcon: (cls) => <Fan className={`${cls} text-white`} />,
    windowIcon: <Fan className="w-5 h-5 text-cyan-400" />,
  },
  miner: {
    title: 'BTC Miner',
    bgClass: 'from-yellow-400 via-amber-500 to-orange-600 border-yellow-200/80',
    renderBadgeIcon: (cls) => <Coins className={`${cls} text-slate-950`} />,
    windowIcon: <Coins className="w-5 h-5 text-yellow-400" />,
  },
};

const PINNED_TASKBAR_APPS: PaneAppId[] = [
  'explorer',
  'browser',
  'forgetube',
  'drivers',
  'forgeplay',
  'settings',
];

function PaneWindowLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="paneLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4cc2ff" />
          <stop offset="100%" stopColor="#0067c0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="9.2" height="9.2" rx="1.4" fill="url(#paneLogoGrad)" />
      <rect x="12.8" y="2" width="9.2" height="9.2" rx="1.4" fill="url(#paneLogoGrad)" />
      <rect x="2" y="12.8" width="9.2" height="9.2" rx="1.4" fill="url(#paneLogoGrad)" />
      <rect x="12.8" y="12.8" width="9.2" height="9.2" rx="1.4" fill="url(#paneLogoGrad)" />
    </svg>
  );
}

function DesktopAppTileIcon({
  appId,
  size = 'desktop',
}: {
  appId: PaneAppId;
  size?: 'desktop' | 'start' | 'taskbar';
}) {
  const meta = APP_META[appId];
  const boxCls =
    size === 'desktop'
      ? 'w-14 h-14 rounded-2xl border shadow-[0_6px_14px_rgba(7,26,64,0.34)]'
      : size === 'start'
      ? 'w-9 h-9 rounded-xl border shadow-sm'
      : 'w-7 h-7 rounded-lg border shadow-xs';
  const iconCls =
    size === 'desktop' ? 'w-8 h-8' : size === 'start' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div
      className={`${boxCls} bg-gradient-to-br ${meta.bgClass} flex items-center justify-center shrink-0`}
    >
      {meta.renderBadgeIcon(iconCls)}
    </div>
  );
}

export function PaneOsDesktop({
  build,
  metrics,
  software,
  sandboxFree = false,
  keyboardConnected = true,
  mouseConnected = true,
  uiScale = 'large',
  onChangeUiScale,
  looseParts = [],
  onSellLoosePart,
  onUpdateSoftware,
  onInstallPartFromShop,
  onInstallPartsFromShop,
  onOrderDeliveryFromShop,
  onTriggerCrash,
  onReboot,
  onEnterBios,
  onPowerOff,
  internetStatus,
  wifiEnabled,
  onToggleWifi,
  onChangeIspPlan,
  onUnlockAchievement,
  unlockedAchievements,
  achievementProgress,
  renderSharedApp,
}: PaneOsDesktopProps) {
  const [windows, setWindows] = useState<OpenWin[]>([]);
  const [zTop, setZTop] = useState(11);
  const [startOpen, setStartOpen] = useState(false);
  const [startSearch, setStartSearch] = useState('');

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

  // Driver installer & Task Manager state
  const [installingDriver, setInstallingDriver] = useState<string | null>(null);
  const [driverProgress, setDriverProgress] = useState(0);
  const [endedDaemons, setEndedDaemons] = useState<string[]>([]);
  const driverIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (driverIntervalRef.current !== null) {
        window.clearInterval(driverIntervalRef.current);
      }
    };
  }, []);

  const openApp = (id: PaneAppId) => {
    setStartOpen(false);
    setStartSearch('');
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

  // Light Bloom wallpaper by default; supports cobalt / dark-amber theme options
  const wallpaperStyle =
    software.paneWallpaper === 'amber-grid'
      ? {
          background:
            'radial-gradient(circle at 70% 25%, rgba(245,158,11,0.26), #0d1320 68%)',
        }
      : software.paneWallpaper === 'cobalt'
      ? {
          background:
            'radial-gradient(circle at 30% 25%, rgba(56,189,248,0.34), #081530 70%)',
        }
      : {
          backgroundImage: "url('/pane-bloom-wallpaper.svg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: '#c9daf0',
        };

  const topFocusedWinId = useMemo(() => {
    const visible = windows.filter((w) => !w.minimized);
    if (visible.length === 0) return null;
    return visible.reduce((a, b) => (b.z > a.z ? b : a)).id;
  }, [windows]);

  const taskbarApps = useMemo(() => {
    const set = new Set<PaneAppId>(PINNED_TASKBAR_APPS);
    for (const w of windows) {
      set.add(w.id);
    }
    return Array.from(set);
  }, [windows]);

  const filteredStartApps = useMemo(() => {
    const q = startSearch.trim().toLowerCase();
    const all = Object.keys(APP_META) as PaneAppId[];
    if (!q) return all;
    return all.filter((id) => APP_META[id].title.toLowerCase().includes(q));
  }, [startSearch]);

  const handleInstallDriver = (
    key: keyof SystemSoftwareState['drivers'] | 'all',
  ) => {
    if (!internetStatus.connected || installingDriver) return;
    if (driverIntervalRef.current !== null) {
      window.clearInterval(driverIntervalRef.current);
    }
    setInstallingDriver(key);
    setDriverProgress(5);
    const speedStep = Math.max(5, Math.min(36, internetStatus.speedMbps * 0.14));
    driverIntervalRef.current = window.setInterval(() => {
      setDriverProgress((prev) => {
        const next = Math.min(100, prev + (key === 'all' ? speedStep * 0.65 : speedStep));
        if (next >= 100) {
          if (driverIntervalRef.current !== null) {
            window.clearInterval(driverIntervalRef.current);
            driverIntervalRef.current = null;
          }
          onUpdateSoftware((sw) => {
            const nextDrivers =
              key === 'all'
                ? { chipset: true, gpu: true, audio: true, network: true }
                : { ...sw.drivers, [key]: true };
            if (Object.values(nextDrivers).every(Boolean)) {
              onUnlockAchievement('driver_pro');
            }
            return {
              ...sw,
              drivers: nextDrivers,
            };
          });
          setInstallingDriver(null);
          return 0;
        }
        return next;
      });
    }, 120);
  };

  const handleRemoveMalware = (id: string, filePath?: string) => {
    onUnlockAchievement('ransomware_rescuer');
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
        id === 'forgeplay' ||
        id === 'hwmonitor' ||
        id === 'stress' ||
        id === 'diskmgr' ||
        id === 'rgb' ||
        id === 'fans' ||
        id === 'miner') &&
      renderSharedApp
    ) {
      return renderSharedApp(id);
    }

    if (id === 'forgetube') {
      return <ForgeTubeApp />;
    }

    if (id === 'speedtest') {
      return (
        <SpeedTestApp
          internetStatus={internetStatus}
          onUnlockAchievement={onUnlockAchievement}
        />
      );
    }

    if (id === 'network') {
      return (
        <NetworkSettingsApp
          internetStatus={internetStatus}
          wifiEnabled={wifiEnabled}
          onToggleWifi={onToggleWifi}
          onChangeIspPlan={onChangeIspPlan}
          onUnlockAchievement={onUnlockAchievement}
        />
      );
    }

    if (id === 'achievements') {
      return (
        <AchievementsModal
          isOpen={true}
          onClose={() => closeWin('achievements')}
          unlockedIds={unlockedAchievements}
          progressMap={achievementProgress}
          embedded
        />
      );
    }

    if (id === 'explorer') {
      const entries = Object.values(currentDir.children ?? {});
      return (
        <div className="h-full flex flex-col text-sm">
          <div className="bg-[#121826] border-b border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 font-mono-tabular">
              <button
                type="button"
                disabled={explorerPath.length === 0}
                onClick={() => {
                  setExplorerPath((p) => p.slice(0, -1));
                  setSelectedFile(null);
                }}
                className="min-h-[38px] px-3 py-1 bg-slate-800 disabled:opacity-35 rounded-md text-slate-200 font-semibold cursor-pointer"
              >
                Up
              </button>
              <span className="text-slate-300 text-xs">
                C:\{explorerPath.join('\\')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExplorerPath(['home', 'builder', 'Desktop'])}
                className="min-h-[38px] px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-md text-xs font-medium cursor-pointer"
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() =>
                  setExplorerPath(['home', 'builder', 'Downloads'])
                }
                className="min-h-[38px] px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-md text-xs font-medium cursor-pointer"
              >
                Downloads
              </button>
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 @md:grid-cols-2 min-h-0 overflow-y-auto rig-scroll">
            <div className="p-3 space-y-1.5 border-b @md:border-b-0 @md:border-r border-white/10 overflow-y-auto">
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
                      onUnlockAchievement('file_inspector');
                    }
                  }}
                  className={`w-full min-h-[42px] text-left px-3 py-2 rounded-md flex items-center justify-between cursor-pointer ${
                    selectedFile?.name === entry.name
                      ? 'bg-sky-500/25 text-white'
                      : 'hover:bg-white/8 text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Folder
                      className={`w-4 h-4 shrink-0 ${
                        entry.type === 'dir'
                          ? 'text-amber-400'
                          : entry.malware
                          ? 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{entry.name}</span>
                  </span>
                  <span className="font-mono-tabular text-xs text-slate-400 shrink-0 ml-2">
                    {entry.type === 'dir'
                      ? 'DIR'
                      : `${entry.sizeBytes ?? 128} B`}
                  </span>
                </button>
              ))}
            </div>

            <div className="p-3 bg-[#0a0f18] space-y-2.5 overflow-y-auto">
              {selectedFile ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">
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
                        className="min-h-[38px] px-3 py-1 bg-rose-500 hover:bg-rose-400 text-white rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Threat</span>
                      </button>
                    )}
                  </div>
                  <pre className="p-3 bg-[#070b12] border border-white/10 rounded-md text-xs font-mono-tabular text-slate-300 whitespace-pre-wrap break-words">
                    {selectedFile.content ?? 'Binary file'}
                  </pre>
                </>
              ) : (
                <div className="text-slate-400 text-sm">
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
        <div className="p-4 space-y-3 text-sm">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
              <div className="text-xs text-slate-400">CPU Load</div>
              <div
                className={`text-base font-bold font-mono-tabular ${
                  cpuMalwarePct > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {baseCpuPct}%
              </div>
            </div>
            <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
              <div className="text-xs text-slate-400">Memory</div>
              <div className="text-base font-bold font-mono-tabular text-sky-300">
                {usedRam} / {ramGb} GB
              </div>
            </div>
            <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
              <div className="text-xs text-slate-400">Power Plan</div>
              <div className="text-base font-bold text-amber-300 capitalize">
                {software.powerPlan}
              </div>
            </div>
          </div>

          <div className="border border-white/10 rounded overflow-hidden text-xs">
            <div className="bg-[#141c2e] px-3 py-2 font-semibold text-slate-300 flex justify-between">
              <span>Process Name</span>
              <span>CPU / Action</span>
            </div>
            <div className="divide-y divide-white/5">
              {software.malware.map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2 flex items-center justify-between gap-2 bg-rose-500/10"
                >
                  <div>
                    <div className="font-semibold text-rose-300">
                      {m.processName}
                    </div>
                    <div className="text-xs text-rose-200/70 font-mono-tabular">
                      Unsigned miner · {m.filePath}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-rose-300">
                      {m.cpuPenaltyPct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMalware(m.id, m.filePath)}
                      className="min-h-[38px] px-3 py-1 bg-rose-500 hover:bg-rose-400 text-white rounded text-xs font-semibold cursor-pointer"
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
              ]
                .filter((proc) => !endedDaemons.includes(proc.name))
                .map((proc) => (
                  <div
                    key={proc.name}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-slate-300"
                  >
                    <span className="truncate">{proc.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-tabular text-slate-400">
                        {proc.cpu}
                      </span>
                      {proc.name !== 'System Kernel (rigforge.nt)' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEndedDaemons((prev) => [...prev, proc.name]);
                            onUnlockAchievement('task_master');
                          }}
                          className="min-h-[30px] px-2.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[11px] font-semibold cursor-pointer"
                        >
                          End Task
                        </button>
                      )}
                    </div>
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
        <div className="p-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white">
              Installed Hardware Devices
            </span>
            {missingDriverCount > 0 && (
              <button
                type="button"
                onClick={() => openApp('drivers')}
                className="min-h-[40px] px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer"
              >
                Fix {missingDriverCount} Missing Drivers
              </button>
            )}
          </div>
          <div className="space-y-2">
            {devices.map((d) => (
              <div
                key={d.cat}
                className="p-3 bg-[#121928] border border-white/10 rounded-lg flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs text-slate-400">{d.cat}</div>
                  <div className="font-medium text-white text-sm">{d.name}</div>
                </div>
                {d.ok ? (
                  <span className="text-emerald-400 flex items-center gap-1 text-xs shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Working</span>
                  </span>
                ) : (
                  <span className="text-amber-300 flex items-center gap-1 text-xs shrink-0">
                    <AlertTriangle className="w-4 h-4" />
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
        <div className="p-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-white text-base">
                RigForge Driver Installer
              </div>
              <div className="text-slate-400 text-xs">
                {missingDriverCount === 0
                  ? 'All hardware drivers are verified and up to date.'
                  : `${missingDriverCount} driver package(s) need installation.`}
              </div>
            </div>
            {missingDriverCount > 0 && (
              <button
                type="button"
                disabled={!internetStatus.connected || installingDriver !== null}
                onClick={() => handleInstallDriver('all')}
                className="min-h-[42px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold rounded-lg cursor-pointer"
              >
                {installingDriver === 'all'
                  ? `Downloading ${Math.round(driverProgress)}%`
                  : 'Install All Missing'}
              </button>
            )}
          </div>

          {!internetStatus.connected && missingDriverCount > 0 && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/35 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-rose-200">
                <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  Offline ({internetStatus.reason}). Connect internet to download drivers.
                </span>
              </div>
              <button
                type="button"
                onClick={() => openApp('network')}
                className="min-h-[34px] px-3 py-1 bg-rose-500 hover:bg-rose-400 text-white font-semibold rounded-md cursor-pointer"
              >
                Network Settings
              </button>
            </div>
          )}

          {installingDriver && (
            <div className="p-2.5 bg-[#121928] border border-sky-400/30 rounded-lg space-y-1.5">
              <div className="flex justify-between text-xs font-mono-tabular">
                <span className="text-sky-300 font-semibold">
                  Downloading package ({internetStatus.speedMbps} Mbps)...
                </span>
                <span className="text-white">{Math.round(driverProgress)}%</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${driverProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {driverItems.map((item) => {
              const installed = software.drivers[item.key];
              const busy =
                installingDriver === item.key || installingDriver === 'all';
              return (
                <div
                  key={item.key}
                  className="p-3 bg-[#121928] border border-white/10 rounded-lg flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-400">
                      {item.desc}
                    </div>
                  </div>
                  {installed ? (
                    <span className="text-emerald-400 font-semibold shrink-0 text-xs">
                      Installed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!internetStatus.connected || installingDriver !== null}
                      onClick={() => handleInstallDriver(item.key)}
                      className="min-h-[42px] px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold rounded-lg shrink-0 cursor-pointer"
                    >
                      {busy ? `${Math.round(driverProgress)}%` : 'Download'}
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
        <div className="h-full flex flex-col text-sm">
          {/* Browser Tabs + Address Bar */}
          <div className="bg-[#121826] border-b border-white/10 p-2 space-y-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBrowserTab('shop')}
                className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  browserTab === 'shop'
                    ? 'bg-sky-500/20 text-white border border-sky-400/40'
                    : 'bg-[#0b0f18] text-slate-400'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
                <span>RigForge Shop</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowserTab('drivers')}
                className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  browserTab === 'drivers'
                    ? 'bg-sky-500/20 text-white border border-sky-400/40'
                    : 'bg-[#0b0f18] text-slate-400'
                }`}
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Driver Portal</span>
              </button>
              <button
                type="button"
                onClick={() => setBrowserTab('defender')}
                className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  browserTab === 'defender'
                    ? 'bg-sky-500/20 text-white border border-sky-400/40'
                    : 'bg-[#0b0f18] text-slate-400'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                <span>ForgeDefender</span>
              </button>
            </div>
            <div className="px-2.5 py-1 bg-[#080c14] border border-white/10 rounded font-mono-tabular text-xs text-slate-400 truncate">
              https://rigforge.store/
              {browserTab === 'shop'
                ? 'hardware-catalog'
                : browserTab === 'drivers'
                ? 'support/drivers'
                : 'security/scanner'}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {!internetStatus.connected && browserTab !== 'defender' ? (
              <div className="h-full flex items-center justify-center p-5 bg-[#0b101d]">
                <div className="max-w-sm w-full p-5 bg-[#121928] border border-rose-500/35 rounded-xl text-center space-y-3">
                  <WifiOff className="w-10 h-10 text-rose-400 mx-auto" />
                  <div className="font-bold text-white text-base">
                    No Internet Connection
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {internetStatus.reason}
                  </p>
                  <p className="text-[11px] text-amber-300">
                    Tip: Your Phone still works on 5G Mobile Data if you need to order a Router or parts!
                  </p>
                  <button
                    type="button"
                    onClick={() => openApp('network')}
                    className="min-h-[42px] px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer"
                  >
                    Open Network Settings
                  </button>
                </div>
              </div>
            ) : browserTab === 'shop' ? (
              <RigForgePartsShop
                build={build}
                onInstallPart={onInstallPartFromShop}
                onInstallParts={onInstallPartsFromShop}
                onOrderDelivery={onOrderDeliveryFromShop}
                sandboxFree={sandboxFree}
                looseParts={looseParts}
                onSellLoosePart={onSellLoosePart}
                compact
              />
            ) : (
              <div className="h-full overflow-y-auto p-3.5 space-y-3 rig-scroll">
                {browserTab === 'drivers' && (
                  <div className="p-4 bg-[#121928] border border-white/10 rounded-lg space-y-3">
                    <div className="font-bold text-white text-base">
                      Official RigForge Driver Center
                    </div>
                    <p className="text-slate-300 text-xs">
                      Keep your Chipset and GPU drivers updated for peak ForgeMark
                      performance.
                    </p>
                    <button
                      type="button"
                      onClick={() => openApp('drivers')}
                      className="min-h-[44px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg cursor-pointer"
                    >
                      Open Driver Installer Utility
                    </button>
                  </div>
                )}

                {browserTab === 'defender' && (
                  <div className="p-4 bg-[#121928] border border-white/10 rounded-lg space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-base">
                        ForgeDefender Threat Scanner
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          software.malware.length === 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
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
                            className="p-3 bg-rose-500/15 border border-rose-400/35 rounded-lg flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-rose-200 truncate">
                                {m.processName}
                              </div>
                              <div className="text-xs text-rose-300/80 font-mono-tabular truncate">
                                {m.filePath}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveMalware(m.id, m.filePath)}
                              className="min-h-[42px] px-3.5 py-1.5 bg-rose-500 hover:bg-rose-400 text-white font-semibold rounded-lg cursor-pointer shrink-0"
                            >
                              Quarantine
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 text-xs">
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
      <div className="p-4 space-y-4 text-sm">
        {onChangeUiScale && (
          <div className="space-y-2">
            <div className="font-semibold text-white">Monitor UI Size</div>
            <div className="grid grid-cols-3 gap-2">
              {MONITOR_UI_SCALE_ORDER.map((scaleOpt) => (
                <button
                  key={scaleOpt}
                  type="button"
                  onClick={() => onChangeUiScale(scaleOpt)}
                  className={`min-h-[44px] px-3 py-2 rounded-lg border text-center font-semibold cursor-pointer ${
                    uiScale === scaleOpt
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#121928] border-white/10 text-slate-200 hover:border-white/25'
                  }`}
                >
                  {MONITOR_UI_SCALE_LABELS[scaleOpt]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="font-semibold text-white">Desktop Theme</div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'obsidian', label: 'Bloom Light' },
                { id: 'cobalt', label: 'Cobalt Dark' },
                { id: 'amber-grid', label: 'RigForge Amber' },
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
                className={`min-h-[44px] p-2.5 rounded-lg border text-left cursor-pointer ${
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
                { id: 'balanced', label: 'Balanced (Quiet)' },
                { id: 'high-performance', label: 'High Performance' },
              ] as const
            ).map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() =>
                  onUpdateSoftware((prev) => ({ ...prev, powerPlan: plan.id }))
                }
                className={`min-h-[44px] p-2.5 rounded-lg border text-left cursor-pointer ${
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

        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg space-y-1">
          <div className="font-semibold text-white">Display Output</div>
          <div className="text-slate-300 font-mono-tabular text-xs">
            {monitor
              ? `${monitor.brand} ${monitor.name} · 2560×1440 @ ${monitor.refreshHz}Hz (${monitor.panelType})`
              : 'Generic Display'}
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-slate-300 text-xs">
            Simulate Kernel / Driver Fault Screen
          </span>
          <button
            type="button"
            onClick={() =>
              onTriggerCrash('MANUAL_KERNEL_DIAGNOSTIC_TEST')
            }
            className="min-h-[44px] px-4 py-2 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 rounded-lg text-rose-200 font-semibold cursor-pointer"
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
      style={wallpaperStyle}
    >
      {/* Missing Mouse USB Cable Intercept Overlay */}
      {!mouseConnected && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute inset-0 z-50 bg-slate-950/65 backdrop-blur-[1px] flex items-center justify-center p-4 pointer-events-auto"
        >
          <div className="max-w-xs bg-[#101726] border border-amber-400/50 rounded-xl p-4 text-center space-y-1.5 shadow-2xl">
            <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
            <div className="text-sm font-bold text-white">
              Mouse USB Unplugged
            </div>
            <div className="text-xs text-slate-300">
              Plug the Mouse USB-A cable into the Motherboard Rear USB-MSE port
              in Build Orbit to control the OS cursor.
            </div>
          </div>
        </div>
      )}

      {/* Desktop Area (Click empty area to close Start Menu) */}
      <div
        className="flex-1 relative overflow-hidden"
        onClick={(e) => {
          if (e.target === e.currentTarget && startOpen) {
            setStartOpen(false);
          }
        }}
      >
        {/* Windows-11 Left-Column Desktop Icon Flow with Large Crisp Icons */}
        <div className="h-full p-2.5 overflow-auto rig-scroll grid grid-flow-col grid-rows-3 @lg:grid-rows-4 auto-cols-[minmax(92px,104px)] gap-1.5 content-start items-start">
          {(Object.keys(APP_META) as PaneAppId[]).map((appId) => (
            <button
              key={appId}
              type="button"
              onClick={() => openApp(appId)}
              className="w-full min-h-[78px] px-1.5 py-1.5 rounded-xl hover:bg-white/35 active:bg-white/50 flex flex-col items-center justify-start gap-1 text-center transition-colors cursor-pointer"
            >
              <DesktopAppTileIcon appId={appId} size="desktop" />
              <span className="text-xs font-semibold leading-tight text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_2px_rgba(0,0,0,0.85)] break-words">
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
            icon={APP_META[w.id].windowIcon}
            zIndex={w.z}
            minimized={w.minimized}
            initialX={12 + (idx % 3) * 16}
            initialY={8 + (idx % 3) * 14}
            widthClass="w-[min(480px,calc(100%-24px))]"
            heightClass="h-[min(320px,calc(100%-16px))]"
            accent="pane"
            onFocus={focusWin}
            onMinimize={toggleMinimize}
            onClose={closeWin}
          >
            {renderWindowBody(w.id)}
          </WindowFrame>
        ))}

        {/* Light Frosted Centered Start Menu Popover */}
        {startOpen && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-50 w-[min(95%,420px)] bg-[#f4f7fc]/96 backdrop-blur-xl border border-slate-900/15 rounded-2xl shadow-2xl p-3.5 space-y-3 text-slate-900">
            <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-full px-3 min-h-[40px]">
              <Search className="w-4 h-4 text-sky-600 shrink-0" />
              <input
                type="search"
                value={startSearch}
                onChange={(e) => setStartSearch(e.target.value)}
                placeholder="Search Pane OS apps & settings..."
                className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 @sm:grid-cols-4 gap-1.5 max-h-52 overflow-y-auto rig-scroll">
              {filteredStartApps.map((appId) => (
                <button
                  key={appId}
                  type="button"
                  onClick={() => openApp(appId)}
                  className="min-h-[68px] px-1.5 py-2 rounded-xl hover:bg-white active:bg-sky-50 border border-transparent hover:border-slate-200 flex flex-col items-center justify-start gap-1 text-center cursor-pointer transition-colors"
                >
                  <DesktopAppTileIcon appId={appId} size="start" />
                  <span className="text-[11px] font-semibold leading-tight text-slate-800 break-words">
                    {APP_META[appId].title}
                  </span>
                </button>
              ))}
            </div>

            <div className="pt-2.5 border-t border-slate-900/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-700">
                <PaneWindowLogo className="w-4 h-4" />
                <span>Pane OS 12</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onEnterBios}
                  className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-800 font-semibold cursor-pointer"
                >
                  BIOS
                </button>
                <button
                  type="button"
                  onClick={onReboot}
                  className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-800 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reboot</span>
                </button>
                <button
                  type="button"
                  onClick={onPowerOff}
                  className="min-h-[40px] px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Off</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Centered Frosted Light Taskbar (Windows 11 Style) */}
      <div className="min-h-[48px] bg-[#edf3fa]/88 backdrop-blur-md border-t border-slate-900/12 px-2.5 py-1 flex items-center justify-between gap-2 text-xs text-slate-900 shrink-0">
        {/* Left Weather/Temp Readout */}
        <button
          type="button"
          onClick={() => openApp('hwmonitor')}
          title="Open Hardware Monitor"
          className="hidden @md:flex items-center gap-1.5 min-h-[38px] px-2 rounded-lg hover:bg-white/70 text-slate-700 font-semibold font-mono-tabular shrink-0 cursor-pointer"
        >
          <Cpu className="w-4 h-4 text-sky-600" />
          <span>{metrics.cpuTempIdleC}°C</span>
        </button>

        {/* Centered Windows Start, Search & App Icons */}
        <div className="flex-1 flex items-center justify-center gap-1.5 overflow-x-auto rig-scroll min-w-0">
          <button
            type="button"
            onClick={() => {
              setStartOpen((s) => !s);
              setStartSearch('');
            }}
            title="Start"
            aria-label="Start Menu"
            className={`min-w-[42px] min-h-[40px] px-2 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              startOpen
                ? 'bg-white shadow-xs ring-1 ring-slate-900/10'
                : 'hover:bg-white/75'
            }`}
          >
            <PaneWindowLogo className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => {
              setStartOpen(true);
              setStartSearch('');
            }}
            title="Search Apps"
            aria-label="Search Apps"
            className="min-w-[40px] min-h-[40px] px-2 rounded-lg hover:bg-white/75 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>

          {taskbarApps.map((appId) => {
            const win = windows.find((w) => w.id === appId);
            const isOpen = Boolean(win);
            const isFocused = win && !win.minimized && topFocusedWinId === appId;

            return (
              <button
                key={appId}
                type="button"
                title={APP_META[appId].title}
                aria-label={APP_META[appId].title}
                onClick={() => {
                  if (!win) {
                    openApp(appId);
                  } else if (win.minimized) {
                    toggleMinimize(appId);
                    focusWin(appId);
                  } else if (isFocused) {
                    toggleMinimize(appId);
                  } else {
                    focusWin(appId);
                  }
                }}
                className={`relative min-w-[42px] min-h-[40px] px-1.5 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isFocused
                    ? 'bg-white/90 shadow-xs ring-1 ring-slate-900/10'
                    : isOpen
                    ? 'bg-white/55 hover:bg-white/80'
                    : 'hover:bg-white/75'
                }`}
              >
                <DesktopAppTileIcon appId={appId} size="taskbar" />
                {isOpen && (
                  <span
                    className={`absolute bottom-0.5 rounded-full transition-all ${
                      isFocused
                        ? 'w-4 h-[3px] bg-sky-600'
                        : 'w-2 h-[3px] bg-slate-500'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right System Tray */}
        <div className="flex items-center gap-1.5 shrink-0 font-mono-tabular">
          {missingDriverCount > 0 && (
            <button
              type="button"
              onClick={() => openApp('drivers')}
              title={`${missingDriverCount} Missing Drivers`}
              className="min-h-[38px] px-2 bg-amber-500/20 border border-amber-600/35 rounded-lg text-amber-900 font-bold flex items-center gap-1 cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              <span>{missingDriverCount}</span>
            </button>
          )}
          {software.malware.length > 0 && (
            <button
              type="button"
              onClick={() => openApp('taskmgr')}
              title={`${software.malware.length} Malware Threats`}
              className="min-h-[38px] px-2 bg-rose-500/20 border border-rose-600/35 rounded-lg text-rose-900 font-bold flex items-center gap-1 cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-rose-700" />
              <span>{software.malware.length}</span>
            </button>
          )}
          {!keyboardConnected && (
            <span className="text-amber-800 font-semibold flex items-center gap-1 text-xs">
              <AlertTriangle className="w-4 h-4" />
              <span>No KB</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => openApp('network')}
            title={
              internetStatus.connected
                ? `Online (${internetStatus.speedMbps} Mbps · ${internetStatus.via.toUpperCase()})`
                : `Offline (${internetStatus.reason})`
            }
            className={`min-h-[38px] px-2 rounded-lg hover:bg-white/75 flex items-center gap-1 cursor-pointer ${
              internetStatus.connected ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {internetStatus.connected ? (
              <Wifi className="w-4 h-4" />
            ) : (
              <WifiOff className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => openApp('settings')}
            title="Pane Settings & Quick Tray"
            className="min-h-[38px] px-2 rounded-lg hover:bg-white/75 flex items-center gap-2 text-slate-800 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 hidden @sm:block text-slate-700" />
            <div className="text-[11px] leading-tight text-right font-semibold">
              <div>11:31 AM</div>
              <div className="text-[10px] text-slate-600">RigForge</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
