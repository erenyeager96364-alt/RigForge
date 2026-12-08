import {
  Cpu,
  Fan,
  Flame,
  Folder,
  Gauge,
  HardDrive,
  Info,
  Palette,
  Power,
  RotateCcw,
  Terminal,
  Trash2,
} from 'lucide-react';
import { ReactNode, useMemo, useState } from 'react';
import {
  BiosSettings,
  BuildMetrics,
  InstalledBuild,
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
  | 'hwmonitor'
  | 'stress'
  | 'diskmgr'
  | 'rgb'
  | 'fans';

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
  onUpdateSoftware: (
    updater: (prev: SystemSoftwareState) => SystemSoftwareState,
  ) => void;
  onReboot: () => void;
  onEnterBios: () => void;
  onPowerOff: () => void;
  renderSharedApp?: (appId: TuxAppId) => ReactNode;
}

const TUX_APP_META: Record<TuxAppId, { title: string; icon: ReactNode }> = {
  terminal: {
    title: 'Terminal',
    icon: <Terminal className="w-4 h-4 text-orange-400" />,
  },
  files: {
    title: 'Files (VFS)',
    icon: <Folder className="w-4 h-4 text-amber-400" />,
  },
  sysinfo: {
    title: 'System Info',
    icon: <Info className="w-4 h-4 text-sky-400" />,
  },
  forgemark: {
    title: 'ForgeMark',
    icon: <Gauge className="w-4 h-4 text-amber-400" />,
  },
  hwmonitor: {
    title: 'Hardware Monitor',
    icon: <Cpu className="w-4 h-4 text-emerald-400" />,
  },
  stress: {
    title: 'Stress Test',
    icon: <Flame className="w-4 h-4 text-rose-400" />,
  },
  diskmgr: {
    title: 'Disk Manager',
    icon: <HardDrive className="w-4 h-4 text-sky-400" />,
  },
  rgb: {
    title: 'RGB Control',
    icon: <Palette className="w-4 h-4 text-purple-400" />,
  },
  fans: {
    title: 'Fan Control',
    icon: <Fan className="w-4 h-4 text-cyan-400" />,
  },
};

export function TuxLabDesktop({
  build,
  metrics,
  bios,
  software,
  onUpdateSoftware,
  onReboot,
  onEnterBios,
  onPowerOff,
  renderSharedApp,
}: TuxLabDesktopProps) {
  const [windows, setWindows] = useState<OpenTuxWin[]>([
    { id: 'terminal', minimized: false, z: 10 },
  ]);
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
      <div className="h-8 bg-[#0c0a12] border-b border-white/10 px-3 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen((m) => !m)}
            className="px-2 py-0.5 rounded bg-orange-500/20 hover:bg-orange-500/35 text-orange-300 font-semibold cursor-pointer"
          >
            Activities
          </button>
          <span className="text-slate-300 font-medium">
            Tux Lab 24.04 · RigForge
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono-tabular text-[11px] text-slate-300">
          <span>{metrics.cpuTempIdleC}°C</span>
          <span>{metrics.fanRpm} RPM</span>
          <button
            type="button"
            onClick={onEnterBios}
            className="hover:text-white cursor-pointer"
          >
            BIOS
          </button>
          <button
            type="button"
            onClick={onReboot}
            className="hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reboot</span>
          </button>
          <button
            type="button"
            onClick={onPowerOff}
            className="text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
          >
            <Power className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main Workspace: Left Dock + Window Canvas */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left Application Dock */}
        <div className="w-11 bg-[#0c0a12]/90 border-r border-white/10 py-1.5 flex flex-col items-center gap-1 overflow-y-auto rig-scroll shrink-0">
          {(Object.keys(TUX_APP_META) as TuxAppId[]).map((appId) => {
            const isOpen = windows.some((w) => w.id === appId);
            return (
              <button
                key={appId}
                type="button"
                title={TUX_APP_META[appId].title}
                onClick={() => openApp(appId)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                  isOpen
                    ? 'bg-orange-500/20 border-orange-400/50'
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
          {windows.map((w, idx) => (
            <WindowFrame
              key={w.id}
              id={w.id}
              title={TUX_APP_META[w.id].title}
              icon={TUX_APP_META[w.id].icon}
              zIndex={w.z}
              minimized={w.minimized}
              initialX={14 + (idx % 3) * 18}
              initialY={8 + (idx % 3) * 14}
              widthClass="w-[min(610px,calc(100%-20px))]"
              heightClass="h-[min(350px,calc(100%-14px))]"
              accent="tux"
              onFocus={focusWin}
              onMinimize={toggleMinimize}
              onClose={closeWin}
            >
              {renderWindowBody(w.id)}
            </WindowFrame>
          ))}

          {menuOpen && (
            <div className="absolute top-2 left-2 z-50 w-64 bg-[#12101a] border border-orange-400/30 rounded-xl shadow-2xl p-3 space-y-2">
              <div className="text-xs font-bold text-orange-300 border-b border-white/10 pb-1.5">
                Tux Lab Applications
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(TUX_APP_META) as TuxAppId[]).map((appId) => (
                  <button
                    key={appId}
                    type="button"
                    onClick={() => openApp(appId)}
                    className="p-2 rounded bg-[#1b1826] hover:bg-[#272236] text-left flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer"
                  >
                    {TUX_APP_META[appId].icon}
                    <span className="truncate">{TUX_APP_META[appId].title}</span>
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
