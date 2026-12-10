import {
  AlertTriangle,
  Coins,
  Cpu,
  Fan,
  Flame,
  Folder,
  Gamepad2,
  Gauge,
  HardDrive,
  Info,
  MousePointer2,
  Palette,
  Power,
  RotateCcw,
  Settings,
  Terminal,
  Trash2,
} from 'lucide-react';
import { ReactNode, useMemo, useState } from 'react';
import {
  BiosSettings,
  BuildMetrics,
  InstalledBuild,
  MONITOR_UI_SCALE_LABELS,
  MONITOR_UI_SCALE_ORDER,
  MonitorUiScale,
  SystemSoftwareState,
  VfsNode,
} from '../../types/hardware';
import { TuxTerminal } from './TuxTerminal';
import { WindowFrame } from './WindowFrame';

export type TuxAppId =
  | 'terminal'
  | 'files'
  | 'sysinfo'
  | 'forgemark'
  | 'forgeplay'
  | 'hwmonitor'
  | 'stress'
  | 'diskmgr'
  | 'rgb'
  | 'fans'
  | 'miner'
  | 'settings';

interface OpenTuxWin {
  id: TuxAppId;
  minimized: boolean;
  z: number;
}

interface TuxLabDesktopProps {
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  software: SystemSoftwareState;
  keyboardConnected?: boolean;
  mouseConnected?: boolean;
  uiScale?: MonitorUiScale;
  onChangeUiScale?: (scale: MonitorUiScale) => void;
  onUpdateSoftware: (
    updater: (prev: SystemSoftwareState) => SystemSoftwareState,
  ) => void;
  onReboot: () => void;
  onEnterBios: () => void;
  onPowerOff: () => void;
  onUnlockAchievement?: (id: string) => void;
  renderSharedApp?: (appId: TuxAppId) => ReactNode;
}

const TUX_APP_META: Record<TuxAppId, { title: string; icon: ReactNode }> = {
  terminal: {
    title: 'Terminal',
    icon: <Terminal className="w-5 h-5 text-orange-400" />,
  },
  files: {
    title: 'Files (VFS)',
    icon: <Folder className="w-5 h-5 text-amber-400" />,
  },
  sysinfo: {
    title: 'System Info',
    icon: <Info className="w-5 h-5 text-sky-400" />,
  },
  forgemark: {
    title: 'ForgeMark',
    icon: <Gauge className="w-5 h-5 text-amber-400" />,
  },
  forgeplay: {
    title: 'ForgePlay',
    icon: <Gamepad2 className="w-5 h-5 text-amber-400" />,
  },
  hwmonitor: {
    title: 'Hardware Monitor',
    icon: <Cpu className="w-5 h-5 text-emerald-400" />,
  },
  stress: {
    title: 'Stress Test',
    icon: <Flame className="w-5 h-5 text-rose-400" />,
  },
  diskmgr: {
    title: 'Disk Manager',
    icon: <HardDrive className="w-5 h-5 text-sky-400" />,
  },
  rgb: {
    title: 'RGB Control',
    icon: <Palette className="w-5 h-5 text-purple-400" />,
  },
  fans: {
    title: 'Fan Control',
    icon: <Fan className="w-5 h-5 text-cyan-400" />,
  },
  miner: {
    title: 'BTC Miner',
    icon: <Coins className="w-5 h-5 text-yellow-400" />,
  },
  settings: {
    title: 'Tux Settings',
    icon: <Settings className="w-5 h-5 text-slate-300" />,
  },
};

export function TuxLabDesktop({
  build,
  metrics,
  bios,
  software,
  keyboardConnected = true,
  mouseConnected = true,
  uiScale = 'large',
  onChangeUiScale,
  onUpdateSoftware,
  onReboot,
  onEnterBios,
  onPowerOff,
  onUnlockAchievement,
  renderSharedApp,
}: TuxLabDesktopProps) {
  const [windows, setWindows] = useState<OpenTuxWin[]>([]);
  const [zTop, setZTop] = useState(11);
  const [menuOpen, setMenuOpen] = useState(false);

  // Interactive VFS browser state
  const [vfsPath, setVfsPath] = useState<string[]>(['home', 'builder']);
  const [selectedFile, setSelectedFile] = useState<VfsNode | null>(null);

  const currentVfsDir = useMemo(() => {
    let node: VfsNode = software.vfs;
    for (const seg of vfsPath) {
      if (node.children?.[seg]?.type === 'dir') {
        node = node.children[seg];
      }
    }
    return node;
  }, [software.vfs, vfsPath]);

  const removeVfsMalware = (filePath: string) => {
    onUnlockAchievement?.('ransomware_rescuer');
    onUpdateSoftware((prev) => {
      const clone = structuredClone(prev.vfs) as VfsNode;
      const parts = filePath.split('/').filter(Boolean);
      const fileName = parts.pop();
      let cur: VfsNode | undefined = clone;
      for (const seg of parts) {
        cur = cur?.children?.[seg];
      }
      if (cur?.children && fileName) {
        delete cur.children[fileName];
      }
      return {
        ...prev,
        vfs: clone,
        malware: prev.malware.filter((m) => m.filePath !== filePath),
      };
    });
  };

  const openApp = (id: TuxAppId) => {
    setMenuOpen(false);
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

  const renderWindowBody = (id: TuxAppId) => {
    if (id === 'terminal') {
      return (
        <TuxTerminal
          build={build}
          metrics={metrics}
          bios={bios}
          software={software}
          keyboardConnected={keyboardConnected}
          onUpdateSoftware={onUpdateSoftware}
        />
      );
    }

    if (id === 'files') {
      const entries = Object.values(currentVfsDir.children ?? {});
      const currentFullPath = `/${vfsPath.join('/')}`;
      return (
        <div className="h-full flex flex-col text-xs">
          <div className="bg-[#181522] border-b border-white/10 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono-tabular">
              <button
                type="button"
                disabled={vfsPath.length === 0}
                onClick={() => {
                  setVfsPath((p) => p.slice(0, -1));
                  setSelectedFile(null);
                }}
                className="px-2 py-0.5 bg-slate-800 disabled:opacity-35 rounded text-slate-200 cursor-pointer"
              >
                Up
              </button>
              <span className="text-orange-300 font-semibold">
                {currentFullPath}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setVfsPath(['home', 'builder']);
                  setSelectedFile(null);
                }}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
              >
                ~
              </button>
              <button
                type="button"
                onClick={() => {
                  setVfsPath([]);
                  setSelectedFile(null);
                }}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
              >
                /
              </button>
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 min-h-0">
            <div className="p-2.5 space-y-1 border-r border-white/10 overflow-y-auto rig-scroll">
              {entries.map((node) => (
                <button
                  key={node.name}
                  type="button"
                  onClick={() => {
                    if (node.type === 'dir') {
                      setVfsPath((p) => [...p, node.name]);
                      setSelectedFile(null);
                    } else {
                      setSelectedFile(node);
                      onUnlockAchievement?.('file_inspector');
                    }
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between cursor-pointer ${
                    selectedFile?.name === node.name
                      ? 'bg-orange-500/20 text-white'
                      : 'hover:bg-white/5 text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Folder
                      className={`w-3.5 h-3.5 shrink-0 ${
                        node.type === 'dir'
                          ? 'text-amber-400'
                          : node.malware
                          ? 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{node.name}</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                    {node.type === 'dir'
                      ? `${Object.keys(node.children ?? {}).length} items`
                      : `${node.sizeBytes ?? 0} B`}
                  </span>
                </button>
              ))}
            </div>

            <div className="p-3 bg-[#0c0e16] space-y-2 overflow-y-auto rig-scroll">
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
                          const targetPath =
                            vfsPath.length > 0
                              ? `/${vfsPath.join('/')}/${selectedFile.name}`
                              : `/${selectedFile.name}`;
                          removeVfsMalware(targetPath);
                          setSelectedFile(null);
                        }}
                        className="px-2 py-1 bg-rose-500 hover:bg-rose-400 text-white rounded text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <pre className="p-2 bg-[#07090f] border border-white/10 rounded text-[11px] font-mono-tabular text-slate-300 whitespace-pre-wrap break-words">
                    {selectedFile.content ?? '(empty file)'}
                  </pre>
                </>
              ) : (
                <div className="text-slate-500">
                  Select a folder to open or a file to inspect.
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (id === 'settings') {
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
                        ? 'bg-orange-500 text-slate-950 border-orange-400'
                        : 'bg-[#1a1726] border-white/10 text-slate-200 hover:border-white/25'
                    }`}
                  >
                    {MONITOR_UI_SCALE_LABELS[scaleOpt]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="font-semibold text-white">Power Governor</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'balanced', label: 'Schedutil (Balanced)' },
                  { id: 'high-performance', label: 'Performance (+Boost)' },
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
                      ? 'bg-orange-500/25 border-orange-400 text-white'
                      : 'bg-[#1a1726] border-white/10 text-slate-300'
                  }`}
                >
                  {plan.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onEnterBios}
              className="min-h-[42px] px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 font-semibold cursor-pointer"
            >
              UEFI BIOS
            </button>
            <button
              type="button"
              onClick={onReboot}
              className="min-h-[42px] px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 font-semibold cursor-pointer"
            >
              Reboot System
            </button>
            <button
              type="button"
              onClick={onPowerOff}
              className="min-h-[42px] px-4 py-2 bg-rose-500/20 hover:bg-rose-500/35 rounded-lg text-rose-200 font-semibold cursor-pointer"
            >
              Power Off
            </button>
          </div>
        </div>
      );
    }

    if (renderSharedApp) {
      return renderSharedApp(id);
    }

    return null;
  };

  return (
    <div
      className="w-full h-full flex flex-col select-none overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 65% 30%, rgba(249,115,22,0.22), #120d1a 60%, #090b10 100%)',
      }}
    >
      {/* Top GNOME-style Status Bar */}
      <div className="min-h-[44px] bg-[#0c0a12] border-b border-white/10 px-2.5 py-1 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMenuOpen((m) => !m)}
            className="min-h-[38px] px-3 py-1 rounded-lg bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/35 text-orange-200 font-bold text-sm cursor-pointer shrink-0"
          >
            Apps
          </button>
          <span className="text-slate-200 font-semibold truncate">
            Tux Lab 24.04
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono-tabular text-xs text-slate-200 shrink-0">
          {!keyboardConnected && (
            <span className="text-amber-300 flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" />
              <span>No KB</span>
            </span>
          )}
          <span className="hidden @md:inline">{metrics.cpuTempIdleC}°C</span>
          <span className="hidden @lg:inline">{metrics.fanRpm} RPM</span>
          <button
            type="button"
            onClick={onEnterBios}
            className="min-h-[38px] px-2.5 rounded-md bg-white/6 hover:bg-white/15 font-sans font-semibold cursor-pointer"
          >
            BIOS
          </button>
          <button
            type="button"
            onClick={onReboot}
            className="min-h-[38px] px-2.5 rounded-md bg-white/6 hover:bg-white/15 flex items-center gap-1 font-sans font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reboot</span>
          </button>
          <button
            type="button"
            onClick={onPowerOff}
            title="Power Off"
            className="min-h-[38px] min-w-[38px] px-2.5 rounded-md bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 flex items-center justify-center cursor-pointer"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Workspace: Left Dock + Window Canvas */}
      <div className="flex-1 flex min-h-0 relative">
        {!mouseConnected && (
          <div className="absolute inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
            <div className="bg-[#12101a] border border-amber-400/45 rounded-xl px-5 py-4 max-w-sm text-center space-y-2 shadow-2xl">
              <MousePointer2 className="w-7 h-7 text-amber-400 mx-auto" />
              <div className="text-sm font-bold text-white">
                USB Mouse Unplugged
              </div>
              <div className="text-xs text-slate-300">
                Cursor input is disabled because the Mouse USB cable is disconnected. Open Build Panel → Cables and plug in the Mouse USB cable.
              </div>
            </div>
          </div>
        )}

        {/* Left Application Dock */}
        <div className="w-14 bg-[#0c0a12]/90 border-r border-white/10 py-1.5 flex flex-col items-center gap-1.5 overflow-y-auto rig-scroll shrink-0">
          {(Object.keys(TUX_APP_META) as TuxAppId[]).map((appId) => {
            const isOpen = windows.some((w) => w.id === appId);
            return (
              <button
                key={appId}
                type="button"
                title={TUX_APP_META[appId].title}
                onClick={() => openApp(appId)}
                className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                  isOpen
                    ? 'bg-orange-500/25 border-orange-400/60'
                    : 'bg-[#151320] border-white/10 hover:border-white/30'
                }`}
              >
                {TUX_APP_META[appId].icon}
              </button>
            );
          })}
        </div>

        {/* Desktop Canvas */}
        <div className="flex-1 relative overflow-hidden">
          {/* Full-screen app icon grid with full untruncated names */}
          <div className="grid grid-cols-3 @lg:grid-cols-4 gap-2 p-2.5 h-full overflow-y-auto rig-scroll content-start">
            {(Object.keys(TUX_APP_META) as TuxAppId[]).map((appId) => (
              <button
                key={appId}
                type="button"
                onClick={() => openApp(appId)}
                className="min-h-[68px] px-2 py-2 rounded-xl bg-white/[0.04] hover:bg-orange-500/15 border border-white/8 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#191526] border border-orange-400/25 flex items-center justify-center shrink-0">
                  {TUX_APP_META[appId].icon}
                </div>
                <span className="text-xs font-semibold leading-tight text-slate-100 break-words">
                  {TUX_APP_META[appId].title}
                </span>
              </button>
            ))}
          </div>

          {windows.map((w, idx) => (
            <WindowFrame
              key={w.id}
              id={w.id}
              title={TUX_APP_META[w.id].title}
              icon={TUX_APP_META[w.id].icon}
              zIndex={w.z}
              minimized={w.minimized}
              initialX={14 + (idx % 3) * 16}
              initialY={8 + (idx % 3) * 14}
              widthClass="w-[min(460px,calc(100%-24px))]"
              heightClass="h-[min(320px,calc(100%-16px))]"
              accent="tux"
              onFocus={focusWin}
              onMinimize={toggleMinimize}
              onClose={closeWin}
            >
              {renderWindowBody(w.id)}
            </WindowFrame>
          ))}

          {menuOpen && (
            <div className="absolute top-2 left-2 z-50 w-[min(94%,340px)] bg-[#12101a] border border-orange-400/35 rounded-xl shadow-2xl p-3 space-y-2.5">
              <div className="text-sm font-bold text-orange-300 border-b border-white/10 pb-1.5">
                Tux Lab Applications
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto rig-scroll">
                {(Object.keys(TUX_APP_META) as TuxAppId[]).map((appId) => (
                  <button
                    key={appId}
                    type="button"
                    onClick={() => openApp(appId)}
                    className="min-h-[44px] p-2 rounded-lg bg-[#1b1826] hover:bg-[#272236] text-left flex items-center gap-2 text-xs font-medium text-slate-100 cursor-pointer"
                  >
                    <span className="shrink-0">{TUX_APP_META[appId].icon}</span>
                    <span className="leading-tight break-words">{TUX_APP_META[appId].title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
